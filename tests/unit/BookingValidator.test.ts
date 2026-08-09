import { describe, expect, it } from "vitest";
import { BookingValidator } from "../../src/validators/BookingValidator.js";
import type { Appointment } from "../../src/models/Appointment.js";
import type { AppointmentType } from "../../src/types/appointment.js";

// Minimal booked appointment for overlap tests. Only startTime + type matter.
const makeAppt = (
	hour: number,
	minute: number,
	type: AppointmentType,
): Appointment => ({
	id: "x",
	patientId: "P",
	startTime: new Date(2026, 5, 17, hour, minute, 0, 0),
	type,
	status: "BOOKED",
});

const NOW = new Date(2026, 5, 16, 10, 0, 0); // 10:00am local

describe("BookingValidator.isValidDate", () => {
	it("rejects a past date", () => {
		expect(BookingValidator.isValidDate(NOW, new Date(2026, 5, 15))).toBe(
			false,
		);
	});
	it("accepts today", () => {
		expect(BookingValidator.isValidDate(NOW, new Date(2026, 5, 16))).toBe(true);
	});
	it("accepts a future date", () => {
		expect(BookingValidator.isValidDate(NOW, new Date(2026, 5, 17))).toBe(true);
	});
});

describe("BookingValidator.isAligned", () => {
	it("accepts on-the-hour and half-hour starts", () => {
		expect(BookingValidator.isAligned(new Date(2026, 5, 17, 10, 0))).toBe(true);
		expect(BookingValidator.isAligned(new Date(2026, 5, 17, 10, 30))).toBe(
			true,
		);
	});
	it("rejects off-grid minutes", () => {
		expect(BookingValidator.isAligned(new Date(2026, 5, 17, 10, 15))).toBe(
			false,
		);
		expect(BookingValidator.isAligned(new Date(2026, 5, 17, 10, 45))).toBe(
			false,
		);
	});
	it("rejects non-zero seconds or milliseconds", () => {
		expect(BookingValidator.isAligned(new Date(2026, 5, 17, 10, 0, 30))).toBe(
			false,
		);
		expect(
			BookingValidator.isAligned(new Date(2026, 5, 17, 10, 0, 0, 500)),
		).toBe(false);
	});
});

describe("BookingValidator.withinClinicHours", () => {
	// minutes-from-midnight: 9:00 = 540, 15:30 = 930, 16:00 = 960, 17:00 = 1020
	it("accepts a slot fully inside hours", () => {
		expect(BookingValidator.withinClinicHours(540, 630)).toBe(true); // 9:00 INITIAL
	});
	it("accepts a slot ending exactly at close", () => {
		expect(BookingValidator.withinClinicHours(930, 1020)).toBe(true); // 15:30 INITIAL -> 17:00
	});
	it("rejects a start before opening", () => {
		expect(BookingValidator.withinClinicHours(539, 629)).toBe(false); // 8:59
	});
	it("rejects an end past close", () => {
		expect(BookingValidator.withinClinicHours(960, 1050)).toBe(false); // 16:00 INITIAL -> 17:30
	});
});

describe("BookingValidator.passesDeadline", () => {
	// NOW = 10:00 -> deadline = 12:00 (720 min). Option A: exactly 2h is allowed.
	it("allows a slot exactly 2 hours out", () => {
		expect(BookingValidator.passesDeadline(720, NOW)).toBe(true); // 12:00
	});
	it("rejects a slot just under 2 hours out", () => {
		expect(BookingValidator.passesDeadline(719, NOW)).toBe(false); // 11:59
		expect(BookingValidator.passesDeadline(690, NOW)).toBe(false); // 11:30
	});
	it("allows a slot well beyond 2 hours", () => {
		expect(BookingValidator.passesDeadline(780, NOW)).toBe(true); // 13:00
	});
});

describe("BookingValidator.overlaps", () => {
	const booked = makeAppt(11, 0, "STANDARD"); // 11:00–12:00 (660–720)

	it("detects a candidate that overlaps the booking", () => {
		expect(BookingValidator.overlaps(690, 720, booked)).toBe(true); // 11:30 CHECK_IN
	});
	it("allows a candidate that ends exactly when the booking starts", () => {
		expect(BookingValidator.overlaps(600, 660, booked)).toBe(false); // 10:00–11:00
	});
	it("allows a candidate that starts exactly when the booking ends", () => {
		expect(BookingValidator.overlaps(720, 750, booked)).toBe(false); // 12:00–12:30
	});
	it("allows a candidate fully before the booking", () => {
		expect(BookingValidator.overlaps(540, 570, booked)).toBe(false); // 9:00–9:30
	});
});

describe("BookingValidator.isAppointmentSlotLegal", () => {
	const booked = [makeAppt(11, 0, "STANDARD")]; // 11:00–12:00

	it("accepts a legal future slot with no conflicts", () => {
		// 13:00 INITIAL, isToday = false -> deadline skipped
		expect(
			BookingValidator.isAppointmentSlotLegal(780, 870, NOW, false, []),
		).toBe(true);
	});
	it("rejects a slot outside clinic hours", () => {
		expect(
			BookingValidator.isAppointmentSlotLegal(960, 1050, NOW, false, []),
		).toBe(false);
	});
	it("rejects a slot overlapping an existing booking", () => {
		expect(
			BookingValidator.isAppointmentSlotLegal(690, 720, NOW, false, booked),
		).toBe(false);
	});
	it("rejects a same-day slot inside the 2-hour window", () => {
		expect(
			BookingValidator.isAppointmentSlotLegal(690, 720, NOW, true, []),
		).toBe(false); // 11:30 today
	});
	it("accepts the same slot when it is NOT today (deadline skipped)", () => {
		expect(
			BookingValidator.isAppointmentSlotLegal(690, 720, NOW, false, []),
		).toBe(true);
	});
});
