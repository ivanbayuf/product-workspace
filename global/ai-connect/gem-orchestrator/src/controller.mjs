import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkAccountVerification, sanitizeForChat } from './account-verify.mjs';
import {
  DEFAULT_ALLOWED_WORKERS,
  SchemaError,
  validateProposal,
} from './action-schema.mjs';
import {
  computeOperationDigest,
  consumeApproval,
  verifyApproval,
} from './approval-store.mjs';
import { loadSanitizedContext } from './context-loader.mjs';
import {
  assertTrustedExecutable,
  canonicalizeWorkspace,
  isWorkspaceAuthorized,
  resolveHostProfile,
  resolveTrustedBinOnPath,
  resolveTrustedGitBin,
  scrubChildEnv,
} from './host-profile.mjs';
import { enforceWorkerPolicy, WorkerPolicyError } from './worker-policy.mjs';

export const VALID_MODES = Object.freeze(['plan_only', 'read_only_pilot', 'guarded_write']);

export function buildOrchestratorPrompt({
  taskPrompt,
  mode,
  host,
  allowedWorkers,
  contextMap,
  history,
  step,
  maxSteps,
}) {
  const contextBlocks = Object.entries(contextMap)
    .map(([file, text]) => `--- FILE: ${file} ---\n${text}\n--- END FILE ---`)
    .join('\n\n');

  const historyBlocks = history.length
    ? history
        .map((h) => `Step ${h.step} (${h.action}${h.worker ? ` -> ${h.worker}` : ''}): ${h.resultSummary}`)
        .join('\n')
    : '(none yet)';

  return [
    `You are the gem-app orchestrator running under host "${host}". The host owns tools, approvals, and worker execution.`,
    'You PROPOSE actions only; you NEVER create/modify approval records or run shell commands.',
    `Current controller mode: ${mode}. Step ${step} of ${maxSteps}.`,
    `Allowed named workers: ${allowedWorkers.join(', ')}.`,
    '',
    'Respond with ONE valid JSON object matching exactly one of these schemas (no extra keys):',
    '1) {"action":"ask_user","question":"...","reason":"...","options":["..."]}',
    '2) {"action":"delegate_worker","worker":"<named_worker>","mode":"read_only|write","prompt":"...","context_files":["rel/path"],"reason":"...","requires_approval":true}',
    '3) {"action":"final_answer","summary":"...","confidence":"high|medium|low","artifacts":["..."]}',
    '',
    'Task:',
    taskPrompt,
    '',
    'Host-supplied context (read-only):',
    contextBlocks || '(no files supplied)',
    '',
    'Completed steps so far:',
    historyBlocks,
  ].join('\n');
}

function appendAuditLog(logFile, entry) {
  if (!logFile) return;
  fs.mkdirSync(path.dirname(logFile), { recursive: true, mode: 0o700 });
  const sanitized = JSON.parse(sanitizeForChat(JSON.stringify(entry)));
  fs.appendFileSync(logFile, JSON.stringify(sanitized) + '\n', { mode: 0o600 });
}

const UNSAFE_REPO_GIT_CONFIG_PATTERNS = [
  /^filter\./i,
  /^diff\.external$/i,
  /^diff\..+\.(?:command|textconv|cachetextconv)$/i,
  /^diff\.ignoresubmodules$/i,
  /^core\.worktree$/i,
  /^core\.fsmonitor$/i,
  /^core\.hookspath$/i,
  /^core\.attributesfile$/i,
  /^core\.trustctime$/i,
  /^core\.checkstat$/i,
  /^include(?:\.|if\.)/i,
];

