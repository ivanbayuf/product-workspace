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
    // An empty SEARCH is allowed only to create a file the caller declared new (checked when applying).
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
 * Resolve a file that must not exist yet (GEM-EDIT-AUTO-001). The nearest existing ancestor must be a real
 * directory inside the worktree, so a new file can't land outside it through a symlink.
 */
export async function resolveNewFilePath(worktreeRoot, relPath) {
  const normalized = normalizeAuthorizedPath(relPath);
  const rootReal = await fs.realpath(worktreeRoot);
  const absCandidate = path.resolve(rootReal, normalized);
  const relCheck = path.relative(rootReal, absCandidate);
  if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
    throw new PatchError('PATH_ESCAPE', `File "${relPath}" escapes worktree root.`);
  }
  if (normalized.split('/').some((part) => part === '.git')) {
    throw new PatchError('PATH_ESCAPE', `New files cannot go inside Git metadata: "${relPath}".`);
  }
  try {
    await fs.lstat(absCandidate);
    throw new PatchError('NEW_FILE_EXISTS', `New file "${relPath}" already exists.`);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  const missingDirs = [];
  let dir = path.dirname(absCandidate);
  for (;;) {
    try {
      const info = await fs.lstat(dir);
      if (!info.isDirectory() || await fs.realpath(dir) !== dir) {
        throw new PatchError('SYMLINK_ESCAPE', `Parent of "${relPath}" is not a plain directory.`);
      }
      break;
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      missingDirs.unshift(dir);
      dir = path.dirname(dir);
    }
  }
  const dirCheck = path.relative(rootReal, dir);
  if (dirCheck.startsWith('..') || path.isAbsolute(dirCheck)) {
    throw new PatchError('PATH_ESCAPE', `File "${relPath}" escapes worktree root.`);
  }
  return { normalized, absPath: absCandidate, missingDirs };
}

/**
 * Apply parsed SEARCH/REPLACE blocks strictly against `authorizedFiles` in memory first,
 * then write atomically to disk with a deterministic byte-for-byte `rollback()`.
 */
export async function applyPatchTransactional({ worktreeRoot, authorizedFiles, blocks, expectedDiff, newFiles = [] }) {
  const allowSet = new Set(authorizedFiles.map(normalizeAuthorizedPath));
  const newSet = new Set(newFiles.map(normalizeAuthorizedPath));
  if ([...newSet].some((file) => !allowSet.has(file))) {
    throw new PatchError('UNAUTHORIZED_FILE', 'Every new file must also be an authorized file.');
  }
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
    if (!block.search.length && !newSet.has(block.file)) {
      throw new PatchError('EMPTY_SEARCH_BLOCK', `Empty SEARCH block for "${block.file}" is forbidden.`);
    }
    if (!pathMap.has(block.file)) {
      const resolved = newSet.has(block.file)
        ? await resolveNewFilePath(worktreeRoot, block.file)
        : await resolveContainedFilePath(worktreeRoot, block.file);
      pathMap.set(block.file, resolved.absPath);
    }
  }

  // 2. Load originals & apply all SEARCH/REPLACE blocks in memory (fail-closed before any write)
  const originals = new Map();
  const working = new Map();
  const modes = new Map();

  for (const [relFile, absPath] of pathMap.entries()) {
    if (newSet.has(relFile)) {
      originals.set(relFile, Buffer.alloc(0));
      modes.set(relFile, 0o644);
      working.set(relFile, null);
      continue;
    }
    const buf = await fs.readFile(absPath);
    originals.set(relFile, buf);
    modes.set(relFile, (await fs.stat(absPath)).mode & 0o777);
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buf);
    if (text.includes('\0')) throw new PatchError('BINARY_FILE', 'Only UTF-8 text can be edited.');
    working.set(relFile, text);
  }

  for (const block of blocks) {
    const current = working.get(block.file);
    if (current === null || !block.search.length) {
      // A new file is created by exactly one empty-SEARCH block, before any other block edits it.
      if (current !== null || block.search.length) {
        throw new PatchError('NEW_FILE_BLOCK', `New file "${block.file}" must start with one empty SEARCH block.`);
      }
      working.set(block.file, block.replace);
      continue;
    }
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
    if (newSet.has(relFile)) {
      if (nextText === null) continue;
      if (nextText.includes('\0')) throw new PatchError('BINARY_FILE', 'Only UTF-8 text can be edited.');
      diffEntries.push({ file: relFile, created: true, before: '', after: nextText });
      continue;
    }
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
  const createdDirs = [];
  const rollback = async () => {
    for (const relFile of modifiedFiles) {
      if (newSet.has(relFile)) await fs.unlink(pathMap.get(relFile)).catch(() => {});
      else await writeAtomic(pathMap.get(relFile), originals.get(relFile), modes.get(relFile));
    }
    for (const dir of [...createdDirs].reverse()) await fs.rmdir(dir).catch(() => {});
  };

  // 4. Commit all modified files atomically; rollback automatically on write error
  try {
    for (const entry of diffEntries) {
      if (entry.created) {
        const fresh = await resolveNewFilePath(worktreeRoot, entry.file);
        if (fresh.absPath !== pathMap.get(entry.file)) throw new PatchError('STALE_APPROVAL', 'New file path changed.');
        for (const dir of fresh.missingDirs) {
          await fs.mkdir(dir, { mode: 0o755 });
          createdDirs.push(dir);
        }
        const fh = await fs.open(fresh.absPath, 'wx', 0o644);
        try {
          await fh.writeFile(Buffer.from(entry.after, 'utf8'));
          await fh.sync();
        } finally {
          await fh.close();
        }
        modifiedFiles.push(entry.file);
        continue;
      }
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
