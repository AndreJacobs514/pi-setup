import { readdir, readFile } from "node:fs/promises";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { DynamicBorder } from "@earendil-works/pi-coding-agent";
import { Container, fuzzyFilter, Input, SelectList, Text, type SelectItem } from "@earendil-works/pi-tui";

interface AgentDefinition {
	id: string;
	title: string;
	description: string;
	instructions: string;
	filePath: string;
}

interface AgentSelectionState {
	id: string | null;
}

const MAIN_AGENT_ID = "__main_agent__";
const packageAgentsDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "agents");

async function readAgentsFrom(directory: string): Promise<AgentDefinition[]> {
	try {
		const entries = await readdir(directory, { withFileTypes: true });
		const markdownFiles = entries
			.filter((entry) => entry.isFile() && entry.name.endsWith(".md") && entry.name.toLowerCase() !== "readme.md")
			.sort((left, right) => left.name.localeCompare(right.name));

		return await Promise.all(markdownFiles.map(async (entry) => {
			const filePath = path.join(directory, entry.name);
			const instructions = await readFile(filePath, "utf8");
			const id = path.basename(entry.name, ".md");
			const title = instructions.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? id;
			const description = instructions
				.split(/\n\s*\n/)
				.map((section) => section.trim())
				.find((section) => section && !section.startsWith("#") && !section.startsWith("```")) ?? id;
			return { id, title, description, instructions, filePath };
		}));
	} catch (error) {
		if (isMissingDirectory(error)) return [];
		throw error;
	}
}

