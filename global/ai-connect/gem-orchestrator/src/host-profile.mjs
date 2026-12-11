import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const SUPPORTED_HOSTS = Object.freeze(['orca', 'hermes']);

/**
 * Strict allowlist of non-sensitive baseline environment variables passed to child
 * processes (`gemini-app` and `delegate`). PATH is separately sanitized to safe,
 * non-writable absolute directories outside the workspace.
 */
export const CHILD_ENV_ALLOWLIST = Object.freeze([
  'HOME',
  'USER',
  'LOGNAME',
  'SHELL',
  'TERM',
  'LANG',
  'LC_ALL',
  'LC_CTYPE',
  'TMPDIR',
  'XDG_CONFIG_HOME',
  'XDG_CACHE_HOME',
  'XDG_DATA_HOME',
  'XDG_STATE_HOME',
  'SSL_CERT_FILE',
  'SSL_CERT_DIR',
]);

const FALLBACK_SAFE_PATH_DIRS = Object.freeze(['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin']);

/**
 * Bind execution host strictly to the trusted OS platform:
 * - macOS (`darwin`) -> `orca`
 * - Linux (`linux`)  -> `hermes`
 * Rejects any attempt via `host` or `GEM_CONTROLLER_HOST` to switch to a different host profile.
 */
export function detectHost({ host = null, platform = process.platform, env = process.env } = {}) {
  const expected = platform === 'darwin' ? 'orca' : 'hermes';
  const requested = String(host ?? env.GEM_CONTROLLER_HOST ?? '').trim().toLowerCase();
  if (requested && requested !== expected) {
    throw new Error(
      `Host profile "${requested}" does not match trusted runtime platform "${platform}" (bound to "${expected}").`,
    );
  }
  return expected;
}

/**
 * Canonicalize a workspace path using realpath when it exists, falling back to path.resolve.
 */
export function canonicalizeWorkspace(workspaceRoot) {
  const resolved = path.resolve(workspaceRoot);
  try {
    return fs.realpathSync(resolved);
  } catch {
    return resolved;
  }
}

function isInsideAnyRoot(targetPath, roots = []) {
  if (!Array.isArray(roots) || roots.length === 0) return false;
  const canonicalTarget = canonicalizeWorkspace(targetPath);
  return roots.some((r) => {
    if (!r) return false;
    const canonicalRoot = canonicalizeWorkspace(r);
    if (canonicalTarget === canonicalRoot) return true;
    const prefix = canonicalRoot.endsWith(path.sep) ? canonicalRoot : canonicalRoot + path.sep;
    return canonicalTarget.startsWith(prefix);
  });
}

/**
 * Verify that ancestor directories (both lexical and resolved chains) are safe:
 * - Rejects non-root-owned symlinks in the lexical ancestor chain (allows OS root symlinks
 *   like macOS `/var -> /private/var` owned by uid 0).
 * - Requires every ancestor directory to be owned by root (uid 0) or the current host user.
 * - Rejects any group-writable or world-writable ancestor directory unless it has the
 *   sticky bit (`0o1000`, e.g. `/tmp`) and is owned by root or the current user.
 */
