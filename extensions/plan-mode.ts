import * as fs from "node:fs";
import * as path from "node:path";

import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

type Phase = "normal" | "planning" | "implementation";
type PermissionMode = "manual" | "autopilot";

interface PlanState {
	phase: Phase;
	permissionMode: PermissionMode;
	awaitingApproval: boolean;
	planPrompted: boolean;
	toolsBeforePlan?: string[];
}

const READ_ONLY_TOOLS = new Set(["read", "grep", "find", "ls"]);
const INITIAL_PLAN_TEMPLATE = `# Implementation Plan

## Status
Awaiting approval.

## Objective
Describe the requested change.

## Files Likely to Change
- [ ] 

## Implementation Steps
1. 

## Validation
- [ ] 

## Risks / Follow-ups
- 
`;

export default function planModeExtension(pi: ExtensionAPI): void {
	let phase: Phase = "normal";
	let permissionMode: PermissionMode = "manual";
	let awaitingApproval = false;
	let planPrompted = false;
	let toolsBeforePlan: string[] | undefined;

	const planPath = path.join(process.cwd(), "plan.md");

	function unique(names: string[]): string[] {
		return [...new Set(names)];
	}

	function updateStatus(ctx: ExtensionContext): void {
		if (phase === "planning") {
			ctx.ui.setStatus("permissions", ctx.ui.theme.fg("warning", "⏸ plan"));
		} else if (phase === "implementation") {
			if (permissionMode === "autopilot") {
				ctx.ui.setStatus("permissions", ctx.ui.theme.fg("success", "⚡ autopilot"));
			} else {
				ctx.ui.setStatus("permissions", ctx.ui.theme.fg("accent", "✓ manual approvals"));
			}
		} else if (permissionMode === "autopilot") {
			ctx.ui.setStatus("permissions", ctx.ui.theme.fg("success", "⚡ autopilot"));
		} else {
			ctx.ui.setStatus("permissions", ctx.ui.theme.fg("muted", "✓ manual approvals"));
		}
	}

	function persistState(): void {
		pi.appendEntry("plan-mode-permissions", {
			phase,
			permissionMode,
			awaitingApproval,
			planPrompted,
			toolsBeforePlan,
		} satisfies PlanState);
	}

	function enterPlanMode(ctx: ExtensionContext): void {
		if (toolsBeforePlan === undefined) toolsBeforePlan = pi.getActiveTools();
		phase = "planning";
		awaitingApproval = false;
		planPrompted = false;

		if (!fs.existsSync(planPath)) {
			fs.writeFileSync(planPath, INITIAL_PLAN_TEMPLATE, "utf8");
		}

		const planningTools = unique([
			...toolsBeforePlan.filter((name) => name !== "edit" && name !== "write"),
			"read",
			"bash",
			"grep",
			"find",
			"ls",
			"edit",
			"write",
		]);
		pi.setActiveTools(planningTools);
		updateStatus(ctx);
		persistState();
		ctx.ui.notify(`Plan mode enabled. Write/read the plan at ${planPath}`, "info");
	}

	function leavePlanMode(ctx: ExtensionContext, restoreTools = true): void {
		phase = "normal";
		awaitingApproval = false;
		planPrompted = false;
		if (restoreTools) {
			pi.setActiveTools(toolsBeforePlan ?? pi.getActiveTools());
		}
		toolsBeforePlan = undefined;
		updateStatus(ctx);
		persistState();
	}

	function isPlanFile(input: unknown): boolean {
		if (!input || typeof input !== "object") return false;
		const candidate = (input as { path?: unknown }).path;
		if (typeof candidate !== "string") return false;
		return path.resolve(process.cwd(), candidate) === planPath;
	}

	function isReadOnlyBash(command: string): boolean {
		const trimmed = command.trim();
		if (!trimmed) return false;
		if (/[;&|<>`]/.test(trimmed) || /\$\(/.test(trimmed)) return false;

		const parts = trimmed.split(/\s+/);
		const first = (parts[0] ?? "").toLowerCase();
		const allowed = new Set([
			"cat", "head", "tail", "less", "more", "grep", "find", "ls", "pwd", "wc",
			"sort", "uniq", "diff", "file", "stat", "du", "df", "tree", "which",
			"whereis", "type", "env", "printenv", "uname", "whoami", "id", "date",
			"cal", "uptime", "ps", "top", "free", "rg", "fd", "jq", "awk", "curl", "wget",
			"git", "npm", "yarn", "pnpm", "node", "python", "python3",
		]);
		if (!allowed.has(first)) return false;

		if (first === "git") {
			const sub = (parts[1] ?? "").toLowerCase();
			return ["status", "log", "diff", "show", "branch", "remote", "ls-files", "config"].includes(sub);
		}
		if (["npm", "yarn", "pnpm"].includes(first)) {
			const sub = (parts[1] ?? "").toLowerCase();
			return ["list", "ls", "view", "info", "search", "outdated", "audit", "why"].includes(sub);
		}
		if (first === "node" || first === "python" || first === "python3") {
			return parts.slice(1).every((p) => p === "--version" || p === "-V");
		}
		if (first === "wget") return parts.includes("-O") && parts.includes("-");
		return true;
	}

	function planHasContent(): boolean {
		if (!fs.existsSync(planPath)) return false;
		const content = fs.readFileSync(planPath, "utf8").trim();
		if (!content || content === INITIAL_PLAN_TEMPLATE.trim()) return false;
		return content.includes("## Implementation Steps") || content.includes("## Status");
	}

	pi.registerCommand("plan", {
		description: "Enter read-only planning mode and create plan.md",
		handler: async (args, ctx) => {
			enterPlanMode(ctx);
			const instruction = args.trim()
				? `Create or update ${planPath} with a detailed implementation plan for: ${args.trim()}. Do not implement it yet.`
				: `Create or update ${planPath} with a detailed implementation plan. Do not implement it yet.`;
			pi.sendUserMessage(instruction, { triggerTurn: true, deliverAs: "followUp" });
		},
	});

	pi.registerCommand("autopilot", {
		description: "Allow all tool calls without per-action approval",
		handler: async (_args, ctx) => {
			permissionMode = "autopilot";
			ctx.ui.notify("Autopilot enabled: tool calls will not require confirmation.", "warning");
			updateStatus(ctx);
			persistState();
		},
	});

	pi.registerCommand("manual", {
		description: "Require approval for mutating tool calls",
		handler: async (_args, ctx) => {
			permissionMode = "manual";
			ctx.ui.notify("Manual approval enabled for mutating tool calls.", "info");
			updateStatus(ctx);
			persistState();
		},
	});

	pi.registerCommand("permissions", {
		description: "Choose manual approval or autopilot mode",
		handler: async (_args, ctx) => {
			const choice = await ctx.ui.select("Tool permissions", [
				"Manual approval - confirm mutating actions",
				"Autopilot - allow all tool calls",
			]);
			if (choice?.startsWith("Manual")) permissionMode = "manual";
			if (choice?.startsWith("Autopilot")) permissionMode = "autopilot";
			updateStatus(ctx);
			persistState();
			ctx.ui.notify(choice ? `Permissions: ${permissionMode}` : "Permissions unchanged", "info");
		},
	});

	pi.on("before_agent_start", async (event) => {
		if (event.messageType !== "user") return;
		if (phase === "planning") {
			return {
				message: {
					customType: "plan-mode-context",
					content: `[PLAN MODE ACTIVE]
You are in read-only planning mode.

The implementation plan must be maintained in: ${planPath}

Rules:
- Investigate using read-only tools and read-only bash commands.
- Edit or write only ${planPath}; do not modify any other project file.
- Do not run installations or make implementation changes.
- Keep the plan detailed and actionable, with objective, files, steps, validation, and risks.
- End with: "Plan is ready for your approval."`,
					display: false,
				},
			};
		}
		if (phase === "implementation") {
			return {
				message: {
					customType: "plan-execution-context",
					content: `[IMPLEMENTING APPROVED PLAN]
Implementation plan: ${planPath}
Permission mode: ${permissionMode}

Implement the approved plan exactly. Update plan.md status/checkboxes only if the plan changes, and report validation results.`,
					display: false,
				},
			};
		}
	});

	pi.on("tool_call", async (event, ctx) => {
		if (phase === "planning") {
			if (event.toolName === "edit" || event.toolName === "write") {
				if (!isPlanFile(event.input)) {
					return { block: true, reason: `Plan mode: only ${planPath} may be written. Use /plan to finish planning first.` };
				}
				return;
			}
			if (event.toolName === "bash") {
				const command = typeof event.input.command === "string" ? event.input.command : "";
				if (!isReadOnlyBash(command)) {
					return { block: true, reason: `Plan mode: blocked because bash command is not read-only: ${command}` };
				}
				return;
			}
			if (!READ_ONLY_TOOLS.has(event.toolName) && event.toolName !== "questionnaire") {
				return { block: true, reason: `Plan mode: tool "${event.toolName}" is blocked until the plan is approved.` };
			}
			return;
		}

		if (permissionMode === "autopilot") return;
		if (READ_ONLY_TOOLS.has(event.toolName)) return;
		if (!ctx.hasUI) {
			return { block: true, reason: "Manual approval mode requires interactive UI confirmation." };
		}

		const approved = await ctx.ui.confirm(
			"Allow tool call?",
			`Manual approval required for "${event.toolName}".\n\n${JSON.stringify(event.input, null, 2)}`,
		);
		if (!approved) {
			return { block: true, reason: "Blocked: user did not approve this tool call in manual mode." };
		}
	});

	pi.on("agent_end", async (_event, ctx) => {
		if (phase !== "planning" || awaitingApproval || planPrompted || !ctx.hasUI) return;
		if (!planHasContent()) return;

		planPrompted = true;
		awaitingApproval = true;
		persistState();

		const choice = await ctx.ui.select(`Approve plan.md and begin implementation?`, [
			"Approve and use manual approval",
			"Approve and use autopilot (allow all)",
			"Revise the plan",
			"Cancel plan mode",
		]);

		if (choice === "Approve and use manual approval") {
			phase = "implementation";
			permissionMode = "manual";
			awaitingApproval = false;
			planPrompted = false;
			pi.setActiveTools(toolsBeforePlan ?? pi.getActiveTools());
			toolsBeforePlan = undefined;
			updateStatus(ctx);
			persistState();
			ctx.ui.notify("Plan approved. Manual approval mode enabled.", "info");
			pi.sendUserMessage(`Implement the approved plan in ${planPath}. Follow it step by step and stop if requirements become unclear.`, {
				triggerTurn: true,
				deliverAs: "followUp",
			});
		} else if (choice === "Approve and use autopilot (allow all)") {
			phase = "implementation";
			permissionMode = "autopilot";
			awaitingApproval = false;
			planPrompted = false;
			pi.setActiveTools(toolsBeforePlan ?? pi.getActiveTools());
			toolsBeforePlan = undefined;
			updateStatus(ctx);
			persistState();
			ctx.ui.notify("Plan approved. Autopilot enabled.", "warning");
			pi.sendUserMessage(`Implement the approved plan in ${planPath}. Follow it step by step and stop if requirements become unclear.`, {
				triggerTurn: true,
				deliverAs: "followUp",
			});
		} else if (choice === "Revise the plan") {
			awaitingApproval = false;
			planPrompted = false;
			persistState();
			ctx.ui.notify("Planning resumed. Ask for plan revisions.", "info");
		} else {
			leavePlanMode(ctx);
			ctx.ui.notify("Plan cancelled. No implementation started.", "info");
		}
	});

	pi.on("session_start", async (_event, ctx) => {
		const entries = ctx.sessionManager.getEntries();
		const stateEntry = entries
			.filter((entry: { type: string; customType?: string }) => entry.type === "custom" && entry.customType === "plan-mode-permissions")
			.pop() as { data?: PlanState } | undefined;

		if (stateEntry?.data) {
			phase = stateEntry.data.phase ?? "normal";
			permissionMode = stateEntry.data.permissionMode ?? "manual";
			awaitingApproval = stateEntry.data.awaitingApproval ?? false;
			planPrompted = stateEntry.data.planPrompted ?? false;
			toolsBeforePlan = stateEntry.data.toolsBeforePlan;
		}

		if (phase === "planning") {
			if (toolsBeforePlan === undefined) toolsBeforePlan = pi.getActiveTools();
			pi.setActiveTools(unique(["read", "bash", "grep", "find", "ls", "edit", "write"]));
		}
		updateStatus(ctx);
	});
}
