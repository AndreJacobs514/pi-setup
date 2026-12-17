# Plan mode

This extension provides `/plan`, `/permissions`, `/manual`, and `/autopilot`.

## Workflow

1. Run `/plan` or `/plan <task>`.
2. Pi investigates read-only and writes the session plan to `./plan.md`.
3. Pi asks for approval after the plan turn.
4. Choose manual approval or autopilot.

In manual mode, mutating tool calls require confirmation. Read-only tools do not. In autopilot mode, tool calls are allowed without confirmation.

Plan mode blocks edits outside `plan.md` and blocks bash commands that are not read-only.
