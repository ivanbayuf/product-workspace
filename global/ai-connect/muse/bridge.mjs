#!/usr/bin/env node
/**
 * Localhost-only (127.0.0.1:41938) OpenAI-compatible HTTP bridge for `muse-app`.
 * Lets OpenCode (Orca) and Hermes (`hermes-agent`) use `muse-app` as a personal,
 * non-commercial chat operator with full tool-calling support.
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  clearCredentialEnvironment,
  createGemBridgeServer,
  parseModels,
  stripGeminiCitations,
} from '../gem-app-bridge/server.mjs';
import { runMusePrompt } from './src/muse-adapter.mjs';
import { parseSessionMaxTurns, resolveSessionFile } from './src/session-store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_MUSE_BIN = path.resolve(__dirname, '../../bin/muse-app');

export function resolveMuseBin({ env = process.env, home = env.HOME || os.homedir() } = {}) {
  const candidates = [
    env.MUSE_BRIDGE_CLI_PATH,
    env.MUSE_GATEWAY_OWNER === '1' ? path.join(home, '.local/bin/muse-gateway') : '',
    DEFAULT_MUSE_BIN,
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      return candidate;
    } catch {}
  }
  return DEFAULT_MUSE_BIN;
}

function shouldReuseSession(env = process.env) {
  if (String(env.MUSE_EPHEMERAL_NEW_SESSION ?? '').trim() === '1') return false;
  if (String(env.MUSE_REUSE_SESSION ?? '').trim() === '0') return false;
  return true;
}

export function assertMusePolicyAllowed(env = process.env) {
  if (String(env.MUSE_SENSITIVE_DATA ?? '').trim() === '1') {
    throw new Error('USAGE_POLICY_REJECTED: Muse is prohibited when MUSE_SENSITIVE_DATA=1');
  }
  if (String(env.MUSE_APP_ENABLED ?? '').trim() === '0') {
    throw new Error('USAGE_POLICY_REJECTED: Muse is disabled (MUSE_APP_ENABLED=0)');
  }
  if (String(env.MUSE_NO_THIRD_PARTY_DATA ?? '').trim() === '0') {
    throw new Error('USAGE_POLICY_REJECTED: Muse requires MUSE_NO_THIRD_PARTY_DATA=1');
  }
  const scope = env.MUSE_USAGE_SCOPE !== undefined ? String(env.MUSE_USAGE_SCOPE).trim() : '';
  if (scope && scope !== 'personal') {
    throw new Error(`USAGE_POLICY_REJECTED: Muse requires personal usage scope (got '${scope}')`);
  }
}

export function museEnvironment(env) {
  const allowed = [
    'PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'TERM', 'LANG', 'LC_ALL', 'LC_CTYPE',
    'TMPDIR', 'XDG_CONFIG_HOME', 'XDG_CACHE_HOME', 'XDG_DATA_HOME', 'XDG_STATE_HOME',
    'SSL_CERT_FILE', 'SSL_CERT_DIR', 'SSH_AUTH_SOCK', 'SSH_AGENT_PID',
    'MUSE_GATEWAY_SSH', 'MUSE_GATEWAY_OWNER', 'MUSE_CREDENTIALS_DIR',
    'MUSE_MAX_CONCURRENT', 'MUSE_REUSE_SESSION', 'MUSE_SESSION_FILE', 'MUSE_SESSION_MAX_TURNS',
    'MUSE_SSH_CONTROL_MASTER',
    'MUSE_SENSITIVE_DATA', 'MUSE_APP_ENABLED', 'MUSE_USAGE_SCOPE', 'MUSE_NO_THIRD_PARTY_DATA',
  ];
  const childEnv = Object.fromEntries(allowed.filter((k) => env[k] !== undefined).map((k) => [k, env[k]]));
  if (childEnv.MUSE_APP_ENABLED === undefined) childEnv.MUSE_APP_ENABLED = '1';
  if (childEnv.MUSE_USAGE_SCOPE === undefined) childEnv.MUSE_USAGE_SCOPE = 'personal';
  if (childEnv.MUSE_NO_THIRD_PARTY_DATA === undefined) childEnv.MUSE_NO_THIRD_PARTY_DATA = '1';
  if (shouldReuseSession(env)) {
    childEnv.MUSE_REUSE_SESSION = '1';
    if (!childEnv.MUSE_SESSION_MAX_TURNS) childEnv.MUSE_SESSION_MAX_TURNS = '8';
  }
  return childEnv;
}

export function runMuseAppAsk({
  museBin,
  prompt,
  images = [],
  timeoutSec = 180,
  signal = null,
  env = process.env,
} = {}) {
  return new Promise((resolve, reject) => {
    try {
      assertMusePolicyAllowed(env);
    } catch (err) {
      reject(err);
      return;
    }
    if (signal?.aborted) {
      reject(Object.assign(new Error('Request aborted'), { name: 'AbortError', code: 'ABORT_ERR' }));
      return;
    }
    const hasImages = Array.isArray(images) && images.length > 0;
    const bin = museBin || resolveMuseBin({ env });
    const args = ['--usage', 'personal', '--timeout', String(timeoutSec)];
    if (hasImages) args.push('--stdin-json');
    if (shouldReuseSession(env)) args.push('--reuse-session');

    const child = spawn(bin, args, {
      env: museEnvironment(env),
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    child.stdin.on('error', () => {});
    const stdinPayload = hasImages
      ? JSON.stringify({
        prompt,
        images: images.map((img) => ({
          filename: img.filename,
          mimeType: img.mimeType,
          dataBase64: Buffer.from(img.data).toString('base64'),
        })),
      })
      : prompt;
    child.stdin.end(stdinPayload, 'utf8');

    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;

    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      if (err) reject(err); else resolve(value);
    };
    const killChild = () => {
      try { child.stdout.destroy(); } catch {}
      try { child.stderr.destroy(); } catch {}
      try { child.kill('SIGTERM'); } catch {}
      setTimeout(() => { try { child.kill('SIGKILL'); } catch {} }, 1500).unref();
    };
    const onAbort = () => {
      killChild();
      finish(Object.assign(new Error('Request aborted'), { name: 'AbortError', code: 'ABORT_ERR' }));
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    const timer = setTimeout(() => {
      timedOut = true;
      killChild();
    }, (timeoutSec + 10) * 1000);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', (err) => {
      finish(new Error(`Failed to launch muse-app: ${err.message}`));
    });
    child.on('close', (code) => {
      const hasRescuable = /(?:GEMINI_ANSWER_END|===END===|<\/tool_calls?>)/i.test(stdout);
      if (timedOut) {
        if (hasRescuable) { finish(null, stripGeminiCitations(stdout)); return; }
        finish(new Error(`muse-app timed out after ${timeoutSec}s`));
        return;
      }
      if (code !== 0) {
        if (hasRescuable) { finish(null, stripGeminiCitations(stdout)); return; }
        const detail = stderr.trim().split('\n')[0] || `exit ${code}`;
        finish(new Error(`muse-app failed: ${detail}`));
        return;
      }
      finish(null, stripGeminiCitations(stdout));
    });
  });
}

export async function runMuseAppAskOptimized({
  museBin,
  prompt,
  images = [],
  timeoutSec = 180,
  signal = null,
  env = process.env,
  onExecutionMode,
  promptFn = runMusePrompt,
} = {}) {
  if (signal?.aborted) {
    throw Object.assign(new Error('Request aborted'), { name: 'AbortError', code: 'ABORT_ERR' });
  }
  assertMusePolicyAllowed(env);
  const hasImages = Array.isArray(images) && images.length > 0;
  const canInProcess = !museBin
    && !env.MUSE_BRIDGE_CLI_PATH
    && process.platform === 'linux'
    && env.MUSE_GATEWAY_OWNER === '1'
    && !env.MUSE_GATEWAY_SSH
    && Boolean(String(env.MUSE_CREDENTIALS_DIR ?? '').trim());

  if (canInProcess) {
    onExecutionMode?.('in_process');
    const childEnv = museEnvironment(env);
    const reuse = shouldReuseSession(childEnv);
    const res = await promptFn({
      prompt,
      ...(hasImages ? { images } : {}),
      env: childEnv,
      timeoutSec,
      signal,
      usageScope: 'personal',
      sessionReuse: reuse ? {
        file: resolveSessionFile({ env: childEnv }),
        reset: false,
        maxTurns: parseSessionMaxTurns(childEnv.MUSE_SESSION_MAX_TURNS),
      } : null,
    });
    return stripGeminiCitations(res?.text ?? '');
  }

  onExecutionMode?.('spawn');
  return runMuseAppAsk({ museBin, prompt, ...(hasImages ? { images } : {}), timeoutSec, signal, env });
}

export function createMuseBridgeServer({
  host = '127.0.0.1',
  apiKey,
  models = ['muse-app'],
  askFn = runMuseAppAskOptimized,
  fallbackFn,
  timeoutSec = 180,
  maxConcurrent = Number(process.env.MUSE_BRIDGE_MAX_CONCURRENT || 2),
  fallbackOnToolFailure = process.env.MUSE_BRIDGE_TOOL_FALLBACK !== '0',
} = {}) {
  return createGemBridgeServer({
    host,
    apiKey,
    models: parseModels(Array.isArray(models) ? models.join(',') : models),
    askFn,
    imageGenFn: null,
    ...(fallbackFn ? { fallbackFn } : {}),
    timeoutSec,
    maxConcurrent,
    serviceName: 'muse-app-openai-bridge',
    fallbackOnToolFailure,
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const host = process.env.MUSE_BRIDGE_HOST || '127.0.0.1';
  const port = Number(process.env.MUSE_BRIDGE_PORT || 41938);
  const apiKey = process.env.MUSE_BRIDGE_API_KEY || '';
  const models = parseModels(process.env.MUSE_BRIDGE_MODELS || 'muse-app');
  const timeoutSec = Number(process.env.MUSE_BRIDGE_TIMEOUT_SEC || 180);
  clearCredentialEnvironment(process.env);

  const server = createMuseBridgeServer({ host, apiKey, models, timeoutSec });
  server.listen(port, host, () => {
    console.log(JSON.stringify({ status: 'listening', host, port, models }));
  });
}
