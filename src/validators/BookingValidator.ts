import { isBefore, startOfDay } from "date-fns";
import { CLINIC_CONFIG } from "../utils/constants";
import { APPOINTMENT_DURATIONS } from "../types/appointment";
import { Appointment } from "../models/Appointment";
import { toMinutes } from "../utils/helper";

/**
 * A AppointmentSlotRule is a function that takes (number, number, Date, boolean, Appointment[])
 * and returns a boolean.
 */
type AppointmentSlotRule = (
	start: number,
	end: number,
	now: Date,
	isToday: boolean,
	existing: Appointment[],
) => boolean;

/**
 * Enforces the clinic's booking business rules.
 *
 * Each rule is a small, pure predicate (within clinic hours, no overlap,
 * 2-hour deadline, half-hour alignment, valid date). The rules are
 * composed into `appointmentSlotRules` and run together by
 * `isAppointmentSlotLegal`, so the availability (read) and booking (write)
 * paths enforce the exact same rules and cannot drift apart.
 *
 * All members are static and side-effect-free, which keeps each rule
 * independently testable.
 */
export class BookingValidator {
	/**
	 * Array of AppointmentSlot Rules
	 * we can add all the Business rules in this array
	 */
	private static readonly appointmentSlotRules: AppointmentSlotRule[] = [
		(start, end) => BookingValidator.withinClinicHours(start, end),
		(start, end, _now, _isToday, existing) =>
			!existing.some((a) => BookingValidator.overlaps(start, end, a)),
		(start, _end, now, isToday) =>
			!isToday || BookingValidator.passesDeadline(start, now),
	];

	/**
	 * A slot is bookable only if it passes ALL clinic business rules.
	 * Returns false as soon as any rule fails (short-circuits).
	 * @param start start time in minutes
	 * @param end end time in minutes
	 * @param now current date
	 * @param isToday boolean
	 * @param existing Array of Appointments
	 * @returns
	 */
	static isAppointmentSlotLegal(
		start: number,
		end: number,
		now: Date,
		isToday: boolean,
		existing: Appointment[],
	): boolean {
		return BookingValidator.appointmentSlotRules.every((rule) =>
			rule(start, end, now, isToday, existing),
		);
	}

	// Rule : date is today or in the future
	static isValidDate(now: Date, selectedDate: Date): boolean {
		return !isBefore(startOfDay(selectedDate), startOfDay(now));
	}

	// Rule : starts on the hour or half-hour
	static isAligned(start: Date): boolean {
		const m = start.getMinutes();
		return (
			(m === 0 || m === 30) &&
			start.getSeconds() === 0 &&
			start.getMilliseconds() === 0
		);
	}

	// Rule : start and end both within clinic hours
	static withinClinicHours(startMin: number, endMin: number): boolean {
		return (
			startMin >= toMinutes(CLINIC_CONFIG.OPENS, 0) &&
			endMin <= toMinutes(CLINIC_CONFIG.CLOSES, 0)
		);
	}

	// Rule : overlap with an existing booked appointment
	static overlaps(
		startMin: number,
		endMin: number,
		booked: Appointment,
	): boolean {
		const existingStart = toMinutes(
			booked.startTime.getHours(),
			booked.startTime.getMinutes(),
		);
		const existingEnd = existingStart + APPOINTMENT_DURATIONS[booked.type];
		return startMin < existingEnd && existingStart < endMin;
	}

	// Rule : 2-hour deadline (caller ensures same-day). Inclusive (Option A).
	static passesDeadline(startMin: number, now: Date): boolean {
		const nowMin = toMinutes(now.getHours(), now.getMinutes());
		return startMin >= nowMin + 120;
	}
}
