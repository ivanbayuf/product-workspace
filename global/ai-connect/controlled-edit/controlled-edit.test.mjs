import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { runIsolatedTest } from './sandbox.mjs';
import { applyPatchTransactional, parseSearchReplacePatch, resolveContainedFilePath } from './patch-engine.mjs';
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

test('new files: created only when declared, never over an existing file or through a symlink, and rolled back', async (t) => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'consumer-new-')));
  const outside = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'consumer-out-')));
  t.after(() => Promise.all([root, outside].map((dir) => fs.rm(dir, { recursive: true, force: true }))));
  await fs.writeFile(path.join(root, 'old.mjs'), 'old\n');
  const blocks = parseSearchReplacePatch([
    '<<<EDIT_PATCH>>>', 'FILE: src/lib/add.mjs', '<<<SEARCH>>>', '', '===REPLACE===',
    'export const add = (a, b) => a + b;', '<<<END_BLOCK>>>', '<<<END_PATCH>>>',
  ].join('\n'));
  assert.equal(blocks[0].search, '');
  const edit = { worktreeRoot: root, authorizedFiles: ['src/lib/add.mjs'], blocks };
  await assert.rejects(applyPatchTransactional(edit), { code: 'EMPTY_SEARCH_BLOCK' });
  const result = await applyPatchTransactional({ ...edit, newFiles: ['src/lib/add.mjs'] });
  assert.deepEqual(result.diff, [{ file: 'src/lib/add.mjs', created: true, before: '',
    after: 'export const add = (a, b) => a + b;' }]);
  assert.equal(await fs.readFile(path.join(root, 'src/lib/add.mjs'), 'utf8'), 'export const add = (a, b) => a + b;');
  await result.rollback();
  await assert.rejects(fs.lstat(path.join(root, 'src')), { code: 'ENOENT' });
  await assert.rejects(applyPatchTransactional({ worktreeRoot: root, authorizedFiles: ['old.mjs'], newFiles: ['old.mjs'],
    blocks: [{ file: 'old.mjs', search: '', replace: 'x' }] }), { code: 'NEW_FILE_EXISTS' });
  await assert.rejects(applyPatchTransactional({ worktreeRoot: root, authorizedFiles: ['old.mjs'],
    blocks: [{ file: 'old.mjs', search: '', replace: 'x' }] }), { code: 'EMPTY_SEARCH_BLOCK' });
  await fs.symlink(outside, path.join(root, 'link'));
  await assert.rejects(applyPatchTransactional({ worktreeRoot: root, authorizedFiles: ['link/x.mjs'], newFiles: ['link/x.mjs'],
    blocks: [{ file: 'link/x.mjs', search: '', replace: 'x' }] }), { code: 'SYMLINK_ESCAPE' });
  assert.deepEqual(await fs.readdir(outside), []);
  await assert.rejects(applyPatchTransactional({ worktreeRoot: root, authorizedFiles: ['n.mjs'], newFiles: ['n.mjs'],
    blocks: [{ file: 'n.mjs', search: '', replace: 'a' }, { file: 'n.mjs', search: '', replace: 'b' }] }), { code: 'NEW_FILE_BLOCK' });
});
