#!/usr/bin/env node
import { execFile } from 'node:child_process';
import { chmodSync, lstatSync, mkdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { enforcePermittedUsage, isMuseEnabled, MUSE_MAX_IMAGE_BYTES, normalizeMuseExitCode, parseGatewayStderrCode, parseTimeoutMs, resetMuseSession, runMusePrompt, validateMuseImages, MuseAdapterError } from '../src/muse-adapter.mjs';
import { parseSessionMaxTurns, resolveSessionFile, sessionReuseWanted, SessionStoreError } from '../src/session-store.mjs';

const EXT_TO_MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

function loadImageFiles(imagePaths) {
  const images = [];
  for (const imgPath of imagePaths) {
    let st;
    try { st = lstatSync(imgPath); } catch { throw new MuseAdapterError('INVALID_INPUT', 'Image file not found.', 2); }
    if (!st.isFile() || st.isSymbolicLink()) {
      throw new MuseAdapterError('INVALID_INPUT', 'Image path must be a regular non-symlink file.', 2);
    }
    if (st.size <= 0 || st.size > MUSE_MAX_IMAGE_BYTES) {
      throw new MuseAdapterError('INPUT_TOO_LARGE', 'Each Muse image must be non-empty and 2 MiB or less.', 2);
    }
    const ext = path.extname(imgPath).toLowerCase();
    const mimeType = EXT_TO_MIME[ext];
    if (!mimeType) {
      throw new MuseAdapterError('INVALID_INPUT', 'Unsupported image extension (expected png, jpg, jpeg, webp, gif).', 2);
    }
    images.push({ filename: path.basename(imgPath), mimeType, data: readFileSync(imgPath) });
  }
  return images;
}

function parseArgs(argv) {
  const out = {
    json: false,
    stdinJson: false,
    timeoutSec: undefined,
    sessionId: undefined,
    taskTier: undefined,
    usageScope: undefined,
    sensitive: false,
    reuseSession: false,
    resetSession: false,
    sessionMaxTurns: undefined,
    imagePaths: [],
    promptParts: [],
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--pipeline-output') out.pipelineOutput = true;
    else if (a === '--json') out.json = true;
    else if (a === '--stdin-json') out.stdinJson = true;
    else if (a === '--sensitive') out.sensitive = true;
    else if (a === '--timeout' && argv[i + 1]) out.timeoutSec = argv[++i];
    else if (a === '--session-id' && argv[i + 1]) out.sessionId = argv[++i];
    else if (a === '--reuse-session') out.reuseSession = true;
    else if (a === '--reset-session') out.resetSession = true;
    else if (a === '--session-max-turns' && argv[i + 1]) out.sessionMaxTurns = argv[++i];
    else if (a === '--tier' && argv[i + 1]) out.taskTier = argv[++i];
    else if (a === '--usage' && argv[i + 1]) out.usageScope = argv[++i];
    else if (a === '--image' && argv[i + 1]) out.imagePaths.push(argv[++i]);
    else if (a === '--help' || a === '-h') out.help = true;
    else if (a.startsWith("--")) throw new MuseAdapterError("INVALID_ARGS", "Unknown or incomplete Muse option.", 2);
    else out.promptParts.push(a);
  }
  return out;
}

async function readStdinIfPiped(maxBytes = 1024 * 1024) {
  if (process.stdin.isTTY) return '';
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > maxBytes) throw new MuseAdapterError('INPUT_TOO_LARGE', 'Stdin payload exceeds limit.', 2);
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
    'Usage: MUSE_APP_ENABLED=1 muse-app [--timeout <sec>] [--session-id <uuid>] [--tier standard|critical] [--usage personal|commercial] [--sensitive] [--json] <prompt>\n' +
    '       Shared worker thread (opt-in): --reuse-session or MUSE_REUSE_SESSION=1; --reset-session starts a new one\n' +
    '       (alone, with no prompt, it only forgets the stored thread). MUSE_EPHEMERAL_NEW_SESSION=1 always uses a\n' +
    '       one-off thread. --session-max-turns <n> or MUSE_SESSION_MAX_TURNS (default 20, 0 = no cap).',
  );
  process.exit(0);
}


const controller = new AbortController();
const onSignal = () => controller.abort();
process.on('SIGINT', onSignal);
process.on('SIGTERM', onSignal);
process.on('SIGHUP', onSignal);

