import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const CODEX_URL = 'https://chatgpt.com/backend-api/codex/responses';
const CODEX_MODEL = 'gpt-6-luna';
// Note (Ivan, 2026-12-14): gpt-6-luna at high is worse than gem-app at low by a wide margin;
// never downgrade luna effort below high, and keep gem-app primary (codex is emergency fallback only).
const CODEX_EFFORT = process.env.GEM_BRIDGE_CODEX_EFFORT || 'high';
const AGY_MODEL = 'gemini-4-hydrogen-high';
const AGY_CLI_MODEL = 'gemini-4-hydrogen';
const AGY_NEON_MODEL = 'gemini-4-neon-high';
const AGY_NEON_CLI_MODEL = 'gemini-4-neon';

export function agyModelFor(body) {
  const requested = String(body?.model ?? '').toLowerCase();
  if (requested.includes('neon')) {
    return { model: AGY_NEON_MODEL, cliModel: AGY_NEON_CLI_MODEL };
  }
  return { model: AGY_MODEL, cliModel: AGY_CLI_MODEL };
}
const AGY_EFFORT = process.env.GEM_BRIDGE_AGY_EFFORT || 'high';
const AGY_TOOL_EFFORT = process.env.GEM_BRIDGE_AGY_TOOL_EFFORT || 'medium';
const AGNES_URL = 'https:' + '//' + 'apihub.agnes-ai.com' + '/v1/chat/completions';
const AGNES_MODEL = 'agnes-3.0-flash';
const DEFAULT_TIMEOUT_MS = 180_000;

