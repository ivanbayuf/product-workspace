import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import { constants } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { parseSearchReplacePatch, normalizeAuthorizedPath, resolveContainedFilePath, resolveNewFilePath,
  applyPatchTransactional } from './patch-engine.mjs';
import { enforceEditProviderPolicy } from './provider-policy.mjs';
import { assertIsolatedWorktree } from './worktree.mjs';
import { runIsolatedTest } from './sandbox.mjs';

const exec = promisify(execFile);
const lockTool = fileURLToPath(new URL('../../scripts/tasklock.py', import.meta.url));
const [, , delegate, rootArg, out, task, promptFile, testArg, fileList, seconds, patchFile, approval] = process.argv;
const timeout = Number(seconds);
const editor = process.env.CONTROLLED_EDITOR_ALIAS || 'gem-app';
// One checker rule (Ivan, 2026-12-13): try CONTROLLED_REVIEWERS in order (hydrogen > Muse > Agy sonnet > Claude),
// skipping the family of whoever actually wrote the patch. The older single reviewer and backup still work.
const reviewers = (process.env.CONTROLLED_REVIEWERS ||
  [process.env.CONTROLLED_REVIEWER_ALIAS, process.env.CONTROLLED_REVIEWER_BACKUP].filter(Boolean).join(' '))
  .split(/\s+/).filter(Boolean);
// Same-family backup editor (Ivan, 2026-12-13): a Gem app model falls back to Gemini on Agy, Muse to Gem app.
const editorBackup = process.env.CONTROLLED_EDITOR_BACKUP || '';
const gemEditors = ['gem-app', 'gem-app-hydrogen'];
const family = (alias) => ({
  'gem-app': 'gemini', 'gem-app-hydrogen': 'gemini', 'agy-neon': 'gemini', agy: 'gemini',
  'muse-app': 'muse', 'agy-sonnet': 'claude', claude: 'claude', codex: 'gpt',
})[alias] || 'unknown';
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const encode = (document) => JSON.stringify(document, null, 2) + '\n';
const inside = (parent, destination) => destination === parent || destination.startsWith(parent + path.sep);
const options = { timeout: timeout * 1000 + 5000, maxBuffer: 4 * 1024 * 1024 };
// SPEED-001: one time limit covers the whole controlled edit (editor, its backup, tests and every reviewer),
// like delegate's --timeout. While another call can follow, a call keeps back half of what is left (at most 300s).
const deadline = Date.now() + timeout * 1000;
const secondsLeft = () => Math.floor((deadline - Date.now()) / 1000);
const share = (more) => {
  const left = secondsLeft();
  if (left < 1) throw new Error('Time limit used up (one --timeout covers the whole controlled edit).');
  return more ? Math.max(1, left - Math.min(Math.floor(left / 2), 300)) : left;
};
const sizeLimit = 160 * 1024;

async function readText(file) {
  const stat = await fs.lstat(file);
  if (!stat.isFile() || stat.size > sizeLimit) throw new Error('Expected a small regular input file.');
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await fs.readFile(file));
}

