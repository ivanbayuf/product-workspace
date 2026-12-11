import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  readPrivateFileStrict,
  resolveHostProfile,
  writePrivateFileAtomic,
} from './host-profile.mjs';

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const GOOGLE_ID_RE = /\b(?:1\d{20}|ya29\.[A-Za-z0-9._-]{12,}|SIDCC=[^\s;]+|__Secure-[A-Za-z0-9_-]+=[^\s;]+)\b/g;

export function resolveStateDir({ host = null, platform = process.platform, env = process.env } = {}) {
  return resolveHostProfile({ host, platform, env }).stateDir;
}

export function resolveAccountVerificationPath({ host = null, platform = process.platform, env = process.env } = {}) {
  return path.join(resolveStateDir({ host, platform, env }), 'account-verified.json');
}

/**
 * Strip account emails, Google session cookies, and OAuth tokens before anything
 * reaches chat output or audit logs.
 */
export function sanitizeForChat(text) {
  return String(text ?? '')
    .replace(EMAIL_RE, '[redacted-account]')
    .replace(GOOGLE_ID_RE, '[redacted-token]');
}

/**
 * Compute a private salted fingerprint of the signed-in account identifier.
 * The raw identifier is never persisted or printed.
 */
export function fingerprintAccount(rawIdentifier, saltHex) {
  const normalized = String(rawIdentifier ?? '').trim().toLowerCase();
  if (!normalized) {
    throw new Error('Account identifier must be non-empty for local fingerprinting.');
  }
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const digest = crypto.createHmac('sha256', salt).update(normalized).digest('hex');
  return { salt, fingerprint: digest };
}

/**
 * Host-only: privately record that the signed-in gem-app session was verified
 * against the intended account. Stores only salted fingerprint + metadata (0600, symlink-safe).
 */
export function recordAccountVerification({
  rawIdentifier,
  ttlHours = 168,
  host = null,
  platform = process.platform,
  env = process.env,
  now = new Date(),
}) {
  const profile = resolveHostProfile({ host, platform, env });
  const { salt, fingerprint } = fingerprintAccount(rawIdentifier);
  const verifiedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + ttlHours * 3600 * 1000).toISOString();

  const record = {
    version: 1,
    host: profile.host,
    verified: true,
    fingerprint,
    salt,
    verifiedAt,
    expiresAt,
  };

  const filePath = path.join(profile.stateDir, 'account-verified.json');
  writePrivateFileAtomic(filePath, profile.stateDir, JSON.stringify(record, null, 2) + '\n');

  return {
    host: profile.host,
    verified: true,
    verifiedAt,
    expiresAt,
    filePath,
  };
}

/**
 * Host-only check used before guarded execution. Never returns raw identifiers.
 */
export function checkAccountVerification({
  host = null,
  platform = process.platform,
  env = process.env,
  now = new Date(),
} = {}) {
  const profile = resolveHostProfile({ host, platform, env });
  const filePath = path.join(profile.stateDir, 'account-verified.json');
  if (!fs.existsSync(filePath)) {
    return {
      ok: false,
      code: 'ACCOUNT_NOT_VERIFIED',
      reason: 'Private gem-app account verification has not been completed.',
    };
  }

  let raw;
  try {
    raw = readPrivateFileStrict(filePath, profile.stateDir);
  } catch (err) {
    return { ok: false, code: 'ACCOUNT_NOT_VERIFIED', reason: err.message };
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      code: 'ACCOUNT_NOT_VERIFIED',
      reason: 'Account verification file is unreadable or malformed.',
    };
  }

  if (parsed?.verified !== true || typeof parsed?.fingerprint !== 'string' || !parsed?.expiresAt) {
    return {
      ok: false,
      code: 'ACCOUNT_NOT_VERIFIED',
      reason: 'Account verification record is incomplete.',
    };
  }

  const exp = Date.parse(parsed.expiresAt);
  if (!Number.isFinite(exp) || exp <= now.getTime()) {
    return {
      ok: false,
      code: 'ACCOUNT_VERIFICATION_EXPIRED',
      reason: 'Private gem-app account verification has expired.',
    };
  }

  return {
    ok: true,
    host: parsed.host ?? profile.host,
    verifiedAt: parsed.verifiedAt,
    expiresAt: parsed.expiresAt,
  };
}
