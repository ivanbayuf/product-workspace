/**
 * Phase 5: Host-owned, HMAC-authenticated approval records bound to host,
 * authenticated sender, task, session, canonical workspaceRoot, allowed actions,
 * content-hashed operation digest, locked single-use replay ledger, expiry, and
 * (for write actions) signed cross-family G6 review bound to task + exact clean revision.
 *
 * gem-app never creates, modifies, or signs approval or G6 review records.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertContainedPrivatePath,
  assertSafeAncestors,
  canonicalizeWorkspace,
  readPrivateFileStrict,
  SUPPORTED_HOSTS,
  writePrivateFileAtomic,
} from './host-profile.mjs';

const UNVERIFIED_SENDERS = new Set(['', 'unknown', 'anonymous', 'unverified', 'guest']);
const VALID_G6_FAMILIES = new Set(['claude', 'gpt']);
const GIT_SHA_RE = /^[0-9a-f]{7,40}$/i;
const REVIEWER_ID_RE = /^[a-z0-9][a-z0-9._:-]{2,63}$/i;

export function isAuthenticatedSender(sender) {
  if (typeof sender !== 'string') return false;
  const normalized = sender.trim().toLowerCase();
  return normalized.length >= 3 && !UNVERIFIED_SENDERS.has(normalized);
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  if (!/^[0-9a-f]+$/i.test(a) || !/^[0-9a-f]+$/i.test(b)) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

/**
 * Deterministic SHA-256 digest of a specific delegated operation, preserving exact
 * `contextFiles` order and covering the SHA-256 content hash of every validated file.
 */
export function computeOperationDigest({ worker, mode, prompt, contextFiles = [], contextContents = {} }) {
  const orderedFiles = Array.isArray(contextFiles) ? [...contextFiles] : [];
  const orderedFileHashes = orderedFiles.map((rel) => {
    const body = Object.prototype.hasOwnProperty.call(contextContents, rel)
      ? String(contextContents[rel])
      : '';
    return [rel, crypto.createHash('sha256').update(body, 'utf8').digest('hex')];
  });
  const normalized = {
    worker: String(worker ?? '').trim(),
    mode: String(mode ?? '').trim(),
    prompt: String(prompt ?? '').trim(),
    contextFiles: orderedFiles,
    orderedFileHashes,
  };
  return crypto.createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

export function signG6Review(record, hmacKey) {
  const { signature: _ignored, ...unsigned } = record;
  return crypto
    .createHmac('sha256', String(hmacKey))
    .update('g6:' + JSON.stringify(unsigned))
    .digest('hex');
}

/**
 * Host-side helper to mint a signed cross-family G6 review record bound to taskId + exact git revision.
 */
export function createHostG6Review({
  reviewerFamily,
  reviewerId,
  verdict = 'APPROVE',
  taskId,
  revision,
  reviewedAt = new Date().toISOString(),
  hmacKey,
}) {
  if (!VALID_G6_FAMILIES.has(reviewerFamily)) {
    throw new Error('G6 review requires reviewerFamily "claude" or "gpt".');
  }
  if (!reviewerId || !REVIEWER_ID_RE.test(String(reviewerId).trim())) {
    throw new Error('G6 review requires a valid reviewerId (3-64 alphanumeric/._:- chars).');
  }
  if (verdict !== 'APPROVE' && verdict !== 'REJECT') {
    throw new Error('G6 review verdict must be "APPROVE" or "REJECT".');
  }
  if (!taskId || !String(taskId).trim()) {
    throw new Error('G6 review requires taskId.');
  }
  if (!revision || !GIT_SHA_RE.test(String(revision).trim())) {
    throw new Error('G6 review requires an exact git commit SHA (7-40 hex chars) as revision.');
  }
  if (!Number.isFinite(Date.parse(String(reviewedAt)))) {
    throw new Error('G6 review requires a valid ISO reviewedAt timestamp.');
  }
  if (!hmacKey || String(hmacKey).trim().length < 16) {
    throw new Error('G6 review requires a host GEM_CONTROLLER_HMAC_KEY (at least 16 characters).');
  }

  const record = {
    version: 1,
    reviewerFamily,
    reviewerId: String(reviewerId).trim(),
    verdict,
    taskId: String(taskId).trim(),
    revision: String(revision).trim().toLowerCase(),
    reviewedAt: String(reviewedAt),
  };
  record.signature = signG6Review(record, hmacKey);
  return record;
}

/**
 * Host-side helper to mint a bound, HMAC-signed, single-use (by default) approval record.
 * Write approvals are strictly single-use (`maxUses === 1`).
 */
export function createHostApproval({
  host,
  authenticatedSender,
  taskId,
  sessionId,
  workspaceRoot,
  allowedActions,
  allowedWorkers = null,
  operationDigest = null,
  maxUses = 1,
  ttlSeconds = 900,
  g6Review = null,
  now = new Date(),
  hmacKey,
}) {
  if (!SUPPORTED_HOSTS.includes(host)) {
    throw new Error(`Approval requires a valid host (${SUPPORTED_HOSTS.join(' or ')}).`);
  }
  if (!isAuthenticatedSender(authenticatedSender)) {
    throw new Error('Cannot create approval without a verified authenticatedSender.');
  }
  if (!taskId || !sessionId) {
    throw new Error('Approval requires both taskId and sessionId.');
  }
  if (!workspaceRoot || !String(workspaceRoot).trim()) {
    throw new Error('Approval requires workspaceRoot.');
  }
  if (!Array.isArray(allowedActions) || allowedActions.length === 0) {
    throw new Error('Approval requires a non-empty allowedActions list.');
  }
  if (!Number.isInteger(maxUses) || maxUses < 1) {
    throw new Error('Approval maxUses must be a positive integer.');
  }
  if (allowedActions.includes('delegate_worker:write') && maxUses !== 1) {
    throw new Error('Write approvals must be strictly single-use (maxUses=1).');
  }
  if (!hmacKey || String(hmacKey).trim().length < 16) {
    throw new Error('Approval requires a host GEM_CONTROLLER_HMAC_KEY (at least 16 characters).');
  }

  const record = {
    version: 2,
    id: `apr_${crypto.randomBytes(8).toString('hex')}`,
    host,
    authenticatedSender: authenticatedSender.trim(),
    taskId: String(taskId),
    sessionId: String(sessionId),
    workspaceRoot: canonicalizeWorkspace(workspaceRoot),
    allowedActions: [...allowedActions],
    allowedWorkers: Array.isArray(allowedWorkers) ? [...allowedWorkers] : null,
    operationDigest: operationDigest ? String(operationDigest).toLowerCase() : null,
    maxUses,
    issuedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + ttlSeconds * 1000).toISOString(),
    g6Review,
  };

  record.signature = signApproval(record, hmacKey);
  return record;
}

