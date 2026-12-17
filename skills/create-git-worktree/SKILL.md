---
name: create-git-worktree
description: Create a Git worktree in the repository's worktrees directory on a bug, feature, chore, or hotfix branch. Use when asked to create or set up a Git worktree.
---

# Create a Git worktree

Create a separate checkout for the requested work without disturbing the current working tree.

## Naming

- Create the worktree directory under `<repository-root>/worktrees/`, using the branch name as its relative path. For example, branch `feature/add-export` uses `<repository-root>/worktrees/feature/add-export`.
- Branch names must use one of these prefixes followed by a short, lowercase, hyphen-separated description: `bug/`, `feature/`, `chore/`, or `hotfix/`. Examples: `bug/fix-timeout`, `feature/add-export`, `chore/update-deps`, `hotfix/patch-login`.
- If the user gave a branch name that does not follow this convention, suggest the normalized name and confirm before creating it. If the task type or description is missing, ask for it rather than inventing a potentially misleading name.

## Procedure

1. Confirm the current directory is inside the intended Git repository. Find the repository root with `git rev-parse --show-toplevel`; use that root for the `worktrees/` location.
2. Inspect `git status --short`, `git branch --list`, and `git worktree list`. Do not switch branches or change the current checkout. If the user requested a specific base branch or commit, verify it exists and use it; otherwise use the repository's current `HEAD` as the base.
3. Check that the requested branch and target directory are not already in use. If the branch already exists, do not reset, overwrite, or remove it. Ask whether to attach a worktree to that existing branch or choose a different name. If the target directory already exists, stop and ask how to proceed.
4. Create `<repository-root>/worktrees/` if it does not exist, and create any nested parent directories required by the branch path. Then create the worktree and a new branch from the requested base with `git worktree add -b <branch-name> <repository-root>/worktrees/<branch-name> <base>`. Quote paths and branch values in shell commands.
5. Verify the result with `git worktree list` and `git -C <worktree-path> status --short`. Report the branch name and absolute worktree path.

## Safety

- Never delete, prune, move, or overwrite an existing worktree or branch as part of setup.
- Do not use force options. If Git reports a conflict or the branch/directory already exists, stop and explain the situation.
- Do not put a worktree inside another worktree. The shared `worktrees/` directory belongs at the intended repository root.
- Keep user changes in the current checkout untouched. Do not commit, stash, or reset anything unless separately requested.
