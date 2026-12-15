import test from 'node:test';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  runMusePrompt,
  acquireHostLock,
  assertCredentialPermissions,
  enforcePermittedUsage,
  resolveCredentialsDir,
  resolveLockDir,
  redactMuseSecrets,
  appendMuseSources,
  MuseAdapterError,
  PHASE1_MAX_CONCURRENT,
  PINNED_MUSE_CLIENT_DIST_DIR,
  resolveMaxConcurrent,
} from '../src/muse-adapter.mjs';
import { verifyPinnedInstall } from '../scripts/verify-pinned-install.mjs';

async function mkTempDir(prefix) {
  return fs.mkdtemp(path.join(os.tmpdir(), prefix));
}

test('muse-app: disabled by default when MUSE_APP_ENABLED is unset or 0', async () => {
  assert.equal(PHASE1_MAX_CONCURRENT, 1);
  await assert.rejects(
    () => runMusePrompt({ prompt: 'hello', env: {} }),
    (err) => err instanceof MuseAdapterError && err.code === 'PROVIDER_DISABLED' && err.exitCode === 78,
  );
  await assert.rejects(
    () => runMusePrompt({ prompt: 'hello', env: { MUSE_APP_ENABLED: '0' } }),
    (err) => err instanceof MuseAdapterError && err.code === 'PROVIDER_DISABLED',
  );
});

test('muse-app [BLOCKER: single active request + full lifecycle serialization]: blocks concurrent caller during connect, request, and credential refresh', async () => {
  const lockDir = await mkTempDir('muse-serial-');
  let releaseConnect;
  const connectStarted = new Promise((r) => { releaseConnect = r; });
  let continueConnect;
  const connectGate = new Promise((r) => { continueConnect = r; });
  let savedCreds = null;

  const firstRun = runMusePrompt({
    prompt: 'First request',
    env: { MUSE_APP_ENABLED: '1' },
    usageScope: 'personal',
    lockDir,
    initDelayMs: 0,
    deps: {
      skipPermCheck: true,
      loadCredentials: async () => ({ accessToken: 'tok-1', savedAt: 100 }),
      saveCredentials: async (next) => { savedCreds = next; },
      connectClient: async (opts) => {
        releaseConnect();
        await connectGate;
        await opts.onCredentials({ accessToken: 'tok-2', savedAt: 200 });
        return {
          sendMessage: async () => ({ messageId: 'm0', raw: {} }),
          chat: async function* () {
            yield { type: 'reply', messageId: 'm1', text: 'FIRST_OK', streamed: 'FIRST_OK', done: true, bound: true };
            yield { type: 'task-finished' };
          },
          close: () => {},
        };
      },
    },
  });

  // Wait until first run is inside connectClient() holding muse-host.lock
  await connectStarted;

  // Second concurrent request MUST fail closed immediately with HOST_BUSY (exit 75)
  await assert.rejects(
    () =>
      runMusePrompt({
        prompt: 'Second concurrent request',
        env: { MUSE_APP_ENABLED: '1' },
    usageScope: 'personal',
        lockDir,
        initDelayMs: 0,
        deps: {
          skipPermCheck: true,
          loadCredentials: async () => ({ accessToken: 'tok-1', savedAt: 100 }),
          saveCredentials: async () => {},
          connectClient: async () => { throw new Error('should never connect while host lock is held'); },
        },
      }),
    (err) => err instanceof MuseAdapterError && err.code === 'HOST_BUSY' && err.exitCode === 75,
  );

  // Release first run and verify completion + credential refresh + lock release
  continueConnect();
  const res = await firstRun;
  assert.equal(res.ok, true);
  assert.equal(res.text, 'FIRST_OK');
  assert.equal(res.refreshedCredentials, true);
  assert.equal(savedCreds.accessToken, 'tok-2');
  assert.equal(res.maxConcurrent, 1);

  // Host lock is now released — next sequential request succeeds
  const lockAfter = await acquireHostLock({ lockDir });
  assert.equal(await lockAfter.release(), true);
});

