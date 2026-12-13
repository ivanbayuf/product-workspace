import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { enforceEditProviderPolicy, PolicyError } from './provider-policy.mjs';
import { enforcePermittedUsage, MuseAdapterError } from '../muse/src/muse-adapter.mjs';

const exec = promisify(execFile);
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const delegateBin = path.join(repoRoot, 'global/bin/delegate');
const critiqueBin = path.join(repoRoot, 'global/bin/critique');

async function runCmd(cmd, args, options = {}) {
  try {
    const res = await exec(cmd, args, { maxBuffer: 4 * 1024 * 1024, ...options });
    return { code: 0, stdout: res.stdout, stderr: res.stderr };
  } catch (err) {
    return {
      code: typeof err.code === 'number' ? err.code : 1,
      stdout: err.stdout ?? '',
      stderr: err.stderr ?? err.message,
    };
  }
}

async function setupLinkedWorktree(prefix) {
  const baseDir = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), prefix)));
  const originRepo = path.join(baseDir, 'origin');
  const worktreeDir = path.join(baseDir, 'wt');
  const kitHome = path.join(baseDir, 'kit-home');
  const outDir = path.join(baseDir, 'out');

  await fs.mkdir(originRepo, { recursive: true });
  await fs.mkdir(kitHome, { recursive: true });
  await fs.mkdir(outDir, { recursive: true });

  await exec('git', ['init', '-q', '-b', 'main'], { cwd: originRepo });
  await exec('git', ['config', 'user.email', 'test@example.com'], { cwd: originRepo });
  await exec('git', ['config', 'user.name', 'Test User'], { cwd: originRepo });

  await fs.mkdir(path.join(originRepo, 'src'), { recursive: true });
  await fs.mkdir(path.join(originRepo, 'tests'), { recursive: true });
  await fs.mkdir(path.join(originRepo, 'docs/logs'), { recursive: true });

  await fs.writeFile(
    path.join(originRepo, 'src/math.mjs'),
    'export function add(a, b) {\n  return a + b + 1;\n}\n',
  );
  await fs.writeFile(
    path.join(originRepo, 'tests/math.test.mjs'),
    "import assert from 'node:assert/strict';\nimport { add } from '../src/math.mjs';\nassert.equal(add(2, 3), 5);\n",
  );
  await fs.writeFile(path.join(originRepo, 'docs/logs/PHASE3-TEST.md'), '# Task log: PHASE3-TEST\n');

  await exec('git', ['add', '.'], { cwd: originRepo });
  await exec('git', ['commit', '-q', '-m', 'init'], { cwd: originRepo });
  await exec('git', ['worktree', 'add', '-q', '-b', 'feat/muse-phase3', worktreeDir, 'main'], { cwd: originRepo });

  return { baseDir, originRepo, worktreeDir, kitHome, outDir };
}

