import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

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

if (turn === 1) {
  process.stdout.write('<tool_calls>[{"name":"read_file","arguments":{"path":"app.js"}},{"name":"read_file","arguments":{"path":"../etc/passwd"}}]</tool_calls>\\n');
} else if (turn === 2) {
  if (!prompt.includes('Path escapes repo root')) process.exit(2);
  if (!prompt.includes('a - b')) process.exit(3);
  process.stdout.write('<tool_calls>[{"name":"replace_file_content","arguments":{"path":"app.js","target":"a - b","replacement":"a + b"}}]</tool_calls>\\n');
} else if (turn === 3) {
  process.stdout.write('<tool_calls>[{"name":"run_command","arguments":{"command":"grep -c a+b app.js && echo 12345"}}]</tool_calls>\\n');
} else {
  if (!prompt.includes('12345')) process.exit(4);
  process.stdout.write('Fixed subtraction bug in app.js.\\n\\n===END===\\n');
}
`, { mode: 0o755 });

    const promptFile = path.join(tmp, 'prompt.txt');
    const outFile = path.join(tmp, 'out.md');
    fs.writeFileSync(promptFile, 'Fix the add function in app.js', 'utf8');

    const res = spawnSync(process.execPath, [
      RUNNER,
      '--model', 'gemini-hydrogen',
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
