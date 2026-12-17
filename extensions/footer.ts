import { execFile } from "node:child_process";
import * as os from "node:os";
import * as path from "node:path";

import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";

interface WorktreeInfo {
	label: string;
}

function runGit(args: string[], cwd: string): Promise<string> {
	return new Promise((resolve, reject) => {
		execFile(
			"git",
			args,
			{ cwd, encoding: "utf8", timeout: 1000, windowsHide: true },
			(error, stdout) => {
				if (error) {
					reject(error);
					return;
				}
				resolve(stdout.trim());
			},
		);
	});
}

async function getWorktreeInfo(cwd: string): Promise<WorktreeInfo> {
	try {
		const [topLevel, gitDirOutput, commonDirOutput] = await Promise.all([
			runGit(["rev-parse", "--show-toplevel"], cwd),
			runGit(["rev-parse", "--absolute-git-dir"], cwd),
			runGit(["rev-parse", "--git-common-dir"], cwd),
		]);
		const gitDir = path.resolve(cwd, gitDirOutput);
		const commonDir = path.resolve(cwd, commonDirOutput);
		if (gitDir === commonDir) return { label: "no worktree" };

		const rootName = path.basename(topLevel) || topLevel;
		return { label: `worktree ${rootName}` };
	} catch {
		return { label: "no worktree" };
	}
}

function displayDirectory(cwd: string): string {
	const home = os.homedir();
	if (cwd === home) return "~";
	if (cwd.startsWith(`${home}${path.sep}`)) return `~${cwd.slice(home.length)}`;
	return cwd;
}

function renderModel(ctx: ExtensionContext): string {
	if (!ctx.model) return "no model";
	return `${ctx.model.provider}/${ctx.model.id}`;
}

export default function footerExtension(pi: ExtensionAPI): void {
	let currentCwd = process.cwd();
	let modelLabel = "no model";
	let worktreeLabel = "no worktree";
	let worktreeRequest = 0;
	let requestRender = () => {};

	function refreshContext(ctx: ExtensionContext): void {
		currentCwd = ctx.cwd;
		modelLabel = renderModel(ctx);
		const request = ++worktreeRequest;
		void getWorktreeInfo(currentCwd).then((info) => {
			if (request !== worktreeRequest) return;
			worktreeLabel = info.label;
			requestRender();
		});
		requestRender();
	}

	pi.on("session_start", async (_event, ctx) => {
		if (ctx.mode !== "tui" || !ctx.hasUI) return;
		ctx.ui.setFooter((tui, theme, footerData) => {
			requestRender = () => tui.requestRender();
			const invalidate = () => tui.requestRender();
			const unsubscribe = footerData.onBranchChange(invalidate);

			return {
				dispose: unsubscribe,
				invalidate,
				render(width: number): string[] {
					const safeWidth = Math.max(1, width);
					const branch = footerData.getGitBranch();
					const branchLabel = branch ? `branch ${branch}` : "no branch";
					const directory = displayDirectory(currentCwd);
					const leftFixed = ` · ${branchLabel} · ${worktreeLabel}`;
					const left = theme.fg("text", directory) + theme.fg("dim", ` · ${branchLabel} · ${worktreeLabel}`);
					const model = theme.fg("mdLink", `model ${modelLabel}`);
					const agentStatus = footerData.getExtensionStatuses().get("agent-runner");
					const permission = agentStatus
						? theme.fg("customMessageLabel", agentStatus.toLowerCase())
						: footerData.getExtensionStatuses().get("permissions") ?? theme.fg("accent", "manual");
					const right = `${model} ${permission}`;
					const leftWidth = visibleWidth(left);
					const rightWidth = visibleWidth(right);

					if (leftWidth + rightWidth + 2 <= safeWidth) {
						const padding = " ".repeat(safeWidth - leftWidth - rightWidth);
						return [truncateToWidth(left + padding + right, safeWidth)];
					}

					// On narrow terminals, retain branch/worktree and move the right-side
					// badges to their own row; spend the remaining left-row width on cwd.
					const fixedWidth = visibleWidth(theme.fg("dim", leftFixed));
					const directoryWidth = Math.max(1, safeWidth - fixedWidth);
					const compactLeft = truncateToWidth(theme.fg("text", directory), directoryWidth)
						+ theme.fg("dim", leftFixed);
					const badgeWidth = visibleWidth(permission);
					const modelWidth = Math.max(0, safeWidth - badgeWidth - 1);
					const compactModel = truncateToWidth(model, modelWidth);
					const compactRight = modelWidth > 0
						? `${compactModel} ${permission}`
						: truncateToWidth(permission || model, safeWidth);
					const rightPadding = " ".repeat(Math.max(0, safeWidth - visibleWidth(compactRight)));
					return [
						truncateToWidth(compactLeft, safeWidth),
						truncateToWidth(rightPadding + compactRight, safeWidth),
					];
				},
			};
		});
		refreshContext(ctx);
	});

	pi.on("model_select", async (event, _ctx) => {
		modelLabel = `${event.model.provider}/${event.model.id}`;
		requestRender();
	});
}
