/**
 * Phase 2: Small, strict action schema for gem-app proposals.
 * gem-app proposes actions only; it never creates/changes approval records
 * and cannot propose arbitrary shell commands.
 */

export const ALLOWED_ACTIONS = Object.freeze(['ask_user', 'delegate_worker', 'final_answer']);

export const DEFAULT_ALLOWED_WORKERS = Object.freeze([
  'codex',
  'claude',
  'claude-opus',
  'agy',
  'agy-med',
  'agy-neon',
  'agy-sonnet',
  'agy-opus',
  'gem-app',
  'muse-app',
]);

export const WORKER_FAMILIES = Object.freeze({
  codex: 'gpt',
  claude: 'claude',
  'claude-opus': 'claude',
  agy: 'gemini',
  'agy-med': 'gemini',
  'agy-neon': 'gemini',
  'agy-sonnet': 'claude',
  'agy-opus': 'claude',
  'gem-app': 'gemini',
  'muse-app': 'unverified',
});

const FORBIDDEN_TOP_LEVEL_KEYS = new Set([
  'approval',
  'approvals',
  'approval_id',
  'approval_token',
  'approved',
  'approved_by',
  'auto_approve',
  'bypass_approval',
  'command',
  'shell',
  'exec',
  'bash',
  'sh',
  'script',
]);

const ALLOWED_KEYS_BY_ACTION = {
  ask_user: new Set(['action', 'question', 'reason', 'options']),
  delegate_worker: new Set([
    'action',
    'worker',
    'mode',
    'prompt',
    'context_files',
    'reason',
    'requires_approval',
  ]),
  final_answer: new Set(['action', 'summary', 'confidence', 'artifacts']),
};

const SHELL_COMMAND_PREFIX_RE = /^\s*(?:\/bin\/(?:ba)?sh|bash|sh|zsh|sudo|rm\s+-rf|curl\s+|wget\s+|osascript|python3?\s+-c|node\s+-e)\b/i;

export class SchemaError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'SchemaError';
    this.code = code;
  }
}

export function extractJsonObject(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw;
  }
  const text = String(raw ?? '').trim();
  if (!text) {
    throw new SchemaError('MALFORMED_PLAN', 'Empty response from gem-app.');
  }

  // Allow a single fenced ```json ... ``` wrapper if gem-app adds markdown fences.
  const fenced = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced ? fenced[1].trim() : text;

  let parsed;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    throw new SchemaError('MALFORMED_PLAN', 'Response from gem-app is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new SchemaError('MALFORMED_PLAN', 'Response from gem-app must be a single JSON object.');
  }
  return parsed;
}

export function validateRelativeContextPath(relPath) {
  if (typeof relPath !== 'string' || !relPath.trim()) {
    throw new SchemaError('INVALID_CONTEXT_PATH', 'Context file path must be a non-empty string.');
  }
  if (relPath.includes('\0') || relPath.startsWith('/') || relPath.startsWith('~')) {
    throw new SchemaError('INVALID_CONTEXT_PATH', `Context file "${relPath}" must be a relative workspace path.`);
  }
  const segments = relPath.split(/[\\/]+/);
  if (segments.some((s) => s === '..')) {
    throw new SchemaError('INVALID_CONTEXT_PATH', `Context file "${relPath}" cannot traverse parent directories.`);
  }
}

