// Optional reuse of one dedicated Muse worker thread (opt-in).
//
// Without reuse every call opens a new side chat, which shows up as a new thread in the Muse sidebar.
// With reuse, the owner host keeps one worker session ID in a private file and sends every call to that
// thread, with an isolation header in front of the prompt. The file is read and written only while the
// per-host Muse lock is held, so two callers can never use or rotate it at the same time.
//
// File format (owner-only, mode 0600):
//   <session uuid>\n
//   turns=<number of worker turns already sent to that thread>\n
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const ISOLATION_HEADER = '[NEW INDEPENDENT TASK — IGNORE PRIOR THREAD TURNS]';
// Optional extra (not in the original request): start a fresh thread after this many reused turns.
// MUSE_SESSION_MAX_TURNS=0 turns the cap off.
export const DEFAULT_SESSION_MAX_TURNS = 20;
export const MAX_SESSION_MAX_TURNS = 10_000;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FILE_RE = /^([0-9a-f-]{36})\n(?:turns=(\d{1,9})\n)?$/;

export class SessionStoreError extends Error {
  constructor(code, message, exitCode = 78) {
    super(message);
    this.name = 'SessionStoreError';
    this.code = code;
    this.exitCode = exitCode;
  }
}

export function resolveSessionFile({ env = process.env, homeDir = os.homedir() } = {}) {
  const custom = String(env.MUSE_SESSION_FILE ?? '').trim();
  if (custom) return path.resolve(custom);
  return path.join(homeDir, '.orca', 'muse-worker-session.id');
}

/** '' / undefined -> default; otherwise a whole number 0..MAX (0 = no cap). */
export function parseSessionMaxTurns(value) {
  if (value === undefined || value === null || String(value).trim() === '') return DEFAULT_SESSION_MAX_TURNS;
  const text = String(value).trim();
  if (!/^\d{1,6}$/.test(text) || Number(text) > MAX_SESSION_MAX_TURNS) {
    throw new SessionStoreError('INVALID_CONFIG', 'MUSE_SESSION_MAX_TURNS must be a whole number from 0 to 10000.', 2);
  }
  return Number(text);
}

/**
 * Whether this call should use the shared worker thread.
 * MUSE_EPHEMERAL_NEW_SESSION=1 always wins (one-off fresh thread, stored ID left alone).
 */
export function sessionReuseWanted({ env = process.env, reuseFlag = false, resetFlag = false } = {}) {
  if (String(env.MUSE_EPHEMERAL_NEW_SESSION ?? '').trim() === '1') return false;
  return Boolean(reuseFlag) || Boolean(resetFlag) || String(env.MUSE_REUSE_SESSION ?? '').trim() === '1';
}

function currentUid() {
  return typeof process.getuid === 'function' ? process.getuid() : null;
}

/** Returns { id, turns } or null when there is no usable stored session. Fails closed on an unsafe file. */
export async function readSession(file) {
  let info;
  try {
    info = await fs.lstat(file);
  } catch (err) {
    if (err?.code === 'ENOENT') return null;
    throw new SessionStoreError('SESSION_FILE_INSECURE', 'Muse session file could not be checked.');
  }
  const uid = currentUid();
  if (!info.isFile() || (uid !== null && info.uid !== uid) || (info.mode & 0o077) !== 0) {
    throw new SessionStoreError('SESSION_FILE_INSECURE',
      'Muse session file must be a regular, owner-only (0600) file owned by the current user.');
  }
  if (info.size > 256) return null;
  const text = await fs.readFile(file, 'utf8');
  const match = text.match(FILE_RE);
  if (!match || !UUID_RE.test(match[1])) return null; // Malformed: start a fresh thread.
  return { id: match[1], turns: match[2] === undefined ? 0 : Number(match[2]) };
}

async function ensurePrivateParent(file) {
  const dir = path.dirname(file);
  // Creates only missing folders (0700). An existing folder is used as it is, never re-permissioned.
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  const info = await fs.lstat(dir);
  if (!info.isDirectory()) {
    throw new SessionStoreError('SESSION_FILE_INSECURE', 'Muse session folder must be a real folder.');
  }
  return dir;
}

/** Atomically writes the session file with mode 0600 (temp file + rename in the same folder). */
export async function writeSession(file, { id, turns }) {
  if (!UUID_RE.test(String(id)) || !Number.isInteger(turns) || turns < 0) {
    throw new SessionStoreError('INVALID_CONFIG', 'Invalid Muse session record.', 1);
  }
  const dir = await ensurePrivateParent(file);
  const existing = await fs.lstat(file).catch((err) => (err?.code === 'ENOENT' ? null : Promise.reject(err)));
  if (existing && !existing.isFile()) {
    throw new SessionStoreError('SESSION_FILE_INSECURE', 'Muse session path is not a regular file.');
  }
  const tmp = path.join(dir, `.${path.basename(file)}.${process.pid}.${randomUUID()}.tmp`);
  const handle = await fs.open(tmp, 'wx', 0o600);
  try {
    await handle.chmod(0o600); // In case a umask or ACL changed the mode at creation.
    await handle.writeFile(`${id}\nturns=${turns}\n`, 'utf8');
    await handle.sync().catch(() => {});
  } finally {
    await handle.close();
  }
  try {
    await fs.rename(tmp, file);
  } catch (err) {
    await fs.rm(tmp, { force: true });
    throw err;
  }
}

/** Forgets the stored session so the next reused call starts a new thread. */
export async function clearSession(file) {
  let info;
  try {
    info = await fs.lstat(file);
  } catch (err) {
    if (err?.code === 'ENOENT') return false;
    throw err;
  }
  if (info.isDirectory()) {
    throw new SessionStoreError('SESSION_FILE_INSECURE', 'Muse session path is a folder, not a file.');
  }
  await fs.unlink(file);
  return true;
}

/** Puts the isolation header in front of a prompt sent into the shared thread. */
export function withIsolationHeader(prompt) {
  return `${ISOLATION_HEADER}\n\n${prompt}`;
}
