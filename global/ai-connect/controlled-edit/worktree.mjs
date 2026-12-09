import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const PROTECTED_BRANCHES = new Set(['main', 'master', 'HEAD']);

export class ControlledEditError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ControlledEditError';
    this.code = code;
  }
}

/**
 * Verify that `worktreeDir` is an isolated, clean git worktree not on main/master.
 */
export async function assertIsolatedWorktree(worktreeDir) {
  let branch;
  try {
    const { stdout } = await execFileAsync('git', ['-C', worktreeDir, 'rev-parse', '--abbrev-ref', 'HEAD']);
    branch = stdout.trim();
  } catch {
    throw new ControlledEditError('NOT_A_GIT_WORKTREE', `Target directory is not a git worktree: ${worktreeDir}`);
  }

  if (PROTECTED_BRANCHES.has(branch)) {
    throw new ControlledEditError(
      'PROTECTED_BRANCH_REJECTED',
      `Controlled editing refuses protected/detached branch "${branch}". Use an isolated worktree branch.`,
    );
  }

  const { stdout: gitPaths } = await execFileAsync('git', [
    '-C', worktreeDir, 'rev-parse', '--path-format=absolute',
    '--show-toplevel', '--git-dir', '--git-common-dir',
  ]);
  const [root, gitDir, commonDir] = gitPaths.trimEnd().split('\n');
  if (gitDir === commonDir || await fs.realpath(root) !== await fs.realpath(worktreeDir)) {
    throw new ControlledEditError('NOT_ISOLATED_WORKTREE', 'Use the root of a linked worktree.');
  }

  const { stdout: statusOut } = await execFileAsync('git', ['-C', worktreeDir, 'status', '--porcelain']);
  if (statusOut.trim().length > 0) {
    throw new ControlledEditError(
      'DIRTY_WORKTREE',
      'Worktree has uncommitted changes. Start controlled editing from a clean isolated worktree.',
    );
  }

  return { branch };
}