const REFUSALS = [
  /(?:cannot|can't|could not|couldn't|unable to|do not have|don't have|lack)\b.{0,60}\b(?:shell|terminal|bash|command|file\s*system|local\s+files?|tool\s+calls?|execute)/i,
  /\btool\s+(?:calls?|execution)\b.{0,40}\b(?:disabled|prohibited|unavailable|not\s+available)\b/i,
];

export function toolEnabled(body) {
  return Array.isArray(body?.tools) && body.tools.length > 0 && body.tool_choice !== 'none';
}

export function isToolRefusal(text) {
  return REFUSALS.some((pattern) => pattern.test(String(text ?? '')));
}

function textOf(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map((part) => {
    if (typeof part === 'string') return part;
    if (part?.type === 'text' || part?.type === 'input_text') return String(part.text ?? '');
    if (part?.type === 'image_url') return '[image]';
    return '';
  }).join('\n');
}

function messagesToResponses(messages = []) {
  const instructions = [];
  const input = [];
  for (const message of messages) {
    if (!message || typeof message !== 'object') continue;
    const role = String(message.role ?? 'user');
    if (role === 'system' || role === 'developer') {
      const text = textOf(message.content);
      if (text) instructions.push(text);
      continue;
    }
    if (role === 'tool' || role === 'function') {
      input.push({
        type: 'function_call_output',
        call_id: String(message.tool_call_id ?? message.name ?? ''),
        output: textOf(message.content),
      });
      continue;
    }
    if (role === 'assistant' && Array.isArray(message.tool_calls)) {
      const content = textOf(message.content);
      if (content) input.push({ role: 'assistant', content: [{ type: 'output_text', text: content }] });
      for (const call of message.tool_calls) {
        const fn = call?.function ?? {};
        input.push({
          type: 'function_call',
          call_id: String(call?.id ?? crypto.randomUUID()),
          name: String(fn.name ?? ''),
          arguments: typeof fn.arguments === 'string' ? fn.arguments : JSON.stringify(fn.arguments ?? {}),
        });
      }
      continue;
    }
    const parts = Array.isArray(message.content)
      ? message.content.map((part) => {
        if (part?.type === 'image_url' && part.image_url?.url) {
          return { type: 'input_image', image_url: part.image_url.url };
        }
        return { type: role === 'assistant' ? 'output_text' : 'input_text', text: textOf([part]) };
      }).filter((part) => part.text || part.image_url)
      : [{ type: role === 'assistant' ? 'output_text' : 'input_text', text: textOf(message.content) }];
    input.push({ role: role === 'assistant' ? 'assistant' : 'user', content: parts });
  }
  return { instructions: instructions.join('\n\n'), input };
}

function extractToolFn(tool) {
  if (tool?.type !== 'function') return null;
  const fn = tool.function && typeof tool.function === 'object' ? tool.function : tool;
  return typeof fn?.name === 'string' && fn.name ? fn : null;
}

function responsesTools(tools = []) {
  return tools.map(extractToolFn).filter(Boolean).map((fn) => ({
    type: 'function',
    name: String(fn.name),
    description: String(fn.description ?? ''),
    parameters: fn.parameters ?? { type: 'object', properties: {} },
    strict: Boolean(fn.strict),
  }));
}

function responsesToolChoice(choice) {
  if (choice == null) return 'auto';
  if (typeof choice === 'string') return choice;
  const fn = choice.function?.name;
  if (fn) return { type: 'function', name: String(fn) };
  if (choice.type === 'function' && choice.name) return { type: 'function', name: String(choice.name) };
  return choice;
}

function decodeJwtClaim(token, claimNames) {
  try {
    const pieces = String(token).split('.');
    if (pieces.length < 2) return '';
    const claims = JSON.parse(Buffer.from(pieces[1], 'base64url').toString('utf8'));
    const auth = claims['https://api.openai.com/auth'] ?? claims;
    for (const name of claimNames) {
      if (typeof auth?.[name] === 'string') return auth[name];
    }
  } catch {}
  return '';
}

let codexCredCache = null;

function statMtime(filePath) {
  try { return fs.statSync(filePath).mtimeMs; } catch { return -1; }
}

function readCodexCredentials() {
  const hermesPath = path.join(os.homedir(), '.hermes', 'auth.json');
  const codexPath = path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'auth.json');
  const hermesMtime = statMtime(hermesPath);
  const codexMtime = statMtime(codexPath);
  if (codexCredCache && codexCredCache.hermesPath === hermesPath && codexCredCache.codexPath === codexPath
      && codexCredCache.hermesMtime === hermesMtime && codexCredCache.codexMtime === codexMtime) {
    return codexCredCache.creds;
  }
  const candidates = [];
  try {
    const store = JSON.parse(fs.readFileSync(hermesPath, 'utf8'));
    const provider = store?.providers?.['openai-codex'];
    if (provider && typeof provider === 'object') candidates.push(provider.tokens ?? provider);
    const pool = store?.credential_pool?.['openai-codex'];
    if (Array.isArray(pool)) {
      candidates.push(...pool.filter((entry) => entry && typeof entry === 'object')
        .sort((a, b) => (Number(a.priority) || 0) - (Number(b.priority) || 0)));
    }
  } catch {}
  try {
    const data = JSON.parse(fs.readFileSync(codexPath, 'utf8'));
    candidates.push(data.tokens && typeof data.tokens === 'object' ? data.tokens : data);
  } catch {}
  for (const candidate of candidates) {
    const tokens = candidate.tokens ?? candidate;
    const accessToken = tokens?.access_token;
    if (typeof accessToken !== 'string' || accessToken.length < 20) continue;
    const accountId = tokens.account_id ?? decodeJwtClaim(accessToken, ['account_id', 'chatgpt_account_id']);
    if (typeof accountId === 'string' && accountId) {
      const creds = { accessToken, accountId };
      codexCredCache = { hermesPath, codexPath, hermesMtime, codexMtime, creds };
      return creds;
    }
  }
  codexCredCache = null;
  throw new Error('Codex OAuth credentials unavailable');
}