test('muse-app [BLOCKER: late connection closed after cancellation]: closes connectClient() that resolves after abort', async () => {
  const lockDir = await mkTempDir('muse-late-conn-');
  const ac = new AbortController();
  let resolveLateConnect;
  let markConnected;
  const connecting = new Promise((resolve) => { markConnected = resolve; });
  let lateClosed = 0;

  const p = runMusePrompt({
    prompt: 'Cancel before connect finishes',
    env: { MUSE_APP_ENABLED: '1' },
    usageScope: 'personal',
    lockDir,
    initDelayMs: 0,
    signal: ac.signal,
    deps: {
      skipPermCheck: true,
      loadCredentials: async () => ({ accessToken: 'tok', savedAt: 1 }),
      saveCredentials: async () => {},
      connectClient: () =>
        new Promise((resolve) => {
          markConnected();
          resolveLateConnect = () =>
            resolve({
              sendMessage: async () => ({ messageId: 'm0', raw: {} }),
              chat: async function* () {},
              close: () => { lateClosed++; },
            });
        }),
    },
  });

  // Abort while connectClient() is still pending
  await connecting;
  ac.abort();

  await assert.rejects(
    () => p,
    (err) => err instanceof MuseAdapterError && err.code === 'CANCELLED' && err.exitCode === 130,
  );

  // Now simulate connectClient() resolving LATE after runMusePrompt() already exited
  resolveLateConnect();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(lateClosed, 1, 'late-resolving connection must be closed immediately after cancellation');
});

test('kernel lock rejects competing owners and releases without deleting the lock file', async () => {
  const lockDir = await mkTempDir('muse-lock-');
  const first = await acquireHostLock({ lockDir });
  await assert.rejects(acquireHostLock({ lockDir }), { code: 'HOST_BUSY' });
  await first.release();
  const second = await acquireHostLock({ lockDir });
  await first.release();
  await assert.rejects(acquireHostLock({ lockDir }), { code: 'HOST_BUSY' });
  await second.release();
});

