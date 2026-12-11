// Offline tests for the opt-in shared Muse worker thread. No live Muse calls, no real ~/.orca:
// every file lives in a fresh temp folder.
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { runMusePrompt, MuseAdapterError } from '../src/muse-adapter.mjs';
import {
  DEFAULT_SESSION_MAX_TURNS,
  ISOLATION_HEADER,
  clearSession,
  parseSessionMaxTurns,
  readSession,
  resolveSessionFile,
  sessionReuseWanted,
  writeSession,
} from '../src/session-store.mjs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CLI = fileURLToPath(new URL('../bin/muse-app.mjs', import.meta.url));

async function tempDir(t, prefix) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  return dir;
}

const modeOf = async (p) => (await fs.lstat(p)).mode & 0o777;

// A fake Muse runtime that records which thread each message went to.
function fakeRuntime({ failChat = false } = {}) {
  const log = { inits: [], chats: [] };
  return {
    log,
    deps: {
      skipPermCheck: true,
      loadCredentials: async () => ({ accessToken: 'synthetic', savedAt: 1 }),
      saveCredentials: async () => {},
      connectClient: async () => ({
        sendMessage: async (text, { sessionId }) => { log.inits.push(sessionId); return { messageId: 'm0' }; },
        chat: async function* (prompt, { sessionId }) {
          log.chats.push({ sessionId, prompt });
          if (failChat) throw new Error('synthetic stream failure');
          yield { type: 'reply', text: 'DONE', done: true, bound: true };
          yield { type: 'task-finished' };
        },
        close: () => {},
      }),
    },
  };
}

async function call(rt, lockDir, prompt, sessionReuse) {
  return runMusePrompt({
    prompt, env: { MUSE_APP_ENABLED: '1' }, usageScope: 'personal', lockDir, initDelayMs: 0, deps: rt.deps, sessionReuse,
  });
}

test('session settings: default path, override, opt-in, opt-out and cap parsing', () => {
  assert.equal(resolveSessionFile({ env: {}, homeDir: '/home/x' }), '/home/x/.orca/muse-worker-session.id');
  assert.equal(resolveSessionFile({ env: { MUSE_SESSION_FILE: '/tmp/s/f.id' }, homeDir: '/home/x' }), '/tmp/s/f.id');
  assert.equal(sessionReuseWanted({ env: {} }), false, 'off by default');
  assert.equal(sessionReuseWanted({ env: { MUSE_REUSE_SESSION: '1' } }), true);
  assert.equal(sessionReuseWanted({ env: {}, reuseFlag: true }), true);
  assert.equal(sessionReuseWanted({ env: {}, resetFlag: true }), true);
  assert.equal(sessionReuseWanted({ env: { MUSE_REUSE_SESSION: '1', MUSE_EPHEMERAL_NEW_SESSION: '1' }, reuseFlag: true }), false,
    'MUSE_EPHEMERAL_NEW_SESSION=1 always wins');
  assert.equal(parseSessionMaxTurns(undefined), DEFAULT_SESSION_MAX_TURNS);
  assert.equal(parseSessionMaxTurns(''), DEFAULT_SESSION_MAX_TURNS);
  assert.equal(parseSessionMaxTurns('0'), 0);
  assert.equal(parseSessionMaxTurns('7'), 7);
  for (const bad of ['-1', '1.5', 'abc', '99999999']) {
    assert.throws(() => parseSessionMaxTurns(bad), { code: 'INVALID_CONFIG' });
  }
});

test('session file is created 0600 in a new 0700 folder, even with an open umask', async (t) => {
  const dir = await tempDir(t, 'muse-sess-perm-');
  const file = path.join(dir, 'orca', 'muse-worker-session.id');
  const oldMask = process.umask(0);
  try {
    await writeSession(file, { id: '11111111-2222-4333-8444-555555555555', turns: 0 });
  } finally {
    process.umask(oldMask);
  }
  assert.equal(await modeOf(file), 0o600);
  assert.equal(await modeOf(path.dirname(file)), 0o700);
  assert.deepEqual(await readSession(file), { id: '11111111-2222-4333-8444-555555555555', turns: 0 });
  // No temp files left behind.
  assert.deepEqual(await fs.readdir(path.dirname(file)), ['muse-worker-session.id']);
  // An existing folder keeps its own mode.
  await fs.chmod(dir, 0o755);
  await writeSession(path.join(dir, 'other.id'), { id: '11111111-2222-4333-8444-555555555555', turns: 3 });
  assert.equal(await modeOf(dir), 0o755);
  assert.equal(await modeOf(path.join(dir, 'other.id')), 0o600);
});

