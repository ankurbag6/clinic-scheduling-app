The application MVP will:

## Functional Requirements :

- Provide the patient with a list of available appointment times. Inputs are the appointment type and a date, either today or in the future. The 2 hour booking deadline applies for today’s appointments.
- Allow the patient to book an appointment.
- Provide the practitioner with a list of scheduled appointments for the current day.

## Assumptions based on Business rules:

- I am considering Single practitioner / single room
- Appointments must end by 5:00pm, so the latest start is 3:30pm for the 90-min consult, 4:00pm for 60-min, 4:30pm for 30-min.
- Time Zone - system clock is the clinic time for the MVP
- No cancellation/rescheduling in MVP
- We will reject Past dates; date input is today-or-future per the spec.
- Concurrency / Double-booking race condition : with in-memory storage, I am considering double-booking races to be out of scope but the booking operation will be designed to be atomic (check-and-insert in one step), so a real DBMS could enforce it later.
- "Bookings cannot be made within 2 hours of the appointment start time". I am assuming that a patient can book at 12.00 pm slot if current time is 10.00 am right now

## APIS that can be visualised

```
GET  /appointments/available?date=2026-06-20&type=INITIAL
     → 200 { availableStartTimes: ["09:00", "10:30", "13:00", ...] }

POST /appointments
     body: { patientId, startTime, type }
     → 201 Appointment, or 422 with the specific rule that failed

GET  /appointments/today
     → 200 [Appointment, ...] sorted by startTime
```

## Key design decisions

- **Injected clock + store.** `BookingService(store?, now?)` takes the current time and the
  store as constructor arguments. Logic never calls `new Date()` internally, so the
  today/2-hour-deadline behaviour is deterministic and the store starts empty/isolated in tests.
- **Minutes-since-midnight for all time math.** Slots and appointments are compared as integers
  (`9:00 → 540`) using local getters. No `Date.UTC` — mixing UTC construction with local getters
  is timezone-fragile.
- **Single source of truth for rules.** All business rules live in `BookingValidator` as small,
  pure predicates. Both the availability (read) and booking (write) paths call the same
  predicates, so "what you can see" and "what you can book" cannot drift apart.
- **2-hour deadline = inclusive (Option A).** A slot exactly 2 hours out is bookable
  (10:00 now → 12:00 is available; 11:30 is not).

## Architecture

![Class diagram](docs/class_diagram.png)

`BookingService` orchestrates the three capabilities, delegating rule checks to
`BookingValidator` and persistence to `AppointmentStore`.

## Entities / Classes

- `Appointment` — the core entity: `{ id, patientId, type, startTime, status }`.
  The end time is **derived** from `type` via `APPOINTMENT_DURATIONS` rather than stored, so there
  is one source of truth for duration.
- `AppointmentType` — `INITIAL` (90 min) | `STANDARD` (60 min) | `CHECK_IN` (30 min).
- `AppointmentStatus` — `BOOKED` | `CANCELLED` (cancellation flow itself is out of MVP scope).

### Out of scope entities

- Patient, Practitioner, Clinic (modelled only as ids / implicit single practitioner).

## Modules

- **`types/appointment.ts`** — `AppointmentType`, `APPOINTMENT_DURATIONS`, `AppointmentStatus`.
- **`models/Appointment.ts`** — the `Appointment` interface.
- **`utils/constants.ts`** — `CLINIC_CONFIG` (OPENS=9, CLOSES=17, SLOT_INTERVAL_MINUTES=30).
- **`utils/helper.ts`** — pure time helpers: `generateTimeSlots`, `toMinutes`, `slotToMinutes`,
  `getStartAndEndTimeInMinutes`.
- **`validators/BookingValidator.ts`** — the business rules as pure static predicates
  (`isValidDate`, `isAligned`, `withinClinicHours`, `overlaps`, `passesDeadline`) plus the
  composed `isAppointmentSlotLegal`.
- **`services/AppointmentStore.ts`** — thin in-memory store (`save`, `getAll`, `getById`,
  `findByDate`).
- **`services/BookingService.ts`** — orchestration of the three MVP capabilities.

## Service API (`BookingService`)

- `getAvailableAppointments(date, appointmentType): string[]` — open start times for the type on
  that date; the 2-hour deadline applies only when the date is today.
- `bookAppointment(patientId, startTime, appointmentType): void` — validates every rule and
  throws a specific error on the first failure, else persists the appointment.
- `getBookedAppointmentsByDate(date): Appointment[]` — the day's booked appointments, sorted by
  start time (the practitioner's daily schedule).

## Testing strategy

- **Unit tests** (`tests/unit/`) cover the pure cores directly — `BookingValidator` (boundary
  cases for every rule), `helper` (slot generation + minute conversions), and `AppointmentStore`.
- **Service tests** (`tests/smoke/bookingService.test.ts`) exercise the three capabilities
  end-to-end with an injected clock, including the read/write rule parity and the 2-hour boundary.

### Overlap Check

Sure — this is the classic "do two time intervals overlap?" test. Let me build the intuition.

You have two appointments, each a half-open interval `[start, end)`:

- The **slot** you're considering: `[slotStart, slotEnd)`
- An **existing** booking: `[existingStart, existingEnd)`

They overlap if they share _any_ moment in common.

## The trick: it's easier to define when they DON'T overlap

Two intervals miss each other in only **two** ways:

**Case A — the slot is entirely before the existing one:**

```
slot:      [-----)
existing:            [--------)
```

Here `slotEnd <= existingStart`. The slot finishes before the other even begins.

**Case B — the slot is entirely after the existing one:**

```
existing:  [--------)
slot:                  [-----)
```

Here `existingEnd <= slotStart`. The slot starts after the other has finished.

If **neither** A nor B is true, they must be touching somewhere — i.e. they overlap. So:

```
overlap = NOT( slotEnd <= existingStart  OR  existingEnd <= slotStart )
```

Apply De Morgan's law (flip the OR to AND, negate each side):

```
overlap = slotEnd > existingStart  AND  existingEnd > slotStart
```

Rearranged to the form in your code:

```
slotStart < existingEnd  AND  existingStart < slotEnd
```

Both are the same statement: **"each interval starts before the other one ends."** That mutual condition is exactly what "they touch" means.

## A concrete check

Existing booking 10:00–11:00. Is a 10:30 standard (10:30–11:30) free?

- `slotStart(10:30) < existingEnd(11:00)` → true
- `existingStart(10:00) < slotEnd(11:30)` → true
- both true → **overlap** → correctly rejected. ✅

Now a 11:00 standard (11:00–12:00) against the same booking:

- `slotStart(11:00) < existingEnd(11:00)` → `11:00 < 11:00` → **false**
- short-circuits → **no overlap** → 11:00 is bookable. ✅

## Why the comparison is strict (`<`, not `<=`)

That second example is the important one. The existing appointment ends _at_ 11:00 and the new one starts _at_ 11:00. They share only the single boundary instant, and an appointment doesn't actually occupy its end moment — it's `[start, end)`, end-exclusive. So back-to-back appointments should be allowed, and strict `<` gives you exactly that. If you used `<=`, you'd wrongly reject a 11:00 booking just because something ended at 11:00.

So the one-liner is doing two jobs at once: detecting genuine overlap **and** correctly permitting appointments that simply abut each other.
