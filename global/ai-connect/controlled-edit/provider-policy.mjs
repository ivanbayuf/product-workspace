/**
 * Provider-specific usage restrictions (PIPE-082 G2) and cross-family mapping (G6)
 * for Phase 3 controlled editing via `delegate --edit`.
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
];

export class PolicyError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'PolicyError';
    this.code = code;
  }
}

export function enforceEditProviderPolicy({ authorizedFiles, prompt, fileContents }) {
  for (const relPath of authorizedFiles) {
    for (const re of SENSITIVE_FILE_PATTERNS) {
      if (re.test(relPath)) {
        throw new PolicyError(
          'SENSITIVE_FILE_REJECTED',
          `Consumer worker "gem-app" cannot be authorized to edit sensitive file "${relPath}".`,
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
          `Blocked sending "${source}" to consumer worker "gem-app" (matched ${label}).`,
        );
      }
    }
  }
}