test('provider-policy: enforces Muse personal scope, caller attestation, MUSE_SENSITIVE_DATA, and secret/JWT blocking', () => {
  const fakeJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
  assert.throws(
    () => enforceEditProviderPolicy({ provider: 'muse-app', usageScope: '', noThirdPartyData: true, authorizedFiles: ['src/a.mjs'], prompt: 'ok' }),
    (err) => err instanceof PolicyError && err.code === 'USAGE_POLICY_REJECTED',
  );
  assert.throws(
    () => enforceEditProviderPolicy({ provider: 'muse-app', usageScope: 'commercial', noThirdPartyData: true, authorizedFiles: ['src/a.mjs'], prompt: 'ok' }),
    (err) => err instanceof PolicyError && err.code === 'USAGE_POLICY_REJECTED',
  );
  assert.throws(
    () => enforceEditProviderPolicy({ provider: 'muse-app', usageScope: 'personal', noThirdPartyData: false, authorizedFiles: ['src/a.mjs'], prompt: 'ok' }),
    (err) => err instanceof PolicyError && err.code === 'USAGE_POLICY_REJECTED',
  );
  assert.throws(
    () => enforceEditProviderPolicy({ provider: 'muse-app', usageScope: 'personal', noThirdPartyData: true, taskTier: 'critical', authorizedFiles: ['src/a.mjs'], prompt: 'ok' }),
    (err) => err instanceof PolicyError && err.code === 'USAGE_POLICY_REJECTED',
  );
  assert.throws(
    () => enforceEditProviderPolicy({ provider: 'muse-app', usageScope: 'personal', noThirdPartyData: true, sensitive: true, authorizedFiles: ['src/a.mjs'], prompt: 'ok' }),
    (err) => err instanceof PolicyError && err.code === 'USAGE_POLICY_REJECTED',
  );
  assert.throws(
    () => enforceEditProviderPolicy({ provider: 'muse-app', usageScope: 'personal', noThirdPartyData: true, env: { MUSE_SENSITIVE_DATA: '1' }, authorizedFiles: ['src/a.mjs'], prompt: 'ok' }),
    (err) => err instanceof PolicyError && err.code === 'USAGE_POLICY_REJECTED',
  );
  for (const sensitivePath of ['.env', 'config/.env.local', 'secrets/key.pem', 'auth/pairing.json', 'credentials.json']) {
    assert.throws(
      () => enforceEditProviderPolicy({ provider: 'muse-app', usageScope: 'personal', noThirdPartyData: true, authorizedFiles: [sensitivePath], prompt: 'ok' }),
      (err) => err instanceof PolicyError && err.code === 'SENSITIVE_FILE_REJECTED',
    );
  }
  assert.throws(
    () => enforceEditProviderPolicy({
      provider: 'muse-app',
      usageScope: 'personal',
      noThirdPartyData: true,
      authorizedFiles: ['src/a.mjs'],
      prompt: 'check token ghp_1234567890abcdefghij123456',
    }),
    (err) => err instanceof PolicyError && err.code === 'SECRET_CONTENT_REJECTED',
  );
  assert.throws(
    () => enforceEditProviderPolicy({
      provider: 'muse-app',
      usageScope: 'personal',
      noThirdPartyData: true,
      authorizedFiles: ['src/a.mjs'],
      prompt: `auth ${fakeJwt}`,
    }),
    (err) => err instanceof PolicyError && err.code === 'SECRET_CONTENT_REJECTED',
  );
  assert.throws(
    () => enforceEditProviderPolicy({
      provider: 'muse-app',
      usageScope: 'personal',
      noThirdPartyData: true,
      authorizedFiles: ['src/a.mjs'],
      prompt: 'inspect file',
      fileContents: { 'src/a.mjs': `export const token = "${fakeJwt}";\n` },
    }),
    (err) => err instanceof PolicyError && err.code === 'SECRET_CONTENT_REJECTED',
  );
  assert.throws(
    () => enforcePermittedUsage({ prompt: `jwt=${fakeJwt}`, usageScope: 'personal' }),
    (err) => err instanceof MuseAdapterError && err.code === 'USAGE_POLICY_REJECTED',
  );
  assert.doesNotThrow(() => enforceEditProviderPolicy({
    provider: 'muse-app',
    usageScope: 'personal',
    noThirdPartyData: true,
    taskTier: 'standard',
    authorizedFiles: ['src/math.mjs'],
    prompt: 'Fix off-by-one bug in add()',
    fileContents: { 'src/math.mjs': 'export const add = (a, b) => a + b;\n' },
  }));
});