export function signApproval(record, hmacKey) {
  const { signature: _ignored, ...unsigned } = record;
  return crypto
    .createHmac('sha256', String(hmacKey))
    .update(JSON.stringify(unsigned))
    .digest('hex');
}

/**
 * Load a host-owned approval file strictly from the host's private state directory
 * using symlink-free containment + O_NOFOLLOW FD-based reading.
 */
export function loadApprovalFile(filePath, { stateDir }) {
  if (!filePath) return null;
  if (!stateDir) {
    throw new Error('stateDir is required to validate approval file provenance.');
  }
  const raw = readPrivateFileStrict(filePath, stateDir);
  return JSON.parse(raw);
}

function acquireLedgerLock(lockPath, stateDir, timeoutMs = 2000) {
  const resolvedBase = path.resolve(stateDir);
  const preCheck = assertSafeAncestors(path.dirname(resolvedBase));
  if (!preCheck.ok) {
    throw new Error(`Approval lock path rejected: ${preCheck.reason}`);
  }
  if (!fs.existsSync(resolvedBase)) {
    fs.mkdirSync(resolvedBase, { recursive: true, mode: 0o700 });
    try {
      fs.chmodSync(resolvedBase, 0o700);
    } catch {
      // Ignore on non-POSIX filesystems.
    }
  }
  const check = assertContainedPrivatePath(lockPath, resolvedBase, { mustExist: false });
  if (!check.ok) {
    throw new Error(`Approval lock path rejected: ${check.reason}`);
  }

  const flags =
    fs.constants.O_CREAT |
    fs.constants.O_EXCL |
    fs.constants.O_WRONLY |
    (fs.constants.O_NOFOLLOW || 0);
  const deadline = Date.now() + timeoutMs;

  while (true) {
    try {
      const fd = fs.openSync(check.resolvedPath, flags, 0o600);
      try {
        fs.writeFileSync(fd, `${process.pid}\n`, 'utf8');
      } finally {
        fs.closeSync(fd);
      }
      return check.resolvedPath;
    } catch (err) {
      if (!err || err.code !== 'EEXIST') throw err;
      if (Date.now() >= deadline) {
        throw new Error('Timed out waiting for approval usage ledger lock.');
      }
      // Brief synchronous pause (~10ms) before retrying lock acquisition.
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
    }
  }
}

/**
 * Locked replay-protection ledger stored in `stateDir/used-approvals.json` (0600, symlink-safe).
 * Uses an exclusive O_CREAT|O_EXCL|O_NOFOLLOW lockfile so concurrent invocations cannot
 * double-consume the same approval.
 */
