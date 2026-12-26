// Native Rune UI renderers for the self-contained Charter, Waves, and Factory tabs.

const ui = require("@opencode/ui");

function header(title, subtitle) {
    return ui.row({ key: `hdr-${title}`, w: "full", align: "center", justify: "between", gap: 8 }, [
        ui.col({ gap: 2 }, [
            ui.text(title, { size: 15, weight: "semibold", color: "text-strong" }),
            ui.text(subtitle, { size: 12, color: "text-weak" }),
        ]),
        ui.text("Orchestrator-driven", { size: 11, color: "text-success" }),
    ]);
}

function errorBanner(engine) {
    const items = [];
    if (engine.state.newSessionRequired) {
        items.push(
            ui.col({ pad: 10, gap: 4, fill: "bg-surface-raised", radius: 6 }, [
                ui.text("NEW SESSION REQUIRED", { size: 12, weight: "semibold", color: "text-warning" }),
                ui.text(engine.state.newSessionReason || "Start a fresh session for this feature to avoid context bloat.", { size: 12, color: "text-weak" }),
            ])
        );
    }
    if (engine.state.error) {
        items.push(
            ui.col({ pad: 10, gap: 4, fill: "bg-surface-raised", radius: 6 }, [
                ui.text("MTOE Gate / Validation Error", { size: 12, weight: "semibold", color: "text-critical" }),
                ui.text(engine.state.error, { size: 12, color: "text-weak" }),
            ])
        );
    }
    if (items.length === 0) return null;
    return items.length === 1 ? items[0] : ui.col({ gap: 8 }, items);
}

function renderCharter(view, engine) {
    const charter = engine.getCharter();
    if (!charter.id) {
        return ui.col({ w: "full", h: "full", minH: 0, scrollY: true, pad: 16, gap: 12 }, [
            header("MTOE Charter", "Hard approval gate & disjoint write ownership"),
            ui.text("No Charter yet. Ask the agent to run the mtoe skill; it will draft one here.", { size: 12, color: "text-weak" }),
        ]);
    }
    const experts = Array.isArray(charter.experts) ? charter.experts : [];
    const checks = Array.isArray(charter.checks) ? charter.checks : [];

    const children = [
        header("MTOE Charter", "Hard approval gate & disjoint write ownership"),
    ];
    const err = errorBanner(engine);
    if (err) children.push(err);

    children.push(
        ui.col({ pad: 12, gap: 8, fill: "bg-surface-raised", radius: 8 }, [
            ui.row({ w: "full", align: "center", justify: "between" }, [
                ui.text(charter.title || charter.id, { size: 14, weight: "semibold", color: "text-strong" }),
                ui.text(charter.approved ? "APPROVED" : "AWAITING APPROVAL", {
                    size: 11,
                    weight: "semibold",
                    color: charter.approved ? "text-success" : "text-warning",
                }),
            ]),
            ui.text(charter.goal || "", { size: 12, color: "text-weak" }),
            ui.row({ gap: 8 }, [
                ui.button({
                    key: "mtoe-approve-btn",
                    text: charter.approved ? "Reset Approval" : "Approve Charter",
                    size: "small",
                    onPress: view.Handler(() => {
                        if (charter.approved) engine.revokeApproval();
                        else engine.approveCharter();
                    }),
                }),
                ui.text(charter.approved ? "The orchestrator runs the waves automatically." : "Approving lets the orchestrator start immediately.", { size: 11, color: "text-weak" }),
            ]),
        ])
    );

    children.push(ui.text(`Experts (${experts.length})`, { size: 13, weight: "semibold", color: "text-strong" }));
    for (const exp of experts) {
        const globs = Array.isArray(exp.writeGlobs) ? exp.writeGlobs.join(", ") : "(read-only)";
        children.push(
            ui.col({ key: `exp-${exp.id}`, pad: 10, gap: 4, fill: "bg-surface-raised", radius: 6 }, [
                ui.row({ w: "full", justify: "between" }, [
                    ui.text(exp.id, { size: 12, weight: "semibold", color: "text-strong" }),
                    ui.text(`Wave ${exp.wave ?? 1}`, { size: 11, color: "text-weak" }),
                ]),
                ui.text(`Write globs: ${globs}`, { size: 11, color: "text-weak" }),
            ])
        );
    }

    if (checks.length > 0) {
        children.push(ui.text(`Canonical Checks (${checks.length})`, { size: 13, weight: "semibold", color: "text-strong" }));
        for (const chk of checks) {
            const cmd = [chk.command, ...(chk.args || [])].join(" ") + (chk.cwd ? `  (in ${chk.cwd})` : "");
            children.push(ui.text(`• ${chk.name}: ${cmd}`, { size: 12, color: "text-weak" }));
        }
    }

    return ui.col({ w: "full", h: "full", minH: 0, scrollY: true, pad: 16, gap: 12 }, children);
}

