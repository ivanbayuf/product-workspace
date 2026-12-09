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
  MuseAdapterError,
  PHASE1_MAX_CONCURRENT,
  PINNED_MUSE_CLIENT_DIST_DIR,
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
  const invoke = (scope, host = 'private-vps', ...flags) => spawnSync(process.execPath, [cli, '--usage', scope, ...flags],
    { input: 'Synthetic message.', encoding: 'utf8', timeout: 3000,
      env: { PATH: `${dir}:${process.env.PATH}`, MUSE_APP_ENABLED: '1', MUSE_GATEWAY_SSH: host } });
  const passed = invoke('personal');
  assert.equal(passed.status, 0);
  assert.equal(passed.stdout, 'Synthetic message.');
  assert.equal(invoke('commercial').status, 77);
  const incomplete = invoke('personal', 'private-vps', '--pipeline-output');
  assert.equal(incomplete.status, 1);
  assert.equal(incomplete.stdout, '');
  assert.match(incomplete.stderr, /INCOMPLETE_RESPONSE/);
  const malformed = invoke('personal', 'private-vps', '--json');
  assert.equal(malformed.stdout, '');
  assert.match(malformed.stderr, /INCOMPLETE_RESPONSE/);
  assert.doesNotMatch(malformed.stderr, /Synthetic message/);
  assert.equal(invoke('personal', '-oProxyCommand=something').status, 2);
});

test('direct Muse is disabled without a configured Linux credential owner', async () => {
  await assert.rejects(runMusePrompt({
    prompt: 'Synthetic probe', usageScope: 'personal', env: { MUSE_APP_ENABLED: '1' },
  }), { code: 'HOST_DISABLED' });
});
