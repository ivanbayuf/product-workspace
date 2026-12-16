import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, symlinkSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseAgyTools, normalizeResponsesResult } from '../fallback.mjs';

test('fallback rejects malformed tools and preserves ordinary arrays', () => {
  const body = { tools: [{type:'function',function:{name:'one'}}] };
  assert.equal(parseAgyTools('["ordinary"]', body), null);
  assert.throws(() => parseAgyTools('<tool_calls>broken', body));
  assert.throws(() => normalizeResponsesResult({output:[{type:'function_call',name:'one',arguments:'null'}]}, body));
  assert.throws(() => normalizeResponsesResult({output:[{type:'function_call',name:'one',arguments:'[]'}]}, body));
});
import { runGeminiAppAsk, runGeminiAppAskNative, runGeminiAppAskOptimized, runGeminiAppImage, runGeminiAppImageOptimized, mapSizeToAspectRatio, formatMessagesToPrompt, buildChatPrompt, compressImageIfNeeded, resolveGeminiCliEntry, createCitationStripper, createGemBridgeServer, clearCredentialEnvironment, resolveNativeThinkingLevel, computeToolsSignature, isPrematureActionNarration, isToolExecutionRefusal, hasIncompleteToolMarkup, parseToolCallsOutput, normalizeVolatileSystemPrompt, ensureNativeProviderContinuationPatch, createThreadReuseStore } from '../server.mjs';

test('resolves Hermes npm installation, configured executable and PATH symlinks', () => {
  const home = mkdtempSync(path.join(tmpdir(), 'bridge-resolve-'));
  try {
    const pkg = path.join(home, '.npm-global/lib/node_modules/gemini-app-cli');
    const entry = path.join(pkg, 'extensions/cli/cli.js');
    const customPkg = path.join(home, 'custom/node_modules/gemini-app-cli');
    const customEntry = path.join(customPkg, 'extensions/cli/cli.js');
    const bin = path.join(home, 'bin');
    mkdirSync(path.dirname(entry), {recursive:true}); mkdirSync(path.dirname(customEntry), {recursive:true}); mkdirSync(bin);
    writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({name:'gemini-app-cli'}));
    writeFileSync(path.join(customPkg, 'package.json'), JSON.stringify({name:'gemini-app-cli'}));
    writeFileSync(entry, 'export function runGeminiCli() {}\n');
    writeFileSync(customEntry, 'export function runGeminiCli() {}\n');
    symlinkSync(customEntry, path.join(bin, 'gemini-app'));
    assert.equal(resolveGeminiCliEntry({home,env:{PATH:''}}), realpathSync(entry));
    assert.equal(resolveGeminiCliEntry({home,env:{GEM_BRIDGE_CLI_PATH:path.join(bin,'gemini-app'),PATH:''}}), realpathSync(customEntry));
    assert.equal(resolveGeminiCliEntry({home,env:{GEMINI_APP_BIN:path.join(home,'missing'),PATH:bin}}), realpathSync(customEntry));
    assert.equal(resolveGeminiCliEntry({home,env:{GEMINI_APP_CLI_MODULE:customEntry,PATH:''}}), realpathSync(customEntry));
  } finally { rmSync(home, {recursive:true,force:true}); }
});

test('tool turns compact system messages and tool descriptions', () => {
  const tools = Array.from({length:22}, (_,i) => ({type:'function', function:{name:`tool_${i}`,description:'d'.repeat(3000),parameters:{type:'object',properties:{}}}}));
  const systemPrompt = `HEAD_RULES\n${'s'.repeat(32000)}\nTAIL_SOUL_RULES: run war-room-round`;
  const built = buildChatPrompt([{role:'system',content:systemPrompt},{role:'user',content:'latest'}], {tools});
  assert.ok(built.prompt.length < 36000);
  assert.ok(built.prompt.includes('[system/developer prompt truncated to fit bridge limit]'));
  assert.ok(built.prompt.includes('HEAD_RULES'));
  assert.ok(built.prompt.includes('TAIL_SOUL_RULES: run war-room-round'));
  assert.ok(built.prompt.includes('Follow all [SYSTEM]/[DEVELOPER] rules above'));
  assert.ok(!built.prompt.includes('d'.repeat(241)));
  assert.ok(built.prompt.includes('latest'));
  assert.ok(!built.prompt.includes('integration tools are deferred'));
});

test('tool search retains a bounded discovery catalog even after other tools', () => {
  const others = Array.from({length:120}, (_, i) => ({type:'function',function:{name:`tool_${i}`,description:'d'.repeat(1000),parameters:{type:'object',properties:{}}}}));
  const search = {type:'function',function:{name:'tool_search',description:'a'.repeat(879)+'\nnotion_search\n'+ 'b'.repeat(2500),parameters:{type:'object',properties:{queries:{type:'array',items:{type:'string'}}}}}};
  const result = buildChatPrompt([{role:'user',content:'test'}], {tools:[...others,search]});
  assert.ok(result.prompt.includes('\nnotion_search\n'));
  assert.ok(result.prompt.includes('queries?: array<string>'));
  assert.ok(result.prompt.includes('integration tools are deferred'));
  assert.ok(result.prompt.indexOf('tool_search(') < result.prompt.indexOf('tool_0('));
  assert.ok(!result.prompt.includes('d'.repeat(241)));
  assert.ok(result.prompt.length < 40000);
  search.function.description = 'a'.repeat(4500) + ' notion_search ' + 'b'.repeat(7000);
  const large = buildChatPrompt([{role:'user',content:'test'}], {tools:[...others,search]});
  assert.ok(large.prompt.includes('notion_search'));
  assert.ok(!large.prompt.includes('b'.repeat(1000)));
  assert.match(large.prompt, /b{400,}…/);
  assert.ok(large.prompt.length < 40000);
});

test('prompt budgeting preserves current tool output before older history', () => {
  const prompt = formatMessagesToPrompt([
    {role:'user',content:'old'.repeat(28000)},
    {role:'user',content:'latest'},
    {role:'assistant',tool_calls:[{id:'call',function:{name:'one',arguments:'{}'}}]},
    {role:'tool',tool_call_id:'call',content:'current'.repeat(2500)},
  ]);
  assert.ok(prompt.includes('latest'));
  assert.ok(prompt.includes('current'.repeat(2500)));
  assert.ok(!prompt.includes('old'.repeat(28000)));
});

test('startup removes credential variables while retaining runtime settings', () => {
  const env = { GEM_BRIDGE_API_KEY:'test', OPENAI_ACCESS_TOKEN:'test', GITHUB_TOKEN:'test', CODEX_HOME:'/tmp/codex', ANTIGRAVITY_COMMAND:'agy', HOME:'/tmp' };
  clearCredentialEnvironment(env);
  assert.deepEqual(env, { CODEX_HOME:'/tmp/codex', ANTIGRAVITY_COMMAND:'agy', HOME:'/tmp' });
});

