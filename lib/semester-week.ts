import { localDate } from "@/lib/utils";

const DAY_MS = 1000 * 60 * 60 * 24;

export function semesterWeekNumber(checkDate: Date, startDate: Date) {
  const elapsedDays = Math.floor(
    (checkDate.getTime() - startDate.getTime()) / DAY_MS,
  );
  return Math.floor(elapsedDays / 7) + 1;
}

export function weekPatternFor(checkDate: Date, startDate: Date) {
  return semesterWeekNumber(checkDate, startDate) % 2 === 1
    ? "FIRST"
    : "SECOND";
}

export function datesBetween(startDate: Date, endDate: Date) {
  const dates: Date[] = [];
  for (
    let current = new Date(startDate);
    current <= endDate;
    current = new Date(current.getTime() + DAY_MS)
  ) {
    dates.push(current);
  }
  return dates;
}

export function demoSemesterDates() {
  return {
    startDate: localDate("2026-04-01"),
    endDate: localDate("2026-09-30"),
  };
}
