/**
 * Deterministic structured SEARCH/REPLACE patch parser, validator, and
 * transactional atomic file applier with byte-for-byte rollback.
 *
 * Cross-platform (macOS APFS + Ubuntu Linux ext4/xfs/tmpfs).
 *
 * Patch grammar:
 * <<<EDIT_PATCH>>>
 * FILE: relative/posix/path.js
 * <<<SEARCH>>>
 * exact original lines
 * ===REPLACE===
 * exact replacement lines
 * <<<END_BLOCK>>>
 * <<<END_PATCH>>>
 */

import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export class PatchError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'PatchError';
    this.code = code;
  }
}

/**
 * Normalize and validate a relative POSIX file path.
 * Rejects absolute paths, backslashes, NUL bytes, empty paths, and `..` traversal.
 */
export function normalizeAuthorizedPath(rawPath) {
  const s = String(rawPath ?? '').trim();
  if (!s || s.includes('\0') || s.includes('\\') || s.startsWith('/') || /^[A-Za-z]:/.test(s)) {
    throw new PatchError('INVALID_PATH', `Invalid relative path: "${rawPath}"`);
  }
  const normalized = path.posix.normalize(s);
  if (normalized === '.' || normalized === '..' || normalized.startsWith('../') || normalized.includes('/../')) {
    throw new PatchError('PATH_ESCAPE', `Path traversal rejected: "${rawPath}"`);
  }
  return normalized;
}

/**
 * Parse structured SEARCH/REPLACE blocks fail-closed.
 */
export function parseSearchReplacePatch(rawText) {
  const text = String(rawText ?? '').replace(/\r\n/g, '\n');
  const startIdx = text.indexOf('<<<EDIT_PATCH>>>');
  const endIdx = text.lastIndexOf('<<<END_PATCH>>>');
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new PatchError('MALFORMED_PATCH', 'Missing <<<EDIT_PATCH>>> ... <<<END_PATCH>>> envelope.');
  }

  const body = text.slice(startIdx + '<<<EDIT_PATCH>>>'.length, endIdx).trim();
  if (!body) {
    throw new PatchError('EMPTY_PATCH', 'Patch envelope contains no edit blocks.');
  }

  const blockRe = /FILE:\s*([^\n]+)\n<<<SEARCH>>>\n([\s\S]*?)\n===REPLACE===\n([\s\S]*?)\n<<<END_BLOCK>>>/g;
  const blocks = [];
  let matchedChars = 0;
  let match;

  while ((match = blockRe.exec(body)) !== null) {
    const file = normalizeAuthorizedPath(match[1]);
    const search = match[2];
    const replace = match[3];
    if (!search.length) {
      throw new PatchError('EMPTY_SEARCH_BLOCK', `Empty SEARCH block for "${file}" is forbidden.`);
    }
    blocks.push({ file, search, replace });
    matchedChars += match[0].length;
  }

  // Ensure no unparsed junk/malformed partial blocks remain outside valid blocks
  const leftover = body.replace(blockRe, '').trim();
  if (blocks.length === 0 || leftover.length > 0 || matchedChars === 0) {
    throw new PatchError('MALFORMED_PATCH', 'Patch contains malformed or incomplete edit blocks.');
  }

  return blocks;
}

/**
 * Verify that an authorized file resolves inside `worktreeRoot` without symlink escape.
 */
export async function resolveContainedFilePath(worktreeRoot, relPath) {
  const normalized = normalizeAuthorizedPath(relPath);
  const rootReal = await fs.realpath(worktreeRoot);
  const absCandidate = path.resolve(rootReal, normalized);

  const relCheck = path.relative(rootReal, absCandidate);
  if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
    throw new PatchError('PATH_ESCAPE', `File "${relPath}" escapes worktree root.`);
  }

  const fileReal = await fs.realpath(absCandidate);
  const realRelCheck = path.relative(rootReal, fileReal);
  if (realRelCheck.startsWith('..') || path.isAbsolute(realRelCheck)) {
    throw new PatchError('SYMLINK_ESCAPE', `Symlink "${relPath}" points outside worktree root.`);
  }

  const info = await fs.lstat(absCandidate);
  if (fileReal !== absCandidate || !info.isFile() || info.nlink !== 1) {
    throw new PatchError('FILE_ALIAS_REJECTED', `Expected a regular, unaliased file at "${relPath}".`);
  }
  return { normalized, absPath: fileReal };
}