export function consumeApproval({ approvalId, stateDir, maxUses = 1, now = new Date() }) {
  if (!approvalId || !stateDir) {
    return { ok: false, code: 'APPROVAL_REPLAY_ERROR', reason: 'approvalId and stateDir are required.' };
  }
  const resolvedState = path.resolve(stateDir);
  const ledgerPath = path.join(resolvedState, 'used-approvals.json');
  const lockPath = path.join(resolvedState, 'used-approvals.lock');

  let acquiredLock = null;
  try {
    acquiredLock = acquireLedgerLock(lockPath, resolvedState);
    let ledger = {};

    if (fs.existsSync(ledgerPath)) {
      let raw;
      try {
        raw = readPrivateFileStrict(ledgerPath, resolvedState);
      } catch (err) {
        return {
          ok: false,
          code: 'APPROVAL_REPLAY_ERROR',
          reason: `Approval usage ledger failed security check: ${err.message}`,
        };
      }
      try {
        ledger = JSON.parse(raw) || {};
      } catch {
        return {
          ok: false,
          code: 'APPROVAL_REPLAY_ERROR',
          reason: 'Approval usage ledger is corrupted; failing closed.',
        };
      }
    }

    const prevCount = Number(ledger[approvalId]?.uses ?? 0);
    if (prevCount >= maxUses) {
      return {
        ok: false,
        code: 'APPROVAL_ALREADY_USED',
        reason: `Host approval "${approvalId}" has already been consumed (${prevCount}/${maxUses} uses).`,
      };
    }

    ledger[approvalId] = {
      uses: prevCount + 1,
      lastUsedAt: now.toISOString(),
    };

    writePrivateFileAtomic(ledgerPath, resolvedState, JSON.stringify(ledger, null, 2) + '\n');
    return { ok: true, uses: prevCount + 1 };
  } catch (err) {
    return {
      ok: false,
      code: 'APPROVAL_REPLAY_ERROR',
      reason: `Failed to record approval consumption: ${err.message}`,
    };
  } finally {
    if (acquiredLock) {
      try {
        fs.unlinkSync(acquiredLock);
      } catch {
        // Ignore cleanup errors.
      }
    }
  }
}

/**
 * Validate a host-owned, HMAC-signed approval record against the current execution context.
 * Fails closed on missing key, invalid signature, host/workspace/operation mismatch, expiry,
 * or unverified/unbound G6 review (including dirty worktree) for write actions.
 */