test('unsafe or malformed session files: loose mode and symlinks fail closed, junk starts fresh', async (t) => {
  const dir = await tempDir(t, 'muse-sess-unsafe-');
  const file = path.join(dir, 's.id');
  await fs.writeFile(file, '11111111-2222-4333-8444-555555555555\nturns=1\n', { mode: 0o644 });
  await fs.chmod(file, 0o644);
  await assert.rejects(readSession(file), { code: 'SESSION_FILE_INSECURE' });
  const link = path.join(dir, 'link.id');
  await fs.symlink(file, link);
  await assert.rejects(readSession(link), { code: 'SESSION_FILE_INSECURE' });
  await assert.rejects(writeSession(link, { id: '11111111-2222-4333-8444-555555555555', turns: 0 }),
    { code: 'SESSION_FILE_INSECURE' });
  const junk = path.join(dir, 'junk.id');
  await fs.writeFile(junk, 'not a session\n', { mode: 0o600 });
  assert.equal(await readSession(junk), null);
  assert.equal(await readSession(path.join(dir, 'missing.id')), null);
  assert.equal(await clearSession(path.join(dir, 'missing.id')), false);
});

test('first shared call creates the thread and stores its ID; later calls reuse it with the isolation header', async (t) => {
  const dir = await tempDir(t, 'muse-sess-reuse-');
  const file = path.join(dir, 'orca', 'muse-worker-session.id');
  const lockDir = path.join(dir, 'lock');
  const rt = fakeRuntime();
  const reuse = { file, maxTurns: 0 };

  const first = await call(rt, lockDir, 'Task one', reuse);
  assert.match(first.sessionId, UUID_RE);
  assert.equal(first.sessionReused, false);
  assert.equal(rt.log.inits.length, 1, 'a new thread gets the one init message');
  assert.equal(rt.log.chats[0].prompt, 'Task one', 'no header on a brand-new thread');
  assert.deepEqual(await readSession(file), { id: first.sessionId, turns: 1 });
  assert.equal(await modeOf(file), 0o600);

  const second = await call(rt, lockDir, 'Task two', reuse);
  const third = await call(rt, lockDir, 'Task three', reuse);
  assert.equal(second.sessionId, first.sessionId);
  assert.equal(third.sessionId, first.sessionId);
  assert.equal(second.sessionReused, true);
  assert.equal(rt.log.inits.length, 1, 'no new thread while reusing');
  assert.equal(rt.log.chats[1].prompt, `${ISOLATION_HEADER}\n\nTask two`);
  assert.ok(rt.log.chats[2].prompt.startsWith(`${ISOLATION_HEADER}\n\n`));
  assert.deepEqual(new Set(rt.log.chats.map((c) => c.sessionId)), new Set([first.sessionId]));
  assert.deepEqual(await readSession(file), { id: first.sessionId, turns: 3 });
});

test('reset rotates to a fresh thread and stores the new ID', async (t) => {
  const dir = await tempDir(t, 'muse-sess-reset-');
  const file = path.join(dir, 'muse-worker-session.id');
  const lockDir = path.join(dir, 'lock');
  const rt = fakeRuntime();
  const first = await call(rt, lockDir, 'Task one', { file, maxTurns: 0 });
  const rotated = await call(rt, lockDir, 'Task two', { file, maxTurns: 0, reset: true });
  assert.notEqual(rotated.sessionId, first.sessionId);
  assert.equal(rotated.sessionReused, false);
  assert.equal(rotated.sessionRotated, true);
  assert.equal(rt.log.inits.length, 2);
  assert.equal(rt.log.chats[1].prompt, 'Task two');
  assert.deepEqual(await readSession(file), { id: rotated.sessionId, turns: 1 });
  const after = await call(rt, lockDir, 'Task three', { file, maxTurns: 0 });
  assert.equal(after.sessionId, rotated.sessionId, 'later calls follow the new thread');
});

