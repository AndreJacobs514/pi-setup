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

## Footer

The package replaces Pi's built-in footer with a compact status bar. It shows the current directory, Git branch, and linked worktree (or `no worktree`) on the left, with the active provider/model and permissions mode on the right. The model and `plan`, `manual`, and `autopilot` badges use separate theme colors. On narrow terminals, the footer stacks into two rows and truncates long paths safely.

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
└── agents/            # Optional custom subagent definitions (extension-defined)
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

Pi does not currently define a built-in `~/.pi/agent/agents/` resource directory or an agents manifest. The `agents/` directory here is intentionally reserved for subagent definitions consumed by a custom extension, such as a subagent package. If you only need persistent instructions, use `AGENTS.md`.
