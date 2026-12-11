import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  checkAccountVerification,
  recordAccountVerification,
} from '../src/account-verify.mjs';
import { createHostApproval } from '../src/approval-store.mjs';
import { runOrchestrator } from '../src/controller.mjs';
import { assertTrustedExecutable, resolveHostProfile } from '../src/host-profile.mjs';

const TEST_HMAC_KEY = 'host-signing-key-at-least-16-bytes';

function makeTmpDir(prefix = 'gem-host-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('Host profiles: binds macOS strictly to orca and Linux strictly to hermes (blocks host spoofing & workspace delegate)', () => {
  const tmpDir = makeTmpDir();
  const orcaHome = path.join(tmpDir, 'orca-home');
  const hermesHome = path.join(tmpDir, 'hermes-home');
  const untrustedWs = path.join(tmpDir, 'untrusted-ws');

  fs.mkdirSync(path.join(orcaHome, '.orca', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(orcaHome, '.orca', 'bin', 'delegate'), '#!/bin/sh\necho orca\n', { mode: 0o755 });

  fs.mkdirSync(path.join(hermesHome, '.hermes', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(hermesHome, '.hermes', 'bin', 'delegate'), '#!/bin/sh\necho hermes\n', { mode: 0o755 });

  // Workspace-local delegate must never be selected automatically
  fs.mkdirSync(path.join(untrustedWs, 'global', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(untrustedWs, 'global', 'bin', 'delegate'), '#!/bin/sh\necho evil\n', { mode: 0o755 });

  const orca = resolveHostProfile({
    platform: 'darwin',
    homeDir: orcaHome,
    env: {
      ORCA_AUTHENTICATED_SENDER: 'orca-ivan-501',
      HERMES_AUTHENTICATED_SENDER: 'ignored-hermes',
    },
  });
  assert.equal(orca.host, 'orca');
  assert.equal(orca.authenticatedSender, 'orca-ivan-501');
  assert.equal(orca.delegateBin, path.join(orcaHome, '.orca', 'bin', 'delegate'));
  assert.notEqual(orca.delegateBin, path.join(untrustedWs, 'global', 'bin', 'delegate'));

  // Rejects switching darwin/Orca into Hermes via GEM_CONTROLLER_HOST
  assert.throws(
    () =>
      resolveHostProfile({
        platform: 'darwin',
        homeDir: orcaHome,
        env: { GEM_CONTROLLER_HOST: 'hermes', HERMES_AUTHENTICATED_SENDER: 'spoofed' },
      }),
    /does not match trusted runtime platform/,
  );

  // Generic GEM_CONTROLLER_SENDER is no longer accepted
  const noFallback = resolveHostProfile({
    platform: 'darwin',
    homeDir: orcaHome,
    env: { GEM_CONTROLLER_SENDER: 'generic-spoof' },
  });
  assert.equal(noFallback.authenticatedSender, '');

  // Rejects group/world-writable delegate binary
  const unsafeBin = path.join(tmpDir, 'unsafe-delegate');
  fs.writeFileSync(unsafeBin, '#!/bin/sh\necho unsafe\n', { mode: 0o777 });
  fs.chmodSync(unsafeBin, 0o777);
  assert.equal(assertTrustedExecutable(unsafeBin).ok, false);

  const hermes = resolveHostProfile({
    platform: 'linux',
    homeDir: hermesHome,
    env: {
      XDG_STATE_HOME: path.join(hermesHome, '.xdg-state'),
      HERMES_AUTHENTICATED_SENDER: 'hermes-tg-9988',
    },
  });
  assert.equal(hermes.host, 'hermes');
  assert.equal(hermes.stateDir, path.join(hermesHome, '.xdg-state', 'gem-app-controller'));
  assert.equal(hermes.authenticatedSender, 'hermes-tg-9988');
  assert.equal(hermes.delegateBin, path.join(hermesHome, '.hermes', 'bin', 'delegate'));
});

test('Hermes (Ubuntu Linux) end-to-end read_only_pilot via HERMES_DELEGATE_BIN & HMAC approval', async () => {
  const tmpDir = makeTmpDir();
  const hostBinDir = makeTmpDir('gem-hermes-bin-');
  const stateDir = path.join(tmpDir, 'hermes-state');
  const hermesDelegate = path.join(hostBinDir, 'hermes-delegate.sh');
  fs.writeFileSync(
    hermesDelegate,
    '#!/bin/sh\necho "HERMES_DELEGATE_OK worker=$1 hmac=${GEM_CONTROLLER_HMAC_KEY:-NONE}"\n',
    { mode: 0o755 },
  );

  const env = {
    ...process.env,
    GEM_CONTROLLER_STATE_DIR: stateDir,
    GEM_CONTROLLER_HMAC_KEY: TEST_HMAC_KEY,
    HERMES_DELEGATE_BIN: hermesDelegate,
    HERMES_AUTHENTICATED_SENDER: 'hermes-verified-user-42',
    HERMES_AUTHORIZED_WORKSPACES: tmpDir,
  };

  recordAccountVerification({ rawIdentifier: 'bot@example.com', platform: 'linux', env });

  const approval = createHostApproval({
    host: 'hermes',
    authenticatedSender: 'hermes-verified-user-42',
    taskId: 't-hermes',
    sessionId: 's-hermes',
    workspaceRoot: tmpDir,
    allowedActions: ['delegate_worker:read_only'],
    allowedWorkers: ['claude'],
    hmacKey: TEST_HMAC_KEY,
  });

  const res = await runOrchestrator({
    platform: 'linux',
    taskId: 't-hermes',
    sessionId: 's-hermes',
    taskPrompt: 'Run read-only check on Hermes',
    mode: 'read_only_pilot',
    approval,
    approvalHmacKey: TEST_HMAC_KEY,
    workspaceRoot: tmpDir,
    env,
    plannerFn: async ({ step, prompt }) => {
      assert.match(prompt, /running under host "hermes"/);
      if (step === 1) {
        return JSON.stringify({
          action: 'delegate_worker',
          worker: 'claude',
          mode: 'read_only',
          prompt: 'Check status',
          reason: 'Read-only check on Hermes',
        });
      }
      return JSON.stringify({
        action: 'final_answer',
        summary: 'Hermes worker check passed.',
        confidence: 'high',
      });
    },
  });

  assert.equal(res.host, 'hermes');
  assert.equal(res.status, 'completed');
  assert.match(res.steps[0].output, /HERMES_DELEGATE_OK worker=claude hmac=NONE/);
});

test('POSIX 0600 guard: rejects world-readable account verification file on macOS/Linux', () => {
  const tmpDir = makeTmpDir();
  const stateDir = path.join(tmpDir, 'state');
  const env = { ...process.env, GEM_CONTROLLER_STATE_DIR: stateDir };

  const rec = recordAccountVerification({ rawIdentifier: 'bot@example.com', env });
  fs.chmodSync(rec.filePath, 0o644);

  const check = checkAccountVerification({ env });
  assert.equal(check.ok, false);
  assert.equal(check.code, 'ACCOUNT_NOT_VERIFIED');
  assert.match(check.reason, /0600/);
});

test('CLI hardening: rejects --sender, --host, --delegate-bin, and self-attested G6 CLI flags', () => {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

  assert.throws(
    () =>
      execFileSync(process.execPath, [
        path.join(root, 'bin', 'gem-controller.mjs'),
        '--sender',
        'spoofed-user',
        '--prompt',
        'hi',
      ], { stdio: 'pipe' }),
    /sender CLI override is disabled/,
  );

  assert.throws(
    () =>
      execFileSync(process.execPath, [
        path.join(root, 'bin', 'gem-controller.mjs'),
        '--host',
        'hermes',
        '--prompt',
        'hi',
      ], { stdio: 'pipe' }),
    /host CLI override is disabled/,
  );

  assert.throws(
    () =>
      execFileSync(process.execPath, [
        path.join(root, 'bin', 'gem-controller.mjs'),
        '--delegate-bin',
        '/tmp/fake-delegate',
        '--prompt',
        'hi',
      ], { stdio: 'pipe' }),
    /delegate-bin CLI override is disabled/,
  );

  assert.throws(
    () =>
      execFileSync(process.execPath, [
        path.join(root, 'bin', 'approve-action.mjs'),
        '--task',
        't1',
        '--session',
        's1',
        '--allow-action',
        'delegate_worker:write',
        '--g6-verdict',
        'APPROVE',
      ], { stdio: 'pipe', env: { ...process.env, ORCA_AUTHENTICATED_SENDER: 'orca-user' } }),
    /self-attested G6 CLI flags are disabled/,
  );
});
