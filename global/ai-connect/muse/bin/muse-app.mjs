#!/usr/bin/env node
import { execFile } from 'node:child_process';
import { enforcePermittedUsage, isMuseEnabled, normalizeMuseExitCode, parseGatewayStderrCode, parseTimeoutMs, runMusePrompt, MuseAdapterError } from '../src/muse-adapter.mjs';

function parseArgs(argv) {
  const out = {
    json: false,
    timeoutSec: undefined,
    sessionId: undefined,
    taskTier: undefined,
    usageScope: undefined,
    sensitive: false,
    promptParts: [],
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--pipeline-output') out.pipelineOutput = true;
    else if (a === '--json') out.json = true;
    else if (a === '--sensitive') out.sensitive = true;
    else if (a === '--timeout' && argv[i + 1]) out.timeoutSec = argv[++i];
    else if (a === '--session-id' && argv[i + 1]) out.sessionId = argv[++i];
    else if (a === '--tier' && argv[i + 1]) out.taskTier = argv[++i];
    else if (a === '--usage' && argv[i + 1]) out.usageScope = argv[++i];
    else if (a === '--help' || a === '-h') out.help = true;
    else if (a.startsWith("--")) throw new MuseAdapterError("INVALID_ARGS", "Unknown or incomplete Muse option.", 2);
    else out.promptParts.push(a);
  }
  return out;
}

async function readStdinIfPiped() {
  if (process.stdin.isTTY) return '';
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 1024 * 1024) throw new MuseAdapterError('INPUT_TOO_LARGE', 'Prompt exceeds 1 MiB.', 2);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

let args;
try {
  args = parseArgs(process.argv.slice(2));
} catch {
  process.stderr.write('[muse-app:INVALID_ARGS] Unknown or incomplete option.\n');
  process.exit(2);
}
if (args.help) {
  console.log(
    'Usage: MUSE_APP_ENABLED=1 muse-app [--timeout <sec>] [--session-id <uuid>] [--tier standard|critical] [--usage personal|commercial] [--sensitive] [--json] <prompt>',
  );
  process.exit(0);
}


const controller = new AbortController();
const onSignal = () => controller.abort();
process.on('SIGINT', onSignal);
process.on('SIGTERM', onSignal);
process.on('SIGHUP', onSignal);

try {
  const stdinText = await readStdinIfPiped();
  const prompt = [args.promptParts.join(' ').trim(), stdinText.trim()].filter(Boolean).join('\n\n');
  if (!prompt || Buffer.byteLength(prompt) > 1024 * 1024) {
    throw new MuseAdapterError('INVALID_INPUT', 'Expected a nonempty prompt up to 1 MiB.', 2);
  }
  const checkResponse = (text) => {
    if (typeof text !== 'string' || !text.trim() || /(?:^|\n)\s*===FAILED===\s*$/.test(text)) {
      throw new MuseAdapterError('WORKER_REFUSED', 'Muse could not complete the request.');
    }
    if (args.pipelineOutput && !/(?:^|\n)===END===\s*$/.test(text)) {
      throw new MuseAdapterError('MISSING_COMPLETION_MARKER', 'Muse response omitted its completion marker.');
    }
  };
  const options = { prompt, taskTier: args.taskTier, usageScope: args.usageScope, sensitive: args.sensitive };
  const gateway = process.env.MUSE_GATEWAY_SSH;
  if (gateway) {
    if (!isMuseEnabled()) throw new MuseAdapterError('PROVIDER_DISABLED', 'Muse is disabled.', 78);
    enforcePermittedUsage(options);
    const destination = /^[A-Za-z0-9][A-Za-z0-9_.-]*(?:@[A-Za-z0-9][A-Za-z0-9_.-]*)?$/;
    if (!destination.test(gateway) || args.sessionId || process.env.MUSE_GATEWAY_OWNER === '1') {
      throw new MuseAdapterError('INVALID_CONFIG', 'Expected a trusted SSH destination and a fresh session.', 2);
    }
    const timeout = parseTimeoutMs(args.timeoutSec);
    const command = ['~/.local/bin/muse-gateway', '--usage', 'personal', '--timeout', String(timeout / 1000)];
    if (args.pipelineOutput) command.push('--pipeline-output');
    if (args.json) command.push('--json');
    const response = await new Promise((resolve, reject) => {
      const child = execFile('ssh', ['-T', '-oBatchMode=yes', '-oStrictHostKeyChecking=yes',
        '-oConnectTimeout=8', '-oForwardAgent=no', '-oForwardX11=no', '-oClearAllForwardings=yes',
        '-oPermitLocalCommand=no', '-oControlMaster=no', '-oControlPath=none',
        '-oServerAliveInterval=5', '-oServerAliveCountMax=2', '--', gateway, ...command], {
        signal: controller.signal, timeout: timeout + 8000, killSignal: 'SIGKILL', maxBuffer: 2 * 1024 * 1024,
      }, (error, stdout, stderr) => {
        if (!error) resolve(stdout);
        else if (controller.signal.aborted) reject(new MuseAdapterError('CANCELLED', 'Gateway call cancelled.', 130));
        else if (error.code === 124 || error.killed) reject(new MuseAdapterError('TIMEOUT', 'Gateway deadline exceeded.', 124));
        else if (error.code === 255 || error.code === 'ENOENT') reject(new MuseAdapterError('GATEWAY_UNAVAILABLE', 'SSH failed.', 78));
        else {
          const numericExit = normalizeMuseExitCode(error.code, 1);
          const gatewayCode = parseGatewayStderrCode(stderr) || 'GATEWAY_FAILED';
          reject(new MuseAdapterError(gatewayCode, 'Gateway call failed.', numericExit));
        }
      });
      child.stdin.on('error', () => {});
      child.stdin.end(prompt);
    });
    let answer = response;
    if (args.json) {
      let item;
      try { item = JSON.parse(response); } catch {
        throw new MuseAdapterError('INCOMPLETE_RESPONSE', 'Invalid gateway response.');
      }
      if (item?.ok !== true || item?.provider !== 'muse-app') {
        throw new MuseAdapterError('INCOMPLETE_RESPONSE', 'Invalid gateway response.');
      }
      answer = item.text;
    }
    checkResponse(answer);
    process.stdout.write(response);
  } else {
    const res = await runMusePrompt({
      prompt,
      timeoutSec: args.timeoutSec,
      sessionId: args.sessionId,
      taskTier: args.taskTier,
      usageScope: args.usageScope,
      sensitive: args.sensitive,
      signal: controller.signal,
    });
    checkResponse(res.text);
    if (args.json) {
      process.stdout.write(`${JSON.stringify(res)}\n`);
    } else {
      process.stdout.write(`${res.text}\n`);
    }
  }
} catch (err) {
  const code = err instanceof MuseAdapterError ? err.code : 'UNKNOWN_ERROR';
  const exitCode = err instanceof MuseAdapterError ? err.exitCode : 1;
  const message = 'Muse request failed. See the status code.';
  if (args.json) {
    process.stderr.write(
      `${JSON.stringify({
        ok: false,
        provider: 'muse-app',
        platform: process.platform,
        modelIdentity: 'unverified',
        quotaAttribution: 'unverified',
        code,
        message,
      })}\n`,
    );
  } else {
    process.stderr.write(`[muse-app:${code}] ${message}\n`);
  }
  process.exitCode = exitCode;
} finally {
  process.off('SIGINT', onSignal);
  process.off('SIGTERM', onSignal);
  process.off('SIGHUP', onSignal);
}
