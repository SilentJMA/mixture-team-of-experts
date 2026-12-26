// MTOE engine for the OpenCode plugin.
// Design: the AI orchestrator drives everything through MCP tools; this engine only
// (1) validates + stores the Charter, (2) owns the approval flag (only the UI can set it),
// (3) runs allowlisted canonical checks fail-closed, and (4) records events/factory state.
// It never simulates waves or tickets.

const EMPTY_CHARTER = {
    id: "",
    title: "",
    goal: "",
    approved: false,
    maxIterations: 3,
    cwd: "",
    sessionId: "",
    experts: [],
    checks: [],
};

const EMPTY_FACTORY = {
    skipLabels: ["manual", "wontfix", "needs-human", "blocked"],
    maxReworkCycles: 3,
    tickets: [],
    results: [],
};

const MAX_EVENTS = 100;
const DEFAULT_TIMEOUT_SEC = 120;
const MAX_TIMEOUT_SEC = 600;
const MAX_OUTPUT_LINES = 40;
const MAX_OUTPUT_CHARS = 4000;

// ---------------------------------------------------------------------------
// Command allowlist. program -> null (any args) or { sub: [...] } or { py: [...] }.
// Programs are bare names only (no paths, no shells, no network tools).
// ---------------------------------------------------------------------------
const PKG_SUBS = ["test", "run", "lint", "build", "typecheck", "check", "t", "ci"];
const ALLOWED = {
    npm: { sub: PKG_SUBS },
    pnpm: { sub: PKG_SUBS },
    yarn: { sub: PKG_SUBS },
    bun: { sub: PKG_SUBS },
    node: { denyArgs: ["-e", "--eval", "-p", "--print", "--input-type"] },
    tsc: {},
    eslint: {},
    prettier: {},
    vitest: {},
    jest: {},
    pytest: {},
    ruff: {},
    mypy: {},
    cargo: { sub: ["test", "check", "build", "clippy", "fmt"] },
    go: { sub: ["test", "build", "vet"] },
    make: { sub: ["test", "build", "lint", "check"] },
    git: { sub: ["status", "diff", "log", "show"] },
    python: { py: ["pytest", "unittest", "mypy", "ruff"] },
    python3: { py: ["pytest", "unittest", "mypy", "ruff"] },
};

function validateCheck(chk) {
    const errs = [];
    const id = chk && chk.id ? chk.id : "(check)";
    if (!chk || typeof chk !== "object") return ["Check is not an object"];
    if (!chk.id || !chk.name || !chk.command) errs.push(`${id}: id, name and command are required`);
    const program = String(chk.command || "");
    const args = Array.isArray(chk.args) ? chk.args.map(String) : [];
    if (/[\\/\s]/.test(program)) {
        errs.push(`${id}: command must be a bare program name (got "${program}")`);
        return errs;
    }
    const rule = ALLOWED[program];
    if (!rule) {
        errs.push(`${id}: "${program}" is not on the allowlist (${Object.keys(ALLOWED).join(", ")})`);
        return errs;
    }
    if (rule.sub && !rule.sub.includes(args[0])) {
        errs.push(`${id}: "${program}" only allows subcommands: ${rule.sub.join(", ")}`);
    }
    if (rule.py && !(args[0] === "-m" && rule.py.includes(args[1]))) {
        errs.push(`${id}: "${program}" only allows "-m ${rule.py.join("|")}"`);
    }
    if (rule.denyArgs && args.some((a) => rule.denyArgs.includes(a))) {
        errs.push(`${id}: "${program}" arguments ${rule.denyArgs.join(" ")} are not allowed`);
    }
    if (chk.cwd !== undefined && chk.cwd !== "") {
        const cwd = String(chk.cwd);
        if (cwd.startsWith("/") || /^[A-Za-z]:/.test(cwd) || cwd.split("/").includes("..")) {
            errs.push(`${id}: check cwd must be a relative path inside the project (no "..")`);
        }
    }
    if (chk.timeoutSec !== undefined && !(Number(chk.timeoutSec) > 0)) {
        errs.push(`${id}: timeoutSec must be a positive number`);
    }
    return errs;
}

// ---------------------------------------------------------------------------
// Glob overlap: segment-wise intersection test, supports `**`, `*`, `?`.
// Conservative: when unsure, reports an overlap (safer for ownership checks).
// ---------------------------------------------------------------------------
function normalizeGlob(g) {
    let s = String(g).trim().replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+/g, "/");
    if (s.endsWith("/")) s += "**";
    return s;
}

