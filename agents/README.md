# Agents

This directory contains Markdown agent definitions for the package's `/agent` extension.

Pi does not have a built-in agent-definition loader. The package extension discovers Markdown files here and in the current project's `agents/` directory. Selecting a definition applies its instructions to subsequent prompts in the current Pi session; the main agent's active tools and permissions remain in effect.

`code-review.md` is the package's code-review agent definition.
