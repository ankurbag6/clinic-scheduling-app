export type AppointmentType = 'INITIAL' | 'STANDARD' | 'CHECK_IN';

export const APPOINTMENT_DURATIONS: Record<AppointmentType, number> = {
  INITIAL: 90,
  STANDARD: 60,
  CHECK_IN: 30,
};

export type AppointmentStatus = 'BOOKED' | 'CANCELLED';