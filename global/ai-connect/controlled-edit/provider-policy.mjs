/**
 * Provider-specific usage restrictions (PIPE-082 G2) and cross-family mapping (G6)
 * for Phase 3 controlled editing and advisory review via `delegate`.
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

export class PolicyError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'PolicyError';
    this.code = code;
  }
}

export function enforceEditProviderPolicy({
  provider = 'gem-app',
  usageScope,
  noThirdPartyData,
  taskTier = 'standard',
  sensitive = false,
  authorizedFiles = [],
  prompt = '',
  fileContents = {},
  env = process.env,
}) {
  const key = String(provider ?? 'gem-app').trim().toLowerCase();
  if (!['gem-app', 'gem-app-hydrogen', 'muse-app'].includes(key)) {
    throw new PolicyError('UNSUPPORTED_PROVIDER', `Unsupported consumer worker "${provider}".`);
  }

  if (key === 'muse-app') {
    const scope = String(usageScope ?? env.MUSE_USAGE_SCOPE ?? '').trim().toLowerCase();
    if (scope !== 'personal') {
      throw new PolicyError(
        'USAGE_POLICY_REJECTED',
        `Consumer worker "muse-app" requires explicit personal, non-commercial usage scope (got "${scope || 'unset'}").`,
      );
    }
    const attested = noThirdPartyData === true ||
      String(noThirdPartyData ?? env.MUSE_NO_THIRD_PARTY_DATA ?? '').trim() === '1';
    if (!attested) {
      throw new PolicyError(
        'USAGE_POLICY_REJECTED',
        'Consumer worker "muse-app" requires explicit caller attestation (MUSE_NO_THIRD_PARTY_DATA=1) confirming no unauthorized third-party data or proprietary material.',
      );
    }
    const tier = String(taskTier ?? 'standard').trim().toLowerCase();
    if (tier === 'critical' || tier === 'star' || tier.includes('★')) {
      throw new PolicyError('USAGE_POLICY_REJECTED', 'Consumer worker "muse-app" is prohibited for critical (★) tasks.');
    }
    const isSensitive = Boolean(sensitive) || String(env.MUSE_SENSITIVE_DATA ?? '').trim() === '1';
    if (isSensitive) {
      throw new PolicyError('USAGE_POLICY_REJECTED', 'Consumer worker "muse-app" is prohibited for sensitive tasks.');
    }
  }

  for (const relPath of authorizedFiles) {
    for (const re of SENSITIVE_FILE_PATTERNS) {
      if (re.test(relPath)) {
        throw new PolicyError(
          'SENSITIVE_FILE_REJECTED',
          `Consumer worker "${key}" cannot be authorized to access sensitive file "${relPath}".`,
        );
      }
    }
  }

  // Scan prompt + authorized file contents for raw credentials before sending
  const payloads = [{ source: 'prompt', text: String(prompt ?? '') }];
  for (const [relPath, text] of Object.entries(fileContents)) {
    payloads.push({ source: relPath, text: String(text ?? '') });
  }
  for (const { source, text } of payloads) {
    for (const { label, re } of RAW_SECRET_PATTERNS) {
      if (re.test(text)) {
        throw new PolicyError(
          'SECRET_CONTENT_REJECTED',
          `Blocked sending "${source}" to consumer worker "${key}" (matched ${label}).`,
        );
      }
    }
  }
}
