import { Appointment } from "../models/Appointment";
import { isSameDay } from "date-fns";

/**
 * In-memory store of booked appointments.
 *
 * The exercise needs no persistence, so this holds appointments in a plain
 * array. It is intentionally a thin storage layer — all scheduling rules
 * live in BookingService/BookingValidator, not here. Injected into
 * BookingService so tests can start from an empty, isolated store.
 */
export class AppointmentStore {
	private appointments: Appointment[] = [];

	getAll(): Appointment[] {
		return this.appointments;
	}

	/** finds booked appointments in the store by date sorted by date. */
	findByDate(currentDate: Date): Appointment[] {
		return this.getAll()
			.filter(
				(appt) =>
					isSameDay(appt.startTime, currentDate) && appt.status === "BOOKED",
			)
			.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
	}

	/** Adds an appointment to the store. */
	save(appointment: Appointment): void {
		this.appointments.push(appointment);
	}
}
