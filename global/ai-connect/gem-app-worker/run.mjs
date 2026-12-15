#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildChatPrompt,
  clearCredentialEnvironment,
  isToolExecutionRefusal,
  parseToolCallsOutput,
  stripGeminiCitations,
} from '../gem-app-bridge/server.mjs';

const MAX_READ_LINES = 400;
const MAX_READ_BYTES = 24000;
const MAX_CMD_BYTES = 16000;
const MAX_GREP_MATCHES = 50;
const MAX_FIND_MATCHES = 80;
const CMD_TIMEOUT_MS = 60000;
const MAX_STDIO_BYTES = 2 * 1024 * 1024;
const IGNORED_DIRS = new Set(['.git', 'node_modules', '.next', 'dist', 'build', '.turbo', '.cache']);

function parseArgs(argv) {
  const opts = {
    model: 'gemini-neon',
    mode: 'read',
    repo: process.cwd(),
    promptFile: '',
    out: '',
    timeout: 600,
    maxTurns: Number(process.env.GEM_WORKER_MAX_TURNS || 12) || 12,
    inputs: [],
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--model') opts.model = argv[++i] || opts.model;
    else if (a === '--mode') opts.mode = argv[++i] || opts.mode;
    else if (a === '--repo') opts.repo = argv[++i] || opts.repo;
    else if (a === '--prompt-file') opts.promptFile = argv[++i] || '';
    else if (a === '--out') opts.out = argv[++i] || '';
    else if (a === '--timeout') opts.timeout = Number(argv[++i]) || opts.timeout;
    else if (a === '--max-turns') opts.maxTurns = Number(argv[++i]) || opts.maxTurns;
    else if (a === '--in') opts.inputs.push(argv[++i] || '');
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (!opts.promptFile) throw new Error('--prompt-file is required');
  if (!opts.out) throw new Error('--out is required');
  if (opts.mode !== 'read' && opts.mode !== 'edit') throw new Error(`Invalid --mode: ${opts.mode}`);
  opts.repo = fs.realpathSync(path.resolve(opts.repo));
  return opts;
}

function resolveRepoPath(repoRoot, rawPath = '.') {
  const target = String(rawPath || '.').trim() || '.';
  const candidate = path.isAbsolute(target) ? path.resolve(target) : path.resolve(repoRoot, target);
  const rel = path.relative(repoRoot, candidate);
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
    throw new Error(`Path escapes repo root: ${rawPath}`);
  }
  if (fs.existsSync(candidate)) {
    const real = fs.realpathSync(candidate);
    const realRel = path.relative(repoRoot, real);
    if (realRel === '..' || realRel.startsWith(`..${path.sep}`) || path.isAbsolute(realRel)) {
      throw new Error(`Symlink escapes repo root: ${rawPath}`);
    }
    return { abs: real, rel: realRel || '.' };
  }
  let ancestor = path.dirname(candidate);
  while (!fs.existsSync(ancestor)) {
    const up = path.dirname(ancestor);
    if (up === ancestor) break;
    ancestor = up;
  }
  if (fs.existsSync(ancestor)) {
    const realAncestor = fs.realpathSync(ancestor);
    const ancRel = path.relative(repoRoot, realAncestor);
    if (ancRel === '..' || ancRel.startsWith(`..${path.sep}`) || path.isAbsolute(ancRel)) {
      throw new Error(`Ancestor symlink escapes repo root: ${rawPath}`);
    }
  }
  return { abs: candidate, rel: rel || '.' };
}

