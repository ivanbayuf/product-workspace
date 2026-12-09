import { spawn } from 'node:child_process';
import path from 'node:path';
import { realpath } from 'node:fs/promises';

export async function runIsolatedTest(root, testPath, timeout) {
  const node = await realpath(process.execPath);
  const testArgs = ['--test', '--experimental-test-isolation=none', './' + testPath];
  let command;
  let args;
  if (process.platform === 'linux') {
    command = '/usr/bin/bwrap';
    args = ['--unshare-all', '--die-with-parent', '--new-session',
      '--ro-bind', '/usr', '/usr', '--proc', '/proc', '--dev', '/dev',
      '--tmpfs', '/tmp', '--ro-bind', node, '/node',
      '--bind', root, '/work', '--chdir', '/work'];
    for (const dir of ['/lib', '/lib64']) {
      const target = await realpath(dir).catch(() => null);
      if (target) args.push('--ro-bind', target, dir);
    }
    args.push('--', '/node', ...testArgs);
  } else if (process.platform === 'darwin') {
    command = '/usr/bin/sandbox-exec';
    const literal = (value) => JSON.stringify(value);
    const ancestors = [];
    for (const location of [root, node]) {
      let parent = path.dirname(location);
      while (true) {
        ancestors.push(`(literal ${literal(parent)})`);
        if (parent === '/') break;
        parent = path.dirname(parent);
      }
    }
    const profile = `(version 1)
      (deny default)
      (allow process-exec (literal ${literal(node)}))
      (allow sysctl-read)
      (allow mach-lookup (global-name "com.apple.system.logger"))
      (allow file-read-metadata)
      (allow file-read* ${ancestors.join(" ")} (subpath "/System") (subpath "/usr/lib")
        (subpath "/usr/share/icu") (literal "/dev/null")
        (literal "/dev/random") (literal "/dev/urandom") (literal ${literal(node)})
        (subpath ${literal(root)}))
      (allow file-write* (subpath ${literal(root)}) (literal "/dev/null"))`;
    args = ['-p', profile, node, ...testArgs];
  } else {
    throw new Error('Unsupported test sandbox host.');
  }
  await new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: root, env: { HOME: root, TMPDIR: process.platform === 'linux' ? '/tmp' : root, LANG: 'C' },
      detached: true, stdio: 'ignore',
    });
    const stop = () => {
      try { process.kill(-child.pid, 'SIGKILL'); } catch { /* Process group already gone. */ }
    };
    const timer = setTimeout(stop, timeout * 1000);
    child.once('error', (error) => { clearTimeout(timer); reject(error); });
    child.once('close', (code) => {
      clearTimeout(timer);
      stop();
      if (code === 0) resolve();
      else reject(new Error('Isolated tests failed or sandbox unavailable.'));
    });
  });
}
