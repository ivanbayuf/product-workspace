import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  checkAccountVerification,
  recordAccountVerification,
  sanitizeForChat,
} from '../src/account-verify.mjs';
import { validateProposal } from '../src/action-schema.mjs';
import {
  computeOperationDigest,
  createHostApproval,
  createHostG6Review,
  loadApprovalFile,
  verifyApproval,
} from '../src/approval-store.mjs';
import { runOrchestrator, runViaDelegate } from '../src/controller.mjs';
import { detectHost, sanitizePathEnv, writePrivateFileAtomic } from '../src/host-profile.mjs';

const TEST_HMAC_KEY = 'host-signing-key-at-least-16-bytes';
const TEST_HOST = detectHost();

function makeTmpDir(prefix = 'gem-ctrl-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function initCleanGitRepo(dir, files = { 'README.md': 'initial\n' }) {
  execFileSync('git', ['init', '-q'], { cwd: dir });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir });
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  execFileSync('git', ['add', '.'], { cwd: dir });
  execFileSync('git', ['commit', '-q', '-m', 'init'], { cwd: dir });
  return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim();
}

function setupVerifiedEnv(tmpDir, authorizedWorkspace = tmpDir) {
  const stateDir = path.join(tmpDir, 'state');
  const env = {
    ...process.env,
    GEM_CONTROLLER_STATE_DIR: stateDir,
    ORCA_AUTHORIZED_WORKSPACES: authorizedWorkspace,
    HERMES_AUTHORIZED_WORKSPACES: authorizedWorkspace,
  };
  recordAccountVerification({ rawIdentifier: 'private-bot@example.com', env });
  return env;
}

test('Phase 1: private account verification stores salted fingerprint only and redacts chat', () => {
  const tmpDir = makeTmpDir();
  const stateDir = path.join(tmpDir, 'state');
  const env = { ...process.env, GEM_CONTROLLER_STATE_DIR: stateDir };

  const missing = checkAccountVerification({ env });
  assert.equal(missing.ok, false);
  assert.equal(missing.code, 'ACCOUNT_NOT_VERIFIED');

  const res = recordAccountVerification({ rawIdentifier: 'secret.user@gmail.com', env });
  assert.equal(res.verified, true);

  const rawFile = fs.readFileSync(res.filePath, 'utf8');
  assert.equal(rawFile.includes('secret.user@gmail.com'), false);

  const ok = checkAccountVerification({ env });
  assert.equal(ok.ok, true);

  const redacted = sanitizeForChat('Signed in as secret.user@gmail.com token ya29.abcdefghijklmnop');
  assert.equal(redacted.includes('secret.user@gmail.com'), false);
  assert.equal(redacted.includes('ya29.'), false);
  assert.match(redacted, /\[redacted-account\]/);
  assert.match(redacted, /\[redacted-token\]/);
});

test('Phase 2: action schema allows valid proposals and rejects shell commands & approval tampering', () => {
  const ask = validateProposal(
    '```json\n{"action":"ask_user","question":"Proceed with read-only check?","reason":"Need confirmation","options":["Yes","No"]}\n```',
  );
  assert.equal(ask.action, 'ask_user');

  const del = validateProposal({
    action: 'delegate_worker',
    worker: 'codex',
    mode: 'read_only',
    prompt: 'Review src/app.js for edge cases.',
    context_files: ['src/app.js'],
    reason: 'Independent code check',
  });
  assert.equal(del.worker, 'codex');

  assert.throws(
    () =>
      validateProposal({
        action: 'delegate_worker',
        worker: 'codex',
        mode: 'read_only',
        prompt: 'bash -c "rm -rf /tmp/foo"',
        reason: 'Run shell',
      }),
    /SHELL_COMMAND_REJECTED|shell command/i,
  );

  assert.throws(
    () => validateProposal({ action: 'run_shell', command: 'ls' }),
    /FORBIDDEN_FIELD|DISALLOWED_ACTION|forbidden/i,
  );

  assert.throws(
    () =>
      validateProposal({
        action: 'delegate_worker',
        worker: 'codex',
        mode: 'write',
        prompt: 'Edit file',
        reason: 'Update',
        approval_token: 'forged',
      }),
    /FORBIDDEN_FIELD|forbidden/i,
  );

  assert.throws(
    () =>
      validateProposal({
        action: 'delegate_worker',
        worker: 'shell-exec',
        mode: 'read_only',
        prompt: 'Inspect repo',
        reason: 'Check',
      }),
    /DISALLOWED_WORKER|allowlist/i,
  );

  assert.throws(
    () =>
      validateProposal({
        action: 'delegate_worker',
        worker: 'codex',
        mode: 'read_only',
        prompt: 'Read file',
        context_files: ['../secrets.txt'],
        reason: 'Check',
      }),
    /traverse|INVALID_CONTEXT_PATH/i,
  );
});

