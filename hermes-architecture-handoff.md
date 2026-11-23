# Hermes Multi-Agent Product Development Workspace
## Technical Architecture Specification

**Status:** User-approved architecture and workflow handoff; implementation choices remain open  
**Prepared:** 23 November 2026
**Amended:** 23 November 2026 — Human-in-the-Loop Multi-Contributor workflow (§12) and implementation status with verified Figma capabilities (§13); where these conflict with earlier text, §12.7 governs. All previously approved decisions remain in force.  
**Scope:** Operating model, Git workspace and governance, synchronization, documentation publication, and portfolio delivery. This document specifies the agreed decisions and boundaries for Hermes planning. It is a planning handoff, not authorization to modify systems. Do not change Git, VPS, Hermes, Notion, credentials, backups, or public portfolio systems based solely on this document. Present a concrete implementation plan and remaining decisions for the user to approve first.

## Read this first: handoff and authorization boundary

Use this document to understand the target operating model and prepare an implementation plan. The user's request to create this handoff does not authorize implementation. Before making system changes, provide a reviewable plan identifying files/services to change, backup and rollback steps, verification, resource impact, and approvals needed. Respect existing staged approvals; this document does not grant permission for pending actions such as the gateway restart or other explicitly deferred work.

## 1. Purpose and design principles

This specification describes a shared, Git-centered workspace where the user can develop products through Hermes-managed specialist workers while Muse and Claude Code can contribute independently at any point. Hermes coordinates work; it does not own final decisions. The same project record should preserve requirements, research, design decisions, implementation history, evidence, and material needed for a portfolio case study.

The architecture follows these principles:

- Git is the canonical, reviewable source for project documentation, decisions, and change history.
- Workers own execution and quality for their assigned work. MiMo (Hermes orchestrator) owns coordination. The user owns approvals and strategic decisions.
- Work may be proposed and committed automatically on working branches. Approval gates control acceptance, integration, and publication.
- Internal Notion publication and public portfolio deployment are separate pipelines with separate approval gates.
- No agent may fabricate outcomes, metrics, or evidence, discard another contributor's work, or silently overwrite approved content.

## 2. System context and responsibilities

| Participant/system | Responsibility | Authority boundary |
|---|---|---|
| User | Sets goals and constraints; reviews deliverables; approves stages, execution, merges, Notion publication, and public releases | Exclusive final approval authority |
| MiMo / Hermes orchestrator | Assigns work, provides context, tracks state, coordinates specialists, checks stated completion criteria, routes revision requests, summarizes evidence and recommendations | Cannot approve deliverables or stages, authorize progression, or publish on the user's behalf |
| Product worker | Business discovery, opportunity assessment, strategy, scope, metrics, PRD | Owns product artifacts; escalates changes to business direction/scope |
| UX worker | Research, user problems, journeys, information architecture, flows, usability validation | Owns UX artifacts; escalates changes to approved product direction |
| UI worker | Visual direction, design system, code-first screens, motion, content, accessibility requirements, interaction review | Owns UI quality and feedback; Figma is documentation/reference, not the implementation source |
| Developer worker | Technical discovery and architecture, environment, implementation, integration, testing, deployment and maintenance | Owns technical quality and implementation; escalates product/design decisions |
| Muse | Independent contributor able to enter at any workflow stage | Uses `muse/*`; submits work for review; no direct merge into `main` or `hermes/work` |
| Claude Code | Independent implementation/documentation contributor and user's primary environment for final polish | Uses `claude/*` by default; may make direct changes to `main` only when the user explicitly authorizes that change |
| Git provider/repository | Canonical documents, branch history, reviewable diffs, webhook source | Provider and repository choice remain open |
| VPS/Hermes runtime | Runs Hermes workers and receives synchronization notifications | Must not expose privileged credentials to worker processes unnecessarily |
| Notion | Published internal knowledge base and readable project pages | Receives finalized, approved content; not a branch/merge workspace |
| Figma | Shared design-system workspace (§12.2B): design-system documentation, selected main-screen references, user-directed design collaboration | Not a source of truth for implemented screens; AI contributions limited to design-system artifacts (tokens, variables, components, component properties, styles, documentation) and require user approval (§12.2B, §12.6) |
| Portfolio website | Public case studies hosted on the user's domain/VPS | Separate from Notion; deployment only after explicit user approval |

There is no permanent QA role. Quality checks are performed by the producing role; independent QA can be requested for a particular risk or release. Testing remains part of Developer work.

Section 12 formalizes the two independent contribution paths (Git and Figma), interruption controls, and the resume/synchronization workflow. Section 13 records the verified implementation status and integration capabilities.

## 3. Organization and workflows

### 3.1 Specialist sequence and handoffs

The default development path is Product → UX → UI → Developer → release/post-launch learning. Independent contributors may enter at any point, but must make their change traceable to the affected project and decisions.