test('optional cap: a new thread starts after the configured number of reused turns', async (t) => {
  const dir = await tempDir(t, 'muse-sess-cap-');
  const file = path.join(dir, 'muse-worker-session.id');
  const lockDir = path.join(dir, 'lock');
  const rt = fakeRuntime();
  const ids = [];
  for (let i = 0; i < 5; i++) ids.push((await call(rt, lockDir, `Task ${i}`, { file, maxTurns: 2 })).sessionId);
  assert.equal(ids[0], ids[1]);
  assert.notEqual(ids[2], ids[1]);
  assert.equal(ids[2], ids[3]);
  assert.notEqual(ids[4], ids[3]);
  assert.equal(rt.log.inits.length, 3);
  assert.deepEqual(await readSession(file), { id: ids[4], turns: 1 });
});

test('reuse off keeps the old behaviour: a new thread per call and no session file', async (t) => {
  const dir = await tempDir(t, 'muse-sess-off-');
  const file = path.join(dir, 'muse-worker-session.id');
  const lockDir = path.join(dir, 'lock');
  const rt = fakeRuntime();
  const a = await call(rt, lockDir, 'Task one', null);
  const b = await call(rt, lockDir, 'Task two', null);
  assert.notEqual(a.sessionId, b.sessionId);
  assert.equal(rt.log.inits.length, 2);
  assert.ok(rt.log.chats.every((c) => !c.prompt.includes(ISOLATION_HEADER)));
  await assert.rejects(fs.lstat(file), { code: 'ENOENT' });
  await assert.rejects(runMusePrompt({
    prompt: 'x', env: { MUSE_APP_ENABLED: '1' }, usageScope: 'personal', lockDir, initDelayMs: 0, deps: rt.deps,
    sessionId: '11111111-2222-4333-8444-555555555555', sessionReuse: { file },
  }), (err) => err instanceof MuseAdapterError && err.code === 'INVALID_ARGS');
  await assert.rejects(fs.lstat(file), { code: 'ENOENT' });
});

test('a failed turn still counts toward the cap and keeps the stored thread; an unsafe file stops the call', async (t) => {
  const dir = await tempDir(t, 'muse-sess-fail-');
  const file = path.join(dir, 'muse-worker-session.id');
  const lockDir = path.join(dir, 'lock');
  const good = fakeRuntime();
  const first = await call(good, lockDir, 'Task one', { file, maxTurns: 0 });
  await assert.rejects(call(fakeRuntime({ failChat: true }), lockDir, 'Task two', { file, maxTurns: 0 }),
    (err) => err instanceof MuseAdapterError);
  assert.deepEqual(await readSession(file), { id: first.sessionId, turns: 2 });
  await fs.chmod(file, 0o644);
  const rt = fakeRuntime();
  await assert.rejects(call(rt, lockDir, 'Task three', { file, maxTurns: 0 }), { code: 'SESSION_FILE_INSECURE' });
  assert.equal(rt.log.chats.length, 0, 'nothing is sent when the session file is unsafe');
});

test('a second caller cannot touch the shared thread while the first holds the Muse lock', async (t) => {
  const dir = await tempDir(t, 'muse-sess-busy-');
  const file = path.join(dir, 'muse-worker-session.id');
  const lockDir = path.join(dir, 'lock');
  let entered; const inside = new Promise((r) => { entered = r; });
  let release; const gate = new Promise((r) => { release = r; });
  const slow = fakeRuntime();
  const origConnect = slow.deps.connectClient;
  slow.deps.connectClient = async (o) => { entered(); await gate; return origConnect(o); };
  const firstRun = call(slow, lockDir, 'Task one', { file, maxTurns: 0 });
  await inside;
  const other = fakeRuntime();
  await assert.rejects(call(other, lockDir, 'Task two', { file, maxTurns: 0 }), { code: 'HOST_BUSY' });
  assert.equal(other.log.chats.length, 0);
  release();
  const first = await firstRun;
  assert.deepEqual(await readSession(file), { id: first.sessionId, turns: 1 });
});

// --- CLI: what crosses SSH to the gateway owner, and the local reset-only mode ---

async function fakeSsh(t) {
  const dir = await tempDir(t, 'muse-sess-ssh-');
  await fs.writeFile(path.join(dir, 'ssh'), [
    '#!/bin/sh',
    'printf "%s\\n" "$@" > "$SSH_ARGS_OUT"',
    'body="$(cat)"',
    'for a in "$@"; do',
    '  if [ "$a" = --reset-session ] && [ -z "$body" ]; then',
    '    echo "Muse worker session reset: the next shared-thread call starts a new thread."; exit 0',
    '  fi',
    'done',
    'printf "%s" "$body"',
    '',
  ].join('\n'), { mode: 0o700 });
  return dir;
}

