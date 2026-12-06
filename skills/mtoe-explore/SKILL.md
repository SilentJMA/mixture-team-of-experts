---
name: mtoe-explore
description: "Triage a ticket or bug report against the codebase: verify its claims by reading and reproducing, sort it (easy call / needs a human / not a bug), dedupe against existing tickets, and leave findings for the implementer. Never writes code. Triggers: /mtoe-explore, 'triage this ticket', 'is this bug real'."
---

# MTOE Explore

Turn an untriaged ticket into a triaged one. Read-only against the codebase;
the only writes are ticket comments and labels.

## Procedure

1. **Dedupe first.** Search the tracker for an existing ticket reporting the same
   problem. If found, comment on the original (adding any new detail) and mark the
   duplicate — never process the same problem twice.
2. **Extract the claims.** Restate the ticket as a list of checkable claims
   ("the export button produces a corrupted file when the sheet has merged cells").
   This is the paraphrase-first test: if the claims cannot be restated concretely,
   the ticket needs a human, and the finding says exactly what is ambiguous.
3. **Verify against the codebase.** For each claim: locate the code path, read it,
   and where feasible reproduce (run the failing input, the repro script, the
   described scenario). Record per claim: confirmed / refuted / could-not-reproduce,
   each with file:line evidence.
4. **Sort.**
   - **Easy call** — claims confirmed, root cause identified, fix bounded to a
     change a single implementer ticket can carry: propose the fix approach and
     label `ready-for-agent`.
   - **Needs a human** — ambiguous, design decisions required, scope crosses
     bounded contexts, or cannot be reproduced: label `needs-human` and state what
     decision is required.
   - **Not a bug** — refuted by code or reproduction: label `wontfix` candidate
     with the evidence, and let the human close it.
5. **Post findings** as a ticket comment: claims table with evidence, the sort
   verdict, and for easy calls the proposed implementation approach and its risks.
   Never push code, never open branches.

The comment is the deliverable: an implementer run should be able to act on it
without re-doing the investigation.
