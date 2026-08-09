import { AppointmentStatus, AppointmentType } from "../types/appointment";

/**
 * Core entity : Appointment
 */
export interface Appointment {
	id: string;
	type: AppointmentType;
	startTime: Date;
	patientId: string;
	status: AppointmentStatus;
}
