#!/usr/bin/env node
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildChatPrompt,
  clearCredentialEnvironment,
  formatDeltaPrompt,
  isPrematureActionNarration,
  isToolExecutionRefusal,
  parseToolCallsOutput,
  runGeminiAppAskOptimized,
  stripGeminiCitations,
} from '../gem-app-bridge/server.mjs';
import { runMuseAppAskOptimized } from '../muse/bridge.mjs';

const MAX_READ_LINES = 400;
const MAX_READ_BYTES = 24000;
const MAX_CMD_BYTES = 16000;
const MAX_GREP_MATCHES = 50;
const MAX_FIND_MATCHES = 80;
const CMD_TIMEOUT_MS = 60000;
const MAX_STDIO_BYTES = 2 * 1024 * 1024;
const MAX_GRAPH_REPORT_BYTES = 24000;
const MAX_GIT_STATUS_BYTES = 4000;
const MAX_TREE_ENTRIES = 150;
const MAX_INLINE_BYTES_GEMINI = 90000;
const MAX_INLINE_BYTES_MUSE = 240000;
const PRUNE_TOOL_CHAR_LIMIT = 1200;
const IGNORED_DIRS = new Set(['.git', 'node_modules', '.next', 'dist', 'build', '.turbo', '.cache', 'graphify-out']);
const READ_ONLY_TOOLS = new Set(['read_file', 'list_dir', 'find_files', 'grep_search']);
const VALID_THINKING_LEVELS = new Set(['0', '1', '2', 'off', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh']);

function normalizeThinking(raw) {
  if (raw === undefined || raw === null) return undefined;
  const v = String(raw).trim().toLowerCase();
  return VALID_THINKING_LEVELS.has(v) ? v : undefined;
}

export function resolveTurnThinking({
  provider = 'gemini',
  tier = '',
  mode = 'read',
  turn = 0,
  forceFinal = false,
  hasInlinedInputs = false,
  explicitThinking = '',
} = {}) {
  if (provider !== 'gemini') return undefined;
  const explicit = normalizeThinking(explicitThinking);
  if (explicit) return explicit;
  const normTier = String(tier || '').trim().toLowerCase();
  if (normTier === 'bug-light' || normTier.startsWith('cheap')) return 'low';
  if (forceFinal) return 'low';
  if (turn === 0 && mode === 'edit' && !hasInlinedInputs) return 'low';
  return 'high';
}

export function parseSkillsCsv(raw) {
  return new Set(
    String(raw || '')
      .split(/[\s,]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function maybeWrapWithRtk(command, { useRtk = true, rtkBin = 'rtk' } = {}) {
  const cmd = String(command || '').trim();
  if (!useRtk || !cmd) return cmd;
  if (/^rtk\b/.test(cmd) || /\bgit\s+diff\b/.test(cmd)) return cmd;
  try {
    const rewritten = execFileSync(rtkBin, ['rewrite', cmd], {
      encoding: 'utf8',
      timeout: 1500,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return rewritten || cmd;
  } catch (err) {
    if (err && err.status === 3 && err.stdout) {
      const rewritten = String(err.stdout).trim();
      if (rewritten) return rewritten;
    }
    return cmd;
  }
}

function parseArgs(argv) {
  const opts = {
    provider: 'gemini',
    model: '',
    mode: 'read',
    repo: process.cwd(),
    promptFile: '',
    out: '',
    timeout: 600,
    turnTimeout: Number(process.env.GEM_WORKER_TURN_TIMEOUT || 120) || 120,
    maxTurns: Number(process.env.GEM_WORKER_MAX_TURNS || 12) || 12,
    tier: process.env.DELEGATE_TIER || '',
    thinking: process.env.GEM_WORKER_THINKING || '',
    skillsRaw: process.env.DELEGATE_WORKER_SKILLS || '',
    inputs: [],
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--provider') opts.provider = (argv[++i] || opts.provider).toLowerCase();
    else if (a === '--model') opts.model = argv[++i] || opts.model;
    else if (a === '--mode') opts.mode = argv[++i] || opts.mode;
    else if (a === '--repo') opts.repo = argv[++i] || opts.repo;
    else if (a === '--prompt-file') opts.promptFile = argv[++i] || '';
    else if (a === '--out') opts.out = argv[++i] || '';
    else if (a === '--timeout') opts.timeout = Number(argv[++i]) || opts.timeout;
    else if (a === '--turn-timeout') opts.turnTimeout = Number(argv[++i]) || opts.turnTimeout;
    else if (a === '--max-turns') opts.maxTurns = Number(argv[++i]) || opts.maxTurns;
    else if (a === '--tier') opts.tier = argv[++i] || '';
    else if (a === '--thinking') opts.thinking = argv[++i] || '';
    else if (a === '--skills') opts.skillsRaw = argv[++i] || '';
    else if (a === '--in') opts.inputs.push(argv[++i] || '');
    else throw new Error(`Unknown argument: ${a}`);
  }
  opts.skills = parseSkillsCsv(opts.skillsRaw);
  if (opts.provider !== 'gemini' && opts.provider !== 'muse') {
    throw new Error(`Invalid --provider: ${opts.provider}`);
  }
  if (!opts.model) opts.model = opts.provider === 'muse' ? 'muse-app' : 'gemini-neon';
  if (!opts.promptFile) throw new Error('--prompt-file is required');
  if (!opts.out) throw new Error('--out is required');
  if (opts.mode !== 'read' && opts.mode !== 'edit') throw new Error(`Invalid --mode: ${opts.mode}`);
  opts.turnTimeout = Math.min(600, Math.max(15, opts.turnTimeout));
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
  ];
  if (mode === 'edit') {
    tools.push(
      {
        type: 'function',
        function: {
          name: 'run_command',
          description: 'Run a shell command in the repo (e.g., tests, git diff, typecheck, graphify query). Timeout 60s.',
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
      {
        type: 'function',
        function: {
          name: 'write_file',
          description: 'Create or overwrite a file in the repo with exact content. Optionally run verify_command right after.',
          parameters: {
            type: 'object',
            properties: {
              path: { type: 'string', description: 'Relative file path' },
              content: { type: 'string', description: 'Full file content' },
              verify_command: { type: 'string', description: 'Optional shell command to run right after writing (e.g. test/typecheck)' },
            },
            required: ['path', 'content'],
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'replace_file_content',
          description: 'Replace an exact target text block inside an existing repo file. Optionally run verify_command right after.',
          parameters: {
            type: 'object',
            properties: {
              path: { type: 'string', description: 'Relative file path' },
              target: { type: 'string', description: 'Exact text to replace (must match uniquely unless allow_multiple=true)' },
              replacement: { type: 'string', description: 'Replacement text' },
              allow_multiple: { type: 'boolean', description: 'Replace all occurrences (default false)' },
              verify_command: { type: 'string', description: 'Optional shell command to run right after editing (e.g. test/typecheck)' },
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

function walkFiles(dirAbs, repoRoot, out = [], limit = 2000) {
  if (out.length >= limit) return out;
  let entries;
  try {
    entries = fs.readdirSync(dirAbs, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const ent of entries) {
    if (IGNORED_DIRS.has(ent.name)) continue;
    const full = path.join(dirAbs, ent.name);
    if (ent.isDirectory()) walkFiles(full, repoRoot, out, limit);
    else if (ent.isFile()) out.push(path.relative(repoRoot, full));
    if (out.length >= limit) break;
  }
  return out;
}

function truncateText(text, maxBytes) {
  const str = String(text ?? '');
  if (Buffer.byteLength(str, 'utf8') <= maxBytes) return str;
  return `${str.slice(0, maxBytes)}\n...[truncated]`;
}

function isImagePath(p) {
  return /\.(png|jpe?g|webp|gif)$/i.test(String(p || ''));
}

function buildTurn0ContextPack(repoRoot, inputs, provider, skills = new Set()) {
  const sections = [];
  let hasGraphJson = false;

  const graphReportPath = path.join(repoRoot, 'graphify-out', 'GRAPH_REPORT.md');
  const graphJsonPath = path.join(repoRoot, 'graphify-out', 'graph.json');
  try {
    if (fs.statSync(graphJsonPath).isFile()) hasGraphJson = true;
  } catch {}
  try {
    if (fs.statSync(graphReportPath).isFile() && !fs.lstatSync(graphReportPath).isSymbolicLink()) {
      const report = truncateText(fs.readFileSync(graphReportPath, 'utf8').trim(), MAX_GRAPH_REPORT_BYTES);
      if (report) {
        sections.push(`[GRAPHIFY REPORT: graphify-out/GRAPH_REPORT.md]\n${report}`);
      }
    }
  } catch {}

  try {
    const branch = execFileSync('git', ['-C', repoRoot, 'branch', '--show-current'], { encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const status = execFileSync('git', ['-C', repoRoot, 'status', '--short'], { encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const gitLines = [];
    if (branch) gitLines.push(`branch: ${branch}`);
    gitLines.push(status ? `status:\n${truncateText(status, MAX_GIT_STATUS_BYTES)}` : 'status: (clean)');
    sections.push(`[GIT STATE]\n${gitLines.join('\n')}`);
  } catch {}

  const tree = walkFiles(repoRoot, repoRoot, [], MAX_TREE_ENTRIES + 1);
  if (tree.length > 0) {
    const capped = tree.slice(0, MAX_TREE_ENTRIES);
    const suffix = tree.length > MAX_TREE_ENTRIES ? `\n...(${tree.length - MAX_TREE_ENTRIES}+ more files; use find_files or grep_search)` : '';
    sections.push(`[REPO FILES]\n${capped.join('\n')}${suffix}`);
  }

  const effectiveInputs = [...inputs];
  if (skills.has('ponytail') && process.env.DELEGATE_NO_PONYTAIL !== '1') {
    const alreadyHasPonytail = effectiveInputs.some((p) => /(?:^|[\/])ponytail[\/]SKILL\.md$/i.test(String(p || '')));
    if (!alreadyHasPonytail && process.env.DELEGATE_SKILLS_DIR) {
      const ponyFile = path.join(process.env.DELEGATE_SKILLS_DIR, 'ponytail', 'SKILL.md');
      try {
        if (fs.statSync(ponyFile).isFile()) effectiveInputs.push(ponyFile);
      } catch {}
    }
  }

  const inlineBudget = provider === 'muse' ? MAX_INLINE_BYTES_MUSE : MAX_INLINE_BYTES_GEMINI;
  let inlineUsed = 0;
  let inlinedCount = 0;
  const attachments = [];
  const inlinedBlocks = [];

  for (const rawInput of effectiveInputs.slice(0, 16)) {
    if (!rawInput) continue;
    let stat;
    try {
      const lst = fs.lstatSync(rawInput);
      if (lst.isSymbolicLink()) continue;
      stat = fs.statSync(rawInput);
      if (!stat.isFile()) continue;
    } catch { continue; }

    if (isImagePath(rawInput)) {
      attachments.push(rawInput);
      continue;
    }
    if (stat.size <= inlineBudget - inlineUsed) {
      try {
        const buf = fs.readFileSync(rawInput);
        if (!buf.includes(0)) {
          const text = buf.toString('utf8');
          const label = path.relative(repoRoot, rawInput) || path.basename(rawInput);
          inlinedBlocks.push(`===== INLINED INPUT: ${label} =====\n${text}\n===== END INLINED INPUT: ${label} =====`);
          inlineUsed += buf.byteLength;
          inlinedCount += 1;
          continue;
        }
      } catch {}
    }
    if (provider === 'gemini') attachments.push(rawInput);
  }

  if (inlinedBlocks.length > 0) {
    sections.push(`[PRE-INLINED INPUT FILES — ALREADY READ, DO NOT RE-READ]\n${inlinedBlocks.join('\n\n')}`);
  }

  return {
    contextText: sections.join('\n\n'),
    attachments,
    inlinedCount,
    hasGraphJson,
  };
}

export function pruneOldToolMessages(messages, keepRecentAssistantTurns = 2) {
  const assistantToolIndices = [];
  for (let i = 0; i < messages.length; i += 1) {
    if (messages[i]?.role === 'assistant' && Array.isArray(messages[i]?.tool_calls) && messages[i].tool_calls.length > 0) {
      assistantToolIndices.push(i);
    }
  }
  if (assistantToolIndices.length <= keepRecentAssistantTurns) return messages;
  const cutoff = assistantToolIndices[assistantToolIndices.length - keepRecentAssistantTurns];
  return messages.map((msg, idx) => {
    if (idx >= cutoff) return msg;
    if (msg?.role === 'assistant' && Array.isArray(msg.tool_calls)) {
      let changed = false;
      const compactedCalls = msg.tool_calls.map((call) => {
        const fn = call?.function;
        if (!fn || typeof fn.arguments !== 'string' || fn.arguments.length <= PRUNE_TOOL_CHAR_LIMIT) return call;
        changed = true;
        const summary = {};
        try {
          const parsed = JSON.parse(fn.arguments);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            for (const key of ['path', 'file', 'command', 'query', 'cwd']) {
              if (typeof parsed[key] === 'string') summary[key] = parsed[key].slice(0, 200);
            }
          }
        } catch {}
        summary._compacted = `[older tool call arguments compacted: ${fn.arguments.length} chars]`;
        return { ...call, function: { ...fn, arguments: JSON.stringify(summary) } };
      });
      return changed ? { ...msg, tool_calls: compactedCalls } : msg;
    }
    if (msg?.role !== 'tool') return msg;
    const content = String(msg.content ?? '');
    if (content.length <= PRUNE_TOOL_CHAR_LIMIT) return msg;
    const head = content.slice(0, 800);
    const tail = content.slice(-300);
    return {
      ...msg,
      content: `${head}\n...[older tool output compacted: ${content.length} chars]...\n${tail}`,
    };
  });
}

const ENV_ASSIGN = '(?:[A-Za-z_][A-Za-z0-9_]*=(?:"[^"]*"|\'[^\']*\'|[^\\s;&|()]*)\\s+)';
const CMD_WRAPPER = `(?:(?:env(?:\\s+(?:-[i0]|-u\\s+\\S+|--unset=\\S+))*|command|exec|nohup|rtk)\\s+|${ENV_ASSIGN})`;
const CMD_LEAD = `(?:^|[;&|(\\n\`]|&&|\\|\\||\\$\\()\\s*${CMD_WRAPPER}*(?:[^\\s;&|]+\\/)?`;
const BLOCKED_CMD_PATTERNS = [
  { label: 'git push', re: new RegExp(`${CMD_LEAD}git(?:\\s+(?:-[A-Za-z](?:\\s+\\S+)?|--[a-z-]+(?:=\\S+)?))*\\s+push(?=$|[\\s;&|)\`])`, 'i') },
  { label: 'gh', re: new RegExp(`${CMD_LEAD}gh(?=$|[\\s;&|)\`])`, 'i') },
  { label: 'curl', re: new RegExp(`${CMD_LEAD}curl(?=$|[\\s;&|)\`])`, 'i') },
  { label: 'wget', re: new RegExp(`${CMD_LEAD}wget(?=$|[\\s;&|)\`])`, 'i') },
  { label: 'ssh', re: new RegExp(`${CMD_LEAD}ssh(?=$|[\\s;&|)\`])`, 'i') },
  { label: 'scp', re: new RegExp(`${CMD_LEAD}scp(?=$|[\\s;&|)\`])`, 'i') },
];

export function checkBlockedCommand(command) {
  const cmd = String(command || '');
  for (const { label, re } of BLOCKED_CMD_PATTERNS) {
    if (re.test(cmd)) return `refusing blocked command '${label}' in gem-app-worker`;
  }
  return '';
}

export function isGitInternalPath(rel) {
  const norm = String(rel || '').replace(/\\/g, '/');
  return norm === '.git' || norm.startsWith('.git/');
}

function runShellCommand(command, cwdAbs, timeoutMs, { useRtk = false } = {}) {
  const blocked = checkBlockedCommand(command);
  if (blocked) return Promise.resolve(`error: ${blocked}`);
  const effectiveCmd = maybeWrapWithRtk(command, { useRtk });
  return new Promise((resolve) => {
    const env = { ...process.env };
    clearCredentialEnvironment(env);
    const child = spawn('/bin/sh', ['-c', effectiveCmd], {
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

async function executeTool(repoRoot, mode, name, args, toolOpts = {}) {
  const useRtk = Boolean(toolOpts.useRtk);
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
    if (mode === 'edit' && name === 'run_command') {
      const cmd = String(args.command || '').trim();
      if (!cmd) return 'error: command is required';
      const { abs } = resolveRepoPath(repoRoot, args.cwd || '.');
      return await runShellCommand(cmd, abs, CMD_TIMEOUT_MS, { useRtk });
    }
    if (mode === 'edit' && name === 'write_file') {
      const { abs, rel } = resolveRepoPath(repoRoot, args.path);
      if (isGitInternalPath(rel)) return `error: refusing write under .git/: ${rel}`;
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, String(args.content ?? ''), 'utf8');
      let result = `wrote ${rel} (${Buffer.byteLength(String(args.content ?? ''), 'utf8')} bytes)`;
      if (args.verify_command && String(args.verify_command).trim()) {
        const vOut = await runShellCommand(String(args.verify_command).trim(), repoRoot, CMD_TIMEOUT_MS, { useRtk });
        result += `\n--- verify_command ---\n${vOut}`;
      }
      return result;
    }
    if (mode === 'edit' && name === 'replace_file_content') {
      const { abs, rel } = resolveRepoPath(repoRoot, args.path);
      if (isGitInternalPath(rel)) return `error: refusing write under .git/: ${rel}`;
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
      let result = `updated ${rel} (${args.allow_multiple ? count : 1} replacement${count > 1 && args.allow_multiple ? 's' : ''})`;
      if (args.verify_command && String(args.verify_command).trim()) {
        const vOut = await runShellCommand(String(args.verify_command).trim(), repoRoot, CMD_TIMEOUT_MS, { useRtk });
        result += `\n--- verify_command ---\n${vOut}`;
      }
      return result;
    }
    return `error: unsupported tool ${name}`;
  } catch (err) {
    return `error: ${err?.message || String(err)}`;
  }
}

async function executeToolBatch(repoRoot, mode, toolCalls, toolOpts = {}) {
  const results = new Array(toolCalls.length);
  let i = 0;
  while (i < toolCalls.length) {
    const name = toolCalls[i]?.function?.name;
    if (READ_ONLY_TOOLS.has(name)) {
      const batchStart = i;
      while (i < toolCalls.length && READ_ONLY_TOOLS.has(toolCalls[i]?.function?.name)) i += 1;
      const slice = toolCalls.slice(batchStart, i);
      const batchOut = await Promise.all(slice.map((call) => {
        let args = {};
        try { args = JSON.parse(call.function.arguments || '{}'); } catch { args = {}; }
        return executeTool(repoRoot, mode, call.function.name, args, toolOpts);
      }));
      for (let j = 0; j < batchOut.length; j += 1) results[batchStart + j] = batchOut[j];
    } else {
      const call = toolCalls[i];
      let args = {};
      try { args = JSON.parse(call.function.arguments || '{}'); } catch { args = {}; }
      results[i] = await executeTool(repoRoot, mode, call.function.name, args, toolOpts);
      i += 1;
    }
  }
  return results;
}

export function hasDoneMarker(text) {
  const s = String(text ?? '')
    .replace(/\[span_\d+\]\((?:start_span|end_span)\)/g, '')
    .trim();
  return /(?:^|\s)[`*_]*(?:GEMINI_ANSWER_END|===END===|===FAILED===)[`*_]*\s*$/m.test(s);
}

export function isWorkerToolRefusal(text) {
  return isToolExecutionRefusal(text)
    || /(?:cannot|can['’]t|unable\s+to|don['’]t\s+have|do\s+not\s+have)\b.{0,40}\b(?:(?:open|read|edit|modify|access)\s+files|run\s+tools)\b/i.test(text);
}

export function validateFinalResponse(rawText, declaredTools) {
  const cleaned = stripGeminiCitations(rawText);
  const parsed = parseToolCallsOutput(cleaned, declaredTools, 'auto');
  if (parsed.malformed || parsed.toolCalls.length > 0) {
    return {
      ok: false,
      text: parsed.text || cleaned,
      reason: parsed.malformed
        ? 'model returned malformed tool markup in final response'
        : 'model returned unexecuted tool calls in final response',
    };
  }
  if (isWorkerToolRefusal(cleaned)) {
    return {
      ok: false,
      text: cleaned,
      reason: 'model refused tool execution in final response',
    };
  }
  const candidateText = parsed.text || cleaned;
  const narrationCandidate = String(candidateText ?? '')
    .replace(/(?:^|\s)[`*_]*(?:GEMINI_ANSWER_END|===END===)[`*_]*\s*$/m, '')
    .trim();
  if (isPrematureActionNarration(narrationCandidate)) {
    return {
      ok: false,
      text: candidateText,
      reason: 'model returned premature action narration without completing the step',
    };
  }
  return { ok: true, text: candidateText, reason: '' };
}

function findFirstOnPath(binName, env = process.env) {
  for (const dir of String(env.PATH || '').split(path.delimiter).filter(Boolean)) {
    const candidate = path.join(dir, binName);
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      return candidate;
    } catch {}
  }
  return '';
}

function isRealGeminiCliBinary(binPath) {
  if (!binPath) return false;
  try {
    const realBin = fs.realpathSync(binPath);
    let dir = path.dirname(realBin);
    for (let depth = 0; depth < 6; depth += 1) {
      try {
        const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
        if (pkg.name === 'gemini-app-cli') return true;
      } catch {}
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  } catch {}
  return false;
}

function loadImageAttachments(paths) {
  const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };
  const images = [];
  for (const p of paths) {
    if (!p || !isImagePath(p)) continue;
    try {
      const ext = path.extname(p).toLowerCase();
      const mimeType = MIME[ext];
      if (!mimeType) continue;
      images.push({ filename: path.basename(p), mimeType, data: fs.readFileSync(p) });
    } catch {}
  }
  return images;
}

function invokeGeminiAskSpawn({ model, prompt, timeoutSecs, stream = false, thinking, attachments = [] }) {
  return new Promise((resolve) => {
    const args = ['ask', '-m', model, stream ? '--stream' : '--no-stream', '--timeout', String(Math.min(600, Math.max(10, timeoutSecs)))];
    if (thinking) args.push('--thinking', String(thinking));
    for (const att of attachments) {
      if (!att || !fs.existsSync(att)) continue;
      if (isImagePath(att)) args.push('-i', att);
      else args.push('-f', att);
    }
    const child = spawn('gemini-app', args, {
      env: process.env,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const done = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    child.stdout.on('data', (d) => { if (stdout.length < MAX_STDIO_BYTES) stdout += d.toString('utf8').slice(0, MAX_STDIO_BYTES - stdout.length); });
    child.stderr.on('data', (d) => { if (stderr.length < MAX_STDIO_BYTES) stderr += d.toString('utf8').slice(0, MAX_STDIO_BYTES - stderr.length); });
    child.stdin.on('error', () => {});
    child.on('close', (code) => done({ code: code ?? 1, stdout, stderr }));
    child.on('error', (err) => done({ code: 1, stdout, stderr: err.message }));
    child.stdin.end(prompt);
  });
}

function isQuotaDowngradeError(text) {
  return /NATIVE_QUOTA_INSUFFICIENT|NATIVE_QUOTA_EXHAUSTED|MODEL_DOWNGRADE_REJECTED/i.test(String(text || ''));
}

export function isTransientNativeTurnError(text) {
  return /NATIVE_TURN_TIMEOUT|NATIVE_TURN_ABORTED|NON_MONOTONIC_NATIVE_RESPONSE/i.test(String(text || ''));
}

export function resolvePostOutputIdleMs(env = process.env) {
  const raw = env?.GEM_WORKER_POST_OUTPUT_IDLE_MS ?? env?.GEM_BRIDGE_POST_OUTPUT_IDLE_MS;
  if (raw === undefined || raw === null || String(raw).trim() === '') return 3500;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : undefined;
}

function quotaDowngradeChain(model) {
  if (process.env.GEM_AUTO_DOWNGRADE === '0' || process.env.GEM_HYDROGEN_AUTO_FALLBACK === '0') return [model];
  if (model === 'gemini-neon') return ['gemini-neon', 'gemini-hydrogen', 'gemini-auto'];
  if (model === 'gemini-hydrogen') return ['gemini-hydrogen', 'gemini-auto'];
  return [model];
}

async function askGeminiOnce({
  model,
  prompt,
  deltaPrompt = '',
  continuation = null,
  onContinuationHandle = null,
  timeoutSecs,
  thinking,
  attachments = [],
}) {
  const nonImageAttachments = attachments.filter((a) => a && !isImagePath(a));
  const pathBin = findFirstOnPath('gemini-app');
  const homeBin = path.join(process.env.HOME || os.homedir(), '.npm-global/bin/gemini-app');
  const useInProcess = nonImageAttachments.length === 0
    && process.env.GEM_WORKER_IN_PROCESS !== '0'
    && (pathBin ? isRealGeminiCliBinary(pathBin) : isRealGeminiCliBinary(homeBin));

  if (useInProcess) {
    const postOutputIdleMs = resolvePostOutputIdleMs(process.env);
    const images = loadImageAttachments(attachments);
    const canContinue = Boolean(continuation && deltaPrompt && images.length === 0);
    if (canContinue) {
      try {
        const stdout = await runGeminiAppAskOptimized({
          model,
          prompt: deltaPrompt,
          timeoutSec: Math.min(600, Math.max(10, timeoutSecs)),
          ...(postOutputIdleMs !== undefined ? { postOutputIdleMs } : {}),
          stream: false,
          ...(thinking ? { thinking } : {}),
          continuation,
          captureContinuation: true,
          onContinuationHandle,
        });
        return { code: 0, stdout, stderr: '' };
      } catch (contErr) {
        onContinuationHandle?.(null);
        const msg = String(contErr?.message || contErr);
        if (isQuotaDowngradeError(msg) || /NATIVE_TURN_TIMEOUT/i.test(msg)) {
          return { code: 1, stdout: String(contErr?.partialText || ''), stderr: msg };
        }
        // Fall through to full-prompt call if continuation handle was rejected.
      }
    }
    try {
      const stdout = await runGeminiAppAskOptimized({
        model,
        prompt,
        ...(images.length ? { images } : {}),
        timeoutSec: Math.min(600, Math.max(10, timeoutSecs)),
        ...(postOutputIdleMs !== undefined ? { postOutputIdleMs } : {}),
        stream: false,
        ...(thinking ? { thinking } : {}),
        captureContinuation: true,
        onContinuationHandle,
      });
      return { code: 0, stdout, stderr: '' };
    } catch (err) {
      onContinuationHandle?.(null);
      const msg = String(err?.message || err);
      return { code: 1, stdout: String(err?.partialText || ''), stderr: msg };
    }
  }

  const res = await invokeGeminiAskSpawn({ model, prompt, timeoutSecs, stream: false, thinking, attachments });
  if (res.code !== 0 && hasDoneMarker(res.stdout)) {
    res.code = 0;
  }
  return res;
}

async function askGeminiWithFallback({
  model,
  prompt,
  deltaPrompt = '',
  continuation = null,
  onContinuationHandle = null,
  timeoutSecs,
  thinking,
  attachments = [],
}) {
  const startedAt = Date.now();
  const chain = quotaDowngradeChain(model);
  let last = { code: 1, stdout: '', stderr: '' };
  let transientRetried = false;
  for (let i = 0; i < chain.length; i += 1) {
    const m = chain[i];
    const useCont = continuation && (!continuation.model || continuation.model === m) ? continuation : null;
    const elapsedSecs = Math.floor((Date.now() - startedAt) / 1000);
    const attemptTimeoutSecs = Math.max(10, timeoutSecs - elapsedSecs);
    last = await askGeminiOnce({
      model: m,
      prompt,
      deltaPrompt: useCont ? deltaPrompt : '',
      continuation: useCont,
      onContinuationHandle: onContinuationHandle
        ? (h) => onContinuationHandle(h ? { ...h, model: m } : null)
        : null,
      timeoutSecs: attemptTimeoutSecs,
      thinking: m === 'gemini-auto' ? undefined : thinking,
      attachments,
    });
    if (last.code === 0) return last;
    if (!transientRetried && isTransientNativeTurnError(last.stderr)) {
      const remAfterFail = timeoutSecs - Math.floor((Date.now() - startedAt) / 1000);
      if (remAfterFail >= 20) {
        transientRetried = true;
        onContinuationHandle?.(null);
        last = await askGeminiOnce({
          model: m,
          prompt,
          deltaPrompt: '',
          continuation: null,
          onContinuationHandle: onContinuationHandle
            ? (h) => onContinuationHandle(h ? { ...h, model: m } : null)
            : null,
          timeoutSecs: remAfterFail,
          thinking: m === 'gemini-auto' ? undefined : thinking,
          attachments,
        });
        if (last.code === 0) return last;
      }
    }
    if (!isQuotaDowngradeError(last.stderr)) return last;
  }
  return last;
}

async function askMuse({ prompt, timeoutSecs, attachments = [] }) {
  const images = loadImageAttachments(attachments);
  const pathBin = findFirstOnPath('muse-app');
  const museBin = process.env.MUSE_BRIDGE_CLI_PATH || (pathBin && !pathBin.endsWith('/global/bin/muse-app') ? pathBin : undefined);
  try {
    const stdout = await runMuseAppAskOptimized({
      ...(museBin ? { museBin } : {}),
      prompt,
      ...(images.length ? { images } : {}),
      timeoutSec: Math.min(600, Math.max(10, timeoutSecs)),
    });
    return { code: 0, stdout, stderr: '' };
  } catch (err) {
    return { code: 1, stdout: '', stderr: String(err?.message || err) };
  }
}

async function askProvider({
  provider,
  model,
  prompt,
  deltaPrompt = '',
  continuation = null,
  onContinuationHandle = null,
  timeoutSecs,
  thinking,
  attachments = [],
}) {
  if (provider === 'muse') {
    return askMuse({ prompt, timeoutSecs, attachments });
  }
  return askGeminiWithFallback({
    model,
    prompt,
    deltaPrompt,
    continuation,
    onContinuationHandle,
    timeoutSecs,
    thinking,
    attachments,
  });
}

export function normalizeFinalOutput(text, { allowSyntheticEnd = true } = {}) {
  let cleaned = stripGeminiCitations(String(text || '')).trim();
  cleaned = cleaned.replace(/^\s*[`*_]*GEMINI_ANSWER_END[`*_]*\s*$/gm, '').trim();
  if (!/(?:^|\n)\s*[`*_]*===(?:END|FAILED)===[`*_]*\s*$/.test(cleaned)) {
    cleaned = `${cleaned}\n\n${allowSyntheticEnd ? '===END===' : '===FAILED==='}`;
  }
  return `${cleaned}\n`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const userPrompt = fs.readFileSync(opts.promptFile, 'utf8');
  const tools = buildToolSchemas(opts.mode);
  const declaredTools = tools.map((t) => t.function);
  const deadline = Date.now() + opts.timeout * 1000;

  const pack = buildTurn0ContextPack(opts.repo, opts.inputs, opts.provider, opts.skills);
  const toolOpts = { useRtk: opts.skills.has('rtk') };
  const sysMsg = [
    `You are an autonomous ${opts.mode === 'edit' ? 'coding and bug-fixing' : 'codebase research (read-only: do not modify, create, or delete files)'} worker operating inside ${opts.repo}.`,
    'You have real repository tools (read_file, list_dir, find_files, grep_search' +
      (opts.mode === 'edit' ? ', run_command, write_file, replace_file_content' : '') + ').',
    'Start from the pre-loaded repo context below instead of rediscovering the project layout. Batch independent reads into one <tool_calls> array.',
    (pack.hasGraphJson && opts.mode === 'edit') ? 'A Graphify knowledge graph is present (graphify-out/graph.json): use run_command with `graphify query "<question>"` to trace callers/importers before grepping blindly.' : '',
    opts.mode === 'edit' ? 'When editing files, pass verify_command on your last write_file/replace_file_content call to apply the fix and run tests in the same turn.' : '',
    'When your final task is complete, output your final response (and ===END=== or ===FAILED===) with NO <tool_calls>.',
  ].filter(Boolean).join(' ');

  const initialUserContent = pack.contextText
    ? `${userPrompt}\n\n${pack.contextText}`
    : userPrompt;

  const messages = [
    { role: 'system', content: sysMsg },
    { role: 'user', content: initialUserContent },
  ];

  let narrationRetries = 0;
  let continuationHandle = null;
  let lastSentMsgCount = 0;
  for (let turn = 0; turn < opts.maxTurns; turn += 1) {
    const remainingSecs = Math.floor((deadline - Date.now()) / 1000);
    if (remainingSecs <= 10) break;

    const forceFinal = turn === opts.maxTurns - 1 || remainingSecs <= 25;
    const prunedMessages = pruneOldToolMessages(messages, 2);
    const { prompt } = buildChatPrompt(prunedMessages, forceFinal ? {} : { tools, tool_choice: 'auto' });
    const deltaMessages = continuationHandle && lastSentMsgCount > 0 && messages.length > lastSentMsgCount
      ? messages.slice(lastSentMsgCount)
      : [];
    const deltaPrompt = deltaMessages.length > 0
      ? formatDeltaPrompt(deltaMessages, { toolsEnabled: !forceFinal, toolChoice: 'auto' })
      : '';
    const thinking = resolveTurnThinking({
      provider: opts.provider,
      tier: opts.tier,
      mode: opts.mode,
      turn,
      forceFinal,
      hasInlinedInputs: pack.inlinedCount > 0,
      explicitThinking: opts.thinking,
    });
    const res = await askProvider({
      provider: opts.provider,
      model: opts.model,
      prompt,
      deltaPrompt,
      continuation: continuationHandle,
      onContinuationHandle: (h) => { continuationHandle = h; },
      timeoutSecs: Math.min(opts.turnTimeout, remainingSecs),
      thinking,
      attachments: turn === 0 ? pack.attachments : [],
    });
    lastSentMsgCount = messages.length;

    if (res.code !== 0) {
      if (res.stderr) process.stderr.write(res.stderr.endsWith('\n') ? res.stderr : `${res.stderr}\n`);
      process.exit(res.code || 1);
    }

    const rawOut = stripGeminiCitations(res.stdout);
    if (forceFinal) {
      const check = validateFinalResponse(res.stdout, declaredTools);
      fs.writeFileSync(opts.out, normalizeFinalOutput(check.text, { allowSyntheticEnd: check.ok }), 'utf8');
      if (!check.ok) {
        process.stderr.write(`gem-app-worker: ${check.reason}\n`);
        process.exit(1);
      }
      return;
    }

    const parsed = parseToolCallsOutput(rawOut, declaredTools, 'auto');
    const isRefusal = isWorkerToolRefusal(rawOut);
    if (parsed.malformed || (parsed.toolCalls.length === 0 && isRefusal)) {
      messages.push({ role: 'assistant', content: rawOut });
      messages.push({
        role: 'user',
        content: 'Your previous reply was malformed or refused tools. Use declared tools via <tool_calls>[{"name":"...","arguments":{...}}]</tool_calls> or provide the final answer with ===END===.',
      });
      continue;
    }

    if (parsed.toolCalls.length === 0) {
      const candidateText = parsed.text || rawOut;
      const narrationCandidate = String(candidateText ?? '')
        .replace(/(?:^|\s)[`*_]*(?:GEMINI_ANSWER_END|===END===)[`*_]*\s*$/m, '')
        .trim();
      if (isPrematureActionNarration(narrationCandidate)) {
        if (narrationRetries < 2) {
          narrationRetries += 1;
          messages.push({ role: 'assistant', content: rawOut });
          messages.push({
            role: 'user',
            content: 'Do not narrate future tool actions in prose. Emit the required <tool_calls>[{"name":"...","arguments":{...}}]</tool_calls> now, or if the task is finished, provide the final summary ending with ===END=== (or ===FAILED===).',
          });
          continue;
        }
        fs.writeFileSync(opts.out, normalizeFinalOutput(candidateText, { allowSyntheticEnd: false }), 'utf8');
        process.stderr.write('gem-app-worker: model returned premature action narration without executing tools\n');
        process.exit(1);
      }
      fs.writeFileSync(opts.out, normalizeFinalOutput(candidateText), 'utf8');
      return;
    }

    messages.push({ role: 'assistant', tool_calls: parsed.toolCalls });
    const batchResults = await executeToolBatch(opts.repo, opts.mode, parsed.toolCalls, toolOpts);
    for (let idx = 0; idx < parsed.toolCalls.length; idx += 1) {
      const call = parsed.toolCalls[idx];
      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        name: call.function.name,
        content: batchResults[idx],
      });
    }
  }

  const remainingSecs = Math.max(15, Math.floor((deadline - Date.now()) / 1000));
  messages.push({ role: 'user', content: 'Tool turn limit reached. Provide your final summary now and end with ===END=== (or ===FAILED===).' });
  const { prompt: finalPrompt } = buildChatPrompt(pruneOldToolMessages(messages, 2), {});
  const finalThinking = resolveTurnThinking({
    provider: opts.provider,
    tier: opts.tier,
    mode: opts.mode,
    turn: opts.maxTurns,
    forceFinal: true,
    hasInlinedInputs: pack.inlinedCount > 0,
    explicitThinking: opts.thinking,
  });
  const finalRes = await askProvider({
    provider: opts.provider,
    model: opts.model,
    prompt: finalPrompt,
    timeoutSecs: Math.min(opts.turnTimeout, remainingSecs),
    thinking: finalThinking,
    attachments: [],
  });
  if (finalRes.code !== 0) {
    if (finalRes.stderr) process.stderr.write(finalRes.stderr.endsWith('\n') ? finalRes.stderr : `${finalRes.stderr}\n`);
    process.exit(finalRes.code || 1);
  }
  const finalCheck = validateFinalResponse(finalRes.stdout, declaredTools);
  fs.writeFileSync(opts.out, normalizeFinalOutput(finalCheck.text, { allowSyntheticEnd: finalCheck.ok }), 'utf8');
  if (!finalCheck.ok) {
    process.stderr.write(`gem-app-worker: ${finalCheck.reason}\n`);
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    process.stderr.write(`gem-app-worker error: ${err?.message || String(err)}\n`);
    process.exit(1);
  });
}