function runCli(sshDir, { flags = [], input = 'Synthetic message.', env = {} } = {}) {
  const argsOut = path.join(sshDir, 'args.txt');
  const res = spawnSync(process.execPath, [CLI, '--usage', 'personal', ...flags], {
    input, encoding: 'utf8', timeout: 5000,
    env: { PATH: `${sshDir}:${process.env.PATH}`, MUSE_APP_ENABLED: '1', MUSE_GATEWAY_SSH: 'private-vps',
      SSH_ARGS_OUT: argsOut, ...env },
  });
  let sent = [];
  try { sent = spawnSync('cat', [argsOut], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean); } catch { /* none */ }
  spawnSync('rm', ['-f', argsOut]);
  return { ...res, sent };
}

test('gateway: reuse switches cross SSH only when asked for; ephemeral wins; reset-only sends no prompt', async (t) => {
  const ssh = await fakeSsh(t);
  const plain = runCli(ssh);
  assert.equal(plain.status, 0);
  assert.ok(!plain.sent.includes('--reuse-session') && !plain.sent.includes('--reset-session'), 'nothing added by default');

  const envOptIn = runCli(ssh, { env: { MUSE_REUSE_SESSION: '1' } });
  assert.equal(envOptIn.status, 0);
  assert.ok(envOptIn.sent.includes('--reuse-session'));
  assert.ok(!envOptIn.sent.includes('--session-max-turns'), 'the owner keeps its own cap unless one is set here');

  const capped = runCli(ssh, { flags: ['--reuse-session', '--session-max-turns', '5'] });
  assert.equal(capped.status, 0);
  const i = capped.sent.indexOf('--session-max-turns');
  assert.ok(i > 0 && capped.sent[i + 1] === '5');

  const ephemeral = runCli(ssh, { flags: ['--reuse-session'], env: { MUSE_REUSE_SESSION: '1', MUSE_EPHEMERAL_NEW_SESSION: '1' } });
  assert.equal(ephemeral.status, 0);
  assert.ok(!ephemeral.sent.includes('--reuse-session') && !ephemeral.sent.includes('--reset-session'));

  const resetWithPrompt = runCli(ssh, { flags: ['--reset-session'] });
  assert.equal(resetWithPrompt.status, 0);
  assert.ok(resetWithPrompt.sent.includes('--reset-session') && !resetWithPrompt.sent.includes('--reuse-session'));

  const resetOnly = runCli(ssh, { flags: ['--reset-session', '--pipeline-output'], input: '' });
  assert.equal(resetOnly.status, 0, resetOnly.stderr);
  assert.match(resetOnly.stdout, /Muse worker session reset/);
  assert.ok(resetOnly.sent.includes('--reset-session') && !resetOnly.sent.includes('--pipeline-output'));

  assert.equal(runCli(ssh, { flags: ['--reuse-session', '--session-id', '11111111-2222-4333-8444-555555555555'] }).status, 2);
  assert.equal(runCli(ssh, { flags: ['--reuse-session', '--session-max-turns', 'abc'] }).status, 2);
  assert.equal(runCli(ssh, { env: { MUSE_SESSION_MAX_TURNS: 'abc' } }).status, 0, 'a bad cap never breaks calls with reuse off');
});

test('local reset-only forgets the stored thread under the lock and needs no Muse call', async (t) => {
  const home = await tempDir(t, 'muse-sess-home-');
  const file = path.join(home, 'state', 'muse-worker-session.id');
  await writeSession(file, { id: '11111111-2222-4333-8444-555555555555', turns: 4 });
  const res = spawnSync(process.execPath, [CLI, '--reset-session'], {
    input: '', encoding: 'utf8', timeout: 5000,
    env: { PATH: process.env.PATH, HOME: home, MUSE_APP_ENABLED: '1', MUSE_SESSION_FILE: file },
  });
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /Muse worker session reset/);
  await assert.rejects(fs.lstat(file), { code: 'ENOENT' });
  const again = spawnSync(process.execPath, [CLI, '--reset-session', '--json'], {
    input: '', encoding: 'utf8', timeout: 5000,
    env: { PATH: process.env.PATH, HOME: home, MUSE_APP_ENABLED: '1', MUSE_SESSION_FILE: file },
  });
  assert.equal(again.status, 0, again.stderr);
  assert.deepEqual(JSON.parse(again.stdout), { ok: true, provider: 'muse-app', sessionReset: true });
});
