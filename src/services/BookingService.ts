import { APPOINTMENT_DURATIONS, AppointmentType } from "../types/appointment";
import { AppointmentStore } from "./AppointmentStore";
import { Appointment } from "../models/Appointment";
import { isSameDay } from "date-fns";
import {
	generateTimeSlots,
	getStartAndEndTimeInMinutes,
	toMinutes,
} from "../utils/helper";
import { BookingValidator } from "../validators/BookingValidator";

/**
 * Core scheduling logic for the clinic.
 *
 * Provides the three MVP capabilities:
 *  - getAvailableAppointments: open start times for a type + date (today or future)
 *  - bookAppointment: book a slot, enforcing all clinic business rules
 *  - getBookedAppointmentsByDate: a day's scheduled appointments, sorted by start
 *
 * The clock (`now`) and the appointment store are injected so the
 * today/deadline behaviour is deterministic and the logic never touches
 * the wall clock or a real datastore.
 */
export class BookingService {
	private appointmentStore: AppointmentStore;
	private clock: Date;
	private nextAppointmentId = 1;

	constructor(store?: AppointmentStore, now?: Date) {
		this.appointmentStore = store ?? new AppointmentStore();
		this.clock = now ?? new Date();
	}

	/**
	 * Lists open start times for a given appointment type on a given date.
	 * Inputs are an appointment type and a date (today or future);
	 * @param date
	 * @param appointmentType
	 * @returns string[]
	 */
	getAvailableAppointments(
		date: Date,
		appointmentType: AppointmentType,
	): string[] {
		// Past dates have no availability.
		if (!BookingValidator.isValidDate(this.clock, date)) return [];

		// Filter out the booked slots for the day
		const existing = this.appointmentStore
			.getAll()
			.filter((a) => a.status === "BOOKED" && isSameDay(a.startTime, date));

		// Flag used for 2-hr deadline for appointments booked today
		const isToday = isSameDay(date, this.clock);

		// Return slots which meet all the business rules
		return generateTimeSlots().filter((slot) => {
			const [start, end] = getStartAndEndTimeInMinutes(slot, appointmentType);
			return BookingValidator.isAppointmentSlotLegal(
				start,
				end,
				this.clock,
				isToday,
				existing,
			);
		});
	}

	/**
	 * Books an appointment after enforcing every clinic business rule.
	 * Throws with a specific message on the first rule that fails;
	 * persists the appointment only if all rules pass.
	 */
	bookAppointment(
		patientId: string,
		startTime: Date,
		appointmentType: AppointmentType,
	) {
		if (!BookingValidator.isValidDate(this.clock, startTime))
			throw new Error(`Past date selected: ${startTime}`);
		if (!BookingValidator.isAligned(startTime))
			throw new Error("Appointment must start on the hour or half-hour");

		// Work in minutes-from-midnight; end is derived from the type's duration.
		const start = toMinutes(startTime.getHours(), startTime.getMinutes());
		const end = start + APPOINTMENT_DURATIONS[appointmentType];

		if (!BookingValidator.withinClinicHours(start, end))
			throw new Error("Appointment must be within clinic hours");

		// Only that day's booked appointments can conflict with this one.
		const existing = this.appointmentStore
			.getAll()
			.filter(
				(a) => a.status === "BOOKED" && isSameDay(a.startTime, startTime),
			);

		// The 2-hour deadline applies only when booking for today.
		if (
			isSameDay(startTime, this.clock) &&
			!BookingValidator.passesDeadline(start, this.clock)
		)
			throw new Error("Must book at least 2 hours in advance");

		if (existing.some((a) => BookingValidator.overlaps(start, end, a)))
			throw new Error("Double booking detected");

		// All rules passed — persist with a fresh incrementing id.
		const appointment: Appointment = {
			id: this.nextAppointmentId.toString(),
			patientId,
			startTime,
			status: "BOOKED",
			type: appointmentType,
		};
		this.nextAppointmentId += 1;
		this.appointmentStore.save(appointment);
	}

	/**
	 * gets booked appointments for a particular date for a practictioner
	 * @param currentDate
	 * @returns
	 */
	getBookedAppointmentsByDate(currentDate: Date) {
		return this.appointmentStore.findByDate(currentDate);
	}
}
