import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  SessionStoreError,
  clearSession,
  readSession,
  withIsolationHeader,
  writeSession,
} from './session-store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PINNED_MUSE_CLIENT_DIST_DIR = path.resolve(__dirname, '../vendor/muse-client/dist');

export const DEFAULT_TIMEOUT_MS = 120_000;
export const MAX_TIMEOUT_MS = 600_000;
export const PHASE1_MAX_CONCURRENT = 1; // Default when nothing sets MUSE_MAX_CONCURRENT
export const MUSE_MAX_CONCURRENT_CAP = 3; // Never more than 3 Muse jobs at once on one account

/**
 * How many Muse jobs may run at once on this host: MUSE_MAX_CONCURRENT from the environment, else the
 * MUSE_MAX_CONCURRENT line of the repo's global/config/models.env (so one line there sets both the Mac and the
 * gateway owner, which reads its own checkout), else 1. Anything other than 1..3 counts as 1.
 */
export function resolveMaxConcurrent(env = process.env, { modelsEnvPath = path.resolve(__dirname, '../../../config/models.env') } = {}) {
  let raw = env.MUSE_MAX_CONCURRENT;
  if (raw === undefined || String(raw).trim() === '') {
    try {
      const m = readFileSync(modelsEnvPath, 'utf8').match(/^MUSE_MAX_CONCURRENT="?(?:\$\{MUSE_MAX_CONCURRENT:-)?(\d+)\}?"?\s*(?:#.*)?$/m);
      raw = m ? m[1] : '';
    } catch { raw = ''; }
  }
  const n = Number.parseInt(String(raw).trim(), 10);
  return n >= 1 && n <= MUSE_MAX_CONCURRENT_CAP && String(n) === String(raw).trim() ? n : PHASE1_MAX_CONCURRENT;
}
export const SIDE_CHAT_INIT_DELAY_MS = 2_500;

const MUSE_SECRET_PATTERNS = [
  /Bearer\s+[A-Za-z0-9._~+/-]+=*/gi,
  /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
  /(accessToken|access_token|refreshToken|refresh_token|sdkToken|sdk_token|authToken|auth_token|privateKey|private_key)["']?\s*[:=]\s*["']?[^\s"',}]+/gi,
];

const PROMPT_SECRET_BLOCK_PATTERNS = [
  { label: 'private_key_block', re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/ },
  { label: 'aws_access_key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: 'github_pat', re: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
  { label: 'openai_api_key', re: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
  { label: 'google_oauth_token', re: /\bya29\.[A-Za-z0-9._-]{12,}\b/ },
  { label: 'slack_token', re: /\bxox[baprs]-[A-Za-z0-9-]{12,}\b/ },
  { label: 'bearer_token', re: /\bBearer\s+[A-Za-z0-9._~+/-]{20,}=*\b/i },
  { label: 'jwt_token', re: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/ },
];

// Muse sends its web links as separate resources, not in the reply text; list them above a trailing finish marker.
export function appendMuseSources(text, sources = []) {
  const seen = new Set();
  const lines = [];
  for (const s of sources) {
    if (!s?.uri || seen.has(s.uri) || text.includes(s.uri)) continue;
    seen.add(s.uri);
    lines.push(`- ${s.label ? `${s.label.replace(/\s+/g, ' ').trim()}: ` : ''}${s.uri}`);
  }
  if (!lines.length) return text;
  const block = `Sources:\n${lines.join('\n')}`;
  const m = text.match(/\s*(===(?:END|FAILED)===)\s*$/);
  return m ? `${text.slice(0, m.index)}\n\n${block}\n${m[1]}` : `${text}\n\n${block}`;
}

export function redactMuseSecrets(input) {
  let out = String(input ?? '');
  for (const re of MUSE_SECRET_PATTERNS) {
    out = out.replace(re, '[REDACTED]');
  }
  return out;
}

export const ALLOWED_MUSE_ERROR_CODES = new Set([
  'AUTH_FAILED',
  'CANCELLED',
  'CREDENTIALS_MISSING',
  'EMPTY_PROMPT',
  'GATEWAY_FAILED',
  'GATEWAY_UNAVAILABLE',
  'HOST_BUSY',
  'HOST_DISABLED',
  'INCOMPLETE_RESPONSE',
  'INPUT_TOO_LARGE',
  'INSECURE_CREDENTIALS_PERMISSIONS',
  'INVALID_ARGS',
  'INVALID_CONFIG',
  'INVALID_INPUT',
  'LATE_REFRESH',
  'LOCK_UNAVAILABLE',
  'MISSING_COMPLETION_MARKER',
  'PROVIDER_DISABLED',
  'QUOTA_EXCEEDED',
  'SESSION_FILE_INSECURE',
  'TIMEOUT',
  'TOKEN_REVOKED',
  'TRANSPORT_ERROR',
  'USAGE_POLICY_REJECTED',
  'WORKER_REFUSED',
]);

const GATEWAY_TEXT_ENVELOPE_RE = /^\[muse-app:([A-Z0-9_]+)\] Muse request failed\. See the status code\.$/;

// High-priority stop codes that must never be silently overridden by another envelope.
const GATEWAY_PRIORITY_STOP_CODES = [
  'TOKEN_REVOKED',
  'AUTH_FAILED',
  'QUOTA_EXCEEDED',
  'USAGE_POLICY_REJECTED',
  'PROVIDER_DISABLED',
  'HOST_DISABLED',
  'CREDENTIALS_MISSING',
  'INSECURE_CREDENTIALS_PERMISSIONS',
];

export function normalizeMuseExitCode(exitCode, fallback = 1) {
  if (Number.isInteger(exitCode) && exitCode >= 1 && exitCode <= 254) return exitCode;
  return Number.isInteger(fallback) && fallback >= 1 && fallback <= 254 ? fallback : 1;
}

/**
 * Extract a sanitized Muse error code ONLY from an exact anchored muse-app error envelope
 * emitted by the remote gateway. Untrusted SSH banners, MOTDs, or free-form stderr text
 * are ignored. If multiple conflicting envelopes appear, never let a revocation, auth,
 * quota, or policy failure be overridden; otherwise fail closed (null -> GATEWAY_FAILED).
 */
export function parseGatewayStderrCode(stderr) {
  const lines = String(stderr ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const found = new Set();
  for (const line of lines) {
    const textMatch = line.match(GATEWAY_TEXT_ENVELOPE_RE);
    if (textMatch && ALLOWED_MUSE_ERROR_CODES.has(textMatch[1])) {
      found.add(textMatch[1]);
      continue;
    }
    if (line.startsWith('{') && line.endsWith('}')) {
      try {
        const parsed = JSON.parse(line);
        if (
          parsed &&
          parsed.ok === false &&
          parsed.provider === 'muse-app' &&
          typeof parsed.code === 'string' &&
          ALLOWED_MUSE_ERROR_CODES.has(parsed.code)
        ) {
          found.add(parsed.code);
        }
      } catch {
        // Ignore non-JSON stderr lines.
      }
    }
  }
  if (found.size === 0) return null;
  if (found.size === 1) return [...found][0];
  for (const priorityCode of GATEWAY_PRIORITY_STOP_CODES) {
    if (found.has(priorityCode)) return priorityCode;
  }
  return null;
}

/**
 * Classify raw SDK transport exceptions inside the gateway owner into strict allowlisted
 * error codes and exit codes without ever exposing raw error text or credentials.
 */
export function classifyMuseTransportError(error) {
  const text = [error?.code, error?.message, error?.status, error?.statusCode]
    .filter((v) => v !== undefined && v !== null && v !== '')
    .join(' ');
  if (/quota|rate[_ -]?limit|too many requests|\b429\b|usage[_ -]?limit|insufficient[_ -]?balance|limit[_ -]?reached/i.test(text)) {
    return { code: 'QUOTA_EXCEEDED', exitCode: 1 };
  }
  if (/revok|token[_ -]?revoked/i.test(text)) {
    return { code: 'TOKEN_REVOKED', exitCode: 77 };
  }
  if (/unauthori[sz]ed|forbidden|invalid[_ -]?token|token[_ -]?expired|auth[_ -]?fail|\b401\b|\b403\b/i.test(text)) {
    return { code: 'AUTH_FAILED', exitCode: 77 };
  }
  if (/timed?\s*out|\btimeout\b|ETIMEDOUT|deadline/i.test(text)) {
    return { code: 'TIMEOUT', exitCode: 124 };
  }
  if (/incomplete[_ -]?response|omitted its completion marker|unexpected end of json/i.test(text)) {
    return { code: 'INCOMPLETE_RESPONSE', exitCode: 1 };
  }
  return { code: 'TRANSPORT_ERROR', exitCode: 1 };
}

export class MuseAdapterError extends Error {
  constructor(code, message, exitCode = 1) {
    super(redactMuseSecrets(message));
    this.name = 'MuseAdapterError';
    this.code = code;
    this.exitCode = exitCode;
  }
}

export function isMuseEnabled(env = process.env) {
  return String(env.MUSE_APP_ENABLED ?? '').trim() === '1';
}

export function parseTimeoutMs(timeoutSec) {
  if (timeoutSec === undefined || timeoutSec === null || timeoutSec === '') {
    return DEFAULT_TIMEOUT_MS;
  }
  const parsed = Number(timeoutSec);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new MuseAdapterError('INVALID_CONFIG', 'Timeout must be a positive number of seconds', 2);
  }
  return Math.min(Math.round(parsed * 1000), MAX_TIMEOUT_MS);
}

/**
 * Cross-platform host-specific credentials directory resolution (Orca macOS + Hermes Ubuntu Linux).
 */
export function resolveCredentialsDir({
  credDir,
  env = process.env,
  platform = process.platform,
  homeDir = os.homedir(),
} = {}) {
  if (credDir && String(credDir).trim()) return path.resolve(String(credDir).trim());
  if (env.MUSE_CREDENTIALS_DIR && String(env.MUSE_CREDENTIALS_DIR).trim()) {
    return path.resolve(String(env.MUSE_CREDENTIALS_DIR).trim());
  }
  if (env.MUSEGADGET_STATE_DIR && String(env.MUSEGADGET_STATE_DIR).trim()) {
    return path.resolve(String(env.MUSEGADGET_STATE_DIR).trim());
  }
  if (platform === 'darwin') {
    return path.join(homeDir, 'Library', 'Application Support', 'MuseGadgetPair');
  }
  const xdgState = env.XDG_STATE_HOME && String(env.XDG_STATE_HOME).trim()
    ? String(env.XDG_STATE_HOME).trim()
    : path.join(homeDir, '.local', 'state');
  return path.join(xdgState, 'muse-gadget');
}

/**
 * Cross-platform per-UID lock directory resolution (prefers XDG_RUNTIME_DIR on Ubuntu systemd).
 */
export function resolveLockDir({ homeDir = os.homedir() } = {}) {
  return path.join(homeDir, '.muse-phase1-lock');
}

/**
 * Local permitted-usage enforcement gate (Meta Gadget SDK Terms + PIPE-082 G2).
 */
export function enforcePermittedUsage({
  prompt,
  taskTier,
  usageScope,
  sensitive = false,
  env = process.env,
}) {
  const resolvedScope = String(usageScope ?? env.MUSE_USAGE_SCOPE ?? '').trim().toLowerCase();
  if (resolvedScope !== 'personal') {
    throw new MuseAdapterError(
      'USAGE_POLICY_REJECTED',
      `Muse usage scope "${resolvedScope}" is prohibited. Meta Gadget SDK tokens permit personal, non-commercial use only.`,
      77,
    );
  }

  const resolvedTier = String(taskTier ?? env.MUSE_TASK_TIER ?? 'standard').trim().toLowerCase();
  if (resolvedTier === 'critical' || resolvedTier === 'star' || resolvedTier.includes('★')) {
    throw new MuseAdapterError(
      'USAGE_POLICY_REJECTED',
      'Muse consumer worker is prohibited for critical (★) tasks.',
      77,
    );
  }

  const isSensitive = Boolean(sensitive) || String(env.MUSE_SENSITIVE_DATA ?? '').trim() === '1';
  if (isSensitive) {
    throw new MuseAdapterError(
      'USAGE_POLICY_REJECTED',
      'Muse consumer worker is prohibited for sensitive or private data.',
      77,
    );
  }

  const text = String(prompt ?? '');
  for (const { label, re } of PROMPT_SECRET_BLOCK_PATTERNS) {
    if (re.test(text)) {
      throw new MuseAdapterError(
        'USAGE_POLICY_REJECTED',
        `Prompt blocked by local secret-hygiene policy (matched ${label}). Never send raw credentials to Muse.`,
        77,
      );
    }
  }
}

export function abortableSleep(ms, signal) {
  if (ms <= 0) return Promise.resolve();
  if (signal?.aborted) {
    return Promise.reject(new MuseAdapterError('CANCELLED', 'Muse operation cancelled.', 130));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new MuseAdapterError('CANCELLED', 'Muse operation cancelled.', 130));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export function defaultIsPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

/**
 * Verify POSIX permissions, UID ownership, and non-symlink status on credential directory
 * and files (`pairing.json`, `identity.json`, optional `sdk_token`) on macOS & Ubuntu Linux.
 */
export async function assertCredentialPermissions(credDir) {
  if (!credDir) return;
  const currentUid = typeof process.getuid === 'function' ? process.getuid() : null;
  let dirStat;
  try {
    dirStat = await fs.lstat(credDir);
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      throw new MuseAdapterError('CREDENTIALS_MISSING', `Muse credentials directory not found: ${credDir}`, 1);
    }
    throw err;
  }
  if (!dirStat.isDirectory() || dirStat.isSymbolicLink()) {
    throw new MuseAdapterError('INSECURE_CREDENTIALS_PERMISSIONS', `Muse credentials path must be a real directory: ${credDir}`, 1);
  }
  if (currentUid !== null && dirStat.uid !== currentUid) {
    throw new MuseAdapterError('INSECURE_CREDENTIALS_PERMISSIONS', `Muse credentials directory must be owned by current user: ${credDir}`, 1);
  }
  if ((dirStat.mode & 0o077) !== 0) {
    throw new MuseAdapterError(
      'INSECURE_CREDENTIALS_PERMISSIONS',
      `Muse credentials directory ${credDir} must be mode 0700 (no group/other access).`,
      1,
    );
  }

  for (const filename of ['pairing.json', 'identity.json', 'sdk_token']) {
    const filePath = path.join(credDir, filename);
    try {
      const fileStat = await fs.lstat(filePath);
      if (!fileStat.isFile()) {
        throw new MuseAdapterError('INSECURE_CREDENTIALS_PERMISSIONS', `Muse credential file must be a regular file: ${filePath}`, 1);
      }
      if (currentUid !== null && fileStat.uid !== currentUid) {
        throw new MuseAdapterError('INSECURE_CREDENTIALS_PERMISSIONS', `Muse credential file must be owned by current user: ${filePath}`, 1);
      }
      if ((fileStat.mode & 0o077) !== 0) {
        throw new MuseAdapterError(
          'INSECURE_CREDENTIALS_PERMISSIONS',
          `Muse credential file ${filePath} must be mode 0600 (no group/other access).`,
          1,
        );
      }
    } catch (err) {
      if (err instanceof MuseAdapterError) throw err;
      if (err && err.code !== 'ENOENT') throw err;
    }
  }
}

function asAdapterError(err) {
  if (err instanceof SessionStoreError) return new MuseAdapterError(err.code, err.message, err.exitCode);
  return err;
}

/**
 * Forget the shared worker session (no Muse call). Done under the host lock so it can never race a
 * running call that is about to update the same file.
 */
export async function resetMuseSession({ file, lockDir = resolveLockDir() }) {
  const lock = await acquireHostLock({ lockDir });
  try {
    return await clearSession(file);
  } catch (err) {
    throw asAdapterError(err);
  } finally {
    await lock.release();
  }
}

export async function acquireHostLock({ lockDir = resolveLockDir(), max = 1, connect = false } = {}) {
  // -S skips site.py initialization (~40-50% faster Python startup; host-lock.py uses only core stdlib).
  const args = ['-S', path.join(__dirname, 'host-lock.py'), lockDir, String(max)];
  if (connect) args.push('connect');
  const keeper = spawn('python3', args, { stdio: ['pipe', 'pipe', 'ignore'] });
  keeper.stdin.on('error', () => {});
  const closed = new Promise((resolve) => keeper.once('close', resolve));
  const slot = await new Promise((resolve, reject) => {
    keeper.once('error', () => reject(new MuseAdapterError('LOCK_UNAVAILABLE', 'Muse lock helper could not start.', 78)));
    keeper.once('close', (code) => reject(new MuseAdapterError(
      code === 75 ? 'HOST_BUSY' : 'LOCK_UNAVAILABLE',
      code === 75 ? 'Another Muse request owns this host lock.' : 'Muse host lock is unavailable.',
      code === 75 ? 75 : 78,
    )));
    keeper.stdout.once('data', (chunk) => resolve(Number.parseInt(String(chunk).replace(/^locked\s*/, ''), 10) || 1));
  });
  return {
    slot,
    async release() {
      keeper.stdin.end();
      await closed;
      return true;
    },
  };
}

/**
 * Execute a single isolated Muse prompt turn.
 * Entire lifecycle (load credentials -> connect -> side chat -> stream -> credential refresh)
 * is serialized under the single per-host lock.
 */
const MUSE_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
export const MUSE_MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const MUSE_MAX_TOTAL_IMAGE_ENCODED_BYTES = 4 * 1024 * 1024;

export function validateMuseImages(images = []) {
  if (images === undefined || images === null) return [];
  if (!Array.isArray(images)) {
    throw new MuseAdapterError('INVALID_INPUT', 'Images must be an array.', 2);
  }
  const normalized = [];
  let totalEncoded = 0;
  for (let i = 0; i < images.length; i += 1) {
    const img = images[i];
    if (!img || !(img.data instanceof Uint8Array) || img.data.byteLength === 0) {
      throw new MuseAdapterError('INVALID_INPUT', 'Image data must be a non-empty binary buffer.', 2);
    }
    const mimeType = String(img.mimeType ?? '').trim().toLowerCase() === 'image/jpg'
      ? 'image/jpeg'
      : String(img.mimeType ?? '').trim().toLowerCase();
    if (!MUSE_IMAGE_MIME_TYPES.has(mimeType)) {
      throw new MuseAdapterError('INVALID_INPUT', 'Images must be JPEG, PNG, GIF, or WebP.', 2);
    }
    if (img.data.byteLength > MUSE_MAX_IMAGE_BYTES) {
      throw new MuseAdapterError('INPUT_TOO_LARGE', 'Each Muse image must be 2 MiB or less.', 2);
    }
    const filename = path.basename(String(img.filename || `image-${i + 1}.png`)).trim() || `image-${i + 1}.png`;
    totalEncoded += Math.ceil(img.data.byteLength / 3) * 4;
    if (totalEncoded > MUSE_MAX_TOTAL_IMAGE_ENCODED_BYTES) {
      throw new MuseAdapterError('INPUT_TOO_LARGE', 'Total Muse image payload exceeds 4 MiB limit.', 2);
    }
    normalized.push({ filename, mimeType, data: img.data });
  }
  return normalized;
}

export async function runMusePrompt({
  prompt,
  images = [],
  env = process.env,
  timeoutSec,
  sessionId,
  credDir,
  lockDir,
  taskTier,
  usageScope,
  sensitive = false,
  sessionReuse = null,
  signal: externalSignal,
  initDelayMs = SIDE_CHAT_INIT_DELAY_MS,
  isPidAlive = defaultIsPidAlive,
  maxConcurrent,
  deps = null,
}) {
  if (!isMuseEnabled(env)) {
    throw new MuseAdapterError(
      'PROVIDER_DISABLED',
      'Muse consumer provider is disabled by default. Set MUSE_APP_ENABLED=1 after Orca review to enable.',
      78,
    );
  }

  if (!deps && !(process.platform === 'linux' && env.MUSE_GATEWAY_OWNER === '1' &&
      !env.MUSE_GATEWAY_SSH && String(env.MUSE_CREDENTIALS_DIR ?? '').trim())) {
    throw new MuseAdapterError('HOST_DISABLED', 'Muse live access requires the configured credential owner.', 78);
  }

  const validatedImages = validateMuseImages(images);
  const trimmedPrompt = String(prompt ?? '').trim();
  if (!trimmedPrompt && validatedImages.length === 0) {
    throw new MuseAdapterError('EMPTY_PROMPT', 'Prompt must be non-empty.', 2);
  }

  enforcePermittedUsage({ prompt: trimmedPrompt, taskTier, usageScope, sensitive, env });
  if (sessionReuse && (sessionId || !sessionReuse.file)) {
    throw new MuseAdapterError('INVALID_ARGS', 'Use either a shared worker session or an explicit session ID.', 2);
  }

  const timeoutMs = parseTimeoutMs(timeoutSec);
  const resolvedCredDir = resolveCredentialsDir({ credDir, env });
  if (!deps && resolvedCredDir !== path.join(os.homedir(), '.local', 'state', 'muse-gateway')) {
    throw new MuseAdapterError('INVALID_CONFIG', 'Use the gateway owner state directory.', 78);
  }
  const resolvedLockDir = deps && lockDir ? lockDir : resolveLockDir();
  const maxJobs = maxConcurrent ?? (deps ? PHASE1_MAX_CONCURRENT : resolveMaxConcurrent(env));
  const startedAt = Date.now();
  const controller = new AbortController();
  let client;
  let refreshed = false;
  let refreshQueue = Promise.resolve();
  let acceptingRefresh = true;
  let refreshError;
  const closeClient = () => {
    const current = client;
    client = undefined;
    try { current?.close(); } catch { /* Transport already closed. */ }
  };
  const cancel = (error) => {
    controller.abort(error);
    closeClient();
  };
  const externalAbort = () => cancel(new MuseAdapterError('CANCELLED', 'Muse request cancelled.', 130));
  const timer = setTimeout(() => cancel(new MuseAdapterError('TIMEOUT', 'Muse request exceeded its deadline.', 124)), timeoutMs);
  externalSignal?.addEventListener('abort', externalAbort, { once: true });
  const stopped = new Promise((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(controller.signal.reason), { once: true });
  });
  const check = () => controller.signal.throwIfAborted();
  const work = (async () => {
    let lock;
    try {
      if (externalSignal?.aborted) externalAbort();
      check();
      lock = await acquireHostLock({ lockDir: resolvedLockDir, max: maxJobs });
      check();
      // Each concurrent slot gets its own isolated shared session file so slots 2 & 3 reuse warm side chats
      // without ever colliding with slot 1's thread.
      if (sessionReuse && lock.slot !== 1) {
        const ext = path.extname(sessionReuse.file);
        const base = ext ? sessionReuse.file.slice(0, -ext.length) : sessionReuse.file;
        sessionReuse = { ...sessionReuse, file: `${base}.slot${lock.slot}${ext}` };
      }
      // Shared worker thread (opt-in): read or rotate the stored session only while holding the host lock.
      let stored = null;
      let rotatedForCap = false;
      if (sessionReuse) {
        try {
          if (sessionReuse.reset) await clearSession(sessionReuse.file);
          else stored = await readSession(sessionReuse.file);
        } catch (err) {
          throw asAdapterError(err);
        }
        const cap = sessionReuse.maxTurns ?? 0;
        if (stored && cap > 0 && stored.turns >= cap) {
          stored = null;
          rotatedForCap = true;
        }
      }
      check();
      if (!deps?.skipPermCheck) await assertCredentialPermissions(resolvedCredDir);
      if (!deps && await fs.realpath(resolvedCredDir) !== resolvedCredDir) {
        throw new MuseAdapterError('INSECURE_CREDENTIALS_PERMISSIONS', 'The gateway state path must not be aliased.', 78);
      }
      check();
      const runtime = deps || (await loadDefaultMuseRuntime());
      check();
      // With 2 jobs allowed, sign in one job at a time: the client refreshes the sign-in only while connecting,
      // so the second job then reads the refreshed credentials instead of reusing a revoked one.
      const connectLock = maxJobs > 1 ? await acquireHostLock({ lockDir: resolvedLockDir, connect: true }) : null;
      try {
      check();
      const credentials = await runtime.loadCredentials(resolvedCredDir);
      check();
      client = await runtime.connectClient({
        credentials,
        onWarning: () => {},
        onCredentials(next) {
          if (!acceptingRefresh) throw new MuseAdapterError('LATE_REFRESH', 'Muse transport has closed.');
          const save = refreshQueue.then(async () => {
            await runtime.saveCredentials(next, resolvedCredDir);
            refreshed = true;
          });
          refreshQueue = save.catch((error) => { refreshError ??= error; });
          return save;
        },
      });
      await refreshQueue;
      } finally {
        await connectLock?.release();
      }
      check();

      let activeSessionId = sessionId;
      let createdFreshSideChat = false;
      let reusedSharedThread = false;
      let turnsBefore = 0;
      let chatPrompt = trimmedPrompt;
      if (stored) {
        activeSessionId = stored.id;
        turnsBefore = stored.turns;
        reusedSharedThread = true;
        chatPrompt = withIsolationHeader(trimmedPrompt);
      }

      if (!activeSessionId) {
        activeSessionId = randomUUID();
        createdFreshSideChat = true;
        await client.sendMessage('Initialize isolated worker side chat. Reply OK.', {
          sessionId: activeSessionId,
          signal: controller.signal,
        });
        check();
        if (initDelayMs > 0) {
          if (runtime.sleep) {
            await runtime.sleep(initDelayMs, controller.signal);
          } else {
            await abortableSleep(initDelayMs, controller.signal);
          }
        }
        if (sessionReuse) {
          // The new thread now exists: remember it before the task turn, so even a failed turn reuses it.
          try { await writeSession(sessionReuse.file, { id: activeSessionId, turns: 0 }); } catch (err) { throw asAdapterError(err); }
        }
      }

      check();
      let finalDoneText = '';
      let finalSources = [];
      let sawBoundReply = false;
      let sawBoundDone = false;
      let sawTaskFinished = false;
      let chatSucceeded = false;
      try {
      for await (const ev of client.chat(chatPrompt, {
        sessionId: activeSessionId,
        ownsChat: true,
        timeoutMs,
        signal: controller.signal,
        ...(validatedImages.length ? { images: validatedImages } : {}),
      })) {
        check();
        if (ev.type === 'reply') {
          if (ev.bound !== true) continue;
          sawBoundReply = true;
          if (ev.done === true && typeof ev.text === 'string' && ev.text.trim()) {
            sawBoundDone = true;
            finalDoneText = ev.text.trim();
            finalSources = Array.isArray(ev.sources) ? ev.sources : [];
          }
        } else if (ev.type === 'task-finished') {
          sawTaskFinished = true;
        }
      }
      chatSucceeded = true;
      } finally {
        if (sessionReuse) {
          // Count every turn that was sent to the shared thread (also a failed one: it may still be in the
          // thread's history), so the rotation cap stays conservative.
          const record = writeSession(sessionReuse.file, { id: activeSessionId, turns: turnsBefore + 1 });
          if (chatSucceeded) {
            try { await record; } catch (err) { throw asAdapterError(err); }
          } else {
            await record.catch(() => {}); // Keep the original turn error.
          }
        }
      }

      await refreshQueue;
      if (refreshError) throw refreshError;
      check();

      const hasExplicitCompletionMarker = /(?:^|\n)\s*[`*_]*(?:===END===|GEMINI_ANSWER_END)[`*_]*\s*$|(<\/tool_calls?>\s*$)/i.test(finalDoneText);
      if (!sawBoundReply || !sawBoundDone || !finalDoneText || (!sawTaskFinished && !hasExplicitCompletionMarker)) {
        throw new MuseAdapterError(
          'INCOMPLETE_RESPONSE',
          `Muse turn failed closed (bound=${sawBoundReply}, done=${sawBoundDone}, taskFinished=${sawTaskFinished}, textLen=${finalDoneText.length}).`,
          1,
        );
      }
      finalDoneText = appendMuseSources(finalDoneText, finalSources);

      return {
        ok: true,
        provider: 'muse-app',
        family: 'unverified',
        platform: process.platform,
        maxConcurrent: maxJobs,
        slot: lock.slot,
        modelIdentity: 'unverified',
        quotaAttribution: 'unverified',
        sessionId: activeSessionId,
        isolatedSideChat: createdFreshSideChat,
        sharedSession: Boolean(sessionReuse),
        sessionReused: reusedSharedThread,
        sessionRotated: Boolean(sessionReuse) && (Boolean(sessionReuse.reset) || rotatedForCap),
        ownsChat: true,
        refreshedCredentials: refreshed,
        elapsedMs: Date.now() - startedAt,
        text: finalDoneText,
      };
    } finally {
      acceptingRefresh = false;
      closeClient();
      try { await refreshQueue; } finally { await lock?.release(); }
    }
  })();
  try {
    return await Promise.race([work, stopped]);
  } catch (error) {
    if (error instanceof MuseAdapterError) throw error;
    const classified = classifyMuseTransportError(error);
    throw new MuseAdapterError(classified.code, 'Muse transport failed.', classified.exitCode);
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', externalAbort);
  }
}

async function loadDefaultMuseRuntime() {
  const distDir = PINNED_MUSE_CLIENT_DIST_DIR;
  const indexMod = await import(pathToFileURL(path.join(distDir, 'index.mjs')).href);
  const credMod = await import(pathToFileURL(path.join(distDir, 'credentials.mjs')).href);
  return {
    loadCredentials: (dir) => credMod.loadCredentials(dir),
    saveCredentials: (creds, dir) => credMod.saveCredentials(creds, dir),
    connectClient: (opts) => indexMod.MuseClient.connect(opts),
    sleep: (ms, signal) => abortableSleep(ms, signal),
  };
}
