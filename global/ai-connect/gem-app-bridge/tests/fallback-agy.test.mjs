import assert from 'node:assert/strict';
import { createGemBridgeServer } from '../server.mjs';
import { test } from 'node:test';
import { agyModelFor, runFallbackWithAdapters } from '../fallback.mjs';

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

test('agyModelFor maps neon to agy neon and hydrogen to agy hydrogen', () => {
  assert.deepEqual(agyModelFor({ model: 'gemini-neon' }), { model: 'gemini-4-neon-high', cliModel: 'gemini-4-neon' });
  assert.deepEqual(agyModelFor({ model: 'gemini-hydrogen' }), { model: 'gemini-4-hydrogen-high', cliModel: 'gemini-4-hydrogen' });
  assert.deepEqual(agyModelFor({}), { model: 'gemini-4-hydrogen-high', cliModel: 'gemini-4-hydrogen' });
});

test('routes to agy first before Codex and preserves valid tool calls', async () => {
  let codexCalls = 0;
  let agyCalls = 0;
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
    agy: async (_body, timeoutMs) => { agyCalls += 1; agyTimeoutMs = timeoutMs; return validCompletion; },
    codex: async () => { codexCalls += 1; throw new Error('codex should not run when agy succeeds'); },
  });

  assert.equal(agyCalls, 1, 'agy must be attempted first');
  assert.equal(codexCalls, 0, 'Codex must not run when agy succeeds');
  assert.ok(agyTimeoutMs > 0 && agyTimeoutMs <= 650, 'agy must receive the primary fallback timeout share');
  assert.equal(result.mode, 'fallback_agy');
  const choice = result.completion?.choices?.[0];
  assert.equal(choice?.finish_reason, 'tool_calls');
  const call = choice?.message?.tool_calls?.[0];
  assert.equal(call?.function?.name, 'bash');
  const args = JSON.parse(call.function.arguments);
  assert.ok(/\bls\b/.test(args.command) && args.command.includes('.orca/gem-app-bridge'));
});

test('routes to Codex after agy fails, and to agnes after both fail', async () => {
  const order = [];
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
    agy: async (_body, timeoutMs) => {
      order.push('agy');
      agyTimeoutMs = timeoutMs;
      throw new Error('agy down');
    },
    codex: async (_body, timeoutMs) => {
      order.push('codex');
      codexTimeoutMs = timeoutMs;
      throw new Error('codex down');
    },
    agnes: async (_body, timeoutMs) => {
      order.push('agnes');
      agnesTimeoutMs = timeoutMs;
      return agnesCompletion;
    },
  });

  assert.deepEqual(order, ['agy', 'codex', 'agnes']);
  assert.ok(agyTimeoutMs > 0 && agyTimeoutMs <= 600);
  assert.ok(codexTimeoutMs > 0 && codexTimeoutMs <= 250);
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

async function requestBridge({ answer, stream = false, model = 'gemini-hydrogen', enabled = true, failFallback = false, failUpstream = false, fallbackOnToolFailure = true }) {
  let fallbackCalls = 0;
  let askCalls = 0;
  const server = createGemBridgeServer({
    apiKey,
    models: ['gemini-hydrogen', 'gemini-neon'],
    fallbackOnToolFailure,
    askFn: async () => {
      askCalls += 1;
      if (failUpstream) throw new Error('upstream failure');
      return typeof answer === 'function' ? answer(askCalls) : answer;
    },
    fallbackFn: async () => {
      fallbackCalls += 1;
      if (failFallback) throw new Error('fallback failure');
      return { mode: 'fallback_codex', completion };
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/v1/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: 'test' }], ...(enabled ? { tools: [tools[0]] } : {}), stream }),
    });
    return { status: response.status, type: response.headers.get('content-type'), text: await response.text(), fallbackCalls, askCalls };
  } finally { await new Promise((resolve) => server.close(resolve)); }
}