const root = path.resolve('global/ai-connect/gem-app-bridge');
test('spawned Gemini receives only the allowed environment', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'bridge-env-'));
  try {
    const executable = path.join(dir, 'gemini');
    writeFileSync(executable, '#!/bin/sh\n[ "$HOME" = /test-home ] && [ -z "${OPENAI_API_KEY+x}" ] && [ -z "${GEM_BRIDGE_API_KEY+x}" ] && printf ok\n', { mode: 0o755 });
    assert.equal(await runGeminiAppAsk({ geminiAppBin: executable, prompt: '', env: { HOME: '/test-home', OPENAI_API_KEY: 'test', GEM_BRIDGE_API_KEY: 'test' } }), 'ok');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('in-process Gemini receives only the allowed environment', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'bridge-module-'));
  const previous = process.env.GEMINI_APP_CLI_MODULE;
  try {
    const module = path.join(dir, 'cli.mjs');
    writeFileSync(module, `export async function runGeminiCli(args, {env, stdout}) { stdout.write(env.HOME === '/test-home' && !('OPENAI_API_KEY' in env) && !('GEM_BRIDGE_API_KEY' in env) ? 'ok' : 'bad'); return 0; }`);
    process.env.GEMINI_APP_CLI_MODULE = module;
    let mode;
    assert.equal(await runGeminiAppAskOptimized({ prompt: '', env: { HOME: '/test-home', GEMINI_APP_CLI_MODULE:module, OPENAI_API_KEY: 'test', GEM_BRIDGE_API_KEY: 'test' }, onExecutionMode: value => { mode = value; } }), 'ok');
    assert.equal(mode, 'in_process');
  } finally {
    if (previous === undefined) delete process.env.GEMINI_APP_CLI_MODULE; else process.env.GEMINI_APP_CLI_MODULE = previous;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('rescues spawned tool_calls output when gemini-app exits non-zero', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'bridge-rescue-'));
  try {
    const executable = path.join(dir, 'gemini');
    writeFileSync(executable, '#!/bin/sh\nprintf "<tool_calls>[{\\"name\\":\\"bash\\",\\"arguments\\":{\\"command\\":\\"pwd\\"}}]</tool_calls>\\n"\nexit 1\n', { mode: 0o755 });
    const out = await runGeminiAppAsk({ geminiAppBin: executable, prompt: 'pwd', stream: true });
    assert.match(out, /<tool_calls>/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('tool catalog includes enum values for parameters', () => {
  const built = buildChatPrompt(
    [{ role: 'user', content: 'run' }],
    { tools: [{ type: 'function', function: { name: 'run', description: 'Run mode', parameters: { type: 'object', properties: { mode: { type: 'string', enum: ['read', 'write'] } }, required: ['mode'] } } }] }
  );
  assert.ok(built.prompt.includes('mode: enum("read"|"write")'));
});

test('old user turns are evicted and tool system instructions retain their length', () => {
  const prompt = formatMessagesToPrompt([{role:'system', content:'s'.repeat(3000)}, {role:'user', content:'x'.repeat(85000)}, {role:'user', content:'latest'}], {trimOversizedSystem:false});
  assert.ok(prompt.includes('s'.repeat(3000)));
  assert.ok(prompt.includes('latest'));
  assert.ok(!prompt.includes('x'.repeat(85000)));
});

test('citation markers are removed at every chunk boundary', () => {
  for (const marker of ['[span_12](start_span)', '[span_12](end_span)']) {
    for (let i = 1; i < marker.length; i++) {
      const stripper = createCitationStripper();
      assert.equal(stripper.push('before' + marker.slice(0, i)) + stripper.push(marker.slice(i) + 'after') + stripper.flush(), 'beforeafter');
    }
  }
});

test('null bodies and streamed/buffered errors are handled', async () => {
  let answer = 'ordinary'; let fallbackCalls = 0;
  const key = 'test-key-12345678';
  const server = createGemBridgeServer({apiKey:key, models:['gemini-hydrogen','gemini-neon'], bufferStream: true, askFn: async ({onDelta}) => { if (answer === 'error') { onDelta?.('partial'); throw Error('failure'); } return answer; }, fallbackFn: async () => { fallbackCalls++; return {mode:'fallback_codex', completion:{choices:[{message:{content:null,tool_calls:[{id:'call-test',type:'function',function:{name:'one',arguments:'{}'}}]},finish_reason:'tool_calls'}]}}; }});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const send = async (body) => fetch(`http://127.0.0.1:${server.address().port}/v1/chat/completions`, {method:'POST', headers:{authorization:`Bearer ${key}`, 'content-type':'application/json'}, body:JSON.stringify(body)});
  const base = {model:'gemini-hydrogen', messages:[{role:'user',content:'test'}], tools:[{type:'function',function:{name:'one'}},{type:'function',function:{name:'two'}}]};
  try {
    assert.equal((await send(null)).status, 400);
    answer = 'error'; const response = await send({...base, model:'gemini-neon', tools:undefined, stream:true}); assert.equal(response.status, 502); assert.doesNotMatch(await response.text(), /partial/);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('required or named tool choice falls back for plain answers in JSON and SSE', async () => {
  const key = 'test-key-12345678';
  let calls = 0;
  let fail = false;
  let answer = 'ordinary';
  const server = createGemBridgeServer({
    apiKey: key, models: ['gemini-hydrogen'], askFn: async () => answer,
    fallbackFn: async () => {
      calls++;
      if (fail) throw new Error('simulated failure');
      return {mode:'fallback_codex', completion:{choices:[{message:{role:'assistant',content:null,tool_calls:[{id:'call-test',type:'function',function:{name:'one',arguments:'{}'}}]},finish_reason:'tool_calls'}]}};
    },
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = {model:'gemini-hydrogen', messages:[{role:'user',content:'test'}], tools:[{type:'function',function:{name:'one'}}]};
    for (const stream of [false, true]) {
      for (const choice of ['required', {type:'function',function:{name:'one'}}, {type:'function',name:'one'}]) {
        for (const text of ['ordinary', '["ordinary"]']) {
          answer = text;
          const before = calls;
          const response = await fetch(`http://127.0.0.1:${server.address().port}/v1/chat/completions`, {method:'POST',headers:{authorization:`Bearer ${key}`,'content-type':'application/json'},body:JSON.stringify({...base,stream,tool_choice:choice})});
          assert.equal(response.status, 200);
          const result = await response.text();
          assert.match(result, /tool_calls/);
          assert.equal(calls, before + 1);
        }
      }
      fail = true;
      const response = await fetch(`http://127.0.0.1:${server.address().port}/v1/chat/completions`, {method:'POST',headers:{authorization:`Bearer ${key}`,'content-type':'application/json'},body:JSON.stringify({...base,stream,tool_choice:'required'})});
      assert.equal(response.status, 502);
      fail = false;
    }
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('in-process provider failure returns an error without a duplicate spawn', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'bridge-retry-'));
  try {
    const module = path.join(dir, 'cli.mjs');
    const executable = path.join(dir, 'gemini');
    writeFileSync(module, "export async function runGeminiCli(args, {stdout}) { stdout.write('discard'); return 1; }");
    writeFileSync(executable, "#!/bin/sh\nprintf 'replacement'\n", {mode:0o755});
    const runner = `import {runGeminiAppAskOptimized} from ${JSON.stringify(new URL('../server.mjs', import.meta.url).href)}; let chunks=''; let modes=[]; try { await runGeminiAppAskOptimized({prompt:'test',stream:true,bufferDeltas:true,geminiAppBin:${JSON.stringify(executable)},onDelta:d=>chunks+=d,onExecutionMode:m=>modes.push(m)}); process.exit(1); } catch { if(chunks!==''||modes.join(',')!=='in_process') process.exit(1); }`;
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', runner], {env:{...process.env, GEMINI_APP_CLI_MODULE:module}, encoding:'utf8'});
    assert.equal(run.status, 0, run.stderr);
  } finally { rmSync(dir, {recursive:true, force:true}); }
});

test('an unavailable in-process entry can still use the executable', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'bridge-module-fallback-'));
  try {
    const module = path.join(dir, 'cli.mjs');
    const executable = path.join(dir, 'gemini');
    writeFileSync(module, 'export const missing = true;');
    writeFileSync(executable, "#!/bin/sh\nprintf 'replacement'\n", {mode:0o755});
    const runner = `import {runGeminiAppAskOptimized} from ${JSON.stringify(new URL('../server.mjs', import.meta.url).href)}; const modes=[]; const result=await runGeminiAppAskOptimized({prompt:'test',geminiAppBin:${JSON.stringify(executable)},onExecutionMode:m=>modes.push(m)}); if(result!=='replacement'||modes.join(',')!=='in_process,spawn') process.exit(1);`;
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', runner], {env:{...process.env, GEMINI_APP_CLI_MODULE:module}, encoding:'utf8'});
    assert.equal(run.status, 0, run.stderr);
  } finally { rmSync(dir, {recursive:true, force:true}); }
});

test('bounds concurrent requests to maxConcurrent (default 2)', async () => {
  const key = 'test-key-12345678';
  let active = 0;
  let maxSeen = 0;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    maxConcurrent: 2,
    askFn: async () => {
      active += 1;
      maxSeen = Math.max(maxSeen, active);
      await new Promise((r) => setTimeout(r, 40));
      active -= 1;
      return '<tool_calls>[{"name":"one","arguments":{}}]</tool_calls>';
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const body = JSON.stringify({ model: 'gemini-hydrogen', messages: [{ role: 'user', content: 'hi' }], tools: [{ type: 'function', function: { name: 'one' } }] });
    const responses = await Promise.all([1, 2, 3].map(() => fetch(url, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body })));
    for (const res of responses) assert.equal(res.status, 200);
    assert.equal(maxSeen, 2);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('passes low thinking by default on tool and non-tool turns and forwards --thinking to CLI', async () => {
  const key = 'test-key-12345678';
  const seen = [];
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async ({ thinking, prompt }) => {
      seen.push({ thinking, hasTools: prompt.includes('[AVAILABLE TOOLS') });
      return prompt.includes('[AVAILABLE TOOLS') ? '<tool_calls>[{"name":"one","arguments":{}}]</tool_calls>' : 'ok';
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const r1 = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'gemini-hydrogen', messages: [{ role: 'user', content: 'hi' }], tools: [{ type: 'function', function: { name: 'one' } }] }),
    });
    assert.equal(r1.status, 200);
    const r2 = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'gemini-hydrogen', messages: [{ role: 'user', content: 'hi' }] }),
    });
    assert.equal(r2.status, 200);
    assert.deepEqual(seen, [
      { thinking: 'low', hasTools: true },
      { thinking: 'low', hasTools: false },
    ]);
  } finally { await new Promise((resolve) => server.close(resolve)); }

  const dir = mkdtempSync(path.join(tmpdir(), 'bridge-thinking-'));
  try {
    const executable = path.join(dir, 'gemini');
    writeFileSync(executable, '#!/bin/sh\nprintf "%s" "$*"\n', { mode: 0o755 });
    const out = await runGeminiAppAsk({ geminiAppBin: executable, prompt: 'hi', thinking: 'low' });
    assert.match(out, /--thinking low/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('aborts in-flight ask when client disconnects and maps context overflow to 413', async () => {
  const key = 'test-key-12345678';
  let abortedSeen = false;
  let mode = 'hang';
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: ({ signal }) => new Promise((_resolve, reject) => {
      if (mode === 'overflow') {
        reject(new Error('Prompt too long: exceeds context limit'));
        return;
      }
      signal?.addEventListener('abort', () => {
        abortedSeen = true;
        reject(Object.assign(new Error('Request aborted'), { name: 'AbortError', code: 'ABORT_ERR' }));
      }, { once: true });
    }),
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const ac = new AbortController();
    setTimeout(() => ac.abort(), 30);
    await assert.rejects(() => fetch(url, {
      method: 'POST',
      signal: ac.signal,
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'gemini-hydrogen', messages: [{ role: 'user', content: 'hi' }], stream: true }),
    }));
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(abortedSeen, true);

    mode = 'overflow';
    const res = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'gemini-hydrogen', messages: [{ role: 'user', content: 'hi' }], stream: true }),
    });
    assert.equal(res.status, 413);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('strips base64 image payloads from tool results and falls back on upstream NATIVE_TURN_TIMEOUT', async () => {
  const b64 = 'A'.repeat(400);
  const prompt = formatMessagesToPrompt([
    { role: 'user', content: 'inspect' },
    { role: 'tool', tool_call_id: 'c1', name: 'figcraft_screenshot', content: `{"image":"data:image/png;base64,${b64}"}` },
  ]);
  assert.ok(prompt.includes('[base64 image omitted]'));
  assert.ok(!prompt.includes(b64));

  const key = 'test-key-12345678';
  let fallbackCalls = 0;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async () => {
      throw new Error('gemini-app in-process call failed (exit 1): Error: [NATIVE_TURN_TIMEOUT] Native response failed verification');
    },
    fallbackFn: async () => {
      fallbackCalls += 1;
      return {
        mode: 'fallback_codex',
        completion: {
          choices: [{
            message: { role: 'assistant', content: 'recovered via fallback' },
            finish_reason: 'stop',
          }],
        },
      };
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    for (const stream of [false, true]) {
      const res = await fetch(url, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-hydrogen',
          stream,
          messages: [{ role: 'user', content: 'hi' }],
          tools: [{ type: 'function', function: { name: 'one' } }],
        }),
      });
      assert.equal(res.status, 200);
      assert.match(await res.text(), /recovered via fallback/);
    }
    assert.equal(fallbackCalls, 2);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('tolerates empty string tool arguments and retries new refusal phrasings', async () => {
  const key = 'test-key-12345678';
  let calls = 0;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async () => {
      calls += 1;
      if (calls === 1) return "Tool calls aren't available on this turn — the host/bridge didn't enable tool execution.";
      return '<tool_calls>[{"name":"one","arguments":""}]</tool_calls>';
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/v1/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        messages: [{ role: 'user', content: 'hi' }],
        tools: [{ type: 'function', function: { name: 'one' } }],
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(calls, 2);
    assert.equal(data.choices[0].finish_reason, 'tool_calls');
    assert.equal(data.choices[0].message.tool_calls[0].function.arguments, '{}');
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('clearCredentialEnvironment preserves non-secret socket/path vars while removing secrets', () => {
  const env = {
    GEM_BRIDGE_API_KEY: 'secret',
    MUSE_BRIDGE_API_KEY: 'secret',
    SSH_AUTH_SOCK: '/tmp/ssh-agent.sock',
    MUSE_CREDENTIALS_DIR: '/home/ubuntu/.local/state/muse-gateway',
    HOME: '/tmp',
  };
  clearCredentialEnvironment(env);
  assert.deepEqual(env, {
    SSH_AUTH_SOCK: '/tmp/ssh-agent.sock',
    MUSE_CREDENTIALS_DIR: '/home/ubuntu/.local/state/muse-gateway',
    HOME: '/tmp',
  });
});

test('in-process Gemini aborts immediately even if runGeminiCli ignores signal', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'bridge-inproc-abort-'));
  const previous = process.env.GEMINI_APP_CLI_MODULE;
  try {
    const mod = path.join(dir, 'cli.mjs');
    writeFileSync(mod, 'export async function runGeminiCli() { await new Promise(() => {}); return 0; }\n');
    process.env.GEMINI_APP_CLI_MODULE = mod;
    const ac = new AbortController();
    setTimeout(() => ac.abort(), 30);
    const started = Date.now();
    await assert.rejects(
      () => runGeminiAppAskOptimized({ prompt: 'hi', signal: ac.signal, env: { HOME: '/tmp', GEMINI_APP_CLI_MODULE: mod } }),
      /Request aborted/,
    );
    assert.ok(Date.now() - started < 1000);
  } finally {
    if (previous === undefined) delete process.env.GEMINI_APP_CLI_MODULE; else process.env.GEMINI_APP_CLI_MODULE = previous;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('fallback supports flat OpenAI function tool schemas', () => {
  const flatBody = { tools: [{ type: 'function', name: 'bash', description: 'Run cmd', parameters: { type: 'object', properties: {} } }] };
  const codex = normalizeResponsesResult({ output: [{ type: 'function_call', name: 'bash', arguments: '{}' }] }, flatBody);
  assert.equal(codex.choices[0].message.tool_calls[0].function.name, 'bash');
  const agy = parseAgyTools('<tool_calls>[{"name":"bash","arguments":{}}]</tool_calls>', flatBody);
  assert.equal(agy[0].function.name, 'bash');
});

test('buildChatPrompt extracts OpenAI image_url / input_image parts and forwards -i temp files with cleanup', async () => {
  const pngBytes = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  const dataUrl = `data:image/png;base64,${pngBytes.toString('base64')}`;
  const built = buildChatPrompt([
    {
      role: 'user',
      content: [
        { type: 'text', text: 'what is this' },
        { type: 'image_url', image_url: { url: dataUrl } },
        { type: 'input_image', image_url: dataUrl },
      ],
    },
  ]);
  assert.equal(built.images.length, 2);
  assert.equal(built.images[0].mimeType, 'image/png');
  assert.deepEqual(built.images[0].data, pngBytes);
  assert.ok(built.prompt.includes('[Attached image: image-1.png]'));
  assert.ok(built.prompt.includes('what is this'));

  // Image-only user turn is allowed without text
  const imageOnly = buildChatPrompt([{ role: 'user', content: [{ type: 'image_url', image_url: { url: dataUrl } }] }]);
  assert.equal(imageOnly.images.length, 1);
  assert.ok(imageOnly.prompt.includes('[Attached image: image-1.png]'));

  // Spawned gemini-app receives -i <tmpfile> and temp file is deleted after exit
  const dir = mkdtempSync(path.join(tmpdir(), 'bridge-img-spawn-'));
  try {
    const bin = path.join(dir, 'gemini');
    const seenPathFile = path.join(dir, 'seen.txt');
    writeFileSync(
      bin,
      `#!/bin/sh\nwhile [ $# -gt 0 ]; do if [ "$1" = "-i" ]; then shift; [ -f "$1" ] && printf "%s\\n" "$1" >> ${JSON.stringify(seenPathFile)}; fi; shift; done\nprintf "saw image"\n`,
      { mode: 0o755 },
    );
    const out = await runGeminiAppAsk({ geminiAppBin: bin, prompt: 'what is this', images: [built.images[0]] });
    assert.equal(out, 'saw image');
    const seenPath = readFileSync(seenPathFile, 'utf8').trim();
    assert.ok(seenPath.endsWith('image-1.png'));
    assert.throws(() => readFileSync(seenPath));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // HTTP bridge passes extracted images to askFn
  const key = 'test-key-12345678';
  let capturedImages = null;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async ({ images }) => {
      capturedImages = images;
      return 'looks like a screenshot';
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/v1/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: dataUrl } }, { type: 'text', text: 'what is this' }] }],
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.choices[0].message.content, 'looks like a screenshot');
    assert.equal(capturedImages.length, 1);
    assert.deepEqual(capturedImages[0].data, pngBytes);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('keeps recent turn images on text-only follow-ups, prefers latest turn images, and ages out stale images', async () => {
  const pngA = Buffer.from('89504e470d0a1a0a0000000d49484452aa', 'hex');
  const pngB = Buffer.from('89504e470d0a1a0a0000000d49484452bb', 'hex');
  const urlA = `data:image/png;base64,${pngA.toString('base64')}`;
  const urlB = `data:image/png;base64,${pngB.toString('base64')}`;

  // New image on latest turn replaces earlier turn's image
  const built = buildChatPrompt([
    { role: 'user', content: [{ type: 'image_url', image_url: { url: urlA } }] },
    { role: 'assistant', content: 'That is screenshot A.' },
    { role: 'user', content: [{ type: 'image_url', image_url: { url: urlB } }, { type: 'text', text: 'now read B' }] },
  ]);
  assert.equal(built.images.length, 1);
  assert.deepEqual(built.images[0].data, pngB);
  assert.ok(built.prompt.includes('[earlier attached image omitted]'));
  assert.ok(built.prompt.includes('[Attached image: image-1.png]'));

  // Text-only follow-up re-attaches the most recent earlier image so gem-app / muse-app can re-read it
  const followUpTextOnly = buildChatPrompt([
    { role: 'user', content: [{ type: 'image_url', image_url: { url: urlA } }, { type: 'text', text: 'what app is this' }] },
    { role: 'assistant', content: 'Guessing.' },
    { role: 'user', content: 'really? look closer' },
    { role: 'assistant', content: 'Let me check.' },
    { role: 'user', content: 'no i want to know what app' },
  ]);
  assert.equal(followUpTextOnly.images.length, 1);
  assert.deepEqual(followUpTextOnly.images[0].data, pngA);
  assert.ok(followUpTextOnly.prompt.includes('[Attached image: image-1.png]'));

  // Images older than the lookback window (default 5 user turns) are omitted
  const staleChat = buildChatPrompt([
    { role: 'user', content: [{ type: 'image_url', image_url: { url: urlA } }] },
    { role: 'assistant', content: 'ok' },
    { role: 'user', content: 'turn 2' },
    { role: 'user', content: 'turn 3' },
    { role: 'user', content: 'turn 4' },
    { role: 'user', content: 'turn 5' },
    { role: 'user', content: 'turn 6' },
    { role: 'user', content: 'turn 7' },
  ]);
  assert.equal(staleChat.images.length, 0);
  assert.ok(staleChat.prompt.includes('[earlier attached image omitted]'));

  // Fallback also receives stripped older turn images when latest turn has a newer image
  const key = 'test-key-12345678';
  let fallbackBodySeen = null;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async () => { throw new Error('Error: [NATIVE_QUOTA_INSUFFICIENT] Native response failed verification'); },
    fallbackFn: async (body) => {
      fallbackBodySeen = body;
      return {
        mode: 'fallback_codex',
        completion: { choices: [{ message: { role: 'assistant', content: 'ok' }, finish_reason: 'stop' }] },
      };
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/v1/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        messages: [
          { role: 'user', content: [{ type: 'image_url', image_url: { url: urlA } }, { type: 'text', text: 'turn 1' }] },
          { role: 'assistant', content: 'reply 1' },
          { role: 'user', content: [{ type: 'image_url', image_url: { url: urlB } }, { type: 'text', text: 'turn 2' }] },
        ],
      }),
    });
    assert.equal(res.status, 200);
    assert.equal(fallbackBodySeen.messages[0].content[0].type, 'text');
    assert.equal(fallbackBodySeen.messages[0].content[0].text, '[earlier attached image omitted]');
    assert.equal(fallbackBodySeen.messages[2].content[0].type, 'image_url');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('quota cooldown circuit breaker short-circuits straight to fallback after NATIVE_QUOTA_INSUFFICIENT', async () => {
  const key = 'test-key-12345678';
  let askCalls = 0;
  let fallbackCalls = 0;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    quotaCooldownMs: 60_000,
    askFn: async () => {
      askCalls += 1;
      throw new Error('gemini-app in-process call failed (exit 1): Error: [NATIVE_QUOTA_INSUFFICIENT] Native response failed verification');
    },
    fallbackFn: async () => {
      fallbackCalls += 1;
      return {
        mode: 'fallback_codex',
        completion: { choices: [{ message: { role: 'assistant', content: `fallback-${fallbackCalls}` }, finish_reason: 'stop' }] },
      };
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const r1 = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'gemini-hydrogen', stream: true, messages: [{ role: 'user', content: 'first' }] }),
    });
    assert.equal(r1.status, 200);
    assert.match(await r1.text(), /fallback-1/);

    const r2 = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'gemini-hydrogen', stream: true, messages: [{ role: 'user', content: 'second' }] }),
    });
    assert.equal(r2.status, 200);
    assert.match(await r2.text(), /fallback-2/);

    const r3 = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'gemini-hydrogen', stream: false, messages: [{ role: 'user', content: 'third' }] }),
    });
    assert.equal(r3.status, 200);
    const j3 = await r3.json();
    assert.equal(j3.choices[0].message.content, 'fallback-3');

    assert.equal(askCalls, 2);
    assert.equal(fallbackCalls, 3);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('compressImageIfNeeded leaves small images, GIFs, and uncompressible bytes untouched', async () => {
  const small = { filename: 'image-1.png', mimeType: 'image/png', data: Buffer.alloc(1024, 1) };
  assert.equal(await compressImageIfNeeded(small), small);
  const gif = { filename: 'image-2.gif', mimeType: 'image/gif', data: Buffer.alloc(300 * 1024, 1) };
  assert.equal(await compressImageIfNeeded(gif), gif);
  const invalidLarge = { filename: 'image-3.png', mimeType: 'image/png', data: Buffer.alloc(250 * 1024, 0) };
  assert.equal(await compressImageIfNeeded(invalidLarge), invalidLarge);
});