function segToRegex(seg) {
    const body = seg
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, "[^/]*")
        .replace(/\?/g, "[^/]");
    return new RegExp(`^${body}$`);
}

function segOverlap(a, b) {
    if (a === b) return true;
    const wa = /[*?]/.test(a);
    const wb = /[*?]/.test(b);
    if (!wa && !wb) return false;
    if (!wa) return segToRegex(b).test(a);
    if (!wb) return segToRegex(a).test(b);
    const pre = (s) => s.slice(0, s.search(/[*?]/));
    const suf = (s) => s.slice(Math.max(s.lastIndexOf("*"), s.lastIndexOf("?")) + 1);
    const pa = pre(a), pb = pre(b), sa = suf(a), sb = suf(b);
    return (pa.startsWith(pb) || pb.startsWith(pa)) && (sa.endsWith(sb) || sb.endsWith(sa));
}

function pathOverlap(A, B) {
    if (A.length === 0 && B.length === 0) return true;
    if (A.length === 0) return B.every((s) => s === "**");
    if (B.length === 0) return A.every((s) => s === "**");
    if (A[0] === "**") return pathOverlap(A.slice(1), B) || pathOverlap(A, B.slice(1));
    if (B[0] === "**") return pathOverlap(A, B.slice(1)) || pathOverlap(A.slice(1), B);
    return segOverlap(A[0], B[0]) && pathOverlap(A.slice(1), B.slice(1));
}

function globsOverlap(a, b) {
    return pathOverlap(normalizeGlob(a).split("/"), normalizeGlob(b).split("/"));
}

function validGlob(g) {
    if (typeof g !== "string" || !g.trim()) return false;
    const s = normalizeGlob(g);
    return !s.startsWith("/") && !/^[A-Za-z]:/.test(s) && !s.split("/").includes("..");
}

function validateCharter(charter) {
    const errors = [];
    if (!charter || typeof charter !== "object") return ["Charter is missing"];
    if (!charter.title) errors.push("title is required");
    if (!charter.goal) errors.push("goal is required");
    if (!charter.cwd || !(String(charter.cwd).startsWith("/") || /^[A-Za-z]:[\\/]/.test(charter.cwd))) {
        errors.push("cwd must be the absolute project directory");
    }
    const experts = Array.isArray(charter.experts) ? charter.experts : [];
    const checks = Array.isArray(charter.checks) ? charter.checks : [];
    if (experts.length === 0) errors.push("at least one expert is required");
    if (checks.length === 0) errors.push("at least one canonical check is required (verification fails closed)");

    const ids = new Set();
    const byWave = {};
    for (const exp of experts) {
        if (!exp.id || ids.has(exp.id)) errors.push(`expert id missing or duplicated: ${exp.id}`);
        ids.add(exp.id);
        if (!Number.isInteger(exp.wave) || exp.wave < 1) errors.push(`${exp.id}: wave must be an integer >= 1`);
        const globs = Array.isArray(exp.writeGlobs) ? exp.writeGlobs : [];
        if (globs.length === 0) errors.push(`${exp.id}: writeGlobs required`);
        for (const g of globs) if (!validGlob(g)) errors.push(`${exp.id}: invalid glob "${g}"`);
        (byWave[exp.wave] = byWave[exp.wave] || []).push(exp);
    }
    for (const wave of Object.keys(byWave)) {
        const list = byWave[wave];
        for (let i = 0; i < list.length; i++) {
            for (let j = i + 1; j < list.length; j++) {
                for (const ga of list[i].writeGlobs || []) {
                    for (const gb of list[j].writeGlobs || []) {
                        if (validGlob(ga) && validGlob(gb) && globsOverlap(ga, gb)) {
                            errors.push(`Wave ${wave} collision: ${list[i].id} (${ga}) overlaps ${list[j].id} (${gb})`);
                        }
                    }
                }
            }
        }
    }
    const checkIds = new Set();
    for (const chk of checks) {
        if (chk && checkIds.has(chk.id)) errors.push(`duplicate check id: ${chk.id}`);
        if (chk) checkIds.add(chk.id);
        errors.push(...validateCheck(chk));
    }
    return errors;
}

function withTimeout(promise, ms) {
    if (typeof setTimeout !== "function") return promise;
    let t;
    const timer = new Promise((_, reject) => {
        t = setTimeout(() => reject(new Error(`timed out after ${Math.round(ms / 1000)}s`)), ms);
    });
    return Promise.race([promise, timer]).finally(() => {
        if (typeof clearTimeout === "function") clearTimeout(t);
    });
}