| Role | Agreed workflow | Typical handoff |
|---|---|---|
| Product | Business discovery; opportunity assessment; product strategy; scope and constraints; PRD | Business brief, opportunity assessment, strategy, scope, PRD |
| UX | Discover; define; ideate and validate; information architecture; user flows; usability testing; post-launch opportunities | Research findings, problem definition, validated solution, IA, flows, usability report |
| UI | Visual direction; design system; screen design; motion and animation; content and microcopy; accessibility; design QA | Design system and tokens, selected visual references, implementation-ready UI requirements, interaction/accessibility findings |
| Developer | Technical discovery; technical planning and architecture; environment and setup; development and integration; testing/debugging; deployment and maintenance | Technical plan, integrated working product, verification evidence, release and operational documentation |

Role-specific details are intentionally summarized here; the implementation should encode stage deliverables and completion criteria in versioned workflow standards/templates. The conversation established the role ownership and stage sequences, not a complete machine-readable workflow schema.

### 3.4 Locked worker pipelines and model collaboration

The following is the current agreed operating model, superseding older observed runs where they conflict. There are four specialist workers: Product, UX, UI, and Developer. MiMo is orchestration-only. Claude Code and Muse are independent contributors, not additional permanent roles. Gemini and Antigravity are optional in every role; if unavailable, Codex covers the relevant review.

#### Product

1. **DeepSeek** frames the problem, users, assumptions, and research questions.
2. **Gemini** critiques the framing for alternative perspectives and overlooked users. If unavailable, Codex covers this review.
3. **Antigravity** critiques feasibility and implementation constraints. If unavailable, Codex covers this review.
4. **Codex** critiques evidence gaps, scope clarity, and requirements structure.
5. **Claude Pro / Opus 5.5** analyzes the opportunity and strategic trade-offs using the framing and critique findings.
6. **Codex**, as Product worker, produces the business brief, opportunity assessment, strategy, scope, and PRD, resolving the critiques.
7. **Claude Pro / Opus 5.5** reviews unresolved high-impact decisions; Codex applies agreed revisions.
8. **User approval** is required for product direction, scope, and PRD before UX proceeds.

Critique is sequential, never simultaneous.

#### UX

1. **Codex**, as UX worker, frames the research task: decision to inform, source data, research questions, and evidence needs.
2. **Claude Pro / Opus 5.5** analyzes research and drafts findings, personas, and journeys, citing evidence and uncertainty.
3. **Gemini** critiques alternative interpretations, overlooked users, contradictions, and unsupported conclusions. If unavailable, Codex covers the review.
4. **Antigravity** critiques accessibility, edge cases, and implementation constraints. If unavailable, Codex covers the review.
5. **Codex** critiques evidence traceability, reasoning, missing data, and whether the problem framing follows from findings.
6. **Codex** synthesizes into problem statements, opportunity areas, information architecture, and user flows; it records unresolved issues and evidence limitations.
7. If material gaps or consequential disagreements remain, conduct a targeted second critique round on those issues only, one reviewer at a time.
8. **User approval** is required for findings/problem framing at the relevant stage gate.

All critique is sequential to conserve VPS memory. Codex owns UX deliverables. Muse and Claude Code may contribute from separate Git branches at any stage; Codex reviews their UX changes against source evidence and approved decisions. If a contribution changes findings, problem framing, or approved direction, pause affected downstream work for the user's decision and repeat only dependent stages.

#### UI

UI work is user-triggered, not automatic. **User-provided moodboards and references** start the pipeline.

1. **DeepSeek and Codex** develop the visual direction from the user's moodboards and approved UX flows.
2. **User approves** the visual direction.
3. **Claude Pro / Opus 5.5** defines the design-system foundation: tokens, variables, and component rules.
4. **User approves** the design-system foundation.
5. **Codex**, as UI implementation worker, implements the approved system and screens from UX flows.
6. **User reviews** the implementation and approves it or requests revisions.

There is no model critique session in the UI pipeline; the user uses their design skills to guide critique. Figma is for design-system documentation and selected main-screen references; implementation remains code-first. Gemini and Antigravity are optional, with Codex covering any needed review if either is unavailable. MiMo coordinates only.

#### Developer / coding

**Path A — Hermes initiates implementation:**

1. **DeepSeek Flash** writes the initial code from approved product, UX, and UI requirements.
2. **Codex** reviews and fixes security, quality, patterns, and defects.
3. **Antigravity** may review architecture and testability. If unavailable, Codex covers this review.
4. **Claude Opus 5.5** handles hard bugs and performs final polish.
5. Run native builds and tests after Claude's pass. If checks fail, return to the earliest relevant fix step, then repeat Claude's final pass and affected checks.
6. **User reviews and approves** before release.

**Path B — Muse or Claude Code initiates implementation:**

1. Read the existing code from the contributor's Git branch, pinned to a specific commit. Preserve the contributor branch.
2. Create a separate integration branch for review and fixes.
3. **DeepSeek Flash** reviews and fixes straightforward defects.
4. **Codex** reviews and fixes security, quality, patterns, and other findings.
5. **Antigravity** may review architecture and testability; if unavailable, Codex covers it.
6. **Claude Opus 5.5** performs final polish.
7. Run native builds and tests. Route failures to the earliest relevant fix step, then repeat Claude's final pass and affected checks.
8. **User reviews and approves** the diff and integration.