async function readResponsesResult(response) {
  const overflow = () => Object.assign(new Error('Codex context window exceeded'), { code: 'CONTEXT_OVERFLOW' });
  if (!response.ok) {
    const errRaw = await response.text();
    throw errRaw.includes('context_length_exceeded') ? overflow() : new Error(`Codex upstream HTTP ${response.status}`);
  }
  let parsed = null;
  const processBlock = (block) => {
    const dataLines = block.split(/\r?\n/).filter((line) => line.startsWith('data:'));
    if (!dataLines.length) return;
    const data = dataLines.map((line) => line.slice(5).trim()).join('\n');
    if (!data || data === '[DONE]') return;
    try {
      const event = JSON.parse(data);
      if (['response.completed', 'response.done', 'response.incomplete'].includes(event.type)) parsed = event.response ?? event;
      else if (event.type === 'response.failed' || event.type === 'error') throw data.includes('context_length_exceeded') ? overflow() : new Error('Codex response stream failed');
    } catch (err) {
      if (err.message === 'Codex response stream failed' || err.code === 'CONTEXT_OVERFLOW') throw err;
    }
  };
  const contentType = String(response.headers?.get?.('content-type') || '');
  if (response.body && typeof response.body.getReader === 'function' && /event-stream/i.test(contentType)) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buf = '';
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let sep;
        while ((sep = buf.search(/\r?\n\r?\n/)) !== -1) {
          const block = buf.slice(0, sep);
          const matchLen = buf.slice(sep).match(/^\r?\n\r?\n/)[0].length;
          buf = buf.slice(sep + matchLen);
          processBlock(block);
        }
      }
      buf += decoder.decode();
      if (buf.trim()) processBlock(buf);
    } finally {
      reader.releaseLock();
    }
  } else {
    const raw = await response.text();
    try {
      parsed = JSON.parse(raw);
    } catch {
      for (const block of raw.split(/\r?\n\r?\n/)) processBlock(block);
    }
  }
  if (!parsed) throw new Error('Codex returned no completed response');
  if (parsed.error || parsed.status === 'failed' || parsed.status === 'error') throw JSON.stringify(parsed.error ?? '').includes('context_length_exceeded') ? overflow() : new Error('Codex returned an upstream error');
  return parsed;
}

export function normalizeResponsesResult(result, originalBody) {
  const output = Array.isArray(result.output) ? result.output : [];
  let content = '';
  const toolCalls = [];
  for (const item of output) {
    if (item?.type === 'message' && Array.isArray(item.content)) {
      for (const part of item.content) {
        if ((part?.type === 'output_text' || part?.type === 'text') && typeof part.text === 'string') content += part.text;
      }
    }
    if (item?.type === 'function_call' || item?.type === 'tool_call') {
      const name = String(item.name ?? '');
      let args = item.arguments ?? '{}';
      if (typeof args !== 'string') args = JSON.stringify(args);
      const parsedArgs = JSON.parse(args);
      if (!parsedArgs || typeof parsedArgs !== 'object' || Array.isArray(parsedArgs)) throw new Error('Codex returned invalid function arguments');
      if (!name) throw new Error('Codex returned a malformed function call');
      toolCalls.push({
        id: String(item.call_id ?? item.id ?? `call_${crypto.randomUUID().replaceAll('-', '')}`),
        type: 'function',
        function: { name, arguments: args },
      });
    }
  }
  if (!content && typeof result.output_text === 'string') content = result.output_text;
  const toolsAllowed = new Set((originalBody.tools ?? []).map((tool) => extractToolFn(tool)?.name).filter(Boolean));
  if (toolCalls.some((call) => !toolsAllowed.has(call.function.name))) throw new Error('Codex returned an undeclared tool');
  const choice = originalBody.tool_choice;
  const requiredTool = choice === 'required' || Boolean(choice?.function?.name || (choice?.type === 'function' && choice?.name));
  if (requiredTool && toolCalls.length === 0) throw new Error('Codex omitted a required tool call');
  const namedTool = choice?.function?.name ?? (choice?.type === 'function' ? choice?.name : null);
  if (namedTool && toolCalls.some((call) => call.function.name !== namedTool)) throw new Error('Codex returned a different function than requested');
  return {
    id: String(result.id ?? `chatcmpl-${crypto.randomUUID()}`),
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model: originalBody.model ?? CODEX_MODEL,
    choices: [{
      index: 0,
      message: { role: 'assistant', content: toolCalls.length ? (content || null) : content, ...(toolCalls.length ? { tool_calls: toolCalls } : {}) },
      finish_reason: toolCalls.length ? 'tool_calls' : (result.status === 'incomplete' ? 'length' : 'stop'),
    }],
    usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
  };
}