test('deadline covers credential load and keeps the host locked while work drains', async () => {
  const lockDir = await mkTempDir('muse-timeout-');
  for (const stage of ['loadCredentials', 'connectClient']) {
    let release;
    let started;
    const gate = new Promise((resolve) => { release = resolve; });
    const entered = new Promise((resolve) => { started = resolve; });
    const deps = {
      skipPermCheck: true,
      loadCredentials: async () => ({}),
      connectClient: async () => { throw Error('unexpected connect'); },
    };
    deps[stage] = async () => {
      started();
      await gate;
      return { close() {} };
    };
    const run = runMusePrompt({ lockDir, prompt: 'Personal example', usageScope: 'personal',
      env: { MUSE_APP_ENABLED: '1' }, timeoutSec: 0.2, deps });
    const expired = assert.rejects(run, { code: 'TIMEOUT' });
    await entered;
    await expired;
    await assert.rejects(acquireHostLock({ lockDir }), { code: 'HOST_BUSY' });
    release();
    let next;
    for (let tries = 0; tries < 50 && !next; tries++) {
      try { next = await acquireHostLock({ lockDir }); } catch (error) {
        assert.equal(error.code, 'HOST_BUSY');
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    }
    assert.ok(next);
    await next.release();
  }
});

test('muse-app [BLOCKER: response completion]: requires bound=true AND done=true AND task-finished; marks model/quota unverified', async () => {
  const lockDir = await mkTempDir('muse-comp-');
  const makeDeps = (events) => ({
    skipPermCheck: true,
    loadCredentials: async () => ({ accessToken: 'tok', savedAt: 1 }),
    saveCredentials: async () => {},
    sleep: async () => {},
    connectClient: async () => ({
      sendMessage: async () => ({ messageId: 'm0', raw: {} }),
      chat: async function* () {
        for (const ev of events) yield ev;
      },
      close: () => {},
    }),
  });

  // Rejects done=true without task-finished
  await assert.rejects(
    () =>
      runMusePrompt({
        prompt: 'Ping',
        env: { MUSE_APP_ENABLED: '1' },
    usageScope: 'personal',
        lockDir,
        initDelayMs: 0,
        deps: makeDeps([{ type: 'reply', messageId: 'm1', text: 'partial', streamed: 'partial', done: true, bound: true }]),
      }),
    (err) => err instanceof MuseAdapterError && err.code === 'INCOMPLETE_RESPONSE',
  );

  // Rejects task-finished without done=true
  await assert.rejects(
    () =>
      runMusePrompt({
        prompt: 'Ping',
        env: { MUSE_APP_ENABLED: '1' },
    usageScope: 'personal',
        lockDir,
        initDelayMs: 0,
        deps: makeDeps([
          { type: 'reply', messageId: 'm1', text: 'streaming', streamed: 'streaming', done: false, bound: true },
          { type: 'task-finished' },
        ]),
      }),
    (err) => err instanceof MuseAdapterError && err.code === 'INCOMPLETE_RESPONSE',
  );

  // Rejects unbound reply
  await assert.rejects(
    () =>
      runMusePrompt({
        prompt: 'Ping',
        env: { MUSE_APP_ENABLED: '1' },
    usageScope: 'personal',
        lockDir,
        initDelayMs: 0,
        deps: makeDeps([
          { type: 'reply', messageId: 'm1', text: 'leak', streamed: '', done: true, bound: false },
          { type: 'task-finished' },
        ]),
      }),
    (err) => err instanceof MuseAdapterError && err.code === 'INCOMPLETE_RESPONSE',
  );

  const ok = await runMusePrompt({
    prompt: 'Ping',
    env: { MUSE_APP_ENABLED: '1' },
    usageScope: 'personal',
    lockDir,
    initDelayMs: 0,
    deps: makeDeps([
      { type: 'reply', messageId: 'm1', text: 'MUSE_PHASE1_OK', streamed: 'MUSE_PHASE1_OK', done: true, bound: true },
      { type: 'task-finished' },
    ]),
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.text, 'MUSE_PHASE1_OK');
  assert.equal(ok.modelIdentity, 'unverified');
  assert.equal(ok.quotaAttribution, 'unverified');

  // Rescues done=true without task-finished when an explicit completion marker is present
  const rescued = await runMusePrompt({
    prompt: 'Ping',
    env: { MUSE_APP_ENABLED: '1' },
    usageScope: 'personal',
    lockDir,
    initDelayMs: 0,
    deps: makeDeps([{ type: 'reply', messageId: 'm1', text: 'Complete answer\n===END===', streamed: 'Complete answer\n===END===', done: true, bound: true }]),
  });
  assert.equal(rescued.ok, true);
  assert.equal(rescued.text, 'Complete answer\n===END===');
});

test('muse-app [BLOCKER: reproducible pinned install]: verifies vendor/muse-client SHA-256 manifest and zero /tmp path', async () => {
  assert.equal(PINNED_MUSE_CLIENT_DIST_DIR, fileURLToPath(new URL('../vendor/muse-client/dist', import.meta.url)));
  const res = await verifyPinnedInstall();
  assert.equal(res.ok, true);
  assert.equal(res.package, 'muse-client@0.4.0');
  assert.equal(res.ws, '8.23.1');
});

test('muse-app [BLOCKER: local permitted usage & cross-platform macOS/Ubuntu paths + perms]', async () => {
  assert.throws(
    () => enforcePermittedUsage({ prompt: 'ok', usageScope: 'personal', taskTier: 'critical' }),
    (err) => err instanceof MuseAdapterError && err.code === 'USAGE_POLICY_REJECTED' && err.exitCode === 77,
  );
  assert.throws(
    () => enforcePermittedUsage({ prompt: 'ok', usageScope: 'commercial' }),
    (err) => err instanceof MuseAdapterError && err.code === 'USAGE_POLICY_REJECTED',
  );
  assert.throws(
    () => enforcePermittedUsage({ usageScope: 'personal', prompt: 'Use key AKIAIOSFODNN7EXAMPLE' }),
    (err) => err instanceof MuseAdapterError && err.code === 'USAGE_POLICY_REJECTED',
  );

  assert.equal(
    resolveCredentialsDir({ platform: 'darwin', homeDir: '/Users/ivan', env: {} }),
    '/Users/ivan/Library/Application Support/MuseGadgetPair',
  );
  assert.equal(
    resolveCredentialsDir({ platform: 'linux', homeDir: '/home/hermes', env: {} }),
    '/home/hermes/.local/state/muse-gadget',
  );
  assert.equal(
    resolveLockDir({ homeDir: '/home/hermes' }),
    '/home/hermes/.muse-phase1-lock',
  );

  const dir = await mkTempDir('muse-perms-');
  await fs.chmod(dir, 0o700);
  await fs.writeFile(path.join(dir, 'pairing.json'), '{}', { mode: 0o600 });
  await fs.writeFile(path.join(dir, 'identity.json'), '{}', { mode: 0o600 });
  await fs.writeFile(path.join(dir, 'sdk_token'), 'tok', { mode: 0o644 });
  await assert.rejects(
    () => assertCredentialPermissions(dir),
    (err) => err instanceof MuseAdapterError && err.code === 'INSECURE_CREDENTIALS_PERMISSIONS',
  );
  await fs.chmod(path.join(dir, 'sdk_token'), 0o600);
  await assertCredentialPermissions(dir);

  assert.doesNotMatch(redactMuseSecrets('accessToken="secret_abc"'), /secret_abc/);
});

test('gateway transports prompts through stdin after local usage checks', async (t) => {
  const dir = await mkTempDir('muse-ssh-');
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  await fs.writeFile(path.join(dir, 'ssh'),
    '#!/bin/sh\nprintf "%s\\n" "$@" >&2\ncat\n', { mode: 0o700 });
  const cli = fileURLToPath(new URL('../bin/muse-app.mjs', import.meta.url));
  const invoke = (scope, { host = 'private-vps', flags = [], input = 'Synthetic message.' } = {}) =>
    spawnSync(process.execPath, [cli, '--usage', scope, ...flags],
      { input, encoding: 'utf8', timeout: 3000,
        env: { PATH: `${dir}:${process.env.PATH}`, MUSE_APP_ENABLED: '1', MUSE_GATEWAY_SSH: host } });
  const passed = invoke('personal');
  assert.equal(passed.status, 0);
  assert.equal(passed.stdout, 'Synthetic message.');
  assert.equal(invoke('commercial').status, 77);
  // No marker: the reply is passed through so the caller can keep it as .partial (MUSE-PARTIAL-001).
  const incomplete = invoke('personal', { flags: ['--pipeline-output'] });
  assert.equal(incomplete.status, 0);
  assert.equal(incomplete.stdout, 'Synthetic message.');
  const complete = invoke('personal', { flags: ['--pipeline-output'], input: 'ok\n===END===\n' });
  assert.equal(complete.status, 0);
  assert.equal(complete.stdout, 'ok\n===END===');
  const malformed = invoke('personal', { flags: ['--json'] });
  assert.equal(malformed.stdout, '');
  assert.match(malformed.stderr, /INCOMPLETE_RESPONSE/);
  assert.doesNotMatch(malformed.stderr, /Synthetic message/);
  assert.equal(invoke('personal', { host: '-oProxyCommand=something' }).status, 2);
});

test('direct Muse is disabled without a configured Linux credential owner', async () => {
  await assert.rejects(runMusePrompt({
    prompt: 'Synthetic probe', usageScope: 'personal', env: { MUSE_APP_ENABLED: '1' },
  }), { code: 'HOST_DISABLED' });
});

test('gateway preserves anchored sanitized error classifications and numeric exit codes while rejecting untrusted stderr spoofing', async (t) => {
  const dir = await mkTempDir('muse-ssh-diag-');
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  await fs.writeFile(
    path.join(dir, 'ssh'),
    '#!/bin/sh\ncat >/dev/null\nprintf "%s\\n" "$MOCK_SSH_STDERR" >&2\nexit "${MOCK_SSH_EXIT:-1}"\n',
    { mode: 0o700 },
  );
  const cli = fileURLToPath(new URL('../bin/muse-app.mjs', import.meta.url));
  const secretJwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJzZWNyZXQtdXNlciJ9.signature123456';
  const promptBody = 'PRIVATE_PROMPT_SENTINEL_12345';

  const runCase = (mockStderr, mockExit, extraFlags = []) => spawnSync(
    process.execPath,
    [cli, '--usage', 'personal', ...extraFlags],
    {
      input: promptBody,
      encoding: 'utf8',
      timeout: 3000,
      env: {
        PATH: `${dir}:${process.env.PATH}`,
        MUSE_APP_ENABLED: '1',
        MUSE_GATEWAY_SSH: 'private-vps',
        MOCK_SSH_STDERR: mockStderr,
        MOCK_SSH_EXIT: String(mockExit),
      },
    },
  );

  const cases = [
    {
      name: 'anchored text quota envelope after SSH warning preserves code and exit status',
      stderr: `Warning: MOTD ${secretJwt} ${promptBody}\n[muse-app:QUOTA_EXCEEDED] Muse request failed. See the status code.`,
      exit: 75,
      expectCode: 'QUOTA_EXCEEDED',
      expectExit: 75,
    },
    {
      name: 'anchored JSON auth envelope preserves code and exit 77',
      stderr: JSON.stringify({ ok: false, provider: 'muse-app', code: 'AUTH_FAILED', message: `accessToken=raw_secret ${secretJwt}` }),
      exit: 77,
      expectCode: 'AUTH_FAILED',
      expectExit: 77,
    },
    {
      name: 'anchored token revocation envelope preserves TOKEN_REVOKED and exit 77',
      stderr: '[muse-app:TOKEN_REVOKED] Muse request failed. See the status code.',
      exit: 77,
      expectCode: 'TOKEN_REVOKED',
      expectExit: 77,
    },
    {
      name: 'anchored incomplete response envelope preserves INCOMPLETE_RESPONSE',
      stderr: '[muse-app:INCOMPLETE_RESPONSE] Muse request failed. See the status code.',
      exit: 1,
      expectCode: 'INCOMPLETE_RESPONSE',
      expectExit: 1,
    },
    {
      name: 'anchored response without a marker preserves MISSING_COMPLETION_MARKER',
      stderr: '[muse-app:MISSING_COMPLETION_MARKER] Muse request failed. See the status code.',
      exit: 1,
      expectCode: 'MISSING_COMPLETION_MARKER',
      expectExit: 1,
    },
    {
      name: 'anchored host busy envelope preserves HOST_BUSY and exit 75',
      stderr: '[muse-app:HOST_BUSY] Muse request failed. See the status code.',
      exit: 75,
      expectCode: 'HOST_BUSY',
      expectExit: 75,
    },
    {
      name: 'local timeout exit 124 cannot be overridden by remote stderr envelope',
      stderr: '[muse-app:HOST_BUSY] Muse request failed. See the status code.',
      exit: 124,
      expectCode: 'TIMEOUT',
      expectExit: 124,
    },
    {
      name: 'local SSH transport exit 255 cannot be overridden by remote stderr envelope',
      stderr: '[muse-app:QUOTA_EXCEEDED] Muse request failed. See the status code.',
      exit: 255,
      expectCode: 'GATEWAY_UNAVAILABLE',
      expectExit: 78,
    },
    {
      name: 'untrusted free-form stderr mentioning quota/401/timeout cannot override GATEWAY_FAILED',
      stderr: `SSH banner: 429 quota exceeded 401 unauthorized timeout ${secretJwt} ${promptBody}`,
      exit: 42,
      expectCode: 'GATEWAY_FAILED',
      expectExit: 42,
    },
    {
      name: 'unanchored spoofed tag or JSON without provider=muse-app cannot override GATEWAY_FAILED',
      stderr: `spoof [muse-app:HOST_BUSY] extra\n${JSON.stringify({ ok: false, provider: 'other', code: 'QUOTA_EXCEEDED' })}`,
      exit: 19,
      expectCode: 'GATEWAY_FAILED',
      expectExit: 19,
    },
    {
      name: 'unallowlisted code inside anchored envelope is rejected to GATEWAY_FAILED',
      stderr: `[muse-app:INJECTED_CUSTOM_CODE] Muse request failed. See the status code.`,
      exit: 23,
      expectCode: 'GATEWAY_FAILED',
      expectExit: 23,
    },
    {
      name: 'conflicting envelopes cannot let HOST_BUSY override earlier QUOTA_EXCEEDED',
      stderr: '[muse-app:QUOTA_EXCEEDED] Muse request failed. See the status code.\n[muse-app:HOST_BUSY] Muse request failed. See the status code.',
      exit: 75,
      expectCode: 'QUOTA_EXCEEDED',
      expectExit: 75,
    },
    {
      name: 'conflicting envelopes cannot let INCOMPLETE_RESPONSE override earlier AUTH_FAILED',
      stderr: '[muse-app:AUTH_FAILED] Muse request failed. See the status code.\n[muse-app:INCOMPLETE_RESPONSE] Muse request failed. See the status code.',
      exit: 77,
      expectCode: 'AUTH_FAILED',
      expectExit: 77,
    },
    {
      name: 'conflicting envelopes cannot let TRANSPORT_ERROR override earlier TOKEN_REVOKED',
      stderr: '[muse-app:TOKEN_REVOKED] Muse request failed. See the status code.\n[muse-app:TRANSPORT_ERROR] Muse request failed. See the status code.',
      exit: 77,
      expectCode: 'TOKEN_REVOKED',
      expectExit: 77,
    },
    {
      name: 'conflicting non-priority envelopes fail closed conservatively to GATEWAY_FAILED',
      stderr: '[muse-app:HOST_BUSY] Muse request failed. See the status code.\n[muse-app:INCOMPLETE_RESPONSE] Muse request failed. See the status code.',
      exit: 1,
      expectCode: 'GATEWAY_FAILED',
      expectExit: 1,
    },
  ];

  for (const c of cases) {
    const res = runCase(c.stderr, c.exit);
    assert.equal(res.status, c.expectExit, `${c.name}: exit code`);
    assert.equal(res.stdout, '', `${c.name}: stdout must be empty on failure`);
    assert.match(res.stderr, new RegExp(`\\[muse-app:${c.expectCode}\\]`), `${c.name}: error code`);
    assert.doesNotMatch(res.stderr, /secret_tok|raw_secret|eyJhbGciOiJIUzI1NiJ9|PRIVATE_PROMPT_SENTINEL_12345|SSH banner|INJECTED_CUSTOM_CODE/, `${c.name}: must not leak raw stderr/secrets/prompt`);
  }

  // JSON mode preserves anchored sanitized code and numeric exit without leaking secrets
  const jsonRes = runCase(
    `MOTD ${secretJwt}\n${JSON.stringify({ ok: false, provider: 'muse-app', code: 'QUOTA_EXCEEDED', message: 'Muse request failed. See the status code.' })}`,
    75,
    ['--json'],
  );
  assert.equal(jsonRes.status, 75);
  const parsed = JSON.parse(jsonRes.stderr.trim());
  assert.equal(parsed.ok, false);
  assert.equal(parsed.code, 'QUOTA_EXCEEDED');
  assert.doesNotMatch(jsonRes.stderr, /eyJhbGciOiJIUzI1NiJ9|MOTD|PRIVATE_PROMPT_SENTINEL_12345/);
});

test('runMusePrompt classifies raw transport quota, auth, revocation, and timeout errors fail-closed without leaking secrets', async () => {
  const lockDir = await mkTempDir('muse-classify-');
  const secretJwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJzZWNyZXQifQ.sig987654321';
  const cases = [
    { err: new Error(`HTTP 429 rate limit exceeded token=${secretJwt}`), code: 'QUOTA_EXCEEDED', exitCode: 1 },
    { err: new Error(`401 Unauthorized Bearer ${secretJwt}`), code: 'AUTH_FAILED', exitCode: 77 },
    { err: new Error(`Token revoked for ${secretJwt}`), code: 'TOKEN_REVOKED', exitCode: 77 },
    { err: Object.assign(new Error(`socket timed out ${secretJwt}`), { code: 'ETIMEDOUT' }), code: 'TIMEOUT', exitCode: 124 },
    { err: new Error(`opaque crash ${secretJwt}`), code: 'TRANSPORT_ERROR', exitCode: 1 },
  ];

  for (const c of cases) {
    await assert.rejects(
      () => runMusePrompt({
        prompt: 'Synthetic probe',
        usageScope: 'personal',
        env: { MUSE_APP_ENABLED: '1' },
        lockDir,
        initDelayMs: 0,
        deps: {
          skipPermCheck: true,
          loadCredentials: async () => ({ accessToken: 'tok', savedAt: 1 }),
          saveCredentials: async () => {},
          connectClient: async () => { throw c.err; },
        },
      }),
      (err) => {
        assert.ok(err instanceof MuseAdapterError);
        assert.equal(err.code, c.code);
        assert.equal(err.exitCode, c.exitCode);
        assert.doesNotMatch(err.message, /eyJhbGciOiJIUzI1NiJ9|opaque crash|429|401/);
        return true;
      },
    );
  }
});

test('muse-app [up to three at once]: the limit comes from MUSE_MAX_CONCURRENT or models.env, and is never above 3', async () => {
  const dir = await mkTempDir('muse-max-');
  const envFile = path.join(dir, 'models.env');
  await fs.writeFile(envFile, '# x\nMUSE_MAX_CONCURRENT=2   # jobs at once\n');
  assert.equal(resolveMaxConcurrent({}, { modelsEnvPath: envFile }), 2);
  assert.equal(resolveMaxConcurrent({ MUSE_MAX_CONCURRENT: '1' }, { modelsEnvPath: envFile }), 1);
  assert.equal(resolveMaxConcurrent({ MUSE_MAX_CONCURRENT: '3' }, { modelsEnvPath: envFile }), 3);
  assert.equal(resolveMaxConcurrent({ MUSE_MAX_CONCURRENT: '5' }, { modelsEnvPath: envFile }), 1);
  assert.equal(resolveMaxConcurrent({ MUSE_MAX_CONCURRENT: 'two' }, { modelsEnvPath: envFile }), 1);
  assert.equal(resolveMaxConcurrent({}, { modelsEnvPath: path.join(dir, 'missing.env') }), 1);
  await fs.writeFile(envFile, 'MUSE_MAX_CONCURRENT="${MUSE_MAX_CONCURRENT:-3}"  # jobs at once\n');
  assert.equal(resolveMaxConcurrent({}, { modelsEnvPath: envFile }), 3);
  // The repo's own setting
  assert.equal(resolveMaxConcurrent({}), 2);
});

test('muse-app [two at once]: two slots, a third job is refused, sign-ins never overlap, slot 2 uses its own per-slot thread', async () => {
  const lockDir = await mkTempDir('muse-two-');
  const sessionDir = await mkTempDir('muse-two-sess-');
  const sessionFile = path.join(sessionDir, 'worker-session.id');
  let creds = { accessToken: 'tok-1', refreshToken: 'r-1', savedAt: 100 };
  let connecting = 0;
  let maxConnecting = 0;
  const gates = [];
  const started = [];
  const sentSessions = [];
  const deps = () => ({
    skipPermCheck: true,
    sleep: async () => {},
    loadCredentials: async () => ({ ...creds }),
    saveCredentials: async (next) => { creds = { ...next }; },
    connectClient: async (opts) => {
      connecting += 1; maxConnecting = Math.max(maxConnecting, connecting);
      await new Promise((r) => setTimeout(r, 30));
      // Every job refreshes from the token it loaded: a stale token here means two sign-ins raced.
      const n = Number(opts.credentials.refreshToken.split('-')[1]);
      await opts.onCredentials({ accessToken: `tok-${n + 1}`, refreshToken: `r-${n + 1}`, savedAt: 200 + n });
      connecting -= 1;
      let open; const gate = new Promise((r) => { open = r; }); gates.push(open);
      let markStarted; started.push(new Promise((r) => { markStarted = r; }));
      return {
        sendMessage: async () => ({ messageId: 'm0', raw: {} }),
        chat: async function* (prompt, o) {
          sentSessions.push(o.sessionId);
          markStarted();
          await gate;
          yield { type: 'reply', messageId: 'm1', text: `OK ${prompt.slice(-1)}`, done: true, bound: true };
          yield { type: 'task-finished' };
        },
        close: () => {},
      };
    },
  });
  const run = (tag) => runMusePrompt({
    prompt: `job ${tag}`, env: { MUSE_APP_ENABLED: '1' }, usageScope: 'personal', lockDir, initDelayMs: 0,
    maxConcurrent: 2, sessionReuse: { file: sessionFile }, deps: deps(),
  });
  const a = run('A');
  const b = run('B');
  await new Promise((r) => { const t = setInterval(() => { if (started.length === 2) { clearInterval(t); r(); } }, 5); });
  await Promise.all(started);
  await assert.rejects(() => run('C'), (err) => err instanceof MuseAdapterError && err.code === 'HOST_BUSY');
  gates.forEach((open) => open());
  const [ra, rb] = await Promise.all([a, b]);
  assert.deepEqual([ra.text, rb.text].sort(), ['OK A', 'OK B']);
  assert.deepEqual([ra.slot, rb.slot].sort(), [1, 2]);
  assert.equal(ra.maxConcurrent, 2);
  assert.equal(maxConnecting, 1, 'two jobs signed in at the same time');
  assert.equal(creds.refreshToken, 'r-3', 'each sign-in started from the other job\'s refreshed token');
  const slot2 = ra.slot === 2 ? ra : rb;
  assert.equal(slot2.sharedSession, true);
  assert.notEqual(sentSessions[0], sentSessions[1]);
});

test('appendMuseSources lists Muse web links above the finish marker', () => {
  const src = [
    { label: 'Science Daily', uri: 'https://www.sciencedaily.com/a.htm' },
    { label: '', uri: 'https://example.org/b' },
    { label: 'dup', uri: 'https://example.org/b' },
    { label: 'already cited', uri: 'https://cited.org/c' },
  ];
  assert.equal(appendMuseSources('Answer. https://cited.org/c\n===END===', src),
    'Answer. https://cited.org/c\n\nSources:\n- Science Daily: https://www.sciencedaily.com/a.htm\n- https://example.org/b\n===END===');
  assert.equal(appendMuseSources('Answer. ===END===', src.slice(0, 1)),
    'Answer.\n\nSources:\n- Science Daily: https://www.sciencedaily.com/a.htm\n===END===');
  assert.equal(appendMuseSources('Answer.', src.slice(0, 1)),
    'Answer.\n\nSources:\n- Science Daily: https://www.sciencedaily.com/a.htm');
  assert.equal(appendMuseSources('Answer.\n===END===', []), 'Answer.\n===END===');
});

test('runMusePrompt validates and forwards images to client.chat()', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'muse-img-adapter-'));
  const credDir = path.join(dir, 'creds');
  await fs.mkdir(credDir, { recursive: true, mode: 0o700 });
  const pngBytes = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  let chatOpts = null;
  try {
    const res = await runMusePrompt({
      prompt: 'describe screenshot',
      images: [{ filename: 'shot.png', mimeType: 'image/png', data: pngBytes }],
      env: { MUSE_APP_ENABLED: '1' },
      usageScope: 'personal',
      credDir,
      lockDir: path.join(dir, 'lock'),
      initDelayMs: 0,
      deps: {
        skipPermCheck: true,
        loadCredentials: async () => ({}),
        saveCredentials: async () => {},
        connectClient: async () => ({
          sendMessage: async () => {},
          async *chat(_p, opts) {
            chatOpts = opts;
            yield { type: 'reply', bound: true, done: true, text: 'A dark chat UI' };
            yield { type: 'task-finished' };
          },
          close: () => {},
        }),
      },
    });
    assert.equal(res.text, 'A dark chat UI');
    assert.equal(chatOpts.images.length, 1);
    assert.equal(chatOpts.images[0].filename, 'shot.png');
    assert.deepEqual(chatOpts.images[0].data, pngBytes);

    await assert.rejects(
      () => runMusePrompt({
        prompt: 'bad mime',
        images: [{ filename: 'bad.svg', mimeType: 'image/svg+xml', data: pngBytes }],
        env: { MUSE_APP_ENABLED: '1' },
        usageScope: 'personal',
        credDir,
        lockDir: path.join(dir, 'lock'),
        initDelayMs: 0,
        deps: { skipPermCheck: true },
      }),
      (err) => err?.code === 'INVALID_INPUT',
    );
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