export function assertSafeAncestors(dirPath) {
  const resolved = path.resolve(dirPath);
  const uid = typeof process.getuid === 'function' ? process.getuid() : null;

  // 1. Check lexical ancestor chain for non-root symlinks, unrelated owners, and unsafe modes.
  const parts = resolved.split(path.sep).filter(Boolean);
  let lexical = path.parse(resolved).root || path.sep;
  for (const part of parts) {
    lexical = path.join(lexical, part);
    let lst;
    try {
      lst = fs.lstatSync(lexical);
    } catch (err) {
      if (err && err.code === 'ENOENT') break;
      return { ok: false, reason: `Cannot inspect lexical ancestor directory: ${lexical}` };
    }
    if (lst.isSymbolicLink()) {
      if (uid !== null && lst.uid !== 0) {
        return { ok: false, reason: `Non-root symlink in ancestor path rejected: ${lexical}` };
      }
      continue;
    }
    if (!lst.isDirectory()) {
      return { ok: false, reason: `Expected directory in ancestor path: ${lexical}` };
    }
    if (uid !== null && lst.uid !== 0 && lst.uid !== uid) {
      return { ok: false, reason: `Ancestor directory not owned by root or current user: ${lexical}` };
    }
    const groupOrWorldWritable = (lst.mode & 0o022) !== 0;
    const sticky = (lst.mode & 0o1000) !== 0;
    if (groupOrWorldWritable && !(sticky && (uid === null || lst.uid === 0 || lst.uid === uid))) {
      return { ok: false, reason: `Unsafe group/world-writable ancestor directory: ${lexical}` };
    }
  }

  // 2. Check resolved ancestor chain from deepest existing directory up to root.
  let existing = resolved;
  while (existing && !fs.existsSync(existing)) {
    const parent = path.dirname(existing);
    if (parent === existing) break;
    existing = parent;
  }

  let realCur;
  try {
    realCur = fs.realpathSync(existing);
  } catch {
    return { ok: false, reason: `Cannot resolve ancestor directory: ${existing}` };
  }

  while (true) {
    let st;
    try {
      st = fs.lstatSync(realCur);
    } catch {
      return { ok: false, reason: `Cannot inspect resolved ancestor directory: ${realCur}` };
    }
    if (!st.isDirectory()) {
      return { ok: false, reason: `Expected directory in resolved ancestor path: ${realCur}` };
    }
    if (uid !== null && st.uid !== 0 && st.uid !== uid) {
      return { ok: false, reason: `Resolved ancestor directory not owned by root or current user: ${realCur}` };
    }
    const groupOrWorldWritable = (st.mode & 0o022) !== 0;
    const sticky = (st.mode & 0o1000) !== 0;
    if (groupOrWorldWritable && !(sticky && (uid === null || st.uid === 0 || st.uid === uid))) {
      return { ok: false, reason: `Unsafe group/world-writable ancestor directory: ${realCur}` };
    }
    const parent = path.dirname(realCur);
    if (parent === realCur) break;
    realCur = parent;
  }

  return { ok: true };
}

function directoryHasSymlinkIntoForbiddenRoot(dirPath, forbiddenRoots = []) {
  if (!Array.isArray(forbiddenRoots) || forbiddenRoots.length === 0) return false;
  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return true;
  }
  for (const entry of entries) {
    if (!entry.isSymbolicLink()) continue;
    try {
      const target = fs.realpathSync(path.join(dirPath, entry.name));
      if (isInsideAnyRoot(target, forbiddenRoots)) return true;
    } catch {
      // Ignore dangling symlinks that cannot be executed.
    }
  }
  return false;
}

function filterSafePathDirs(entries, forbiddenRoots = []) {
  const safeEntries = [];
  for (const raw of entries) {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed || !path.isAbsolute(trimmed)) continue;
    try {
      const realDir = fs.realpathSync(trimmed);
      if (isInsideAnyRoot(realDir, forbiddenRoots)) continue;
      const st = fs.statSync(realDir);
      if (!st.isDirectory()) continue;
      if ((st.mode & 0o022) !== 0) continue;
      if (!assertSafeAncestors(realDir).ok) continue;
      if (directoryHasSymlinkIntoForbiddenRoot(realDir, forbiddenRoots)) continue;
      if (!safeEntries.includes(realDir)) safeEntries.push(realDir);
    } catch {
      // Skip missing/unreadable entries.
    }
  }
  return safeEntries;
}

/**
 * Sanitize PATH to absolute, existing, non-group/world-writable directories outside
 * any forbidden roots (such as the active workspace). Fallback entries are validated
 * through the exact same filter. Fails closed (throws) if no safe directories remain,
 * preventing empty-PATH current-working-directory lookups.
 */