function renderWaves(view, engine) {
    const charter = engine.getCharter();
    const events = engine.getEvents().slice(-40);

    const children = [
        header("Wave Progress", "Wave 0 → Waves 1..N → Cold Verification Re-run"),
    ];
    const err = errorBanner(engine);
    if (err) children.push(err);

    children.push(
        ui.row({ gap: 8, align: "center" }, [
            ui.text(`Status: ${engine.getStatus()}`, { size: 12, weight: "semibold", color: "text-strong" }),
            ui.text(charter.approved ? "Gate: Open" : "Gate: Locked (approve in Charter tab)", {
                size: 12,
                color: charter.approved ? "text-success" : "text-warning",
            }),
        ])
    );

    children.push(ui.text(`Event Log (${events.length})`, { size: 13, weight: "semibold", color: "text-strong" }));
    if (events.length === 0) {
        children.push(ui.text("No events yet. Waves are reported by the orchestrator after you approve the Charter.", { size: 12, color: "text-weak" }));
    } else {
        for (let i = 0; i < events.length; i++) {
            const ev = events[i];
            children.push(ui.text(`[${ev.at}] [${ev.type}] ${ev.message}`, { key: `ev-${i}`, size: 11, color: "text-weak" }));
        }
    }

    return ui.col({ w: "full", h: "full", minH: 0, scrollY: true, pad: 16, gap: 12 }, children);
}

function renderFactory(view, engine) {
    const factory = engine.getFactory();
    const tickets = Array.isArray(factory.tickets) ? factory.tickets : [];
    const results = Array.isArray(factory.results) ? factory.results : [];

    const children = [
        header("MTOE Factory", "explore → implement → cold-review → rework (max 3 cycles)"),
    ];
    const err = errorBanner(engine);
    if (err) children.push(err);

    children.push(
        ui.text(`Tickets: ${tickets.length} (reported by the orchestrator)`, { size: 12, color: "text-weak" })
    );

    children.push(ui.text("Ticket Queue", { size: 13, weight: "semibold", color: "text-strong" }));
    for (const t of tickets) {
        const labels = Array.isArray(t.labels) && t.labels.length > 0 ? t.labels.join(", ") : "";
        children.push(
            ui.col({ key: `tkt-${t.id}`, pad: 10, gap: 4, fill: "bg-surface-raised", radius: 6 }, [
                ui.row({ w: "full", justify: "between" }, [
                    ui.text(`#${t.id} ${t.title}`, { size: 12, weight: "semibold", color: "text-strong" }),
                    ui.text(t.status || "open", { size: 11, color: "text-weak" }),
                ]),
                labels ? ui.text(`Labels: ${labels}`, { size: 11, color: "text-warning" }) : null,
            ].filter(Boolean))
        );
    }

    if (results.length > 0) {
        children.push(ui.text("Factory Runs", { size: 13, weight: "semibold", color: "text-strong" }));
        for (let i = 0; i < results.length; i++) {
            const r = results[i];
            children.push(
                ui.col({ key: `res-${i}`, pad: 10, gap: 4, fill: "bg-surface-raised", radius: 6 }, [
                    ui.row({ w: "full", justify: "between" }, [
                        ui.text(`Ticket #${r.ticketId}`, { size: 12, weight: "semibold", color: "text-strong" }),
                        ui.text(r.outcome, {
                            size: 11,
                            weight: "semibold",
                            color: r.outcome === "passed" ? "text-success" : "text-warning",
                        }),
                    ]),
                    r.reason ? ui.text(r.reason, { size: 11, color: "text-weak" }) : null,
                ].filter(Boolean))
            );
        }
    }

    return ui.col({ w: "full", h: "full", minH: 0, scrollY: true, pad: 16, gap: 12 }, children);
}

module.exports = { renderCharter, renderWaves, renderFactory };