async function run() {
  if (!Number.isSafeInteger(timeout) || timeout < 1) throw new Error('Expected a positive timeout.');
  if (![...gemEditors, 'muse-app'].includes(editor)) throw new Error('Select an eligible controlled consumer editor.');
  if (!reviewers.length || new Set(reviewers).size !== reviewers.length ||
      reviewers.some((alias) => !['gem-app-hydrogen', 'muse-app', 'claude', 'codex', 'agy-sonnet'].includes(alias))) {
    throw new Error('Select eligible independent reviewers.');
  }
  if (!reviewers.some((alias) => family(alias) !== family(editor))) throw new Error('Select an independent reviewer.');
  if (editorBackup && !((gemEditors.includes(editor) && ['agy-neon', 'agy'].includes(editorBackup)) || (editor === 'muse-app' && editorBackup === 'gem-app'))) {
    throw new Error('Backup editor must be Gemini on Agy for a Gem app model, or gem-app for muse-app.');
  }
  const root = await fs.realpath(rootArg);
  const { branch } = await assertIsolatedWorktree(root);
  const git = async (args, cwd = root) => (await exec('git', args, { cwd, ...options })).stdout.trim();
  const common = await fs.realpath(await git(['rev-parse', '--path-format=absolute', '--git-common-dir']));
  const output = path.join(await fs.realpath(path.dirname(out)), path.basename(out));
  if (inside(root, output) || inside(common, output)) throw new Error('Place controlled-edit outputs outside the checkout and Git metadata.');
  const files = [...new Set(fileList.split(',').map(normalizeAuthorizedPath))].sort();
  const test = testArg ? normalizeAuthorizedPath(testArg) : '';
  if (files.some((file) => file.startsWith('docs/logs/'))) throw new Error('Task logs are managed by the pipeline.');
  const base = await git(['rev-parse', 'HEAD']);
  const tree = (await git(['ls-tree', '-rz', base])).split('\0').filter(Boolean);
  const tracked = new Set();
  for (const entry of tree) {
    const delimiter = entry.indexOf('\t');
    if (!/^100(644|755) blob [0-9a-f]+$/.test(entry.slice(0, delimiter))) {
      throw new Error('Controlled editing requires a snapshot without symlinks or submodules.');
    }
    tracked.add(entry.slice(delimiter + 1));
  }
  if (test && !tracked.has(test)) throw new Error('The test file must be tracked.');
  // Listed files that aren't tracked are new files (GEM-EDIT-AUTO-001): they must not exist yet, and the worker
  // creates each one with a single empty SEARCH block.
  const newFiles = [];
  for (const file of files.filter((name) => !tracked.has(name))) {
    await resolveNewFilePath(root, file);
    newFiles.push(file);
  }
  const absent = async (dir, file) => {
    try { await fs.lstat(path.join(dir, file)); } catch (error) { if (error.code === 'ENOENT') return ''; throw error; }
    throw new Error(`New file ${file} appeared during the edit session.`);
  };
  const readFiles = async (dir) => Object.fromEntries(await Promise.all(files.map(async (file) =>
    [file, newFiles.includes(file) ? await absent(dir, file)
      : await readText((await resolveContainedFilePath(dir, file)).absPath)])));
  const contents = await readFiles(root);
  const verifyBase = async () => {
    const current = await assertIsolatedWorktree(root);
    if (current.branch !== branch || await git(['rev-parse', 'HEAD']) !== base ||
        encode(await readFiles(root)) !== encode(contents)) throw new Error('Worktree changed during the edit session.');
  };
  const prompt = await readText(promptFile);
  const policy = (text) => enforceEditProviderPolicy({
    provider: editor,
    usageScope: process.env.MUSE_USAGE_SCOPE,
    noThirdPartyData: process.env.MUSE_NO_THIRD_PARTY_DATA,
    sensitive: process.env.MUSE_SENSITIVE_DATA === '1',
    authorizedFiles: files, prompt: text, fileContents: contents,
  });
  policy(prompt);
  const scratch = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'controlled-edit-')));
  const lockId = `CONTROLLED-${process.pid}-${path.basename(scratch)}`;
  const lockArgs = [...files, `docs/logs/${task}.md`].flatMap((file) => ['--file', file]);
  let claimed = false;
  const taskLog = `docs/logs/${task}.md`;
  try {
    if (approval) {
      await exec('python3', [lockTool, 'claim', lockId, '--owner', 'controlled-edit', ...lockArgs], { cwd: root });
      claimed = true;
    }
    const snapshot = path.join(scratch, 'snapshot');
    const messages = path.join(scratch, 'messages');
    await fs.mkdir(snapshot, { mode: 0o700 });
    await fs.mkdir(messages, { mode: 0o700 });
    if (test) {
      const archive = path.join(scratch, 'base.tar');
      const heavyDirs = ['global/skills-vendor', 'docs/logs', 'docs/dev'];
      const excludes = heavyDirs
        .filter((prefix) => {
          const needed = test.startsWith(`${prefix}/`) || files.some((f) => f.startsWith(`${prefix}/`));
          if (needed) return false;
          for (const entry of tracked) { if (entry.startsWith(`${prefix}/`)) return true; }
          return false;
        })
        .map((prefix) => `:!${prefix}`);
      const archiveArgs = ['archive', '--format=tar', '--output', archive, base];
      if (excludes.length) archiveArgs.push('--', '.', ...excludes);
      await git(archiveArgs);
      await exec('/usr/bin/tar', ['-xf', archive, '-C', snapshot], options);
      const readTest = async (dir) => readText((await resolveContainedFilePath(dir, test)).absPath);
      if (await readTest(snapshot) !== await readTest(root)) throw new Error('Test file differs from the base snapshot.');
    } else {
      for (const file of files) {
        if (newFiles.includes(file)) continue;
        const dst = path.join(snapshot, file);
        await fs.mkdir(path.dirname(dst), { recursive: true, mode: 0o700 });
        await fs.writeFile(dst, contents[file]);
      }
    }
    if (encode(await readFiles(snapshot)) !== encode(contents)) throw new Error('Snapshot differs from the approved source.');
    await git(['init', '-q'], messages);
    const contract = [
      'Return only structured patch blocks, then the completion marker required by delegate.',
      '<<<EDIT_PATCH>>>', 'FILE: relative/path', '<<<SEARCH>>>', 'exact old text',
      '===REPLACE===', 'exact replacement', '<<<END_BLOCK>>>', '<<<END_PATCH>>>',
      'To create a file listed in newFiles, give it one block with an empty SEARCH and the whole file as REPLACE.',
    ].join('\n');
    const ask = async (alias, instructions, data, reviewOf = [], more = false) => {
      const limit = share(more);
      const input = path.join(messages, `${alias}-input.txt`);
      const answer = path.join(messages, `${alias}-answer.txt`);
      await fs.writeFile(input, data, { mode: 0o600, flag: 'wx' });
      const inlineFlag = alias === 'muse-app' ? ['--inline'] : [];
      const { stdout } = await exec(delegate, [alias, instructions, '--in', input, ...inlineFlag, '--no-summary',
        '--out', answer, '--task', 'CONTROLLED-WORKER', '--role', 'dev', '--timeout', String(limit),
        ...reviewOf], { cwd: messages, ...options, timeout: limit * 1000 + 5000 }).catch((err) => {
        const detail = `${err?.stderr || ''}\n${err?.stdout || ''}`
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter((line) => line && !line.startsWith('▶ '))
          .slice(-1)[0];
        throw new Error(detail ? `Delegated ${alias} worker did not complete: ${detail.slice(0, 240)}` : `Delegated ${alias} worker did not complete.`);
      });
      const success = stdout.split('\n').find((line) => line.startsWith(`✓ ${alias} done in `));
      const model = success?.match(/\[model: ([^\]]+)\]$/)?.[1];
      const expected = {
        'gem-app': /^gemini app \(/,
        'gem-app-hydrogen': /^gemini app \(/,
        'muse-app': /^Muse consumer \((?:verified G6 critic|model and quota unverified)\)$/,
        codex: /^codex \(gpt-[a-z0-9.-]+\)$/i,
        claude: /^claude (?:claude-)?(?:sonnet|opus|haiku)[a-z0-9.-]*$/i,
        'agy-sonnet': /^antigravity \(claude-[a-z0-9.-]+\)$/i,
        'agy-neon': /^antigravity \(gemini-[a-z0-9.-]+\)$/,
        agy: /^antigravity \(gemini-[a-z0-9.-]+\)$/,
      };
      if (!model || !expected[alias].test(model)) throw new Error('Delegate did not attest a verified worker family.');
      return { text: await readText(answer), model };
    };
    const approvedFile = approval ? await readText(patchFile) : null;
    if (approvedFile && sha256(approvedFile) !== approval) throw new Error('Approval does not match the proposal digest.');
    // Try the primary, then its same-family backup when the worker itself didn't finish.
    const withBackup = async (primary, backup, call) => {
      try {
        return { alias: primary, ...(await call(primary)) };
      } catch (error) {
        if (!backup) throw error;
        console.log(`${primary} did not finish; ${backup} (same model family) takes over.`);
        return { alias: backup, ...(await call(backup)) };
      }
    };
    let patch;
    let author = editor;
    if (approvedFile) {
      ({ patch, author = editor } = JSON.parse(approvedFile));
    } else {
      ({ text: patch, alias: author } = await withBackup(editor, editorBackup, (alias) => ask(alias,
        'Propose a patch using only the attached files and format. Do not use tools or search.',
        encode({ task: prompt, files: contents, newFiles, format: contract }), [], Boolean(editorBackup))));
    }
    if (![editor, editorBackup].includes(author)) throw new Error('The proposal names an unexpected author.');
    const blocks = parseSearchReplacePatch(patch);
    const preview = await applyPatchTransactional({ worktreeRoot: snapshot, authorizedFiles: files, blocks, newFiles });
    if (!preview.modifiedFiles.length) throw new Error('The patch is empty.');
    const proposal = encode({ root, branch, base, task, editor, author, reviewers, files, newFiles, test, taskHash: sha256(prompt),
      patch, diff: preview.diff });
    if (Buffer.byteLength(proposal) > sizeLimit) throw new Error('Proposal exceeds the safe size limit.');
    const autoApprove = process.env.CONTROLLED_EDIT_AUTO === '1' && !approval;
    let effectiveApproval = approval;
    if (!approval) {
      await verifyBase();
      const proposalDigest = sha256(proposal);
      if (autoApprove) {
        const proposalOutArg = process.env.CONTROLLED_PROPOSAL_OUT || `${output}.proposal.json`;
        const proposalOut = path.join(await fs.realpath(path.dirname(proposalOutArg)), path.basename(proposalOutArg));
        if (inside(root, proposalOut) || inside(common, proposalOut)) throw new Error('Place controlled-edit outputs outside the checkout and Git metadata.');
        await fs.writeFile(proposalOut, proposal, { mode: 0o600, flag: 'wx' });
        console.log(`Approval required for SHA-256 ${proposalDigest}.`);
        console.log(`Auto-approving ${proposalDigest} (--edit-auto); tests and review still gate the write.`);
        effectiveApproval = proposalDigest;
        await exec('python3', [lockTool, 'claim', lockId, '--owner', 'controlled-edit', ...lockArgs], { cwd: root });
        claimed = true;
      } else {
        await fs.writeFile(output, proposal, { mode: 0o600, flag: 'wx' });
        console.log(`Approval required for SHA-256 ${proposalDigest}.`);
        return;
      }
    } else if (approvedFile !== proposal) {
      throw new Error('Proposal does not match the current base and exact patch.');
    }
    policy(encode(preview.diff));
    const checkers = reviewers.filter((alias) => family(alias) !== family(author));
    if (!checkers.length) throw new Error('No independent reviewer is available for this author.');
    let testFailed = false;
    const runReview = async () => {
      for (const [index, alias] of checkers.entries()) {
        if (testFailed) throw new Error('Skipped further review fallbacks because isolated tests failed.');
        try {
          return { alias, ...(await ask(alias, 'Review the attached patch for correctness, security and whether it does what the task asks (its acceptance criteria). End with exactly one VERDICT: pass or VERDICT: fail line, then the completion marker.',
            encode({ task: prompt, diff: preview.diff }), ['--review-of', author], index < checkers.length - 1)) };
        } catch (error) {
          if (testFailed || index === checkers.length - 1) throw error;
          console.log(`${alias} did not finish; ${checkers[index + 1]} checks instead.`);
        }
      }
    };
    const [testOutcome, reviewOutcome] = await Promise.allSettled([
      test ? runIsolatedTest(snapshot, test, share(true)).catch((err) => { testFailed = true; throw err; }) : Promise.resolve(),
      runReview(),
    ]);
    if (testOutcome.status === 'rejected') throw testOutcome.reason;
    if (reviewOutcome.status === 'rejected') throw reviewOutcome.reason;
    const review = reviewOutcome.value;
    const { text: verdict, model: reviewModel, alias: reviewedBy } = review;
    if (verdict.match(/^VERDICT: .*$/gm)?.length !== 1 || !/^VERDICT: pass$/m.test(verdict) ||
        verdict.includes('[BLOCKING]')) throw new Error('Independent native review did not pass.');
    await verifyBase();
    const applied = await applyPatchTransactional({ worktreeRoot: root, authorizedFiles: files, blocks, newFiles,
      expectedDiff: preview.diff });
    let published = false;
    try {
      if (encode(applied.diff) !== encode(preview.diff)) throw new Error('Applied diff changed after approval.');
      const summaryLine = test
        ? `Applied approved patch ${effectiveApproval}. Isolated tests and ${reviewedBy} review passed.\n`
        : `Applied approved patch ${effectiveApproval}. Independent ${reviewedBy} review passed (no Node test).\n`;
      await fs.writeFile(output, summaryLine, {
        flag: 'wx', mode: 0o600,
      });
      published = true;
      for (const dir of ['docs', 'docs/logs']) {
        const absolute = path.join(root, dir);
        await fs.mkdir(absolute, { mode: 0o700 }).catch((error) => {
          if (error.code !== 'EEXIST') throw error;
        });
        if (!(await fs.lstat(absolute)).isDirectory()) throw new Error('Task log directory is aliased.');
      }
      const handle = await fs.open(path.join(root, taskLog),
        constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | constants.O_NOFOLLOW, 0o600);
      try {
        const info = await handle.stat();
        if (!info.isFile() || info.nlink !== 1) throw new Error('Task log is not a regular file.');
        const foundLine = test
          ? `Isolated Node tests and independent ${reviewModel} review passed.`
          : `Independent ${reviewModel} review passed (no Node test).`;
        const roundLines = applied.modifiedFiles.map((f) => `- Round: edit ${author} -> ${f}`).join('\n');
        await handle.appendFile(`\n## ${new Date().toISOString()} · dev · ${author} · controlled edit\n- Did: Applied approved patch ${effectiveApproval} to base ${base}.\n- Found: ${foundLine}\n- Next: Owner verifies the worktree diff.\n- Status: done\n${roundLines}\n`);
      } finally { await handle.close(); }
    } catch (error) {
      try {
        await applied.rollback();
      } finally {
        if (published) await fs.unlink(output);
      }
      throw error;
    }
    const doPr = process.env.CONTROLLED_EDIT_PR === '1';
    const doPush = doPr || process.env.CONTROLLED_EDIT_PUSH === '1';
    const doCommit = doPush || process.env.CONTROLLED_EDIT_COMMIT === '1';
    if (doCommit) {
      if (!branch || branch === 'main' || branch === 'master') {
        throw new Error('Refusing to commit or push on main/master.');
      }
      await git(['add', '--', ...applied.modifiedFiles, taskLog]);
      const commitMsg = (process.env.CONTROLLED_EDIT_COMMIT_MSG || '').trim() || `${task}: ${author} controlled edit`;
      await git(['commit', '-m', commitMsg]);
      const commitSha = await git(['rev-parse', '--short', 'HEAD']);
      console.log(`Committed ${commitSha} on ${branch}.`);
      await fs.appendFile(output, `Committed ${commitSha} on ${branch}.\n`);
      if (doPush) {
        await git(['push', '-u', 'origin', branch]);
        console.log(`Pushed ${branch} to origin.`);
        await fs.appendFile(output, `Pushed ${branch} to origin.\n`);
      }
      if (doPr) {
        let prUrl = '';
        try {
          prUrl = (await exec('gh', ['pr', 'view', branch, '--json', 'url', '--jq', '.url'], { cwd: root, ...options })).stdout.trim();
        } catch {
          prUrl = '';
        }
        if (!prUrl) {
          const prTitle = commitMsg.split(/\r?\n/)[0].slice(0, 120);
          const prBody = [
            `Controlled edit by \`${author}\` (reviewed by \`${reviewedBy}\`).`,
            '',
            `- Task: \`${task}\``,
            `- Base: \`${base.slice(0, 12)}\``,
            `- Commit: \`${commitSha}\``,
            `- Files: ${applied.modifiedFiles.map((f) => `\`${f}\``).join(', ')}`,
            '',
            'Opened for human review (G1: never auto-merged).',
          ].join('\n');
          prUrl = (await exec('gh', ['pr', 'create', '--head', branch, '--title', prTitle, '--body', prBody], { cwd: root, ...options })).stdout.trim();
        }
        if (prUrl) {
          console.log(`Opened PR: ${prUrl}`);
          await fs.appendFile(output, `PR: ${prUrl}\n`);
        }
      }
    }
  } finally {
    if (claimed) await exec('python3', [lockTool, 'release', lockId], { cwd: root });
    await fs.rm(scratch, { recursive: true, force: true });
  }
}

try {
  await run();
} catch (error) {
  const message = error.cmd ? 'A local command or delegated worker failed.' : error.message;
  console.error(`Controlled edit stopped. ${message}`);
  process.exitCode = 1;
}