test('mapSizeToAspectRatio maps OpenAI sizes and validates explicit aspect_ratio', () => {
  assert.equal(mapSizeToAspectRatio('1024x1024'), '1:1');
  assert.equal(mapSizeToAspectRatio('1792x1024'), '16:9');
  assert.equal(mapSizeToAspectRatio('1024x1792'), '9:16');
  assert.equal(mapSizeToAspectRatio('1536x1024'), '3:2');
  assert.equal(mapSizeToAspectRatio('auto'), undefined);
  assert.equal(mapSizeToAspectRatio('1024x1024', '21:9'), '21:9');
  assert.throws(() => mapSizeToAspectRatio(undefined, '7:5'), /Unsupported aspect_ratio/);
  assert.throws(() => mapSizeToAspectRatio('wide'), /Unsupported size/);
});

test('runGeminiAppImageOptimized streams raw bytes via --output - in-process and falls back to spawn', async () => {
  const jpgBytes = Buffer.from('ffd8ffe000104a4649460001', 'hex');
  const pngOut = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  const pngRef = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  const dir = mkdtempSync(path.join(tmpdir(), 'bridge-imggen-'));
  const previous = process.env.GEMINI_APP_CLI_MODULE;
  try {
    const mod = path.join(dir, 'cli.mjs');
    writeFileSync(
      mod,
      `import fs from 'node:fs';
export async function runGeminiCli(args, { stdin, stdout }) {
  let outPath = '';
  let refPath = '';
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--output') outPath = args[i + 1];
    if (args[i] === '-r') refPath = args[i + 1];
  }
  let prompt = '';
  for await (const c of stdin) prompt += c.toString();
  if (outPath !== '-' || !prompt.includes('red panda') || !refPath || !fs.existsSync(refPath)) return 1;
  stdout.write(Buffer.from('${jpgBytes.toString('hex')}', 'hex'));
  return 0;
}
`,
    );
    process.env.GEMINI_APP_CLI_MODULE = mod;
    let mode = '';
    const res = await runGeminiAppImageOptimized({
      prompt: 'red panda coding',
      aspectRatio: '16:9',
      referenceImages: [{ filename: 'ref.png', mimeType: 'image/png', data: pngRef }],
      env: { HOME: '/tmp', GEMINI_APP_CLI_MODULE: mod },
      onExecutionMode: (m) => { mode = m; },
    });
    assert.equal(mode, 'in_process');
    assert.deepEqual(res.data, jpgBytes);
    assert.equal(res.mimeType, 'image/jpeg');
    assert.equal(res.model, 'nano-banana');

    // Spawn fallback check (-o - raw PNG bytes)
    const bin = path.join(dir, 'gemini');
    writeFileSync(
      bin,
      `#!/bin/sh
out=""
while [ $# -gt 0 ]; do if [ "$1" = "-o" ]; then shift; out="$1"; fi; shift; done
[ "$out" = "-" ] || exit 2
printf '\\211PNG\\r\\n\\032\\n\\000\\000\\000\\rIHDR'
`,
      { mode: 0o755 },
    );
    const spawned = await runGeminiAppImage({ geminiAppBin: bin, prompt: 'compass icon' });
    assert.equal(spawned.mimeType, 'image/png');
    assert.deepEqual(spawned.data, pngOut);
  } finally {
    if (previous === undefined) delete process.env.GEMINI_APP_CLI_MODULE; else process.env.GEMINI_APP_CLI_MODULE = previous;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('POST /v1/images/generations returns b64_json and validates inputs', async () => {
  const key = 'test-key-12345678';
  const fakeOut = Buffer.from('ffd8ffe000104a4649460001', 'hex');
  const refPng = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  const refDataUrl = `data:image/png;base64,${refPng.toString('base64')}`;
  let captured = null;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    imageGenFn: async (opts) => {
      captured = opts;
      return { data: fakeOut, mimeType: 'image/jpeg', width: 1344, height: 768, model: 'nano-banana' };
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/v1/images/generations`;
  const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };
  try {
    const okRes = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        prompt: 'minimalist compass app icon',
        size: '1792x1024',
        reference_images: [refDataUrl],
      }),
    });
    assert.equal(okRes.status, 200);
    const body = await okRes.json();
    assert.equal(body.data.length, 1);
    assert.equal(body.data[0].b64_json, fakeOut.toString('base64'));
    assert.equal(body.data[0].mime_type, 'image/jpeg');
    assert.equal(body.data[0].width, 1344);
    assert.equal(captured.model, 'nano-banana');
    assert.equal(captured.aspectRatio, '16:9');
    assert.equal(captured.referenceImages.length, 1);

    // Validation rejections
    assert.equal((await fetch(url, { method: 'POST', headers, body: JSON.stringify({ prompt: '' }) })).status, 400);
    assert.equal((await fetch(url, { method: 'POST', headers, body: JSON.stringify({ prompt: 'a', n: 2 }) })).status, 400);
    assert.equal((await fetch(url, { method: 'POST', headers, body: JSON.stringify({ prompt: 'a', response_format: 'url' }) })).status, 400);
    assert.equal((await fetch(url, { method: 'POST', headers, body: JSON.stringify({ prompt: 'a', model: 'dall-e-3' }) })).status, 400);
    assert.equal((await fetch(url, { method: 'POST', headers, body: JSON.stringify({ prompt: 'a', aspect_ratio: '99:1' }) })).status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Desktop App parity: bridge walks neon -> hydrogen -> auto and isolates per-model quota cooldown', async () => {
  const key = 'test-key-12345678';
  const calls = [];
  let allowAuto = true;
  let fallbackCalls = 0;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-neon', 'gemini-hydrogen'],
    quotaCooldownMs: 60_000,
    askFn: async ({ model, thinking }) => {
      calls.push({ model, thinking: thinking ?? null });
      if (model === 'gemini-auto' && allowAuto) return 'auto-reply';
      throw new Error('gemini-app in-process call failed (exit 1): Error: [NATIVE_QUOTA_INSUFFICIENT] Native response failed verification');
    },
    fallbackFn: async () => {
      fallbackCalls += 1;
      return {
        mode: 'fallback_agy',
        completion: { choices: [{ message: { role: 'assistant', content: `fallback-${fallbackCalls}` }, finish_reason: 'stop' }] },
      };
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };

    // 1. gemini-neon walks neon -> hydrogen -> auto on NATIVE_QUOTA_INSUFFICIENT before ever falling back
    const rNeonOk = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model: 'gemini-neon', stream: false, messages: [{ role: 'user', content: 'neon hi' }] }),
    });
    assert.equal(rNeonOk.status, 200);
    assert.equal((await rNeonOk.json()).choices[0].message.content, 'auto-reply');
    assert.equal(fallbackCalls, 0);
    assert.deepEqual(calls, [
      { model: 'gemini-neon', thinking: 'low' },
      { model: 'gemini-hydrogen', thinking: 'low' },
      { model: 'gemini-auto', thinking: null },
    ]);

    // 2. When even gemini-auto fails for neon, neon activates its own cooldown and falls back;
    //    gemini-hydrogen is NOT blocked by neon's cooldown and still succeeds when auto is available.
    calls.length = 0;
    allowAuto = false;
    const rNeonFail = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model: 'gemini-neon', stream: false, messages: [{ role: 'user', content: 'neon fail' }] }),
    });
    assert.equal(rNeonFail.status, 200);
    assert.equal((await rNeonFail.json()).choices[0].message.content, 'fallback-1');
    assert.equal(fallbackCalls, 1);

    // Step 2 skipped already-blocked neon & hydrogen and only retried auto before falling back
    assert.deepEqual(calls, [
      { model: 'gemini-auto', thinking: null },
    ]);

    calls.length = 0;
    allowAuto = true;
    const rHydro = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model: 'gemini-hydrogen', stream: false, messages: [{ role: 'user', content: 'hydro hi' }] }),
    });
    assert.equal(rHydro.status, 200);
    // Both hydrogen and auto already returned NATIVE_QUOTA_INSUFFICIENT, so per-model cooldown fast-paths to fallback without re-hitting upstream
    assert.equal((await rHydro.json()).choices[0].message.content, 'fallback-2');
    assert.equal(fallbackCalls, 2);
    assert.deepEqual(calls, []);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Desktop App thread reuse: follow-ups after huge deep research send only delta with continuation handle', async () => {
  const key = 'test-key-12345678';
  const observed = [];
  const hugeResearch = 'DEEP_RESEARCH_REPORT ' + 'x'.repeat(25_000);
  let turn = 0;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async ({ model, prompt, continuation, captureContinuation, onContinuationHandle }) => {
      turn += 1;
      observed.push({
        model,
        promptLen: prompt.length,
        hasHuge: prompt.includes('DEEP_RESEARCH_REPORT'),
        hasOk: prompt.includes('ok thanks'),
        continuationConvId: continuation?.conversationId ?? null,
        captureContinuation: Boolean(captureContinuation),
      });
      onContinuationHandle?.({
        conversationId: 'conv-desktop-1',
        bytes: Buffer.from(`handle-v${turn}`),
      });
      if (turn === 1) return hugeResearch;
      return `reply-${turn}`;
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };

    // Turn 1: initial request -> fresh thread, captures continuation handle
    const r1 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [
          { role: 'system', content: 'You are helpful.' },
          { role: 'user', content: 'Run deep research on X.' },
        ],
      }),
    });
    assert.equal(r1.status, 200);
    const body1 = await r1.json();
    assert.equal(body1.choices[0].message.content, hugeResearch);
    assert.equal(observed[0].continuationConvId, null);
    assert.equal(observed[0].captureContinuation, true);

    // Turn 2: simple follow-up after huge deep research -> sends ONLY delta, NOT hugeResearch!
    const r2 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [
          { role: 'system', content: 'You are helpful.' },
          { role: 'user', content: 'Run deep research on X.' },
          { role: 'assistant', content: hugeResearch },
          { role: 'user', content: 'ok thanks' },
        ],
      }),
    });
    assert.equal(r2.status, 200);
    assert.equal((await r2.json()).choices[0].message.content, 'reply-2');
    assert.equal(observed[1].continuationConvId, 'conv-desktop-1');
    assert.equal(observed[1].hasHuge, false);
    assert.equal(observed[1].hasOk, true);
    assert.ok(observed[1].promptLen < 200, `Expected tiny delta prompt, got ${observed[1].promptLen}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Desktop App thread reuse: stale continuation handle evicts and retries cleanly with full prompt', async () => {
  const key = 'test-key-12345678';
  const calls = [];
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async ({ prompt, continuation, onContinuationHandle }) => {
      calls.push({ continued: Boolean(continuation), prompt });
      if (continuation) {
        const err = new Error('gemini-app in-process call failed (exit 1): Error: [CONTINUATION_STALE_HANDLE] stale');
        err.code = 'CONTINUATION_STALE_HANDLE';
        throw err;
      }
      onContinuationHandle?.({
        conversationId: 'conv-fresh-2',
        bytes: Buffer.from('fresh-handle'),
      });
      return calls.length === 1 ? 'first-answer' : 'recovered-answer';
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };

    const r1 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [{ role: 'user', content: 'turn one' }],
      }),
    });
    assert.equal(r1.status, 200);

    const r2 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [
          { role: 'user', content: 'turn one' },
          { role: 'assistant', content: 'first-answer' },
          { role: 'user', content: 'turn two' },
        ],
      }),
    });
    assert.equal(r2.status, 200);
    assert.equal((await r2.json()).choices[0].message.content, 'recovered-answer');
    assert.equal(calls.length, 3);
    assert.equal(calls[1].continued, true);
    assert.equal(calls[2].continued, false);
    assert.match(calls[2].prompt, /turn one/);
    assert.match(calls[2].prompt, /turn two/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('resolveNativeThinkingLevel maps string/number levels to native integers and omits gemini-auto', () => {
  assert.equal(resolveNativeThinkingLevel(undefined, 'gemini-hydrogen'), undefined);
  assert.equal(resolveNativeThinkingLevel('', 'gemini-hydrogen'), undefined);
  assert.equal(resolveNativeThinkingLevel('off', 'gemini-hydrogen'), 0);
  assert.equal(resolveNativeThinkingLevel('none', 'gemini-hydrogen'), 0);
  assert.equal(resolveNativeThinkingLevel('minimal', 'gemini-hydrogen'), 0);
  assert.equal(resolveNativeThinkingLevel(0, 'gemini-hydrogen'), 0);
  assert.equal(resolveNativeThinkingLevel('low', 'gemini-hydrogen'), 1);
  assert.equal(resolveNativeThinkingLevel('1', 'gemini-hydrogen'), 1);
  assert.equal(resolveNativeThinkingLevel('medium', 'gemini-hydrogen'), 2);
  assert.equal(resolveNativeThinkingLevel('high', 'gemini-hydrogen'), 2);
  assert.equal(resolveNativeThinkingLevel(2, 'gemini-hydrogen'), 2);
  assert.equal(resolveNativeThinkingLevel('xhigh', 'gemini-hydrogen'), 4);
  assert.equal(resolveNativeThinkingLevel(4, 'gemini-hydrogen'), 4);
  assert.equal(resolveNativeThinkingLevel(3, 'gemini-hydrogen'), undefined);
  assert.equal(resolveNativeThinkingLevel('bogus', 'gemini-hydrogen'), undefined);
  assert.equal(resolveNativeThinkingLevel('low', 'gemini-auto'), undefined);
  assert.equal(resolveNativeThinkingLevel(2, 'gemini-auto'), undefined);
});

test('computeToolsSignature is independent of tool array ordering', () => {
  const toolA = { type: 'function', function: { name: 'alpha_tool', parameters: { type: 'object', properties: { a: { type: 'string' } } } } };
  const toolB = { type: 'function', function: { name: 'beta_tool', parameters: { type: 'object', properties: { b: { type: 'number' } } } } };
  assert.equal(computeToolsSignature([toolA, toolB]), computeToolsSignature([toolB, toolA]));
  assert.notEqual(computeToolsSignature([toolA]), computeToolsSignature([toolB]));
});

test('Desktop App thread reuse: survives dynamic system prompt drift between turns', async () => {
  const key = 'test-key-12345678';
  const observed = [];
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async ({ prompt, continuation, onContinuationHandle }) => {
      observed.push({ continued: Boolean(continuation), prompt });
      onContinuationHandle?.({
        conversationId: 'conv-sys-drift',
        bytes: Buffer.from('handle-sys-drift'),
      });
      return observed.length === 1 ? 'noted-code-99' : 'recalled-code-99';
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };
    const r1 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [
          { role: 'system', content: 'Current time: 2026-12-15T19:00:00Z' },
          { role: 'user', content: 'Remember CODE-99' },
        ],
      }),
    });
    assert.equal(r1.status, 200);

    const r2 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [
          { role: 'system', content: 'Current time: 2026-12-15T19:05:30Z' },
          { role: 'user', content: 'Remember CODE-99' },
          { role: 'assistant', content: 'noted-code-99' },
          { role: 'user', content: 'What was the code?' },
        ],
      }),
    });
    assert.equal(r2.status, 200);
    assert.equal((await r2.json()).choices[0].message.content, 'recalled-code-99');
    assert.equal(observed.length, 2);
    assert.equal(observed[0].continued, false);
    assert.equal(observed[1].continued, true);
    assert.doesNotMatch(observed[1].prompt, /CODE-99/);
    assert.match(observed[1].prompt, /What was the code/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Desktop App thread reuse: continuation timeout falls back immediately without retrying full prompt', async () => {
  const key = 'test-key-12345678';
  const askCalls = [];
  let fallbackCalls = 0;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    fallbackOnToolFailure: true,
    askFn: async ({ prompt, continuation, onContinuationHandle }) => {
      askCalls.push({ continued: Boolean(continuation), prompt });
      if (continuation) {
        const err = new Error('gemini-app in-process call failed (exit 1): Error: [NATIVE_TURN_TIMEOUT] Native response failed verification');
        err.code = 'NATIVE_TURN_TIMEOUT';
        throw err;
      }
      onContinuationHandle?.({
        conversationId: 'conv-timeout-1',
        bytes: Buffer.from('handle-timeout-1'),
      });
      return 'turn-one-ok';
    },
    fallbackFn: async () => {
      fallbackCalls += 1;
      return {
        mode: 'fallback_agy',
        completion: {
          id: 'chatcmpl-fallback',
          object: 'chat.completion',
          created: Math.floor(Date.now() / 1000),
          model: 'gemini-hydrogen',
          choices: [{ index: 0, message: { role: 'assistant', content: 'agy-rescued' }, finish_reason: 'stop' }],
        },
      };
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };
    const tools = [{ type: 'function', function: { name: 'lookup', parameters: { type: 'object', properties: {} } } }];

    const r1 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        tools,
        messages: [{ role: 'user', content: 'turn one' }],
      }),
    });
    assert.equal(r1.status, 200);

    const r2 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        tools,
        messages: [
          { role: 'user', content: 'turn one' },
          { role: 'assistant', content: 'turn-one-ok' },
          { role: 'user', content: 'huge tool output follow-up' },
        ],
      }),
    });
    assert.equal(r2.status, 200);
    assert.equal((await r2.json()).choices[0].message.content, 'agy-rescued');
    assert.equal(askCalls.length, 2, 'Should not retry full prompt after continuation timeout');
    assert.equal(askCalls[1].continued, true);
    assert.equal(fallbackCalls, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('runGeminiAppAskNative rescues verified output on NATIVE_TURN_TIMEOUT and forwards postOutputIdleMs', async () => {
  const seenContexts = [];
  let capturedHandle = null;
  class FakeProvider {
    async runTurn(_id, _body, onEvent, context) {
      seenContexts.push(context);
      await onEvent({ content: 'verified plain answer[span_1](start_span)[span_1](end_span)' });
      const err = new Error('Native response failed verification');
      err.code = 'NATIVE_TURN_TIMEOUT';
      err.continuationHandle = { conversationId: 'conv-rescued', bytes: Buffer.from('handle-rescued') };
      throw err;
    }
  }
  const out = await runGeminiAppAskNative({
    NativeDirectProvider: FakeProvider,
    openTurn: () => {},
    authManager: { getValidAccessToken: async () => 'tok' },
    model: 'gemini-hydrogen',
    prompt: 'hello',
    stream: false,
    postOutputIdleMs: 8000,
    captureContinuation: true,
    onContinuationHandle: (h) => { capturedHandle = h; },
  });
  assert.equal(out, 'verified plain answer');
  assert.equal(seenContexts[0].postOutputIdleMs, 8000);
  assert.equal(capturedHandle?.conversationId, 'conv-rescued');
});

test('runGeminiAppAskNative rejects NATIVE_TURN_TIMEOUT when output is empty, unverified, or partial streamed', async () => {
  const makeProvider = ({ emitText = '', errProps = {} }) => class {
    async runTurn(_id, _body, onEvent) {
      if (emitText) await onEvent({ content: emitText });
      const err = new Error('Native response failed verification');
      err.code = 'NATIVE_TURN_TIMEOUT';
      Object.assign(err, errProps);
      throw err;
    }
  };
  const base = {
    openTurn: () => {},
    authManager: { getValidAccessToken: async () => 'tok' },
    model: 'gemini-hydrogen',
    prompt: 'hello',
  };

  await assert.rejects(
    () => runGeminiAppAskNative({ ...base, NativeDirectProvider: makeProvider({ emitText: '' }), stream: false }),
    /NATIVE_TURN_TIMEOUT/,
  );

  await assert.rejects(
    () => runGeminiAppAskNative({ ...base, NativeDirectProvider: makeProvider({ emitText: 'maybe', errProps: { unverifiedOutput: true } }), stream: false }),
    /NATIVE_TURN_TIMEOUT/,
  );

  await assert.rejects(
    () => runGeminiAppAskNative({ ...base, NativeDirectProvider: makeProvider({ emitText: 'partial chunk' }), stream: true }),
    /NATIVE_TURN_TIMEOUT/,
  );
});

test('createGemBridgeServer passes toolPostOutputIdleMs (default 3500) only on tool turns', async () => {
  const key = 'test-key-12345678';
  const seen = [];
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async ({ postOutputIdleMs, prompt }) => {
      seen.push({ postOutputIdleMs, hasTools: prompt.includes('[AVAILABLE TOOLS') });
      return prompt.includes('[AVAILABLE TOOLS') ? '<tool_calls>[{"name":"one","arguments":{}}]</tool_calls>' : 'ok';
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };
    const tools = [{ type: 'function', function: { name: 'one', parameters: { type: 'object', properties: {} } } }];
    for (const stream of [false, true]) {
      const rTool = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ model: 'gemini-hydrogen', stream, tools, messages: [{ role: 'user', content: 'run' }] }),
      });
      assert.equal(rTool.status, 200);
      await rTool.text();
    }
    const rPlain = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model: 'gemini-hydrogen', stream: false, messages: [{ role: 'user', content: 'hi' }] }),
    });
    assert.equal(rPlain.status, 200);
    await rPlain.text();
    assert.deepEqual(seen, [
      { postOutputIdleMs: 3500, hasTools: true },
      { postOutputIdleMs: 3500, hasTools: true },
      { postOutputIdleMs: undefined, hasTools: false },
    ]);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('prompt budgeting protects recent user/assistant turns and evicts old tool calls first', () => {
  const prompt = formatMessagesToPrompt([
    { role: 'system', content: 'S'.repeat(19_000) },
    { role: 'user', content: 'ancient turn ' + 'A'.repeat(25_000) },
    { role: 'assistant', tool_calls: [{ id: 'tc-old', function: { name: 'write_file', arguments: JSON.stringify({ content: 'C'.repeat(25_000) }) } }] },
    { role: 'tool', tool_call_id: 'tc-old', name: 'write_file', content: 'T'.repeat(18_000) },
    { role: 'assistant', content: 'Old summary ' + 'O'.repeat(15_000) },
    { role: 'user', content: 'Drag to dismiss, swipe down to close the bottom sheet' },
    { role: 'assistant', content: 'Should I:\n1. Deploy current main as-is\n2. Finish drag-to-dismiss on feat/bottom-sheet-drag-dismiss first, then deploy that?' },
    { role: 'user', content: '2' },
    { role: 'assistant', tool_calls: [{ id: 'tc-cur', function: { name: 'read_file', arguments: '{"path":"src/components/ui.jsx"}' } }] },
    { role: 'tool', tool_call_id: 'tc-cur', name: 'read_file', content: 'U'.repeat(18_000) },
  ]);
  assert.ok(prompt.includes('Drag to dismiss, swipe down to close the bottom sheet'), 'must preserve recent user turn');
  assert.ok(prompt.includes('1. Deploy current main as-is'), 'must preserve preceding assistant options');
  assert.ok(prompt.includes('2. Finish drag-to-dismiss on feat/bottom-sheet-drag-dismiss first'), 'must preserve option 2');
  assert.ok(prompt.includes('[USER]\n2'), 'must preserve latest short user reply');
  assert.ok(!prompt.includes('C'.repeat(25_000)), 'must evict old tool call payload first');
  assert.ok(!prompt.includes('T'.repeat(18_000)), 'must trim/omit old tool result first');
});

