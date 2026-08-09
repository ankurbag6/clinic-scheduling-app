# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A take-home coding exercise (Jane / "Clinic Scheduling application"): implement the core scheduling logic for a physiotherapy clinic as a **TypeScript library exercised by unit tests**. There is **no database, console app, or GUI** — the test suite is the only entry point and the only required deliverable. Evaluation is on coding style, design, data-structure/algorithm choices, efficiency, and test clarity.

## Stack

- **Language:** TypeScript (strict, ESM — `"type": "module"`, `NodeNext`/bundler resolution). Node 22.
- **Test runner:** Vitest. Tests live in `tests/` as `*.test.ts`; source in `src/`.
- **Tooling:** ESLint (flat config, `typescript-eslint`), Prettier, `tsc --noEmit` for type-checking.
- Note the ESM import convention: relative imports use `.js` extensions (e.g. `import { x } from "../src/index.js"`) even though the files are `.ts`.

## Commands

```bash
npm install              # install dependencies

npm test                 # run the full suite once (vitest run)
npm run test:watch       # watch mode
npm run test:coverage    # run with v8 coverage

# Run a single test:
npx vitest run tests/<file>.test.ts        # one file
npx vitest run -t "<test name substring>"  # by test/describe name

npm run typecheck        # tsc --noEmit
npm run lint             # eslint .
npm run format           # prettier --write .
```

## Domain rules (the actual spec — implement exactly)

These business rules are the heart of the exercise and the source of nearly every edge case:

- Clinic hours: **9:00am–5:00pm**.
- Three appointment types: **initial consultation = 90 min**, **standard = 60 min**, **check-in = 30 min**.
- Appointments **never overlap** — at most one booked appointment at any given time.
- Appointments start **on the hour or half-hour**.
- A booking's start **and end** must both fall within clinic hours (e.g. a 90-min consult cannot start after 3:30pm).
- A booking **cannot be made within 2 hours** of its start time. This deadline applies to _today's_ appointments only.

### MVP capabilities to implement

1. **List available appointment times** — given an appointment type and a date (today or future), return open start times. The 2-hour deadline applies only when the date is today.
2. **Book an appointment.**
3. **List a practitioner's scheduled appointments** for the current day.

## Design notes

- The "current time" drives the 2-hour deadline rule, so it must be **injectable** (pass a clock/`now` value rather than calling `new Date()` inside logic) — otherwise the today/deadline behavior cannot be tested deterministically. Tests must not depend on the wall clock.
- No persistence is required; an in-memory store of booked appointments is sufficient.
- `src/index.ts` is the public entry point — re-export domain modules from there as they are added. It currently holds only placeholder clinic-hours constants and a smoke test (`tests/smoke.test.ts`); replace both with real domain code and tests.

## Submission constraints

- Keep scope to library logic + unit tests. Do not add a UI, framework, or datastore.
- Submission is via a **pull request** in this repo; commit history and commit messages are part of the evaluation.
- **AI transparency is required by the assignment.** The PR write-up must disclose which parts used AI, the prompts/context supplied, and the edits/reasoning applied afterward. Keep running notes on AI assistance so this can be written up; avoid fully AI-generated submissions.

## GUIDELINES

1. Do not code.
2. Be my assistant, and brainstorming partner.
3. Review my code, design and give me suggestion