async function callCodex(body, timeoutMs, signal = null) {
  if (signal?.aborted) throw Object.assign(new Error('Request aborted'), { name: 'AbortError', code: 'ABORT_ERR' });
  const { accessToken, accountId } = readCodexCredentials();
  const { instructions, input } = messagesToResponses(body.messages);
  const hasTools = toolEnabled(body);
  const requestBody = {
    model: CODEX_MODEL,
    instructions,
    input,
    ...(hasTools ? { tools: responsesTools(body.tools), tool_choice: responsesToolChoice(body.tool_choice) } : {}),
    reasoning: { effort: CODEX_EFFORT },
    store: false,
    stream: true,
  };
  const controller = new AbortController();
  const onAbort = () => controller.abort(signal?.reason || new Error('Request aborted'));
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(CODEX_URL, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'chatgpt-account-id': accountId,
        'content-type': 'application/json',
        accept: 'text/event-stream',
        originator: 'gem-app-bridge',
        'user-agent': 'gem-app-bridge/1.0',
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });
    return normalizeResponsesResult(await readResponsesResult(response), body);
  } finally {
    signal?.removeEventListener('abort', onAbort);
    clearTimeout(timer);
  }
}

function toolInstructions(body) {
  const tools = (body.tools ?? []).map(extractToolFn).filter(Boolean).map((fn) => ({
    name: String(fn.name),
    description: String(fn.description ?? ''),
    parameters: fn.parameters ?? { type: 'object', properties: {} },
  }));
  const choice = body.tool_choice ?? 'auto';
  return [
    'Available functions are supplied below. If a function is needed, return only JSON with a tool_calls array; each entry must have name and arguments. Do not invent function names or arguments.',
    `tool_choice: ${JSON.stringify(choice)}`,
    JSON.stringify({ tools }),
  ].join('\n\n');
}

function agyPrompt(body) {
  const transcript = (body.messages ?? []).map((message) => {
    const role = String(message?.role ?? 'user');
    if (role === 'tool') return `tool result (${String(message.name ?? message.tool_call_id ?? '')}):\n${textOf(message.content)}`;
    if (role === 'assistant' && Array.isArray(message.tool_calls)) {
      const calls = message.tool_calls.map((call) => ({ name: call.function?.name, arguments: call.function?.arguments }));
      return `assistant function calls:\n${JSON.stringify(calls)}\n${textOf(message.content)}`;
    }
    return `${role}:\n${textOf(message?.content)}`;
  }).join('\n\n');
  return toolEnabled(body) ? `${transcript}\n\n${toolInstructions(body)}` : transcript;
}

function agyBinary() {
  const configured = process.env.ANTIGRAVITY_COMMAND;
  if (configured) return configured;
  const dirs = String(process.env.PATH ?? '').split(path.delimiter).filter(Boolean);
  for (const dir of dirs) {
    const candidate = path.join(dir, 'agy');
    try { fs.accessSync(candidate, fs.constants.X_OK); return candidate; } catch {}
  }
  const candidate = path.join(os.homedir(), '.local', 'bin', 'agy');
  try { fs.accessSync(candidate, fs.constants.X_OK); return candidate; } catch {}
  throw new Error('agy CLI unavailable');
}

function cleanProviderEnv() {
  const allowed = ['PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'TERM', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TMPDIR', 'XDG_CONFIG_HOME', 'XDG_CACHE_HOME', 'XDG_DATA_HOME', 'XDG_STATE_HOME', 'SSL_CERT_FILE', 'SSL_CERT_DIR'];
  return Object.fromEntries(allowed.filter((key) => process.env[key] !== undefined).map((key) => [key, process.env[key]]));
}

function extractAgyText(events) {
  const deltas = [];
  let finalText = '';
  for (const event of events) {
    if (event?.event === 'step_update' && typeof event.text_delta === 'string') {
      deltas.push(event.text_delta);
      continue;
    }
    const update = event?.update ?? event?.params?.update ?? event;
    const kind = String(update?.sessionUpdate ?? update?.type ?? event?.type ?? event?.event ?? '');
    const item = update?.item ?? event?.item;
    const text = update?.content?.text ?? update?.text ?? item?.text;
    if (typeof text === 'string' && /chunk|delta/i.test(kind)) {
      deltas.push(text);
      continue;
    }
    if (typeof text === 'string' && /agent_message|assistant|text/i.test(kind)) finalText = text;
    const resultText = typeof event?.result === 'string' ? event.result : event?.result?.response;
    if ((event?.event === 'result' || event?.type === 'result') && typeof resultText === 'string') finalText = resultText;
  }
  return finalText || deltas.join('');
}