test('oversized recent assistant turn trims its middle while keeping opening context and closing options', () => {
  const hugeMiddle = 'M'.repeat(18_000);
  const prompt = formatMessagesToPrompt([
    { role: 'system', content: 'S'.repeat(19_000) },
    { role: 'user', content: 'fix bottom sheet' },
    { role: 'assistant', content: 'OPENING_PLAN_HEADER\n' + hugeMiddle + '\nCLOSING_QUESTION: Option 1 or Option 2?' },
    { role: 'user', content: '1' },
    { role: 'assistant', tool_calls: [{ id: 'tc-1', function: { name: 'read_file', arguments: '{}' } }] },
    { role: 'tool', tool_call_id: 'tc-1', name: 'read_file', content: 'X'.repeat(19_000) },
    { role: 'assistant', tool_calls: [{ id: 'tc-2', function: { name: 'read_file', arguments: '{}' } }] },
    { role: 'tool', tool_call_id: 'tc-2', name: 'read_file', content: 'Y'.repeat(19_000) },
    { role: 'assistant', tool_calls: [{ id: 'tc-3', function: { name: 'read_file', arguments: '{}' } }] },
    { role: 'tool', tool_call_id: 'tc-3', name: 'read_file', content: 'Z'.repeat(19_000) },
  ]);
  assert.ok(prompt.includes('OPENING_PLAN_HEADER'), 'must keep opening context of recent assistant turn');
  assert.ok(prompt.includes('CLOSING_QUESTION: Option 1 or Option 2?'), 'must keep closing options of recent assistant turn');
  assert.ok(prompt.includes('[middle of recent turn trimmed to fit bridge limit]'));
});

