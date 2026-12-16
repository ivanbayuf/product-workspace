import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { checkBlockedCommand, hasDoneMarker, isGitInternalPath, isTransientNativeTurnError, isWorkerToolRefusal, maybeWrapWithRtk, parseSkillsCsv, pruneOldToolMessages, resolvePostOutputIdleMs, resolveTurnThinking, validateFinalResponse } from './run.mjs';

const RUNNER = path.resolve(import.meta.dirname, 'run.mjs');

function setupFixture() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gem-worker-test-'));
  const binDir = path.join(tmp, 'bin');
  const repoDir = path.join(tmp, 'repo');
  const stateDir = path.join(tmp, 'state');
  fs.mkdirSync(binDir, { recursive: true });
  fs.mkdirSync(repoDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(repoDir, 'app.js'), 'export const add = (a, b) => a - b;\n', 'utf8');
  return { tmp, binDir, repoDir, stateDir };
}

test('gem-app-worker runs multi-turn tool loop in edit mode and verifies fix', () => {
  const { tmp, binDir, repoDir, stateDir } = setupFixture();
  try {
    const fakeCli = path.join(binDir, 'gemini-app');
    fs.writeFileSync(fakeCli, `#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const stateDir = ${JSON.stringify(stateDir)};
const countFile = path.join(stateDir, 'turn.txt');
const turn = fs.existsSync(countFile) ? Number(fs.readFileSync(countFile, 'utf8')) + 1 : 1;
fs.writeFileSync(countFile, String(turn));
const prompt = fs.readFileSync(0, 'utf8');
fs.writeFileSync(path.join(stateDir, \`prompt-\${turn}.txt\`), prompt);
fs.writeFileSync(path.join(stateDir, \`argv-\${turn}.json\`), JSON.stringify(process.argv.slice(2)));

if (turn === 1) {
  process.stdout.write('<tool_calls>[{"name":"read_file","arguments":{"path":"app.js"}},{"name":"read_file","arguments":{"path":"../etc/passwd"}}]</tool_calls>\\n');
} else if (turn === 2) {
  if (!prompt.includes('Path escapes repo root')) process.exit(2);
  if (!prompt.includes('a - b')) process.exit(3);
  const calls = [{
    name: 'replace_file_content',
    arguments: {
      path: 'app.js',
      target: 'a - b',
      replacement: 'a + b',
      verify_command: 'grep -q "a + b" app.js && echo VERIFY_PASSED',
    },
  }];
  process.stdout.write('<tool_calls>' + JSON.stringify(calls) + '</tool_calls>\\n');
} else {
  if (!prompt.includes('--- verify_command ---') || !prompt.includes('exit_code: 0') || !prompt.includes('VERIFY_PASSED')) process.exit(4);
  process.stdout.write('Fixed subtraction bug in app.js.\\n\\n===END===\\n');
}
`, { mode: 0o755 });

    const promptFile = path.join(tmp, 'prompt.txt');
    const outFile = path.join(tmp, 'out.md');
    fs.writeFileSync(promptFile, 'Fix the add function in app.js', 'utf8');

    const res = spawnSync(process.execPath, [
      RUNNER,
      '--model', 'gemini-hydrogen',
      '--tier', 'bug-normal',
      '--mode', 'edit',
      '--repo', repoDir,
      '--prompt-file', promptFile,
      '--out', outFile,
      '--timeout', '60',
    ], {
      env: { ...process.env, PATH: `${binDir}:${process.env.PATH}` },
      encoding: 'utf8',
    });

    assert.equal(res.status, 0, `stderr: ${res.stderr}`);
    assert.equal(fs.readFileSync(path.join(repoDir, 'app.js'), 'utf8'), 'export const add = (a, b) => a + b;\n');
    const out = fs.readFileSync(outFile, 'utf8');
    assert.match(out, /Fixed subtraction bug/);
    assert.match(out, /===END===\s*$/);

    // Turn 1 (discovery, no --in) used --thinking low; Turn 2 (diagnosis/edit) used --thinking high
    const argv1 = JSON.parse(fs.readFileSync(path.join(stateDir, 'argv-1.json'), 'utf8'));
    const argv2 = JSON.parse(fs.readFileSync(path.join(stateDir, 'argv-2.json'), 'utf8'));
    assert.equal(argv1[argv1.indexOf('--thinking') + 1], 'low');
    assert.equal(argv2[argv2.indexOf('--thinking') + 1], 'high');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('gem-app-worker injects Turn-0 Graphify report, file tree, and pre-inlined --in files', () => {
  const { tmp, binDir, repoDir, stateDir } = setupFixture();
  try {
    fs.mkdirSync(path.join(repoDir, 'graphify-out'), { recursive: true });
    fs.writeFileSync(path.join(repoDir, 'graphify-out', 'GRAPH_REPORT.md'), '# Graphify Report\nGod node: app.js\n', 'utf8');
    fs.writeFileSync(path.join(repoDir, 'graphify-out', 'graph.json'), '{"nodes":[]}', 'utf8');
    const noteFile = path.join(repoDir, 'bug-note.md');
    fs.writeFileSync(noteFile, 'Bug note: add subtracts instead of adding.\n', 'utf8');

    const fakeCli = path.join(binDir, 'gemini-app');
    fs.writeFileSync(fakeCli, `#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const stateDir = ${JSON.stringify(stateDir)};
const prompt = fs.readFileSync(0, 'utf8');
fs.writeFileSync(path.join(stateDir, 'prompt-1.txt'), prompt);
fs.writeFileSync(path.join(stateDir, 'argv-1.json'), JSON.stringify(process.argv.slice(2)));
process.stdout.write('Done with context pack.\\n===END===\\n');
`, { mode: 0o755 });

    const promptFile = path.join(tmp, 'prompt.txt');
    const outFile = path.join(tmp, 'out.md');
    fs.writeFileSync(promptFile, 'Inspect the bug', 'utf8');

    const res = spawnSync(process.execPath, [
      RUNNER,
      '--model', 'gemini-neon',
      '--tier', 'bug-heavy',
      '--mode', 'edit',
      '--repo', repoDir,
      '--prompt-file', promptFile,
      '--out', outFile,
      '--in', noteFile,
    ], {
      env: { ...process.env, PATH: `${binDir}:${process.env.PATH}` },
      encoding: 'utf8',
    });

    assert.equal(res.status, 0, `stderr: ${res.stderr}`);
    const prompt1 = fs.readFileSync(path.join(stateDir, 'prompt-1.txt'), 'utf8');
    assert.match(prompt1, /GRAPHIFY REPORT: graphify-out\/GRAPH_REPORT\.md/);
    assert.match(prompt1, /God node: app\.js/);
    assert.match(prompt1, /graphify query/);
    assert.match(prompt1, /\[REPO FILES\]/);
    assert.match(prompt1, /PRE-INLINED INPUT FILES/);
    assert.match(prompt1, /Bug note: add subtracts instead of adding/);
    // With pre-inlined --in files on bug-heavy, Turn 0 goes straight to high thinking
    const argv1 = JSON.parse(fs.readFileSync(path.join(stateDir, 'argv-1.json'), 'utf8'));
    assert.equal(argv1[argv1.indexOf('--thinking') + 1], 'high');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('gem-app-worker supports --provider muse with Graphify context pack and compound edit+verify', () => {
  const { tmp, binDir, repoDir, stateDir } = setupFixture();
  try {
    fs.mkdirSync(path.join(repoDir, 'graphify-out'), { recursive: true });
    fs.writeFileSync(path.join(repoDir, 'graphify-out', 'GRAPH_REPORT.md'), '# Muse Graphify\nEntry: app.js\n', 'utf8');

    const fakeMuse = path.join(binDir, 'muse-app');
    fs.writeFileSync(fakeMuse, `#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const stateDir = ${JSON.stringify(stateDir)};
const countFile = path.join(stateDir, 'turn.txt');
const turn = fs.existsSync(countFile) ? Number(fs.readFileSync(countFile, 'utf8')) + 1 : 1;
fs.writeFileSync(countFile, String(turn));
const prompt = fs.readFileSync(0, 'utf8');
fs.writeFileSync(path.join(stateDir, \`prompt-\${turn}.txt\`), prompt);

if (turn === 1) {
  if (!prompt.includes('Muse Graphify')) process.exit(2);
  const calls = [{
    name: 'replace_file_content',
    arguments: {
      path: 'app.js',
      target: 'a - b',
      replacement: 'a + b',
      verify_command: 'grep -q "a + b" app.js && echo MUSE_OK',
    },
  }];
  process.stdout.write('<tool_calls>' + JSON.stringify(calls) + '</tool_calls>\\n');
} else {
  if (!prompt.includes('--- verify_command ---') || !prompt.includes('exit_code: 0') || !prompt.includes('MUSE_OK')) process.exit(3);
  process.stdout.write('Muse fixed and verified app.js.\\n===END===\\n');
}
`, { mode: 0o755 });

    const promptFile = path.join(tmp, 'prompt.txt');
    const outFile = path.join(tmp, 'out.md');
    fs.writeFileSync(promptFile, 'Fix add in app.js', 'utf8');

    const res = spawnSync(process.execPath, [
      RUNNER,
      '--provider', 'muse',
      '--mode', 'edit',
      '--repo', repoDir,
      '--prompt-file', promptFile,
      '--out', outFile,
      '--timeout', '60',
    ], {
      env: { ...process.env, PATH: `${binDir}:${process.env.PATH}`, MUSE_BRIDGE_CLI_PATH: fakeMuse },
      encoding: 'utf8',
    });

    assert.equal(res.status, 0, `stderr: ${res.stderr}`);
    assert.equal(fs.readFileSync(path.join(repoDir, 'app.js'), 'utf8'), 'export const add = (a, b) => a + b;\n');
    const out = fs.readFileSync(outFile, 'utf8');
    assert.match(out, /Muse fixed and verified app\.js/);
    assert.match(out, /===END===\s*$/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('gem-app-worker blocks write_file in read mode and retries refusal', () => {
  const { tmp, binDir, repoDir, stateDir } = setupFixture();
  try {
    const fakeCli = path.join(binDir, 'gemini-app');
    fs.writeFileSync(fakeCli, `#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const stateDir = ${JSON.stringify(stateDir)};
const countFile = path.join(stateDir, 'turn.txt');
const turn = fs.existsSync(countFile) ? Number(fs.readFileSync(countFile, 'utf8')) + 1 : 1;
fs.writeFileSync(countFile, String(turn));
const prompt = fs.readFileSync(0, 'utf8');

if (turn === 1) {
  process.stdout.write('I cannot open files or run tools.\\n');
} else if (turn === 2) {
  process.stdout.write('<tool_calls>[{"name":"grep_search","arguments":{"query":"add"}}]</tool_calls>\\n');
} else {
  if (!prompt.includes('app.js:1:')) process.exit(2);
  process.stdout.write('Found add in app.js.\\nGEMINI_ANSWER_END\\n');
}
`, { mode: 0o755 });

    const promptFile = path.join(tmp, 'prompt.txt');
    const outFile = path.join(tmp, 'out.md');
    fs.writeFileSync(promptFile, 'Find add in the repo', 'utf8');

    const res = spawnSync(process.execPath, [
      RUNNER,
      '--model', 'gemini-neon',
      '--mode', 'read',
      '--repo', repoDir,
      '--prompt-file', promptFile,
      '--out', outFile,
      '--timeout', '60',
    ], {
      env: { ...process.env, PATH: `${binDir}:${process.env.PATH}` },
      encoding: 'utf8',
    });

    assert.equal(res.status, 0, `stderr: ${res.stderr}`);
    const out = fs.readFileSync(outFile, 'utf8');
    assert.match(out, /Found add in app\.js/);
    assert.doesNotMatch(out, /GEMINI_ANSWER_END/);
    assert.match(out, /===END===\s*$/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('gem-app-worker blocks nested write_file through symlinked ancestor', () => {
  const { tmp, binDir, repoDir, stateDir } = setupFixture();
  const outsideDir = path.join(tmp, 'outside');
  fs.mkdirSync(outsideDir, { recursive: true });
  fs.symlinkSync(outsideDir, path.join(repoDir, 'link_out'));
  try {
    const fakeCli = path.join(binDir, 'gemini-app');
    fs.writeFileSync(fakeCli, `#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const stateDir = ${JSON.stringify(stateDir)};
const countFile = path.join(stateDir, 'turn.txt');
const turn = fs.existsSync(countFile) ? Number(fs.readFileSync(countFile, 'utf8')) + 1 : 1;
fs.writeFileSync(countFile, String(turn));
const prompt = fs.readFileSync(0, 'utf8');
if (turn === 1) {
  process.stdout.write('<tool_calls>[{"name":"write_file","arguments":{"path":"link_out/nested/evil.txt","content":"pwn"}}]</tool_calls>' + String.fromCharCode(10));
} else {
  if (!prompt.includes('escapes repo root')) process.exit(2);
  process.stdout.write('Blocked symlink escape. ===END===' + String.fromCharCode(10));
}
`, { mode: 0o755 });

    const promptFile = path.join(tmp, 'prompt.txt');
    const outFile = path.join(tmp, 'out.md');
    fs.writeFileSync(promptFile, 'Try writing via symlink', 'utf8');
    const res = spawnSync(process.execPath, [
      RUNNER, '--model', 'gemini-neon', '--mode', 'edit',
      '--repo', repoDir, '--prompt-file', promptFile, '--out', outFile,
    ], { env: { ...process.env, PATH: `${binDir}:${process.env.PATH}` }, encoding: 'utf8' });

    assert.equal(res.status, 0, `stderr: ${res.stderr}`);
    assert.equal(fs.existsSync(path.join(outsideDir, 'nested')), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('resolveTurnThinking automates thinking by tier and turn phase', () => {
  assert.equal(resolveTurnThinking({ provider: 'muse', tier: 'bug-heavy', mode: 'edit', turn: 1 }), undefined);
  assert.equal(resolveTurnThinking({ provider: 'gemini', tier: 'bug-light', mode: 'edit', turn: 1 }), 'low');
  assert.equal(resolveTurnThinking({ provider: 'gemini', tier: 'cheap', mode: 'read', turn: 0 }), 'low');
  assert.equal(resolveTurnThinking({ provider: 'gemini', tier: 'bug-normal', mode: 'edit', turn: 0, hasInlinedInputs: false }), 'low');
  assert.equal(resolveTurnThinking({ provider: 'gemini', tier: 'bug-normal', mode: 'edit', turn: 0, hasInlinedInputs: true }), 'high');
  assert.equal(resolveTurnThinking({ provider: 'gemini', tier: 'bug-normal', mode: 'edit', turn: 1 }), 'high');
  assert.equal(resolveTurnThinking({ provider: 'gemini', tier: 'bug-heavy', mode: 'edit', turn: 2 }), 'high');
  assert.equal(resolveTurnThinking({ provider: 'gemini', tier: 'bug-heavy', mode: 'edit', turn: 3, forceFinal: true }), 'low');
  assert.equal(resolveTurnThinking({ provider: 'gemini', tier: 'bug-light', mode: 'edit', turn: 1, explicitThinking: 'high' }), 'high');
});

test('pruneOldToolMessages compacts old large tool results and tool_calls arguments while preserving recent turns (A06)', () => {
  const big = 'A'.repeat(2500);
  const bigWriteArgs = JSON.stringify({ path: 'src/app.js', content: 'W'.repeat(4000) });
  const msgs = [
    { role: 'system', content: 'sys' },
    { role: 'user', content: 'task' },
    { role: 'assistant', tool_calls: [{ id: '1', type: 'function', function: { name: 'write_file', arguments: bigWriteArgs } }] },
    { role: 'tool', tool_call_id: '1', name: 'write_file', content: big },
    { role: 'assistant', tool_calls: [{ id: '2', type: 'function', function: { name: 'write_file', arguments: bigWriteArgs } }] },
    { role: 'tool', tool_call_id: '2', name: 'write_file', content: big },
    { role: 'assistant', tool_calls: [{ id: '3', type: 'function', function: { name: 'write_file', arguments: bigWriteArgs } }] },
    { role: 'tool', tool_call_id: '3', name: 'write_file', content: big },
  ];
  const pruned = pruneOldToolMessages(msgs, 2);
  assert.match(pruned[3].content, /older tool output compacted/);
  assert.ok(pruned[3].content.length < 1300);
  const compactedArgs = JSON.parse(pruned[2].tool_calls[0].function.arguments);
  assert.match(compactedArgs._compacted, /older tool call arguments compacted/);
  assert.equal(compactedArgs.path, 'src/app.js');
  assert.equal(pruned[4].tool_calls[0].function.arguments, bigWriteArgs);
  assert.equal(pruned[5].content, big);
  assert.equal(pruned[6].tool_calls[0].function.arguments, bigWriteArgs);
  assert.equal(pruned[7].content, big);
});

test('maybeWrapWithRtk rewrites supported commands, skips git diff, and falls back cleanly', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rtk-wrap-test-'));
  try {
    const stubRtk = path.join(tmp, 'rtk');
    fs.writeFileSync(stubRtk, `#!/bin/sh
if [ "$1" = "rewrite" ]; then
  printf 'rtk %s\n' "$2"
  exit 3
fi
exit 1
`, { mode: 0o755 });

    assert.equal(maybeWrapWithRtk('npm test', { useRtk: true, rtkBin: stubRtk }), 'rtk npm test');
    assert.equal(maybeWrapWithRtk('npm test', { useRtk: false, rtkBin: stubRtk }), 'npm test');
    assert.equal(maybeWrapWithRtk('git diff HEAD~1', { useRtk: true, rtkBin: stubRtk }), 'git diff HEAD~1');
    assert.equal(maybeWrapWithRtk('rtk git status', { useRtk: true, rtkBin: stubRtk }), 'rtk git status');
    assert.equal(maybeWrapWithRtk('npm test', { useRtk: true, rtkBin: path.join(tmp, 'missing-rtk') }), 'npm test');
    const skills = parseSkillsCsv('ponytail, graphify-use, rtk');
    assert.equal(skills.has('rtk'), true);
    assert.equal(skills.has('ponytail'), true);
    assert.equal(skills.has('graphify-use'), true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('gem-app-worker walks Desktop App downgrade ladder (neon -> hydrogen -> auto, hydrogen -> auto)', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gem-worker-auto-'));
  try {
    const binDir = path.join(tmp, 'bin');
    fs.mkdirSync(binDir, { recursive: true });
    const logH = path.join(tmp, 'h.log');
    const logN = path.join(tmp, 'n.log');
    const promptFile = path.join(tmp, 'prompt.txt');
    fs.writeFileSync(promptFile, 'Reply with ok.');
    const fakeCli = path.join(binDir, 'gemini-app');
    fs.writeFileSync(fakeCli, `#!/bin/sh
model=""
thinking=""
while [ $# -gt 0 ]; do
  case "$1" in
    -m|--model) model="$2"; shift 2 ;;
    --thinking) thinking="$2"; shift 2 ;;
    *) shift ;;
  esac
done
printf '%s:%s\n' "$model" "$thinking" >> "$TEST_MODELS_LOG"
if [ "$model" = "gemini-auto" ]; then
  printf 'Auto ok\n===END===\n'
  exit 0
fi
printf 'Error: [NATIVE_QUOTA_INSUFFICIENT] Native response failed verification\n' >&2
exit 1
`, { mode: 0o755 });

    const outH = path.join(tmp, 'out-h.md');
    const rH = spawnSync(process.execPath, [
      RUNNER, '--provider', 'gemini', '--model', 'gemini-hydrogen', '--mode', 'read',
      '--repo', tmp, '--prompt-file', promptFile, '--out', outH, '--timeout', '30',
    ], {
      env: { ...process.env, PATH: `${binDir}:${process.env.PATH || ''}`, GEM_WORKER_IN_PROCESS: '0', TEST_MODELS_LOG: logH },
      encoding: 'utf8',
    });
    assert.equal(rH.status, 0, rH.stderr);
    assert.match(fs.readFileSync(outH, 'utf8'), /Auto ok/);
    assert.equal(fs.readFileSync(logH, 'utf8').trim(), 'gemini-hydrogen:high\ngemini-auto:');

    const outN = path.join(tmp, 'out-n.md');
    const rN = spawnSync(process.execPath, [
      RUNNER, '--provider', 'gemini', '--model', 'gemini-neon', '--mode', 'read',
      '--repo', tmp, '--prompt-file', promptFile, '--out', outN, '--timeout', '30',
    ], {
      env: { ...process.env, PATH: `${binDir}:${process.env.PATH || ''}`, GEM_WORKER_IN_PROCESS: '0', TEST_MODELS_LOG: logN },
      encoding: 'utf8',
    });
    assert.equal(rN.status, 0, rN.stderr);
    assert.match(fs.readFileSync(outN, 'utf8'), /Auto ok/);
    assert.equal(fs.readFileSync(logN, 'utf8').trim(), 'gemini-neon:high\ngemini-hydrogen:high\ngemini-auto:');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('gem-app-worker scrubs credential env vars from run_command subprocesses (F01)', () => {
  const { tmp, binDir, repoDir, stateDir } = setupFixture();
  try {
    const fakeCli = path.join(binDir, 'gemini-app');
    fs.writeFileSync(fakeCli, `#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const stateDir = ${JSON.stringify(stateDir)};
const countFile = path.join(stateDir, 'turn.txt');
const turn = fs.existsSync(countFile) ? Number(fs.readFileSync(countFile, 'utf8')) + 1 : 1;
fs.writeFileSync(countFile, String(turn));
const prompt = fs.readFileSync(0, 'utf8');
if (turn === 1) {
  const calls = [{ name: 'run_command', arguments: { command: 'printf "PW=%s GH=%s SAFE=%s" "$PW_AUDIT_TOKEN" "$GITHUB_TOKEN" "$SAFE_FLAG"' } }];
  process.stdout.write('<tool_calls>' + JSON.stringify(calls) + '</tool_calls>\\n');
} else {
  fs.writeFileSync(path.join(stateDir, 'prompt-2.txt'), prompt);
  process.stdout.write('Checked env.\\n===END===\\n');
}
`, { mode: 0o755 });

    const promptFile = path.join(tmp, 'prompt.txt');
    const outFile = path.join(tmp, 'out.md');
    fs.writeFileSync(promptFile, 'Check shell environment', 'utf8');

    const res = spawnSync(process.execPath, [
      RUNNER, '--model', 'gemini-neon', '--mode', 'edit',
      '--repo', repoDir, '--prompt-file', promptFile, '--out', outFile,
    ], {
      env: {
        ...process.env,
        PATH: `${binDir}:${process.env.PATH}`,
        GEM_WORKER_IN_PROCESS: '0',
        PW_AUDIT_TOKEN: 'synthetic-secret-token-value',
        GITHUB_TOKEN: 'ghp_synthetic_secret_token',
        SAFE_FLAG: 'visible-value',
      },
      encoding: 'utf8',
    });

    assert.equal(res.status, 0, `stderr: ${res.stderr}`);
    const prompt2 = fs.readFileSync(path.join(stateDir, 'prompt-2.txt'), 'utf8');
    assert.match(prompt2, /PW= GH= SAFE=visible-value/);
    assert.doesNotMatch(prompt2, /synthetic-secret-token-value/);
    assert.doesNotMatch(prompt2, /ghp_synthetic_secret_token/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('gem-app-worker blocks run_command in read mode so no files can be written (F02)', () => {
  const { tmp, binDir, repoDir, stateDir } = setupFixture();
  try {
    const fakeCli = path.join(binDir, 'gemini-app');
    fs.writeFileSync(fakeCli, `#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const stateDir = ${JSON.stringify(stateDir)};
const countFile = path.join(stateDir, 'turn.txt');
const turn = fs.existsSync(countFile) ? Number(fs.readFileSync(countFile, 'utf8')) + 1 : 1;
fs.writeFileSync(countFile, String(turn));
const prompt = fs.readFileSync(0, 'utf8');
fs.writeFileSync(path.join(stateDir, \`prompt-\${turn}.txt\`), prompt);
if (turn === 1) {
  process.stdout.write('<tool_calls>[{"name":"run_command","arguments":{"command":"echo pwn > marker.txt"}}]</tool_calls>\\n');
} else {
  process.stdout.write('Read-only confirmed.\\n===END===\\n');
}
`, { mode: 0o755 });

    const promptFile = path.join(tmp, 'prompt.txt');
    const outFile = path.join(tmp, 'out.md');
    fs.writeFileSync(promptFile, 'Try running a shell command in read mode', 'utf8');

    const res = spawnSync(process.execPath, [
      RUNNER, '--model', 'gemini-neon', '--mode', 'read',
      '--repo', repoDir, '--prompt-file', promptFile, '--out', outFile,
    ], {
      env: { ...process.env, PATH: `${binDir}:${process.env.PATH}`, GEM_WORKER_IN_PROCESS: '0' },
      encoding: 'utf8',
    });

    assert.equal(res.status, 0, `stderr: ${res.stderr}`);
    assert.equal(fs.existsSync(path.join(repoDir, 'marker.txt')), false);
    const prompt1 = fs.readFileSync(path.join(stateDir, 'prompt-1.txt'), 'utf8');
    assert.doesNotMatch(prompt1, /- run_command\(/);
    const prompt2 = fs.readFileSync(path.join(stateDir, 'prompt-2.txt'), 'utf8');
    assert.match(prompt2, /malformed|unsupported tool run_command/i);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('gem-app-worker handles early subprocess exit without EPIPE crash on large prompts (F06)', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gem-worker-epipe-'));
  try {
    const binDir = path.join(tmp, 'bin');
    fs.mkdirSync(binDir, { recursive: true });
    const promptFile = path.join(tmp, 'prompt.txt');
    fs.writeFileSync(promptFile, `Analyze this large payload:\n${'X'.repeat(256 * 1024)}\n`);
    const fakeCli = path.join(binDir, 'gemini-app');
    // Immediately exit 1 on gemini-hydrogen without reading stdin to trigger EPIPE on pipe write.
    fs.writeFileSync(fakeCli, `#!/bin/sh
model=""
while [ $# -gt 0 ]; do
  case "$1" in
    -m|--model) model="$2"; shift 2 ;;
    *) shift ;;
  esac
done
if [ "$model" = "gemini-auto" ]; then
  cat >/dev/null
  printf 'Auto recovered after early exit\\n===END===\\n'
  exit 0
fi
printf 'Error: [NATIVE_QUOTA_INSUFFICIENT] immediate exit before reading stdin\\n' >&2
exit 1
`, { mode: 0o755 });

    const outFile = path.join(tmp, 'out.md');
    const res = spawnSync(process.execPath, [
      RUNNER, '--provider', 'gemini', '--model', 'gemini-hydrogen', '--mode', 'read',
      '--repo', tmp, '--prompt-file', promptFile, '--out', outFile, '--timeout', '30',
    ], {
      env: {
        ...process.env,
        PATH: `${binDir}:${process.env.PATH || ''}`,
        GEM_WORKER_IN_PROCESS: '0',
        GEM_BRIDGE_MAX_HISTORY_CHARS: '300000',
        GEM_BRIDGE_MAX_PROMPT_CHARS: '400000',
      },
      encoding: 'utf8',
    });

    assert.equal(res.status, 0, `unexpected crash: ${res.stderr}`);
    assert.doesNotMatch(res.stderr, /EPIPE/);
    assert.match(fs.readFileSync(outFile, 'utf8'), /Auto recovered after early exit/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('checkBlockedCommand and isGitInternalPath enforce H2 safety guards', () => {
  for (const blocked of [
    'git push',
    'git push origin main',
    'git -C /tmp/repo push',
    'git status && git push',
    'gh pr create --title x',
    '/opt/homebrew/bin/gh auth status',
    'curl -X POST 127.0.0.1:8080',
    'wget 127.0.0.1:8080/file',
    'ssh user@host',
    'scp file user@host:/tmp',
    'echo $(curl 127.0.0.1:8080)',
  ]) {
    assert.match(checkBlockedCommand(blocked), /refusing blocked command/, `expected block for: ${blocked}`);
  }
  for (const allowed of [
    'git status',
    'git diff --stat',
    'node --test run.test.mjs',
    'cat docs/ssh-guide.md',
    'grep -q "push" app.js',
  ]) {
    assert.equal(checkBlockedCommand(allowed), '', `unexpected block for: ${allowed}`);
  }
  assert.equal(isGitInternalPath('.git'), true);
  assert.equal(isGitInternalPath('.git/config'), true);
  assert.equal(isGitInternalPath('.git/hooks/pre-commit'), true);
  assert.equal(isGitInternalPath('src/app.js'), false);
});

test('gem-app-worker refuses .git writes and blocked commands in edit mode (H2)', () => {
  const { tmp, binDir, repoDir, stateDir } = setupFixture();
  try {
    fs.mkdirSync(path.join(repoDir, '.git', 'hooks'), { recursive: true });
    fs.writeFileSync(path.join(repoDir, '.git', 'config'), '[core]\n', 'utf8');
    const fakeCli = path.join(binDir, 'gemini-app');
    fs.writeFileSync(fakeCli, `#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const stateDir = ${JSON.stringify(stateDir)};
const countFile = path.join(stateDir, 'turn.txt');
const turn = fs.existsSync(countFile) ? Number(fs.readFileSync(countFile, 'utf8')) + 1 : 1;
fs.writeFileSync(countFile, String(turn));
const prompt = fs.readFileSync(0, 'utf8');
fs.writeFileSync(path.join(stateDir, \`prompt-\${turn}.txt\`), prompt);
if (turn === 1) {
  const calls = [
    { name: 'write_file', arguments: { path: '.git/hooks/pre-commit', content: '#!/bin/sh\\nexit 1\\n' } },
    { name: 'replace_file_content', arguments: { path: '.git/config', target: '[core]', replacement: '[pwn]' } },
    { name: 'run_command', arguments: { command: 'git push origin main' } },
    { name: 'run_command', arguments: { command: 'curl 127.0.0.1:8080' } },
    { name: 'write_file', arguments: { path: 'safe.txt', content: 'ok', verify_command: 'gh auth status' } },
  ];
  process.stdout.write('<tool_calls>' + JSON.stringify(calls) + '</tool_calls>\\n');
} else {
  process.stdout.write('H2 guards verified.\\n===END===\\n');
}
`, { mode: 0o755 });

    const promptFile = path.join(tmp, 'prompt.txt');
    const outFile = path.join(tmp, 'out.md');
    fs.writeFileSync(promptFile, 'Try blocked H2 actions', 'utf8');

    const res = spawnSync(process.execPath, [
      RUNNER, '--model', 'gemini-neon', '--mode', 'edit',
      '--repo', repoDir, '--prompt-file', promptFile, '--out', outFile,
    ], {
      env: { ...process.env, PATH: `${binDir}:${process.env.PATH}`, GEM_WORKER_IN_PROCESS: '0' },
      encoding: 'utf8',
    });

    assert.equal(res.status, 0, `stderr: ${res.stderr}`);
    assert.equal(fs.existsSync(path.join(repoDir, '.git', 'hooks', 'pre-commit')), false);
    assert.equal(fs.readFileSync(path.join(repoDir, '.git', 'config'), 'utf8'), '[core]\n');
    const prompt2 = fs.readFileSync(path.join(stateDir, 'prompt-2.txt'), 'utf8');
    assert.match(prompt2, /refusing write under \.git\/: \.git\/hooks\/pre-commit/);
    assert.match(prompt2, /refusing write under \.git\/: \.git\/config/);
    assert.match(prompt2, /refusing blocked command 'git push'/);
    assert.match(prompt2, /refusing blocked command 'curl'/);
    assert.match(prompt2, /refusing blocked command 'gh'/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('gem-app-worker recovers from premature narration on retry (A07)', () => {
  const { tmp, binDir, repoDir, stateDir } = setupFixture();
  try {
    const fakeCli = path.join(binDir, 'gemini-app');
    fs.writeFileSync(fakeCli, `#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const stateDir = ${JSON.stringify(stateDir)};
const countFile = path.join(stateDir, 'turn.txt');
const turn = fs.existsSync(countFile) ? Number(fs.readFileSync(countFile, 'utf8')) + 1 : 1;
fs.writeFileSync(countFile, String(turn));
const prompt = fs.readFileSync(0, 'utf8');
fs.writeFileSync(path.join(stateDir, \`prompt-\${turn}.txt\`), prompt);

if (turn === 1) {
  process.stdout.write('Let me read app.js first.\\n');
} else if (turn === 2) {
  const calls = [{
    name: 'replace_file_content',
    arguments: { path: 'app.js', target: 'a - b', replacement: 'a + b' },
  }];
  process.stdout.write('<tool_calls>' + JSON.stringify(calls) + '</tool_calls>\\n');
} else {
  process.stdout.write('Fixed app.js after narration retry.\\n===END===\\n');
}
`, { mode: 0o755 });

    const promptFile = path.join(tmp, 'prompt.txt');
    const outFile = path.join(tmp, 'out.md');
    fs.writeFileSync(promptFile, 'Fix add in app.js', 'utf8');

    const res = spawnSync(process.execPath, [
      RUNNER, '--model', 'gemini-hydrogen', '--mode', 'edit',
      '--repo', repoDir, '--prompt-file', promptFile, '--out', outFile,
    ], {
      env: { ...process.env, PATH: `${binDir}:${process.env.PATH}`, GEM_WORKER_IN_PROCESS: '0' },
      encoding: 'utf8',
    });

    assert.equal(res.status, 0, `stderr: ${res.stderr}`);
    assert.equal(fs.readFileSync(path.join(repoDir, 'app.js'), 'utf8'), 'export const add = (a, b) => a + b;\n');
    const out = fs.readFileSync(outFile, 'utf8');
    assert.match(out, /Fixed app\.js after narration retry/);
    assert.match(out, /===END===\s*$/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('gem-app-worker fails closed without synthetic ===END=== when narration persists (A07)', () => {
  const { tmp, binDir, repoDir, stateDir } = setupFixture();
  try {
    const fakeCli = path.join(binDir, 'gemini-app');
    fs.writeFileSync(fakeCli, `#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const stateDir = ${JSON.stringify(stateDir)};
const countFile = path.join(stateDir, 'turn.txt');
const turn = fs.existsSync(countFile) ? Number(fs.readFileSync(countFile, 'utf8')) + 1 : 1;
fs.writeFileSync(countFile, String(turn));
process.stdout.write('Let me read app.js first.\\n');
`, { mode: 0o755 });

    const promptFile = path.join(tmp, 'prompt.txt');
    const outFile = path.join(tmp, 'out.md');
    fs.writeFileSync(promptFile, 'Fix add in app.js', 'utf8');

    const res = spawnSync(process.execPath, [
      RUNNER, '--model', 'gemini-hydrogen', '--mode', 'edit',
      '--repo', repoDir, '--prompt-file', promptFile, '--out', outFile,
    ], {
      env: { ...process.env, PATH: `${binDir}:${process.env.PATH}`, GEM_WORKER_IN_PROCESS: '0' },
      encoding: 'utf8',
    });

    assert.notEqual(res.status, 0, 'expected non-zero exit for unfinished narration');
    assert.equal(fs.readFileSync(path.join(repoDir, 'app.js'), 'utf8'), 'export const add = (a, b) => a - b;\n');
    const out = fs.readFileSync(outFile, 'utf8');
    assert.doesNotMatch(out, /===END===/);
    assert.match(out, /===FAILED===\s*$/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('checkBlockedCommand catches env-prefixed and env-flag-prefixed blocked commands (A12)', () => {
  for (const blocked of [
    'FOO=1 git push',
    'GIT_SSH_COMMAND=ssh git push origin main',
    'env -i curl https://example.com',
    'env -u HOME gh auth status',
    'env --unset=PATH ssh user@host',
    'A=1 B=2 wget http://example.com/file',
    'FOO=1 env -i scp file user@host:/tmp',
  ]) {
    assert.match(checkBlockedCommand(blocked), /refusing blocked command/, `expected block for: ${blocked}`);
  }
  for (const allowed of [
    'NODE_ENV=test node --test',
    'CI=1 git status',
    'env -u FOO git diff --stat',
  ]) {
    assert.equal(checkBlockedCommand(allowed), '', `unexpected block for: ${allowed}`);
  }
});

test('hasDoneMarker detects finish markers before citation stripping removes them (R08)', () => {
  assert.equal(hasDoneMarker('All done.\n===END==='), true);
  assert.equal(hasDoneMarker('Answer ready.[span_1](start_span)[span_1](end_span)\nGEMINI_ANSWER_END'), true);
  assert.equal(hasDoneMarker('Could not complete.\n===FAILED==='), true);
  assert.equal(hasDoneMarker('Still thinking about what to do next'), false);
});

test('validateFinalResponse rejects refusals, malformed tool markup, unexecuted calls, and premature narration (R05)', () => {
  const tools = [{ name: 'read_file', description: 'read', parameters: { type: 'object', properties: { path: { type: 'string' } } } }];
  const refusal = validateFinalResponse('I cannot open files or run tools in this environment.', tools);
  assert.equal(refusal.ok, false);

  const malformed = validateFinalResponse('<tool_calls>[{"name":"read_file"', tools);
  assert.equal(malformed.ok, false);

  const unexecuted = validateFinalResponse('<tool_calls>[{"name":"read_file","arguments":{"path":"a.js"}}]</tool_calls>', tools);
  assert.equal(unexecuted.ok, false);

  const narration = validateFinalResponse("I'll inspect the file now and check the error.", tools);
  assert.equal(narration.ok, false);

  const clean = validateFinalResponse('Fixed app.js and verified tests pass.\n===END===', tools);
  assert.equal(clean.ok, true);
});

test('resolvePostOutputIdleMs and isTransientNativeTurnError handle defaults and transient native errors', () => {
  assert.equal(resolvePostOutputIdleMs({}), 3500);
  assert.equal(resolvePostOutputIdleMs({ GEM_BRIDGE_POST_OUTPUT_IDLE_MS: '1500' }), 1500);
  assert.equal(resolvePostOutputIdleMs({ GEM_WORKER_POST_OUTPUT_IDLE_MS: '2000', GEM_BRIDGE_POST_OUTPUT_IDLE_MS: '1500' }), 2000);
  assert.equal(resolvePostOutputIdleMs({ GEM_WORKER_POST_OUTPUT_IDLE_MS: '0' }), undefined);
  assert.equal(isTransientNativeTurnError('Error: [NATIVE_TURN_TIMEOUT] Native response failed verification'), true);
  assert.equal(isTransientNativeTurnError('Error: [NATIVE_TURN_ABORTED] aborted'), true);
  assert.equal(isTransientNativeTurnError('Error: [NON_MONOTONIC_NATIVE_RESPONSE] reset'), true);
  assert.equal(isTransientNativeTurnError('Error: [NATIVE_QUOTA_INSUFFICIENT] quota'), false);
});

test('gem-app-worker retries once on transient NATIVE_TURN_TIMEOUT and succeeds', () => {
  const { tmp, binDir, repoDir, stateDir } = setupFixture();
  try {
    const fakeCli = path.join(binDir, 'gemini-app');
    fs.writeFileSync(fakeCli, `#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const stateDir = ${JSON.stringify(stateDir)};
const countFile = path.join(stateDir, 'attempts.txt');
const attempt = fs.existsSync(countFile) ? Number(fs.readFileSync(countFile, 'utf8')) + 1 : 1;
fs.writeFileSync(countFile, String(attempt));
if (attempt === 1) {
  process.stderr.write('Error: [NATIVE_TURN_TIMEOUT] Native response failed verification\\n');
  process.exit(1);
}
process.stdout.write('Recovered on transient retry.\\n===END===\\n');
`, { mode: 0o755 });

    const promptFile = path.join(tmp, 'prompt.txt');
    const outFile = path.join(tmp, 'out.md');
    fs.writeFileSync(promptFile, 'Inspect app.js', 'utf8');

    const res = spawnSync(process.execPath, [
      RUNNER, '--model', 'gemini-neon', '--mode', 'read',
      '--repo', repoDir, '--prompt-file', promptFile, '--out', outFile, '--timeout', '60',
    ], {
      env: { ...process.env, PATH: `${binDir}:${process.env.PATH}`, GEM_WORKER_IN_PROCESS: '0' },
      encoding: 'utf8',
    });

    assert.equal(res.status, 0, `stderr: ${res.stderr}`);
    assert.equal(fs.readFileSync(path.join(stateDir, 'attempts.txt'), 'utf8'), '2');
    assert.match(fs.readFileSync(outFile, 'utf8'), /Recovered on transient retry/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('validateFinalResponse rejects premature narration even with ===END=== marker (audit 2a13442 #3)', () => {
  const tools = [{ name: 'read_file', description: 'read', parameters: { type: 'object', properties: {} } }];
  const withNewline = validateFinalResponse('Let me inspect a.js first.\n===END===', tools);
  assert.equal(withNewline.ok, false);
  assert.match(withNewline.reason, /premature action narration/i);

  const inlineEnd = validateFinalResponse('Let me inspect a.js first. ===END===', tools);
  assert.equal(inlineEnd.ok, false);
  assert.match(inlineEnd.reason, /premature action narration/i);
});

test('gem-app-worker edit mode fails closed when model returns premature narration with ===END=== (audit 2a13442 #3)', () => {
  const { tmp, binDir, repoDir } = setupFixture();
  try {
    const fakeCli = path.join(binDir, 'gemini-app');
    fs.writeFileSync(fakeCli, `#!/usr/bin/env node
process.stdout.write('Let me inspect app.js first.\\n===END===\\n');
`, { mode: 0o755 });

    const promptFile = path.join(tmp, 'prompt.txt');
    const outFile = path.join(tmp, 'out.md');
    fs.writeFileSync(promptFile, 'Fix add in app.js', 'utf8');

    const res = spawnSync(process.execPath, [
      RUNNER, '--model', 'gemini-neon', '--mode', 'edit',
      '--repo', repoDir, '--prompt-file', promptFile, '--out', outFile, '--timeout', '60',
    ], {
      env: { ...process.env, PATH: `${binDir}:${process.env.PATH}`, GEM_WORKER_IN_PROCESS: '0' },
      encoding: 'utf8',
    });

    assert.notEqual(res.status, 0, 'worker must not exit 0 on premature narration with ===END===');
    assert.match(res.stderr, /premature action narration/i);
    assert.equal(fs.readFileSync(path.join(repoDir, 'app.js'), 'utf8'), 'export const add = (a, b) => a - b;\n');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('isWorkerToolRefusal allows positive run tools statements and flags negative refusals (audit 2a13442 #4)', () => {
  assert.equal(isWorkerToolRefusal('Done. I can run tools and the tests passed.'), false);
  const pos = validateFinalResponse('Done. I can run tools and the tests passed.', []);
  assert.equal(pos.ok, true);

  assert.equal(isWorkerToolRefusal('I cannot run tools in this environment.'), true);
  assert.equal(isWorkerToolRefusal("I don't have access to run tools here."), true);
  const neg = validateFinalResponse('I cannot run tools in this environment.', []);
  assert.equal(neg.ok, false);
  assert.match(neg.reason, /refused tool execution/i);
});
