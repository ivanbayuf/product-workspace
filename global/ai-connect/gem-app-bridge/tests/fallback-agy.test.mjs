import assert from 'node:assert/strict';
import { createGemBridgeServer } from '../server.mjs';
import { test } from 'node:test';
import { runFallbackWithAdapters } from '../fallback.mjs';

const tools = [{
  type: 'function',
  function: {
    name: 'bash',
    description: 'Run a shell command on the local machine.',
    parameters: {
      type: 'object',
      properties: { command: { type: 'string' } },
      required: ['command'],
    },
  },
}];
for (let index = 1; index < 47; index += 1) {
  tools.push({
    type: 'function',
    function: {
      name: `helper_${index}`,
      description: 'Helper operation.',
      parameters: {
        type: 'object',
        properties: { value: { type: 'string' } },
        required: ['value'],
      },
    },
  });
}

test('routes to agy and preserves valid tool calls after Codex fails', async () => {
  let codexCalls = 0;
  let agyCalls = 0;
  let codexTimeoutMs = 0;
  let agyTimeoutMs = 0;
  const validCompletion = {
    id: 'chatcmpl-test',
    object: 'chat.completion',
    created: 0,
    model: 'gemini-4-hydrogen-high',
    choices: [{
      index: 0,
      message: {
        role: 'assistant',
        content: null,
        tool_calls: [{
          id: 'call-test',
          type: 'function',
          function: { name: 'bash', arguments: JSON.stringify({ command: 'ls -la ~/.orca/gem-app-bridge/' }) },
        }],
      },
      finish_reason: 'tool_calls',
    }],
    usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
  };
  const result = await runFallbackWithAdapters({
    model: 'gemini-hydrogen',
    messages: [{ role: 'user', content: 'List the bridge directory.' }],
    tools,
    tool_choice: 'required',
    stream: false,
  }, {
    timeoutMs: 1_000,
    codex: async (_body, timeoutMs) => {
      codexCalls += 1;
      codexTimeoutMs = timeoutMs;
      await new Promise((resolve) => setTimeout(resolve, timeoutMs));
      throw new Error('forced Codex failure');
    },
    agy: async (_body, timeoutMs) => { agyCalls += 1; agyTimeoutMs = timeoutMs; return validCompletion; },
  });

  assert.equal(codexCalls, 1, 'Codex must be attempted once');
  assert.equal(agyCalls, 1, 'agy must run after Codex fails');
  assert.ok(codexTimeoutMs > 0 && codexTimeoutMs <= 550, 'Codex must receive only its bounded timeout share');
  assert.ok(agyTimeoutMs > 0 && agyTimeoutMs <= 550, 'agy must retain a timeout budget');
  assert.equal(result.mode, 'fallback_agy');
  const choice = result.completion?.choices?.[0];
  assert.equal(choice?.finish_reason, 'tool_calls');
  const call = choice?.message?.tool_calls?.[0];
  assert.equal(call?.function?.name, 'bash');
  const args = JSON.parse(call.function.arguments);
  assert.ok(/\bls\b/.test(args.command) && args.command.includes('.orca/gem-app-bridge'));
});