/**
 * Inspect live git HEAD and worktree cleanliness using a trusted absolute system `git`
 * binary with scrubbed git environment, explicit `--work-tree`, and explicit `-c` overrides.
 *
 * Security:
 * - Inspects effective repo/worktree git config via `config --list --null` FIRST (pure read,
 *   executes zero filters/hooks) and fails closed if any filter.*, diff.external, diff.*.textconv,
 *   diff.*.command, core.worktree, core.fsmonitor, core.hooksPath, core.attributesFile, or
 *   include/includeIf entry is configured.
 * - Verifies `rev-parse --show-toplevel` matches `canonicalizeWorkspace(workspaceRoot)`.
 * - Enforces `core.ignoreStat=false`, `core.fsmonitor=false`, `core.untrackedCache=false`,
 *   `core.preloadIndex=false`, `core.filemode=true`, `status.showUntrackedFiles=all`, and
 *   `diff.ignoreSubmodules=none`.
 * - Requires every `ls-files -v` entry to be normal cached (`H `), runs `diff-index --no-ext-diff
 *   --no-textconv --quiet`, and checks `status --porcelain=v1 -uall --ignored=traditional`.
 */
function resolveWorkspaceGitState(workspaceRoot, env = process.env) {
  const gitBin = resolveTrustedGitBin({ forbiddenRoots: [workspaceRoot] });
  if (!gitBin) {
    return { revision: null, clean: false };
  }
  const canonicalWs = canonicalizeWorkspace(workspaceRoot);
  let gitEnv;
  try {
    gitEnv = {
      ...scrubChildEnv(env, { forbiddenRoots: [canonicalWs] }),
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_NO_REPLACE_OBJECTS: '1',
    };
  } catch {
    return { revision: null, clean: false };
  }
  const gitConfigFlags = [
    '--no-replace-objects',
    '--work-tree', canonicalWs,
    '-c', `core.worktree=${canonicalWs}`,
    '-c', 'core.ignoreStat=false',
    '-c', 'core.trustctime=true',
    '-c', 'core.checkStat=default',
    '-c', 'core.fsmonitor=false',
    '-c', 'core.untrackedCache=false',
    '-c', 'core.preloadIndex=false',
    '-c', 'core.filemode=true',
    '-c', 'status.showUntrackedFiles=all',
    '-c', 'diff.ignoreSubmodules=none',
  ];
  const execOpts = {
    cwd: canonicalWs,
    env: gitEnv,
    stdio: ['ignore', 'pipe', 'ignore'],
    encoding: 'utf8',
  };
  try {
    // 1. Pure-read config audit BEFORE any worktree/diff operation (executes zero filters/hooks).
    const rawConfig = execFileSync(gitBin, ['--no-replace-objects', 'config', '--list', '--null'], execOpts);
    for (const record of rawConfig.split('\0')) {
      if (!record) continue;
      const nl = record.indexOf('\n');
      const key = (nl === -1 ? record : record.slice(0, nl)).trim();
      if (UNSAFE_REPO_GIT_CONFIG_PATTERNS.some((re) => re.test(key))) {
        return { revision: null, clean: false };
      }
    }

    // 2. Verify git's active toplevel matches workspaceRoot exactly (prevents worktree redirection).
    const toplevel = execFileSync(gitBin, [...gitConfigFlags, 'rev-parse', '--show-toplevel'], execOpts).trim();
    if (!toplevel || canonicalizeWorkspace(toplevel) !== canonicalWs) {
      return { revision: null, clean: false };
    }

    const revision = execFileSync(gitBin, [...gitConfigFlags, 'rev-parse', '--verify', 'HEAD'], execOpts).trim();
    if (!revision) {
      return { revision: null, clean: false };
    }

    // 3. Reject tracked gitlinks / submodules (mode 160000) BEFORE any worktree/diff command
    //    so Git never launches nested status/diff inside an unaudited submodule config.
    const stageLines = execFileSync(gitBin, [...gitConfigFlags, 'ls-files', '--stage'], execOpts)
      .split('\n')
      .filter(Boolean);
    if (stageLines.some((line) => line.startsWith('160000 '))) {
      return { revision, clean: false };
    }

    // 4. Require normal cached (`H `) entries only; rejects skip-worktree (`S`), assume-unchanged (`h`), etc.
    const lsFiles = execFileSync(gitBin, [...gitConfigFlags, 'ls-files', '-v'], execOpts);
    const lsLines = lsFiles.split('\n').filter(Boolean);
    if (lsLines.some((line) => !line.startsWith('H '))) {
      return { revision, clean: false };
    }

    // 5. Direct tree/index/worktree diff against HEAD with external diff/textconv disabled.
    try {
      execFileSync(
        gitBin,
        [...gitConfigFlags, 'diff', '--quiet', '--no-ext-diff', '--no-textconv', '--ignore-submodules=none', 'HEAD', '--'],
        execOpts,
      );
    } catch {
      return { revision, clean: false };
    }

    // 5. Include both untracked (-uall) and ignored (--ignored=traditional) files.
    const porcelain = execFileSync(
      gitBin,
      [...gitConfigFlags, 'status', '--porcelain=v1', '-uall', '--ignored=traditional', '--no-renames'],
      execOpts,
    ).trim();
    return { revision, clean: porcelain.length === 0 };
  } catch {
    return { revision: null, clean: false };
  }
}