test('delegate muse-app --advisory-review: read-only non-G6 framing, policy enforcement, and critique block', async () => {
  const { baseDir, worktreeDir, kitHome, outDir } = await setupLinkedWorktree('muse-advisory-');
  try {
    const stubScript = path.join(baseDir, 'stub-advisory.sh');
    await fs.writeFile(
      stubScript,
      `#!/usr/bin/env bash
alias_name="$1"
out_file="$2"
cat > "$out_file" <<'EOF'
## Advisory Review (Non-G6)
- [suggestion] src/math.mjs: add(a, b) adds an extra + 1.

===SUMMARY===
STATUS: done
GIST: Found an off-by-one bug in add().
NEEDS IVAN: no
OPEN: none
===END===
EOF
`,
      { mode: 0o700 },
    );

    const baseEnv = {
      ...process.env,
      KIT_HOME: kitHome,
      ORCA_AGENT_SESSION_ID: 'test-session',
      DELEGATE_TEST_RUN: stubScript,
      MUSE_APP_ENABLED: '1',
      MUSE_USAGE_SCOPE: 'personal',
      MUSE_NO_THIRD_PARTY_DATA: '1',
    };

    const reviewOut = path.join(outDir, 'advisory.md');
    const ok = await runCmd(
      delegateBin,
      [
        'muse-app',
        'Review src/math.mjs for logic bugs',
        '--advisory-review',
        '--in', 'src/math.mjs',
        '--out', reviewOut,
        '--task', 'PHASE3-TEST',
      ],
      { cwd: worktreeDir, env: baseEnv },
    );
    assert.equal(ok.code, 0, `expected advisory review success, got stderr: ${ok.stderr}\nstdout: ${ok.stdout}`);
    assert.match(await fs.readFile(reviewOut, 'utf8'), /Advisory Review \(Non-G6\)/);

    const promptFiles = (await fs.readdir(path.join(kitHome, 'prompts'))).filter((f) => f.endsWith('.muse'));
    assert.ok(promptFiles.length >= 1, 'expected a .muse prompt file');
    const musePrompt = await fs.readFile(path.join(kitHome, 'prompts', promptFiles[0]), 'utf8');
    assert.match(musePrompt, /advisory code review/i);
    assert.match(musePrompt, /not a formal G6 cross-family review/i);

    const logContent = await fs.readFile(path.join(worktreeDir, 'docs/logs/PHASE3-TEST.md'), 'utf8');
    assert.match(logContent, /wrote advisory review \(non-G6\)/);
    assert.doesNotMatch(logContent, /round:muse-app/);

    // Policy blocks raw secret in --in file before running Muse
    const secretFile = path.join(worktreeDir, 'src/leaked.mjs');
    await fs.writeFile(secretFile, 'export const k = "ghp_1234567890abcdefghij123456";\n');
    const blockedSecret = await runCmd(
      delegateBin,
      [
        'muse-app',
        'Review src/leaked.mjs',
        '--advisory-review',
        '--in', 'src/leaked.mjs',
        '--out', path.join(outDir, 'secret-review.md'),
        '--task', 'PHASE3-TEST',
      ],
      { cwd: worktreeDir, env: baseEnv },
    );
    assert.notEqual(blockedSecret.code, 0);
    assert.match(blockedSecret.stderr + blockedSecret.stdout, /Muse policy check rejected/i);

    // Blocks raw JWT in --in file before running Muse
    const jwtFile = path.join(worktreeDir, 'src/jwt.mjs');
    await fs.writeFile(jwtFile, 'export const t = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";\n');
    const blockedJwt = await runCmd(
      delegateBin,
      ['muse-app', 'Review src/jwt.mjs', '--advisory-review', '--in', 'src/jwt.mjs', '--out', path.join(outDir, 'jwt-review.md'), '--task', 'PHASE3-TEST'],
      { cwd: worktreeDir, env: baseEnv },
    );
    assert.notEqual(blockedJwt.code, 0);
    assert.match(blockedJwt.stderr + blockedJwt.stdout, /Muse policy check rejected/i);

    // Blocks missing caller attestation (MUSE_NO_THIRD_PARTY_DATA)
    const blockedAttestation = await runCmd(
      delegateBin,
      ['muse-app', 'Review src/math.mjs', '--advisory-review', '--in', 'src/math.mjs', '--out', path.join(outDir, 'no-attest.md'), '--task', 'PHASE3-TEST'],
      { cwd: worktreeDir, env: { ...baseEnv, MUSE_NO_THIRD_PARTY_DATA: '0' } },
    );
    assert.notEqual(blockedAttestation.code, 0);
    assert.match(blockedAttestation.stderr + blockedAttestation.stdout, /MUSE_NO_THIRD_PARTY_DATA=1/);

    // Blocks MUSE_SENSITIVE_DATA=1 at earliest preflight
    const blockedSensitiveEnv = await runCmd(
      delegateBin,
      ['muse-app', 'Review src/math.mjs', '--advisory-review', '--in', 'src/math.mjs', '--out', path.join(outDir, 'sens-env.md'), '--task', 'PHASE3-TEST'],
      { cwd: worktreeDir, env: { ...baseEnv, MUSE_SENSITIVE_DATA: '1' } },
    );
    assert.notEqual(blockedSensitiveEnv.code, 0);
    assert.match(blockedSensitiveEnv.stderr + blockedSensitiveEnv.stdout, /MUSE_SENSITIVE_DATA=1/);

    // Blocks commercial scope
    const blockedCommercial = await runCmd(
      delegateBin,
      [
        'muse-app',
        'Review src/math.mjs',
        '--advisory-review',
        '--in', 'src/math.mjs',
        '--out', path.join(outDir, 'commercial-review.md'),
        '--task', 'PHASE3-TEST',
      ],
      { cwd: worktreeDir, env: { ...baseEnv, MUSE_USAGE_SCOPE: 'commercial' } },
    );
    assert.notEqual(blockedCommercial.code, 0);

    // Muse is its own family (Ivan 2026-12-13), so it may check another family's work (--review-of claude)
    const museG6 = await runCmd(
      delegateBin,
      [
        'muse-app',
        'Formal review',
        '--review-of', 'claude',
        '--in', 'src/math.mjs',
        '--out', path.join(outDir, 'g6-muse.md'),
        '--task', 'PHASE3-TEST',
      ],
      { cwd: worktreeDir, env: baseEnv },
    );
    assert.doesNotMatch(museG6.stderr + museG6.stdout, /formal cross-family reviewer/i);

    // ...but never its own family's work
    const museSelf = await runCmd(
      delegateBin,
      ['muse-app', 'Self review', '--review-of', 'muse-app', '--in', 'src/math.mjs',
        '--out', path.join(outDir, 'g6-self.md'), '--task', 'PHASE3-TEST'],
      { cwd: worktreeDir, env: baseEnv },
    );
    assert.notEqual(museSelf.code, 0);
    assert.match(museSelf.stderr + museSelf.stdout, /author's family/i);

    // Allows native reviewer (claude) to review Muse-authored work (--review-of muse-app)
    const nativeReviewOut = path.join(outDir, 'native-review.md');
    const nativeReview = await runCmd(
      delegateBin,
      [
        'claude',
        'Review Muse patch',
        '--review-of', 'muse-app',
        '--in', 'src/math.mjs',
        '--out', nativeReviewOut,
        '--task', 'PHASE3-TEST',
      ],
      { cwd: worktreeDir, env: baseEnv },
    );
    assert.equal(nativeReview.code, 0, `expected claude --review-of muse-app to succeed: ${nativeReview.stderr}`);

    // critique skips Muse where it may not run (sensitive data)
    const blockedCritique = await runCmd(
      critiqueBin,
      ['src/math.mjs', '--only', 'muse-app', '--review-of', 'claude', '--task', 'PHASE3-TEST'],
      { cwd: worktreeDir, env: { ...baseEnv, MUSE_SENSITIVE_DATA: '1' } },
    );
    assert.notEqual(blockedCritique.code, 0);
    assert.match(blockedCritique.stderr + blockedCritique.stdout, /skipping critic muse-app \(Muse is not allowed here/i);
  } finally {
    await fs.rm(baseDir, { recursive: true, force: true });
  }
});

test('delegate muse-app --edit: controlled code writing, bug fixing, approval digest gate, and restrictions', async () => {
  const { baseDir, worktreeDir, kitHome, outDir } = await setupLinkedWorktree('muse-edit-');
  try {
    const stubEdit = path.join(baseDir, 'stub-edit.sh');
    await fs.writeFile(
      stubEdit,
      `#!/usr/bin/env bash
alias_name="$1"
out_file="$2"
if [ "$alias_name" = "gem-app" ] && [ "\${STUB_MODE:-}" = "gemfail" ]; then
  exit 1
elif [ "$alias_name" = "muse-app" ] && [ "\${STUB_MODE:-}" = "musefail" ]; then
  exit 1
elif [ "$alias_name" = "muse-app" ] || [ "$alias_name" = "agy-neon" ] || { [ "$alias_name" = "gem-app" ] && [ "\${STUB_MODE:-}" = "musefail" ]; }; then
  if [ "\${STUB_MODE:-bugfix}" = "newfile" ]; then
    cat > "$out_file" <<'EOF'
<<<EDIT_PATCH>>>
FILE: src/sub/subtract.mjs
<<<SEARCH>>>

===REPLACE===
export function subtract(a, b) {
  return a - b;
}
<<<END_BLOCK>>>
<<<END_PATCH>>>
===END===
EOF
  elif [ "\${STUB_MODE:-bugfix}" = "write" ]; then
    cat > "$out_file" <<'EOF'
<<<EDIT_PATCH>>>
FILE: src/math.mjs
<<<SEARCH>>>
export function add(a, b) {
  return a + b + 1;
}
===REPLACE===
export function add(a, b) {
  return a + b + 1;
}

export function subtract(a, b) {
  return a - b;
}
<<<END_BLOCK>>>
<<<END_PATCH>>>
===END===
EOF
  else
    cat > "$out_file" <<'EOF'
<<<EDIT_PATCH>>>
FILE: src/math.mjs
<<<SEARCH>>>
export function add(a, b) {
  return a + b + 1;
}
===REPLACE===
export function add(a, b) {
  return a + b;
}
<<<END_BLOCK>>>
<<<END_PATCH>>>
===END===
EOF
  fi
else
  cat > "$out_file" <<'EOF'
VERDICT: pass
===END===
EOF
fi
`,
      { mode: 0o700 },
    );

    const baseEnv = {
      ...process.env,
      KIT_HOME: kitHome,
      ORCA_AGENT_SESSION_ID: 'test-session',
      DELEGATE_TEST_RUN: stubEdit,
      CONSUMER_EDIT_ENABLED: '1',
      MUSE_APP_ENABLED: '1',
      MUSE_USAGE_SCOPE: 'personal',
      MUSE_NO_THIRD_PARTY_DATA: '1',
    };

    // Restriction checks
    const disabledEdit = await runCmd(
      delegateBin,
      ['muse-app', 'Fix add()', '--edit', '--edit-files', 'src/math.mjs', '--edit-test', 'tests/math.test.mjs', '--task', 'PHASE3-TEST', '--out', path.join(outDir, 'disabled.json')],
      { cwd: worktreeDir, env: { ...baseEnv, CONSUMER_EDIT_ENABLED: '0' } },
    );
    assert.notEqual(disabledEdit.code, 0);

    // Muse writes by default only in a listed personal repo; the whiteboard app (for sale) is never listed.
    const optinEnv = { ...baseEnv, MUSE_PERSONAL_REPOS: 'heartbreak-recovery' };
    for (const key of ['CONSUMER_EDIT_ENABLED', 'MUSE_APP_ENABLED', 'MUSE_USAGE_SCOPE', 'MUSE_NO_THIRD_PARTY_DATA']) {
      delete optinEnv[key];
    }
    const museRepoEdit = async (repo, out) => {
      await exec('git', ['remote', 'add', 'origin', `https://example.invalid/ivan/${repo}.git`], { cwd: worktreeDir });
      try {
        return await runCmd(
          delegateBin,
          ['muse-app', 'Fix off-by-one bug in add()', '--edit', '--edit-files', 'src/math.mjs', '--edit-test', 'tests/math.test.mjs',
            '--task', 'PHASE3-TEST', '--out', path.join(outDir, out)],
          { cwd: worktreeDir, env: { ...optinEnv, STUB_MODE: 'bugfix' } },
        );
      } finally {
        await exec('git', ['remote', 'remove', 'origin'], { cwd: worktreeDir });
      }
    };
    const personalEdit = await museRepoEdit('heartbreak-recovery', 'personal.json');
    assert.equal(personalEdit.code, 0, `${personalEdit.stderr}\n${personalEdit.stdout}`);
    assert.equal(JSON.parse(await fs.readFile(path.join(outDir, 'personal.json'), 'utf8')).author, 'muse-app');
    const whiteboardEdit = await museRepoEdit('whiteboard-practice', 'whiteboard.json');
    assert.notEqual(whiteboardEdit.code, 0);
    assert.match(whiteboardEdit.stderr, /Controlled consumer editing is disabled/);

    const commercialEdit = await runCmd(
      delegateBin,
      ['muse-app', 'Fix add()', '--edit', '--edit-files', 'src/math.mjs', '--edit-test', 'tests/math.test.mjs', '--task', 'PHASE3-TEST', '--out', path.join(outDir, 'commercial.json')],
      { cwd: worktreeDir, env: { ...baseEnv, MUSE_USAGE_SCOPE: 'commercial' } },
    );
    assert.notEqual(commercialEdit.code, 0);

    const missingAttestationEdit = await runCmd(
      delegateBin,
      ['muse-app', 'Fix add()', '--edit', '--edit-files', 'src/math.mjs', '--edit-test', 'tests/math.test.mjs', '--task', 'PHASE3-TEST', '--out', path.join(outDir, 'no-attest-edit.json')],
      { cwd: worktreeDir, env: { ...baseEnv, MUSE_NO_THIRD_PARTY_DATA: '0' } },
    );
    assert.notEqual(missingAttestationEdit.code, 0);

    const sensitiveEnvEdit = await runCmd(
      delegateBin,
      ['muse-app', 'Fix add()', '--edit', '--edit-files', 'src/math.mjs', '--edit-test', 'tests/math.test.mjs', '--task', 'PHASE3-TEST', '--out', path.join(outDir, 'sens-edit.json')],
      { cwd: worktreeDir, env: { ...baseEnv, MUSE_SENSITIVE_DATA: '1' } },
    );
    assert.notEqual(sensitiveEnvEdit.code, 0);

    const museReviewerBlocked = await runCmd(
      delegateBin,
      ['muse-app', 'Fix add()', '--edit', '--edit-files', 'src/math.mjs', '--edit-test', 'tests/math.test.mjs', '--task', 'PHASE3-TEST', '--out', path.join(outDir, 'bad-rev.json')],
      { cwd: worktreeDir, env: { ...baseEnv, CONSUMER_EDIT_REVIEWER: 'muse-app' } },
    );
    assert.notEqual(museReviewerBlocked.code, 0);

    const plainEditBlocked = await runCmd(
      delegateBin,
      ['muse-app', 'Edit directly', '--edit', '--task', 'PHASE3-TEST', '--out', path.join(outDir, 'plain-edit.md')],
      { cwd: worktreeDir, env: baseEnv },
    );
    assert.notEqual(plainEditBlocked.code, 0);

    // 1) Controlled code writing proposal
    const writeProposalPath = path.join(outDir, 'write-proposal.json');
    const writeRes = await runCmd(
      delegateBin,
      [
        'muse-app',
        'Add subtract helper to src/math.mjs',
        '--edit',
        '--edit-files', 'src/math.mjs',
        '--edit-test', 'tests/math.test.mjs',
        '--task', 'PHASE3-TEST',
        '--out', writeProposalPath,
      ],
      { cwd: worktreeDir, env: { ...baseEnv, STUB_MODE: 'write' } },
    );
    assert.equal(writeRes.code, 0, `controlled write failed: ${writeRes.stderr}\n${writeRes.stdout}`);
    const writeRaw = await fs.readFile(writeProposalPath, 'utf8');
    const writeSha = createHash('sha256').update(writeRaw).digest('hex');
    assert.match(writeRes.stdout, new RegExp(`Approval required for SHA-256 ${writeSha}`));
    const writeProposal = JSON.parse(writeRaw);
    assert.equal(writeProposal.editor, 'muse-app');
    assert.deepEqual(writeProposal.reviewers, ['gem-app-hydrogen', 'agy-sonnet', 'claude']);
    assert.equal(writeProposal.author, 'muse-app');
    assert.match(JSON.stringify(writeProposal.diff), /export function subtract/);

    // 2) Controlled bug fixing proposal
    const bugfixProposalPath = path.join(outDir, 'bugfix-proposal.json');
    const bugfixRes = await runCmd(
      delegateBin,
      [
        'muse-app',
        'Fix off-by-one bug in add()',
        '--edit',
        '--edit-files', 'src/math.mjs',
        '--edit-test', 'tests/math.test.mjs',
        '--task', 'PHASE3-TEST',
        '--out', bugfixProposalPath,
      ],
      { cwd: worktreeDir, env: { ...baseEnv, STUB_MODE: 'bugfix' } },
    );
    assert.equal(bugfixRes.code, 0, `controlled bugfix failed: ${bugfixRes.stderr}\n${bugfixRes.stdout}`);
    const bugfixRaw = await fs.readFile(bugfixProposalPath, 'utf8');
    const bugfixSha = createHash('sha256').update(bugfixRaw).digest('hex');
    assert.match(bugfixRes.stdout, new RegExp(`Approval required for SHA-256 ${bugfixSha}`));
    const bugfixProposal = JSON.parse(bugfixRaw);
    assert.equal(bugfixProposal.editor, 'muse-app');
    assert.match(JSON.stringify(bugfixProposal.diff), /return a \+ b;/);

    // Worktree must remain completely clean before approval
    const statusBefore = (await exec('git', ['status', '--porcelain'], { cwd: worktreeDir })).stdout.trim();
    assert.equal(statusBefore, '');

    // Wrong approval digest fails closed
    const badApprove = await runCmd(
      delegateBin,
      [
        'muse-app',
        'Fix off-by-one bug in add()',
        '--edit',
        '--edit-files', 'src/math.mjs',
        '--edit-test', 'tests/math.test.mjs',
        '--edit-patch', bugfixProposalPath,
        '--edit-approve', '0'.repeat(64),
        '--task', 'PHASE3-TEST',
        '--out', path.join(outDir, 'applied-bad.txt'),
      ],
      { cwd: worktreeDir, env: baseEnv },
    );
    assert.notEqual(badApprove.code, 0);
    assert.match(badApprove.stderr, /Approval does not match the proposal digest/i);

    // New files (GEM-EDIT-AUTO-001): an untracked path in --edit-files is created by an empty SEARCH block
    const newProposalPath = path.join(outDir, 'new-proposal.json');
    const newRes = await runCmd(
      delegateBin,
      ['muse-app', 'Add a subtract module', '--edit', '--edit-files', 'src/sub/subtract.mjs',
        '--edit-test', 'tests/math.test.mjs', '--task', 'PHASE3-TEST', '--out', newProposalPath],
      { cwd: worktreeDir, env: { ...baseEnv, STUB_MODE: 'newfile' } },
    );
    assert.equal(newRes.code, 0, `new-file proposal failed: ${newRes.stderr}\n${newRes.stdout}`);
    const newProposal = JSON.parse(await fs.readFile(newProposalPath, 'utf8'));
    assert.deepEqual(newProposal.newFiles, ['src/sub/subtract.mjs']);
    assert.equal(newProposal.diff[0].created, true);
    await assert.rejects(fs.lstat(path.join(worktreeDir, 'src/sub')), { code: 'ENOENT' });

    // Runs before the --edit-auto apply below, which leaves the worktree changed when the sandbox is available.
    // Same-family backups (Ivan, 2026-12-13): gem-app -> Gemini neon on Agy, agy-sonnet -> Claude Sonnet
    const fakeBin = path.join(baseDir, 'fake-bin');
    await fs.mkdir(fakeBin);
    await fs.writeFile(path.join(fakeBin, 'gemini-app'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    const gemEnv = { ...baseEnv, PATH: `${fakeBin}:${process.env.PATH}`, STUB_MODE: 'gemfail' };
    const backupOut = path.join(outDir, 'gem-backup.json');
    const backupRes = await runCmd(
      delegateBin,
      ['gem-app', 'Fix off-by-one bug in add()', '--edit', '--edit-files', 'src/math.mjs',
        '--edit-test', 'tests/math.test.mjs', '--task', 'PHASE3-TEST', '--out', backupOut],
      { cwd: worktreeDir, env: gemEnv },
    );
    assert.equal(backupRes.code, 0, `${backupRes.stderr}\n${backupRes.stdout}`);
    assert.match(backupRes.stdout, /gem-app did not finish; agy-neon \(same model family\) takes over/);
    const backupProposal = JSON.parse(await fs.readFile(backupOut, 'utf8'));
    assert.equal(backupProposal.editor, 'gem-app');
    assert.equal(backupProposal.author, 'agy-neon');

    const noBackup = await runCmd(
      delegateBin,
      ['gem-app', 'Fix add()', '--edit', '--edit-files', 'src/math.mjs', '--edit-test', 'tests/math.test.mjs',
        '--task', 'PHASE3-TEST', '--out', path.join(outDir, 'gem-nobackup.json')],
      { cwd: worktreeDir, env: { ...gemEnv, CONSUMER_EDIT_BACKUP: '' } },
    );
    assert.notEqual(noBackup.code, 0);
    assert.match(noBackup.stderr, /Delegated gem-app worker did not complete/);

    // Writing code: Muse first, Gem app when Muse fails or is busy (Ivan, 2026-12-13)
    const museFailOut = path.join(outDir, 'muse-backup.json');
    const museFail = await runCmd(
      delegateBin,
      ['muse-app', 'Fix off-by-one bug in add()', '--edit', '--edit-files', 'src/math.mjs',
        '--edit-test', 'tests/math.test.mjs', '--task', 'PHASE3-TEST', '--out', museFailOut],
      { cwd: worktreeDir, env: { ...baseEnv, PATH: `${fakeBin}:${process.env.PATH}`, STUB_MODE: 'musefail' } },
    );
    assert.equal(museFail.code, 0, `${museFail.stderr}\n${museFail.stdout}`);
    assert.match(museFail.stdout, /muse-app did not finish; gem-app .* takes over/);
    const museFailProposal = JSON.parse(await fs.readFile(museFailOut, 'utf8'));
    assert.equal(museFailProposal.editor, 'muse-app');
    assert.equal(museFailProposal.author, 'gem-app');

    // --edit-auto refuses a caller-supplied approval, then approves its own proposal (GEM-EDIT-AUTO-001)
    const autoWithApproval = await runCmd(
      delegateBin,
      ['muse-app', 'Fix add()', '--edit', '--edit-auto', '--edit-files', 'src/math.mjs', '--edit-test', 'tests/math.test.mjs',
        '--edit-patch', bugfixProposalPath, '--edit-approve', bugfixSha, '--task', 'PHASE3-TEST', '--out', path.join(outDir, 'auto-bad.txt')],
      { cwd: worktreeDir, env: baseEnv },
    );
    assert.notEqual(autoWithApproval.code, 0);
    assert.match(autoWithApproval.stderr, /--edit-auto makes and applies its own proposal/);

    const autoOut = path.join(outDir, 'auto-applied.txt');
    // A proposal left by an earlier stopped try must not block the rerun.
    await fs.writeFile(`${autoOut}.proposal.json`, 'stale');
    const autoRes = await runCmd(
      delegateBin,
      ['muse-app', 'Fix off-by-one bug in add()', '--edit', '--edit-auto', '--edit-files', 'src/math.mjs',
        '--edit-test', 'tests/math.test.mjs', '--task', 'PHASE3-TEST', '--out', autoOut],
      { cwd: worktreeDir, env: { ...baseEnv, STUB_MODE: 'bugfix' } },
    );
    const autoRaw = await fs.readFile(`${autoOut}.proposal.json`, 'utf8');
    const autoSha = createHash('sha256').update(autoRaw).digest('hex');
    assert.match(autoRes.stdout, new RegExp(`Auto-approving ${autoSha}`), `${autoRes.stderr}\n${autoRes.stdout}`);
  } finally {
    await fs.rm(baseDir, { recursive: true, force: true });
  }
});

test('delegate muse-app: a failed Muse call is never retried and the step moves to the next model; account problems block Muse', async () => {
  const { baseDir, worktreeDir, kitHome, outDir } = await setupLinkedWorktree('muse-stop-');
  try {
    const callLog = path.join(baseDir, 'calls.log');
    const stubFail = path.join(baseDir, 'stub-fail.sh');
    await fs.writeFile(
      stubFail,
      `#!/usr/bin/env bash
alias_name="$1"
echo "$alias_name" >> "${callLog}"
case "\${STUB_FAIL_MODE:-quota}" in
  quota)
    echo "429 rate limit / quota exceeded" >&2
    exit 1
    ;;
  revoked)
    echo "token revoked by provider" >&2
    exit 1
    ;;
  auth)
    echo "[muse-app:PROVIDER_DISABLED] unauthorized" >&2
    exit 78
    ;;
  unknown_gateway)
    echo "[muse-app:GATEWAY_FAILED] Muse request failed. See the status code." >&2
    exit 42
    ;;
  unknown_transport)
    echo "[muse-app:TRANSPORT_ERROR] Muse request failed. See the status code." >&2
    exit 1
    ;;
esac
`,
      { mode: 0o700 },
    );

    const baseEnv = {
      ...process.env,
      KIT_HOME: kitHome,
      ORCA_AGENT_SESSION_ID: 'test-session',
      DELEGATE_TEST_RUN: stubFail,
      MUSE_APP_ENABLED: '1',
      MUSE_USAGE_SCOPE: 'personal',
      MUSE_NO_THIRD_PARTY_DATA: '1',
    };

    const blocksFile = path.join(kitHome, 'model-blocks.env');
    const blocked = { quota: true, revoked: true, auth: false, unknown_gateway: false, unknown_transport: false };
    for (const mode of ['quota', 'revoked', 'auth', 'unknown_gateway', 'unknown_transport']) {
      await fs.rm(callLog, { force: true });
      await fs.rm(blocksFile, { force: true });
      const res = await runCmd(
        delegateBin,
        [
          'muse-app',
          'Explain src/math.mjs',
          '--in', 'src/math.mjs',
          '--fallback', 'claude',
          '--out', path.join(outDir, `stop-${mode}.md`),
          '--task', 'PHASE3-TEST',
        ],
        { cwd: worktreeDir, env: { ...baseEnv, STUB_FAIL_MODE: mode } },
      );
      // The stub fails every model, so the step still ends in failure, but only after the next model was tried.
      assert.notEqual(res.code, 0, `expected failure for ${mode}`);
      assert.match(res.stdout + res.stderr, /no retry/i);
      const calls = (await fs.readFile(callLog, 'utf8')).trim().split('\n').filter(Boolean);
      assert.equal(calls[0], 'muse-app', `Muse goes first for ${mode}, got ${calls.join(',')}`);
      assert.equal(calls.filter((c) => c === 'muse-app').length, 1, `Muse is never retried for ${mode}, got ${calls.join(',')}`);
      assert.ok(calls.includes('claude'), `the step moves to the next model for ${mode}, got ${calls.join(',')}`);
      const blocks = await fs.readFile(blocksFile, 'utf8').catch(() => '');
      assert.equal(/^muse-app=/m.test(blocks), blocked[mode], `Muse blocked after ${mode}: expected ${blocked[mode]}`);
    }
  } finally {
    await fs.rm(baseDir, { recursive: true, force: true });
  }
});