export function verifyApproval({
  approval,
  host,
  authenticatedSender,
  taskId,
  sessionId,
  workspaceRoot,
  requiredAction, // e.g. "delegate_worker:read_only" or "delegate_worker:write"
  worker,
  operationDigest = null,
  workspaceRevision = null,
  workspaceClean = null,
  requireG6ForWrite = true,
  plannerFamily = 'gemini',
  now = new Date(),
  hmacKey = null,
}) {
  if (!isAuthenticatedSender(authenticatedSender)) {
    return {
      ok: false,
      code: 'HOST_IDENTITY_UNVERIFIED',
      reason: 'Guarded execution is blocked until authenticated sender identity is resolved.',
    };
  }

  if (!hmacKey || String(hmacKey).trim().length < 16) {
    return {
      ok: false,
      code: 'APPROVAL_KEY_MISSING',
      reason: 'Host approval verification requires GEM_CONTROLLER_HMAC_KEY (at least 16 chars).',
    };
  }

  if (!approval || typeof approval !== 'object') {
    return {
      ok: false,
      code: 'MISSING_APPROVAL',
      reason: `No host approval record supplied for ${requiredAction}.`,
    };
  }

  const expected = signApproval(approval, hmacKey);
  if (!approval.signature || !timingSafeHexEqual(approval.signature, expected)) {
    return {
      ok: false,
      code: 'APPROVAL_SIGNATURE_INVALID',
      reason: 'Host approval HMAC signature verification failed.',
    };
  }

  if (!SUPPORTED_HOSTS.includes(host) || approval.host !== host) {
    return {
      ok: false,
      code: 'APPROVAL_HOST_MISMATCH',
      reason: `Approval host "${approval.host ?? 'missing'}" does not match runtime host "${host}".`,
    };
  }

  if (approval.authenticatedSender !== authenticatedSender.trim()) {
    return {
      ok: false,
      code: 'APPROVAL_MISMATCH',
      reason: 'Approval sender does not match the authenticated sender.',
    };
  }
  if (String(approval.taskId) !== String(taskId)) {
    return {
      ok: false,
      code: 'APPROVAL_MISMATCH',
      reason: 'Approval taskId does not match the current task.',
    };
  }
  if (String(approval.sessionId) !== String(sessionId)) {
    return {
      ok: false,
      code: 'APPROVAL_MISMATCH',
      reason: 'Approval sessionId does not match the current session.',
    };
  }

  const canonicalWs = workspaceRoot ? canonicalizeWorkspace(workspaceRoot) : '';
  if (!canonicalWs || !approval.workspaceRoot || approval.workspaceRoot !== canonicalWs) {
    return {
      ok: false,
      code: 'APPROVAL_WORKSPACE_MISMATCH',
      reason: 'Approval workspaceRoot does not match the current canonical workspace/worktree.',
    };
  }

  const exp = Date.parse(approval.expiresAt);
  if (!Number.isFinite(exp) || exp <= now.getTime()) {
    return {
      ok: false,
      code: 'APPROVAL_EXPIRED',
      reason: 'Host approval record has expired.',
    };
  }

  if (!Array.isArray(approval.allowedActions) || !approval.allowedActions.includes(requiredAction)) {
    return {
      ok: false,
      code: 'APPROVAL_ACTION_DENIED',
      reason: `Host approval does not authorize "${requiredAction}".`,
    };
  }

  if (Array.isArray(approval.allowedWorkers) && worker && !approval.allowedWorkers.includes(worker)) {
    return {
      ok: false,
      code: 'APPROVAL_WORKER_DENIED',
      reason: `Host approval does not authorize worker "${worker}".`,
    };
  }

  if (requiredAction === 'delegate_worker:write' && Number(approval.maxUses ?? 1) !== 1) {
    return {
      ok: false,
      code: 'APPROVAL_MISMATCH',
      reason: 'Write approvals must be strictly single-use (maxUses=1).',
    };
  }

  if (approval.operationDigest) {
    if (!operationDigest || !timingSafeHexEqual(approval.operationDigest, operationDigest)) {
      return {
        ok: false,
        code: 'APPROVAL_OPERATION_MISMATCH',
        reason: 'Proposed worker operation (including context file contents) does not match signed operationDigest.',
      };
    }
  } else if (requiredAction === 'delegate_worker:write') {
    return {
      ok: false,
      code: 'APPROVAL_OPERATION_MISMATCH',
      reason: 'Write approvals must bind an exact content-hashed operationDigest.',
    };
  }

  if (requiredAction === 'delegate_worker:write' && requireG6ForWrite) {
    const g6 = approval.g6Review;
    const reviewedMs = Date.parse(String(g6?.reviewedAt ?? ''));
    if (
      !g6 ||
      typeof g6 !== 'object' ||
      g6.verdict !== 'APPROVE' ||
      !g6.reviewerFamily ||
      g6.reviewerFamily === plannerFamily ||
      !VALID_G6_FAMILIES.has(g6.reviewerFamily) ||
      !g6.reviewerId ||
      !REVIEWER_ID_RE.test(String(g6.reviewerId)) ||
      String(g6.taskId) !== String(taskId) ||
      !g6.revision ||
      !GIT_SHA_RE.test(String(g6.revision)) ||
      !Number.isFinite(reviewedMs) ||
      reviewedMs > now.getTime() + 60_000
    ) {
      return {
        ok: false,
        code: 'G6_REVIEW_REQUIRED',
        reason: 'Write actions require a signed cross-family G6 APPROVE review bound to reviewerId, taskId, and exact revision.',
      };
    }

    const expectedG6Sig = signG6Review(g6, hmacKey);
    if (!g6.signature || !timingSafeHexEqual(g6.signature, expectedG6Sig)) {
      return {
        ok: false,
        code: 'G6_REVIEW_SIGNATURE_INVALID',
        reason: 'G6 review HMAC provenance signature verification failed.',
      };
    }

    if (workspaceClean !== true) {
      return {
        ok: false,
        code: 'WORKTREE_DIRTY_FOR_WRITE',
        reason: 'Guarded write requires a clean git worktree at dispatch time so G6 review covers the exact tree.',
      };
    }

    const expectedRev = String(workspaceRevision ?? '').trim().toLowerCase();
    if (!expectedRev || !GIT_SHA_RE.test(expectedRev) || String(g6.revision).toLowerCase() !== expectedRev) {
      return {
        ok: false,
        code: 'G6_REVISION_MISMATCH',
        reason: `G6 review revision "${g6.revision}" does not match current workspace HEAD "${expectedRev || 'unknown'}".`,
      };
    }
  }

  return { ok: true, approvalId: approval.id, maxUses: Number(approval.maxUses ?? 1) };
}
