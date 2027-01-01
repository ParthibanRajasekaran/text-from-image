## Decisions

**One list of protected paths.** The edit hook imports `PROTECTED_PATHS` from `scripts/guards/diff-rules.mjs`, so the hook and CI cannot drift.

**A maintainer switch, not a prompt.** A refused edit says how to proceed: a maintainer starts the session with `RENDERCHECK_MAINTAINER=1`. An agent cannot set the environment of its own process, so it cannot approve itself.

**Stop runs the CI rules on the working tree.** The rules read a diff and a file list; the hook builds both from `git diff <merge-base>` and `git status`, so the agent sees what CI would say. The hook exits with the documented "block" code once per turn (it does nothing when `stop_hook_active` is set), so it cannot loop.

**Fail open on environment trouble.** If git or the base ref is missing (a fresh clone without `origin/main`, a detached worktree), the hook does nothing rather than block work. CI remains the gate.
