import { CLINIC_CONFIG } from "./constants";
import { APPOINTMENT_DURATIONS, AppointmentType } from "../types/appointment";

/**
 * generates array of starting time slots
 * @returns string[]
 */
export const generateTimeSlots = () => {
	const timeSlots: string[] = [];
	for (let hour = CLINIC_CONFIG.OPENS; hour < CLINIC_CONFIG.CLOSES; hour++) {
		const hh = String(hour).padStart(2, "0");
		timeSlots.push(`${hh}:00`);
		timeSlots.push(`${hh}:30`);
	}
	return timeSlots;
};

// A appointmentslot/time as minutes from midnight. Eg. 9:00 -> 540, 17:00 -> 1020.
export const toMinutes = (hour: number, minute: number) => hour * 60 + minute;

// convert appointmetn slot to minutes  Eg."09:30" -> 570
export const slotToMinutes = (slot: string): number => {
	const [hourText, minuteText] = slot.split(":");
	const hour = Number(hourText);
	const minute = Number(minuteText);
	return toMinutes(hour, minute);
};

// gets start and end times in minutes
export const getStartAndEndTimeInMinutes = (
	slot: string,
	appointmentType: AppointmentType,
): [number, number] => {
	const duration = APPOINTMENT_DURATIONS[appointmentType];
	const slotStart = slotToMinutes(slot);
	const slotEnd = slotStart + duration;
	return [slotStart, slotEnd];
};