For both paths, Gemini and Antigravity are optional and never required gates. When a bug is found, route it to the earliest relevant fix step; preserve independent contributor branches and make changes on the integration branch. For Swift apps, only a real `xcodebuild` on the user's Mac counts as a successful build.

#### Model access, escalation, and collaboration controls

- **Claude Pro:** Claude Opus 5.5 is reserved for critical phases: deep research/strategic analysis when warranted, UI design-system foundations, unresolved high-impact decisions, and final coding polish.
- **Codex:** Uses the user's ChatGPT Go account connection; do not assume a particular model ID. Check the account's model picker for the available model. Codex owns Product and UX synthesis and code implementation/review as specified above.
- **DeepSeek:** Top-up access; use for initial framing, lower-cost research analysis, and initial code drafting/fixes as specified.
- **Gemini:** Free-tier optional reviewer/alternative perspective. Skip if unavailable; Codex covers the review.
- **Antigravity (`agy`):** Free-tier optional reviewer. Skip if unavailable; Codex covers the review. Do not treat Antigravity as a separate Claude Pro/Opus subscription.
- **ChatGPT API:** Not an active route. The OpenAI API key was reported invalid and deleted; ChatGPT/Codex access is through the ChatGPT account login. Product synthesis is assigned to Codex in the locked workflow, superseding the earlier observed ChatGPT API run.
- **Claude-only fix override:** An earlier “Claude Opus only” bug-fix override was reported active on 18 November 2026 and pending revocation. Its current status must be confirmed before applying the normal coding cascade to fix tasks.
- **Memory controls:** Default to one active worker pipeline. Critiques and model calls run sequentially, not simultaneously, unless specifically bounded and VPS capacity permits. Pass only relevant context, save intermediate artifacts to Git, and clean up completed processes. The earlier all-to-all parallel critique/revision loop is not the default.
- **Completion contract:** Before work begins, define a short checklist of deliverables and acceptance criteria. Review feedback is concise, evidence-linked, and actionable. Revisions are unlimited. Models recommend readiness; the user approves.
- **Worker commands:** Write commands as scripts rather than inline one-liners where the payload scrubber may rewrite or block inline commands.

### 3.5 Independent contributor intervention

Muse and Claude Code may intervene at any workflow stage without restarting the entire pipeline automatically. They work on separate branches by default. Review the submitted contribution at a pinned commit. The role owner assesses evidence and impact; preserve the contributor branch and apply accepted fixes on an integration branch. If the contribution changes an approved decision or a finding on which downstream work depends, pause and request the user's decision, then repeat only affected dependent stages. Unrelated work continues.

### 3.2 Work lifecycle and approvals

1. MiMo receives the task, identifies the responsible role, supplies relevant project context and records the task owner, scope, files, dependencies, and expected outputs.
2. The worker performs the task, checks its own work against explicit completion criteria, corrects defects, and records evidence and unresolved issues.
3. MiMo may identify missing criteria, request revisions, track progress, and recommend acceptance. Feedback should state the issue, evidence, expected correction, and acceptance criteria. Revisions are unlimited; no fixed revision quota is imposed.
4. MiMo presents a deliverable only after the completion check passes, including evidence and any known limitations. Incomplete work is returned to its owner, not represented as complete.
5. The user may approve, reject, or request revisions at any time. Only explicit user approval can approve a deliverable/stage or authorize progression. Strategic gates include product direction/scope, validated UX solution, and visual direction/design-system direction. Execution approval is also required for completed deliverables; it is not implied by a worker's “done” status.
6. Material changes in scope or approved decisions return to the user for approval. No silent progression or agent self-approval is allowed.

### 3.3 File ownership and parallel work

Each active task has a named owner and a declared set of files. Hermes coordinates worker tasks on the shared `hermes/work` branch: distinct files may proceed in parallel; the same file or shared document has one active editor at a time. Other workers request changes from the owner. File locks are coordination hints only; Git remains the final conflict detector. Task records should include task ID, owner, contributors, file paths, status, and lock/lease state. Lock format, expiry, and storage are open implementation details.

## 4. Git workspace and branch model

### 4.1 Repository layout

One repository, provisionally named `product-workspace`, is the shared documentation workspace. Exact repository name and hosting provider are not selected.

```text
product-workspace/
├── README.md
├── global/
│   ├── workflows/       # shared role workflows and handoff rules
│   ├── standards/       # approvals, documentation, coding, portfolio rules
│   └── templates/       # manifest, brief, PRD, research, case study
├── projects/
│   ├── <project-slug>/
│   │   ├── manifest.yaml
│   │   ├── product/
│   │   ├── ux/
│   │   ├── ui/
│   │   ├── engineering/
│   │   ├── decisions/
│   │   ├── evidence/
│   │   └── portfolio/
│   └── ...
└── indexes/
    └── projects.yaml
```

