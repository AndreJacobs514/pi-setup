# Pi setup repository instructions

This repository is a local Pi CLI configuration package.

## Development principle: functional, testable code

Prefer functional programming where it improves correctness and clarity. Apply these principles consistently, especially to new TypeScript and JavaScript code:

- Prefer small, deterministic functions with explicit inputs and outputs.
- Separate pure logic from side effects. Keep I/O, process state, UI, clocks, randomness, and filesystem access at clear boundaries.
- Represent state and domain rules with data and typed discriminated unions where useful. Make invalid states difficult to represent.
- Favor immutable values and non-mutating transformations. Do not mutate a shared or received object unless the surrounding API or performance requirements clearly justify it.
- Model failure explicitly. Preserve error context and distinguish validation, missing resources, cancellation, and unexpected failures.
- Compose named functions instead of deeply nested imperative control flow. Prefer mapping, filtering, partitioning, and exhaustive branching over duplicated loops or callbacks.
- Keep effects explicit and make dependencies injectable at function boundaries instead of hiding them in module globals.
- Use mutation or object-oriented patterns when they are simpler, idiomatic, or required by the surrounding architecture. Do not add abstractions merely to demonstrate a paradigm.

### Testing requirements

Treat tests as part of the implementation, not a follow-up task.

- Test pure functions directly: normal behavior, boundaries, empty inputs, invalid inputs, and any representative combinations of values.
- Prefer focused property-like table tests or examples over a few large end-to-end tests. Cover independent cases without duplicating setup.
- Test state transitions and effect boundaries, not only the happy path. Verify calls, emitted events, persisted state, and error handling when side effects occur.
- Add a regression test for every fixed bug. A regression test should fail for the bug's original behavior and remain narrowly tied to the public contract.
- Test observable behavior and public contracts rather than implementation details or private helper structure.
- Do not mock pure transformations. Stub only external I/O or nondeterministic dependencies, and keep stubs at the boundary.
- Run the relevant test suite, type checker, formatter, and linter after changes. Report exactly what was run and any failure; do not claim validation that was not performed.

## Repository layout

- `extensions/` — Pi TypeScript/JavaScript extensions, generally loaded through `package.json`.
- `skills/` — Agent Skills. Each skill should live in a directory with a lowercase, hyphenated name and a `SKILL.md` entry file. `SKILL.md` should describe routing and give concise, actionable instructions for when to use the skill. The `create-git-worktree` skill provides procedures for creating conventionally named Git worktrees.
- `prompts/` — Markdown slash-command prompts. Files are discovered through `package.json`'s prompt glob.
- `themes/` — Pi theme JSON files.
- `agents/` — Markdown agent definitions discovered by the `/agent` extension. Pi has no built-in agent-definition loader.
- `AGENTS.md` — Repository-specific instructions loaded by Pi while working here.
- `package.json` — The package manifest; resource discovery uses its `pi` manifest.

## Skills

For a new skill:

1. Create `skills/<lowercase-hyphenated-name>/SKILL.md`.
2. Put a clear routing description near the top so Pi and users can identify when the skill applies.
3. Keep instructions procedural and scoped to one kind of task.
4. Declare the skill in `package.json` only if a narrower manifest entry is needed; the package currently declares `./skills/**`.
5. Review any commands or file operations requested by the skill before use.

## Extensions

Extensions execute with full user permissions. Review every extension before installing or changing the package.

The package currently defines these extensions:

- `plan-mode.ts` — Provides `/plan`, `/manual`, `/autopilot`, and `/permissions`. It supports read-only planning, writes a `plan.md`, asks for approval, and can enter implementation mode. State is persisted in the Pi session.
- `agent-runner.ts` — Provides the `/agent` selector. It discovers package and project agent Markdown files, persists the active selection in the session, and prepends the selected agent instructions to subsequent prompts.
- `footer.ts` — Customizes the footer with directory, Git branch/worktree, model, active agent, and permission status.
- `claude-orange-header.ts` — Adds a compact orange header and displays the Pi package version.

Extension entry files or directories must match the paths in `package.json`'s `pi.extensions` array. Use the Pi extension API and TUI components instead of maintaining separate ad hoc resource discovery conventions.

## Available agents

The `/agent` extension discovers Markdown files in this package's `agents/` directory and in the current project's `agents/` directory. Project definitions take precedence when an ID has the same filename in both locations.

- `code-review` (`agents/code-review.md`) — Performs read-only code review of diffs and surrounding code. It reports actionable correctness, safety, type-safety, functional-clarity, complexity, compatibility, and validation findings with priorities and locations.
- Switching to `Main agent` or running `/agent clear` returns to the default assistant instructions.

Agent files are applied to subsequent prompts in the current session; they do not replace the main agent's tools or permissions.

## Package behavior and change workflow

- Keep this repository as a local Pi package and preserve resource discovery through `package.json`.
- Prefer localized changes and inspect existing extensions, agents, skills, and prompts before modifying them.
- Keep documentation accurate: update this file and relevant README or definition files when resource structure or behavior changes.
- Security-sensitive behavior must remain visible in code and documentation. Do not silently broaden permissions or add side effects.
- After changing package resources, run `/reload` in an active Pi session to load them again.
