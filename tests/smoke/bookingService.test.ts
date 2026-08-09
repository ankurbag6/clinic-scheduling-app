import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BookingService } from "../../src/services/BookingService.js";
import { APPOINTMENT_DURATIONS } from "../../src/types/appointment.js";
import { parse } from "date-fns";
import { AppointmentStore } from "../../src/services/AppointmentStore.js";

// 10:00am local, regardless of machine timezone
const MOCK_NOW = new Date(2026, 5, 16, 10, 0, 0); // month is 0-based: 5 = June

const parseDate = (text: string) => parse(text, "dd-MM-yyyy", new Date());

const createBookingService = () =>
	new BookingService(new AppointmentStore(), MOCK_NOW);
const slotEndsAtOrBeforeClose = (slot: string, durationMinutes: number) => {
	const [hour, minute] = slot.split(":").map(Number);
	const start = new Date(2026, 5, 17, hour, minute);
	const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
	return (
		end.getHours() < 17 || (end.getHours() === 17 && end.getMinutes() === 0)
	);
};

describe("BookingService - Smoke Tests", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(MOCK_NOW);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("accepts today or future dates and rejects past dates", () => {
		const bookingService = createBookingService();
		const pastDate = parseDate("15-06-2026");
		const todayDate = parseDate("16-06-2026");
		const futureDate = parseDate("17-06-2026");

		expect(
			bookingService.getAvailableAppointments(pastDate, "INITIAL"),
		).toEqual([]);
		expect(
			Array.isArray(
				bookingService.getAvailableAppointments(todayDate, "INITIAL"),
			),
		).toBe(true);
		expect(
			Array.isArray(
				bookingService.getAvailableAppointments(futureDate, "INITIAL"),
			),
		).toBe(true);
	});

	it("returns half-hour slots within clinic hours", () => {
		const bookingService = createBookingService();
		const slots = bookingService.getAvailableAppointments(
			parseDate("17-06-2026"),
			"CHECK_IN",
		);

		expect(slots.length).toBeGreaterThan(0);
		slots.forEach((slot) => {
			const [hour, minute] = slot.split(":").map(Number);
			expect(hour).toBeGreaterThanOrEqual(9);
			expect(hour).toBeLessThan(17);
			expect([0, 30]).toContain(minute);
		});
		expect(slots).toContain("16:30");
		expect(slots).not.toContain("17:00");
	});

	it("applies today-only 2-hour booking deadline", () => {
		const bookingService = createBookingService();
		const todaySlots = bookingService.getAvailableAppointments(
			parseDate("16-06-2026"),
			"INITIAL",
		);
		/**
		 * "'Within 2 hours' is read as strictly less than 2 hours of lead time.
		 * A slot exactly 2 hours out is bookable
		 * (e.g. at 10:00am, the 12:00pm slot is available; 11:30am is not)."
		 */
		expect(todaySlots).toContain("12:00"); // exactly 2h out — allowed
		expect(todaySlots).not.toContain("11:30"); // 1.5h out — too late
	});

	it("does not apply the 2-hour deadline for future dates", () => {
		const bookingService = createBookingService();
		const futureSlots = bookingService.getAvailableAppointments(
			parseDate("17-06-2026"),
			"STANDARD",
		);
		expect(futureSlots).toContain("09:00");
		expect(futureSlots).toContain("10:00");
	});

	it("ensures appointment start and end times remain within clinic hours", () => {
		const bookingService = createBookingService();
		const initialSlots = bookingService.getAvailableAppointments(
			parseDate("17-06-2026"),
			"INITIAL",
		);
		const standardSlots = bookingService.getAvailableAppointments(
			parseDate("17-06-2026"),
			"STANDARD",
		);
		const checkInSlots = bookingService.getAvailableAppointments(
			parseDate("17-06-2026"),
			"CHECK_IN",
		);

		initialSlots.forEach((slot) => {
			expect(slotEndsAtOrBeforeClose(slot, APPOINTMENT_DURATIONS.INITIAL)).toBe(
				true,
			);
		});
		standardSlots.forEach((slot) => {
			expect(
				slotEndsAtOrBeforeClose(slot, APPOINTMENT_DURATIONS.STANDARD),
			).toBe(true);
		});
		checkInSlots.forEach((slot) => {
			expect(
				slotEndsAtOrBeforeClose(slot, APPOINTMENT_DURATIONS.CHECK_IN),
			).toBe(true);
		});
	});

	it("ensures appointment duration affects available start times", () => {
		const bookingService = createBookingService();
		const initialSlots = bookingService.getAvailableAppointments(
			parseDate("17-06-2026"),
			"INITIAL",
		);

		expect(initialSlots).not.toContain("16:30");
		expect(initialSlots).toContain("15:00");
	});

	it("returns booked appointments for a date sorted by start time", () => {
		const bookingService = createBookingService();
		const firstAppt = new Date(2026, 5, 17, 9, 30);
		const secondAppt = new Date(2026, 5, 17, 14, 0);
		const thirdAppt = new Date(2026, 5, 17, 11, 0);

		bookingService.bookAppointment("P001", firstAppt, "CHECK_IN");
		bookingService.bookAppointment("P002", secondAppt, "CHECK_IN");
		bookingService.bookAppointment("P003", thirdAppt, "CHECK_IN");

		const booked = bookingService.getBookedAppointmentsByDate(
			parseDate("17-06-2026"),
		);

		expect(booked).toHaveLength(3);
		expect(booked.map((appt) => appt.startTime.getTime())).toEqual([
			firstAppt.getTime(),
			thirdAppt.getTime(),
			secondAppt.getTime(),
		]);
	});

	it("throws an error when booking a conflicting appointment", () => {
		const bookingService = createBookingService();
		const firstAppt = new Date(2026, 5, 17, 11, 0);
		const conflictingAppt = new Date(2026, 5, 17, 11, 30);

		bookingService.bookAppointment("P001", firstAppt, "STANDARD");

		expect(() => {
			bookingService.bookAppointment("P002", conflictingAppt, "INITIAL");
		}).toThrow("Double booking detected");
	});

	it("enforces appointment start times on hour/half-hour grid", () => {
		const bookingService = createBookingService();
		const invalidStart = new Date(2026, 5, 17, 10, 15); // 10:15 — not on grid

		expect(() => {
			bookingService.bookAppointment("P001", invalidStart, "CHECK_IN");
		}).toThrow("Appointment must start on the hour or half-hour");
	});

	it("enforces appointment start and end within clinic hours", () => {
		const bookingService = createBookingService();
		const tooLateStart = new Date(2026, 5, 17, 16, 30); // 16:30 + 60min = 17:30 (outside hours)

		expect(() => {
			bookingService.bookAppointment("P001", tooLateStart, "STANDARD");
		}).toThrow("Appointment must be within clinic hours");
	});

	it("enforces 2-hour booking deadline for same-day appointments", () => {
		const bookingService = createBookingService();
		const tooSoon = new Date(2026, 5, 16, 11, 0); // 11:00 — only 1h from 10:00

		expect(() => {
			bookingService.bookAppointment("P001", tooSoon, "CHECK_IN");
		}).toThrow("Must book at least 2 hours in advance");
	});

	it("excludes a booked slot from availability", () => {
		const bookingService = createBookingService();
		// Book 11:00 STANDARD (11:00–12:00) on a future date (no deadline in play)
		bookingService.bookAppointment(
			"P001",
			new Date(2026, 5, 17, 11, 0),
			"STANDARD",
		);

		const slots = bookingService.getAvailableAppointments(
			parseDate("17-06-2026"),
			"CHECK_IN",
		);

		expect(slots).not.toContain("11:00"); // 11:00–11:30 overlaps the booking
		expect(slots).not.toContain("11:30"); // 11:30–12:00 also overlaps
		expect(slots).toContain("12:00"); // 12:00 is free again
	});

	it("does not let a booking on one day block the same time on another day", () => {
		const bookingService = createBookingService();
		bookingService.bookAppointment(
			"P001",
			new Date(2026, 5, 17, 11, 0),
			"STANDARD",
		);

		const otherDay = bookingService.getAvailableAppointments(
			parseDate("20-06-2026"),
			"STANDARD",
		);

		expect(otherDay).toContain("11:00"); // 11:00 is still free on a different day
	});

	it("allows booking exactly 2 hours out for same-day appointments", () => {
		const bookingService = createBookingService(); // now = 10:00 today (16th)
		const exactlyTwoHours = new Date(2026, 5, 16, 12, 0); // 12:00 == now + 2h

		expect(() => {
			bookingService.bookAppointment("P001", exactlyTwoHours, "INITIAL");
		}).not.toThrow();
	});

	it("returns no availability when the day is fully booked", () => {
		const bookingService = createBookingService();
		// Fill 9:00–17:00 back-to-back with STANDARD (60 min) on a future date.
		for (let hour = 9; hour < 17; hour++) {
			bookingService.bookAppointment(
				"P001",
				new Date(2026, 5, 17, hour, 0),
				"STANDARD",
			);
		}

		const slots = bookingService.getAvailableAppointments(
			parseDate("17-06-2026"),
			"CHECK_IN",
		);

		expect(slots).toEqual([]); // every slot overlaps an existing appointment
	});

	it("returns the exact INITIAL start times for a future date", () => {
		const bookingService = createBookingService();
		const slots = bookingService.getAvailableAppointments(
			parseDate("17-06-2026"),
			"INITIAL",
		);

		// 90-min appts: latest start is 15:30 (15:30 + 90 = 17:00). 9:00 … 15:30 inclusive.
		expect(slots).toEqual([
			"09:00",
			"09:30",
			"10:00",
			"10:30",
			"11:00",
			"11:30",
			"12:00",
			"12:30",
			"13:00",
			"13:30",
			"14:00",
			"14:30",
			"15:00",
			"15:30",
		]);
	});
});