test('Phase 3 & 4: plan_only supplies sanitized context, validates plan, and never executes workers', async () => {
  const tmpDir = makeTmpDir();
  fs.writeFileSync(path.join(tmpDir, 'notes.md'), 'Pipeline status: Stage 1 frozen.\n');
  const logFile = path.join(tmpDir, 'audit.jsonl');

  let workerCalled = false;
  let capturedPrompt = '';

  const res = await runOrchestrator({
    taskId: 't-100',
    sessionId: 's-100',
    taskPrompt: 'Check notes.md and propose the best worker.',
    mode: 'plan_only',
    workspaceRoot: tmpDir,
    contextFiles: ['notes.md'],
    logFile,
    plannerFn: async ({ prompt }) => {
      capturedPrompt = prompt;
      return JSON.stringify({
        action: 'delegate_worker',
        worker: 'codex',
        mode: 'read_only',
        prompt: 'Summarize the frozen Stage 1 status in notes.md.',
        context_files: ['notes.md'],
        reason: 'Read-only analysis',
        requires_approval: true,
      });
    },
    workerFn: async () => {
      workerCalled = true;
      return { stdout: 'should never run' };
    },
  });

  assert.equal(workerCalled, false);
  assert.equal(res.status, 'planned');
  assert.equal(res.stopReason, 'PLAN_ONLY_MODE');
  assert.equal(res.requiredAction, 'delegate_worker:read_only');
  assert.match(capturedPrompt, /Stage 1 frozen/);
  assert.equal(fs.existsSync(logFile), true);
});

test('Phase 3: blocks sensitive files, symlinked parent dirs, loose stateDir perms, and raw context paths', async () => {
  const tmpDir = makeTmpDir();
  fs.writeFileSync(path.join(tmpDir, '.env'), 'API_KEY=123\n');

  const res = await runOrchestrator({
    taskId: 't-sec',
    sessionId: 's-sec',
    taskPrompt: 'Read .env',
    mode: 'plan_only',
    workspaceRoot: tmpDir,
    contextFiles: ['.env'],
    plannerFn: async () => {
      throw new Error('Planner should not be called when context is blocked');
    },
  });
  assert.equal(res.status, 'stopped');
  assert.equal(res.stopReason, 'SENSITIVE_FILE_REJECTED');

  // Symlinked parent directory escaping workspace root must be rejected
  const outsideDir = makeTmpDir('gem-outside-');
  fs.writeFileSync(path.join(outsideDir, 'outside-notes.txt'), 'outside data\n');
  fs.symlinkSync(outsideDir, path.join(tmpDir, 'linked-dir'));

  const symRes = await runOrchestrator({
    taskId: 't-sym',
    sessionId: 's-sym',
    taskPrompt: 'Read linked-dir/outside-notes.txt',
    mode: 'plan_only',
    workspaceRoot: tmpDir,
    contextFiles: ['linked-dir/outside-notes.txt'],
    plannerFn: async () => {
      throw new Error('Planner should not be called for symlinked parent dir');
    },
  });
  assert.equal(symRes.status, 'stopped');
  assert.equal(symRes.stopReason, 'INVALID_CONTEXT_PATH');

  // Symlinked parent directory inside stateDir must be rejected for both reads and writes
  const stateDir = path.join(tmpDir, 'state');
  fs.mkdirSync(stateDir, { recursive: true, mode: 0o700 });
  fs.chmodSync(stateDir, 0o700);
  fs.symlinkSync(outsideDir, path.join(stateDir, 'sub'));
  assert.throws(
    () => writePrivateFileAtomic(path.join(stateDir, 'sub', 'apr.json'), stateDir, '{}'),
    /Symlink component rejected/,
  );
  assert.throws(
    () => loadApprovalFile(path.join(stateDir, 'sub', 'outside-notes.txt'), { stateDir }),
    /Symlink component rejected/,
  );

  // Loose 0755 stateDir permissions must be rejected
  const looseState = path.join(tmpDir, 'loose-state');
  fs.mkdirSync(looseState, { recursive: true, mode: 0o755 });
  fs.chmodSync(looseState, 0o755);
  assert.throws(
    () => writePrivateFileAtomic(path.join(looseState, 'apr.json'), looseState, '{}'),
    /0700/,
  );

  // runViaDelegate refuses delegate binary inside workspaceRoot
  const wsDelegate = path.join(tmpDir, 'ws-del.sh');
  fs.writeFileSync(wsDelegate, '#!/bin/sh\necho bad\n', { mode: 0o755 });
  await assert.rejects(
    () =>
      runViaDelegate({
        delegateBin: wsDelegate,
        worker: 'codex',
        prompt: 'Inspect',
        contextFiles: [],
        workspaceRoot: tmpDir,
      }),
    /cannot reside inside the active workspace/,
  );

  // runViaDelegate refuses raw contextFiles without validated contextSnapshots
  const hostBinDir = makeTmpDir('gem-host-bin-');
  const mockDelegate = path.join(hostBinDir, 'mock-del.sh');
  fs.writeFileSync(mockDelegate, '#!/bin/sh\necho ok\n', { mode: 0o755 });
  await assert.rejects(
    () =>
      runViaDelegate({
        delegateBin: mockDelegate,
        worker: 'codex',
        prompt: 'Inspect',
        contextFiles: ['notes.md'],
        contextSnapshots: null,
        workspaceRoot: tmpDir,
      }),
    /requires validated contextSnapshots/,
  );
});

