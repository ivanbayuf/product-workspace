import assert from 'node:assert/strict';
import { buildChatPrompt, createGemBridgeServer, interpretOrchestratorReply } from '../server.mjs';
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
    for (const options of [{ failUpstream: true }, { answer: 'I cannot execute shell commands', failFallback: true }]) {
      const result = await requestBridge({ stream, ...options });
      assert.equal(result.status, 502);
      assert.match(result.type, /application\/json/);
      assert.ok(JSON.parse(result.text).error);
    }
  });
  test(`other requests do not fall back in ${stream ? 'stream' : 'JSON'} mode`, async () => {
    for (const options of [{ enabled: false }, { answer: 'ordinary answer' }, { model: 'gemini-neon', answer: 'I cannot execute shell commands' }]) {
      const result = await requestBridge({ answer: 'I cannot execute shell commands', stream, ...options });
      assert.equal(result.fallbackCalls, 0);
      assert.equal(result.status, options.model ? 502 : 200);
    }
  });
}

test('stall replies fall back, including after a tool result', async () => {
  const key = 'test-key-12345678';
  let answer = '';
  let calls = 0;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async () => answer,
    fallbackFn: async () => {
      calls++;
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
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const host = '127.0.0.1';
  const url = 'http:' + '//' + host + ':' + server.address().port + '/v1/chat/completions';
  const send = (body) => fetch(url, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const tools = [{ type: 'function', function: { name: 'one' } }];
  const afterToolMessages = [
    { role: 'user', content: 'read my notion heartbreak' },
    { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'one', arguments: '{}' } }] },
    { role: 'tool', tool_call_id: 'c1', content: 'skill text' },
  ];
  const simpleMessages = [{ role: 'user', content: 'tell me something' }];
  const stallAfterTool = 'This turn loaded the Notion skill reference before hitting the per-turn tool limit, so I still have not read the page. Send one more quick go-ahead and I will run the Notion search on the next turn.';
  const cases = [
    { messages: afterToolMessages, tools, reply: stallAfterTool, expectFallback: true },
    { messages: simpleMessages, tools, reply: "Reply with a quick go-ahead and I'll fetch it.", expectFallback: true },
    { messages: afterToolMessages, tools, reply: 'Here is a summary of the page: three action items.', expectFallback: false },
    { messages: afterToolMessages, reply: stallAfterTool, expectFallback: false },
    { messages: afterToolMessages, tools, tool_choice: 'none', reply: stallAfterTool, expectFallback: false },
    { messages: simpleMessages, tools, reply: 'Reply with which one you mean and I will read its contents.', expectFallback: false },
    { messages: simpleMessages, tools, reply: 'You can go ahead and check the settings page.', expectFallback: false },
  ];
  try {
    for (const stream of [false, true]) {
      for (const c of cases) {
        answer = c.reply;
        const before = calls;
        const body = { model: 'gemini-hydrogen', messages: c.messages, stream };
        if (c.tools) body.tools = c.tools;
        if (c.tool_choice !== undefined) body.tool_choice = c.tool_choice;
        const response = await send(body);
        assert.equal(response.status, 200);
        assert.equal(calls, before + (c.expectFallback ? 1 : 0));
        if (stream) {
          const data = await response.text();
          assert.ok(data.includes('data: [DONE]'));
          const events = data.split('\n').filter(line => line.startsWith('data: ') && line !== 'data: [DONE]').map(line => JSON.parse(line.slice(6)));
          if (c.expectFallback) {
            assert.ok(events.some(event => event.choices[0]?.delta?.tool_calls?.[0]?.function?.name === 'one'));
          } else {
            assert.equal(events.map(event => event.choices[0]?.delta?.content ?? '').join(''), answer);
          }
        } else {
          const data = await response.json();
          if (c.expectFallback) {
            assert.equal(data.choices[0].finish_reason, 'tool_calls');
            assert.equal(data.choices[0].message.tool_calls[0].function.name, 'one');
          } else {
            assert.equal(data.choices[0].finish_reason, 'stop');
            assert.equal(data.choices[0].message.content, answer);
          }
        }
      }
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('interpretOrchestratorReply parses delegate, answer, fenced JSON, and falls back to plain', () => {
  assert.deepEqual(
    interpretOrchestratorReply('{"action":"delegate","task":"fetch Notion page"}'),
    { kind: 'delegate' },
  );
  assert.deepEqual(
    interpretOrchestratorReply('{"action":"answer","text":"42"}'),
    { kind: 'answer', text: '42' },
  );
  assert.deepEqual(
    interpretOrchestratorReply('```json\n{"action":"answer","text":"fenced"}\n```'),
    { kind: 'answer', text: 'fenced' },
  );
  assert.deepEqual(interpretOrchestratorReply('4'), { kind: 'plain' });
  assert.deepEqual(interpretOrchestratorReply('{"action":"answer", malformed}'), { kind: 'plain' });
  assert.deepEqual(interpretOrchestratorReply('{"action":"unknown","text":"hi"}'), { kind: 'plain' });
});

test('buildChatPrompt switches to orchestrator prompt only for hydrogen with tools when enabled', () => {
  const messages = [{ role: 'user', content: 'Hello' }];
  const oneTool = [tools[0]];

  const orchestrated = buildChatPrompt(messages, { model: 'gemini-hydrogen', tools: oneTool }, { orchestrator: true });
  assert.equal(orchestrated.orchestrated, true);
  assert.ok(orchestrated.prompt.includes('orchestrator'));
  assert.ok(!orchestrated.prompt.includes('<tool_calls>'));

  const prefixed = buildChatPrompt(messages, { model: 'gem-app/gemini-hydrogen', tools: oneTool }, { orchestrator: true });
  assert.equal(prefixed.orchestrated, true);
  assert.ok(prefixed.prompt.includes('orchestrator'));
  assert.ok(!prefixed.prompt.includes('<tool_calls>'));

  const defaultMode = buildChatPrompt(messages, { model: 'gemini-hydrogen', tools: oneTool });
  assert.equal(defaultMode.orchestrated, false);
  assert.ok(defaultMode.prompt.includes('<tool_calls>'));

  const neonMode = buildChatPrompt(messages, { model: 'gemini-neon', tools: oneTool }, { orchestrator: true });
  assert.equal(neonMode.orchestrated, false);
  assert.ok(neonMode.prompt.includes('<tool_calls>'));
});

test('orchestrator server handles delegate, answer, plain, fenced, errors, and transcripts', async () => {
  const key = 'test-key-12345678';
  const orchTools = [{ type: 'function', function: { name: 'one' } }];
  let askBehavior = () => '';
  let failFallback = false;
  let calls = 0;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    orchestrator: true,
    askFn: async () => askBehavior(),
    fallbackFn: async () => {
      calls += 1;
      if (failFallback) throw new Error('fallback boom');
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
  const send = (body) => fetch(url, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const fence = String.fromCharCode(96).repeat(3);
  const delegateJson = '{"action":"delegate","task":"read notion"}';
  const simpleMessages = [{ role: 'user', content: 'hello' }];
  const toolTranscript = [
    { role: 'user', content: 'read the report' },
    { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'one', arguments: '{}' } }] },
    { role: 'tool', tool_call_id: 'c1', content: 'page text' },
  ];
  const cases = [
    { messages: simpleMessages, ask: () => delegateJson, expectFallback: true },
    { messages: simpleMessages, ask: () => '{"action":"answer","text":"hello there"}', expectContent: 'hello there' },
    { messages: simpleMessages, ask: () => 'four', expectContent: 'four' },
    { messages: simpleMessages, ask: () => fence + 'json\n' + delegateJson + '\n' + fence, expectFallback: true },
    { messages: simpleMessages, ask: () => { throw new Error('ask boom'); }, expectFallback: true },
    { messages: simpleMessages, ask: () => { throw new Error('ask boom'); }, failFallback: true, expectStatus: 502 },
    { messages: toolTranscript, ask: () => '{"action":"answer","text":"summary done"}', expectContent: 'summary done' },
  ];
  try {
    for (const stream of [false, true]) {
      for (const c of cases) {
        askBehavior = c.ask;
        failFallback = Boolean(c.failFallback);
        const before = calls;
        const response = await send({ model: 'gemini-hydrogen', messages: c.messages, tools: orchTools, stream });
        if (c.expectStatus) {
          assert.equal(response.status, c.expectStatus);
          assert.equal(calls, before + 1);
          const errBody = await response.json();
          assert.ok(errBody.error);
          continue;
        }
        assert.equal(response.status, 200);
        assert.equal(calls, before + (c.expectFallback ? 1 : 0));
        if (stream) {
          const data = await response.text();
          assert.ok(data.includes('data: [DONE]'));
          const events = data
            .split('\n')
            .filter((line) => line.startsWith('data: ') && line !== 'data: [DONE]')
            .map((line) => JSON.parse(line.slice(6)));
          if (c.expectFallback) {
            assert.ok(events.some((event) => event.choices[0]?.delta?.tool_calls?.[0]?.function?.name === 'one'));
            assert.ok(events.some((event) => event.choices[0]?.finish_reason === 'tool_calls'));
          } else {
            assert.equal(events.map((event) => event.choices[0]?.delta?.content ?? '').join(''), c.expectContent);
            assert.ok(events.some((event) => event.choices[0]?.finish_reason === 'stop'));
          }
        } else {
          const data = await response.json();
          if (c.expectFallback) {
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

test('orchestrator direct route and refusal reroute work in JSON and streaming modes', async () => {
  const key = 'test-key-12345678';
  const orchTools = [{ type: 'function', function: { name: 'one' } }];
  let askBehavior = () => '';
  let failFallback = false;
  let askCalls = 0;
  let fallbackCalls = 0;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    orchestrator: true,
    askFn: async () => {
      askCalls += 1;
      return askBehavior();
    },
    fallbackFn: async () => {
      fallbackCalls += 1;
      if (failFallback) throw new Error('fallback boom');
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
  const send = (body) => fetch(url, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const notionToolTranscript = [
    { role: 'user', content: 'read my notion heartbreak' },
    { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'one', arguments: '{}' } }] },
    { role: 'tool', tool_call_id: 'c1', content: 'page text' },
  ];
  const synthesizeTranscript = [
    { role: 'user', content: 'read my notion heartbreak' },
    { role: 'assistant', content: 'Here is the page.' },
    { role: 'user', content: 'review that and synthesize it' },
  ];
  const tellMeMessages = [{ role: 'user', content: 'tell me something' }];
  const cases = [
    { messages: [{ role: 'user', content: 'read my notion heartbreak' }], expectAsk: 0, expectFallback: 1 },
    { messages: [{ role: 'user', content: 'read my figma file' }], expectAsk: 0, expectFallback: 1 },
    { messages: [{ role: 'user', content: 'what is 2+2' }], ask: () => 'four', expectAsk: 1, expectFallback: 0, expectContent: 'four' },
    { messages: notionToolTranscript, expectAsk: 0, expectFallback: 1 },
    { messages: synthesizeTranscript, ask: () => '{"action":"answer","text":"synth done"}', expectAsk: 1, expectFallback: 0, expectContent: 'synth done' },
    { messages: [{ role: 'user', content: 'read my notion heartbreak' }], failFallback: true, expectAsk: 0, expectFallback: 1, expectStatus: 502 },
    { messages: tellMeMessages, ask: () => "I don't have direct access to your Figma account or files.", expectAsk: 1, expectFallback: 1 },
    { messages: tellMeMessages, ask: () => "I can't retrieve your latest meeting notes from Google Drive right now.", expectAsk: 1, expectFallback: 1 },
    { messages: tellMeMessages, ask: () => "I can't tell you what your name means.", expectAsk: 1, expectFallback: 0, expectContent: "I can't tell you what your name means." },
    { messages: tellMeMessages, ask: () => "Your teammate can't access your page.", expectAsk: 1, expectFallback: 0, expectContent: "Your teammate can't access your page." },
  ];
  try {
    for (const stream of [false, true]) {
      for (const c of cases) {
        askBehavior = c.ask ?? (() => '');
        failFallback = Boolean(c.failFallback);
        const beforeAsk = askCalls;
        const beforeFallback = fallbackCalls;
        const response = await send({ model: 'gemini-hydrogen', messages: c.messages, tools: orchTools, stream });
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
          if (c.expectFallback) {
            assert.ok(events.some((event) => event.choices[0]?.delta?.tool_calls?.[0]?.function?.name === 'one'));
            assert.ok(events.some((event) => event.choices[0]?.finish_reason === 'tool_calls'));
          } else {
            assert.equal(events.map((event) => event.choices[0]?.delta?.content ?? '').join(''), c.expectContent);
            assert.ok(events.some((event) => event.choices[0]?.finish_reason === 'stop'));
          }
        } else {
          const data = await response.json();
          if (c.expectFallback) {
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

test('orchestrator omitted does not direct route notion prompts', async () => {
  const key = 'test-key-12345678';
  const orchTools = [{ type: 'function', function: { name: 'one' } }];
  let askCalls = 0;
  let fallbackCalls = 0;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async () => {
      askCalls += 1;
      return 'plain reply';
    },
    fallbackFn: async () => {
      fallbackCalls += 1;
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
  try {
    for (const stream of [false, true]) {
      const beforeAsk = askCalls;
      const beforeFallback = fallbackCalls;
      const response = await fetch(url, {
        method: 'POST',
        headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-hydrogen',
          messages: [{ role: 'user', content: 'read my notion heartbreak' }],
          tools: orchTools,
          stream,
        }),
      });
      assert.equal(response.status, 200);
      assert.equal(askCalls, beforeAsk + 1);
      assert.equal(fallbackCalls, beforeFallback + 1);
      if (stream) {
        const data = await response.text();
        assert.ok(data.includes('data: [DONE]'));
        const events = data
          .split('\n')
          .filter((line) => line.startsWith('data: ') && line !== 'data: [DONE]')
          .map((line) => JSON.parse(line.slice(6)));
        assert.ok(events.some((event) => event.choices[0]?.delta?.tool_calls?.[0]?.function?.name === 'one'));
      } else {
        const data = await response.json();
        assert.equal(data.choices[0].finish_reason, 'tool_calls');
        assert.equal(data.choices[0].message.tool_calls[0].function.name, 'one');
      }
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('GEM_BRIDGE_DIRECT_ROUTE overrides direct route pattern', async () => {
  const prev = process.env.GEM_BRIDGE_DIRECT_ROUTE;
  try {
    process.env.GEM_BRIDGE_DIRECT_ROUTE = 'calendar';
    const key = 'test-key-12345678';
    const orchTools = [{ type: 'function', function: { name: 'one' } }];
    let askCalls = 0;
    let fallbackCalls = 0;
    const server = createGemBridgeServer({
      apiKey: key,
      models: ['gemini-hydrogen'],
      orchestrator: true,
      askFn: async () => {
        askCalls += 1;
        return '{"action":"answer","text":"from gemini"}';
      },
      fallbackFn: async () => {
        fallbackCalls += 1;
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
    const cases = [
      { content: 'check my calendar', expectAsk: 0, expectFallback: 1 },
      { content: 'read my notion heartbreak', expectAsk: 1, expectFallback: 0, expectContent: 'from gemini' },
    ];
    try {
      for (const stream of [false, true]) {
        for (const c of cases) {
          const beforeAsk = askCalls;
          const beforeFallback = fallbackCalls;
          const response = await fetch(url, {
            method: 'POST',
            headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
            body: JSON.stringify({
              model: 'gemini-hydrogen',
              messages: [{ role: 'user', content: c.content }],
              tools: orchTools,
              stream,
            }),
          });
          assert.equal(response.status, 200);
          assert.equal(askCalls, beforeAsk + c.expectAsk);
          assert.equal(fallbackCalls, beforeFallback + c.expectFallback);
          if (stream) {
            const data = await response.text();
            assert.ok(data.includes('data: [DONE]'));
            const events = data
              .split('\n')
              .filter((line) => line.startsWith('data: ') && line !== 'data: [DONE]')
              .map((line) => JSON.parse(line.slice(6)));
            if (c.expectFallback) {
              assert.ok(events.some((event) => event.choices[0]?.delta?.tool_calls?.[0]?.function?.name === 'one'));
              assert.ok(events.some((event) => event.choices[0]?.finish_reason === 'tool_calls'));
            } else {
              assert.equal(events.map((event) => event.choices[0]?.delta?.content ?? '').join(''), c.expectContent);
              assert.ok(events.some((event) => event.choices[0]?.finish_reason === 'stop'));
            }
          } else {
            const data = await response.json();
            if (c.expectFallback) {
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
  } finally {
    if (prev === undefined) delete process.env.GEM_BRIDGE_DIRECT_ROUTE;
    else process.env.GEM_BRIDGE_DIRECT_ROUTE = prev;
  }
});

test('orchestrator omitted defaults to false and returns delegate JSON unchanged', async () => {
  const key = 'test-key-12345678';
  const orchTools = [{ type: 'function', function: { name: 'one' } }];
  const delegateJson = '{"action":"delegate","task":"read notion"}';
  let calls = 0;
  const server = createGemBridgeServer({
    apiKey: key,
    models: ['gemini-hydrogen'],
    askFn: async () => delegateJson,
    fallbackFn: async () => {
      calls += 1;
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
  try {
    for (const stream of [false, true]) {
      const response = await fetch(url, {
        method: 'POST',
        headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: 'gemini-hydrogen',
          messages: [{ role: 'user', content: 'hello' }],
          tools: orchTools,
          stream,
        }),
      });
      assert.equal(response.status, 200);
      assert.equal(calls, 0);
      if (stream) {
        const data = await response.text();
        assert.ok(data.includes('data: [DONE]'));
        const events = data
          .split('\n')
          .filter((line) => line.startsWith('data: ') && line !== 'data: [DONE]')
          .map((line) => JSON.parse(line.slice(6)));
        assert.equal(events.map((event) => event.choices[0]?.delta?.content ?? '').join(''), delegateJson);
      } else {
        const data = await response.json();
        assert.equal(data.choices[0].finish_reason, 'stop');
        assert.equal(data.choices[0].message.content, delegateJson);
      }
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