`global/` contains reusable rules, workflows, and templates. Each project folder contains its artifacts and evidence. Product holds briefs/strategy/PRD; UX holds research and flows; UI holds design documentation and review findings; engineering holds technical specifications and implementation notes; decisions records choices and approvals; evidence stores source references and approved assets; portfolio holds case-study drafts and publication status. Large/binary design assets can remain in their source system with stable links and metadata rather than being duplicated in Git.

`manifest.yaml` is intended to track project identity/status, deliverables, source links, owners, and approval/publication states. Its exact schema, validation, and treatment of private/sensitive evidence are open.

### 4.2 Branches and authority

```text
main                         Canonical approved project state
├── hermes/work               Shared working branch for Hermes workers
├── muse/<topic>              Independent Muse proposals
└── claude/<topic>            Independent Claude Code work
```

- **Hermes workers:** May create task-scoped commits automatically on `hermes/work`. Hermes coordinates simultaneous file edits. They do not write to `main`.
- **Muse:** Works on an isolated `muse/*` branch and submits changes. Muse cannot merge directly to `hermes/work` or `main`. The user reviews/approves proposals before Hermes integrates them into the shared working branch; the conversation contains an earlier workflow suggesting Hermes integration after checks, but the later explicit safeguard says Muse branches go through user review first. This specification applies the stricter, later safeguard.
- **Claude Code:** Uses `claude/*` for independent contributor work by default. Claude Code can make direct changes to `main` only in owner mode after explicit user authorization for the change. The user remains the actor authorizing and deciding the merge. Claude Code contributor-mode work is reviewed before integration.
- **Main:** Represents approved, integrated project documentation. The user authorizes merges into `main`. Agent completion, successful checks, or an open change request do not themselves constitute approval.

### 4.3 Commit and merge controls

Automated commits should be small and task-specific, with a meaningful subject and metadata identifying task, agent/role, reason, and changed files. Example:

```text
[UX] Update emotion intensity research

Task: UX-014
Agent: UX
Reason: Incorporate reviewed research findings
Files:
- projects/<slug>/ux/research/emotion-intensity.md
```

No worker commits directly to `main`. No force-push is permitted for automated workflows. Preserve commit history and unfinished work. Branch protection, review-request format, required checks, signing, and whether the user merges through a pull request or local Claude Code are open implementation choices. Claude Code's user-authorized direct-main mode is the explicit exception to the normal protected merge path; safeguards must ensure it cannot be triggered by a worker or implicit instruction.

## 5. Conflict handling and approved-content protection

Before editing, each task declares its file set and owner. Hermes serializes concurrent edits to the same file. For independent branches, integration must inspect changed paths and diff content, not rely only on whether Git can auto-merge.

- Non-overlapping changes may be combined after review and applicable approval.
- Mechanical conflicts that do not alter meaning may be prepared as a proposed resolution, with provenance retained.
- Semantic conflicts, changes to approved decisions/content, scope changes, or unclear ownership pause the affected task and are presented to the user with alternatives and trade-offs.
- Never silently overwrite, discard, or rewrite another contributor's unfinished work. Never overwrite user-approved content without explicit authorization.
- Preserve the prior version and a recovery point before reconciliation. A conflicted task pauses; unrelated work may continue if it cannot affect the conflict.
- Main remains canonical. Hermes must synchronize before assigning new work after main advances, and must never push stale work over a newer main commit.

Implementation details still to define: how “approved” content is marked (manifest metadata, decision records, tags, or another mechanism); what qualifies for safe mechanical resolution; how stale task branches are rebased/merged; and the exact conflict report and pause/resume interface.

## 6. Git webhook synchronization: main to VPS/Hermes

### 6.1 Confirmed event path

1. A user-authorized change lands on `main` (normally through Claude Code).
2. The Git provider sends a webhook to a listener on the VPS.
3. The listener verifies the signature and accepts only the expected repository/event/ref.
4. The event is deduplicated by delivery/commit identity and queued.
5. A single synchronization worker serializes repository operations.
6. Hermes fetches the latest `main`, creates a recovery point, and reconciles `hermes/work` with it without discarding unfinished worker work.
7. On success, Hermes records the synchronized commit and can assign new work against the updated base.
8. On conflict or unsafe state, affected work pauses for user decision; the event and failure are logged.

### 6.2 Required safeguards

- Verify webhook signatures and reject unexpected refs/repositories/events.
- Process a delivery/commit at most once; make handling idempotent.
- Serialize fetch/reconciliation operations to avoid concurrent Git mutations.
- Fetch authoritative remote state before reconciling; never act on a stale notification payload as the source of truth.
- Never force-push, reset away, or discard uncommitted/unfinished work.
- Create a recovery point before reconciliation and retain an auditable log of event, commit IDs, outcome, and errors.
- Store webhook and Git credentials as secrets with least privilege; keep tokens out of logs and worker prompts.
- Pause on conflicts and avoid assigning dependent tasks until synchronization is resolved.

The high-level choice of Git webhooks (rather than polling) is confirmed. Provider, endpoint implementation, authentication/secret rotation, queue/locking mechanism, recovery retention, branch reconciliation algorithm, retry policy, monitoring/alerts, and VPS deployment topology remain open implementation details. The exact earlier conversation says Hermes fetches and reconciles the branch; it does not settle whether reconciliation is merge, rebase, or another preservation-safe operation.