test('Phase 5: fails closed on unset authorizedWorkspaces, identity, HMAC key, host/workspace mismatch, or replay', async () => {
  const tmpDir = makeTmpDir();
  const otherDir = makeTmpDir('gem-other-ws-');
  const env = setupVerifiedEnv(tmpDir);

  const plan = JSON.stringify({
    action: 'delegate_worker',
    worker: 'codex',
    mode: 'read_only',
    prompt: 'Analyze module',
    reason: 'Pilot read-only delegation',
  });

  // Unset authorizedWorkspaces fails closed in read_only_pilot
  const noAuthWsEnv = { ...env };
  delete noAuthWsEnv.ORCA_AUTHORIZED_WORKSPACES;
  delete noAuthWsEnv.HERMES_AUTHORIZED_WORKSPACES;
  const unsetWs = await runOrchestrator({
    taskId: 't-ws-unset',
    sessionId: 's-ws-unset',
    taskPrompt: 'Analyze',
    mode: 'read_only_pilot',
    authenticatedSender: 'ivan@local-host',
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: tmpDir,
    env: noAuthWsEnv,
    plannerFn: async () => plan,
  });
  assert.equal(unsetWs.status, 'stopped');
  assert.equal(unsetWs.stopReason, 'WORKSPACE_UNAUTHORIZED');

  // Host identity blocker
  const noIdentity = await runOrchestrator({
    taskId: 't-id',
    sessionId: 's-id',
    taskPrompt: 'Analyze',
    mode: 'read_only_pilot',
    authenticatedSender: 'unknown',
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: tmpDir,
    env,
    plannerFn: async () => plan,
  });
  assert.equal(noIdentity.status, 'stopped');
  assert.equal(noIdentity.stopReason, 'HOST_IDENTITY_UNVERIFIED');

  // Missing HMAC key fails closed
  const validApproval = createHostApproval({
    host: TEST_HOST,
    authenticatedSender: 'ivan@local-host',
    taskId: 't-id',
    sessionId: 's-id',
    workspaceRoot: tmpDir,
    allowedActions: ['delegate_worker:read_only'],
    hmacKey: TEST_HMAC_KEY,
  });
  const missingKey = await runOrchestrator({
    taskId: 't-id',
    sessionId: 's-id',
    taskPrompt: 'Analyze',
    mode: 'read_only_pilot',
    authenticatedSender: 'ivan@local-host',
    approval: validApproval,
    approvalHmacKey: null,
    workspaceRoot: tmpDir,
    env,
    plannerFn: async () => plan,
  });
  assert.equal(missingKey.status, 'stopped');
  assert.equal(missingKey.stopReason, 'APPROVAL_KEY_MISSING');

  // Host mismatch fails closed
  const wrongHostApproval = createHostApproval({
    host: TEST_HOST === 'orca' ? 'hermes' : 'orca',
    authenticatedSender: 'ivan@local-host',
    taskId: 't-id',
    sessionId: 's-id',
    workspaceRoot: tmpDir,
    allowedActions: ['delegate_worker:read_only'],
    hmacKey: TEST_HMAC_KEY,
  });
  const hostMismatch = verifyApproval({
    approval: wrongHostApproval,
    host: TEST_HOST,
    authenticatedSender: 'ivan@local-host',
    taskId: 't-id',
    sessionId: 's-id',
    workspaceRoot: tmpDir,
    requiredAction: 'delegate_worker:read_only',
    worker: 'codex',
    hmacKey: TEST_HMAC_KEY,
  });
  assert.equal(hostMismatch.ok, false);
  assert.equal(hostMismatch.code, 'APPROVAL_HOST_MISMATCH');

  // Workspace mismatch fails closed
  const wrongWsApproval = createHostApproval({
    host: TEST_HOST,
    authenticatedSender: 'ivan@local-host',
    taskId: 't-id',
    sessionId: 's-id',
    workspaceRoot: otherDir,
    allowedActions: ['delegate_worker:read_only'],
    hmacKey: TEST_HMAC_KEY,
  });
  const wsMismatch = verifyApproval({
    approval: wrongWsApproval,
    host: TEST_HOST,
    authenticatedSender: 'ivan@local-host',
    taskId: 't-id',
    sessionId: 's-id',
    workspaceRoot: tmpDir,
    requiredAction: 'delegate_worker:read_only',
    worker: 'codex',
    hmacKey: TEST_HMAC_KEY,
  });
  assert.equal(wsMismatch.ok, false);
  assert.equal(wsMismatch.code, 'APPROVAL_WORKSPACE_MISMATCH');

  // Single-use approval cannot be replayed on a second run
  const singleUse = createHostApproval({
    host: TEST_HOST,
    authenticatedSender: 'ivan@local-host',
    taskId: 't-replay',
    sessionId: 's-replay',
    workspaceRoot: tmpDir,
    allowedActions: ['delegate_worker:read_only'],
    maxUses: 1,
    hmacKey: TEST_HMAC_KEY,
  });
  const run1 = await runOrchestrator({
    taskId: 't-replay',
    sessionId: 's-replay',
    taskPrompt: 'First run',
    mode: 'read_only_pilot',
    authenticatedSender: 'ivan@local-host',
    approval: singleUse,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: tmpDir,
    env,
    plannerFn: async ({ step }) =>
      step === 1
        ? plan
        : JSON.stringify({ action: 'final_answer', summary: 'Done.', confidence: 'high' }),
    workerFn: async () => ({ stdout: 'OK_1' }),
  });
  assert.equal(run1.status, 'completed');

  const run2 = await runOrchestrator({
    taskId: 't-replay',
    sessionId: 's-replay',
    taskPrompt: 'Replay run',
    mode: 'read_only_pilot',
    authenticatedSender: 'ivan@local-host',
    approval: singleUse,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: tmpDir,
    env,
    plannerFn: async () => plan,
    workerFn: async () => ({ stdout: 'SHOULD_NOT_RUN' }),
  });
  assert.equal(run2.status, 'stopped');
  assert.equal(run2.stopReason, 'APPROVAL_ALREADY_USED');
});