export function parseAgyTools(text, body) {
  const declared = new Set((body.tools ?? []).map((tool) => extractToolFn(tool)?.name).filter(Boolean));
  const choice = body.tool_choice;
  const requiredTool = choice === 'required' || Boolean(choice?.function?.name || (choice?.type === 'function' && choice?.name));
  const namedTool = choice?.function?.name ?? (choice?.type === 'function' ? choice?.name : null);
  let raw = String(text ?? '').trim();
  const taggedBlocks = [...raw.matchAll(/<tool_call>\s*([\s\S]*?)\s*<\/tool_call>/gi)];
  if ((/<\/?tool_calls>/i.test(raw) && !/<tool_calls>\s*[\s\S]*?\s*<\/tool_calls>/i.test(raw)) ||
      (/<\/?tool_call>/i.test(raw) && !taggedBlocks.length)) throw new Error('agy returned malformed tool-call markup');
  let calls;
  if (taggedBlocks.length) {
    try { calls = taggedBlocks.map((match) => JSON.parse(match[1].trim())); } catch { throw new Error('agy returned malformed tool-call markup'); }
  } else {
    const tagged = /<tool_calls>\s*([\s\S]*?)\s*<\/tool_calls>/i.exec(raw);
    if (tagged) raw = tagged[1].trim();
    raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    let parsed;
    try { parsed = JSON.parse(raw); } catch {
      if (requiredTool || tagged) throw new Error('agy did not return valid tool-call JSON');
      return null;
    }
    if (parsed && typeof parsed === 'object' && Object.hasOwn(parsed, 'tool_calls') && !Array.isArray(parsed.tool_calls)) {
      throw new Error('agy returned malformed tool_calls');
    }
    if (Array.isArray(parsed) && !parsed.some((item) => item && typeof item === 'object' && (item.name || item.function?.name))) {
      if (requiredTool || tagged) throw new Error('agy omitted the required tool call');
      return null;
    }
    calls = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.tool_calls) ? parsed.tool_calls :
      (parsed && typeof parsed === 'object' && (parsed.name || parsed.function?.name) ? [parsed] : []);
    if (!calls.length) {
      if (requiredTool || tagged) throw new Error('agy omitted the required tool call');
      return null;
    }
  }
  if (!calls.length) {
    if (requiredTool) throw new Error('agy omitted the required tool call');
    return null;
  }
  const toolCalls = [];
  for (const call of calls) {
    const fn = call?.function ?? call;
    const name = String(fn?.name ?? '');
    let args = fn?.arguments === undefined ? {} : fn.arguments;
    if (typeof args === 'string') {
      try { args = JSON.parse(args); } catch { throw new Error('agy returned invalid tool arguments'); }
    }
    if (!declared.has(name) || !args || typeof args !== 'object' || Array.isArray(args)) throw new Error('agy returned an undeclared or malformed tool call');
    if (namedTool && name !== namedTool) throw new Error('agy returned a different function than requested');
    toolCalls.push({ id: String(call.id ?? `call_${crypto.randomUUID().replaceAll('-', '')}`), type: 'function', function: { name, arguments: JSON.stringify(args) } });
  }
  return toolCalls;
}