try {
  const stdinText = await readStdinIfPiped(args.stdinJson ? 6 * 1024 * 1024 : 1024 * 1024);
  let promptText = stdinText.trim();
  const stdinImages = [];
  if (args.stdinJson && stdinText.trim()) {
    let envelope;
    try { envelope = JSON.parse(stdinText); } catch { throw new MuseAdapterError('INVALID_INPUT', 'Invalid JSON stdin payload.', 2); }
    if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) {
      throw new MuseAdapterError('INVALID_INPUT', 'Expected JSON object on stdin.', 2);
    }
    promptText = typeof envelope.prompt === 'string' ? envelope.prompt.trim() : '';
    if (Array.isArray(envelope.images)) {
      for (let i = 0; i < envelope.images.length; i += 1) {
        const item = envelope.images[i];
        if (!item || typeof item.dataBase64 !== 'string') {
          throw new MuseAdapterError('INVALID_INPUT', 'Invalid image entry in JSON stdin payload.', 2);
        }
        stdinImages.push({
          filename: String(item.filename || `image-${i + 1}.png`),
          mimeType: String(item.mimeType || ''),
          data: Buffer.from(item.dataBase64, 'base64'),
        });
      }
    }
  }
  const images = validateMuseImages([...stdinImages, ...loadImageFiles(args.imagePaths)]);
  const prompt = [args.promptParts.join(' ').trim(), promptText].filter(Boolean).join('\n\n');
  // Shared worker thread (opt-in). The explicit flag or env turns it on; MUSE_EPHEMERAL_NEW_SESSION=1 always wins.
  // An explicit --session-id keeps its old meaning and is never combined with the shared thread.
  if (args.sessionId && (args.reuseSession || args.resetSession)) {
    throw new MuseAdapterError('INVALID_ARGS', 'Use either a shared worker session or --session-id.', 2);
  }
  const reuse = !args.sessionId && sessionReuseWanted({ reuseFlag: args.reuseSession, resetFlag: args.resetSession });
  const resetOnly = args.resetSession && !prompt && images.length === 0;
  let maxTurns;
  if (reuse && !resetOnly) {
    try {
      maxTurns = parseSessionMaxTurns(args.sessionMaxTurns ?? process.env.MUSE_SESSION_MAX_TURNS);
    } catch (err) {
      if (err instanceof SessionStoreError) throw new MuseAdapterError(err.code, err.message, err.exitCode);
      throw err;
    }
  }
  if (!resetOnly && ((!prompt && images.length === 0) || Buffer.byteLength(prompt) > 1024 * 1024)) {
    throw new MuseAdapterError('INVALID_INPUT', 'Expected a nonempty prompt up to 1 MiB.', 2);
  }
  const resetMessage = 'Muse worker session reset: the next shared-thread call starts a new thread.';
  const checkResponse = (text) => {
    if (typeof text !== 'string' || !text.trim() || /(?:^|\n)\s*===FAILED===\s*$/.test(text)) {
      throw new MuseAdapterError('WORKER_REFUSED', 'Muse could not complete the request.');
    }
    // A reply without ===END=== is passed through: delegate/critique/swarm check the marker themselves and keep
    // the text as <out>.partial, so Ivan can see what Muse said (MUSE-PARTIAL-001).
  };
  const options = { prompt, taskTier: args.taskTier, usageScope: args.usageScope, sensitive: args.sensitive };
  const gateway = process.env.MUSE_GATEWAY_SSH;
  if (gateway) {
    if (!isMuseEnabled()) throw new MuseAdapterError('PROVIDER_DISABLED', 'Muse is disabled.', 78);
    if (!resetOnly) enforcePermittedUsage(options);
    const destination = /^[A-Za-z0-9][A-Za-z0-9_.-]*(?:@[A-Za-z0-9][A-Za-z0-9_.-]*)?$/;
    if (!destination.test(gateway) || args.sessionId || process.env.MUSE_GATEWAY_OWNER === '1') {
      throw new MuseAdapterError('INVALID_CONFIG', 'Expected a trusted SSH destination and a fresh session.', 2);
    }
    const timeout = parseTimeoutMs(args.timeoutSec);
    const command = ['~/.local/bin/muse-gateway', '--usage', 'personal', '--timeout', String(timeout / 1000)];
    if (images.length > 0 && !resetOnly) command.push('--stdin-json');
    if (args.pipelineOutput && !resetOnly) command.push('--pipeline-output');
    if (args.json) command.push('--json');
    // The shared thread lives where Muse runs (the gateway owner), so only these switches cross SSH;
    // the owner keeps its own session file. Nothing is added when reuse is off, so an older gateway still works.
    // MUSE_EPHEMERAL_NEW_SESSION=1 (reuse off) sends neither switch, so the call gets a one-off thread;
    // a reset with no prompt still goes through, since it only forgets the stored thread.
    if (args.resetSession && (reuse || resetOnly)) command.push('--reset-session');
    else if (reuse) command.push('--reuse-session');
    if (reuse && !resetOnly && (args.sessionMaxTurns !== undefined || process.env.MUSE_SESSION_MAX_TURNS)) {
      command.push('--session-max-turns', String(maxTurns));
    }
    const sshControlArgs = (() => {
      if (process.env.MUSE_SSH_CONTROL_MASTER === '0') return ['-oControlMaster=no', '-oControlPath=none'];
      try {
        const uid = typeof process.getuid === 'function' ? process.getuid() : 'user';
        // macOS os.tmpdir() (/var/folders/.../T/) is ~49 bytes, pushing cm-%C + OpenSSH's temp suffix past macOS's 104-byte sun_path limit.
        const baseTmp = process.platform === 'darwin' ? '/tmp' : os.tmpdir();
        const sockDir = path.join(baseTmp, `mssh-${uid}`);
        const controlPath = path.join(sockDir, 'c-%C');
        if (controlPath.length + 40 + 18 > 100) return ['-oControlMaster=no', '-oControlPath=none'];
        mkdirSync(sockDir, { recursive: true, mode: 0o700 });
        const st = lstatSync(sockDir);
        if (st.isSymbolicLink() || !st.isDirectory()) return ['-oControlMaster=no', '-oControlPath=none'];
        if (typeof process.getuid === 'function' && st.uid !== process.getuid()) return ['-oControlMaster=no', '-oControlPath=none'];
        if ((st.mode & 0o077) !== 0) chmodSync(sockDir, 0o700);
        return ['-oControlMaster=auto', '-oControlPersist=600', `-oControlPath=${controlPath}`];
      } catch {
        return ['-oControlMaster=no', '-oControlPath=none'];
      }
    })();
    const response = await new Promise((resolve, reject) => {
      const child = execFile('ssh', ['-T', '-oBatchMode=yes', '-oStrictHostKeyChecking=yes',
        '-oConnectTimeout=8', '-oForwardAgent=no', '-oForwardX11=no', '-oClearAllForwardings=yes',
        '-oPermitLocalCommand=no', ...sshControlArgs,
        '-oServerAliveInterval=15', '-oServerAliveCountMax=3', '--', gateway, ...command], {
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
      const stdinPayload = images.length > 0 && !resetOnly
        ? JSON.stringify({
          prompt,
          images: images.map((img) => ({
            filename: img.filename,
            mimeType: img.mimeType,
            dataBase64: Buffer.from(img.data).toString('base64'),
          })),
        })
        : prompt;
      child.stdin.end(stdinPayload);
    });
    if (resetOnly) {
      if (args.json) {
        let item;
        try { item = JSON.parse(response); } catch {
          throw new MuseAdapterError('INCOMPLETE_RESPONSE', 'Invalid gateway response.');
        }
        if (item?.ok !== true || item?.provider !== 'muse-app' || item?.sessionReset !== true) {
          throw new MuseAdapterError('INCOMPLETE_RESPONSE', 'Invalid gateway response.');
        }
      } else if (response.trim() !== resetMessage) {
        throw new MuseAdapterError('INCOMPLETE_RESPONSE', 'Invalid gateway response.');
      }
      process.stdout.write(response);
    } else {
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
    }
  } else if (resetOnly) {
    if (!isMuseEnabled()) throw new MuseAdapterError('PROVIDER_DISABLED', 'Muse is disabled.', 78);
    await resetMuseSession({ file: resolveSessionFile() });
    if (args.json) process.stdout.write(`${JSON.stringify({ ok: true, provider: 'muse-app', sessionReset: true })}\n`);
    else process.stdout.write(`${resetMessage}\n`);
  } else {
    const res = await runMusePrompt({
      prompt,
      ...(images.length ? { images } : {}),
      timeoutSec: args.timeoutSec,
      sessionId: args.sessionId,
      taskTier: args.taskTier,
      usageScope: args.usageScope,
      sensitive: args.sensitive,
      sessionReuse: reuse ? { file: resolveSessionFile(), reset: args.resetSession, maxTurns } : null,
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