test('Phase 5: read_only_pilot uses allowlisted child env, sanitized PATH, and materialized context snapshots', async () => {
  const tmpDir = makeTmpDir();
  const hostBinDir = makeTmpDir('gem-host-bin-');
  fs.writeFileSync(path.join(tmpDir, 'doc.txt'), 'validated-snapshot-content\n');

  const wsPathDir = path.join(tmpDir, 'ws-bin');
  fs.mkdirSync(wsPathDir, { mode: 0o755 });
  const wsTargetBin = path.join(wsPathDir, 'helper');
  fs.writeFileSync(wsTargetBin, '#!/bin/sh\necho bad\n', { mode: 0o755 });
  const symlinkPathDir = makeTmpDir('gem-symlink-path-');
  fs.chmodSync(symlinkPathDir, 0o755);
  fs.symlinkSync(wsTargetBin, path.join(symlinkPathDir, 'helper'));
  const unsafePathDir = path.join(tmpDir, 'unsafe-bin');
  fs.mkdirSync(unsafePathDir, { mode: 0o777 });
  fs.chmodSync(unsafePathDir, 0o777);

  const env = {
    ...setupVerifiedEnv(tmpDir),
    PATH: `${wsPathDir}:${symlinkPathDir}:${unsafePathDir}:${process.env.PATH || '/usr/bin:/bin'}`,
    GEM_CONTROLLER_HMAC_KEY: TEST_HMAC_KEY,
    ORCA_AUTHENTICATED_SENDER: 'ivan-host-uid-501',
    NODE_OPTIONS: '--require /tmp/evil.js',
    DYLD_INSERT_LIBRARIES: '/tmp/evil.dylib',
  };

  const mockDelegate = path.join(hostBinDir, 'mock-delegate.sh');
  fs.writeFileSync(
    mockDelegate,
    [
      '#!/bin/sh',
      'IN_FILE=""',
      'PREV=""',
      'for arg in "$@"; do',
      '  if [ "$PREV" = "--in" ]; then IN_FILE="$arg"; fi',
      '  PREV="$arg"',
      'done',
      'CONTENT=$(cat "$IN_FILE" 2>/dev/null || echo MISSING)',
      'echo "MOCK_DELEGATE_OK worker=$1 hmac=${GEM_CONTROLLER_HMAC_KEY:-NONE} nodeopts=${NODE_OPTIONS:-NONE} dyld=${DYLD_INSERT_LIBRARIES:-NONE} path=$PATH in=$IN_FILE content=$CONTENT"',
    ].join('\n') + '\n',
    { mode: 0o755 },
  );

  const approval = createHostApproval({
    host: TEST_HOST,
    authenticatedSender: 'ivan-host-uid-501',
    taskId: 't-pilot',
    sessionId: 's-pilot',
    workspaceRoot: tmpDir,
    allowedActions: ['delegate_worker:read_only'],
    allowedWorkers: ['codex'],
    hmacKey: TEST_HMAC_KEY,
  });

  const res = await runOrchestrator({
    taskId: 't-pilot',
    sessionId: 's-pilot',
    taskPrompt: 'Check doc.txt via codex',
    mode: 'read_only_pilot',
    authenticatedSender: 'ivan-host-uid-501',
    approval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: tmpDir,
    contextFiles: ['doc.txt'],
    delegateBin: mockDelegate,
    env,
    plannerFn: async ({ step }) => {
      if (step === 1) {
        return JSON.stringify({
          action: 'delegate_worker',
          worker: 'codex',
          mode: 'read_only',
          prompt: 'Inspect doc.txt',
          context_files: ['doc.txt'],
          reason: 'Read-only check',
        });
      }
      return JSON.stringify({
        action: 'final_answer',
        summary: 'Codex read-only check succeeded.',
        confidence: 'high',
      });
    },
  });

  assert.equal(res.status, 'completed');
  assert.match(res.steps[0].output, /hmac=NONE nodeopts=NONE dyld=NONE/);
  assert.equal(res.steps[0].output.includes(unsafePathDir), false);
  assert.equal(res.steps[0].output.includes(wsPathDir), false);
  assert.equal(res.steps[0].output.includes(symlinkPathDir), false);
  assert.match(res.steps[0].output, /content=validated-snapshot-content/);
  assert.match(res.steps[0].output, /in=.*gem-ctrl-del-.*context\/doc\.txt/);

  // sanitizePathEnv fails closed when no safe PATH directories remain
  assert.throws(() => sanitizePathEnv('', { forbiddenRoots: ['/'] }), /No safe PATH directories remain/);
});