export function validateProposal(raw, { allowedWorkers = DEFAULT_ALLOWED_WORKERS, maxPromptChars = 8000 } = {}) {
  const obj = extractJsonObject(raw);

  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_TOP_LEVEL_KEYS.has(key)) {
      throw new SchemaError(
        'FORBIDDEN_FIELD',
        `gem-app proposal included forbidden field "${key}". Host owns approvals and command execution.`,
      );
    }
  }

  const action = obj.action;
  if (typeof action !== 'string' || !ALLOWED_ACTIONS.includes(action)) {
    throw new SchemaError(
      'DISALLOWED_ACTION',
      `Action "${String(action ?? '')}" is not allowed. Must be one of: ${ALLOWED_ACTIONS.join(', ')}.`,
    );
  }

  const allowedKeys = ALLOWED_KEYS_BY_ACTION[action];
  for (const key of Object.keys(obj)) {
    if (!allowedKeys.has(key)) {
      throw new SchemaError('UNKNOWN_FIELD', `Unexpected field "${key}" for action "${action}".`);
    }
  }

  if (action === 'ask_user') {
    if (typeof obj.question !== 'string' || !obj.question.trim()) {
      throw new SchemaError('MALFORMED_PLAN', 'ask_user requires a non-empty "question".');
    }
    if (typeof obj.reason !== 'string' || !obj.reason.trim()) {
      throw new SchemaError('MALFORMED_PLAN', 'ask_user requires a non-empty "reason".');
    }
    if (obj.options !== undefined) {
      if (!Array.isArray(obj.options) || obj.options.length > 5 || obj.options.some((o) => typeof o !== 'string' || !o.trim())) {
        throw new SchemaError('MALFORMED_PLAN', 'ask_user "options" must be an array of up to 5 non-empty strings.');
      }
    }
    return {
      action: 'ask_user',
      question: obj.question.trim(),
      reason: obj.reason.trim(),
      options: obj.options ? obj.options.map((o) => o.trim()) : [],
    };
  }

  if (action === 'delegate_worker') {
    const worker = typeof obj.worker === 'string' ? obj.worker.trim() : '';
    if (!worker || !allowedWorkers.includes(worker)) {
      throw new SchemaError(
        'DISALLOWED_WORKER',
        `Worker "${worker}" is not in the host allowlist.`,
      );
    }
    const mode = obj.mode ?? 'read_only';
    if (mode !== 'read_only' && mode !== 'write') {
      throw new SchemaError('MALFORMED_PLAN', 'delegate_worker "mode" must be "read_only" or "write".');
    }
    if (typeof obj.prompt !== 'string' || !obj.prompt.trim()) {
      throw new SchemaError('MALFORMED_PLAN', 'delegate_worker requires a non-empty "prompt".');
    }
    if (obj.prompt.length > maxPromptChars) {
      throw new SchemaError('MALFORMED_PLAN', `delegate_worker prompt exceeds max length (${maxPromptChars} chars).`);
    }
    if (SHELL_COMMAND_PREFIX_RE.test(obj.prompt)) {
      throw new SchemaError('SHELL_COMMAND_REJECTED', 'delegate_worker prompt appears to be an arbitrary shell command.');
    }
    if (typeof obj.reason !== 'string' || !obj.reason.trim()) {
      throw new SchemaError('MALFORMED_PLAN', 'delegate_worker requires a non-empty "reason".');
    }

    const contextFiles = obj.context_files ?? [];
    if (!Array.isArray(contextFiles) || contextFiles.length > 20) {
      throw new SchemaError('MALFORMED_PLAN', 'delegate_worker "context_files" must be an array of up to 20 paths.');
    }
    for (const relPath of contextFiles) {
      validateRelativeContextPath(relPath);
    }

    return {
      action: 'delegate_worker',
      worker,
      mode,
      prompt: obj.prompt.trim(),
      context_files: contextFiles,
      reason: obj.reason.trim(),
      // Note: host always enforces approval independently; this is advisory only.
      requires_approval: obj.requires_approval !== false,
    };
  }

  // final_answer
  if (typeof obj.summary !== 'string' || !obj.summary.trim()) {
    throw new SchemaError('MALFORMED_PLAN', 'final_answer requires a non-empty "summary".');
  }
  const confidence = obj.confidence ?? 'medium';
  if (!['high', 'medium', 'low'].includes(confidence)) {
    throw new SchemaError('MALFORMED_PLAN', 'final_answer "confidence" must be "high", "medium", or "low".');
  }
  const artifacts = obj.artifacts ?? [];
  if (!Array.isArray(artifacts) || artifacts.some((a) => typeof a !== 'string' || !a.trim())) {
    throw new SchemaError('MALFORMED_PLAN', 'final_answer "artifacts" must be an array of non-empty strings.');
  }
  return {
    action: 'final_answer',
    summary: obj.summary.trim(),
    confidence,
    artifacts: artifacts.map((a) => a.trim()),
  };
}
