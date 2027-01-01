## Decisions

**File names only.** The rules need the list of changed files, which the script already reads. A changed `src/` file without a changed changelog is a fact; whether the entry is good stays with the reviewer.

**Two rules, not one.** A small bug fix may deserve a changelog line but no new spec (the spec already says the right thing), and the reverse is rare. Separate rules let a maintainer approve only the one that does not apply.

**Only `packages/rendercheck/src/`.** The site has its own tests and copy checks, and its changes do not belong in the SDK changelog.

**Tests under `src/` folders do not count.** Only non-test source files trigger the rules, so adding a test alone does not demand a changelog line.
