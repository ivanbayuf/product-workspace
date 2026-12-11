#!/usr/bin/env node
/**
 * Thin host controller CLI for gem-app orchestrator (Orca macOS + Hermes Ubuntu Linux).
 * Defaults strictly to --mode plan_only (Phase 4).
 *
 * Security:
 * - Host profile is strictly bound to runtime platform (no --host override).
 * - Delegate binary is strictly resolved from trusted host locations (no --delegate-bin CLI override).
 * - Sender identity is read strictly from ORCA_AUTHENTICATED_SENDER (macOS) or
 *   HERMES_AUTHENTICATED_SENDER (Linux); --sender CLI overrides are rejected.
 * - Approvals must be HMAC-signed (GEM_CONTROLLER_HMAC_KEY), host/workspace-bound,
 *   single-use by default, and loaded strictly from the host's private state directory (0600, symlink-free).
 * - Child processes receive only a minimal allowlisted environment.
 */

import path from 'node:path';
import { loadApprovalFile } from '../src/approval-store.mjs';
import { runOrchestrator } from '../src/controller.mjs';
import { resolveHostProfile } from '../src/host-profile.mjs';

function parseArgs(argv) {
  const opts = {
    mode: 'plan_only',
    taskId: `task_${Date.now()}`,
    sessionId: `sess_${Date.now()}`,
    workspaceRoot: process.cwd(),
    contextFiles: [],
    approvalFile: null,
    logFile: null,
    maxSteps: 3,
    maxDurationMs: 120_000,
    maxRetries: 1,
    taskTier: 'standard',
    sensitive: false,
    prompt: '',
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--sender') {
      console.error('Error: --sender CLI override is disabled. Host must supply ORCA_AUTHENTICATED_SENDER or HERMES_AUTHENTICATED_SENDER.');
      process.exit(2);
    }
    if (arg === '--host') {
      console.error('Error: --host CLI override is disabled. Execution host is strictly bound to the runtime platform.');
      process.exit(2);
    }
    if (arg === '--delegate-bin') {
      console.error('Error: --delegate-bin CLI override is disabled. Delegate binary is resolved strictly from trusted host paths.');
      process.exit(2);
    }
    if (arg === '--mode') opts.mode = argv[++i];
    else if (arg === '--task') opts.taskId = argv[++i];
    else if (arg === '--session') opts.sessionId = argv[++i];
    else if (arg === '--workspace') opts.workspaceRoot = path.resolve(argv[++i]);
    else if (arg === '--context') opts.contextFiles.push(argv[++i]);
    else if (arg === '--approval-file') opts.approvalFile = argv[++i];
    else if (arg === '--log-file') opts.logFile = argv[++i];
    else if (arg === '--max-steps') opts.maxSteps = Number(argv[++i]);
    else if (arg === '--max-duration-ms') opts.maxDurationMs = Number(argv[++i]);
    else if (arg === '--max-retries') opts.maxRetries = Number(argv[++i]);
    else if (arg === '--tier') opts.taskTier = argv[++i];
    else if (arg === '--sensitive') opts.sensitive = true;
    else if (arg === '--prompt') opts.prompt = argv[++i];
    else if (!arg.startsWith('--') && !opts.prompt) opts.prompt = arg;
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
if (!opts.prompt) {
  console.error(
    'Usage: gem-controller [--mode plan_only|read_only_pilot|guarded_write] [--context rel/file]... [--approval-file stateDir/approval.json] --prompt "<task>"',
  );
  process.exit(2);
}

const profile = resolveHostProfile({ workspaceRoot: opts.workspaceRoot });
let approval = null;
if (opts.approvalFile) {
  try {
    approval = loadApprovalFile(opts.approvalFile, { stateDir: profile.stateDir });
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }
}

const result = await runOrchestrator({
  taskId: opts.taskId,
  sessionId: opts.sessionId,
  taskPrompt: opts.prompt,
  mode: opts.mode,
  authenticatedSender: profile.authenticatedSender,
  approval,
  approvalHmacKey: process.env.GEM_CONTROLLER_HMAC_KEY || null,
  workspaceRoot: opts.workspaceRoot,
  contextFiles: opts.contextFiles,
  maxSteps: opts.maxSteps,
  maxDurationMs: opts.maxDurationMs,
  maxRetries: opts.maxRetries,
  taskTier: opts.taskTier,
  sensitive: opts.sensitive,
  delegateBin: profile.delegateBin,
  logFile: opts.logFile || profile.defaultLogFile,
});

console.log(JSON.stringify({ host: profile.host, ...result }, null, 2));
process.exit(result.status === 'completed' || result.status === 'planned' || result.status === 'needs_user_input' ? 0 : 1);