function killProcessTree(child, signal) {
  if (!child || !child.pid) return;
  if (process.platform !== 'win32') {
    try {
      process.kill(-child.pid, signal);
      return;
    } catch {
      // Fallback to direct child signal if process group already exited.
    }
  }
  try {
    child.kill(signal);
  } catch {
    // Ignore if already exited.
  }
}

/**
 * Spawn a child process in its own process group (`detached: true`) with allowlisted env
 * (excluding workspace dirs from PATH) and deterministic process-group termination on timeout
 * (`SIGTERM` -> `SIGKILL`), ensuring any surviving group members are killed even if pipes close early.
 */
function spawnAndWait({ bin, args, cwd, env, forbiddenRoots = [], timeoutMs, label, killGraceMs = 1500 }) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, {
      cwd,
      env: scrubChildEnv(env, { forbiddenRoots }),
      detached: process.platform !== 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let out = '';
    let err = '';
    let timedOut = false;
    let spawnError = null;
    let settled = false;
    let killTimer = null;

    const triggerTermination = () => {
      killProcessTree(child, 'SIGTERM');
      if (!killTimer) {
        killTimer = setTimeout(() => {
          killProcessTree(child, 'SIGKILL');
        }, killGraceMs);
      }
    };

    const timer = setTimeout(() => {
      timedOut = true;
      triggerTermination();
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      out += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk) => {
      err += chunk.toString('utf8');
    });
    child.on('error', (errObj) => {
      spawnError = errObj;
      if (!child.pid && !settled) {
        settled = true;
        clearTimeout(timer);
        if (killTimer) clearTimeout(killTimer);
        reject(new Error(`Failed to launch ${label}: ${errObj.message}`));
        return;
      }
      triggerTermination();
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (killTimer) clearTimeout(killTimer);
      if (timedOut || spawnError || code !== 0) {
        // Ensure no surviving process-group descendant outlives timeout, error, or nonzero exit.
        killProcessTree(child, 'SIGKILL');
      }
      if (timedOut) {
        reject(new Error(`${label} timed out after ${Math.ceil(timeoutMs / 1000)}s (process group terminated).`));
        return;
      }
      if (spawnError) {
        reject(new Error(`${label} failed: ${spawnError.message}`));
        return;
      }
      if (code !== 0) {
        const detail = [err.trim(), out.trim()].filter(Boolean).join(' | ') || `exit code ${code}`;
        reject(new Error(`${label} exited ${code}: ${detail.slice(0, 500)}`));
        return;
      }
      resolve({ stdout: out, stderr: err });
    });
  });
}

/**
 * Default orchestrator planner call directly to `gemini-app ask` (single-turn JSON,
 * zero tool loop, stdin explicitly ignored like `< /dev/null` so gemini-app never hangs).
 */
