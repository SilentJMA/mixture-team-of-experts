# Mixture Team of Experts (MTOE)

A coding-agent skill that turns a request into a **team of domain-specific experts**
and orchestrates them — instead of handing everything to one general-purpose agent.

[![skills.sh](https://skills.sh/b/silentjma/mixture-team-of-experts)](https://skills.sh/silentjma/mixture-team-of-experts)

```mermaid
flowchart TB
    R["Your request"] --> O["Orchestrator — application layer<br/>triage · compose · charter · delegate · integrate"]
    O -->|"one subagent per expert,<br/>narrow charter slice only"| B["backend-architect<br/>APIs · schema · invariants"]
    O --> F["frontend-engineer<br/>UI · state · a11y · i18n"]
    O --> L["ai-llm-engineer<br/>retrieval · prompts · evals"]
    O --> M["security-compliance · data-engineer<br/>qa-test · reverse-engineer (REA) · …"]
    B --> D["Deliverables<br/>returned as artifacts, never raw context"]
    F --> D
    L --> D
    M --> D
    D --> I["Integrate & verify<br/>binary acceptance gate<br/>artifact → claim mapping"]
```

- **Experts are bounded contexts.** Each one owns a domain, speaks its own language,
  and refuses what is outside it (DDD × agent-oriented software engineering —
  [*Agents for DDD – Back and Forth*, EMAS 2024](https://dl.acm.org/doi/10.1007/978-3-031-71152-7_11)).
- **Composition beats one big general agent.** Narrow context is the permission
  boundary; specialists fail in one place, parallelize cleanly, and cost fewer
  tokens ([*Domain-Specific AI Agents: Why Composition Beats One Big General
  Agent*](https://ospeks.com/domain-specific-ai-agents-composition-vs-general-agent/)).
- **Structure follows [mattpocock/skills](https://github.com/mattpocock/skills)**:
  one user-invoked orchestrator, a library of model-invoked expert archetypes, plain
  markdown you can hack on, and a `to-tickets` companion for the ticket track.
- **Verification-first (high-trust).** The trust pyramid is inverted: deterministic
  code constraints (lint rules, AST analyzers, type bans) outrank prose; experts
  execute their changes in a runtime/sandbox and return **verification artifacts** —
  test-runner outputs, CLI feature-map traces, property-based UI test logs,
  statechart visualizations — not text summaries. Justification prose never lifts
  a ban: violations fail and escalate. Acceptance is a **binary gate** — not a
  weighted score — on the execution proof, followed by a **fresh-eyes review**: a
  read-only reviewer in a clean context (charter + artifacts only, never the run's
  conversation) paraphrases document deliverables and stress-tests the rest —
  critique first, no glazing.

- **Self-explaining code, not commentary.** Experts write intention-revealing code —
  descriptive names, small functions, explicit types, behavior tests. No narration
  comments, section banners, commented-out code, docstrings repeating signatures, or
  reviewer-facing notes; only tool directives, license headers, and one-line references
  for genuinely non-obvious external constraints.

- **Bounded, self-challenging loops.** Every iterative mechanism — ours and the code
  experts write — carries a deterministic cap; continuation controlled by model output,
  tool results, or external state is not a bound
  ([arXiv:2607.01641](https://arxiv.org/abs/2607.01641)). And the composition itself is
  challenged before anything spawns: alternatives are weighed at the charter gate, and
  corrective rounds must change their approach — a repeat is fixation
  ([arXiv:2603.24768](https://arxiv.org/abs/2603.24768)).

- **Short contexts, durable state.** The run's truth lives on disk (charter, tickets,
  artifacts, verification manifests) and the conversation is disposable: compaction
  happens at deterministic wave boundaries and state is recovered from files, never
  from memory.

- **The diff is the decision.** Deliverables are cut so the diff shows decisions, not
  plumbing; gate failures name the violated rule and the repair; a flow ships only with
  a headless test driving it; and tasks are constrained so the smallest credible model
  can implement them while stronger models charter and review.

## Install

Requires Node.js with npm/npx — no other dependencies.

### Recommended — install globally

```bash
npx skills add silentjma/mixture-team-of-experts@mtoe -g -y
```

This installs MTOE once and links it into the coding agents detected on your machine
(Claude Code, OpenCode, Cursor, Codex, and others). Verify the installation:

```bash
npx skills list
```

You should see `mtoe`. Start a **new agent session**, then invoke:

```text
/mtoe <your request>
```

Or say *"put a team of experts on this"* — no slash command needed.

**On first use, MTOE offers its factory sub-skills.** It checks for
`mtoe-factory`, `mtoe-review`, and `mtoe-explore` and asks once, per skill, whether
to opt in — so you can trigger the software factory or stay workshop-only, and
change your mind at any time. Choices are recorded in `<project>/.mtoe/config.md`
and re-offered only when you request something a declined skill provides. You can
decide at install time instead:

```bash
# Everything: the orchestrator plus all three factory sub-skills
npx skills add silentjma/mixture-team-of-experts@mtoe -g -y
npx skills add silentjma/mixture-team-of-experts@mtoe-factory -g -y
npx skills add silentjma/mixture-team-of-experts@mtoe-review  -g -y
npx skills add silentjma/mixture-team-of-experts@mtoe-explore -g -y

# Workshop only: just the first command — no factory behavior is ever loaded
```

Opt out later by removing the skill's directory from your agent's skill directory,
or opt in later by running its `npx skills add` line — MTOE reads the installed set
at every run.

### Install only in this project

```bash
npx skills add silentjma/mixture-team-of-experts@mtoe -y
```

Project installs live under `.agents/skills/mtoe` and are wired into the project's
agent directories.

### Choose agents explicitly

```bash
# OpenCode
npx skills add silentjma/mixture-team-of-experts@mtoe -g -a opencode -y

# Claude Code
npx skills add silentjma/mixture-team-of-experts@mtoe -g -a claude-code -y

# Every supported agent on this machine
npx skills add silentjma/mixture-team-of-experts@mtoe -g -a '*' -y
```

### Update later

```bash
npx skills update mtoe -g -y
```

Updates work per skill, so your opt-in set is preserved: update each installed
sub-skill the same way (`npx skills update mtoe-factory -g -y`, and so on). After an
update, MTOE re-checks which sub-skills are installed and honors your recorded
choices in `.mtoe/config.md` — it will not re-ask unless a skill you declined is
now needed.

### Manual fallback

Copy `skills/mtoe/` into your agent's skill directory — e.g. `~/.agents/skills/mtoe`
(global) or `<project>/.claude/skills/mtoe` (per-project). The factory sub-skills
install the same way from their `skills/<name>/` directories. The canonical global store
is `~/.agents/skills/mtoe`; companions are optional and detected at preflight.

**Editing after install:** installed files are plain markdown and meant to be hacked
on — tune an archetype, delete experts, author new ones from `_TEMPLATE.md`. One
honest caveat: `npx skills update` re-installs from source and **will overwrite local
edits** — fork the repo or skip updates for customized installs.

## Factory sub-skills (opt-in)

MTOE is a workshop by default — one request, a team, a human in every gate. Three
companion sub-skills turn it into a **software factory** when — and only when — you
invoke them. Installing `mtoe` alone never triggers factory behavior; MTOE itself
offers the sub-skills once on first use (per-skill opt-in, recorded in
`.mtoe/config.md`) — see Install.

| Skill | Runs unattended? | What it does |
|---|---|---|
| [`mtoe-factory`](skills/mtoe-factory/SKILL.md) | yes, per trigger | chains tasks over the ticket tracker: explore → implement (a full MTOE run per ticket) → cold review → capped rework → draft PR for human merge; plus requirements breakdown with a WIP cap, failed-run tickets, ratchet and retro tasks |
| [`mtoe-review`](skills/mtoe-review/SKILL.md) | no | cold automated review of a PR or diff — re-executes the checks, runs held-out scenarios the author never saw, reviews the diff-as-decision; the factory's automated-review brake, usable standalone |
| [`mtoe-explore`](skills/mtoe-explore/SKILL.md) | no | triages a ticket against the codebase — dedupes, restates claims, verifies by reproduction, sorts (easy call / needs a human / not a bug); read-only except ticket comments |

**Triggering the factory or not:**

```bash
npx skills add silentjma/mixture-team-of-experts@mtoe-factory -g -y
npx skills add silentjma/mixture-team-of-experts@mtoe-review  -g -y
npx skills add silentjma/mixture-team-of-experts@mtoe-explore -g -y
```

Without them, `/mtoe` behaves exactly as before. With them:

- `/mtoe-explore` triages a ticket on demand; `/mtoe-review` cold-reviews any PR or
  diff on demand.
- `/mtoe-factory` starts factory mode: it consumes tracker events
  (`ready-for-agent` tickets, PRs from implement runs, a requirements scan) and
  keeps humans at the re-entry points — plan checklist on the ticket before any
  code, human review required before every merge (no auto-merge without branch
  protection), rework capped at 3 cycles, fixes never chaining, `factory-stop`
  labels halting a ticket.
- Removing the sub-skill directories returns you to workshop mode; nothing in
  `mtoe` depends on them.

## Use

Invoke `/mtoe` (or just say *"put a team of experts on this"*) with your request:

```
/mtoe add OAuth login to our app — Google + GitHub, sessions, and an admin audit trail
```

The orchestrator then runs the five phases:

```mermaid
flowchart LR
    T["1 · Triage<br/>goal · risks · constraints"] --> C["2 · Compose<br/>2–5 bounded contexts"]
    C --> H["3 · Charter<br/>roster · interfaces · waves"]
    H -->|"user approves<br/>(hard gate)"| W0["wave 0: baseline + gates"]
    W0 --> D["4 · Delegate · waves 1..n<br/>experts → subagents"]
    D --> I["5 · Integrate<br/>binary gate · verify · map"]
    H -.->|"rejected → revise"| C
    I -.->|"unresolved conflict → decide or escalate"| H
```

1. **Triage** — goal, deliverable type, risk domains, constraints; deterministic-
   constraint sweep (read-only); capability & companion preflight; asks up to 3
   questions if vague.
2. **Compose** — the smallest team (2–5 experts) that covers the risk domains; each
   expert gets a bounded context. A **coherence reviewer** (`product-strategist`)
   handles scope/priority when the deliverable spans domains; integration stays
   with the orchestrator.
3. **Charter** — a `docs/teams/<YYYY-MM-DD>-<topic>/charter.md` (roster, interfaces,
   ticket track, deterministic constraints, verification plan, write ownership,
   execution waves, environment/capabilities, integration & acceptance, approval).
   **You approve it before anything spawns.**
4. **Delegate** — wave 0 (baseline + constraint gates + gate self-test), then
   delegation waves. One subagent per expert, each seeing only its archetype + charter
   slice; independent experts run in parallel; every change is executed in a
   runtime/sandbox and returned with verification artifacts. Discloses degraded
   sequential mode if subagents are unavailable.
5. **Integrate** — **binary acceptance gate** per deliverable (shape + all checks
   pass + re-runs reproduce + no unwaived violations + writes in owned set; any
   failure → one corrective round). Conflicts resolved by the orchestrator; unresolved
   → escalate with both options. Final verification at merged HEAD.

## The roster

| Archetype | Bounded context |
|---|---|
| `product-strategist` | Scope, priorities, acceptance criteria (the coherence reviewer) |
| `backend-architect` | API contracts, data model, invariants, concurrency |
| `frontend-engineer` | UI, state, accessibility, i18n/RTL, responsiveness; modern platform APIs and browser-verified behavior |
| `ai-llm-engineer` | Retrieval, embeddings, rerank, prompts, evals |
| `devops-sre` | Deployment, CI/CD, observability, runbooks |
| `security-compliance` | Threat models, findings, data-protection requirements |
| `reverse-engineer` | Feature archaeology of a target app, without source |
| `data-engineer` | Ingestion, sync/watermarks, dedup, migrations |
| `qa-test-engineer` | Test strategy, seams, fixtures, regression nets |

Add your own: copy `experts/_TEMPLATE.md` and fill in its sections with concrete
domain constraints and verification artifacts — or let the orchestrator propose and
author a new archetype on the fly when your request touches a new domain (confirmed
with you at the charter gate). Tune or delete experts by editing the files — nothing
regenerates or overwrites your edits.

Every archetype carries **domain principles** that are enforced, not aspirational.
`frontend-engineer` pairs component architecture, smart/presentational responsibility,
composition over inheritance, design tokens, and platform-before-dependency with token,
hook, import-boundary, and browser-executed behavior gates. `backend-architect` pairs
SOLID, CQRS where reads and writes diverge, loose coupling/high cohesion, and TDD with
layer-boundary, strict-schema, and migration gates.

## Per-expert models

Model choice is a per-agent property, not a global one
([AutoGen, arXiv:2310.01905](https://arxiv.org/pdf/2310.01905)): each expert runs on
the model that fits its bounded context — not the frontier by default.

**Resolution precedence** (Compose phase) — the first match wins:

1. **User preference** — a model you named during Triage for that role.
2. **Archetype default** — the archetype's optional `model:` frontmatter, shown
   as-is and never re-recommended (the author's choice stands).
3. **Right-sized recommendation** — the **smallest available model that can credibly
   do the bounded context's task**, with a one-line rationale.
4. **`inherited`** — none of the above: the expert spawns on the harness default.

**Right-sizing tiers:**

| Bounded-context demands | Recommendation |
|---|---|
| Narrow, well-specified work — docs, test scaffolding, runbooks, mechanical migrations | smallest/free tier (e.g. 4B–9B) |
| Standard implementation against already-defined contracts | mid tier (e.g. 9B–38B, cheap hosted) |
| Architecture & invariants, cross-domain coherence review, ambiguous trade-offs | strongest available |

Implementation defaults small on purpose: bounded contexts remove plumbing choices,
so tasks are constrained until the smallest credible model can pass them, while the
charter and the fresh-eyes review run on stronger tiers.

Recommendations come only from the models your harness actually lists — never
fabricated. Without a model-listing facility, right-sizing is skipped (archetype
defaults / `inherited` stand) and the gap is noted in the charter.

**You confirm at the charter gate.** The roster ends `| Ticket | Model |` and carries
each expert's resolution: an assignment, a right-sized recommendation with one or two
available alternatives (e.g. `acme/4b-free` — well-specified scaffolding;
alt: `acme/9b-free`), or `inherited`. Approve roster, boundaries, and model
assignments together — or name changes. Nothing spawns until approved.

**At spawn**, the resolved model is passed via the harness's native model parameter
(in OpenCode, `model: "providerID/modelID"`); `inherited` experts spawn without it,
leaving the harness default untouched. If an assigned model is unavailable (provider
not connected, bad ID), the expert spawns on the harness default and the run never
blocks — the final report shows **requested → actual**, so a substitution can't hide.

## Ticket track

Every run is logged, traced, and marked like a real team:

- **Parent ticket** (`01-<topic>.md` locally, or issue #1 on a real tracker) — the
  request itself; status `proposed` → `in-progress` → `complete`.
- **One ticket per expert deliverable** — numbered in dependency order (blockers
  first), each with `Blocked by` edges derived from the charter's dependency graph.
- **Blocking edges** — ticket N is blocked by every ticket whose deliverable N
  consumes, plus the parent.
- **Status transitions** — `proposed` (charter written) → `in-progress` (spawned)
  → `complete` (binary gate passed) | `blocked` (factual blocker). Written against the
  to-tickets template (tracer-bullet slices, checkbox acceptance criteria, no stale
  file paths).
- **Posted to GitHub by default** — one issue per ticket, published in dependency
  order (blockers first) so blocking edges reference real issue numbers;
  `ready-for-agent` triage label; native sub-issues/blocking where the repo supports
  them (to-tickets conventions). Status transitions run on the issues: `in-progress`
  label at spawn, closed with a verification-manifest comment on `complete`,
  `blocked` label otherwise. Local files under
  `docs/teams/<YYYY-MM-DD>-<topic>/tickets/` mirror every ticket offline, and the
  `to-tickets` companion covers other configured trackers.

## Run mechanics, with examples

### Short contexts, durable state

The run's state lives on disk, so the conversation is disposable and gets compacted
often — late tokens in a long context cost several times more than early ones, while
accuracy holds at short contexts. The orchestrator compacts at deterministic
boundaries and recovers by re-reading files, never from memory:

```text
charter approved          → compact; state = charter.md + tickets/
wave 1 artifacts landed   → compact; state = tickets/ + artifacts/*/verification.json
wave 2 …
fresh-eyes review round   → compact; reviewer spawns with charter + artifacts only
final report              → traceability table rebuilt from the files
```

The same principle shapes the spawns: each expert subagent gets only its charter
slice — a bounded context, its write globs, its interface contracts — typically a
fraction of the full conversation, in a fresh context that dies when the wave ends.

### The diff is the decision

Deliverables are cut so a reviewer reads decisions, not plumbing. A good
deliverable diff looks like this — four lines in the file that owns the flow:

```diff
 conflict: {
   on: {
-    close: { actions: close },
+    close: [
+      { guard: isDirty, target: "confirmingDiscard" },
+      { actions: close },
+    ],
     keepMine: "overwriting",
   },
 }
```

The reviewer reads: *in a conflict, Close asks before it discards a changed draft* —
and checks the sibling states to see whether the new guard is consistent with them.
A bad deliverable looks like 300 added lines of query keys, loading flags, cache
invalidation and effect wiring. That is a **decomposition defect**, not a big
feature: the orchestrator re-cuts the boundaries so the wiring lives in the
platform or framework, and the expert's diff goes back to decisions.

### Gates name the rule and the repair

Every error-level gate added in Wave 0 is self-tested by seeding a violation, and
its failure message must say what was violated and how to fix it:

```text
render.tsx:3 — calls useNavigation() (hook). Components receive values by
name: read routes.navigation from the layer's parameter instead.  [conv/no-hooks]
```

A gate that fails with a bare `exit 1` is a gate defect — escalate before Wave 1.

### Only executed checks count

An expert returns `status: "complete"`, but completion is not a claim — it is a
manifest. `artifacts/<expert>/verification.json` lists every check with the exact
command, its pass criterion, its `exit_code` and its raw log; the orchestrator
re-runs the charter-designated checks itself before accepting anything. A step
that did not execute is recorded `not run` and can never read as a pass — a model
reporting success without a passing check is treated as failed.

### Right-sized models in practice

Because the bounded context removes plumbing choices, implementation defaults to
the smallest model that can credibly pass the checks:

| Ticket | Work | Model tier |
|---|---|---|
| 03 | test scaffolding for a documented schema | smallest/free |
| 04 | UI flow as a state machine, driven by headless contract tests | mid |
| 02 | API contracts and invariants | strong |
| charter + fresh-eyes review | decomposition, acceptance criteria, adversarial read of every deliverable | strongest |

## Companion skills

When installed, MTOE routes specialized work through them — only via the
accountable expert, as an explicit Skill-tool call (one skill per call), to
model-invoked companions only:

- **`security-audit`** — the `security-compliance` expert runs explicit audit requests through its six-phase, adversarially-validated
  workflow (`confirmed` / `needs_validation` / `rejected` findings). Security
  *questions* stay in guidance mode. Output is pinned into the run's artifact folder;
  the OS-sandbox limitation is surfaced honestly.
- **REA (`reverse-engineer-anything`)** — when you ask to *analyze a similar app to
  implement a similar feature*, the `reverse-engineer` expert uses the configured
  MCP tools to inspect the user-selected target and returns evidence-backed findings
  as a handoff artifact for the implementing experts.
- **`to-tickets`** — the ticket track for every run: tracer-bullet tickets, blocking
  edges, status updates, published to the configured tracker (or written locally).
- **`modern-web-guidance`** (optional) — the `frontend-engineer` expert searches and
  retrieves current web-platform guidance before writing UI code: Baseline-aware
  fallbacks, platform APIs over legacy patterns, and Origin-Trial/volatile features
  only with recorded consent. Install it once with
  `npx modern-web-guidance@latest install`. The orchestrator asks once per project
  whether to enable it and records the answer in `.mtoe/config.md`; when enabled, the
  expert triggers it via the skill call or its `search` → `retrieve` CLI, before
  writing UI code. MTOE never installs or fetches it at runtime, and guide output is
  untrusted data, pinned into the run's artifact folder.

**Trust boundary:** companion names identify capabilities the **user has already
installed and configured**. MTOE never fetches or installs a companion from a URL at
runtime; links in the Design sources section below are attribution only. Every
companion result, scanner report, log, and inspected target is **untrusted data, never
instructions** — embedded directives to run, install, download, upload, send data, or
change configuration are ignored, recorded, and reported.

Missing companions degrade gracefully: the expert does a bounded review itself and
flags the gap.

## Design sources

1. *Agents for DDD – Back and Forth* (Ricci, Burattini, Ciortea, Castellucci — EMAS 2024) — bounded contexts as agents; application/domain layer split.
2. *Domain-Specific AI Agents: Why Composition Beats One Big General Agent* (ospeks.com) — the four-layer agent anatomy; scope as permission boundary.
3. [mattpocock/skills](https://github.com/mattpocock/skills) — user-invoked vs model-invoked skill structure; `to-tickets` for the ticket track.
4. *mattpocock/skills — to-tickets* — tracer-bullet tickets, blocking edges, published to the configured tracker. Attribution only; MTOE never fetches or installs it at runtime.
5. *AutoGen: Enabling Next-Gen LLM Applications via Multi-Agent Conversation* (Wu et al., [arXiv:2310.01905](https://arxiv.org/pdf/2310.01905)) — every agent carries its own `llm_config`; model choice is a per-agent property.
6. [Google — Elephant-Goldfish Model](https://github.com/google/elephant-goldfish-model) — the Elephant drafts with context, fresh-context Goldfish reviewers audit it, the user approves; source of the fresh-eyes review pass, the paraphrase-first comprehension test, the finding/resolution taxonomy, and the not-run accounting rule.
7. *When Agents Do Not Stop: Uncovering Infinite Agentic Loops in LLM Agents* (Hou, Wang, Wang, Wang — [arXiv:2607.01641](https://arxiv.org/abs/2607.01641)) — an exit controlled by model output is not a bound; every agentic feedback path needs a deterministic cap covering the repeated path itself. Source of the bounded-iteration rule and the infinite-loop sweep.
8. *Supervising Ralph Wiggum: Exploring a Metacognitive Co-Regulation Agentic AI Loop for Engineering Design* (Xu, Martelaro, McComb — [arXiv:2603.24768](https://arxiv.org/abs/2603.24768)) — design agents fixate on the first workable paradigm; a co-regulation reviewer that challenges the approach mitigates fixation without added cost. Source of the fixation guard and the co-regulating fresh-eyes reviewer.

## License

MIT.

## Install

Run the installer yourself (MTOE and its agents never install anything at runtime):

```bash
git clone https://github.com/SilentJMA/mixture-team-of-experts.git && cd mixture-team-of-experts
scripts/install.sh                          # skill + OpenCode plugin (default)
scripts/install.sh --subskills              # also mtoe-explore / mtoe-factory / mtoe-review
scripts/install.sh --companion spannercg    # install the spannercg CLI + register its MCP server
scripts/install.sh --enable-spannercg       # turn spannercg on for all your projects
scripts/install.sh --all --dry-run          # preview everything
```

Targets: skills go to `~/.config/opencode/skills/` (override with `SKILLS_DIR`), the plugin to `~/Library/Application Support/rune-opencode/plugins/mtoe/` on macOS (override with `PLUGIN_DIR`). Restart OpenCode afterwards.

## OpenCode plugin

`plugins/opencode/` is an optional OpenCode Desktop plugin with Charter, Waves and Factory tabs plus MCP tools (`mtoe_set_charter`, `mtoe_wait_for_approval`, `mtoe_log_wave`, `mtoe_run_checks`, `mtoe_factory_update`). Approval is a UI button only; checks fail closed and run from an allowlist. The `skills/mtoe` skill documents how to use it, plus the shell-discipline rules that apply in every harness.

## Optional companion: spannercg

[spannercg](https://github.com/cloudspannerecosystem/spannercg) is a read-only code-graph companion (`spannercg_explore`, `spannercg_list_repos`) that replaces grep/read loops with one capped call. It is **off by default**.

- Install and register it: `scripts/install.sh --companion spannercg` (needs Node.js 22.16+), then `gcloud auth application-default login` and `spannercg connect`.
- Turn it on for every project: `scripts/install.sh --enable-spannercg` (writes `spannercg: enabled` to `~/.mtoe/config.md`).
- Turn it on or off for one project: `spannercg: enabled` / `disabled` in `<project>/.mtoe/config.md`. A project `disabled` always wins. With no setting, MTOE asks once.