export function sanitizePathEnv(rawPath, { forbiddenRoots = [] } = {}) {
  const candidateEntries = typeof rawPath === 'string' && rawPath.trim()
    ? rawPath.split(path.delimiter)
    : [];
  const safe = filterSafePathDirs(candidateEntries, forbiddenRoots);
  if (safe.length > 0) return safe.join(path.delimiter);
  const fallback = filterSafePathDirs(FALLBACK_SAFE_PATH_DIRS, forbiddenRoots);
  if (fallback.length > 0) return fallback.join(path.delimiter);
  throw new Error('No safe PATH directories remain after filtering unsafe or workspace roots.');
}

/**
 * Resolve an executable (absolute path or bare command name) strictly to a verified
 * host executable outside `forbiddenRoots`, using only sanitized PATH directories.
 * Rejects relative paths (e.g. `./foo`) and fails closed if no trusted binary is found.
 */
export function resolveTrustedBinOnPath(binNameOrPath, { rawPath = '', forbiddenRoots = [] } = {}) {
  const raw = String(binNameOrPath ?? '').trim();
  if (!raw) {
    return { ok: false, reason: 'Executable name or path is required.' };
  }
  if (path.isAbsolute(raw)) {
    return assertTrustedExecutable(raw, { forbiddenRoots });
  }
  if (raw.includes('/') || raw.includes('\\')) {
    return { ok: false, reason: 'Relative executable paths are not allowed.' };
  }
  let safePath;
  try {
    safePath = sanitizePathEnv(rawPath, { forbiddenRoots });
  } catch (err) {
    return { ok: false, reason: err.message };
  }
  for (const dir of safePath.split(path.delimiter)) {
    if (!dir) continue;
    const candidate = path.join(dir, raw);
    const check = assertTrustedExecutable(candidate, { forbiddenRoots });
    if (check.ok) return check;
  }
  return { ok: false, reason: `Trusted executable "${raw}" not found in sanitized PATH.` };
}

/**
 * Verify that an executable path is a trusted, non-world/group-writable executable
 * owned by the current host user (or root), with safe ancestors, and outside any
 * forbidden roots (e.g., workspace root).
 */
export function assertTrustedExecutable(binPath, { forbiddenRoots = [] } = {}) {
  if (!binPath || typeof binPath !== 'string' || !path.isAbsolute(binPath)) {
    return { ok: false, reason: 'Executable must be an absolute path to a trusted host binary.' };
  }
  let realBin;
  try {
    realBin = fs.realpathSync(binPath);
  } catch {
    return { ok: false, reason: `Executable does not exist: ${binPath}` };
  }
  if (isInsideAnyRoot(realBin, forbiddenRoots)) {
    return { ok: false, reason: 'Executable cannot reside inside the active workspace.' };
  }
  const ancestorCheck = assertSafeAncestors(path.dirname(realBin));
  if (!ancestorCheck.ok) {
    return { ok: false, reason: `Executable parent failed ancestor check: ${ancestorCheck.reason}` };
  }
  let stat;
  try {
    stat = fs.statSync(realBin);
  } catch {
    return { ok: false, reason: `Cannot stat executable: ${realBin}` };
  }
  if (!stat.isFile()) {
    return { ok: false, reason: 'Executable must be a regular file.' };
  }
  try {
    fs.accessSync(realBin, fs.constants.X_OK);
  } catch {
    return { ok: false, reason: 'Binary is not executable.' };
  }
  if (typeof process.getuid === 'function') {
    const uid = process.getuid();
    if (stat.uid !== uid && stat.uid !== 0) {
      return { ok: false, reason: 'Executable must be owned by the current host user or root.' };
    }
  }
  if ((stat.mode & 0o022) !== 0) {
    return { ok: false, reason: 'Executable must not be group- or world-writable.' };
  }
  return { ok: true, resolvedPath: realBin };
}

/**
 * Resolve trusted system `git` binary from fixed system paths (never bare PATH lookup).
 */
export function resolveTrustedGitBin({ forbiddenRoots = [] } = {}) {
  const candidates = ['/usr/bin/git', '/opt/homebrew/bin/git', '/usr/local/bin/git'];
  for (const candidate of candidates) {
    const check = assertTrustedExecutable(candidate, { forbiddenRoots });
    if (check.ok) return check.resolvedPath;
  }
  return null;
}