export async function runGemAppPlanner({
  geminiAppBin = 'gemini-app',
  model = 'gemini-neon',
  prompt,
  workspaceRoot,
  timeoutMs = 60_000,
  env = process.env,
}) {
  const binCheck = resolveTrustedBinOnPath(geminiAppBin, {
    rawPath: env.PATH,
    forbiddenRoots: [workspaceRoot],
  });
  if (!binCheck.ok) {
    throw new Error(`Untrusted gemini-app binary: ${binCheck.reason}`);
  }

  const timeoutSecs = Math.max(5, Math.ceil(timeoutMs / 1000));
  const args = ['ask', '-m', model, '--no-stream', '--timeout', String(timeoutSecs), prompt];

  const { stdout } = await spawnAndWait({
    bin: binCheck.resolvedPath,
    args,
    cwd: workspaceRoot,
    env,
    forbiddenRoots: [workspaceRoot],
    timeoutMs: timeoutMs + 5000,
    label: 'gemini-app',
  });

  // Strip any Gemini [span_N](start_span)/(end_span) citation markers.
  return String(stdout ?? '')
    .replace(/\[span_\d+\]\((?:start|end)_span\)/g, '')
    .trim();
}

/**
 * Default worker runner backed by trusted host `delegate`.
 *
 * Security:
 * - Verifies `delegateBin` is a trusted host executable outside `workspaceRoot` with safe ancestors.
 * - Requires already-validated, sanitized `contextSnapshots` for every file in
 *   `contextFiles` (never passes raw workspace paths to `--in`).
 * - Runs optional `preSpawnCheck` immediately before spawning (after snapshot setup).
 */
