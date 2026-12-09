#!/usr/bin/env node
import { runMusePrompt, MuseAdapterError } from '../src/muse-adapter.mjs';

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
  for await (const chunk of process.stdin) chunks.push(chunk);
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

const stdinText = await readStdinIfPiped();
const prompt = [args.promptParts.join(' ').trim(), stdinText.trim()].filter(Boolean).join('\n\n');

const controller = new AbortController();
const onSignal = () => controller.abort();
process.on('SIGINT', onSignal);
process.on('SIGTERM', onSignal);
process.on('SIGHUP', onSignal);

try {
  const res = await runMusePrompt({
    prompt,
    timeoutSec: args.timeoutSec,
    sessionId: args.sessionId,
    taskTier: args.taskTier,
    usageScope: args.usageScope,
    sensitive: args.sensitive,
    signal: controller.signal,
  });
  if (/(?:^|\n)\s*===FAILED===\s*$/.test(res.text)) {
    throw new MuseAdapterError('WORKER_REFUSED', 'Muse could not complete the request.');
  }
  if (args.pipelineOutput && !/(?:^|\n)===END===\s*$/.test(res.text)) {
    throw new MuseAdapterError('INCOMPLETE_RESPONSE', 'Muse response omitted its completion marker.');
  }
  if (args.json) {
    process.stdout.write(`${JSON.stringify(res)}\n`);
  } else {
    process.stdout.write(`${res.text}\n`);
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