export function resolveHostProfile({
  host = null,
  platform = process.platform,
  homeDir = os.homedir(),
  env = process.env,
} = {}) {
  const resolvedHost = detectHost({ host, platform, env });
  const xdgState = env.XDG_STATE_HOME || path.join(homeDir, '.local', 'state');

  const stateDir = env.GEM_CONTROLLER_STATE_DIR
    ? path.resolve(env.GEM_CONTROLLER_STATE_DIR)
    : resolvedHost === 'orca'
      ? path.join(homeDir, 'Library', 'Application Support', 'gem-app-controller')
      : path.join(xdgState, 'gem-app-controller');

  const logDir = env.GEM_CONTROLLER_LOG_DIR
    ? path.resolve(env.GEM_CONTROLLER_LOG_DIR)
    : resolvedHost === 'orca'
      ? path.join(homeDir, 'Library', 'Logs', 'gem-app-controller')
      : path.join(xdgState, 'gem-app-controller');

  const defaultLogFile = path.join(logDir, 'audit.jsonl');

  // Strict per-host sender binding: Orca accepts ONLY ORCA_AUTHENTICATED_SENDER;
  // Hermes accepts ONLY HERMES_AUTHENTICATED_SENDER (no generic fallback).
  const authenticatedSender =
    resolvedHost === 'orca'
      ? String(env.ORCA_AUTHENTICATED_SENDER ?? '').trim()
      : String(env.HERMES_AUTHENTICATED_SENDER ?? '').trim();

  // Host-level authorized workspace allowlist (colon-separated on POSIX).
  const rawAuthWorkspaces =
    resolvedHost === 'orca'
      ? String(env.ORCA_AUTHORIZED_WORKSPACES ?? '').trim()
      : String(env.HERMES_AUTHORIZED_WORKSPACES ?? '').trim();
  const authorizedWorkspaces = rawAuthWorkspaces
    ? rawAuthWorkspaces
        .split(path.delimiter)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => canonicalizeWorkspace(p))
    : null;

  // Trusted host-owned delegate candidates ONLY. Never execute a workspace-local binary.
  const delegateCandidates =
    resolvedHost === 'orca'
      ? [
          env.ORCA_DELEGATE_BIN,
          path.join(homeDir, '.orca', 'bin', 'delegate'),
        ]
      : [
          env.HERMES_DELEGATE_BIN,
          path.join(homeDir, '.hermes', 'bin', 'delegate'),
          path.join(homeDir, '.local', 'bin', 'delegate'),
        ];

  const delegateBin =
    delegateCandidates.find((p) => p && assertTrustedExecutable(p).ok) ||
    delegateCandidates.find((p) => Boolean(p)) ||
    path.join(homeDir, resolvedHost === 'orca' ? '.orca' : '.hermes', 'bin', 'delegate');

  return {
    host: resolvedHost,
    platform,
    stateDir,
    logDir,
    defaultLogFile,
    authenticatedSender,
    authorizedWorkspaces,
    delegateBin,
  };
}

/**
 * Verify that `workspaceRoot` is authorized by the host's configured workspace list.
 * When `requireExplicit` is true (execution modes), fails closed if no list is configured.
 */
export function isWorkspaceAuthorized(workspaceRoot, authorizedWorkspaces, { requireExplicit = false } = {}) {
  if (!Array.isArray(authorizedWorkspaces) || authorizedWorkspaces.length === 0) {
    return !requireExplicit;
  }
  const canonical = canonicalizeWorkspace(workspaceRoot);
  return authorizedWorkspaces.some(
    (allowed) => canonical === allowed || canonical.startsWith(allowed + path.sep),
  );
}

/**
 * Construct a minimal allowlisted environment for child processes (planner or delegated workers)
 * with sanitized PATH (excluding workspace/writable dirs).
 */
export function scrubChildEnv(env = process.env, { forbiddenRoots = [] } = {}) {
  const clean = {
    PATH: sanitizePathEnv(env.PATH, { forbiddenRoots }),
  };
  for (const key of CHILD_ENV_ALLOWLIST) {
    if (Object.prototype.hasOwnProperty.call(env, key) && env[key] !== undefined) {
      clean[key] = env[key];
    }
  }
  return clean;
}