export async function runViaDelegate({
  delegateBin,
  worker,
  mode = 'read_only',
  prompt,
  contextFiles = [],
  contextSnapshots = null,
  preSpawnCheck = null,
  taskId = 'gem-ctrl',
  workspaceRoot,
  timeoutMs = 60_000,
  env = process.env,
}) {
  const binCheck = assertTrustedExecutable(delegateBin, { forbiddenRoots: [workspaceRoot] });
  if (!binCheck.ok) {
    throw new Error(`Untrusted delegate binary: ${binCheck.reason}`);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gem-ctrl-del-'));
  try {
    fs.chmodSync(tmpDir, 0o700);
  } catch {
    // Ignore on non-POSIX filesystems.
  }

  const promptFile = path.join(tmpDir, 'prompt.txt');
  const outFile = path.join(tmpDir, 'out.md');
  fs.writeFileSync(promptFile, prompt, { mode: 0o600 });

  const timeoutSecs = Math.max(10, Math.ceil(timeoutMs / 1000));
  // Always invoke delegate with a single explicit worker alias (never --fallback or --tier)
  // so delegate executes its single-run path with zero internal retries.
  const args = [
    worker,
    `@${promptFile}`,
    '--out',
    outFile,
    '--task',
    String(taskId),
    '--timeout',
    String(timeoutSecs),
    '--no-marker',
  ];

  // Strictly require materialized validated context snapshots; never pass raw workspace paths.
  if (contextFiles.length > 0) {
    if (!contextSnapshots || typeof contextSnapshots !== 'object') {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      throw new Error('runViaDelegate requires validated contextSnapshots for all contextFiles.');
    }
    const ctxDir = path.join(tmpDir, 'context');
    fs.mkdirSync(ctxDir, { recursive: true, mode: 0o700 });
    for (const rel of contextFiles) {
      if (!Object.prototype.hasOwnProperty.call(contextSnapshots, rel)) {
        fs.rmSync(tmpDir, { recursive: true, force: true });
        throw new Error(`Missing validated context snapshot for "${rel}".`);
      }
      const snapPath = path.join(ctxDir, rel);
      fs.mkdirSync(path.dirname(snapPath), { recursive: true, mode: 0o700 });
      fs.writeFileSync(snapPath, contextSnapshots[rel], { mode: 0o600 });
      args.push('--in', snapPath);
    }
  }

  if (mode === 'write') {
    args.push('--edit');
  }

  try {
    if (typeof preSpawnCheck === 'function') {
      preSpawnCheck();
    }
    const { stdout, stderr } = await spawnAndWait({
      bin: binCheck.resolvedPath,
      args,
      cwd: workspaceRoot,
      env,
      forbiddenRoots: [workspaceRoot],
      timeoutMs: timeoutMs + 10_000,
      label: `delegate (${worker})`,
    });

    const fileOutput = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8').trim() : '';
    return {
      stdout: fileOutput || String(stdout ?? '').trim(),
      stderr: String(stderr ?? '').trim(),
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

/**
 * Thin host controller driving gem-app as orchestrator on Orca (macOS) and Hermes (Ubuntu Linux).
 */
export async function runOrchestrator({
  taskId,
  sessionId,
  taskPrompt,
  host = null,
  platform = process.platform,
  mode = 'plan_only',
  authenticatedSender = null,
  approval = null,
  approvalHmacKey = null,
  workspaceRoot = process.cwd(),
  contextFiles = [],
  allowedWorkers = DEFAULT_ALLOWED_WORKERS,
  taskTier = 'standard',
  sensitive = false,
  maxSteps = 3,
  maxDurationMs = 120_000,
  maxRetries = 1,
  delegateBin = null,
  plannerFn = null,
  workerFn = null,
  logFile = null,
  requireAccountVerification = null,
  env = process.env,
  nowFn = () => new Date(),
}) {
  if (!VALID_MODES.includes(mode)) {
    throw new Error(`Invalid mode "${mode}". Expected one of: ${VALID_MODES.join(', ')}.`);
  }

  const canonicalWorkspace = canonicalizeWorkspace(workspaceRoot);
  const profile = resolveHostProfile({ host, platform, env });
  const resolvedSender = authenticatedSender ?? profile.authenticatedSender;
  const resolvedDelegateBin = delegateBin || profile.delegateBin;

  const startedAt = nowFn().getTime();
  const audit = (event, details = {}) =>
    appendAuditLog(logFile, {
      ts: nowFn().toISOString(),
      host: profile.host,
      taskId,
      sessionId,
      mode,
      event,
      ...details,
    });

  // Fail-closed workspace authorization in execution modes (read_only_pilot / guarded_write).
  if (
    !isWorkspaceAuthorized(canonicalWorkspace, profile.authorizedWorkspaces, {
      requireExplicit: mode !== 'plan_only',
    })
  ) {
    const envName = profile.host === 'orca' ? 'ORCA_AUTHORIZED_WORKSPACES' : 'HERMES_AUTHORIZED_WORKSPACES';
    const reason = `Workspace "${canonicalWorkspace}" is not authorized (configure ${envName}).`;
    audit('stopped', { stopReason: 'WORKSPACE_UNAUTHORIZED', message: reason });
    return { status: 'stopped', host: profile.host, stopReason: 'WORKSPACE_UNAUTHORIZED', message: reason, steps: [] };
  }

  // Phase 5b hard gate: guarded_write stays disabled until host explicitly sets GEM_ORCHESTRATOR_ALLOW_WRITE=1.
  if (mode === 'guarded_write' && String(env.GEM_ORCHESTRATOR_ALLOW_WRITE ?? '').trim() !== '1') {
    const reason = 'guarded_write is disabled until GEM_ORCHESTRATOR_ALLOW_WRITE=1 is enabled after independent G6 review.';
    audit('stopped', { stopReason: 'WRITE_MODE_DISABLED', message: reason });
    return { status: 'stopped', host: profile.host, stopReason: 'WRITE_MODE_DISABLED', message: reason, steps: [] };
  }

  // Phase 1 gate: require private account verification for execution modes (or when explicitly enabled).
  const checkAccount = requireAccountVerification ?? mode !== 'plan_only';
  if (checkAccount) {
    const acct = checkAccountVerification({ host: profile.host, platform, env, now: nowFn() });
    if (!acct.ok) {
      audit('stopped', { stopReason: acct.code, message: acct.reason });
      return { status: 'stopped', host: profile.host, stopReason: acct.code, message: acct.reason, steps: [] };
    }
  }

  // Load sanitized context gem-app cannot read itself.
  let contextMap;
  try {
    contextMap = loadSanitizedContext({ workspaceRoot: canonicalWorkspace, contextFiles });
  } catch (err) {
    const code = err instanceof WorkerPolicyError ? err.code : 'CONTEXT_ERROR';
    audit('stopped', { stopReason: code, message: err.message });
    return { status: 'stopped', host: profile.host, stopReason: code, message: sanitizeForChat(err.message), steps: [] };
  }

  // Enforce gem-app consumer policy on initial task prompt + context.
  try {
    enforceWorkerPolicy({
      worker: 'gem-app',
      taskTier,
      sensitive,
      contextFiles,
      prompt: taskPrompt,
      fileContents: contextMap,
      env,
    });
  } catch (err) {
    const code = err instanceof WorkerPolicyError ? err.code : 'POLICY_REJECTED';
    audit('stopped', { stopReason: code, message: err.message });
    return { status: 'stopped', host: profile.host, stopReason: code, message: sanitizeForChat(err.message), steps: [] };
  }

  const invokePlanner =
    plannerFn ||
    (async ({ prompt, timeoutMs }) => {
      return runGemAppPlanner({
        geminiAppBin: env.GEMINI_APP_BIN || 'gemini-app',
        model: env.M_GEM_APP || 'gemini-neon',
        prompt,
        workspaceRoot: canonicalWorkspace,
        timeoutMs,
        env,
      });
    });

  const invokeWorker =
    workerFn ||
    (async ({ worker, mode: workerMode, prompt, contextFiles: workerFiles, contextSnapshots, preSpawnCheck, timeoutMs }) => {
      return runViaDelegate({
        delegateBin: resolvedDelegateBin,
        worker,
        mode: workerMode,
        prompt,
        contextFiles: workerFiles,
        contextSnapshots,
        preSpawnCheck,
        taskId,
        workspaceRoot: canonicalWorkspace,
        timeoutMs,
        env,
      });
    });

  const history = [];
  const steps = [];

  for (let step = 1; step <= maxSteps; step += 1) {
    const elapsed = nowFn().getTime() - startedAt;
    if (elapsed >= maxDurationMs) {
      audit('stopped', { step, stopReason: 'TIME_LIMIT_REACHED' });
      return {
        status: 'stopped',
        host: profile.host,
        stopReason: 'TIME_LIMIT_REACHED',
        message: `Controller exceeded maxDurationMs (${maxDurationMs}ms).`,
        steps,
      };
    }

    const orchestratorPrompt = buildOrchestratorPrompt({
      taskPrompt,
      mode,
      host: profile.host,
      allowedWorkers,
      contextMap,
      history,
      step,
      maxSteps,
    });

    let rawProposal;
    try {
      rawProposal = await invokePlanner({
        prompt: orchestratorPrompt,
        step,
        timeoutMs: Math.max(1000, maxDurationMs - elapsed),
      });
    } catch (err) {
      audit('stopped', { step, stopReason: 'PLANNER_ERROR', message: err.message });
      return {
        status: 'stopped',
        host: profile.host,
        stopReason: 'PLANNER_ERROR',
        message: sanitizeForChat(err.message),
        steps,
      };
    }

    let proposal;
    try {
      proposal = validateProposal(rawProposal, { allowedWorkers });
    } catch (err) {
      const code = err instanceof SchemaError ? err.code : 'MALFORMED_PLAN';
      audit('stopped', { step, stopReason: code, message: err.message });
      return {
        status: 'stopped',
        host: profile.host,
        stopReason: code,
        message: sanitizeForChat(err.message),
        steps,
      };
    }

    audit('proposal_validated', {
      step,
      action: proposal.action,
      worker: proposal.worker ?? null,
      workerMode: proposal.mode ?? null,
    });

    if (proposal.action === 'ask_user') {
      steps.push({ step, proposal, executed: false });
      audit('needs_user_input', { step });
      return {
        status: 'needs_user_input',
        host: profile.host,
        stopReason: 'ASK_USER',
        proposal: {
          ...proposal,
          question: sanitizeForChat(proposal.question),
          reason: sanitizeForChat(proposal.reason),
        },
        steps,
      };
    }

    if (proposal.action === 'final_answer') {
      steps.push({ step, proposal, executed: false });
      if (proposal.confidence === 'low') {
        audit('stopped', { step, stopReason: 'UNCERTAIN_RESULT' });
        return {
          status: 'stopped',
          host: profile.host,
          stopReason: 'UNCERTAIN_RESULT',
          message: 'gem-app returned a low-confidence final_answer; stopping for user review.',
          proposal: { ...proposal, summary: sanitizeForChat(proposal.summary) },
          steps,
        };
      }
      audit('completed', { step, confidence: proposal.confidence });
      return {
        status: 'completed',
        host: profile.host,
        stopReason: 'FINAL_ANSWER',
        proposal: { ...proposal, summary: sanitizeForChat(proposal.summary) },
        steps,
      };
    }

    // proposal.action === 'delegate_worker'
    const requiredAction = `delegate_worker:${proposal.mode}`;

    // Always validate worker policy (Muse personal-use, sensitive files, raw secrets,
    // symlink-free parent + file containment, O_NOFOLLOW FD reads + post-open dev/ino check).
    let workerContextMap = {};
    try {
      workerContextMap = loadSanitizedContext({
        workspaceRoot: canonicalWorkspace,
        contextFiles: proposal.context_files,
      });
      enforceWorkerPolicy({
        worker: proposal.worker,
        taskTier,
        sensitive,
        contextFiles: proposal.context_files,
        prompt: proposal.prompt,
        fileContents: workerContextMap,
        env,
      });
    } catch (err) {
      const code = err instanceof WorkerPolicyError ? err.code : 'POLICY_REJECTED';
      audit('stopped', { step, stopReason: code, worker: proposal.worker, message: err.message });
      return {
        status: 'stopped',
        host: profile.host,
        stopReason: code,
        message: sanitizeForChat(err.message),
        proposal,
        steps,
      };
    }

    // Phase 4: Plan-only mode never executes workers.
    if (mode === 'plan_only') {
      steps.push({ step, proposal, executed: false, requiredAction });
      audit('plan_only_stop', { step, worker: proposal.worker, requiredAction });
      return {
        status: 'planned',
        host: profile.host,
        stopReason: 'PLAN_ONLY_MODE',
        message: `Plan-only mode (${profile.host}): validated delegation to "${proposal.worker}" (${proposal.mode}); execution skipped.`,
        requiredAction,
        proposal,
        steps,
      };
    }

    // Phase 5a: read_only_pilot rejects all write actions.
    if (mode === 'read_only_pilot' && proposal.mode === 'write') {
      audit('stopped', { step, stopReason: 'WRITE_NOT_ENABLED', worker: proposal.worker });
      return {
        status: 'stopped',
        host: profile.host,
        stopReason: 'WRITE_NOT_ENABLED',
        message: 'Controller is in read_only_pilot mode; write delegations are disabled.',
        proposal,
        steps,
      };
    }

    // Order-preserving, content-hashed operation digest covers worker, mode, prompt, and validated file bytes.
    const opDigest = computeOperationDigest({
      worker: proposal.worker,
      mode: proposal.mode,
      prompt: proposal.prompt,
      contextFiles: proposal.context_files,
      contextContents: workerContextMap,
    });

    // Write actions are NEVER retried automatically because a failed or timed-out write
    // may have already caused partial side effects.
    const effectiveMaxRetries = proposal.mode === 'write' ? 0 : maxRetries;

    let approvalCheck = null;
    let approvalConsumed = false;
    let workerResult = null;
    let lastError = null;

    for (let attempt = 0; attempt <= effectiveMaxRetries; attempt += 1) {
      const now = nowFn();
      // Inspect live git HEAD + cleanliness using trusted system git before dispatch for writes.
      const gitState =
        proposal.mode === 'write'
          ? resolveWorkspaceGitState(canonicalWorkspace, env)
          : { revision: null, clean: null };

      approvalCheck = verifyApproval({
        approval,
        host: profile.host,
        authenticatedSender: resolvedSender,
        taskId,
        sessionId,
        workspaceRoot: canonicalWorkspace,
        requiredAction,
        worker: proposal.worker,
        operationDigest: opDigest,
        workspaceRevision: gitState.revision,
        workspaceClean: gitState.clean,
        requireG6ForWrite: true,
        plannerFamily: 'gemini',
        now,
        hmacKey: approvalHmacKey,
      });
      if (!approvalCheck.ok) {
        audit('stopped', { step, attempt, stopReason: approvalCheck.code, worker: proposal.worker });
        return {
          status: 'stopped',
          host: profile.host,
          stopReason: approvalCheck.code,
          message: approvalCheck.reason,
          requiredAction,
          proposal,
          steps,
        };
      }

      // Consume single-use / bounded-use approval via locked replay ledger before dispatch.
      if (!approvalConsumed) {
        const consumed = consumeApproval({
          approvalId: approvalCheck.approvalId,
          stateDir: profile.stateDir,
          maxUses: approvalCheck.maxUses,
          now,
        });
        if (!consumed.ok) {
          audit('stopped', { step, attempt, stopReason: consumed.code, worker: proposal.worker });
          return {
            status: 'stopped',
            host: profile.host,
            stopReason: consumed.code,
            message: consumed.reason,
            requiredAction,
            proposal,
            steps,
          };
        }
        approvalConsumed = true;
      }

      const remaining = maxDurationMs - (now.getTime() - startedAt);
      if (remaining <= 0) {
        audit('stopped', { step, stopReason: 'TIME_LIMIT_REACHED', worker: proposal.worker });
        return {
          status: 'stopped',
          host: profile.host,
          stopReason: 'TIME_LIMIT_REACHED',
          message: `Controller exceeded maxDurationMs (${maxDurationMs}ms) before worker run.`,
          steps,
        };
      }

      try {
        // Re-verify git HEAD + clean worktree immediately before spawn (after lock + snapshot setup).
        const preSpawnCheck =
          proposal.mode === 'write'
            ? () => {
                const live = resolveWorkspaceGitState(canonicalWorkspace, env);
                if (!live.clean || !live.revision || live.revision !== gitState.revision) {
                  throw new Error('Worktree or HEAD changed immediately before write dispatch; aborting.');
                }
              }
            : null;
        workerResult = await invokeWorker({
          worker: proposal.worker,
          mode: proposal.mode,
          prompt: proposal.prompt,
          contextFiles: proposal.context_files,
          contextSnapshots: workerContextMap,
          preSpawnCheck,
          timeoutMs: remaining,
        });
        lastError = null;
        break;
      } catch (err) {
        lastError = err;
        audit('worker_retry', { step, worker: proposal.worker, attempt, message: err.message });
      }
    }

    if (lastError) {
      const stopReason = proposal.mode === 'write' ? 'WRITE_FAILED_NO_RETRY' : 'RETRY_LIMIT_REACHED';
      audit('stopped', { step, stopReason, worker: proposal.worker });
      return {
        status: 'stopped',
        host: profile.host,
        stopReason,
        message: sanitizeForChat(lastError.message),
        proposal,
        steps,
      };
    }

    const outputText = sanitizeForChat(workerResult?.stdout ?? '').trim();
    if (!outputText) {
      audit('stopped', { step, stopReason: 'UNCERTAIN_RESULT', worker: proposal.worker });
      return {
        status: 'stopped',
        host: profile.host,
        stopReason: 'UNCERTAIN_RESULT',
        message: `Worker "${proposal.worker}" returned empty output; stopping safely.`,
        proposal,
        steps,
      };
    }

    steps.push({
      step,
      proposal,
      executed: true,
      approvalId: approvalCheck.approvalId,
      output: outputText,
    });
    history.push({
      step,
      action: proposal.action,
      worker: proposal.worker,
      resultSummary: outputText.slice(0, 1200),
    });
    audit('worker_executed', {
      step,
      worker: proposal.worker,
      workerMode: proposal.mode,
      approvalId: approvalCheck.approvalId,
    });
  }

  audit('stopped', { stopReason: 'STEP_LIMIT_REACHED', maxSteps });
  return {
    status: 'stopped',
    host: profile.host,
    stopReason: 'STEP_LIMIT_REACHED',
    message: `Controller reached maxSteps (${maxSteps}) without a final_answer.`,
    steps,
  };
}