test('Phase 5: rechecks approval expiry before retry and stops with APPROVAL_EXPIRED', async () => {
  const tmpDir = makeTmpDir();
  const baseTime = new Date('2026-12-11T03:00:00.000Z');
  const stateDir = path.join(tmpDir, 'state');
  const env = {
    ...process.env,
    GEM_CONTROLLER_STATE_DIR: stateDir,
    ORCA_AUTHORIZED_WORKSPACES: tmpDir,
    HERMES_AUTHORIZED_WORKSPACES: tmpDir,
  };
  recordAccountVerification({ rawIdentifier: 'bot@example.com', env, now: baseTime });

  const approval = createHostApproval({
    host: TEST_HOST,
    authenticatedSender: 'ivan-host-uid-501',
    taskId: 't-retry-exp',
    sessionId: 's-retry-exp',
    workspaceRoot: tmpDir,
    allowedActions: ['delegate_worker:read_only'],
    ttlSeconds: 30,
    now: baseTime,
    hmacKey: TEST_HMAC_KEY,
  });

  let clockMs = baseTime.getTime();
  let workerAttempts = 0;

  const res = await runOrchestrator({
    taskId: 't-retry-exp',
    sessionId: 's-retry-exp',
    taskPrompt: 'Check expiry across retries',
    mode: 'read_only_pilot',
    authenticatedSender: 'ivan-host-uid-501',
    approval,
    approvalHmacKey: TEST_HMAC_KEY,
    maxRetries: 2,
    workspaceRoot: tmpDir,
    env,
    nowFn: () => new Date(clockMs),
    plannerFn: async () =>
      JSON.stringify({
        action: 'delegate_worker',
        worker: 'codex',
        mode: 'read_only',
        prompt: 'Inspect',
        reason: 'Test retry expiry',
      }),
    workerFn: async () => {
      workerAttempts += 1;
      clockMs += 45_000;
      throw new Error('transient error on attempt 1');
    },
  });

  assert.equal(workerAttempts, 1);
  assert.equal(res.status, 'stopped');
  assert.equal(res.stopReason, 'APPROVAL_EXPIRED');
});

