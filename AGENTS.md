# Pi setup repository

This repository is a personal Pi CLI configuration package.

## Repository layout

- `extensions/` — Pi TypeScript/JavaScript extensions.
- `skills/` — Agent Skills directories containing `SKILL.md`.
- `prompts/` — Markdown prompt templates exposed as slash commands.
- `themes/` — Pi theme JSON files.
- `agents/` — Optional subagent definitions or documentation for custom extensions. Pi has no built-in `agents/` resource directory; agents must be consumed by a compatible extension.
- `AGENTS.md` — Repository-specific instructions loaded by Pi while working in this repository.

## Package behavior

Keep this repository as a local Pi package. Resource discovery uses `package.json`'s `pi` manifest.

Security:

- Extensions execute with full user permissions; review every extension before installing or updating the package.
- Skills and prompts can instruct the model to run commands or modify files; review them before use.

Development:

- Prefer `SKILL.md` with lowercase, hyphenated skill names and a clear routing description.
- Use extension entry files or directories matching the paths declared in `package.json`.
- After changing resources, run `/reload` in an active Pi session.