function runAgy(body, timeoutMs, signal = null) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(Object.assign(new Error('Request aborted'), { name: 'AbortError', code: 'ABORT_ERR' }));
      return;
    }
    const agyEffort = toolEnabled(body) ? AGY_TOOL_EFFORT : AGY_EFFORT;
    const { model: agyFallbackModel, cliModel: agyCliModel } = agyModelFor(body);
    const args = [
      '--input-format', 'stream-json', '--output-format', 'stream-json',
      '--disable-slash-commands', '--model', agyCliModel, '--effort', agyEffort,
    ];
    const child = spawn(agyBinary(), args, { env: cleanProviderEnv(), stdio: ['pipe', 'pipe', 'ignore'] });
    const events = [];
    let output = '';
    let settled = false;
    let killTimer = null;
    const killAgy = () => {
      try { child.kill('SIGTERM'); } catch {}
      killTimer = setTimeout(() => { try { child.kill('SIGKILL'); } catch {} }, 1000);
      killTimer.unref();
    };
    const onAbort = () => {
      killAgy();
      finish(Object.assign(new Error('Request aborted'), { name: 'AbortError', code: 'ABORT_ERR' }), undefined, true);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => {
      killAgy();
      finish(new Error('agy request timed out'), undefined, true);
    }, timeoutMs);
    const finish = (err, value, preserveKillTimer = false) => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener('abort', onAbort);
      clearTimeout(timer);
      if (killTimer && !preserveKillTimer) clearTimeout(killTimer);
      if (err) reject(err); else resolve(value);
    };
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      output += chunk;
      let nl;
      while ((nl = output.indexOf('\n')) !== -1) {
        const line = output.slice(0, nl).trim();
        output = output.slice(nl + 1);
        if (!line) continue;
        try { events.push(JSON.parse(line)); } catch {}
      }
    });
    child.on('error', () => {
      if (killTimer) clearTimeout(killTimer);
      finish(new Error('agy process failed'));
    });
    child.on('close', (code) => {
      if (killTimer) clearTimeout(killTimer);
      if (output.trim()) { try { events.push(JSON.parse(output.trim())); } catch {} }
      if (code !== 0) {
        const finalResult = events.findLast((event) => event?.event === 'result')?.result;
        const errorText = String(finalResult?.error ?? '').toLowerCase();
        const error = new Error(/quota|rate.?limit|429/.test(errorText) ? 'agy quota unavailable' : 'agy process failed');
        if (/quota|rate.?limit|429/.test(errorText)) error.code = 'AGY_QUOTA';
        return finish(error);
      }
      const text = extractAgyText(events);
      if (!text) return finish(new Error('agy returned no assistant output'));
      let toolCalls;
      try { toolCalls = parseAgyTools(text, body); } catch { return finish(new Error('agy response contained invalid tool arguments')); }
      const completion = {
        id: `chatcmpl-${crypto.randomUUID()}`,
        object: 'chat.completion',
        created: Math.floor(Date.now() / 1000),
        model: body.model ?? agyFallbackModel,
        choices: [{ index: 0, message: { role: 'assistant', content: toolCalls ? null : text, ...(toolCalls ? { tool_calls: toolCalls } : {}) }, finish_reason: toolCalls ? 'tool_calls' : 'stop' }],
        usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
      };
      finish(null, completion);
    });
    child.stdin.on('error', () => {});
    child.stdin.end(`${JSON.stringify({ event: 'user', message: { content: agyPrompt(body) } })}\n`);
  });
}

function readAgnesKey() {
  const keyPath = process.env.GEM_BRIDGE_AGNES_KEY_FILE || path.join(path.dirname(fileURLToPath(import.meta.url)), 'agnes.key');
  let key = '';
  try {
    key = fs.readFileSync(keyPath, 'utf8').trim();
  } catch {
    throw new Error('Agnes credentials unavailable');
  }
  if (!key) throw new Error('Agnes credentials unavailable');
  return key;
}