## 7. Documentation publication to Notion

Git remains canonical for editable, branchable documentation and version history. Notion is the published internal knowledge base/dashboard; it is not used for Git-style branch review. The intended lifecycle is:

1. Work and revisions occur in Git.
2. User reviews and approves the content and merge into `main`.
3. Only finalized/approved documentation is published or synchronized into the corresponding Notion project pages.
4. Publication records the source commit and page mapping so that updates are traceable.

Merging to `main` and publishing to Notion are distinct actions. The conversation confirms publication after approval, but does not unambiguously specify whether every Notion publication requires its own explicit click/approval or whether a standing user-approved sync runs after a merge. Until that is decided, implementation must require an explicit publication approval and must not silently publish. Notion API integration, page/database mapping, conflict policy for manual Notion edits, deletion behavior, formatting conversion, idempotency, and sync status/error reporting remain open.

## 8. Portfolio evidence and deployment

The portfolio is a custom website implemented with Claude Code and hosted on the user's domain/VPS. Framer is not part of the current architecture. The pipeline is separate from internal Notion publication:

1. Collect actual project decisions, research, UX process, Figma references, implementation evidence, results, and approved screenshots/metrics.
2. Generate a structured case-study draft in the project's `portfolio/` area.
3. Link each material claim to evidence: research to source findings; design choices to code/decision records or Figma references; metrics and outcomes to verified analytics; screenshots to real implementation or approved designs.
4. The user reviews accuracy, contribution claims, sensitive information, screenshots, and metrics; revisions remain unlimited.
5. Claude Code implements or updates the website in its own branch or user-authorized direct-main mode.
6. The user separately approves the final public release before deployment to the VPS/domain.

Git approval or Notion publication does not authorize a public portfolio release. No agent may autonomously publish, update, or delete public content. Do not invent metrics or exaggerate outcomes/contribution. Deployment should have a reviewable diff, known target version, and a recoverable prior release; exact deployment workflow, runtime, build process, DNS/TLS setup, backup and rollback are not settled in the conversation.

## 9. Safety and reliability requirements

The future implementation must enforce these requirements:

1. **Approval integrity:** Only authenticated explicit user actions can approve a stage/deliverable, authorize progression, permit protected integration, publish to Notion, or release public content. An agent's claim of approval is not authority.
2. **Least privilege:** Hermes workers, webhook listener, Git integration, Notion publisher, and deployment process use separate credentials/scopes where practical. Workers cannot access production secrets unless a task explicitly requires it and the user authorizes it.
3. **Data protection:** Do not commit credentials, private user data, or unapproved sensitive portfolio evidence. Define redaction and retention rules before handling such material.
4. **Change preservation:** No automated force-push or destructive reset; preserve branches, commit provenance, recovery points, and unfinished task state.
5. **Safe synchronization:** Authenticate, deduplicate, serialize, log, recover, and pause on conflict.
6. **Content integrity:** Keep source evidence for claims and preserve approved content. Material semantic changes require user review.
7. **Operational transparency:** Show task owner/status, branch/commit, changed files, checks, approval state, synchronization result, and publication/deployment state.
8. **Quality ownership:** Workers self-check and disclose limitations. No dedicated QA role is required, but testing and risk-based independent reviews remain available.

## 10. Confirmed decisions and open details

### Confirmed in the conversation

- Four specialist roles: Product, UX, UI, Developer; no permanent QA role. Locked role pipelines and model collaboration are specified in §3.4.
- MiMo/Hermes orchestrates and coordinates; workers own execution and quality; the user alone approves deliverables/stages and progression.
- Unlimited revision requests; feedback should be objective and evidence-based while clearly labeling subjective preferences.
- Users and independent contributors can intervene at any workflow stage, subject to the shared repository and review rules.
- One shared documentation repository, with global standards/templates and per-project records.
- Hybrid branches: Hermes workers share `hermes/work`; Muse and Claude Code use separate branches; Claude Code may make user-authorized direct changes to `main`.
- Workers can commit automatically on working branches; no agent may merge into `main` without user authorization. Muse cannot merge directly to `hermes/work`.
- Protect unfinished and approved content; do not force-push or silently resolve semantic conflicts.
- Git webhook is the synchronization trigger from main to VPS/Hermes.
- Git is canonical editable documentation; approved finalized internal documentation is published to Notion.
- Portfolio uses Claude Code and the user's domain/VPS, with a separate explicit user approval before public deployment.
- Figma is limited to design-system documentation and selected main-screen references; screens are code-first. UI work starts from user-provided moodboards.
- Multi-contributor amendment (23 Nov 2026, §12): MiMo coordinates four specialist workers while Muse and Claude Code contribute independently through two paths (Git branches; Figma design-system only); interruption controls are pause / cancel / interrupt-and-redirect with cooperative cancellation and checkpoints; resume follows the §12.5 checklist; Git stays canonical, Figma is the collaborative design workspace, and the user retains exclusive approval.
- Figma integration verified 23 Nov 2026 (§13): Hermes is connected to Figma through the figma-console MCP (PAT-based, 105 tools, reads verified); southleft OAuth is blocked by an upstream metadata bug; Claude Code's Figma MCP is not configured; Muse capability is unverified; no Figma change detection is configured yet.