/**
 * Enforce 0600 file and non-symlink ownership on both macOS and Ubuntu Linux.
 */
export function assertPrivateFileSecurity(filePath) {
  let stat;
  try {
    stat = fs.lstatSync(filePath);
  } catch {
    return { ok: false, reason: 'Cannot inspect private state file.' };
  }
  if (stat.isSymbolicLink() || !stat.isFile()) {
    return { ok: false, reason: 'Private state file must be a regular non-symlink file.' };
  }
  if (typeof process.getuid === 'function' && stat.uid !== process.getuid()) {
    return { ok: false, reason: 'Private state file must be owned by the current host user.' };
  }
  if ((stat.mode & 0o077) !== 0) {
    return { ok: false, reason: 'Private state file permissions must not be group/world readable (expected 0600).' };
  }
  return { ok: true };
}

/**
 * Validate full symlink-free containment and strict 0700/0600 permissions of `targetPath`
 * inside `baseDir`, plus lexical + resolved ancestor safety above `baseDir`.
 */
export function assertContainedPrivatePath(targetPath, baseDir, { mustExist = true } = {}) {
  if (!targetPath || !baseDir) {
    return { ok: false, reason: 'Both targetPath and baseDir are required.' };
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);

  if (resolvedTarget === resolvedBase || !resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return { ok: false, reason: 'Path must reside strictly inside the host private state directory.' };
  }

  const ancestorCheck = assertSafeAncestors(path.dirname(resolvedBase));
  if (!ancestorCheck.ok) return ancestorCheck;

  // Verify baseDir itself is not a symlink, owned by current UID, and 0700 (no group/world bits).
  if (fs.existsSync(resolvedBase)) {
    const baseStat = fs.lstatSync(resolvedBase);
    if (baseStat.isSymbolicLink() || !baseStat.isDirectory()) {
      return { ok: false, reason: 'Host private state directory must be a non-symlink directory.' };
    }
    if (typeof process.getuid === 'function' && baseStat.uid !== process.getuid()) {
      return { ok: false, reason: 'Host private state directory must be owned by the current host user.' };
    }
    if ((baseStat.mode & 0o077) !== 0) {
      return { ok: false, reason: 'Host private state directory permissions must be 0700 (no group/world access).' };
    }
  }

  // Walk every path segment below baseDir and reject any symlink or unsafe directory mode.
  const rel = path.relative(resolvedBase, resolvedTarget);
  const parts = rel.split(path.sep).filter(Boolean);
  let cursor = resolvedBase;
  for (let i = 0; i < parts.length; i += 1) {
    cursor = path.join(cursor, parts[i]);
    const isLast = i === parts.length - 1;
    let st;
    try {
      st = fs.lstatSync(cursor);
    } catch (err) {
      if (err && err.code === 'ENOENT' && !mustExist) {
        continue;
      }
      return { ok: false, reason: `Private state path does not exist: ${parts.slice(0, i + 1).join('/')}` };
    }
    if (st.isSymbolicLink()) {
      return { ok: false, reason: `Symlink component rejected in private state path: ${parts[i]}` };
    }
    if (!isLast) {
      if (!st.isDirectory()) {
        return { ok: false, reason: `Expected directory component in private state path: ${parts[i]}` };
      }
      if (typeof process.getuid === 'function' && st.uid !== process.getuid()) {
        return { ok: false, reason: `Subdirectory in private state path not owned by current user: ${parts[i]}` };
      }
      if ((st.mode & 0o077) !== 0) {
        return { ok: false, reason: `Subdirectory permissions must be 0700: ${parts[i]}` };
      }
    } else if (!st.isFile()) {
      return { ok: false, reason: 'Private state target must be a regular file.' };
    }
  }

  if (mustExist) {
    const realBase = fs.realpathSync(resolvedBase);
    const realTarget = fs.realpathSync(resolvedTarget);
    if (!realTarget.startsWith(realBase + path.sep)) {
      return { ok: false, reason: 'Resolved path escapes the host private state directory.' };
    }
    const fileSec = assertPrivateFileSecurity(realTarget);
    if (!fileSec.ok) return fileSec;
    return { ok: true, resolvedPath: realTarget };
  }

  return { ok: true, resolvedPath: resolvedTarget };
}