function isMissingDirectory(error: unknown): boolean {
	return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

async function discoverAgents(cwd: string): Promise<AgentDefinition[]> {
	const projectAgents = await readAgentsFrom(path.join(cwd, "agents"));
	const packageAgents = await readAgentsFrom(packageAgentsDirectory);
	const byId = new Map<string, AgentDefinition>();

	// Project definitions take precedence over package definitions with the same filename.
	for (const agent of [...projectAgents, ...packageAgents]) {
		if (!byId.has(agent.id)) byId.set(agent.id, agent);
	}

	return [...byId.values()];
}

function showAgentSelector(
	ctx: ExtensionContext,
	agents: AgentDefinition[],
	activeAgent: AgentDefinition | undefined,
): Promise<string | null> {
	const items: SelectItem[] = [
		{
			value: MAIN_AGENT_ID,
			label: activeAgent ? "Main agent" : "Main agent (active)",
			description: activeAgent ? "Switch back to the default assistant" : "Currently selected",
		},
		...agents.map((agent) => ({
			value: agent.id,
			label: agent.id === activeAgent?.id ? `${agent.title} (active)` : agent.title,
			description: agent.id === activeAgent?.id ? `Currently selected · ${agent.description}` : agent.description,
		})),
	];

	return ctx.ui.custom<string | null>((tui, theme, keybindings, done) => {
		const search = new Input({ placeholder: "Type to search agents..." });
		const container = new Container();
		container.addChild(new DynamicBorder((text) => theme.fg("accent", text)));
		container.addChild(new Text(theme.fg("accent", theme.bold("Select Agent"))));
		container.addChild(new Text(theme.fg("dim", "Search by agent name, id, or description")));
		container.addChild(search);

		function makeList(query: string): SelectList {
			const matches = query.trim()
				? fuzzyFilter(items, query.trim(), (item) => `${item.label} ${item.value} ${item.description ?? ""}`)
				: items;
			const list = new SelectList(matches, Math.max(1, Math.min(matches.length, 8)), {
				selectedPrefix: (text) => theme.fg("accent", text),
				selectedText: (text) => theme.fg("accent", text),
				description: (text) => theme.fg("muted", text),
				scrollInfo: (text) => theme.fg("dim", text),
				noMatch: (text) => theme.fg("warning", text),
			});
			list.onSelect = (item) => done(item.value);
			list.onCancel = () => done(null);
			if (!query && activeAgent) {
				const selectedIndex = matches.findIndex((item) => item.value === activeAgent.id);
				if (selectedIndex >= 0) list.setSelectedIndex(selectedIndex);
			}
			return list;
		}

		let selectList = makeList("");
		const listComponent = {
			render(width: number): string[] {
				return selectList.render(width);
			},
			invalidate(): void {
				selectList.invalidate();
			},
		};
		container.addChild(listComponent);
		container.addChild(new Text(theme.fg("dim", "↑↓ navigate • enter select • type to search • esc cancel")));
		container.addChild(new DynamicBorder((text) => theme.fg("accent", text)));

		let focused = false;
		return {
			get focused() {
				return focused;
			},
			set focused(value: boolean) {
				focused = value;
				search.focused = value;
			},
			capturesViewportInput: true,
			render(width: number): string[] {
				return container.render(width);
			},
			invalidate(): void {
				container.invalidate();
			},
			handleInput(data: string): void {
				const isListKey = ([
					"tui.select.up",
					"tui.select.down",
					"tui.select.pageUp",
					"tui.select.pageDown",
					"tui.select.confirm",
					"tui.select.cancel",
				] as const).some((key) => keybindings.matches(data, key));

				if (isListKey) {
					selectList.handleInput(data);
				} else {
					search.handleInput(data);
					selectList = makeList(search.getValue());
				}
				container.invalidate();
				tui.requestRender();
			},
		};
	}, { blocked: { kind: "question", message: "Choose an agent" } });
}

export default function agentRunnerExtension(pi: ExtensionAPI): void {
	let availableAgents: AgentDefinition[] = [];
	let activeAgent: AgentDefinition | undefined;

	function updateStatus(ctx: ExtensionContext): void {
		ctx.ui.setStatus("agent-runner", activeAgent?.title);
	}

	function persistSelection(): void {
		pi.appendEntry<AgentSelectionState>("agent-selection", { id: activeAgent?.id ?? null });
	}

	async function refreshAgents(ctx: ExtensionContext): Promise<void> {
		availableAgents = await discoverAgents(ctx.cwd);
	}

	function restoreSelection(ctx: ExtensionContext): void {
		const selectionEntry = ctx.sessionManager.getEntries()
			.filter((entry: { type: string; customType?: string }) => entry.type === "custom" && entry.customType === "agent-selection")
			.pop() as { data?: AgentSelectionState } | undefined;
		const selectedId = selectionEntry?.data?.id;
		activeAgent = typeof selectedId === "string"
			? availableAgents.find((agent) => agent.id === selectedId)
			: undefined;
		updateStatus(ctx);
	}

	pi.on("before_agent_start", async (event) => {
		if (!activeAgent) return;
		return {
			systemPrompt: `${event.systemPrompt}\n\n## Active Agent: ${activeAgent.title}\n\n${activeAgent.instructions}\n\nApply this agent's role and instructions to each prompt until the user switches back to the main agent or selects another agent.`,
		};
	});

	pi.on("session_start", async (_event, ctx) => {
		try {
			await refreshAgents(ctx);
			restoreSelection(ctx);
		} catch (error) {
			ctx.ui.notify(`Could not load agent definitions: ${String(error)}`, "error");
		}
	});

	pi.on("session_tree", async (_event, ctx) => {
		restoreSelection(ctx);
	});

	pi.registerCommand("agent", {
		description: "Search and select an agent for subsequent prompts",
		handler: async (args, ctx) => {
			if (ctx.mode !== "tui") {
				ctx.ui.notify("/agent requires Pi's interactive TUI.", "warning");
				return;
			}

			try {
				await refreshAgents(ctx);
			} catch (error) {
				ctx.ui.notify(`Could not load agent definitions: ${String(error)}`, "error");
				return;
			}

			const selection = args.trim() === "clear"
				? MAIN_AGENT_ID
				: await showAgentSelector(ctx, availableAgents, activeAgent);
			if (selection === null) return;

			activeAgent = selection === MAIN_AGENT_ID
				? undefined
				: availableAgents.find((agent) => agent.id === selection);
			persistSelection();
			updateStatus(ctx);
			ctx.ui.notify(
				activeAgent ? `Agent selected: ${activeAgent.title}. Subsequent prompts will use this agent.` : "Switched back to the main agent.",
				"info",
			);
		},
	});
}