function tail(text) {
    const lines = String(text || "").split("\n");
    return lines.slice(-MAX_OUTPUT_LINES).join("\n").slice(-MAX_OUTPUT_CHARS);
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function createEngine({ Store, Process, Toast, changed }) {
    const charterStore = Store.Value("charter", EMPTY_CHARTER);
    const factoryStore = Store.Value("factory", EMPTY_FACTORY);
    const eventsStore = Store.Value("events", []);

    const state = { error: null, newSessionRequired: false, newSessionReason: "" };

    const getCharter = () => charterStore.Get() || EMPTY_CHARTER;
    const getFactory = () => factoryStore.Get() || EMPTY_FACTORY;
    const getEvents = () => {
        const e = eventsStore.Get();
        return Array.isArray(e) ? e : [];
    };

    function pushEvent(type, message) {
        const events = getEvents().concat([{ type, message: String(message), at: new Date().toLocaleTimeString() }]);
        eventsStore.Set(events.slice(-MAX_EVENTS));
        changed.Fire();
    }

    // idle | needs-approval | approved | running | verified | failed | new-session
    function getStatus() {
        if (state.newSessionRequired) return "new-session";
        const c = getCharter();
        if (!c.id) return "idle";
        if (!c.approved) return "needs-approval";
        const events = getEvents();
        const last = events[events.length - 1];
        if (!last) return "approved";
        if (last.type === "verify:passed") return "verified";
        if (last.type === "verify:failed") return "failed";
        if (/^(wave|expert|verify)/.test(last.type)) return "running";
        return "approved";
    }

    function toast(message, variant) {
        if (!Toast) return;
        if (variant === "error" && typeof Toast.Error === "function") Toast.Error(message);
        else if (typeof Toast.Success === "function") Toast.Success(message);
    }

    // Only the UI button calls this. The orchestrator has no tool that can approve.
    function approveCharter() {
        const c = getCharter();
        const errors = validateCharter(c);
        if (errors.length > 0) {
            state.error = errors.join("; ");
            changed.Fire();
            return;
        }
        state.error = null;
        charterStore.Set({ ...c, approved: true });
        pushEvent("charter:approved", `Approved "${c.title}" (${c.experts.length} experts). Orchestrator proceeds automatically.`);
        toast("MTOE Charter approved. The orchestrator will start the waves.", "success");
    }

    function revokeApproval() {
        charterStore.Set({ ...getCharter(), approved: false });
        pushEvent("charter:revoked", "Approval revoked. Orchestrator must stop and re-draft or wait for approval.");
    }

    function setCharter(draft, sessionId) {
        const prev = getCharter();
        const sid = sessionId || "";
        const prevEvents = getEvents();
        const prevCompleted = prevEvents.some((e) => e.type === "verify:passed");
        const reusingSession = Boolean(sid && prev.sessionId && prev.sessionId === sid && prevCompleted && prev.title !== (draft.title || ""));
        if (reusingSession) {
            state.newSessionRequired = true;
            state.newSessionReason = `Session already completed "${prev.title}". Start a fresh session or spawn an isolated run-orchestrator for "${draft.title || "next feature"}".`;
            pushEvent("session:new-required", state.newSessionReason);
            toast("MTOE: New session required for next feature", "error");
        } else {
            state.newSessionRequired = false;
            state.newSessionReason = "";
        }
        const next = {
            id: draft.id || `mtoe-${Date.now()}`,
            title: draft.title || "",
            goal: draft.goal || "",
            approved: false,
            maxIterations: Math.max(1, Number(draft.maxIterations) || 3),
            cwd: draft.cwd || "",
            sessionId: sid,
            experts: Array.isArray(draft.experts) ? draft.experts : [],
            checks: Array.isArray(draft.checks) ? draft.checks : [],
        };
        const errors = validateCharter(next);
        if (errors.length > 0) {
            state.error = errors.join("; ");
            changed.Fire();
            return { ok: false, errors };
        }
        state.error = null;
        charterStore.Set(next);
        eventsStore.Set([]); // new charter = new run
        pushEvent("charter:drafted", `Drafted "${next.title}" (${next.experts.length} experts). Awaiting user approval.`);
        return {
            ok: true,
            charter: next,
            newSessionRequired: state.newSessionRequired,
            newSessionReason: state.newSessionReason || undefined,
        };
    }

    // Lets the orchestrator block until the user approves, so nobody has to type "go".
    async function waitForApproval(timeoutSec) {
        // The host fails MCP calls after 30s, so one wait is capped at 25s; the orchestrator calls again.
        const limit = Math.min(Math.max(Number(timeoutSec) || 25, 1), 25) * 1000;
        const start = Date.now();
        if (typeof setTimeout !== "function") return { approved: getCharter().approved === true, waited: false };
        while (Date.now() - start < limit) {
            if (getCharter().approved === true) return { approved: true, waited: true };
            await sleep(500);
        }
        return { approved: getCharter().approved === true, waited: true, timedOut: true };
    }

    async function runCanonicalChecks() {
        const c = getCharter();
        if (!c.approved) {
            return { ok: false, error: "Hard gate: Charter is not approved. Call mtoe_wait_for_approval.", results: [] };
        }
        const errors = validateCharter(c);
        if (errors.length > 0) return { ok: false, error: errors.join("; "), results: [] };
        if (!Process || typeof Process.RunAsync !== "function") {
            return { ok: false, error: "Process service unavailable: verification fails closed.", results: [] };
        }

        const results = [];
        for (const chk of c.checks) {
            const cwd = chk.cwd ? `${String(c.cwd).replace(/\/+$/, "")}/${chk.cwd}` : c.cwd;
            const timeoutSec = Math.min(Number(chk.timeoutSec) || DEFAULT_TIMEOUT_SEC, MAX_TIMEOUT_SEC);
            try {
                const out = await withTimeout(
                    Process.RunAsync({
                        program: chk.command,
                        args: (chk.args || []).map(String),
                        cwd,
                        timeout: timeoutSec,
                    }),
                    (timeoutSec + 5) * 1000
                );
                const passed = Boolean(out && out.ok);
                const why = out && out.timedOut ? `timed out after ${timeoutSec}s` : out && out.error ? out.error : "";
                results.push({
                    id: chk.id,
                    name: chk.name,
                    passed,
                    exitCode: out && out.code !== undefined ? out.code : null,
                    output: tail(passed ? out.stdout || out.stderr : `${why}\n${out.stderr || ""}\n${out.stdout || ""}`) || (passed ? "(ok)" : "(no output)"),
                });
            } catch (err) {
                results.push({ id: chk.id, name: chk.name, passed: false, exitCode: null, output: err && err.message ? err.message : String(err) });
            }
        }
        const passed = results.length > 0 && results.every((r) => r.passed);
        pushEvent(
            passed ? "verify:passed" : "verify:failed",
            passed ? `Cold verification passed (${results.length} check(s))` : `Cold verification failed: ${results.filter((r) => !r.passed).map((r) => r.id).join(", ")}`
        );
        toast(passed ? "MTOE verification passed" : "MTOE verification failed", passed ? "success" : "error");
        return { ok: true, passed, results };
    }

    // Applies brake labels, dedupe and the rework cap to what the orchestrator reports.
    function updateFactory({ tickets, results }) {
        const f = getFactory();
        const skip = new Set(f.skipLabels || []);
        let nextTickets = f.tickets;
        if (Array.isArray(tickets)) {
            const seen = new Set();
            nextTickets = [];
            for (const t of tickets) {
                if (!t || t.id === undefined || seen.has(String(t.id))) continue;
                seen.add(String(t.id));
                const brake = (t.labels || []).find((l) => skip.has(l));
                nextTickets.push(brake ? { ...t, status: `skipped (brake: ${brake})` } : t);
            }
        }
        let nextResults = f.results;
        if (Array.isArray(results)) {
            const cap = f.maxReworkCycles || 3;
            nextResults = results.map((r) =>
                Number(r.cycle) > cap ? { ...r, outcome: "escalate", reason: `Rework cap (${cap}) exceeded. ${r.reason || ""}`.trim() } : r
            );
        }
        const next = { ...f, tickets: nextTickets, results: nextResults };
        factoryStore.Set(next);
        pushEvent("factory:updated", `Factory: ${next.tickets.length} tickets, ${next.results.length} results`);
        return next;
    }

    return {
        state,
        getCharter,
        getFactory,
        getEvents,
        getStatus,
        validateCharter,
        setCharter,
        approveCharter,
        revokeApproval,
        waitForApproval,
        pushEvent,
        runCanonicalChecks,
        updateFactory,
        globsOverlap,
    };
}

module.exports = { createEngine, globsOverlap, validateCharter, validateCheck };