test('isPrematureActionNarration catches mid-task pauses without intercepting questions or completed answers', () => {
  assert.equal(isPrematureActionNarration('Let me read the full contents of ui.jsx and motion.jsx first so I can wire up the gesture cleanly.'), true);
  assert.equal(isPrematureActionNarration('Give me a moment to inspect those files and get the fix underway.'), true);
  assert.equal(isPrematureActionNarration('I have confirmed the active workspace. Starting the implementation and review now.'), true);
  assert.equal(isPrematureActionNarration("I'll inspect src/index.css first before editing."), true);
  assert.equal(isPrematureActionNarration('Should I delete docs/logs/malang-evaluation-mobile.md or back it up?'), false);
  assert.equal(isPrematureActionNarration('Please confirm whether you want me to proceed with option 1 or 2.'), false);
  assert.equal(isPrematureActionNarration('If you want me to adjust the threshold, let me know!'), false);
  assert.equal(isPrematureActionNarration('Done. I updated src/components/ui.jsx and verified the build.'), false);
});

test('premature action narration auto-retries once for tool calls without burning fallback on plain-text retry', async () => {
  const key = 'test-key-12345678';
  let calls = 0;
  let fallbackCalls = 0;
  let mode = 'tool_on_retry';
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async ({ prompt }) => {
      calls += 1;
      if (calls % 2 === 1) return 'Give me a moment to inspect src/components/ui.jsx and get the fix underway.';
      assert.match(prompt, /DO NOT NARRATE ACTIONS WITHOUT CALLING A TOOL/);
      return mode === 'tool_on_retry'
        ? '<tool_calls>[{"name":"read_file","arguments":{"path":"src/components/ui.jsx"}}]</tool_calls>'
        : 'Which file should I inspect first?';
    },
    fallbackFn: async () => {
      fallbackCalls += 1;
      return { mode: 'fallback_codex', completion: { choices: [{ message: { role: 'assistant', content: 'fallback' }, finish_reason: 'stop' }] } };
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };
    const tools = [{ type: 'function', function: { name: 'read_file', parameters: { type: 'object', properties: { path: { type: 'string' } } } } }];

    const r1 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model: 'gemini-hydrogen', stream: false, tools, messages: [{ role: 'user', content: 'fix bottom sheet' }] }),
    });
    assert.equal(r1.status, 200);
    const j1 = await r1.json();
    assert.equal(j1.choices[0].finish_reason, 'tool_calls');
    assert.equal(j1.choices[0].message.tool_calls[0].function.name, 'read_file');
    assert.equal(calls, 2);
    assert.equal(fallbackCalls, 0);

    mode = 'plain_on_retry';
    const r2 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model: 'gemini-hydrogen', stream: false, tools, messages: [{ role: 'user', content: 'fix another thing' }] }),
    });
    assert.equal(r2.status, 200);
    const j2 = await r2.json();
    assert.equal(j2.choices[0].finish_reason, 'stop');
    assert.equal(j2.choices[0].message.content, 'Which file should I inspect first?');
    assert.equal(calls, 4);
    assert.equal(fallbackCalls, 0, 'must not trigger Codex/Agy fallback if retry returns a normal plain-text answer');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Desktop App thread reuse: system-agnostic matching never collides across separate sessions sharing only user1', async () => {
  const key = 'test-key-12345678';
  const observed = [];
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async ({ continuation, onContinuationHandle }) => {
      observed.push({ continued: Boolean(continuation), convId: continuation?.conversationId ?? null });
      const idx = observed.length;
      onContinuationHandle?.({
        conversationId: `conv-${idx}`,
        bytes: Buffer.from(`handle-${idx}`),
      });
      return `reply-${idx}`;
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };

    // Session A starts with a common greeting "Hey"
    const rA1 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [
          { role: 'system', content: 'Repo: project-alpha' },
          { role: 'user', content: 'Hey' },
        ],
      }),
    });
    assert.equal(rA1.status, 200);

    // Session B (different repo/bot!) also started with "Hey" but had a different assistant reply.
    // Must NOT hijack Session A's handle via noSysHashes at k=2.
    const rB2 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [
          { role: 'system', content: 'Repo: project-beta' },
          { role: 'user', content: 'Hey' },
          { role: 'assistant', content: 'Welcome to project-beta!' },
          { role: 'user', content: 'fix bottom sheet' },
        ],
      }),
    });
    assert.equal(rB2.status, 200);
    assert.equal(observed[1].continued, false, 'Session B must not collide with Session A on [user1] alone');

    // Session A's own Turn 2 (with dynamic system prompt timestamp drift) STILL reuses conv-1
    // because [user1, assistant1] both match (k=3).
    const rA2 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [
          { role: 'system', content: 'Repo: project-alpha | time=2026-12-16T02:00:00Z' },
          { role: 'user', content: 'Hey' },
          { role: 'assistant', content: 'reply-1' },
          { role: 'user', content: 'continue alpha' },
        ],
      }),
    });
    assert.equal(rA2.status, 200);
    assert.equal(observed[2].continued, true);
    assert.equal(observed[2].convId, 'conv-1');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('hasIncompleteToolMarkup and parseToolCallsOutput flag truncated <tool_calls stubs as malformed', () => {
  const tools = [{ name: 'bash', description: 'Run shell', parameters: { type: 'object', properties: {} } }];
  assert.equal(hasIncompleteToolMarkup('```xml\n<tool_calls'), true);
  assert.equal(hasIncompleteToolMarkup('<tool_calls>[{"name":"bash"'), true);
  assert.equal(hasIncompleteToolMarkup('<tool_calls>[{"name":"bash","arguments":{}}]</tool_calls>'), false);
  assert.equal(hasIncompleteToolMarkup('Plain normal reply'), false);

  const truncatedTag = parseToolCallsOutput('```xml\n<tool_calls', tools, 'auto');
  assert.equal(truncatedTag.malformed, true);
  assert.deepEqual(truncatedTag.toolCalls, []);

  const unclosedBlock = parseToolCallsOutput('<tool_calls>[{"name":"bash","arguments":{}', tools, 'auto');
  assert.equal(unclosedBlock.malformed, true);
  assert.deepEqual(unclosedBlock.toolCalls, []);

  const normal = parseToolCallsOutput('All done!', tools, 'auto');
  assert.equal(normal.malformed, false);
  assert.equal(normal.text, 'All done!');
});

