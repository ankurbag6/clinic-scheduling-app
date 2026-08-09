import { describe, expect, it } from "vitest";
import {
	generateTimeSlots,
	toMinutes,
	slotToMinutes,
	getStartAndEndTimeInMinutes,
} from "../../src/utils/helper.js";

describe("generateTimeSlots", () => {
	const slots = generateTimeSlots();

	it("covers 9:00 through 16:30 on the half-hour", () => {
		expect(slots[0]).toBe("09:00");
		expect(slots[slots.length - 1]).toBe("16:30");
		expect(slots).toHaveLength(16); // 8 hours x 2 slots
	});
	it("zero-pads single-digit hours", () => {
		expect(slots).toContain("09:30"); // not "9:30"
	});
	it("never offers a slot at or after closing", () => {
		expect(slots).not.toContain("17:00");
	});
});

describe("toMinutes", () => {
	it("converts hour/minute to minutes-from-midnight", () => {
		expect(toMinutes(9, 0)).toBe(540);
		expect(toMinutes(9, 30)).toBe(570);
		expect(toMinutes(17, 0)).toBe(1020);
		expect(toMinutes(0, 0)).toBe(0);
	});
});

describe("slotToMinutes", () => {
	it("parses an HH:mm slot string into minutes", () => {
		expect(slotToMinutes("09:00")).toBe(540);
		expect(slotToMinutes("09:30")).toBe(570);
		expect(slotToMinutes("16:30")).toBe(990);
	});
});

describe("getStartAndEndTimeInMinutes", () => {
	it("derives end from the appointment type's duration", () => {
		expect(getStartAndEndTimeInMinutes("09:00", "INITIAL")).toEqual([540, 630]); // +90
		expect(getStartAndEndTimeInMinutes("09:00", "STANDARD")).toEqual([
			540, 600,
		]); // +60
		expect(getStartAndEndTimeInMinutes("09:00", "CHECK_IN")).toEqual([
			540, 570,
		]); // +30
	});
	it("computes the latest valid INITIAL slot ending exactly at close", () => {
		expect(getStartAndEndTimeInMinutes("15:30", "INITIAL")).toEqual([
			930, 1020,
		]); // 15:30 -> 17:00
	});
});
