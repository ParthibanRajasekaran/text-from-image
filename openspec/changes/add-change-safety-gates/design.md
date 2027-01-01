## Context

Required checks run the pull request's own copy of the workflow and the tests it carries. A change can therefore alter the test, the floor and the workflow together. The gate must read the change from outside it.

## Decisions

**Read the diff, not the tree.** The rules look at added and removed lines (`git diff -U0 base...head`). They cannot judge whether a test is good, but they see the moves that make the safety net smaller, and a reviewer reading the diff cannot miss them because the build names them.

**Pure rule module, thin script.** `diff-rules.mjs` takes diff text and returns violations, so the rules have ordinary unit tests (including the cases that must pass). The script only runs git and prints.

**Exceptions are explicit and per rule.** A label `allow:<rule>` approves one rule. A label is a speed bump, not a lock: anyone who can label can approve. The lock is a required CODEOWNERS approval on protected paths, which is a repository setting listed for the maintainer.

**Net test count, not per-file.** A test that moves between files stays neutral. Renaming a test in place adds one line and removes one line.

**Floors compare in order.** A removed floor line is paired with the added floor line that follows; a lower value or a missing replacement fails.

## Risks

- A rewrite that moves many tests can trip the net count; the `allow:no-removed-tests` label exists for that.
- The rules match text, so an unusual way to skip a test (a custom wrapper) is not seen. The list of patterns is short on purpose and tested.

**`pull_request`, not `pull_request_target`.** GitHub blocks `pull_request_target` by default in public repositories (from 2 December 2026), and a blocked run ends as a startup failure. The workflow uses `pull_request` and checks out the base branch into `base/` to run the scripts from there. A pull request can still edit the workflow file; only a required CODEOWNERS approval on `.github/` closes that, which is a repository setting.
