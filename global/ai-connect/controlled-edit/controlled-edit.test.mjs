import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { runIsolatedTest } from './sandbox.mjs';
import { applyPatchTransactional, resolveContainedFilePath } from './patch-engine.mjs';
import { enforceEditProviderPolicy } from './provider-policy.mjs';

test('test sandbox hides host files and environment and leaves the host unchanged', async (t) => {
  const parent = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'consumer-sandbox-')));
  t.after(() => fs.rm(parent, { recursive: true, force: true }));
  const secret = path.join(parent, 'private');
  const snapshot = path.join(parent, 'snapshot');
  await fs.writeFile(secret, 'synthetic sentinel');
  await fs.mkdir(snapshot);
  await fs.writeFile(path.join(snapshot, 'sandbox.test.mjs'), `
    import assert from 'node:assert/strict';
    import fs from 'node:fs';
    import test from 'node:test';
    import {spawnSync} from 'node:child_process';
    test('host isolation', () => {
      const external = ${JSON.stringify(secret)};
      assert.equal(process.env.PATH, undefined);
      assert.throws(() => fs.readFileSync(external));
      assert.throws(() => fs.writeFileSync(external, 'changed'));
      if (process.platform === 'darwin') assert.ok(spawnSync(process.execPath, ['-v']).error);
    });
  `);
  await runIsolatedTest(snapshot, 'sandbox.test.mjs', 10);
  assert.equal(await fs.readFile(secret, 'utf8'), 'synthetic sentinel');
});

test('patch rollback preserves executable mode and aliases fail closed', async (t) => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'consumer-patch-')));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const file = path.join(root, 'file.mjs');
  await fs.writeFile(file, 'old\n', { mode: 0o755 });
  const edit = {
    worktreeRoot: root, authorizedFiles: ['file.mjs'],
    blocks: [{ file: 'file.mjs', search: 'old', replace: 'new' }],
  };
  await assert.rejects(applyPatchTransactional({ ...edit, expectedDiff: [] }), { code: 'STALE_APPROVAL' });
  assert.equal(await fs.readFile(file, 'utf8'), 'old\n');
  const result = await applyPatchTransactional({
    worktreeRoot: root, authorizedFiles: ['file.mjs'],
    blocks: [{ file: 'file.mjs', search: 'old', replace: 'new' }],
  });
  await result.rollback();
  assert.equal(await fs.readFile(file, 'utf8'), 'old\n');
  assert.equal((await fs.stat(file)).mode & 0o777, 0o755);
  await fs.symlink('file.mjs', path.join(root, 'alias.mjs'));
  await assert.rejects(resolveContainedFilePath(root, 'alias.mjs'), { code: 'FILE_ALIAS_REJECTED' });
});

test('consumer policy refuses credential paths before sending a proposal', () => {
  assert.throws(() => enforceEditProviderPolicy({
    authorizedFiles: ['.env.local'], prompt: 'synthetic', fileContents: {},
  }), { code: 'SENSITIVE_FILE_REJECTED' });
});