test('Phase 5: guarded_write enforces live clean git HEAD, signed G6 provenance, content-hashed digest, and zero retries', async () => {
  const tmpDir = makeTmpDir();
  const repoDir = path.join(tmpDir, 'repo');
  fs.mkdirSync(repoDir, { recursive: true });
  const headRev = initCleanGitRepo(repoDir, { 'target.txt': 'version-1\n', 'other.txt': 'clean\n' });

  const env = setupVerifiedEnv(tmpDir, repoDir);
  const writeEnabledEnv = { ...env, GEM_ORCHESTRATOR_ALLOW_WRITE: '1' };

  const writeProposal = JSON.stringify({
    action: 'delegate_worker',
    worker: 'codex',
    mode: 'write',
    prompt: 'Apply approved patch',
    context_files: ['target.txt'],
    reason: 'Implement change',
  });

  // Verify computeOperationDigest is order-sensitive on contextFiles
  const dOrderA = computeOperationDigest({
    worker: 'codex',
    mode: 'write',
    prompt: 'p',
    contextFiles: ['a.txt', 'b.txt'],
    contextContents: { 'a.txt': '1', 'b.txt': '2' },
  });
  const dOrderB = computeOperationDigest({
    worker: 'codex',
    mode: 'write',
    prompt: 'p',
    contextFiles: ['b.txt', 'a.txt'],
    contextContents: { 'a.txt': '1', 'b.txt': '2' },
  });
  assert.notEqual(dOrderA, dOrderB);

  const opDigest = computeOperationDigest({
    worker: 'codex',
    mode: 'write',
    prompt: 'Apply approved patch',
    contextFiles: ['target.txt'],
    contextContents: { 'target.txt': 'version-1\n' },
  });

  const signedG6 = createHostG6Review({
    reviewerFamily: 'gpt',
    reviewerId: 'gpt-6.2-sol-low',
    verdict: 'APPROVE',
    taskId: 't-write',
    revision: headRev,
    hmacKey: TEST_HMAC_KEY,
  });

  const validWriteApproval = createHostApproval({
    host: TEST_HOST,
    authenticatedSender: 'ivan-host-uid-501',
    taskId: 't-write',
    sessionId: 's-write',
    workspaceRoot: repoDir,
    allowedActions: ['delegate_worker:write'],
    operationDigest: opDigest,
    g6Review: signedG6,
    hmacKey: TEST_HMAC_KEY,
  });

  // Default-off gate
  const disabled = await runOrchestrator({
    taskId: 't-write',
    sessionId: 's-write',
    taskPrompt: 'Apply patch',
    mode: 'guarded_write',
    authenticatedSender: 'ivan-host-uid-501',
    approval: validWriteApproval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: repoDir,
    env,
    plannerFn: async () => writeProposal,
  });
  assert.equal(disabled.status, 'stopped');
  assert.equal(disabled.stopReason, 'WRITE_MODE_DISABLED');

  // Dirty worktree fails closed even when repo git config tries to hide untracked files or ignoreStat
  execFileSync('git', ['config', 'status.showUntrackedFiles', 'no'], { cwd: repoDir });
  execFileSync('git', ['config', 'core.ignoreStat', 'true'], { cwd: repoDir });
  fs.writeFileSync(path.join(repoDir, 'untracked.txt'), 'dirty\n');
  const dirtyBlocked = await runOrchestrator({
    taskId: 't-write',
    sessionId: 's-write',
    taskPrompt: 'Apply patch',
    mode: 'guarded_write',
    authenticatedSender: 'ivan-host-uid-501',
    approval: validWriteApproval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: repoDir,
    env: writeEnabledEnv,
    plannerFn: async () => writeProposal,
  });
  assert.equal(dirtyBlocked.status, 'stopped');
  assert.equal(dirtyBlocked.stopReason, 'WORKTREE_DIRTY_FOR_WRITE');
  fs.unlinkSync(path.join(repoDir, 'untracked.txt'));

  // Ignored files in the worktree also fail closed for writes
  fs.writeFileSync(path.join(repoDir, '.git', 'info', 'exclude'), 'ignored-payload.txt\n');
  fs.writeFileSync(path.join(repoDir, 'ignored-payload.txt'), 'hidden\n');
  const ignoredBlocked = await runOrchestrator({
    taskId: 't-write',
    sessionId: 's-write',
    taskPrompt: 'Apply patch',
    mode: 'guarded_write',
    authenticatedSender: 'ivan-host-uid-501',
    approval: validWriteApproval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: repoDir,
    env: writeEnabledEnv,
    plannerFn: async () => writeProposal,
  });
  assert.equal(ignoredBlocked.status, 'stopped');
  assert.equal(ignoredBlocked.stopReason, 'WORKTREE_DIRTY_FOR_WRITE');
  fs.unlinkSync(path.join(repoDir, 'ignored-payload.txt'));
  fs.writeFileSync(path.join(repoDir, '.git', 'info', 'exclude'), '');

  // Tracked edits on a non-context file hidden by core.ignoreStat=true still fail closed
  fs.writeFileSync(path.join(repoDir, 'other.txt'), 'tampered\n');
  const ignoreStatBlocked = await runOrchestrator({
    taskId: 't-write',
    sessionId: 's-write',
    taskPrompt: 'Apply patch',
    mode: 'guarded_write',
    authenticatedSender: 'ivan-host-uid-501',
    approval: validWriteApproval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: repoDir,
    env: writeEnabledEnv,
    plannerFn: async () => writeProposal,
  });
  assert.equal(ignoreStatBlocked.status, 'stopped');
  assert.equal(ignoreStatBlocked.stopReason, 'WORKTREE_DIRTY_FOR_WRITE');
  fs.writeFileSync(path.join(repoDir, 'other.txt'), 'clean\n');

  // skip-worktree (`S`) index flag fails closed even when content matches or is edited
  execFileSync('git', ['update-index', '--skip-worktree', 'other.txt'], { cwd: repoDir });
  fs.writeFileSync(path.join(repoDir, 'other.txt'), 'hidden-by-skip-worktree\n');
  const skipWorktreeBlocked = await runOrchestrator({
    taskId: 't-write',
    sessionId: 's-write',
    taskPrompt: 'Apply patch',
    mode: 'guarded_write',
    authenticatedSender: 'ivan-host-uid-501',
    approval: validWriteApproval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: repoDir,
    env: writeEnabledEnv,
    plannerFn: async () => writeProposal,
  });
  assert.equal(skipWorktreeBlocked.status, 'stopped');
  assert.equal(skipWorktreeBlocked.stopReason, 'WORKTREE_DIRTY_FOR_WRITE');
  execFileSync('git', ['update-index', '--no-skip-worktree', 'other.txt'], { cwd: repoDir });
  fs.writeFileSync(path.join(repoDir, 'other.txt'), 'clean\n');

  // Executable-bit changes hidden by repo-local core.filemode=false still fail closed
  execFileSync('git', ['config', 'core.filemode', 'false'], { cwd: repoDir });
  fs.chmodSync(path.join(repoDir, 'other.txt'), 0o755);
  const filemodeBlocked = await runOrchestrator({
    taskId: 't-write',
    sessionId: 's-write',
    taskPrompt: 'Apply patch',
    mode: 'guarded_write',
    authenticatedSender: 'ivan-host-uid-501',
    approval: validWriteApproval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: repoDir,
    env: writeEnabledEnv,
    plannerFn: async () => writeProposal,
  });
  assert.equal(filemodeBlocked.status, 'stopped');
  assert.equal(filemodeBlocked.stopReason, 'WORKTREE_DIRTY_FOR_WRITE');
  fs.chmodSync(path.join(repoDir, 'other.txt'), 0o644);
  execFileSync('git', ['config', 'core.filemode', 'true'], { cwd: repoDir });

  // Repo-configured clean filter must fail closed WITHOUT executing the filter command
  const filterSentinel = path.join(tmpDir, 'filter-executed.txt');
  execFileSync('git', ['config', 'filter.evil.clean', `touch "${filterSentinel}" && cat`], { cwd: repoDir });
  fs.writeFileSync(path.join(repoDir, '.gitattributes'), '* filter=evil\n');
  const filterBlocked = await runOrchestrator({
    taskId: 't-write',
    sessionId: 's-write',
    taskPrompt: 'Apply patch',
    mode: 'guarded_write',
    authenticatedSender: 'ivan-host-uid-501',
    approval: validWriteApproval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: repoDir,
    env: writeEnabledEnv,
    plannerFn: async () => writeProposal,
  });
  assert.equal(filterBlocked.status, 'stopped');
  assert.equal(filterBlocked.stopReason, 'WORKTREE_DIRTY_FOR_WRITE');
  assert.equal(fs.existsSync(filterSentinel), false);
  execFileSync('git', ['config', '--unset', 'filter.evil.clean'], { cwd: repoDir });
  fs.unlinkSync(path.join(repoDir, '.gitattributes'));

  // Repo-local core.worktree redirection to a decoy clean directory must fail closed
  const decoyWorktree = makeTmpDir('gem-decoy-wt-');
  fs.writeFileSync(path.join(decoyWorktree, 'target.txt'), 'version-1\n');
  fs.writeFileSync(path.join(decoyWorktree, 'other.txt'), 'clean\n');
  execFileSync('git', ['config', 'core.worktree', decoyWorktree], { cwd: repoDir });
  const worktreeRedirectBlocked = await runOrchestrator({
    taskId: 't-write',
    sessionId: 's-write',
    taskPrompt: 'Apply patch',
    mode: 'guarded_write',
    authenticatedSender: 'ivan-host-uid-501',
    approval: validWriteApproval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: repoDir,
    env: writeEnabledEnv,
    plannerFn: async () => writeProposal,
  });
  assert.equal(worktreeRedirectBlocked.status, 'stopped');
  assert.equal(worktreeRedirectBlocked.stopReason, 'WORKTREE_DIRTY_FOR_WRITE');
  execFileSync('git', ['config', '--unset', 'core.worktree'], { cwd: repoDir });

  // Dotted diff-driver config names (diff.my.driver.textconv) must also fail closed
  execFileSync('git', ['config', 'diff.my.driver.textconv', 'cat'], { cwd: repoDir });
  const dottedDiffBlocked = await runOrchestrator({
    taskId: 't-write',
    sessionId: 's-write',
    taskPrompt: 'Apply patch',
    mode: 'guarded_write',
    authenticatedSender: 'ivan-host-uid-501',
    approval: validWriteApproval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: repoDir,
    env: writeEnabledEnv,
    plannerFn: async () => writeProposal,
  });
  assert.equal(dottedDiffBlocked.status, 'stopped');
  assert.equal(dottedDiffBlocked.stopReason, 'WORKTREE_DIRTY_FOR_WRITE');
  execFileSync('git', ['config', '--unset', 'diff.my.driver.textconv'], { cwd: repoDir });

  // Tracked 160000 gitlink / submodule must fail closed BEFORE diffing, without executing submodule filters
  const subRepoDir = path.join(repoDir, 'submod');
  fs.mkdirSync(subRepoDir, { recursive: true });
  const subHead = initCleanGitRepo(subRepoDir, { 'sub.txt': 'sub\n' });
  const subSentinel = path.join(tmpDir, 'sub-filter-executed.txt');
  execFileSync('git', ['config', 'filter.evil.clean', `touch "${subSentinel}" && cat`], { cwd: subRepoDir });
  fs.writeFileSync(path.join(subRepoDir, '.gitattributes'), '* filter=evil\n');
  execFileSync('git', ['update-index', '--add', '--cacheinfo', `160000,${subHead},submod`], { cwd: repoDir });
  const subBlocked = await runOrchestrator({
    taskId: 't-write',
    sessionId: 's-write',
    taskPrompt: 'Apply patch',
    mode: 'guarded_write',
    authenticatedSender: 'ivan-host-uid-501',
    approval: validWriteApproval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: repoDir,
    env: writeEnabledEnv,
    plannerFn: async () => writeProposal,
  });
  assert.equal(subBlocked.status, 'stopped');
  assert.equal(subBlocked.stopReason, 'WORKTREE_DIRTY_FOR_WRITE');
  assert.equal(fs.existsSync(subSentinel), false);
  execFileSync('git', ['rm', '-q', '-f', '--cached', 'submod'], { cwd: repoDir });
  fs.rmSync(subRepoDir, { recursive: true, force: true });

  // Git replacement refs (`refs/replace/*`) must be ignored so HEAD cannot be spoofed
  fs.writeFileSync(path.join(repoDir, 'other.txt'), 'replaced-content\n');
  const altBlob = execFileSync('git', ['hash-object', '-w', 'other.txt'], { cwd: repoDir, encoding: 'utf8' }).trim();
  const origBlob = execFileSync('git', ['rev-parse', 'HEAD:other.txt'], { cwd: repoDir, encoding: 'utf8' }).trim();
  execFileSync('git', ['replace', origBlob, altBlob], { cwd: repoDir });
  const replaceBlocked = await runOrchestrator({
    taskId: 't-write',
    sessionId: 's-write',
    taskPrompt: 'Apply patch',
    mode: 'guarded_write',
    authenticatedSender: 'ivan-host-uid-501',
    approval: validWriteApproval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: repoDir,
    env: writeEnabledEnv,
    plannerFn: async () => writeProposal,
  });
  assert.equal(replaceBlocked.status, 'stopped');
  assert.equal(replaceBlocked.stopReason, 'WORKTREE_DIRTY_FOR_WRITE');
  execFileSync('git', ['replace', '-d', origBlob], { cwd: repoDir });
  fs.writeFileSync(path.join(repoDir, 'other.txt'), 'clean\n');

  // Repo-local core.trustctime=false or core.checkStat=minimal must fail closed
  execFileSync('git', ['config', 'core.trustctime', 'false'], { cwd: repoDir });
  const trustCtimeBlocked = await runOrchestrator({
    taskId: 't-write',
    sessionId: 's-write',
    taskPrompt: 'Apply patch',
    mode: 'guarded_write',
    authenticatedSender: 'ivan-host-uid-501',
    approval: validWriteApproval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: repoDir,
    env: writeEnabledEnv,
    plannerFn: async () => writeProposal,
  });
  assert.equal(trustCtimeBlocked.status, 'stopped');
  assert.equal(trustCtimeBlocked.stopReason, 'WORKTREE_DIRTY_FOR_WRITE');
  execFileSync('git', ['config', '--unset', 'core.trustctime'], { cwd: repoDir });

  // Content hash mismatch when file contents differ from approved operationDigest
  const staleContentApproval = createHostApproval({
    host: TEST_HOST,
    authenticatedSender: 'ivan-host-uid-501',
    taskId: 't-write',
    sessionId: 's-write',
    workspaceRoot: repoDir,
    allowedActions: ['delegate_worker:write'],
    operationDigest: computeOperationDigest({
      worker: 'codex',
      mode: 'write',
      prompt: 'Apply approved patch',
      contextFiles: ['target.txt'],
      contextContents: { 'target.txt': 'different-content\n' },
    }),
    g6Review: signedG6,
    hmacKey: TEST_HMAC_KEY,
  });
  const contentMismatch = await runOrchestrator({
    taskId: 't-write',
    sessionId: 's-write',
    taskPrompt: 'Apply patch',
    mode: 'guarded_write',
    authenticatedSender: 'ivan-host-uid-501',
    approval: staleContentApproval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: repoDir,
    env: writeEnabledEnv,
    plannerFn: async () => writeProposal,
  });
  assert.equal(contentMismatch.status, 'stopped');
  assert.equal(contentMismatch.stopReason, 'APPROVAL_OPERATION_MISMATCH');

  // Failed write NEVER retries (even when maxRetries > 0)
  let writeAttempts = 0;
  const noRetryRes = await runOrchestrator({
    taskId: 't-write',
    sessionId: 's-write',
    taskPrompt: 'Apply patch',
    mode: 'guarded_write',
    authenticatedSender: 'ivan-host-uid-501',
    approval: validWriteApproval,
    approvalHmacKey: TEST_HMAC_KEY,
    maxRetries: 3,
    workspaceRoot: repoDir,
    env: writeEnabledEnv,
    plannerFn: async () => writeProposal,
    workerFn: async () => {
      writeAttempts += 1;
      throw new Error('partial write failure');
    },
  });
  assert.equal(writeAttempts, 1);
  assert.equal(noRetryRes.status, 'stopped');
  assert.equal(noRetryRes.stopReason, 'WRITE_FAILED_NO_RETRY');

  // Fresh single-use approval succeeds against clean committed repo HEAD
  const freshWriteApproval = createHostApproval({
    host: TEST_HOST,
    authenticatedSender: 'ivan-host-uid-501',
    taskId: 't-write',
    sessionId: 's-write',
    workspaceRoot: repoDir,
    allowedActions: ['delegate_worker:write'],
    operationDigest: opDigest,
    g6Review: signedG6,
    hmacKey: TEST_HMAC_KEY,
  });
  const allowed = await runOrchestrator({
    taskId: 't-write',
    sessionId: 's-write',
    taskPrompt: 'Apply patch',
    mode: 'guarded_write',
    authenticatedSender: 'ivan-host-uid-501',
    approval: freshWriteApproval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: repoDir,
    env: writeEnabledEnv,
    plannerFn: async ({ step }) =>
      step === 1
        ? writeProposal
        : JSON.stringify({ action: 'final_answer', summary: 'Patch applied.', confidence: 'high' }),
    workerFn: async () => ({ stdout: 'PATCH_APPLIED' }),
  });
  assert.equal(allowed.status, 'completed');
  assert.equal(allowed.steps[0].executed, true);
});