### Open implementation details

- Git provider/repository URL, branch protection configuration, merge-request tooling, and exact merge mechanics.
- Task registry/manifest schema, lock/lease storage and expiry, workflow-to-model routing metadata, fallback order, Claude-only override status, and state persistence.
- Which CI, lint, build, test, security checks are mandatory for each artifact type.
- Approved-content representation and semantic conflict-resolution procedure.
- Webhook listener/queue technology, credentials and rotation, retries, recovery retention, monitoring, and merge/rebase strategy for `hermes/work`.
- Notion workspace/database/page mapping, publishing adapter, handling of manual edits, deletes, retries, and whether publication needs a separate per-release approval (default: yes until clarified).
- Portfolio code repository/location, build/runtime, deployment trigger, release approval mechanism, backups, rollback and secrets management.
- Data classification, privacy/redaction, retention, and storage policy for research evidence and media.
- Figma change-detection mechanism (webhooks vs polling), PAT storage/rotation (90-day maximum), write-to-canvas enablement (plan/seat verification and Desktop Bridge pairing), Claude Code Figma MCP choice (official Figma MCP vs figma-console PAT), and confirmation of the Muse contributor's identity and capabilities.
- Interruption-control interface (pause/cancel/redirect task state machine and checkpoint format) and automated context refresh for the §12.5 resume workflow.

These are implementation choices, not confirmed decisions. Future implementation should resolve them explicitly without weakening the approval and preservation requirements above.

## 11. Acceptance criteria for a future implementation

A later implementation is consistent with this specification when:

- A Product/UX/UI/Developer task can be assigned, tracked, revised without a fixed limit, and presented only after completion evidence is available.
- Hermes workers commit to `hermes/work`; Muse and Claude Code can contribute on isolated branches; direct Claude Code changes to `main` require explicit user authorization.
- No agent can approve its own work, advance a gated stage, or publish internal/public content without the required user authorization.
- Same-file edits are serialized or paused, and semantic conflicts or approved-content changes are escalated without losing either version.
- A verified main-branch webhook causes an idempotent, serialized, recoverable Hermes synchronization; conflicts pause affected work.
- Approved Git documentation can be mapped to Notion with provenance and visible publication status.
- Portfolio drafts carry evidence links, and public deployment requires a separate user approval and has a recoverable prior release.
- Logs and status make it possible to determine who/what changed which files, on which branch/commit, under which task and approval.

---

## 12. Human-in-the-Loop Multi-Contributor Development Workflow (amendment — 23 November 2026)

This section formalizes how the user, MiMo, the four specialist workers, Muse, and Claude Code work together across Git and Figma. It amends — and where it conflicts supersedes — earlier text; all previously approved decisions remain in force.

### 12.1 Core architecture

MiMo is the central orchestrator coordinating four specialist workers: Product, UX, UI, and Developer. The user remains the project owner with exclusive approval authority.

Muse and Claude Code are independent contributors, not additional permanent workers. They can intervene at any workflow stage without routing every action through MiMo.

### 12.2 Two independent contribution paths

#### A. Git / application development

- Claude Code can independently develop application features, implement UI, fix bugs, refactor code, and perform technical improvements.
- Muse can independently contribute code or project documentation where supported.
- Hermes workers continue their assigned development tasks.
- Each contributor uses its designated branch (`claude/*`, `muse/*`, `hermes/work`) and follows existing Git governance (§4).
- MiMo detects external contributions, checks their impact, and coordinates safe integration.
- Contributor branches and unfinished work are always preserved.

#### B. Figma / design system

Figma is a shared design-system workspace.

- The user can directly create, edit, review, and approve anything in Figma.
- Muse can independently contribute to design-system exploration.
- Claude Code can independently contribute to design-system work through supported Figma integrations (§13.2 records which integrations are actually configured).
- The UI worker owns design-system foundations and documentation.
- AI contributions to Figma are strictly limited to design-system work: design tokens, variables, components, component properties, styles, and design-system documentation.

Restrictions:

- Muse and Claude Code must not independently redesign application screens, UX flows, or general product UI through Figma.
- Application screens and product behavior remain code-first.
- Figma is not the source of truth for implemented application screens.
- Design-system changes must be reviewed and approved by the user before becoming the approved foundation.

### 12.3 MiMo orchestration responsibilities

MiMo must:

- Track active workers, tasks, branches, commits, and Figma-related contributions.
- Allow the user to intervene independently at any workflow stage.
- Detect external Git changes and relevant Figma design-system changes.
- Identify whether external changes affect active worker tasks.
- Refresh worker context when relevant changes occur.
- Pause only affected tasks when necessary.
- Preserve unrelated work and allow it to continue.
- Never silently overwrite another contributor's work.

### 12.4 Interruption controls

Three distinct operations are supported:

**Pause**

- Stop the worker at a safe checkpoint.
- Preserve completed work and execution state.
- Record unfinished work and release resources.

**Cancel**

- Terminate the task.
- Preserve execution history and completed outputs.
- Do not automatically delete contributor work.

**Interrupt and redirect**

- Pause at a safe checkpoint.
- Accept updated instructions or project decisions.
- Reconcile relevant changes.
- Resume from the last valid checkpoint with refreshed context.

An LLM request cannot always be interrupted instantly; use cooperative cancellation and checkpointing where necessary. Checkpoints are Git commits plus task-record state (`indexes/tasks.yaml`); cancellation for CLI workers happens after the checkpoint is recorded.

### 12.5 Resume and synchronization workflow

When resuming a worker:

1. Fetch the latest relevant Git state.
2. Check external contributions and changed files.
3. Check relevant Figma design-system updates where integration permits.
4. Identify stale assumptions, conflicts, and affected deliverables.
5. Refresh the worker's context.
6. Resume from the last valid checkpoint.
7. Ask the user when approved decisions or material scope changes are involved.

### 12.6 Approval and source-of-truth rules

- Git remains canonical for code, project documentation, and decisions.
- Figma is the collaborative design-system workspace.
- MiMo manages orchestration and task state.
- The user retains exclusive approval authority.
- No AI contribution automatically becomes approved work.
- No agent can independently merge into `main`, approve a strategic gate, or publish to Notion.
- Existing branch and webhook governance (§4, §6) is preserved.

### 12.7 Precedence and acceptance criteria

Where this section conflicts with earlier text, this section governs; everything not in conflict stands. The workflow is implemented consistently when:

- Both contribution paths work without routing every contributor action through MiMo, while MiMo still detects and assesses every external change.
- Pause, cancel, and interrupt-and-redirect each preserve completed work and history, and resume never skips the §12.5 checks.
- AI Figma contributions are design-system-only, and no Figma change becomes an approved foundation without explicit user approval.
- No agent self-approves, self-merges, or self-publishes, at any stage, through either path.

---

## 13. Implementation status and verified integration capabilities (23 November 2026)

Evidence collected on the VPS on 23 November 2026. Status categories: **✅ implemented and verified**, **◐ partially implemented**, **📝 proposed, not implemented**, **❌ not supported by current integrations**, **⚖️ requires a technical decision**.

### 13.1 Implementation status

