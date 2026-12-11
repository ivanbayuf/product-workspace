/**
 * Worker policy enforcement aligned with global/ai-connect/controlled-edit/provider-policy.mjs.
 * Preserves Muse's personal-use, no-third-party-data, and non-sensitive restrictions,
 * and blocks raw secrets or sensitive files from being sent to consumer workers.
 */

const SENSITIVE_FILE_PATTERNS = [
  /(^|\/)\.env(\.|$)/i,
  /\.(pem|key|p12|pfx|p8|jks)$/i,
  /(^|\/)(id_rsa|id_ed25519|pairing\.json|identity\.json|sdk_token|auth\.json)$/i,
  /(^|\/)(\.envrc|\.npmrc|\.netrc|\.pypirc|\.git-credentials|kubeconfig|id_ecdsa|id_dsa)$/i,
  /(^|\/)(?:secrets?|credentials|service[-_]account)(?:[./]|$)/i,
];

const RAW_SECRET_PATTERNS = [
  { label: 'private_key_block', re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/ },
  { label: 'aws_access_key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: 'github_pat', re: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
  { label: 'openai_api_key', re: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
  { label: 'google_oauth_token', re: /\bya29\.[A-Za-z0-9._-]{12,}\b/ },
  { label: 'slack_token', re: /\bxox[baprs]-[A-Za-z0-9-]{12,}\b/ },
  { label: 'bearer_token', re: /\bBearer\s+[A-Za-z0-9._~+/-]{20,}=*\b/i },
  { label: 'jwt_token', re: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/ },
];

export class WorkerPolicyError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'WorkerPolicyError';
    this.code = code;
  }
}

export function isSensitiveFilePath(relPath) {
  return SENSITIVE_FILE_PATTERNS.some((re) => re.test(String(relPath ?? '')));
}

export function findRawSecret(text) {
  const s = String(text ?? '');
  for (const { label, re } of RAW_SECRET_PATTERNS) {
    if (re.test(s)) return label;
  }
  return null;
}

export function enforceWorkerPolicy({
  worker,
  taskTier = 'standard',
  sensitive = false,
  contextFiles = [],
  prompt = '',
  fileContents = {},
  env = process.env,
}) {
  const key = String(worker ?? '').trim().toLowerCase();

  // Always enforce Muse personal-use and data restrictions.
  if (key === 'muse-app') {
    if (String(env.MUSE_APP_ENABLED ?? '').trim() !== '1') {
      throw new WorkerPolicyError(
        'MUSE_DISABLED',
        'Worker "muse-app" requires MUSE_APP_ENABLED=1 on the host.',
      );
    }
    const scope = String(env.MUSE_USAGE_SCOPE ?? '').trim().toLowerCase();
    if (scope !== 'personal') {
      throw new WorkerPolicyError(
        'MUSE_POLICY_REJECTED',
        `Worker "muse-app" requires MUSE_USAGE_SCOPE=personal (got "${scope || 'unset'}").`,
      );
    }
    if (String(env.MUSE_NO_THIRD_PARTY_DATA ?? '').trim() !== '1') {
      throw new WorkerPolicyError(
        'MUSE_POLICY_REJECTED',
        'Worker "muse-app" requires MUSE_NO_THIRD_PARTY_DATA=1 attestation.',
      );
    }
    const tier = String(taskTier ?? 'standard').trim().toLowerCase();
    if (tier === 'critical' || tier === 'star' || tier.includes('★')) {
      throw new WorkerPolicyError(
        'MUSE_POLICY_REJECTED',
        'Worker "muse-app" is prohibited on critical tasks.',
      );
    }
    if (Boolean(sensitive) || String(env.MUSE_SENSITIVE_DATA ?? '').trim() === '1') {
      throw new WorkerPolicyError(
        'MUSE_POLICY_REJECTED',
        'Worker "muse-app" is prohibited on sensitive tasks.',
      );
    }
  }

  // Consumer workers (gem-app, muse-app) must never receive sensitive files or raw secrets.
  if (key === 'gem-app' || key === 'muse-app') {
    for (const relPath of contextFiles) {
      if (isSensitiveFilePath(relPath)) {
        throw new WorkerPolicyError(
          'SENSITIVE_FILE_REJECTED',
          `Consumer worker "${key}" cannot receive sensitive file "${relPath}".`,
        );
      }
    }
    const promptSecret = findRawSecret(prompt);
    if (promptSecret) {
      throw new WorkerPolicyError(
        'SECRET_CONTENT_REJECTED',
        `Blocked sending prompt to "${key}" (matched ${promptSecret}).`,
      );
    }
    for (const [relPath, text] of Object.entries(fileContents)) {
      const secret = findRawSecret(text);
      if (secret) {
        throw new WorkerPolicyError(
          'SECRET_CONTENT_REJECTED',
          `Blocked sending "${relPath}" to "${key}" (matched ${secret}).`,
        );
      }
    }
  }
}