function buildToolSchemas(mode) {
  const tools = [
    {
      type: 'function',
      function: {
        name: 'read_file',
        description: 'Read a text file in the repo with 1-indexed line numbers (max 400 lines per call).',
        parameters: {
          type: 'object',
          properties: {
            path: { type: 'string', description: 'Relative path from repo root' },
            start_line: { type: 'integer', description: '1-indexed start line (default 1)' },
            end_line: { type: 'integer', description: '1-indexed end line (default start_line + 399)' },
          },
          required: ['path'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'list_dir',
        description: 'List files and subdirectories in a repo directory.',
        parameters: {
          type: 'object',
          properties: {
            path: { type: 'string', description: 'Relative directory path (default ".")' },
          },
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'find_files',
        description: 'Find file paths in the repo matching a substring or * glob pattern.',
        parameters: {
          type: 'object',
          properties: {
            pattern: { type: 'string', description: 'Filename or glob pattern (e.g. "*.ts" or "auth")' },
            path: { type: 'string', description: 'Optional subdirectory to search (default ".")' },
          },
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'grep_search',
        description: 'Search text or regex inside repo files, returning file:line:content matches (max 50).',
        parameters: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search string or regex pattern' },
            path: { type: 'string', description: 'Optional relative file or directory (default ".")' },
            is_regex: { type: 'boolean', description: 'Treat query as regex (default false)' },
          },
          required: ['query'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'run_command',
        description: 'Run a shell command in the repo (e.g., tests, git diff, typecheck). Timeout 60s.',
        parameters: {
          type: 'object',
          properties: {
            command: { type: 'string', description: 'Shell command to execute' },
            cwd: { type: 'string', description: 'Optional relative working directory (default ".")' },
          },
          required: ['command'],
        },
      },
    },
  ];
  if (mode === 'edit') {
    tools.push(
      {
        type: 'function',
        function: {
          name: 'write_file',
          description: 'Create or overwrite a file in the repo with exact content.',
          parameters: {
            type: 'object',
            properties: {
              path: { type: 'string', description: 'Relative file path' },
              content: { type: 'string', description: 'Full file content' },
            },
            required: ['path', 'content'],
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'replace_file_content',
          description: 'Replace an exact target text block inside an existing repo file.',
          parameters: {
            type: 'object',
            properties: {
              path: { type: 'string', description: 'Relative file path' },
              target: { type: 'string', description: 'Exact text to replace (must match uniquely unless allow_multiple=true)' },
              replacement: { type: 'string', description: 'Replacement text' },
              allow_multiple: { type: 'boolean', description: 'Replace all occurrences (default false)' },
            },
            required: ['path', 'target', 'replacement'],
          },
        },
      },
    );
  }
  return tools;
}

function globToRegex(pattern) {
  const esc = String(pattern || '*').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
  return new RegExp(esc, 'i');
}

function walkFiles(dirAbs, repoRoot, out = []) {
  if (out.length >= 2000) return out;
  let entries;
  try {
    entries = fs.readdirSync(dirAbs, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const ent of entries) {
    if (IGNORED_DIRS.has(ent.name)) continue;
    const full = path.join(dirAbs, ent.name);
    if (ent.isDirectory()) walkFiles(full, repoRoot, out);
    else if (ent.isFile()) out.push(path.relative(repoRoot, full));
    if (out.length >= 2000) break;
  }
  return out;
}

function truncateText(text, maxBytes) {
  const str = String(text ?? '');
  if (Buffer.byteLength(str, 'utf8') <= maxBytes) return str;
  return `${str.slice(0, maxBytes)}\n...[truncated]`;
}

function runShellCommand(command, cwdAbs, timeoutMs) {
  return new Promise((resolve) => {
    const env = clearCredentialEnvironment({ ...process.env });
    const child = spawn('/bin/sh', ['-c', command], {
      cwd: cwdAbs,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);
    child.stdout.on('data', (d) => { if (out.length < MAX_CMD_BYTES * 2) out += d.toString('utf8'); });
    child.stderr.on('data', (d) => { if (err.length < MAX_CMD_BYTES * 2) err += d.toString('utf8'); });
    child.on('close', (code) => {
      clearTimeout(timer);
      const combined = [
        `exit_code: ${timedOut ? 124 : (code ?? 1)}`,
        timedOut ? '(command timed out after 60s)' : '',
        out ? `stdout:\n${truncateText(out.trimEnd(), MAX_CMD_BYTES)}` : '',
        err ? `stderr:\n${truncateText(err.trimEnd(), MAX_CMD_BYTES)}` : '',
      ].filter(Boolean).join('\n');
      resolve(combined);
    });
    child.on('error', (e) => {
      clearTimeout(timer);
      resolve(`error: ${e.message}`);
    });
  });
}

async function executeTool(repoRoot, mode, name, args) {
  try {
    if (name === 'read_file') {
      const { abs, rel } = resolveRepoPath(repoRoot, args.path);
      const stat = fs.statSync(abs);
      if (!stat.isFile()) return `error: not a file: ${rel}`;
      const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
      const start = Math.max(1, Number(args.start_line) || 1);
      const end = Math.min(lines.length, Number(args.end_line) || (start + MAX_READ_LINES - 1));
      const slice = lines.slice(start - 1, Math.min(end, start + MAX_READ_LINES - 1));
      const formatted = slice.map((line, idx) => `${start + idx}: ${line}`).join('\n');
      return truncateText(`file: ${rel} (lines ${start}-${start + slice.length - 1} of ${lines.length})\n${formatted}`, MAX_READ_BYTES);
    }
    if (name === 'list_dir') {
      const { abs, rel } = resolveRepoPath(repoRoot, args.path || '.');
      const entries = fs.readdirSync(abs, { withFileTypes: true })
        .filter((e) => e.name !== '.git')
        .slice(0, 200)
        .map((e) => (e.isDirectory() ? `[dir] ${e.name}/` : `[file] ${e.name}`));
      return `dir: ${rel}\n${entries.join('\n') || '(empty)'}`;
    }
    if (name === 'find_files') {
      const { abs } = resolveRepoPath(repoRoot, args.path || '.');
      const files = walkFiles(abs, repoRoot);
      const pat = args.pattern ? String(args.pattern) : '';
      const re = pat ? globToRegex(pat.includes('*') || pat.includes('?') ? pat : `*${pat}*`) : null;
      const matched = (re ? files.filter((f) => re.test(f)) : files).slice(0, MAX_FIND_MATCHES);
      return matched.join('\n') || '(no matching files)';
    }
    if (name === 'grep_search') {
      const query = String(args.query || '');
      if (!query) return 'error: query is required';
      const { abs } = resolveRepoPath(repoRoot, args.path || '.');
      const stat = fs.statSync(abs);
      const files = stat.isFile() ? [path.relative(repoRoot, abs)] : walkFiles(abs, repoRoot);
      const re = args.is_regex ? new RegExp(query, 'i') : null;
      const needle = query.toLowerCase();
      const hits = [];
      for (const rel of files) {
        const full = path.join(repoRoot, rel);
        let text;
        try {
          if (fs.statSync(full).size > 512 * 1024) continue;
          text = fs.readFileSync(full, 'utf8');
        } catch { continue; }
        if (text.includes('\0')) continue;
        const lines = text.split(/\r?\n/);
        for (let i = 0; i < lines.length; i += 1) {
          const line = lines[i];
          const ok = re ? re.test(line) : line.toLowerCase().includes(needle);
          if (ok) {
            hits.push(`${rel}:${i + 1}:${line.slice(0, 240)}`);
            if (hits.length >= MAX_GREP_MATCHES) break;
          }
        }
        if (hits.length >= MAX_GREP_MATCHES) break;
      }
      return hits.join('\n') || '(no matches)';
    }
    if (name === 'run_command') {
      const cmd = String(args.command || '').trim();
      if (!cmd) return 'error: command is required';
      const { abs } = resolveRepoPath(repoRoot, args.cwd || '.');
      return await runShellCommand(cmd, abs, CMD_TIMEOUT_MS);
    }
    if (mode === 'edit' && name === 'write_file') {
      const { abs, rel } = resolveRepoPath(repoRoot, args.path);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, String(args.content ?? ''), 'utf8');
      return `wrote ${rel} (${Buffer.byteLength(String(args.content ?? ''), 'utf8')} bytes)`;
    }
    if (mode === 'edit' && name === 'replace_file_content') {
      const { abs, rel } = resolveRepoPath(repoRoot, args.path);
      const orig = fs.readFileSync(abs, 'utf8');
      const target = String(args.target ?? '');
      const replacement = String(args.replacement ?? '');
      if (!target) return 'error: target must be non-empty';
      const parts = orig.split(target);
      const count = parts.length - 1;
      if (count === 0) return `error: target not found in ${rel}`;
      if (count > 1 && !args.allow_multiple) {
        return `error: target matched ${count} times in ${rel}; provide more context or set allow_multiple=true`;
      }
      const next = args.allow_multiple ? parts.join(replacement) : orig.replace(target, () => replacement);
      fs.writeFileSync(abs, next, 'utf8');
      return `updated ${rel} (${args.allow_multiple ? count : 1} replacement${count > 1 && args.allow_multiple ? 's' : ''})`;
    }
    return `error: unsupported tool ${name}`;
  } catch (err) {
    return `error: ${err?.message || String(err)}`;
  }
}

function hasDoneMarker(text) {
  return /(?:^|\s)[`*_]*(?:GEMINI_ANSWER_END|===END===|===FAILED===)[`*_]*\s*$/m.test(stripGeminiCitations(text));
}

function invokeGeminiAsk({ model, prompt, timeoutSecs, stream = false, attachments = [] }) {
  return new Promise((resolve) => {
    const args = ['ask', '-m', model, stream ? '--stream' : '--no-stream', '--timeout', String(Math.min(600, Math.max(10, timeoutSecs)))];
    for (const att of attachments) {
      if (!att || !fs.existsSync(att)) continue;
      const lower = att.toLowerCase();
      if (/\.(png|jpe?g|webp|gif)$/.test(lower)) args.push('-i', att);
      else args.push('-f', att);
    }
    const child = spawn('gemini-app', args, {
      env: process.env,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { if (stdout.length < MAX_STDIO_BYTES) stdout += d.toString('utf8').slice(0, MAX_STDIO_BYTES - stdout.length); });
    child.stderr.on('data', (d) => { if (stderr.length < MAX_STDIO_BYTES) stderr += d.toString('utf8').slice(0, MAX_STDIO_BYTES - stderr.length); });
    child.on('close', (code) => resolve({ code: code ?? 1, stdout, stderr }));
    child.on('error', (err) => resolve({ code: 1, stdout, stderr: err.message }));
    child.stdin.end(prompt);
  });
}

async function askWithStreamFallback({ model, prompt, timeoutSecs, attachments }) {
  let res = await invokeGeminiAsk({ model, prompt, timeoutSecs, stream: false, attachments });
  if (res.code !== 0 && !hasDoneMarker(res.stdout) && /NATIVE_TURN_TIMEOUT/i.test(res.stderr)) {
    res = await invokeGeminiAsk({ model, prompt, timeoutSecs, stream: true, attachments });
  }
  if (res.code !== 0 && hasDoneMarker(res.stdout)) {
    res.code = 0;
  }
  return res;
}

function normalizeFinalOutput(text) {
  let cleaned = stripGeminiCitations(String(text || '')).trim();
  cleaned = cleaned.replace(/^\s*[`*_]*GEMINI_ANSWER_END[`*_]*\s*$/gm, '').trim();
  if (!/(?:^|\n)\s*[`*_]*===(?:END|FAILED)===[`*_]*\s*$/.test(cleaned)) {
    cleaned = `${cleaned}\n\n===END===`;
  }
  return `${cleaned}\n`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const userPrompt = fs.readFileSync(opts.promptFile, 'utf8');
  const tools = buildToolSchemas(opts.mode);
  const declaredTools = tools.map((t) => t.function);
  const deadline = Date.now() + opts.timeout * 1000;

  const sysMsg = [
    `You are an autonomous ${opts.mode === 'edit' ? 'coding and bug-fixing' : 'codebase research (read-only: do not modify, create, or delete files)'} worker operating inside ${opts.repo}.`,
    'You have real repository tools (read_file, list_dir, find_files, grep_search, run_command' +
      (opts.mode === 'edit' ? ', write_file, replace_file_content' : '') + ').',
    'Use tools to inspect files, search symbols, and run tests before answering. Batch independent reads into one <tool_calls> array.',
    'When your final task is complete, output your final response (and ===END=== or ===FAILED===) with NO <tool_calls>.',
  ].join(' ');

  const messages = [
    { role: 'system', content: sysMsg },
    { role: 'user', content: userPrompt },
  ];

  const attachments = opts.inputs.filter((p) => {
    try { return p && fs.statSync(p).isFile() && !fs.lstatSync(p).isSymbolicLink(); } catch { return false; }
  }).slice(0, 16);

  for (let turn = 0; turn < opts.maxTurns; turn += 1) {
    const remainingSecs = Math.floor((deadline - Date.now()) / 1000);
    if (remainingSecs <= 10) break;

    const forceFinal = turn === opts.maxTurns - 1 || remainingSecs <= 25;
    const { prompt } = buildChatPrompt(messages, forceFinal ? {} : { tools, tool_choice: 'auto' });
    const res = await askWithStreamFallback({
      model: opts.model,
      prompt,
      timeoutSecs: Math.min(600, remainingSecs),
      attachments: turn === 0 ? attachments : [],
    });

    if (res.code !== 0) {
      if (res.stderr) process.stderr.write(res.stderr);
      process.exit(res.code || 1);
    }

    const rawOut = stripGeminiCitations(res.stdout);
    if (forceFinal) {
      fs.writeFileSync(opts.out, normalizeFinalOutput(rawOut), 'utf8');
      return;
    }

    const parsed = parseToolCallsOutput(rawOut, declaredTools, 'auto');
    const isRefusal = isToolExecutionRefusal(rawOut) || /(?:cannot|can't|unable to|don't have)\b.{0,40}\b(?:open|read|edit|modify|access)\s+files|\brun\s+tools\b/i.test(rawOut);
    if (parsed.malformed || (parsed.toolCalls.length === 0 && isRefusal)) {
      messages.push({ role: 'assistant', content: rawOut });
      messages.push({
        role: 'user',
        content: 'Your previous reply was malformed or refused tools. Use declared tools via <tool_calls>[{"name":"...","arguments":{...}}]</tool_calls> or provide the final answer with ===END===.',
      });
      continue;
    }

    if (parsed.toolCalls.length === 0) {
      fs.writeFileSync(opts.out, normalizeFinalOutput(parsed.text || rawOut), 'utf8');
      return;
    }

    messages.push({ role: 'assistant', tool_calls: parsed.toolCalls });
    for (const call of parsed.toolCalls) {
      let args = {};
      try { args = JSON.parse(call.function.arguments || '{}'); } catch { args = {}; }
      const result = await executeTool(opts.repo, opts.mode, call.function.name, args);
      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        name: call.function.name,
        content: result,
      });
    }
  }

  const remainingSecs = Math.max(15, Math.floor((deadline - Date.now()) / 1000));
  messages.push({ role: 'user', content: 'Tool turn limit reached. Provide your final summary now and end with ===END=== (or ===FAILED===).' });
  const { prompt: finalPrompt } = buildChatPrompt(messages, {});
  const finalRes = await askWithStreamFallback({ model: opts.model, prompt: finalPrompt, timeoutSecs: remainingSecs, attachments: [] });
  if (finalRes.code !== 0) {
    if (finalRes.stderr) process.stderr.write(finalRes.stderr);
    process.exit(finalRes.code || 1);
  }
  fs.writeFileSync(opts.out, normalizeFinalOutput(finalRes.stdout), 'utf8');
}

main().catch((err) => {
  process.stderr.write(`gem-app-worker error: ${err?.message || String(err)}\n`);
  process.exit(1);
});