/**
 * Open and read a private state file using O_NOFOLLOW + fstatSync on the opened FD
 * so permission, ownership, regular-file, and content checks operate on the exact same inode.
 */
export function readPrivateFileStrict(targetPath, baseDir) {
  const check = assertContainedPrivatePath(targetPath, baseDir, { mustExist: true });
  if (!check.ok) {
    throw new Error(`Private file read rejected: ${check.reason}`);
  }
  const flags = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0);
  const fd = fs.openSync(check.resolvedPath, flags);
  try {
    const st = fs.fstatSync(fd);
    if (!st.isFile()) {
      throw new Error('Private file read rejected: target is not a regular file.');
    }
    if (typeof process.getuid === 'function' && st.uid !== process.getuid()) {
      throw new Error('Private file read rejected: file is not owned by the current host user.');
    }
    if ((st.mode & 0o077) !== 0) {
      throw new Error('Private file read rejected: permissions must be 0600.');
    }
    return fs.readFileSync(fd, 'utf8');
  } finally {
    fs.closeSync(fd);
  }
}

/**
 * Symlink-safe atomic 0600 write strictly inside `baseDir`.
 * Validates ancestors BEFORE creating `baseDir` or any subdirectories.
 */
export function writePrivateFileAtomic(targetPath, baseDir, content) {
  const resolvedBase = path.resolve(baseDir);

  // Validate ancestors BEFORE creating any directories.
  const preCheck = assertSafeAncestors(path.dirname(resolvedBase));
  if (!preCheck.ok) {
    throw new Error(`Private file write rejected: ${preCheck.reason}`);
  }

  if (!fs.existsSync(resolvedBase)) {
    fs.mkdirSync(resolvedBase, { recursive: true, mode: 0o700 });
    try {
      fs.chmodSync(resolvedBase, 0o700);
    } catch {
      // Ignore on non-POSIX filesystems.
    }
  }

  const check = assertContainedPrivatePath(targetPath, resolvedBase, { mustExist: false });
  if (!check.ok) {
    throw new Error(`Private file write rejected: ${check.reason}`);
  }

  const resolvedTarget = check.resolvedPath;
  const parentDir = path.dirname(resolvedTarget);
  if (!fs.existsSync(parentDir)) {
    fs.mkdirSync(parentDir, { recursive: true, mode: 0o700 });
    try {
      fs.chmodSync(parentDir, 0o700);
    } catch {
      // Ignore on non-POSIX filesystems.
    }
  }

  // Re-verify parent chain and 0700 permissions after directory creation.
  const recheck = assertContainedPrivatePath(resolvedTarget, resolvedBase, { mustExist: false });
  if (!recheck.ok) {
    throw new Error(`Private file write rejected after mkdir: ${recheck.reason}`);
  }

  const tmpName = `.tmp-${process.pid}-${crypto.randomBytes(6).toString('hex')}`;
  const tmpPath = path.join(parentDir, tmpName);
  const flags =
    fs.constants.O_CREAT |
    fs.constants.O_EXCL |
    fs.constants.O_WRONLY |
    (fs.constants.O_NOFOLLOW || 0);

  const fd = fs.openSync(tmpPath, flags, 0o600);
  try {
    fs.writeFileSync(fd, content, 'utf8');
    fs.fchmodSync(fd, 0o600);
  } finally {
    fs.closeSync(fd);
  }

  // Final containment recheck before atomic rename.
  const finalCheck = assertContainedPrivatePath(resolvedTarget, resolvedBase, { mustExist: false });
  if (!finalCheck.ok) {
    try {
      fs.unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup errors.
    }
    throw new Error(`Private file write rejected before rename: ${finalCheck.reason}`);
  }

  fs.renameSync(tmpPath, resolvedTarget);
  return resolvedTarget;
}
