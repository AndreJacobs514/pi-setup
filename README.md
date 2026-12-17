# pi-setup

Personal configuration package for [Pi CLI](https://pi.dev).

## Install

Run this from the repository directory:

```bash
pi install .
```

Pi will load the package globally. Restart Pi or run `/reload` after resource changes.

## Plan mode

The package includes a plan-mode extension with these commands:

- `/plan [task]` — enter read-only planning and maintain `plan.md`
- `/permissions` — choose manual approval or autopilot
- `/manual` — require confirmation for potentially mutating actions
- `/autopilot` — allow tool calls without confirmation

After a plan is written, Pi asks the user to approve it and choose manual or autopilot implementation mode.

## Agent runner

Use `/agent` to search and select a Markdown agent definition from the package or the current project's `agents/` directory. Subsequent prompts in the current Pi session use that agent's instructions and retain the current tools and permission mode. Choose **Main agent** in the selector, or run `/agent clear`, to switch back. Run `/reload` after package changes.

## Footer

The package replaces Pi's built-in footer with a compact status bar. It shows the current directory, Git branch, and linked worktree (or `no worktree`) on the left, with the active provider/model and permissions mode on the right. When an agent is selected, its name replaces the `manual` or `autopilot` label. The model and `plan`, `manual`, `autopilot`, and agent labels use separate theme colors. On narrow terminals, the footer stacks into two rows and truncates long paths safely.

Worktree means a linked Git worktree; the repository's primary checkout displays `no worktree`. This replaces the built-in footer, so built-in-only indicators such as session statistics are not retained. Run `/reload` after package changes to apply the extension.

## Layout

```text
pi-setup/
├── package.json       # Package manifest and Pi resource paths
├── AGENTS.md          # Repository instructions loaded by Pi
├── extensions/        # TypeScript or JavaScript extensions
├── skills/            # Agent Skills; each skill has a SKILL.md
├── prompts/           # Markdown prompt templates (/commands)
├── themes/            # JSON themes
└── agents/            # Markdown agent-role definitions used by /agent
```

Pi's built-in global locations are `~/.pi/agent/extensions/`, `~/.pi/agent/skills/`, `~/.pi/agent/prompts/`, and `~/.pi/agent/AGENTS.md`. Installing this repository as a package exposes its resources from here instead of requiring direct symlinks or copies.

## Skill format

```text
skills/example/
└── SKILL.md
```

Start `SKILL.md` with frontmatter:

```markdown
---
name: example
description: Do the example task. Use when the user requests an example workflow.
---

# Example

Instructions for Pi.
```

## Notes

Pi does not currently define a built-in agents resource directory or manifest. This package's `/agent` extension discovers Markdown definitions from its `agents/` directory and the current project's `agents/` directory. These definitions switch the role/instructions used in the current session; they do not start an isolated worker. If you only need persistent repository instructions, use `AGENTS.md`.
