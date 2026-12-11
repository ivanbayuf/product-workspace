#!/usr/bin/env node
/**
 * Host-only CLI to mint a bound, HMAC-signed, single-use approval record (Phase 5)
 * for Orca or Hermes.
 * - Execution host is strictly bound to runtime platform (no --host override).
 * - Sender identity is read strictly from ORCA_AUTHENTICATED_SENDER / HERMES_AUTHENTICATED_SENDER.
 * - Binds host, canonical workspaceRoot, optional operationDigest, and maxUses (default 1; strictly 1 for writes).
 * - Requires GEM_CONTROLLER_HMAC_KEY (>=16 chars) and writes atomically (0600, symlink-safe)
 *   strictly inside host stateDir.
 * - Self-attested G6 CLI flags are rejected; --g6-review-file must reside inside stateDir (0600).
 */

import path from 'node:path';
import { createHostApproval } from '../src/approval-store.mjs';
import {
  readPrivateFileStrict,
  resolveHostProfile,
  writePrivateFileAtomic,
} from '../src/host-profile.mjs';

const args = process.argv.slice(2);
const opts = {
  taskId: '',
  sessionId: '',
  workspaceRoot: process.cwd(),
  actions: [],
  workers: [],
  operationDigest: null,
  maxUses: 1,
  ttlSeconds: 900,
  g6ReviewFile: null,
  outFile: '',
};

for (let i = 0; i < args.length; i += 1) {
  const a = args[i];
  if (a === '--sender') {
    console.error('Error: --sender CLI override is disabled. Set ORCA_AUTHENTICATED_SENDER or HERMES_AUTHENTICATED_SENDER.');
    process.exit(2);
  }
  if (a === '--host') {
    console.error('Error: --host CLI override is disabled. Execution host is strictly bound to the runtime platform.');
    process.exit(2);
  }
  if (a === '--g6-family' || a === '--g6-verdict') {
    console.error('Error: self-attested G6 CLI flags are disabled. Supply a host-signed --g6-review-file (0600, inside stateDir) instead.');
    process.exit(2);
  }
  if (a === '--task') opts.taskId = args[++i];
  else if (a === '--session') opts.sessionId = args[++i];
  else if (a === '--workspace') opts.workspaceRoot = path.resolve(args[++i]);
  else if (a === '--allow-action') opts.actions.push(args[++i]);
  else if (a === '--allow-worker') opts.workers.push(args[++i]);
  else if (a === '--operation-digest') opts.operationDigest = args[++i];
  else if (a === '--max-uses') opts.maxUses = Number(args[++i]);
  else if (a === '--ttl-seconds') opts.ttlSeconds = Number(args[++i]);
  else if (a === '--g6-review-file') opts.g6ReviewFile = args[++i];
  else if (a === '--out') opts.outFile = args[++i];
}

const profile = resolveHostProfile();
const sender = profile.authenticatedSender;

if (!sender) {
  console.error(
    `Error: authenticated sender env is unset for host "${profile.host}". Set ${profile.host === 'orca' ? 'ORCA_AUTHENTICATED_SENDER' : 'HERMES_AUTHENTICATED_SENDER'}.`,
  );
  process.exit(2);
}
if (!opts.taskId || !opts.sessionId || opts.actions.length === 0) {
  console.error(
    'Usage: approve-action.mjs --task <id> --session <id> --workspace <path> --allow-action delegate_worker:read_only [--allow-worker codex] [--operation-digest <sha256>] [--max-uses 1]',
  );
  process.exit(2);
}

const hmacKey = process.env.GEM_CONTROLLER_HMAC_KEY || '';
if (hmacKey.trim().length < 16) {
  console.error('Error: GEM_CONTROLLER_HMAC_KEY (at least 16 chars) is required to mint authenticated approvals.');
  process.exit(2);
}

let g6Review = null;
if (opts.actions.includes('delegate_worker:write')) {
  if (String(process.env.GEM_ORCHESTRATOR_ALLOW_WRITE ?? '').trim() !== '1') {
    console.error('Error: write approvals are disabled until GEM_ORCHESTRATOR_ALLOW_WRITE=1 is enabled after independent G6 review.');
    process.exit(2);
  }
  if (!opts.g6ReviewFile) {
    console.error('Error: delegate_worker:write requires a host-signed --g6-review-file inside stateDir (0600).');
    process.exit(2);
  }
  try {
    g6Review = JSON.parse(readPrivateFileStrict(opts.g6ReviewFile, profile.stateDir));
  } catch (err) {
    console.error(`Error: invalid G6 review file: ${err.message}`);
    process.exit(2);
  }
}

const approval = createHostApproval({
  host: profile.host,
  authenticatedSender: sender,
  taskId: opts.taskId,
  sessionId: opts.sessionId,
  workspaceRoot: opts.workspaceRoot,
  allowedActions: opts.actions,
  allowedWorkers: opts.workers.length ? opts.workers : null,
  operationDigest: opts.operationDigest,
  maxUses: opts.maxUses,
  ttlSeconds: opts.ttlSeconds,
  g6Review,
  hmacKey,
});

const resolvedState = path.resolve(profile.stateDir);
const outPath = opts.outFile ? path.resolve(opts.outFile) : path.join(resolvedState, `approval-${opts.taskId}.json`);
let writtenPath;
try {
  writtenPath = writePrivateFileAtomic(outPath, resolvedState, JSON.stringify(approval, null, 2) + '\n');
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(2);
}

console.log(
  JSON.stringify(
    {
      host: profile.host,
      approvalId: approval.id,
      workspaceRoot: approval.workspaceRoot,
      maxUses: approval.maxUses,
      outPath: writtenPath,
      expiresAt: approval.expiresAt,
      allowedActions: approval.allowedActions,
    },
    null,
    2,
  ),
);