/**
 * Apply parsed SEARCH/REPLACE blocks strictly against `authorizedFiles` in memory first,
 * then write atomically to disk with a deterministic byte-for-byte `rollback()`.
 */
export async function applyPatchTransactional({ worktreeRoot, authorizedFiles, blocks, expectedDiff }) {
  const allowSet = new Set(authorizedFiles.map(normalizeAuthorizedPath));
  if (allowSet.size === 0) {
    throw new PatchError('NO_AUTHORIZED_FILES', 'At least one authorized file must be specified.');
  }

  // 1. Validate authorization & resolve contained paths for every referenced file
  const pathMap = new Map();
  for (const block of blocks) {
    if (!allowSet.has(block.file)) {
      throw new PatchError(
        'UNAUTHORIZED_FILE',
        `Patch attempted to edit unauthorized file "${block.file}".`,
      );
    }
    if (!pathMap.has(block.file)) {
      const resolved = await resolveContainedFilePath(worktreeRoot, block.file);
      pathMap.set(block.file, resolved.absPath);
    }
  }

  // 2. Load originals & apply all SEARCH/REPLACE blocks in memory (fail-closed before any write)
  const originals = new Map();
  const working = new Map();
  const modes = new Map();

  for (const [relFile, absPath] of pathMap.entries()) {
    const buf = await fs.readFile(absPath);
    originals.set(relFile, buf);
    modes.set(relFile, (await fs.stat(absPath)).mode & 0o777);
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buf);
    if (text.includes('\0')) throw new PatchError('BINARY_FILE', 'Only UTF-8 text can be edited.');
    working.set(relFile, text);
  }

  for (const block of blocks) {
    const current = working.get(block.file);
    const first = current.indexOf(block.search);
    if (first === -1) {
      throw new PatchError(
        'SEARCH_NOT_FOUND',
        `SEARCH block did not match any text in "${block.file}".`,
      );
    }
    const second = current.indexOf(block.search, first + 1);
    if (second !== -1) {
      throw new PatchError(
        'AMBIGUOUS_SEARCH_MATCH',
        `SEARCH block matched multiple locations in "${block.file}" — must match uniquely.`,
      );
    }
    const updated = current.slice(0, first) + block.replace + current.slice(first + block.search.length);
    working.set(block.file, updated);
  }

  // 3. Build deterministic diff summary for approval gate & cross-family review
  const diffEntries = [];
  for (const [relFile, nextText] of working.entries()) {
    const prevText = originals.get(relFile).toString('utf8');
    if (prevText !== nextText) {
      diffEntries.push({ file: relFile, before: prevText, after: nextText });
    }
  }

  if (expectedDiff && JSON.stringify(expectedDiff) !== JSON.stringify(diffEntries)) {
    throw new PatchError('STALE_APPROVAL', 'File content changed after approval.');
  }

  const writeAtomic = async (absPath, contentBuf, mode) => {
    const tmpPath = `${absPath}.${randomUUID()}.tmp`;
    try {
      const fh = await fs.open(tmpPath, 'wx', mode);
      try {
        await fh.chmod(mode);
        await fh.writeFile(contentBuf);
        await fh.sync();
      } finally {
        await fh.close();
      }
      await fs.rename(tmpPath, absPath);
    } catch (err) {
      await fs.unlink(tmpPath).catch(() => {});
      throw err;
    }
  };

  const modifiedFiles = [];
  const rollback = async () => {
    for (const relFile of modifiedFiles) {
      await writeAtomic(pathMap.get(relFile), originals.get(relFile), modes.get(relFile));
    }
  };

  // 4. Commit all modified files atomically; rollback automatically on write error
  try {
    for (const entry of diffEntries) {
      const current = await resolveContainedFilePath(worktreeRoot, entry.file);
      if (current.absPath !== pathMap.get(entry.file) ||
          !originals.get(entry.file).equals(await fs.readFile(current.absPath))) {
        throw new PatchError('STALE_APPROVAL', 'File content changed before application.');
      }
      await writeAtomic(current.absPath, Buffer.from(entry.after, 'utf8'), modes.get(entry.file));
      modifiedFiles.push(entry.file);
    }
  } catch (err) {
    await rollback();
    throw err;
  }

  return {
    modifiedFiles,
    diff: diffEntries,
    rollback,
  };
}