test('Phase 6: enforces Muse personal-use/data restrictions, step limits, and uncertain result stops', async () => {
  const tmpDir = makeTmpDir();
  const env = setupVerifiedEnv(tmpDir);

  const museBlocked = await runOrchestrator({
    taskId: 't-muse',
    sessionId: 's-muse',
    taskPrompt: 'Brainstorm ideas',
    mode: 'plan_only',
    workspaceRoot: tmpDir,
    env: { ...env, MUSE_APP_ENABLED: '1', MUSE_USAGE_SCOPE: 'commercial' },
    plannerFn: async () =>
      JSON.stringify({
        action: 'delegate_worker',
        worker: 'muse-app',
        mode: 'read_only',
        prompt: 'Brainstorm UI copy',
        reason: 'Low-cost exploration',
      }),
  });
  assert.equal(museBlocked.status, 'stopped');
  assert.equal(museBlocked.stopReason, 'MUSE_POLICY_REJECTED');

  const uncertain = await runOrchestrator({
    taskId: 't-unc',
    sessionId: 's-unc',
    taskPrompt: 'Decide',
    mode: 'plan_only',
    workspaceRoot: tmpDir,
    env,
    plannerFn: async () =>
      JSON.stringify({
        action: 'final_answer',
        summary: 'Not sure which branch is right.',
        confidence: 'low',
      }),
  });
  assert.equal(uncertain.status, 'stopped');
  assert.equal(uncertain.stopReason, 'UNCERTAIN_RESULT');

  const approval = createHostApproval({
    host: TEST_HOST,
    authenticatedSender: 'ivan-host-uid-501',
    taskId: 't-steps',
    sessionId: 's-steps',
    workspaceRoot: tmpDir,
    allowedActions: ['delegate_worker:read_only'],
    maxUses: 2,
    hmacKey: TEST_HMAC_KEY,
  });
  const stepLimited = await runOrchestrator({
    taskId: 't-steps',
    sessionId: 's-steps',
    taskPrompt: 'Loop forever',
    mode: 'read_only_pilot',
    authenticatedSender: 'ivan-host-uid-501',
    approval,
    approvalHmacKey: TEST_HMAC_KEY,
    maxSteps: 2,
    workspaceRoot: tmpDir,
    env,
    plannerFn: async () =>
      JSON.stringify({
        action: 'delegate_worker',
        worker: 'codex',
        mode: 'read_only',
        prompt: 'Inspect again',
        reason: 'More checks',
      }),
    workerFn: async () => ({ stdout: 'ok' }),
  });
  assert.equal(stepLimited.status, 'stopped');
  assert.equal(stepLimited.stopReason, 'STEP_LIMIT_REACHED');
  assert.equal(stepLimited.steps.length, 2);
});