test('routes to agnes after Codex and agy fail', async () => {
  let codexCalls = 0;
  let agyCalls = 0;
  let agnesCalls = 0;
  let codexTimeoutMs = 0;
  let agyTimeoutMs = 0;
  let agnesTimeoutMs = 0;
  const agnesCompletion = {
    id: 'chatcmpl-agnes',
    object: 'chat.completion',
    created: 0,
    model: 'gemini-hydrogen',
    choices: [{
      index: 0,
      message: {
        role: 'assistant',
        content: null,
        tool_calls: [{
          id: 'call-agnes',
          type: 'function',
          function: { name: 'bash', arguments: JSON.stringify({ command: 'pwd' }) },
        }],
      },
      finish_reason: 'tool_calls',
    }],
    usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
  };
  const result = await runFallbackWithAdapters({
    model: 'gemini-hydrogen',
    messages: [{ role: 'user', content: 'Print working directory.' }],
    tools,
    tool_choice: 'required',
    stream: false,
  }, {
    timeoutMs: 1_000,
    codex: async (_body, timeoutMs) => {
      codexCalls += 1;
      codexTimeoutMs = timeoutMs;
      throw new Error('codex down');
    },
    agy: async (_body, timeoutMs) => {
      agyCalls += 1;
      agyTimeoutMs = timeoutMs;
      throw new Error('agy down');
    },
    agnes: async (_body, timeoutMs) => {
      agnesCalls += 1;
      agnesTimeoutMs = timeoutMs;
      return agnesCompletion;
    },
  });

  assert.equal(codexCalls, 1);
  assert.equal(agyCalls, 1);
  assert.equal(agnesCalls, 1);
  assert.ok(codexTimeoutMs > 0 && codexTimeoutMs <= 400);
  assert.ok(agyTimeoutMs > 0 && agyTimeoutMs <= 350);
  assert.ok(agnesTimeoutMs > 0);
  assert.equal(result.mode, 'fallback_agnes');
  assert.deepEqual(result.completion, agnesCompletion);
});

test('throws when codex, agy, and agnes all reject', async () => {
  await assert.rejects(() => runFallbackWithAdapters({
    model: 'gemini-hydrogen',
    messages: [{ role: 'user', content: 'List files.' }],
    tools,
    tool_choice: 'required',
    stream: false,
  }, {
    timeoutMs: 1_000,
    codex: async () => { throw new Error('codex down'); },
    agy: async () => { throw new Error('agy down'); },
    agnes: async () => { throw new Error('agnes down'); },
  }), /agnes down/);
});



const apiKey = 'test-only-key-123456';
const completion = { choices: [{ message: { role: 'assistant', content: 'fallback response' }, finish_reason: 'stop' }] };

