# AGENTS.md instructions for /Users/dvortsovmikhail/Documents/tenderhack_spb

## Purpose
- This repository is for the TenderHack SPB backend task.
- Future agents must read the project context first and keep work narrowly scoped.

## Required reading order
1. `BACKEND_TZ.md`
2. `PROJECT_STATE.md`
3. Existing source files in the repo, if any

## Scope
- Backend only.
- CLI is enough for testing and demo.
- No web UI work.
- No design work.
- No ML work unless explicitly required by the backend contract.
- No pitch deck work.

## Working rules
- Keep changes minimal.
- Do not let task branches overlap.
- Stay inside the assigned zone of responsibility.
- If a task belongs to another role, do not touch it.
- Prefer small, isolated edits over broad refactors.

## State tracking
- `PROJECT_STATE.md` is mandatory.
- Update `PROJECT_STATE.md` after each completed task.
- Each update must record:
  - what was done
  - what remains
  - risks found
  - blockers
- Do not close a task without updating the state file.

## Backend definition of done
- CLI works.
- Parsers/adapters work.
- Normalization works.
- Anti-blocking works.
- Grouping and deduplication work.
- Tests cover critical and edge cases.
- Demo is stable enough for pitch.

## Quality bar
- Treat tests as mandatory, not optional.
- Prioritize edge cases and failure modes.
- Preserve demo stability.
- Keep output deterministic where possible.

## Interaction with the user
- Do not re-ask for context that already exists in these files.
- If something is unclear, inspect the repo and the state file first.
- Only ask the user when the answer cannot be derived locally.
