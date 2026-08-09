// Public entry point for the clinic scheduling library.
// This is only for Debugging
import { parse } from "date-fns";
import { BookingService } from "./services/BookingService";
import { AppointmentStore } from "./services/AppointmentStore";

const bookingService: BookingService = new BookingService(
	new AppointmentStore(),
	new Date("2026-06-16T10:00:00"),
);
// Parse "DD-MM-YYYY" string to Date object
const dateString = "17-06-2026";
const parsedDate = parse(dateString, "dd-MM-yyyy", new Date());
console.log(bookingService.getAvailableAppointments(parsedDate, "INITIAL"));
bookingService.bookAppointment("P001", new Date(2026, 5, 18, 10, 0), "INITIAL");
console.log(bookingService.getAvailableAppointments(parsedDate, "INITIAL"));

bookingService.bookAppointment("P001", new Date(2026, 5, 19, 10, 0), "INITIAL");
bookingService.bookAppointment("P001", new Date(2026, 5, 17, 10, 0), "INITIAL");
bookingService.bookAppointment("P001", new Date(2026, 5, 17, 10, 0), "INITIAL");

console.log("bookedAppointmentsByDate::");
const bookedAppointmentsByDate = bookingService.getBookedAppointmentsByDate(
	new Date(),
);
console.log(bookedAppointmentsByDate);
