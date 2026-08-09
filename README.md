# Clinic Scheduling App

Core scheduling logic for a physiotherapy clinic, implemented as a **TypeScript library
exercised by unit tests** (Jane coding exercise). There is no database, UI, or server — the
test suite is the entry point and the deliverable.

## Business rules

- Clinic hours: **9:00am – 5:00pm**.
- Appointment types: **INITIAL** (90 min), **STANDARD** (60 min), **CHECK_IN** (30 min).
- Appointments never overlap (one at a time).
- Starts fall on the hour or half-hour.
- A booking's start **and** end must be within clinic hours.
- A booking cannot be made within **2 hours** of its start time (today only).

## MVP capabilities (`BookingService`)

| Method | What it does |
|--------|--------------|
| `getAvailableAppointments(date, type)` | Open start times for a type on a date (today or future). 2-hour deadline applies only today. |
| `bookAppointment(patientId, startTime, type)` | Books a slot, enforcing every rule; throws a specific error on the first rule that fails. |
| `getBookedAppointmentsByDate(date)` | The day's booked appointments, sorted by start time. |

## Prerequisites

- **Node 22+**
- npm

## Setup

```bash
npm install
```

## Running the tests

```bash
npm test              # run the full suite once
npm run test:watch    # watch mode (re-runs on change)
npm run test:coverage # run with V8 coverage report
```

### Run a single file or test

```bash
npx vitest run tests/unit/BookingValidator.test.ts   # one file
npx vitest run -t "2-hour"                            # by test/describe name substring
```

## Quality checks

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint .
npm run format      # prettier --write .
```

A green submission passes all three (`test`, `typecheck`, `lint`).

## Test layout

```
tests/
├── unit/                        # pure cores, asserted directly
│   ├── BookingValidator.test.ts # each business rule + boundaries
│   ├── helper.test.ts           # slot generation + minute conversions
│   └── AppointmentStore.test.ts # save / getById / findByDate
└── smoke/
    └── bookingService.test.ts   # the three MVP capabilities end-to-end
```

## Architecture

![Class diagram](docs/class_diagram.png)

`BookingService` orchestrates the three capabilities, delegating rule checks to
`BookingValidator` and persistence to `AppointmentStore`.

## Project layout

```
src/
├── index.ts                     # public entry point (re-exports)
├── types/appointment.ts         # AppointmentType, durations, status
├── models/Appointment.ts        # Appointment interface
├── utils/constants.ts           # CLINIC_CONFIG (hours)
├── utils/helper.ts              # pure time helpers
├── validators/BookingValidator.ts # business rules (pure predicates)
└── services/
    ├── AppointmentStore.ts      # in-memory store
    └── BookingService.ts        # orchestration

docs/
└── class_diagram.png           # architecture / class diagram (see above)
```

## Design notes

- **The clock is injected** — `new BookingService(store, now)` — so the today/deadline behaviour
  is deterministic and tests never depend on the wall clock.
- **All time math is "minutes since midnight"** (local time), keeping comparisons as plain integers.
- **Business rules live in one place** (`BookingValidator`); availability and booking call the
  same predicates so they cannot disagree.
- **"Within 2 hours" is inclusive** (Option A): a slot exactly 2 hours out is bookable.

See [`Implementation_plan.md`](Implementation_plan.md) for the full design and assumptions, and
[`AI_USAGE.md`](AI_USAGE.md) for the AI-assistance disclosure.