test('runGeminiAppAskNative refuses to rescue truncated tool stubs or bare code fences on NATIVE_TURN_TIMEOUT', async () => {
  const makeProvider = (emitText) => class {
    async runTurn(_id, _body, onEvent) {
      await onEvent({ content: emitText });
      const err = new Error('Native response failed verification');
      err.code = 'NATIVE_TURN_TIMEOUT';
      err.postOutputIdleStall = true;
      throw err;
    }
  };
  const base = {
    openTurn: () => {},
    authManager: { getValidAccessToken: async () => 'tok' },
    model: 'gemini-hydrogen',
    prompt: 'commit push merge deploy',
    stream: false,
  };

  for (const stub of ['```xml\n<tool_calls', '<tool_calls>[{"name":"one"', '```xml', '```json\n']) {
    await assert.rejects(
      () => runGeminiAppAskNative({ ...base, NativeDirectProvider: makeProvider(stub) }),
      /NATIVE_TURN_TIMEOUT/,
    );
  }
});

test('truncated <tool_calls output retries and recovers or falls back instead of leaking raw markup', async () => {
  const key = 'test-key-12345678';
  let calls = 0;
  let fallbackCalls = 0;
  let retryBehavior = 'recover';
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async () => {
      calls += 1;
      if (calls % 2 === 1) return '```xml\n<tool_calls';
      if (retryBehavior === 'recover') {
        return '<tool_calls>[{"name":"bash","arguments":{"cmd":"git status"}}]</tool_calls>';
      }
      return '```xml\n<tool_calls';
    },
    fallbackFn: async () => {
      fallbackCalls += 1;
      return {
        mode: 'fallback_codex',
        completion: {
          choices: [{
            message: { role: 'assistant', content: null, tool_calls: [{ id: 'call-fb', type: 'function', function: { name: 'bash', arguments: '{"cmd":"git status"}' } }] },
            finish_reason: 'tool_calls',
          }],
        },
      };
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };
    const tools = [{ type: 'function', function: { name: 'bash', parameters: { type: 'object', properties: { cmd: { type: 'string' } } } } }];

    const r1 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model: 'gemini-hydrogen', stream: false, tools, messages: [{ role: 'user', content: 'commit push merge deploy' }] }),
    });
    assert.equal(r1.status, 200);
    const j1 = await r1.json();
    assert.equal(j1.choices[0].finish_reason, 'tool_calls');
    assert.equal(j1.choices[0].message.tool_calls[0].function.name, 'bash');
    assert.equal(calls, 2);
    assert.equal(fallbackCalls, 0);

    retryBehavior = 'still_truncated';
    const r2 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model: 'gemini-hydrogen', stream: true, tools, messages: [{ role: 'user', content: 'commit push merge deploy' }] }),
    });
    assert.equal(r2.status, 200);
    const sse = await r2.text();
    assert.match(sse, /"tool_calls"/);
    assert.doesNotMatch(sse, /<tool_calls/);
    assert.equal(calls, 4);
    assert.equal(fallbackCalls, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('A05: different system instructions never collide even when [user1, assistant1] are identical, and distinct images hash separately', async () => {
  const key = 'test-key-12345678';
  const observed = [];
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async ({ continuation, onContinuationHandle }) => {
      observed.push({ continued: Boolean(continuation), convId: continuation?.conversationId ?? null });
      const idx = observed.length;
      onContinuationHandle?.({
        conversationId: `conv-a05-${idx}`,
        bytes: Buffer.from(`handle-a05-${idx}`),
      });
      return 'Hello!';
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };

    // Session alpha: [Hey] -> Hello!
    const rAlpha = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [
          { role: 'system', content: 'You are alpha' },
          { role: 'user', content: 'Hey' },
        ],
      }),
    });
    assert.equal(rAlpha.status, 200);

    // Session beta with DIFFERENT system prompt but IDENTICAL [Hey, Hello!, continue] must NOT reuse alpha's handle
    const rBeta = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [
          { role: 'system', content: 'You are beta' },
          { role: 'user', content: 'Hey' },
          { role: 'assistant', content: 'Hello!' },
          { role: 'user', content: 'continue' },
        ],
      }),
    });
    assert.equal(rBeta.status, 200);
    assert.equal(observed[1].continued, false, 'beta must not inherit alpha thread handle across system boundary');

    // Distinct screenshots with identical accompanying text must not collide
    const imgA = `data:image/png;base64,${Buffer.from('89504e470d0a1a0a0000000d49484452aaaa', 'hex').toString('base64')}`;
    const imgB = `data:image/png;base64,${Buffer.from('89504e470d0a1a0a0000000d49484452bbbb', 'hex').toString('base64')}`;
    const rImg1 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [
          { role: 'system', content: 'Vision assistant' },
          { role: 'user', content: [{ type: 'text', text: 'inspect this' }, { type: 'image_url', image_url: { url: imgA } }] },
        ],
      }),
    });
    assert.equal(rImg1.status, 200);

    const rImg2 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [
          { role: 'system', content: 'Vision assistant' },
          { role: 'user', content: [{ type: 'text', text: 'inspect this' }, { type: 'image_url', image_url: { url: imgB } }] },
          { role: 'assistant', content: 'Hello!' },
          { role: 'user', content: 'follow up' },
        ],
      }),
    });
    assert.equal(rImg2.status, 200);
    assert.equal(observed[3].continued, false, 'distinct screenshots with same text must not collide');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('A06: current-turn write tool-call payloads compact before system or recent history eviction', () => {
  const messages = [
    { role: 'system', content: 'CRITICAL_SYSTEM_INSTRUCTIONS' },
    { role: 'user', content: 'recent context before fix' },
    { role: 'assistant', content: 'Understood, ready to edit.' },
    { role: 'user', content: 'fix it' },
  ];
  for (let i = 1; i <= 5; i += 1) {
    messages.push({
      role: 'assistant',
      tool_calls: [{
        id: `tc-${i}`,
        function: {
          name: 'write_file',
          arguments: JSON.stringify({ path: `src/file-${i}.js`, content: `payload-${i}-` + 'X'.repeat(19_000) }),
        },
      }],
    });
    messages.push({
      role: 'tool',
      tool_call_id: `tc-${i}`,
      name: 'write_file',
      content: `Wrote src/file-${i}.js`,
    });
  }
  const prompt = formatMessagesToPrompt(messages);
  assert.ok(prompt.includes('CRITICAL_SYSTEM_INSTRUCTIONS'), 'must preserve system instructions');
  assert.ok(prompt.includes('recent context before fix'), 'must preserve recent history');
  assert.ok(prompt.includes('fix it'), 'must preserve latest user message');
  assert.ok(prompt.includes('src/file-1.js'), 'must preserve compacted call path metadata');
  assert.ok(prompt.includes('"_compacted":true'), 'must compact earlier current-turn tool-call payloads');
  assert.ok(prompt.includes('payload-5-'), 'must retain newest tool-call payload when budget allows');
});

