import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync, realpathSync } from 'node:fs';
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
import { runGeminiAppAsk, runGeminiAppAskOptimized, formatMessagesToPrompt, buildChatPrompt, resolveGeminiCliEntry, createCitationStripper, createGemBridgeServer, clearCredentialEnvironment } from '../server.mjs';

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
  const built = buildChatPrompt([{role:'system',content:'s'.repeat(32000)},{role:'user',content:'latest'}], {tools});
  assert.ok(built.prompt.length < 8000);
  assert.ok(built.prompt.includes('[system/developer prompt truncated to fit bridge limit]'));
  assert.ok(!built.prompt.includes('d'.repeat(81)));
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
  assert.ok(!result.prompt.includes('d'.repeat(81)));
  assert.ok(result.prompt.length < 16000);
  search.function.description = 'a'.repeat(4500) + ' notion_search ' + 'b'.repeat(7000);
  const large = buildChatPrompt([{role:'user',content:'test'}], {tools:[...others,search]});
  assert.ok(large.prompt.includes('notion_search'));
  assert.ok(!large.prompt.includes('b'.repeat(1000)));
  assert.match(large.prompt, /b{400,}…/);
  assert.ok(large.prompt.length < 16000);
});

test('prompt budgeting preserves current tool output before older history', () => {
  const prompt = formatMessagesToPrompt([
    {role:'user',content:'old'.repeat(12000)},
    {role:'user',content:'latest'},
    {role:'assistant',tool_calls:[{id:'call',function:{name:'one',arguments:'{}'}}]},
    {role:'tool',tool_call_id:'call',content:'current'.repeat(2500)},
  ]);
  assert.ok(prompt.includes('latest'));
  assert.ok(prompt.includes('current'.repeat(2500)));
  assert.ok(!prompt.includes('old'.repeat(12000)));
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

test('unhealthy JSON rolls back both files and restarts the old service', () => {
  for (const body of ['{"ok":false}', 'invalid', '{}']) {
    const dir = mkdtempSync(path.join(tmpdir(), 'bridge-refresh-'));
    try {
      const source = path.join(dir, 'source'), dest = path.join(dir, 'dest'), bin = path.join(dir, 'bin');
      for (const p of [source, dest, bin, path.join(dir, 'state')]) mkdirSync(p);
      for (const file of ['server.mjs', 'fallback.mjs']) { writeFileSync(path.join(source, file), 'export const updated = true;\n'); writeFileSync(path.join(dest, file), 'old\n'); }
      const stub = (name, text) => writeFileSync(path.join(bin, name), `#!/bin/sh\n${text}\n`, { mode: 0o755 });
      stub('git', 'case "$*" in *rev-parse*) echo main;; esac');
      stub('flock', 'exit 0');
      stub('sleep', 'exit 0');
      stub('systemctl', `echo restart >> "${dir}/restarts"`);
      stub('curl', `printf '%s' '${body}'`);
      const options = { env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, REPO: dir, STATE: path.join(dir, 'state'), LOCK: path.join(dir, 'lock'), FAILS: path.join(dir, 'fails'), BRIDGE_SOURCE: source, BRIDGE_DEST: dest, SYSTEMCTL_BIN: path.join(bin, 'systemctl'), CURL_BIN: path.join(bin, 'curl') }, encoding: 'utf8' };
      const run = spawnSync('bash', [path.join(root, 'hermes-refresh.sh')], options);
      assert.equal(run.status, 1);
      for (const file of ['server.mjs', 'fallback.mjs']) assert.equal(readFileSync(path.join(dest, file), 'utf8'), 'old\n');
      assert.equal(readFileSync(path.join(dir, 'restarts'), 'utf8'), 'restart\nrestart\n');
      const retry = spawnSync('bash', [path.join(root, 'hermes-refresh.sh')], options);
      assert.equal(retry.status, 1);
      assert.equal(readFileSync(path.join(dir, 'restarts'), 'utf8'), 'restart\nrestart\n');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
});


test('old user turns are evicted and tool system instructions retain their length', () => {
  const prompt = formatMessagesToPrompt([{role:'system', content:'s'.repeat(3000)}, {role:'user', content:'x'.repeat(45000)}, {role:'user', content:'latest'}], {trimOversizedSystem:false});
  assert.ok(prompt.includes('s'.repeat(3000)));
  assert.ok(prompt.includes('latest'));
  assert.ok(!prompt.includes('x'.repeat(45000)));
});

test('citation markers are removed at every chunk boundary', () => {
  for (const marker of ['[span_12](start_span)', '[span_12](end_span)']) {
    for (let i = 1; i < marker.length; i++) {
      const stripper = createCitationStripper();
      assert.equal(stripper.push('before' + marker.slice(0, i)) + stripper.push(marker.slice(i) + 'after') + stripper.flush(), 'beforeafter');
    }
  }
});

test('null bodies and buffered errors are handled', async () => {
  let answer = 'ordinary'; let fallbackCalls = 0;
  const key = 'test-key-12345678';
  const server = createGemBridgeServer({apiKey:key, models:['gemini-hydrogen','gemini-neon'], askFn: async ({onDelta}) => { if (answer === 'error') { onDelta?.('partial'); throw Error('failure'); } return answer; }, fallbackFn: async () => { fallbackCalls++; return {mode:'fallback_codex', completion:{choices:[{message:{content:null,tool_calls:[{id:'call-test',type:'function',function:{name:'one',arguments:'{}'}}]},finish_reason:'tool_calls'}]}}; }});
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
    const runner = `import {runGeminiAppAskOptimized} from ${JSON.stringify(new URL('../server.mjs', import.meta.url).href)}; let chunks=''; let modes=[]; try { await runGeminiAppAskOptimized({prompt:'test',stream:true,geminiAppBin:${JSON.stringify(executable)},onDelta:d=>chunks+=d,onExecutionMode:m=>modes.push(m)}); process.exit(1); } catch { if(chunks!==''||modes.join(',')!=='in_process') process.exit(1); }`;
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

test('refresh retries readiness until ok is true', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'bridge-ready-'));
  try {
    const source=path.join(dir,'source'), dest=path.join(dir,'dest'), bin=path.join(dir,'bin');
    for (const p of [source,dest,bin,path.join(dir,'state')]) mkdirSync(p);
    for (const file of ['server.mjs','fallback.mjs']) { writeFileSync(path.join(source,file),'export const updated = true;\n'); writeFileSync(path.join(dest,file),'old\n'); }
    const stub=(name, text)=>writeFileSync(path.join(bin,name),`#!/bin/sh\n${text}\n`,{mode:0o755});
    stub('git', 'case "$*" in *rev-parse*) echo main;; esac'); stub('flock','exit 0'); stub('sleep','exit 0');
    stub('systemctl', `echo restart >> "${dir}/restarts"`);
    stub('curl', `echo attempt >> "${dir}/attempts"; [ "$(wc -l < "${dir}/attempts")" -ge 3 ] && printf '{"ok":true}' || exit 1`);
    spawnSync('bash',[path.join(root,'hermes-refresh.sh')],{env:{...process.env,PATH:`${bin}:${process.env.PATH}`, REPO:dir, STATE:path.join(dir,'state'), LOCK:path.join(dir,'lock'), FAILS:path.join(dir,'fails'), BRIDGE_SOURCE:source, BRIDGE_DEST:dest, SYSTEMCTL_BIN:path.join(bin,'systemctl'), CURL_BIN:path.join(bin,'curl')},encoding:'utf8'});
    assert.equal(readFileSync(path.join(dir,'attempts'),'utf8'),'attempt\nattempt\nattempt\n');
    assert.equal(readFileSync(path.join(dir,'restarts'),'utf8'),'restart\n');
    for (const file of ['server.mjs','fallback.mjs']) assert.equal(readFileSync(path.join(dest,file),'utf8'),'export const updated = true;\n');
  } finally { rmSync(dir,{recursive:true,force:true}); }
});

test('gem_think keeps a complete in-process answer when gemini-app fails at the end', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'bridge-think-'));
  try {
    const module = path.join(dir, 'cli.mjs');
    writeFileSync(module, "export async function runGeminiCli(args, {stdout, stdin}) { let p=''; for await (const c of stdin) p+=c; stdout.write(p.startsWith('cut') ? 'half' : 'full plan [span_1](start_span)\\nGEMINI_ANSWER_END\\n'); return 1; }");
    const runner = `import {runGeminiAppAskOptimized, askGemThink} from ${JSON.stringify(new URL('../server.mjs', import.meta.url).href)}; const kept = await askGemThink(runGeminiAppAskOptimized, 'plan', 30); let cut = 'kept'; try { await askGemThink(runGeminiAppAskOptimized, 'cut', 30); } catch { cut = 'failed'; } process.exit(kept === 'full plan' && cut === 'failed' ? 0 : 1);`;
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', runner], {env:{...process.env, GEMINI_APP_CLI_MODULE:module}, encoding:'utf8'});
    assert.equal(run.status, 0, run.stderr);
  } finally { rmSync(dir, {recursive:true, force:true}); }
});
