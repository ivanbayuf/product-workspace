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

test('Luna gets a hidden gem_think tool that the bridge answers with gem-app', async () => {
  const key = 'test-key-12345678';
  const asks = [];
  const seen = [];
  let script = [];
  const think = (task, id = 'call-think') => ({ id, type: 'function', function: { name: 'gem_think', arguments: JSON.stringify({ task }) } });
  const reply = (message) => ({ mode: 'fallback_codex', completion: { choices: [{ message: { role: 'assistant', content: null, ...message }, finish_reason: message.tool_calls ? 'tool_calls' : 'stop' }] } });
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    think: true,
    askFn: async (opts) => {
      asks.push(opts);
      const task = opts.prompt.split('\n\nWhen your answer is complete')[0];
      if (task === 'boom') { opts.onDelta('half an ans'); throw new Error('down'); }
      if (task === 'long') { opts.onDelta('long answer\nGEMINI_ANSWER_END\n'); throw new Error('NATIVE_TURN_TIMEOUT'); }
      opts.onDelta('plan [span_1](start_span)A then B\nGEMINI_ANSWER_END');
      return '';
    },
    fallbackFn: async (body, options) => { seen.push({ ...body, timeoutMs: options.timeoutMs }); return script.shift()(body); },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = 'http:' + '//127.0.0.1:' + server.address().port + '/v1/chat/completions';
  const post = (body, stream = false) => fetch(url, { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: JSON.stringify({ model: 'luna-x-gem', stream, ...body }) });
  const clientTools = [{ type: 'function', function: { name: 'bash' } }];
  try {
    // One think round, then Luna answers: the client never sees gem_think.
    for (const stream of [false, true]) {
      asks.length = 0; seen.length = 0;
      script = [() => reply({ tool_calls: [think('plan this', 'c1')] }), () => reply({ content: 'final' })];
      const res = await post({ messages: [{ role: 'user', content: 'plan my week' }], tools: clientTools }, stream);
      const text = await res.text();
      assert.equal(res.status, 200);
      assert.match(text, /final/);
      assert.doesNotMatch(text, /gem_think/);
      assert.deepEqual(asks.map((a) => [a.model, a.stream, a.prompt.startsWith('plan this\n\n'), /GEMINI_ANSWER_END/.test(a.prompt)]), [['gemini-hydrogen', true, true, true]]);
      assert.ok(seen[1].timeoutMs <= seen[0].timeoutMs && seen[0].timeoutMs <= 180000);
      assert.deepEqual(seen[0].tools.map((t) => t.function.name), ['bash', 'gem_think']);
      const tail = seen[1].messages.slice(-2);
      assert.equal(tail[0].tool_calls[0].id, 'c1');
      assert.deepEqual([tail[1].role, tail[1].tool_call_id, tail[1].content], ['tool', 'c1', 'plan A then B']);
    }
    // Plain chat with no client tools still gets gem_think.
    seen.length = 0;
    script = [() => reply({ content: 'hi' })];
    await (await post({ messages: [{ role: 'user', content: 'hi' }] })).json();
    assert.deepEqual(seen[0].tools.map((t) => t.function.name), ['gem_think']);
    // tool_choice none / required keep the client's rule: no gem_think.
    for (const tool_choice of ['none', 'required']) {
      seen.length = 0;
      script = [() => reply({ content: 'x' })];
      await (await post({ messages: [{ role: 'user', content: 'hi' }], tools: clientTools, tool_choice })).json();
      assert.deepEqual(seen[0].tools.map((t) => t.function.name), ['bash']);
    }
    // Gem app failure: Luna is told and carries on; client tool calls in the think reply are dropped.
    asks.length = 0; seen.length = 0;
    script = [() => reply({ tool_calls: [think('boom'), { id: 'b1', type: 'function', function: { name: 'bash', arguments: '{}' } }] }), () => reply({ content: 'did it myself' })];
    const failed = await (await post({ messages: [{ role: 'user', content: 'x' }], tools: clientTools })).json();
    assert.equal(failed.choices[0].message.content, 'did it myself');
    assert.match(seen[1].messages.at(-1).content, /failed/);
    assert.equal(seen[1].messages.at(-2).tool_calls.length, 1);
    // gemini-app failed after a complete answer (ends with the marker): the answer is kept, marker removed.
    seen.length = 0;
    script = [() => reply({ tool_calls: [think('long')] }), () => reply({ content: 'ok' })];
    await (await post({ messages: [{ role: 'user', content: 'x' }], tools: clientTools })).json();
    assert.equal(seen[1].messages.at(-1).content, 'long answer');
    // Luna that never stops thinking: 2 real gem-app calls, a "limit" reply, then gem_think is stripped.
    asks.length = 0; seen.length = 0;
    script = [1, 2, 3].map((n) => () => reply({ tool_calls: [think('again ' + n)] }));
    script.push(() => reply({ content: 'giving up', tool_calls: [think('again 4'), { id: 'b2', type: 'function', function: { name: 'bash', arguments: '{}' } }] }));
    const looped = await (await post({ messages: [{ role: 'user', content: 'x' }], tools: clientTools })).json();
    assert.equal(asks.length, 2);
    assert.equal(seen.length, 4);
    assert.match(seen[3].messages.at(-1).content, /limit reached/);
    assert.deepEqual(looped.choices[0].message.tool_calls.map((c) => c.function.name), ['bash']);
    // Several gem_think calls in one reply still count against the cap of 2 real gem-app calls.
    asks.length = 0; seen.length = 0;
    script = [() => reply({ tool_calls: [think('a', 'm1'), think('b', 'm2'), think('c', 'm3')] }), () => reply({ content: 'done' })];
    const many = await (await post({ messages: [{ role: 'user', content: 'x' }], tools: clientTools })).json();
    assert.equal(asks.length, 2);
    assert.match(seen[1].messages.at(-1).content, /limit reached/);
    assert.equal(many.choices[0].message.content, 'done');
    // A second choice from the chain never reaches the client.
    script = [() => { const r = reply({ content: 'one' }); r.completion.choices.push({ message: { role: 'assistant', tool_calls: [think('leak')] } }); return r; }];
    const single = await (await post({ messages: [{ role: 'user', content: 'x' }], tools: clientTools })).json();
    assert.equal(single.choices.length, 1);
    // Only gem_think and nothing to say after the limit: 502.
    script = [1, 2, 3, 4].map((n) => () => reply({ tool_calls: [think('again ' + n)] }));
    assert.equal((await post({ messages: [{ role: 'user', content: 'x' }], tools: clientTools })).status, 502);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('gem_think is off unless turned on, and respects one deadline for the whole message', async () => {
  const key = 'test-key-12345678';
  let asks = 0;
  const seen = [];
  const make = (opts) => createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async () => { asks++; return ''; },
    fallbackFn: async (body, options) => {
      seen.push({ tools: (body.tools ?? []).map((t) => t.function.name), timeoutMs: options.timeoutMs });
      const thinking = seen.length === 1 && body.tools?.some((t) => t.function.name === 'gem_think');
      return { mode: 'fallback_codex', completion: { choices: [{ message: thinking ? { role: 'assistant', content: null, tool_calls: [{ id: 't', type: 'function', function: { name: 'gem_think', arguments: '{"task":"plan"}' } }] } : { role: 'assistant', content: 'done' }, finish_reason: 'stop' }] } };
    },
    ...opts,
  });
  for (const [opts, expectTools, expectAsks, expectRounds] of [
    [{}, [], 0, 1], // default: off
    [{ think: true, timeoutSec: 40 }, ['gem_think'], 0, 2], // 40 s minus the 30 s reserve is too little: gem-app is not asked
  ]) {
    seen.length = 0; asks = 0;
    const server = make(opts);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const res = await fetch('http:' + '//127.0.0.1:' + server.address().port + '/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: JSON.stringify({ model: 'luna-x-gem', messages: [{ role: 'user', content: 'plan' }] }) });
      assert.equal((await res.json()).choices[0].message.content, 'done');
      assert.deepEqual(seen[0].tools, expectTools);
      assert.equal(asks, expectAsks);
      assert.equal(seen.length, expectRounds);
      assert.ok(seen.every((r) => r.timeoutMs <= (opts.timeoutSec ?? 180) * 1000));
    } finally { await new Promise((resolve) => server.close(resolve)); }
  }
});