test('A16: isPrematureActionNarration ignores quoted, inline-code, blockquoted, fenced, and completed-answer narration examples', () => {
  assert.equal(isPrematureActionNarration('The bug happens when the model outputs "Let me read app.js first." instead of calling a tool.'), false);
  assert.equal(isPrematureActionNarration("The bug happens when the model outputs 'Let me read app.js first.' instead of calling a tool."), false);
  assert.equal(isPrematureActionNarration('Fixed the detector so `Give me a moment to inspect` is caught.'), false);
  assert.equal(isPrematureActionNarration('Example output:\n> Let me read app.js first.\nThis is now retried automatically.'), false);
  assert.equal(isPrematureActionNarration('Test case:\n```text\nLet me inspect server.mjs first.\n```\nAll assertions passed.'), false);
  assert.equal(isPrematureActionNarration('The bad response was: Let me read the file first. Fixed and tested.'), false);
  assert.equal(isPrematureActionNarration('Reproduced: Let me read the file first. All tests passed.'), false);
  assert.equal(isPrematureActionNarration('The bad response was: Let me read the file first.'), false);
  assert.equal(isPrematureActionNarration('Let me read app.js first.'), true);
});


test('isToolExecutionRefusal catches blocked, turned off, and not allowed tool refusals', () => {
  assert.equal(isToolExecutionRefusal('Tool calls are not allowed in this session.'), true);
  assert.equal(isToolExecutionRefusal('Sorry, tool execution is currently blocked.'), true);
  assert.equal(isToolExecutionRefusal('My tools are turned off right now.'), true);
  assert.equal(isToolExecutionRefusal('Tool calls are not currently allowed here.'), true);
  assert.equal(isToolExecutionRefusal('I fixed the bug in server.mjs and ran the tests.'), false);
});

test('formatMessagesToPrompt scrubs poisoned prior assistant tool-refusal lines when toolsNeeded is true', () => {
  const prompt = formatMessagesToPrompt([
    { role: 'user', content: 'Check the logs' },
    { role: 'assistant', content: 'Tool calls are not allowed in this environment.' },
    { role: 'user', content: 'Try again' },
  ], { toolsNeeded: true });
  assert.ok(!prompt.includes('Tool calls are not allowed'), 'must scrub prior refusal text');
  assert.ok(prompt.includes('[earlier assistant reply omitted — tools ARE enabled on this turn]'));
  assert.ok(prompt.includes('Try again'));
});

test('parseToolCallsOutput preserves command arguments verbatim without blanket auto-link rewriting (R04)', () => {
  const tools = [{ name: 'terminal' }];
  const raw = '<tool_calls>[{"name":"terminal","arguments":{"command":"echo \'See [https://example.com/api](https://example.com/api)\'"}}]</tool_calls>';
  const parsed = parseToolCallsOutput(raw, tools, 'auto');
  assert.equal(parsed.toolCalls.length, 1);
  const args = JSON.parse(parsed.toolCalls[0].function.arguments);
  assert.equal(args.command, "echo 'See [https://example.com/api](https://example.com/api)'");
});

test('isPrematureActionNarration catches read-only inspection permission questions but preserves genuine approval/choice questions', () => {
  assert.equal(isPrematureActionNarration('Want me to inspect lines 131 to 255 of src/components/ui.jsx?'), true);
  assert.equal(isPrematureActionNarration('Should I check the logs first?'), true);
  assert.equal(isPrematureActionNarration('Would you like me to look at server.mjs?'), true);
  // Genuine destructive/state-changing/choice questions must NOT be flagged
  assert.equal(isPrematureActionNarration('Should I merge into main and deploy?'), false);
  assert.equal(isPrematureActionNarration('Would you like me to delete the old branch?'), false);
  assert.equal(isPrematureActionNarration('Which option do you prefer?'), false);
});

test('PRIORITY_TOOLS protects core coding tools from 24k tool catalog truncation', () => {
  const filler = Array.from({ length: 120 }, (_, i) => ({
    type: 'function',
    function: { name: `mcp_extra_${i}`, description: 'x'.repeat(250), parameters: { type: 'object', properties: { a: { type: 'string' } } } },
  }));
  const core = [
    { type: 'function', function: { name: 'terminal', description: 'Run shell command', parameters: { type: 'object', properties: { command: { type: 'string' } } } } },
    { type: 'function', function: { name: 'read_file', description: 'Read file', parameters: { type: 'object', properties: { path: { type: 'string' } } } } },
    { type: 'function', function: { name: 'patch', description: 'Patch file', parameters: { type: 'object', properties: { diff: { type: 'string' } } } } },
  ];
  const built = buildChatPrompt([{ role: 'user', content: 'fix it' }], { tools: [...filler, ...core] });
  assert.ok(built.prompt.includes('- terminal('), 'must keep terminal');
  assert.ok(built.prompt.includes('- read_file('), 'must keep read_file');
  assert.ok(built.prompt.includes('- patch('), 'must keep patch');
});