for (const stream of [false, true]) {
  for (const model of ['gemini-neon', 'gemini-hydrogen']) {
    test(`${model} serializes array and single-object <tool_calls> in ${stream ? 'stream' : 'JSON'} mode`, async () => {
      for (const answer of [
        '<tool_calls>[{"name":"bash","arguments":{"command":"git status"}}]</tool_calls>',
        '<tool_calls>{"tool_name":"bash","args":{"command":"git status"}}</tool_calls>',
      ]) {
        const result = await requestBridge({ answer, stream, model });
        assert.equal(result.status, 200);
        assert.equal(result.askCalls, 1);
        assert.equal(result.fallbackCalls, 0);
        if (stream) {
          assert.match(result.type, /text\/event-stream/);
          const events = result.text.trim().split('\n\n');
          assert.equal(events.pop(), 'data: [DONE]');
          const chunks = events.map((event) => JSON.parse(event.slice(6)));
          const tc = chunks.find((c) => c.choices[0]?.delta?.tool_calls)?.choices[0].delta.tool_calls[0];
          assert.equal(tc.function.name, 'bash');
          assert.deepEqual(JSON.parse(tc.function.arguments), { command: 'git status' });
        } else {
          const parsed = JSON.parse(result.text);
          assert.equal(parsed.choices[0].finish_reason, 'tool_calls');
          assert.equal(parsed.choices[0].message.tool_calls[0].function.name, 'bash');
        }
      }
    });
  }

  test(`retries once on refusal/malformed then succeeds without fallback in ${stream ? 'stream' : 'JSON'} mode`, async () => {
    const result = await requestBridge({
      stream,
      model: 'gemini-neon',
      answer: (call) => call === 1
        ? 'I cannot execute shell commands'
        : '<tool_calls>[{"name":"bash","arguments":{"command":"ls"}}]</tool_calls>',
    });
    assert.equal(result.status, 200);
    assert.equal(result.askCalls, 2);
    assert.equal(result.fallbackCalls, 0);
  });

  test(`refusal and malformed calls fall back after retry in ${stream ? 'stream' : 'JSON'} mode`, async () => {
    for (const answer of ['I cannot execute shell commands', '<tool_calls>broken</tool_calls>', '[{"name":"unknown","arguments":{}}]']) {
      const result = await requestBridge({ answer, stream, model: 'gemini-neon' });
      assert.equal(result.status, 200);
      assert.equal(result.askCalls, 2);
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

  test(`returns 502 when fallback is disabled or fails in ${stream ? 'stream' : 'JSON'} mode`, async () => {
    const disabled = await requestBridge({ answer: 'I cannot execute shell commands', stream, fallbackOnToolFailure: false });
    assert.equal(disabled.status, 502);
    assert.equal(disabled.fallbackCalls, 0);

    const failed = await requestBridge({ answer: 'I cannot execute shell commands', stream, failFallback: true });
    assert.equal(failed.status, 502);
    assert.equal(failed.fallbackCalls, 1);
  });
}

test('/v1/models lists gemini-neon and gemini-hydrogen', async () => {
  const server = createGemBridgeServer({ apiKey, models: ['gemini-neon', 'gemini-hydrogen'] });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/v1/models`, {
      headers: { authorization: `Bearer ${apiKey}` },
    });
    const list = await res.json();
    assert.deepEqual(list.data.map((m) => m.id), ['gemini-neon', 'gemini-hydrogen']);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('a Codex context overflow after agy returns 413 context_length_exceeded and skips agnes', async () => {
  const overflow = () => Object.assign(new Error('overflow'), { code: 'CONTEXT_OVERFLOW' });
  let later = 0;
  await assert.rejects(runFallbackWithAdapters({ messages: [] }, { agy: async () => { throw new Error('agy down'); }, codex: async () => { throw overflow(); }, agnes: async () => { later++; } }), { code: 'CONTEXT_OVERFLOW' });
  assert.equal(later, 0);
  const key = 'test-key-12345678';
  const server = createGemBridgeServer({ apiKey: key, models: ['gemini-hydrogen'], askFn: async () => 'I cannot execute shell commands', fallbackFn: async () => { throw overflow(); } });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = 'http:' + '//127.0.0.1:' + server.address().port + '/v1/';
    const headers = { authorization: 'Bearer ' + key, 'content-type': 'application/json' };
    for (const stream of [false, true]) {
      const res = await fetch(base + 'chat/completions', { method: 'POST', headers, body: JSON.stringify({ model: 'gemini-hydrogen', stream, tools, messages: [{ role: 'user', content: 'hi' }] }) });
      assert.equal(res.status, 413);
      assert.equal((await res.json()).error.code, 'context_length_exceeded');
    }
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('parses multiple <tool_calls> blocks in a single response', async () => {
  const result = await requestBridge({
    model: 'gemini-neon',
    stream: false,
    answer: '<tool_calls>[{"name":"bash","arguments":{"command":"pwd"}}]</tool_calls>\n<tool_calls>[{"name":"bash","arguments":{"command":"ls"}}]</tool_calls>',
  });
  assert.equal(result.status, 200);
  const parsed = JSON.parse(result.text);
  assert.equal(parsed.choices[0].message.tool_calls.length, 2);
  assert.equal(JSON.parse(parsed.choices[0].message.tool_calls[0].function.arguments).command, 'pwd');
  assert.equal(JSON.parse(parsed.choices[0].message.tool_calls[1].function.arguments).command, 'ls');
});
