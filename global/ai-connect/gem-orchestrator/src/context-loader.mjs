import fs from 'node:fs';
import path from 'node:path';
import { validateRelativeContextPath } from './action-schema.mjs';
import { findRawSecret, isSensitiveFilePath, WorkerPolicyError } from './worker-policy.mjs';

/**
 * Verify that `relPath` has zero symlink components (neither parent directories
 * nor the target file itself), resolves strictly inside canonical `realRoot`,
 * and reads bytes directly from an O_NOFOLLOW + fstat-verified file descriptor.
 */
function readSymlinkFreeWorkspaceFile(realRoot, relPath) {
  const segments = relPath.split('/').filter(Boolean);
  let cursor = realRoot;

  for (let i = 0; i < segments.length; i += 1) {
    cursor = path.join(cursor, segments[i]);
    const isLast = i === segments.length - 1;
    let stat;
    try {
      stat = fs.lstatSync(cursor);
    } catch {
      throw new WorkerPolicyError('CONTEXT_FILE_MISSING', `Context file "${relPath}" does not exist.`);
    }
    if (stat.isSymbolicLink()) {
      throw new WorkerPolicyError(
        'INVALID_CONTEXT_PATH',
        `Context path "${relPath}" contains a symlink component ("${segments[i]}") and is rejected.`,
      );
    }
    if (!isLast && !stat.isDirectory()) {
      throw new WorkerPolicyError(
        'INVALID_CONTEXT_PATH',
        `Context path "${relPath}" has a non-directory parent component.`,
      );
    }
    if (isLast && !stat.isFile()) {
      throw new WorkerPolicyError('INVALID_CONTEXT_PATH', `Context file "${relPath}" must be a regular file.`);
    }
  }

  const realTarget = fs.realpathSync(cursor);
  if (realTarget === realRoot || !realTarget.startsWith(realRoot + path.sep)) {
    throw new WorkerPolicyError(
      'INVALID_CONTEXT_PATH',
      `Context file "${relPath}" escapes workspace root.`,
    );
  }

  const flags = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0);
  let fd;
  try {
    fd = fs.openSync(realTarget, flags);
  } catch (err) {
    throw new WorkerPolicyError(
      'INVALID_CONTEXT_PATH',
      `Failed to safely open context file "${relPath}": ${err.message}`,
    );
  }

  try {
    const fdStat = fs.fstatSync(fd);
    if (!fdStat.isFile()) {
      throw new WorkerPolicyError('INVALID_CONTEXT_PATH', `Context file "${relPath}" is not a regular file.`);
    }
    return fs.readFileSync(fd, 'utf8');
  } finally {
    fs.closeSync(fd);
  }
}

/**
 * Host-side context loader: supplies bounded, sanitized file context
 * that gem-app cannot read itself.
 * Enforces full symlink-free parent + target containment and FD-based reading.
 */
export function loadSanitizedContext({
  workspaceRoot,
  contextFiles = [],
  maxBytesPerFile = 16_000,
  maxTotalBytes = 48_000,
}) {
  let realRoot;
  try {
    realRoot = fs.realpathSync(path.resolve(workspaceRoot));
  } catch {
    throw new WorkerPolicyError('INVALID_CONTEXT_PATH', 'Workspace root does not exist.');
  }

  const fileContents = {};
  let totalBytes = 0;

  for (const relPath of contextFiles) {
    validateRelativeContextPath(relPath);
    if (isSensitiveFilePath(relPath)) {
      throw new WorkerPolicyError(
        'SENSITIVE_FILE_REJECTED',
        `Cannot load sensitive file "${relPath}" into gem-app orchestrator context.`,
      );
    }

    const raw = readSymlinkFreeWorkspaceFile(realRoot, relPath);
    const secret = findRawSecret(raw);
    if (secret) {
      throw new WorkerPolicyError(
        'SECRET_CONTENT_REJECTED',
        `Blocked loading "${relPath}" into gem-app context (matched ${secret}).`,
      );
    }

    const slice = raw.length > maxBytesPerFile
      ? raw.slice(0, maxBytesPerFile) + '\n...[truncated by host controller]'
      : raw;

    totalBytes += Buffer.byteLength(slice, 'utf8');
    if (totalBytes > maxTotalBytes) {
      throw new WorkerPolicyError(
        'CONTEXT_LIMIT_EXCEEDED',
        `Total context size exceeds host limit (${maxTotalBytes} bytes).`,
      );
    }

    fileContents[relPath] = slice;
  }

  return fileContents;
}