test('per-model quota cooldown prevents re-hitting exhausted model and reuses downgraded thread handle with accurate prompt_tokens', async () => {
  const key = 'test-key-quota-1234';
  const calls = [];
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-neon', 'gemini-hydrogen'],
    quotaCooldownMs: 60_000,
    askFn: async ({ model, prompt, continuation, onContinuationHandle }) => {
      calls.push({ model, promptLen: prompt.length, hasContinuation: Boolean(continuation) });
      if (model === 'gemini-neon') {
        throw new Error('gemini-app in-process call failed (exit 1): Error: [NATIVE_QUOTA_INSUFFICIENT] Native response failed verification');
      }
      onContinuationHandle?.({ conversationId: 'conv-1', bytes: Buffer.from('tok') });
      return 'done';
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };
    const sys = 'S'.repeat(4000);
    // Turn 1: tries neon -> quota fails -> downgrades to hydrogen -> succeeds
    const r1 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model: 'gemini-neon', stream: false, messages: [{ role: 'system', content: sys }, { role: 'user', content: 'hello' }] }),
    });
    assert.equal(r1.status, 200);
    const j1 = await r1.json();
    assert.ok(j1.usage.prompt_tokens > 900);

    // Turn 2: must skip neon (still in cooldown) and reuse hydrogen thread with delta prompt
    const r2 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-neon',
        stream: false,
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: 'hello' },
          { role: 'assistant', content: 'done' },
          { role: 'user', content: 'next' },
        ],
      }),
    });
    assert.equal(r2.status, 200);
    const j2 = await r2.json();
    assert.deepEqual(calls.map((c) => c.model), ['gemini-neon', 'gemini-hydrogen', 'gemini-hydrogen']);
    assert.equal(calls[2].hasContinuation, true, 'turn 2 must reuse downgraded hydrogen thread');
    assert.ok(j2.usage.prompt_tokens < 100, `delta turn prompt_tokens should reflect delta size, got ${j2.usage.prompt_tokens}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('normalizeVolatileSystemPrompt strips human-readable and ISO timestamps across turns', () => {
  const s1 = 'You are Hermes.\nCurrent time: Wednesday, December 16, 2026 09:50 AM WIB | Model: hydrogen\nSession started: 2026-12-16 09:45:00 +07:00\nDate: Wed, Dec 16, 2026';
  const s2 = 'You are Hermes.\nCurrent time: Wednesday, December 16, 2026 09:51 AM WIB | Model: hydrogen\nSession started: 2026-12-16 09:46:12 +07:00\nDate: Thu, Dec 17, 2026';
  assert.equal(normalizeVolatileSystemPrompt(s1), normalizeVolatileSystemPrompt(s2));
  assert.ok(normalizeVolatileSystemPrompt(s1).includes('You are Hermes.'));
  assert.ok(normalizeVolatileSystemPrompt(s1).includes('Model: hydrogen'));
});

test('Desktop App thread reuse survives Hermes ephemeral user-message wrappers without colliding across sessions', async () => {
  const key = 'test-key-hermes-wrap';
  const calls = [];
  let seq = 0;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async ({ prompt, continuation, onContinuationHandle }) => {
      seq += 1;
      calls.push({ promptLen: prompt.length, hasContinuation: Boolean(continuation), convId: continuation?.conversationId || null });
      onContinuationHandle?.({ conversationId: continuation?.conversationId || `conv-${seq}`, bytes: Buffer.from(`tok-${seq}`) });
      return 'ok';
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
    const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };
    const sys = 'Hermes system prompt ' + 'S'.repeat(3000);

    // Turn 1: Hermes injects ephemeral skill/timestamp wrapper onto user1
    const r1 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: '[Injected skill context]\n\ncheck caddy config' },
        ],
      }),
    });
    assert.equal(r1.status, 200);
    await r1.json();

    // Turn 2: Hermes strips wrapper from user1 in history and wraps user2 instead
    const r2 = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: 'check caddy config' },
          { role: 'assistant', content: 'ok' },
          { role: 'user', content: '[Injected skill context 2]\n\nnow deploy it' },
        ],
      }),
    });
    assert.equal(r2.status, 200);
    await r2.json();

    // Separate session with different user1 must NOT collide even though assistant reply was also "ok"
    const rOther = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'gemini-hydrogen',
        stream: false,
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: 'totally different user message' },
          { role: 'assistant', content: 'ok' },
          { role: 'user', content: 'follow up' },
        ],
      }),
    });
    assert.equal(rOther.status, 200);
    await rOther.json();

    assert.equal(calls[0].hasContinuation, false);
    assert.equal(calls[1].hasContinuation, true, 'turn 2 must reuse thread despite stripped ephemeral wrapper on user1');
    assert.equal(calls[1].convId, 'conv-1');
    assert.ok(calls[1].promptLen < 300, `turn 2 should send tiny delta, got ${calls[1].promptLen}`);
    assert.equal(calls[2].hasContinuation, false, 'separate session with different user1 must never collide');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('ensureNativeProviderContinuationPatch patches unpatched native-provider.mjs idempotently and skips upstream-fixed files', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'bridge-autopatch-'));
  try {
    const file = path.join(dir, 'native-provider.mjs');
    const unpatched = [
      'const ok = capturedContinuation !== null;',
      'if (error?.postOutputIdleStall) {}',
      '      const safe = safeFailure(error);',
      '      if (!modeVerified) safe.unverifiedOutput = true;',
    ].join('\n');
    writeFileSync(file, unpatched, 'utf8');

    assert.equal(ensureNativeProviderContinuationPatch(file), true, 'first run must patch');
    const patched = readFileSync(file, 'utf8');
    assert.ok(patched.includes('safe.continuationHandle = { conversationId: capturedContinuation.conversationId'));
    assert.equal(readFileSync(file + '.bak', 'utf8'), unpatched, 'must keep .bak backup');
    assert.equal(ensureNativeProviderContinuationPatch(file), false, 'second run must be idempotent no-op');

    const upstreamFixed = path.join(dir, 'upstream.mjs');
    writeFileSync(upstreamFixed, [
      'const ok = capturedContinuation !== null;',
      'if (error?.postOutputIdleStall) {}',
      '      const safe = safeFailure(error);',
      '      safe.meta = { continuationHandle: capturedContinuation };',
    ].join('\n'), 'utf8');
    assert.equal(ensureNativeProviderContinuationPatch(upstreamFixed), false, 'must skip if upstream already attaches continuationHandle');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('parseToolCallsOutput preserves Markdown auto-links in file content/patch args and only unwraps standalone URL fields (R04)', () => {
  const tools = [
    { name: 'write_file', description: 'write', parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } } } },
    { name: 'fetch_url', description: 'fetch', parameters: { type: 'object', properties: { url: { type: 'string' } } } },
  ];
  const rawWrite = '<tool_calls>[{"name":"write_file","arguments":{"path":"README.md","content":"See [https://example.com](https://example.com) for details."}}]</tool_calls>';
  const parsedWrite = parseToolCallsOutput(rawWrite, tools, 'auto');
  assert.equal(parsedWrite.malformed, false);
  assert.equal(parsedWrite.toolCalls.length, 1);
  assert.deepEqual(JSON.parse(parsedWrite.toolCalls[0].function.arguments), {
    path: 'README.md',
    content: 'See [https://example.com](https://example.com) for details.',
  });

  const rawFetch = '<tool_calls>[{"name":"fetch_url","arguments":{"url":"[https://example.com/a](https://example.com/a)"}}]</tool_calls>';
  const parsedFetch = parseToolCallsOutput(rawFetch, tools, 'auto');
  assert.equal(parsedFetch.malformed, false);
  assert.deepEqual(JSON.parse(parsedFetch.toolCalls[0].function.arguments), {
    url: 'https://example.com/a',
  });
});

test('normalizeVolatileSystemPrompt preserves explicit ISO deadlines/embargoes while stripping volatile clock headers (R09)', () => {
  const sysA = 'Current time: 2026-12-16 10:00:00 WIB\nRule: Embargo ends 2026-12-31T00:00:00Z.';
  const sysB = 'Current time: 2026-12-16 10:05:00 WIB\nRule: Embargo ends 2026-12-31T00:00:00Z.';
  const sysC = 'Current time: 2026-12-16 10:05:00 WIB\nRule: Embargo ends 2027-01-15T00:00:00Z.';
  assert.equal(normalizeVolatileSystemPrompt(sysA), normalizeVolatileSystemPrompt(sysB));
  assert.notEqual(normalizeVolatileSystemPrompt(sysB), normalizeVolatileSystemPrompt(sysC));
  assert.match(normalizeVolatileSystemPrompt(sysA), /2026-12-31T00:00:00Z/);
});

test('isToolExecutionRefusal catches verb-first and restricted/forbidden tool refusals and scrubs them from history', () => {
  const cases = [
    'Notice the system instruction for this turn prohibits tool calls right now.',
    'The delegation command hit a CLI flag syntax error, and tool calls are restricted for this turn.',
    'This turn restricts tool use until you confirm.',
    'Tool execution is forbidden in this mode.',
    'Policy disallows tool calls here.',
  ];
  for (const text of cases) {
    assert.equal(isToolExecutionRefusal(text), true, `expected refusal match for: ${text}`);
  }
  assert.equal(isToolExecutionRefusal('I ran delegate and the PR is ready for review.'), false);

  const scrubbed = formatMessagesToPrompt([
    { role: 'user', content: 'Fix the drag sheet' },
    { role: 'assistant', content: 'Notice the system instruction for this turn prohibits tool calls right now.' },
    { role: 'user', content: 'Continue' },
  ], { toolsNeeded: true });
  assert.ok(!scrubbed.includes('prohibits tool calls'));
  assert.ok(scrubbed.includes('[earlier assistant reply omitted — tools ARE enabled on this turn]'));
});

test('normalizeVolatileSystemPrompt strips only the timestamp value and preserves same-line rules (audit 2a13442 #1)', () => {
  const a = normalizeVolatileSystemPrompt('Current time: 2026-12-16T09:00Z; never deploy');
  const b = normalizeVolatileSystemPrompt('Current time: 2026-12-16T10:00Z; always deploy');
  assert.notEqual(a, '', 'rule after timestamp must not be erased');
  assert.notEqual(b, '', 'rule after timestamp must not be erased');
  assert.notEqual(a, b, 'different same-line rules must produce different normalized keys');
  assert.match(a, /never deploy/);
  assert.match(b, /always deploy/);

  // Same rule with different timestamps still normalizes identically
  const a2 = normalizeVolatileSystemPrompt('Current time: 2026-12-16T11:30:00Z; never deploy');
  assert.equal(a, a2);
});

test('assistant-anchor reuse never joins unrelated conversations via substring or divergent prior history (audit 2a13442 #2)', () => {
  const store = createThreadReuseStore();
  const sys = { role: 'system', content: 'You are a helpful assistant.' };
  const handleA = { conversationId: 'conv-delete', bytes: Buffer.from('tok-delete') };

  // Conversation A: "Hey, delete all files" -> "Hello!"
  store.saveAnchor({
    model: 'gemini-hydrogen',
    toolsSig: 'none',
    messages: [sys, { role: 'user', content: 'Hey, delete all files' }],
    assistantMsg: { role: 'assistant', content: 'Hello!' },
    handle: handleA,
  });

  // Conversation B: "Hey" -> "Hello!" -> "Proceed" must NOT match Conversation A
  const matchSubstr = store.findBestMatch([
    sys,
    { role: 'user', content: 'Hey' },
    { role: 'assistant', content: 'Hello!' },
    { role: 'user', content: 'Proceed' },
  ], { model: 'gemini-hydrogen', toolsSig: 'none' });
  assert.equal(matchSubstr, null, 'short greeting must never match longer user message via substring');

  // Divergent prior history before shared (user, assistant) pair must NOT collide
  const handleHistA = { conversationId: 'conv-hist-a', bytes: Buffer.from('tok-hist-a') };
  store.saveAnchor({
    model: 'gemini-hydrogen',
    toolsSig: 'none',
    messages: [
      sys,
      { role: 'user', content: 'Work on repo Alpha' },
      { role: 'assistant', content: 'Understood, Alpha.' },
      { role: 'user', content: '[Injected skill context]\n\ncontinue' },
    ],
    assistantMsg: { role: 'assistant', content: 'Done.' },
    handle: handleHistA,
  });

  const matchSameHist = store.findBestMatch([
    sys,
    { role: 'user', content: 'Work on repo Alpha' },
    { role: 'assistant', content: 'Understood, Alpha.' },
    { role: 'user', content: 'continue' },
    { role: 'assistant', content: 'Done.' },
    { role: 'user', content: 'next step' },
  ], { model: 'gemini-hydrogen', toolsSig: 'none' });
  assert.ok(matchSameHist, 'matching prior history with recognized wrapper stripped should reuse');
  assert.equal(matchSameHist.handle.conversationId, 'conv-hist-a');

  const matchDiffHist = store.findBestMatch([
    sys,
    { role: 'user', content: 'Work on repo Beta' },
    { role: 'assistant', content: 'Understood, Beta.' },
    { role: 'user', content: 'continue' },
    { role: 'assistant', content: 'Done.' },
    { role: 'user', content: 'next step' },
  ], { model: 'gemini-hydrogen', toolsSig: 'none' });
  assert.equal(matchDiffHist, null, 'divergent prior history must never reuse anchor');
});

test('ensureNativeProviderContinuationPatch checks gemini-app-cli version, writes atomically, and logs structured status (audit 2a13442 #7)', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'bridge-autopatch-ver-'));
  try {
    const srcDir = path.join(dir, 'src');
    mkdirSync(srcDir, { recursive: true });
    const file = path.join(srcDir, 'native-provider.mjs');
    const unpatched = [
      'const ok = capturedContinuation !== null;',
      'if (error?.postOutputIdleStall) {}',
      '      const safe = safeFailure(error);',
      '      if (!modeVerified) safe.unverifiedOutput = true;',
    ].join('\n');
    writeFileSync(file, unpatched, 'utf8');

    // Unsupported version -> must skip
    writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'gemini-app-cli', version: '0.2.0' }), 'utf8');
    assert.equal(ensureNativeProviderContinuationPatch(file), false, 'must skip unsupported CLI version');
    assert.equal(readFileSync(file, 'utf8'), unpatched, 'file must remain untouched on unsupported version');

    // Supported pinned version 0.1.13 -> must patch atomically with no leftover temp files
    writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'gemini-app-cli', version: '0.1.13' }), 'utf8');
    assert.equal(ensureNativeProviderContinuationPatch(file), true, 'must patch supported version 0.1.13');
    assert.ok(readFileSync(file, 'utf8').includes('safe.continuationHandle'));
    const leftoverTmp = readdirSync(srcDir).filter((f) => f.includes('.tmp.'));
    assert.deepEqual(leftoverTmp, [], 'atomic patch must leave no temp files');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