| Area | Status | Evidence |
|---|---|---|
| Repository + governance (§4) | ✅ | `ivanbayuf/product-workspace` (GitHub); PR-based merges with chat approval (PRs #1–#4); local pre-push guard tested — main pushes and force-pushes blocked |
| Server-side branch protection | ⚖️ | GitHub free tier returns HTTP 403 for private repos (verified); only the local pre-push hook is active |
| Task registry + file locks (§3.3) | ✅ | `indexes/tasks.yaml` + `global/scripts/tasklock.py`; flock serialization proven 24/24 under true concurrency; crash/restart suite 24/24 |
| Git webhook sync `main` → VPS (§6) | ✅ | Listener live (systemd `git-sync`, loopback :9876, Caddy route, GitHub hook id 715567360); verification checks 1, 2, 3, 5a, 6 passed; check 4 (live test PR) deferred by the user |
| Notification path | ✅ | Cron job `1213ed875f70` (every 10 min, no-agent) → chat; end-to-end delivery verified |
| Role pipelines (§3.4) | ◐ | Encoded in `global/workflows/` + `global/standards/`; executed manually in past sessions; not yet automated as schedulers |
| Interruption controls (§12.4) | 📝 | Semantics defined; Hermes has stop/kill primitives; no unified pause/cancel/redirect task interface yet |
| Resume workflow (§12.5) | ◐ | Git side implemented (webhook sync + `handoffs.md`); Figma-side checks now possible via MCP; automated context refresh not built |
| Figma workspace (§12.2B) | ◐ | Hermes connected (§13.2); Claude Code not configured; Muse unverified; no change detection configured |
| Notion publication (§7) | ❌ | Not built; approval gate unchanged |
| Portfolio deployment (§8) | ❌ | Not built; approval gate unchanged |

### 13.2 Verified Figma integration capabilities

**Hermes / MiMo — ✅ connected (verified 23 Nov 2026)**

- Connected through the **figma-console MCP** (southleft, `https://figma-console-mcp.southleft.com/mcp`) with a **Figma personal access token** stored in `~/.hermes/.env` (45 chars, `figd_` prefix; never printed, never in chat or logs).
- Evidence: `hermes mcp list` → enabled; `hermes mcp test` → tools listed; Figma `GET /v1/me` → **200**; **105/105 tools enabled**; `figma_diagnose` → *"Figma access token detected (source: bearer). REST-based tools should work."*
- Live tools confirmed in-session: `figma_get_design_system_kit`, `figma_get_variables`, `figma_get_styles`, `figma_get_component`, `figma_generate_changelog`, `figma_instantiate_component`, `figma_get_changes_since_version`, and more.
- **Reads: ✅ verified. Writes: ❌ not yet** — diagnose reports *"Desktop Bridge plugin not paired … write tools need pairing"* (pairing = `figma_pair_plugin` plus a code entered in Figma Desktop on the user's Mac).
- **OAuth path: ❌ blocked by an upstream bug** — southleft's `/.well-known/oauth-protected-resource` lists the auth server as `…southleft.com/` (trailing slash) while `/.well-known/oauth-authorization-server` declares the issuer as `…southleft.com` (no slash); Hermes validates strictly and rejects the mismatch (verified on both `add` and `login`).
- **Change detection: ❌ not configured.** Vendor facts: Figma Webhooks V2 (`POST /v2/webhooks`, PAT with `webhooks:write`; events `FILE_UPDATE`, `FILE_VERSION_UPDATE`, `FILE_COMMENT`, `LIBRARY_PUBLISH`; `PING` confirmation) are available but unconfigured; polling via `figma_get_changes_since_version` is available today without new infrastructure (⚖️ choice pending).
- **Figma REST write reality (official docs):** the API is largely read-only; writes cover comments/reactions, **variables** (plan-gated), dev resources, team/folder creation, and file duplication; **components and styles can only be read** (writes require the Plugin API or MCP canvas tools). New PATs have a **90-day maximum expiry** → rotation decision.

**Claude Code — ❌ not configured on this system**

- Verified: `claude mcp list` shows 7 connected servers (Docs, R3, Padlet, Google Drive, Notion, Calendar, Gmail) — **no Figma**; no `.mcp.json` anywhere; no Figma configuration in Codex or Antigravity either.
- Vendor-supported paths (available, not installed): the official Figma plugin (`claude plugin install figma@claude-plugins-official`) or `claude mcp add --transport http figma https://mcp.figma.com/mcp` — the official remote MCP provides design-context reads **and write-to-canvas** (requires a Professional+ plan and a **Full** seat to write outside drafts; the user's plan tier is unverified ⚖️). A figma-console PAT entry is the read-only alternative.

**Muse — ❌/❓ unverifiable from this system**

- No Muse installation, configuration, or credential exists on the VPS; its Figma capability cannot be verified here and must not be assumed.
- Note: Figma's official MCP client table lists **"Meta Muse"** as a remote-server client with write-to-canvas — if the Muse contributor is that client, the capability likely exists; **the contributor's identity must be confirmed** (⚖️).

**User — ✅**

- Full native Figma access (account owner): create, edit, review, and approve without any integration.

### 13.3 Remaining gaps

1. No automatic Figma change detection (webhook or poll) — required for MiMo's §12.3 duty to detect relevant Figma changes.
2. Claude Code's Figma integration not configured (its read/write path is unused).
3. Muse identity and Figma capability unconfirmed.
4. Figma write-to-canvas unverified (Desktop Bridge pairing + plan/seat tier).
5. No PAT rotation process (90-day maximum).
6. Interruption/resume task interface (§12.4/§12.5) not built.
7. Server-side branch protection unavailable on the current GitHub plan.
8. Notion and portfolio pipelines not built (gates intact).

### 13.4 Implementation recommendations for MiMo optimization

Proposals only — none implemented; each requires user approval:

1. **Figma change detection — start with polling.** A cron job calling `figma_get_changes_since_version` on watched files needs no new public endpoint or secret; add Figma Webhooks V2 later only if volume justifies a second verified endpoint and passcode.
2. **Configure Claude Code's Figma MCP** (official plugin, OAuth in browser) for read + write-to-canvas if the plan/seat check passes; otherwise a figma-console PAT entry for read-only.
3. **Confirm the Muse contributor's identity**, then verify its actual Figma path before relying on §12.2B Muse contributions.
4. **Design-system gate flow:** record Figma file links and approval state in `manifest.yaml` (`sources`/`approvals` fields already exist); for §12.5 step 3, MiMo pulls `figma_get_design_system_kit` to refresh worker context.
5. **Interruption controls as a task state machine** on `indexes/tasks.yaml` (`open → paused → redirected → done`), checkpoints = Git commits (existing pattern), cancellation = process stop after the checkpoint.
6. **PAT rotation reminder** — cron roughly 7 days before the token's expiry date.
7. **Report the upstream issuer-mismatch bug** to the southleft repository (public action — approval required) to restore the OAuth path.
8. **Keep the least-privilege pattern:** the PAT is scoped to MCP use only; extend redaction discipline to Figma screenshots of sensitive designs (retention/redaction policy still open per §10).

### 13.5 Unresolved implementation decisions (summary)

- Figma change detection: webhooks vs polling (proposal: polling first).
- Claude Code Figma: official MCP (writes, plan-gated) vs figma-console PAT (reads).
- Muse identity/capability confirmation.
- Write enablement: Desktop Bridge pairing + plan/seat tier verification.
- PAT storage location (current: `~/.hermes/.env`) and the 90-day rotation owner/process.
- Interruption-control interface design and context-refresh automation.
- Server-side branch protection (GitHub plan upgrade vs local guard only).
- Whether to file the upstream OAuth metadata bug report.
