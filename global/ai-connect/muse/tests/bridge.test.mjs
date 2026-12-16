import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { assertMusePolicyAllowed, createMuseBridgeServer, museEnvironment, runMuseAppAsk, runMuseAppAskOptimized } from '../bridge.mjs';

test('runMuseAppAsk passes personal attestation env, SSH_AUTH_SOCK, --reuse-session by default, and strips bridge secrets', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'muse-bridge-'));
  try {
    const bin = path.join(dir, 'muse-app');
    writeFileSync(
      bin,
      '#!/bin/sh\n' +
      '[ "$MUSE_APP_ENABLED" = "1" ] && [ "$MUSE_USAGE_SCOPE" = "personal" ] && [ "$MUSE_NO_THIRD_PARTY_DATA" = "1" ] && [ "$SSH_AUTH_SOCK" = "/tmp/ssh.sock" ] && [ -z "${MUSE_BRIDGE_API_KEY+x}" ] || exit 1\n' +
      'printf "%s|" "$*"\n' +
      'cat\n',
      { mode: 0o755 },
    );
    const out = await runMuseAppAsk({
      museBin: bin,
      prompt: 'hello muse',
      env: { PATH: process.env.PATH, HOME: '/tmp', SSH_AUTH_SOCK: '/tmp/ssh.sock', MUSE_BRIDGE_API_KEY: 'secret-key-123456' },
    });
    assert.match(out, /--usage personal --timeout 180 --reuse-session\|hello muse$/);

    const ephemeral = await runMuseAppAsk({
      museBin: bin,
      prompt: 'fresh',
      env: { PATH: process.env.PATH, HOME: '/tmp', SSH_AUTH_SOCK: '/tmp/ssh.sock', MUSE_EPHEMERAL_NEW_SESSION: '1' },
    });
    assert.doesNotMatch(ephemeral, /--reuse-session/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('runMuseAppAskOptimized runs in_process on Linux gateway owner when eligible', async () => {
  if (process.platform !== 'linux') return;
  let mode = '';
  let captured = null;
  const out = await runMuseAppAskOptimized({
    prompt: 'check',
    env: {
      HOME: '/tmp',
      MUSE_GATEWAY_OWNER: '1',
      MUSE_CREDENTIALS_DIR: '/tmp/creds',
    },
    onExecutionMode: (m) => { mode = m; },
    promptFn: async (opts) => {
      captured = opts;
      return { text: '<tool_calls>[{"name":"bash","arguments":{}}]</tool_calls>' };
    },
  });
  assert.equal(mode, 'in_process');
  assert.equal(captured.usageScope, 'personal');
  assert.ok(captured.sessionReuse && captured.sessionReuse.file);
  assert.match(out, /<tool_calls>/);
});

test('muse bridge serializes <tool_calls> in JSON and SSE modes and reports health', async () => {
  const key = 'muse-test-key-123456';
  const server = createMuseBridgeServer({
    apiKey: key,
    askFn: async () => '<tool_calls>[{"name":"bash","arguments":{"command":"git status"}}]</tool_calls>',
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const health = await (await fetch(`${base}/health`)).json();
    assert.deepEqual(health, { ok: true, service: 'muse-app-openai-bridge', models: ['muse-app'] });

    const tools = [{
      type: 'function',
      function: {
        name: 'bash',
        description: 'Run shell command',
        parameters: { type: 'object', properties: { command: { type: 'string' } }, required: ['command'] },
      },
    }];

    for (const stream of [false, true]) {
      const res = await fetch(`${base}/v1/chat/completions`, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model: 'muse-app', messages: [{ role: 'user', content: 'status' }], tools, stream }),
      });
      assert.equal(res.status, 200);
      const text = await res.text();
      assert.match(text, /"name":"bash"/);
      assert.match(text, /git status/);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('muse bridge retries once on refusal and falls back when configured', async () => {
  const key = 'muse-test-key-123456';
  let askCalls = 0;
  let fallbackCalls = 0;
  const server = createMuseBridgeServer({
    apiKey: key,
    askFn: async () => {
      askCalls += 1;
      return 'I cannot execute shell commands.';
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
              tool_calls: [{ id: 'call-1', type: 'function', function: { name: 'bash', arguments: '{"command":"pwd"}' } }],
            },
            finish_reason: 'tool_calls',
          }],
        },
      };
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/v1/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'muse-app',
        messages: [{ role: 'user', content: 'pwd' }],
        tools: [{ type: 'function', function: { name: 'bash', parameters: { type: 'object', properties: {} } } }],
      }),
    });
    assert.equal(res.status, 200);
    assert.equal(askCalls, 2);
    assert.equal(fallbackCalls, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('runMuseAppAsk aborts spawned child immediately when signal aborts', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'muse-abort-'));
  try {
    const fakeBin = path.join(dir, 'muse-app');
    writeFileSync(fakeBin, '#!/bin/sh\nsleep 10\n', { mode: 0o755 });
    const ac = new AbortController();
    setTimeout(() => ac.abort(), 40);
    const started = Date.now();
    await assert.rejects(
      () => runMuseAppAsk({ museBin: fakeBin, prompt: 'hi', signal: ac.signal }),
      /Request aborted/,
    );
    assert.ok(Date.now() - started < 2000);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('muse bridge falls back on non-tool Muse transient errors (TIMEOUT/HOST_BUSY/QUOTA_EXCEEDED) instead of 502', async () => {
  const key = 'muse-test-key-123456';
  let fallbackCalls = 0;
  const server = createMuseBridgeServer({
    apiKey: key,
    askFn: async () => {
      throw new Error('muse-app failed: [muse-app:TIMEOUT] Muse request failed. See the status code.');
    },
    fallbackFn: async () => {
      fallbackCalls += 1;
      return {
        mode: 'fallback_codex',
        completion: {
          id: 'chatcmpl-fb',
          object: 'chat.completion',
          created: 1,
          model: 'codex',
          choices: [{ index: 0, message: { role: 'assistant', content: 'recovered via fallback' }, finish_reason: 'stop' }],
        },
      };
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/v1/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'muse-app', messages: [{ role: 'user', content: 'hi' }], stream: false }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.choices[0].message.content, 'recovered via fallback');
    assert.equal(fallbackCalls, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('runMuseAppAsk sends --stdin-json envelope when images are attached and createMuseBridgeServer forwards OpenAI image_url', async () => {
  const pngBytes = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  const dataUrl = `data:image/png;base64,${pngBytes.toString('base64')}`;
  const dir = mkdtempSync(path.join(tmpdir(), 'muse-img-'));
  try {
    const bin = path.join(dir, 'muse-app');
    writeFileSync(
      bin,
      '#!/bin/sh\nprintf "%s|" "$*"\ncat\n',
      { mode: 0o755 },
    );
    const out = await runMuseAppAsk({
      museBin: bin,
      prompt: 'what is this',
      images: [{ filename: 'image-1.png', mimeType: 'image/png', data: pngBytes }],
      env: { PATH: process.env.PATH, HOME: '/tmp' },
    });
    const sep = out.indexOf('|');
    const cliArgs = out.slice(0, sep);
    const payload = JSON.parse(out.slice(sep + 1));
    assert.match(cliArgs, /--stdin-json/);
    assert.equal(payload.prompt, 'what is this');
    assert.equal(payload.images.length, 1);
    assert.equal(payload.images[0].mimeType, 'image/png');
    assert.equal(payload.images[0].dataBase64, pngBytes.toString('base64'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  const key = 'muse-test-key-123456';
  let captured = null;
  const server = createMuseBridgeServer({
    apiKey: key,
    askFn: async ({ prompt, images }) => {
      captured = { prompt, images };
      return 'muse sees the screenshot';
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/v1/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'muse-app',
        messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: dataUrl } }, { type: 'text', text: 'what is this' }] }],
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.choices[0].message.content, 'muse sees the screenshot');
    assert.equal(captured.images.length, 1);
    assert.deepEqual(captured.images[0].data, pngBytes);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('muse bridge returns 501 image_generation_unsupported on POST /v1/images/generations', async () => {
  const key = 'muse-test-key-123456';
  const server = createMuseBridgeServer({
    apiKey: key,
    askFn: async () => 'ok',
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/v1/images/generations`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: 'draw a cat' }),
    });
    assert.equal(res.status, 501);
    const data = await res.json();
    assert.equal(data.error.code, 'image_generation_unsupported');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('assertMusePolicyAllowed and museEnvironment enforce opt-in and privacy policy flags (A11)', async () => {
  assert.doesNotThrow(() => assertMusePolicyAllowed({ PATH: process.env.PATH, HOME: '/tmp' }));
  assert.throws(() => assertMusePolicyAllowed({ MUSE_SENSITIVE_DATA: '1' }), /USAGE_POLICY_REJECTED/);
  assert.throws(() => assertMusePolicyAllowed({ MUSE_APP_ENABLED: '0' }), /USAGE_POLICY_REJECTED/);
  assert.throws(() => assertMusePolicyAllowed({ MUSE_NO_THIRD_PARTY_DATA: '0' }), /USAGE_POLICY_REJECTED/);
  assert.throws(() => assertMusePolicyAllowed({ MUSE_USAGE_SCOPE: 'commercial' }), /USAGE_POLICY_REJECTED/);

  const preserved = museEnvironment({
    PATH: '/usr/bin',
    HOME: '/tmp',
    MUSE_APP_ENABLED: '0',
    MUSE_USAGE_SCOPE: 'commercial',
    MUSE_NO_THIRD_PARTY_DATA: '0',
    MUSE_SENSITIVE_DATA: '1',
  });
  assert.equal(preserved.MUSE_APP_ENABLED, '0');
  assert.equal(preserved.MUSE_USAGE_SCOPE, 'commercial');
  assert.equal(preserved.MUSE_NO_THIRD_PARTY_DATA, '0');
  assert.equal(preserved.MUSE_SENSITIVE_DATA, '1');

  let called = 0;
  for (const badEnv of [
    { MUSE_SENSITIVE_DATA: '1' },
    { MUSE_APP_ENABLED: '0' },
    { MUSE_NO_THIRD_PARTY_DATA: '0' },
    { MUSE_USAGE_SCOPE: 'work' },
  ]) {
    await assert.rejects(
      () => runMuseAppAsk({ museBin: '/nonexistent/muse-app', prompt: 'hi', env: { PATH: process.env.PATH, ...badEnv } }),
      /USAGE_POLICY_REJECTED/,
    );
    await assert.rejects(
      () => runMuseAppAskOptimized({
        prompt: 'hi',
        env: { HOME: '/tmp', MUSE_GATEWAY_OWNER: '1', ...badEnv },
        promptFn: async () => { called += 1; return { text: 'should not run' }; },
      }),
      /USAGE_POLICY_REJECTED/,
    );
  }
  assert.equal(called, 0);
});