async function requestBridge({ answer, stream = false, model = 'gemini-hydrogen', enabled = true, failFallback = false, failUpstream = false }) {
  let fallbackCalls = 0;
  const server = createGemBridgeServer({ apiKey, models: ['gemini-hydrogen', 'gemini-neon'],
    askFn: async () => { if (failUpstream) throw new Error('upstream failure'); return answer; },
    fallbackFn: async () => { fallbackCalls++; if (failFallback) throw new Error('fallback failure'); return { mode: 'fallback_codex', completion }; },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/v1/chat/completions`, {
      method: 'POST', headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: 'test' }], ...(enabled ? { tools: [tools[0]] } : {}), stream }),
    });
    return { status: response.status, type: response.headers.get('content-type'), text: await response.text(), fallbackCalls };
  } finally { await new Promise((resolve) => server.close(resolve)); }
}

for (const stream of [false, true]) {
  test(`refusal and malformed calls fall back in ${stream ? 'stream' : 'JSON'} mode`, async () => {
    for (const answer of ["I cannot execute shell commands", '<tool_calls>broken</tool_calls>', '[{"name":"unknown","arguments":{}}]']) {
      const result = await requestBridge({ answer, stream });
      assert.equal(result.status, 200);
      assert.equal(result.fallbackCalls, 1);
      if (stream) {
        assert.match(result.type, /text\/event-stream/);
        const events = result.text.trim().split('\n\n');
        assert.equal(events.pop(), 'data: [DONE]');
        const chunks = events.map((event) => JSON.parse(event.slice(6)));
        assert.ok(chunks.some((chunk) => chunk.choices[0].delta.content === 'fallback response'));
      } else assert.equal(JSON.parse(result.text).choices[0].message.content, 'fallback response');
    }
  });
  test(`errors return 502 in ${stream ? 'stream' : 'JSON'} mode`, async () => {
    for (const options of [{ answer: 'I cannot execute shell commands', failFallback: true }]) {
      const result = await requestBridge({ stream, ...options });
      assert.equal(result.status, 502);
      assert.match(result.type, /application\/json/);
      assert.ok(JSON.parse(result.text).error);
    }
  });
  test(`other requests do not fall back in ${stream ? 'stream' : 'JSON'} mode`, async () => {
    for (const options of [{ model: 'gemini-neon', answer: 'I cannot execute shell commands' }]) {
      const result = await requestBridge({ answer: 'I cannot execute shell commands', stream, ...options });
      assert.equal(result.fallbackCalls, 0);
      assert.equal(result.status, options.model ? 502 : 200);
    }
  });
}

test('hydrogen tool turns go straight to the fallback chain and never ask Gemini', async () => {
  const key = 'test-key-12345678';
  let askCalls = 0;
  let fallbackCalls = 0;
  let failFallback = false;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen', 'gemini-neon'],
    askFn: async () => {
      askCalls++;
      return 'plain answer';
    },
    fallbackFn: async () => {
      fallbackCalls++;
      if (failFallback) throw new Error('chain down');
      return {
        mode: 'fallback_codex',
        completion: {
          choices: [{
            message: {
              role: 'assistant',
              content: null,
              tool_calls: [{ id: 'call-test', type: 'function', function: { name: 'one', arguments: '{}' } }],
            },
            finish_reason: 'tool_calls',
          }],
        },
      };
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const host = '127.0.0.1';
  const url = 'http:' + '//' + host + ':' + server.address().port + '/v1/chat/completions';
  const testTools = [{ type: 'function', function: { name: 'one' } }];
  const cases = [
    {
      body: { model: 'gemini-hydrogen', messages: [{ role: 'user', content: 'read my notion heartbreak' }], tools: testTools },
      expectAsk: 0,
      expectFallback: 1,
      expectTool: true,
    },
    {
      body: { model: 'gemini-hydrogen', messages: [{ role: 'user', content: 'what is 2+2' }], tools: testTools },
      expectAsk: 0,
      expectFallback: 1,
      expectTool: true,
    },
    {
      body: { model: 'gemini-hydrogen', messages: [{ role: 'user', content: 'read my notion heartbreak' }], tools: testTools },
      failFallback: true,
      expectAsk: 0,
      expectFallback: 1,
      expectStatus: 502,
    },
    {
      body: { model: 'gemini-hydrogen', messages: [{ role: 'user', content: 'what is 2+2' }] },
      expectAsk: 0,
      expectFallback: 1,
      expectTool: true,
    },
    {
      body: { model: 'gemini-hydrogen', messages: [{ role: 'user', content: 'what is 2+2' }], tools: testTools, tool_choice: 'none' },
      expectAsk: 0,
      expectFallback: 1,
      expectTool: true,
    },
    {
      body: { model: 'gemini-neon', messages: [{ role: 'user', content: 'what is 2+2' }], tools: testTools },
      expectAsk: 1,
      expectFallback: 0,
      expectContent: 'plain answer',
    },
  ];
  try {
    for (const stream of [false, true]) {
      for (const c of cases) {
        const beforeAsk = askCalls;
        const beforeFallback = fallbackCalls;
        failFallback = Boolean(c.failFallback);
        let response;
        try {
          response = await fetch(url, {
            method: 'POST',
            headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
            body: JSON.stringify({ ...c.body, stream }),
          });
        } finally {
          failFallback = false;
        }
        assert.equal(askCalls, beforeAsk + c.expectAsk);
        assert.equal(fallbackCalls, beforeFallback + c.expectFallback);
        if (c.expectStatus) {
          assert.equal(response.status, c.expectStatus);
          const errBody = await response.json();
          assert.ok(errBody.error);
          continue;
        }
        assert.equal(response.status, 200);
        if (stream) {
          const data = await response.text();
          assert.ok(data.includes('data: [DONE]'));
          const events = data
            .split('\n')
            .filter((line) => line.startsWith('data: ') && line !== 'data: [DONE]')
            .map((line) => JSON.parse(line.slice(6)));
          if (c.expectTool) {
            assert.ok(events.some((event) => event.choices[0]?.delta?.tool_calls?.[0]?.function?.name === 'one'));
          } else {
            assert.equal(events.map((event) => event.choices[0]?.delta?.content ?? '').join(''), c.expectContent);
          }
        } else {
          const data = await response.json();
          if (c.expectTool) {
            assert.equal(data.choices[0].finish_reason, 'tool_calls');
            assert.equal(data.choices[0].message.tool_calls[0].function.name, 'one');
          } else {
            assert.equal(data.choices[0].finish_reason, 'stop');
            assert.equal(data.choices[0].message.content, c.expectContent);
          }
        }
      }
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

















test('luna-x-gem alias is listed and routes like gemini-hydrogen', async () => {
  let fallbackCalls = 0;
  const key = 'test-key-12345678';
  const server = createGemBridgeServer({ apiKey: key, models: ['gemini-hydrogen'], askFn: async () => 'no', fallbackFn: async () => { fallbackCalls++; return { mode: 'fallback_codex', completion: { choices: [{ message: { role: 'assistant', content: 'luna' }, finish_reason: 'stop' }] } }; } });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = 'http:' + '//127.0.0.1:' + server.address().port + '/v1/';
    const headers = { authorization: 'Bearer ' + key, 'content-type': 'application/json' };
    const list = await (await fetch(base + 'models', { headers })).json();
    assert.deepEqual(list.data.map((m) => m.id), ['luna-x-gem']);
    const res = await fetch(base + 'chat/completions', { method: 'POST', headers, body: JSON.stringify({ model: 'luna-x-gem', messages: [{ role: 'user', content: 'hi' }] }) });
    assert.equal((await res.json()).choices[0].message.content, 'luna');
    assert.equal(fallbackCalls, 1);
    const legacy = await fetch(base + 'chat/completions', { method: 'POST', headers, body: JSON.stringify({ model: 'gem-app/gemini-hydrogen', messages: [{ role: 'user', content: 'hi' }] }) });
    assert.equal((await legacy.json()).choices[0].message.content, 'luna');
    assert.equal(fallbackCalls, 2);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('long hydrogen runs past the prompt cap reach the fallback in full; neon still gets 413', async () => {
  const key = 'test-key-12345678';
  let seen = null;
  const server = createGemBridgeServer({ apiKey: key, models: ['gemini-hydrogen', 'gemini-neon'], askFn: async () => 'no', fallbackFn: async (body) => { seen = body; return { mode: 'fallback_codex', completion: { choices: [{ message: { role: 'assistant', content: 'done' }, finish_reason: 'stop' }] } }; } });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = 'http:' + '//127.0.0.1:' + server.address().port + '/v1/';
    const headers = { authorization: 'Bearer ' + key, 'content-type': 'application/json' };
    // One short user turn followed by many large tool calls: nothing after the user turn can be trimmed.
    const messages = [{ role: 'user', content: 'run the benchmark' }];
    for (let i = 0; i < 30; i += 1) {
      messages.push({ role: 'assistant', content: '', tool_calls: [{ id: `c${i}`, type: 'function', function: { name: 'bash', arguments: JSON.stringify({ command: 'x'.repeat(3000) }) } }] });
      messages.push({ role: 'tool', tool_call_id: `c${i}`, content: 'ok' });
    }
    for (const stream of [false, true]) {
      const res = await fetch(base + 'chat/completions', { method: 'POST', headers, body: JSON.stringify({ model: 'luna-x-gem', stream, tools, messages }) });
      assert.equal(res.status, 200);
      assert.match(await res.text(), /done/);
      assert.equal(seen.messages.length, messages.length);
    }
    const neon = await fetch(base + 'chat/completions', { method: 'POST', headers, body: JSON.stringify({ model: 'gemini-neon', tools, messages }) });
    assert.equal(neon.status, 413);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('a Codex context overflow returns 413 context_length_exceeded and skips agy and agnes', async () => {
  const overflow = () => Object.assign(new Error('overflow'), { code: 'CONTEXT_OVERFLOW' });
  let later = 0;
  await assert.rejects(runFallbackWithAdapters({ messages: [] }, { codex: async () => { throw overflow(); }, agy: async () => { later++; }, agnes: async () => { later++; } }), { code: 'CONTEXT_OVERFLOW' });
  assert.equal(later, 0);
  const key = 'test-key-12345678';
  const server = createGemBridgeServer({ apiKey: key, models: ['gemini-hydrogen'], askFn: async () => 'no', fallbackFn: async () => { throw overflow(); } });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = 'http:' + '//127.0.0.1:' + server.address().port + '/v1/';
    const headers = { authorization: 'Bearer ' + key, 'content-type': 'application/json' };
    for (const stream of [false, true]) {
      const res = await fetch(base + 'chat/completions', { method: 'POST', headers, body: JSON.stringify({ model: 'luna-x-gem', stream, tools, messages: [{ role: 'user', content: 'hi' }] }) });
      assert.equal(res.status, 413);
      assert.equal((await res.json()).error.code, 'context_length_exceeded');
    }
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('luna-x-gem sends one round to Luna: no hidden tool, no gem-app call', async () => {
  const key = 'test-key-12345678';
  let asks = 0;
  const seen = [];
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    timeoutSec: 40,
    askFn: async () => { asks++; return ''; },
    fallbackFn: async (body, options) => {
      seen.push({ tools: (body.tools ?? []).map((t) => t.function.name), timeoutMs: options.timeoutMs });
      return { mode: 'fallback_codex', completion: { choices: [{ message: { role: 'assistant', content: 'done' }, finish_reason: 'stop' }, { message: { role: 'assistant', content: 'extra' } }] } };
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const tools = [{ type: 'function', function: { name: 'bash', parameters: { type: 'object', properties: {} } } }];
    const res = await fetch('http:' + '//127.0.0.1:' + server.address().port + '/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: JSON.stringify({ model: 'luna-x-gem', messages: [{ role: 'user', content: 'plan' }], tools }) });
    const json = await res.json();
    assert.equal(json.choices.length, 1);
    assert.equal(json.choices[0].message.content, 'done');
    assert.equal(seen.length, 1);
    assert.deepEqual(seen[0].tools, ['bash']);
    assert.ok(seen[0].timeoutMs <= 40_000);
    assert.equal(asks, 0);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('gem_think: Luna hands off, Gem answer goes to the client with no second Luna turn; Gem failure falls back to Luna', async () => {
  const key = 'test-key-12345678';
  let lunaCalls = 0;
  let lunaTools = [];
  let gemAnswer = '';
  const server = createGemBridgeServer({ apiKey: key, models: ['gemini-hydrogen'], think: true,
    askFn: async ({ prompt }) => { assert.match(prompt, /fix the login bug/); assert.match(prompt, /ROUTE-RULES/); return gemAnswer; },
    fallbackFn: async (body) => {
      lunaCalls++;
      lunaTools = body.tools.map((tool) => tool.function.name);
      const handoff = lunaTools.includes('gem_think');
      return { mode: 'fallback_codex', completion: { choices: [handoff
        ? { message: { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'gem_think', arguments: '{"task":"fix the login bug"}' } }] }, finish_reason: 'tool_calls' }
        : { message: { role: 'assistant', content: 'luna alone' }, finish_reason: 'stop' }] } };
    } });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const ask = async (stream) => (await fetch('http:' + '//127.0.0.1:' + server.address().port + '/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: JSON.stringify({ model: 'luna-x-gem', stream, tools, messages: [{ role: 'system', content: 'ROUTE-RULES' }, { role: 'user', content: 'fix the login bug' }] }) })).text();
  try {
    gemAnswer = 'delegate codex "fix login" --out out.md';
    for (const stream of [false, true]) {
      lunaCalls = 0;
      const text = await ask(stream);
      assert.match(text, /delegate codex/);
      assert.doesNotMatch(text, /gem_think/);
      assert.equal(lunaCalls, 1);
    }
    gemAnswer = 'Which login page do you mean?';
    lunaCalls = 0;
    assert.match(await ask(false), /Which login page/);
    assert.equal(lunaCalls, 1);
    for (const bad of ['', 'delegate codex "x" --out a; rm -rf ~', 'I cannot run shell commands on this turn.']) {
      gemAnswer = bad;
      lunaCalls = 0;
      assert.match(await ask(false), /luna alone/);
      assert.equal(lunaCalls, 2);
    }
    gemAnswer = '';
    lunaCalls = 0;
    assert.match(await ask(false), /luna alone/);
    assert.equal(lunaCalls, 2);
    assert.ok(!lunaTools.includes('gem_think'));
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('gem_think READ: file content goes back to Gem, not Luna; unsafe paths fall back to Luna', async () => {
  const key = 'test-key-12345678';
  let lunaCalls = 0;
  const prompts = [];
  let answers = [];
  const server = createGemBridgeServer({ apiKey: key, models: ['gemini-hydrogen'], think: true,
    askFn: async ({ prompt }) => { prompts.push(prompt); return answers.shift() ?? ''; },
    fallbackFn: async (body) => {
      lunaCalls++;
      const handoff = body.tools.some((tool) => tool.function.name === 'gem_think');
      return { mode: 'fallback_codex', completion: { choices: [handoff
        ? { message: { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'gem_think', arguments: '{"task":"fix the typo in README.md"}' } }] }, finish_reason: 'tool_calls' }
        : { message: { role: 'assistant', content: 'luna alone' }, finish_reason: 'stop' }] } };
    } });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const ask = async (messages) => (await fetch('http:' + '//127.0.0.1:' + server.address().port + '/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: JSON.stringify({ model: 'luna-x-gem', tools, messages }) })).json();
  try {
    const user = [{ role: 'user', content: 'fix the typo in README.md' }];
    answers = ['READ README.md', 'delegate codex "Change teh to the on line 3 of README.md" --out fix.md'];
    const first = (await ask(user)).choices[0].message.tool_calls[0];
    assert.equal(JSON.parse(first.function.arguments).command, "head -c 20000 -- 'README.md'");
    const second = await ask([...user, { role: 'assistant', content: null, tool_calls: [first] }, { role: 'tool', tool_call_id: first.id, content: 'line 3: teh app' }]);
    assert.match(second.choices[0].message.tool_calls[0].function.arguments, /delegate codex/);
    assert.match(prompts[1], /\[FILE README\.md\]\nline 3: teh app/);
    assert.equal(lunaCalls, 1);
    for (const bad of ['READ ../secret', 'READ /etc/passwd', "READ a'b"]) {
      answers = [bad]; lunaCalls = 0;
      assert.equal((await ask(user)).choices[0].message.content, 'luna alone');
      assert.equal(lunaCalls, 2);
    }
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('gem front (trial): Luna tool steps go out at once; otherwise Gem reply or Gem delegate; Gem failure keeps Luna', async () => {
  const key = 'test-key-12345678';
  let luna = null;
  let gem = '';
  const server = createGemBridgeServer({ apiKey: key, models: ['gemini-hydrogen'], front: true,
    askFn: async () => gem,
    fallbackFn: async () => ({ mode: 'fallback_codex', completion: { choices: [luna] } }) });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const ask = async () => (await (await fetch('http:' + '//127.0.0.1:' + server.address().port + '/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: JSON.stringify({ model: 'luna-x-gem', tools, messages: [{ role: 'user', content: 'hi' }] }) })).json()).choices[0].message;
  const bash = (command) => ({ message: { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'bash', arguments: JSON.stringify({ command }) } }] }, finish_reason: 'tool_calls' });
  try {
    luna = bash('cat README.md'); gem = 'Gem text';
    assert.match((await ask()).tool_calls[0].function.arguments, /cat README/);
    luna = { message: { role: 'assistant', content: 'Luna text' }, finish_reason: 'stop' };
    assert.equal((await ask()).content, 'Gem text');
    luna = bash('delegate claude "x" --out a.md'); gem = 'delegate codex "fix it" --out b.md';
    assert.match((await ask()).tool_calls[0].function.arguments, /delegate codex/);
    gem = 'delegate codex "x" --out a; rm -rf ~';
    assert.match((await ask()).tool_calls[0].function.arguments, /delegate claude/);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
