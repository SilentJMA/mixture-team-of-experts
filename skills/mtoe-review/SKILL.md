---
name: mtoe-review
description: "Cold automated review of a pull request or diff: re-runs the checks itself, runs held-out scenarios the author never saw, and reviews the diff-as-decision against the ticket and repo standards. Usable standalone or as the factory's automated-review brake. Triggers: /mtoe-review, 'review this PR cold', 'automated review'."
---

# MTOE Cold Review

A review run that shares no memory with the run that wrote the code. It reads the
diff, the ticket the change claims to serve, and the repo's stated standards — and
it re-executes proof instead of trusting claims.

## Inputs

Gather, and ask only if missing:

1. **The diff** — PR branch against its base, or a commit range.
2. **The ticket** — the issue/PR description the change claims to serve.
3. **Standards** — the repo's documented conventions (AGENTS.md, lint configs,
   charter conventions). If none exist, review against general correctness and say
   so.

## Procedure

1. **Re-run the checks.** Identify the change's verification commands (CI config,
   test runner, charter manifests) and execute them. Record exit codes. A check
   that cannot be executed is recorded `not run` and never reads as a pass — the
   author's own green report is not evidence.
2. **Held-out scenarios.** Derive 3–5 behaviors the diff *should* have but no
   visible check covers (error paths, concurrent access, empty/large inputs,
   auth boundaries, migration reversibility). Exercise them directly. For UI
   changes, exercise them in a real browser — rendered DOM, computed styles,
   keyboard operability, a11y states — not by reading source. These are the
   checks the author never saw — do not announce them to the author before
   executing.
3. **Read the diff as the decision.** For each file: does the diff state decisions
   (rules, guards, contracts, state transitions) or plumbing (wiring, flags, cache
   bookkeeping)? Plumbing-heavy hunks are flagged as decomposition problems, not
   style. A flow or state machine shipped without a test driving it fails review.
4. **Check against the ticket.** Every acceptance criterion in the ticket maps to
   executed evidence or an explicit `not run`. Scope creep beyond the ticket is a
   finding. A test weakened to pass (assertions loosened, cases deleted, skips
   added) is an automatic fail.
5. **Adversarial read, then verdict.** Critique first, strongest counter-argument
   required. Findings are classified per MTOE's taxonomy: blocker (executed
   evidence contradicts a claim), major (rule violated, concrete repair named),
   minor (improvement), praise-optional.

## Output

- On a PR: a review comment. Every finding names the violated rule and the repair —
  a bare "this is wrong" is not a finding. End with the verdict: **fail** (blockers
  or majors remain) or **pass** (PR waits for human review; the review never
  merges).
- On a diff with no PR: a report naming file:line, rule, repair, and the
  verification transcript (commands, exit codes, held-out scenario results).

The review does not push fixes and does not merge. Fixing is a separate run's job
(rework), merging is a human's.
