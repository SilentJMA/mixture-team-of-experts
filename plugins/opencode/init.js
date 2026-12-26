// Self-contained built-in MTOE plugin for OpenCode (Rune):
// Adds Charter approval, Wave progress, and Factory tabs on top of OpenCode's chat & diff views.

const plugin = require("@opencode/plugin");
const { createEngine } = require("./engine.js");
const panels = require("./panels.js");

const PANEL_CHARTER = "charter";
const PANEL_WAVES = "waves";
const PANEL_FACTORY = "factory";

module.exports = plugin.defineWindow((ctx) => {
    const Layout = ctx.GetService("Layout");
    const Store = ctx.GetService("Store");
    const Process = ctx.GetService("Process");
    const Toast = ctx.GetService("Toast");
    const Theme = ctx.GetService("Theme");
    const changed = ctx.CreateSignal();

    const engine = createEngine({ Store, Process, Toast, changed });

    // 1. Charter Approval tab
    ctx.AddPanel({
        id: PANEL_CHARTER,
        title: "Charter",
        description: "MTOE Charter approval gate & disjoint write globs",
        icon: "review",
        order: 12,
        render(view, props) {
            const c = engine.getCharter();
            const ver = `${changed.Version()}:${c.approved}:${Theme.Current().id}:${props.sessionId}`;
            return view.Memo(`mtoe-charter-${props.sessionId}`, ver, () => panels.renderCharter(view, engine));
        },
    });

    // 2. Wave Progress tab
    ctx.AddPanel({
        id: PANEL_WAVES,
        title: "Waves",
        description: "MTOE Wave 0..N execution & cold verification progress",
        icon: "info",
        order: 13,
        render(view, props) {
            const ver = `${changed.Version()}:${engine.getEvents().length}:${Theme.Current().id}:${props.sessionId}`;
            return view.Memo(`mtoe-waves-${props.sessionId}`, ver, () => panels.renderWaves(view, engine));
        },
    });

    // 3. Factory tab
    ctx.AddPanel({
        id: PANEL_FACTORY,
        title: "Factory",
        description: "MTOE Factory ticket queue (explore → implement → cold-review → rework)",
        icon: "terminal",
        order: 14,
        render(view, props) {
            const f = engine.getFactory();
            const ver = `${changed.Version()}:${(f.tickets || []).length}:${(f.results || []).length}:${Theme.Current().id}:${props.sessionId}`;
            return view.Memo(`mtoe-factory-${props.sessionId}`, ver, () => panels.renderFactory(view, engine));
        },
    });

    // Session side-panel `+` menu entries right next to Review & Terminal
    ctx.AddMenuItem({
        menu: "session.panel",
        id: "open-charter",
        title: "MTOE Charter",
        order: 12,
        icon: "review",
        run: () => Layout.OpenPanel(PANEL_CHARTER),
    });
    ctx.AddMenuItem({
        menu: "session.panel",
        id: "open-waves",
        title: "MTOE Waves",
        order: 13,
        icon: "info",
        run: () => Layout.OpenPanel(PANEL_WAVES),
    });
    ctx.AddMenuItem({
        menu: "session.panel",
        id: "open-factory",
        title: "MTOE Factory",
        order: 14,
        icon: "terminal",
        run: () => Layout.OpenPanel(PANEL_FACTORY),
    });

    // Slash commands & command palette entries
    ctx.AddCommand({
        id: "open-charter",
        title: "MTOE: Open Charter Approval",
        group: "View",
        section: "session",
        slash: { name: "mtoe-charter" },
        requiresSession: true,
        run: () => Layout.OpenPanel(PANEL_CHARTER),
    });
    ctx.AddCommand({
        id: "open-waves",
        title: "MTOE: Open Wave Progress",
        group: "View",
        section: "session",
        slash: { name: "mtoe-waves" },
        requiresSession: true,
        run: () => Layout.OpenPanel(PANEL_WAVES),
    });
    ctx.AddCommand({
        id: "open-factory",
        title: "MTOE: Open Factory Queue",
        group: "View",
        section: "session",
        slash: { name: "mtoe-factory" },
        requiresSession: true,
        run: () => Layout.OpenPanel(PANEL_FACTORY),
    });

    // Live status pill above OpenCode's chat composer
    ctx.AddComposerPill({
        id: "mtoe-status",
        show(props) {
            const status = engine.getStatus();
            if (status === "idle") return null;
            const labels = {
                "needs-approval": "MTOE: Needs Approval",
                approved: "MTOE: Approved",
                running: "MTOE: Running",
                verified: "MTOE: Verified",
                failed: "MTOE: Verification Failed",
                "new-session": "MTOE: New Session Required",
            };
            return {
                label: labels[status],
                icon: "review",
            };
        },
        run(props) {
            const target = engine.getStatus() === "needs-approval" ? PANEL_CHARTER : PANEL_WAVES;
            Layout.OpenPanel(target, { sessionId: props.sessionId });
        },
    });

    // MCP tools so OpenCode's AI Orchestrator drives the MTOE tabs automatically
    ctx.AddMcpTool({
        name: "mtoe_set_charter",
        description: "Draft the MTOE Charter and open the Charter tab. Requires absolute project cwd, experts with disjoint writeGlobs per wave, and allowlisted canonical checks. Cannot approve. Next call mtoe_wait_for_approval; once approved, proceed immediately with the waves without asking the user again.",
        inputSchema: {
            type: "object",
            properties: {
                title: { type: "string" },
                goal: { type: "string" },
                maxIterations: { type: "integer", minimum: 1 },
                cwd: { type: "string", description: "Absolute project directory" },
                experts: {
                    type: "array",
                    items: {
                        type: "object",
                        properties: {
                            id: { type: "string" },
                            wave: { type: "integer", minimum: 1 },
                            writeGlobs: { type: "array", items: { type: "string" } },
                        },
                        required: ["id", "wave", "writeGlobs"],
                    },
                },
                checks: {
                    type: "array",
                    items: {
                        type: "object",
                        properties: {
                            id: { type: "string" },
                            name: { type: "string" },
                            command: { type: "string" },
                            args: { type: "array", items: { type: "string" } },
                            cwd: { type: "string", description: "Relative subdirectory of the project" },
                            timeoutSec: { type: "number" },
                        },
                        required: ["id", "name", "command"],
                    },
                },
            },
            required: ["title", "goal", "cwd", "experts", "checks"],
        },
        call(args, context) {
            const res = engine.setCharter(args, context && context.sessionId);
            Layout.OpenPanel(PANEL_CHARTER);
            if (!res.ok) return res;
            if (res.newSessionRequired) {
                return { ...res, next: "NEW SESSION REQUIRED: Spawn a fresh run-orchestrator subagent or stop and emit a handoff prompt for a new session." };
            }
            return { ...res, next: "Call mtoe_wait_for_approval, then run the waves automatically once approved." };
        },
    });

    ctx.AddMcpTool({
        name: "mtoe_wait_for_approval",
        description: "Wait up to 25s for the user to approve the Charter in the Charter tab (the host cuts MCP calls at 30s). If approved, start Wave 0 immediately and do not ask the user to confirm. If timedOut, call it again (repeat while the user is reviewing).",
        inputSchema: { type: "object", properties: { timeoutSec: { type: "integer", minimum: 1, maximum: 25 } } },
        async call(args) {
            return await engine.waitForApproval(args && args.timeoutSec);
        },
    });

    ctx.AddMcpTool({
        name: "mtoe_get_charter",
        description: "Read the current MTOE Charter and check whether the user has approved it in the Charter tab.",
        inputSchema: { type: "object", properties: {} },
        call(_args, context) {
            const c = engine.getCharter();
            const sid = context && context.sessionId;
            const prevCompleted = engine.getEvents().some((e) => e.type === "verify:passed");
            const newSessionRequired = Boolean(engine.state.newSessionRequired || (sid && c.sessionId === sid && prevCompleted));
            return {
                approved: Boolean(c.approved),
                newSessionRequired,
                newSessionReason: engine.state.newSessionReason || (newSessionRequired ? "Prior feature already verified in this session; start a fresh session or spawn a fresh run-orchestrator." : ""),
                charter: c,
            };
        },
    });

    ctx.AddMcpTool({
        name: "mtoe_log_wave",
        description: "Stream a Wave 0..N or expert progress event into the MTOE Waves tab and open it.",
        inputSchema: {
            type: "object",
            properties: {
                type: { type: "string", description: "e.g. wave:0, wave:1, expert:done, verify:cold" },
                message: { type: "string" },
                openPanel: { type: "boolean" },
            },
            required: ["type", "message"],
        },
        call(args) {
            if (!engine.getCharter().approved) {
                return { ok: false, error: "Hard gate: Charter is not approved." };
            }
            engine.pushEvent(args.type, args.message);
            if (args.openPanel !== false) {
                Layout.OpenPanel(PANEL_WAVES);
            }
            return { ok: true, count: engine.getEvents().length };
        },
    });

    ctx.AddMcpTool({
        name: "mtoe_run_checks",
        description: "Run the approved Charter's allowlisted canonical checks (cold verification) in the Charter cwd with timeouts. Fails closed: refuses if the Charter is not approved.",
        inputSchema: { type: "object", properties: {} },
        async call() {
            return await engine.runCanonicalChecks();
        },
    });

    ctx.AddMcpTool({
        name: "mtoe_factory_update",
        description: "Report real ticket queue and explore → implement → cold-review → rework results to the Factory tab. Brake labels, dedupe and the rework cap are applied. The plugin never runs tickets itself.",
        inputSchema: {
            type: "object",
            properties: {
                tickets: { type: "array", items: { type: "object" } },
                results: { type: "array", items: { type: "object" } },
                openPanel: { type: "boolean" },
            },
        },
        call(args) {
            const next = engine.updateFactory(args);
            if (args.openPanel !== false) {
                Layout.OpenPanel(PANEL_FACTORY);
            }
            return { ok: true, tickets: next.tickets.length, results: next.results.length };
        },
    });
});