async function callAgnes(body, timeoutMs, signal = null) {
  if (signal?.aborted) throw Object.assign(new Error('Request aborted'), { name: 'AbortError', code: 'ABORT_ERR' });
  const key = readAgnesKey();
  const hasTools = toolEnabled(body);
  const normalizedTools = hasTools ? (body.tools ?? []).map(extractToolFn).filter(Boolean).map((fn) => ({
    type: 'function',
    function: {
      name: String(fn.name),
      description: String(fn.description ?? ''),
      parameters: fn.parameters ?? { type: 'object', properties: {} },
    },
  })) : [];
  const requestBody = {
    model: AGNES_MODEL,
    messages: body.messages,
    ...(hasTools ? { tools: normalizedTools, tool_choice: body.tool_choice ?? 'auto' } : {}),
    stream: false,
  };
  const controller = new AbortController();
  const onAbort = () => controller.abort(signal?.reason || new Error('Request aborted'));
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let completion;
  try {
    const response = await fetch(AGNES_URL, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Agnes upstream HTTP ${response.status}`);
    completion = await response.json();
  } finally {
    signal?.removeEventListener('abort', onAbort);
    clearTimeout(timer);
  }
  const message = completion?.choices?.[0]?.message;
  if (!message || typeof message !== 'object') throw new Error('Agnes returned invalid completion');
  if (message.tool_calls != null && !Array.isArray(message.tool_calls)) {
    throw new Error('Agnes returned malformed tool_calls');
  }
  const toolCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
  const allowedTools = new Set((body.tools ?? []).map((tool) => extractToolFn(tool)?.name).filter(Boolean));
  const choice = body.tool_choice;
  const namedTool = choice?.function?.name ?? (choice?.type === 'function' ? choice?.name : null);
  const requiredTool = choice === 'required' || Boolean(namedTool);
  for (const call of toolCalls) {
    if (!call || typeof call !== 'object' || call.type !== 'function' || !call.function || typeof call.function !== 'object') {
      throw new Error('Agnes returned a malformed tool call');
    }
    if (typeof call.function.name !== 'string' || !allowedTools.has(call.function.name)) {
      throw new Error('Agnes returned an undeclared tool');
    }
    if (call.function.arguments && typeof call.function.arguments === 'object' && !Array.isArray(call.function.arguments)) {
      call.function.arguments = JSON.stringify(call.function.arguments);
    } else if (typeof call.function.arguments === 'string') {
      let parsedArgs;
      try {
        parsedArgs = JSON.parse(call.function.arguments);
      } catch {
        throw new Error('Agnes returned invalid tool arguments');
      }
      if (!parsedArgs || typeof parsedArgs !== 'object' || Array.isArray(parsedArgs)) {
        throw new Error('Agnes returned invalid tool arguments');
      }
    } else {
      throw new Error('Agnes returned invalid tool arguments');
    }
  }
  if (requiredTool && toolCalls.length === 0) throw new Error('Agnes omitted a required tool call');
  if (namedTool && toolCalls.some((call) => call.function.name !== namedTool)) {
    throw new Error('Agnes returned a different function than requested');
  }
  if (hasTools && toolCalls.length === 0 && isToolRefusal(textOf(message.content))) {
    throw new Error('Agnes refused tool execution');
  }
  if (body.model) completion.model = body.model;
  return completion;
}

export async function runFallbackWithAdapters(body, {
  timeoutMs = DEFAULT_TIMEOUT_MS,
  signal = null,
  codex = callCodex,
  agy = runAgy,
  agnes = callAgnes,
} = {}) {
  const checkAbort = (err) => {
    if (signal?.aborted || err?.name === 'AbortError' || err?.code === 'ABORT_ERR') {
      throw Object.assign(new Error('Request aborted'), { name: 'AbortError', code: 'ABORT_ERR' });
    }
  };
  checkAbort();
  const deadline = Date.now() + Math.max(1, timeoutMs);
  const agyBudgetMs = Math.max(1, Math.floor(timeoutMs * 0.6));
  const codexBudgetMs = Math.max(1, Math.floor(timeoutMs * 0.25));
  try {
    return { mode: 'fallback_agy', completion: await agy(body, Math.min(agyBudgetMs, Math.max(1, deadline - Date.now())), signal) };
  } catch (err) {
    checkAbort(err);
  }
  const codexRemainingMs = deadline - Date.now();
  if (codexRemainingMs <= 0) throw new Error('fallback time budget exhausted');
  try {
    return { mode: 'fallback_codex', completion: await codex(body, Math.min(codexBudgetMs, codexRemainingMs), signal) };
  } catch (err) {
    checkAbort(err);
    // Agnes has a smaller window, so a Codex overflow goes back to the client to compact instead.
    if (err?.code === 'CONTEXT_OVERFLOW') throw err;
  }
  const agnesRemainingMs = deadline - Date.now();
  if (agnesRemainingMs <= 0) throw new Error('fallback time budget exhausted');
  return { mode: 'fallback_agnes', completion: await agnes(body, agnesRemainingMs, signal) };
}

export async function runFallback(body, options = {}) {
  return runFallbackWithAdapters(body, options);
}
