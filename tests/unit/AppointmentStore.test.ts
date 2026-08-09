import { describe, expect, it } from "vitest";
import { AppointmentStore } from "../../src/services/AppointmentStore.js";
import type { Appointment } from "../../src/models/Appointment.js";
import type { AppointmentStatus } from "../../src/types/appointment.js";

const makeAppt = (
	id: string,
	hour: number,
	minute: number,
	status: AppointmentStatus = "BOOKED",
	day = 17,
): Appointment => ({
	id,
	patientId: "P",
	startTime: new Date(2026, 5, day, hour, minute, 0, 0),
	type: "CHECK_IN",
	status,
});

describe("AppointmentStore.save / getAll", () => {
	it("starts empty", () => {
		expect(new AppointmentStore().getAll()).toEqual([]);
	});
	it("returns saved appointments", () => {
		const store = new AppointmentStore();
		const appt = makeAppt("1", 10, 0);
		store.save(appt);
		expect(store.getAll()).toContain(appt);
	});
});

describe("AppointmentStore.findByDate", () => {
	it("returns only the requested day's appointments, sorted by start time", () => {
		const store = new AppointmentStore();
		const late = makeAppt("1", 14, 0);
		const early = makeAppt("2", 9, 30);
		const mid = makeAppt("3", 11, 0);
		const otherDay = makeAppt("4", 10, 0, "BOOKED", 18); // June 18
		[late, early, mid, otherDay].forEach((a) => store.save(a));

		const result = store.findByDate(new Date(2026, 5, 17));

		expect(result.map((a) => a.id)).toEqual(["2", "3", "1"]); // sorted 9:30, 11:00, 14:00
		expect(result).not.toContain(otherDay); // other day excluded
	});

	it("excludes CANCELLED appointments", () => {
		const store = new AppointmentStore();
		store.save(makeAppt("1", 10, 0, "BOOKED"));
		store.save(makeAppt("2", 11, 0, "CANCELLED"));

		const result = store.findByDate(new Date(2026, 5, 17));

		expect(result.map((a) => a.id)).toEqual(["1"]);
	});

	it("returns an empty array when nothing matches", () => {
		expect(new AppointmentStore().findByDate(new Date(2026, 5, 17))).toEqual(
			[],
		);
	});
});
