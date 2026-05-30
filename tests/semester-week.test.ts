import { describe, expect, it } from "vitest";
import { assignmentBalance } from "@/lib/duty-counts";
import { semesterWeekNumber, weekPatternFor } from "@/lib/semester-week";
import { compareNatural, localDate } from "@/lib/utils";
import { equipmentSeeds } from "@/prisma/seed-data/equipment";
import { analyticalColumnSeeds, preparativeColumnSeeds } from "@/prisma/seed-data/inventory";
import { pipetteScheduleSeeds, pipetteSeeds } from "@/prisma/seed-data/pipettes";

describe("semester schedule rules", () => {
  const start = localDate("2026-04-01");

  it("uses the semester start date instead of the calendar week", () => {
    expect(semesterWeekNumber(localDate("2026-04-01"), start)).toBe(1);
    expect(semesterWeekNumber(localDate("2026-04-07"), start)).toBe(1);
    expect(semesterWeekNumber(localDate("2026-04-08"), start)).toBe(2);
    expect(weekPatternFor(localDate("2026-04-01"), start)).toBe("FIRST");
    expect(weekPatternFor(localDate("2026-04-08"), start)).toBe("SECOND");
  });

  it("applies the requested fairness colors", () => {
    expect(assignmentBalance(2, 4)).toBe("LOW");
    expect(assignmentBalance(4, 4)).toBe("BALANCED");
    expect(assignmentBalance(6, 4)).toBe("HIGH");
  });

  it("sorts numbered member and equipment labels naturally", () => {
    expect(["Student 1", "Student 10", "Student 2"].sort(compareNatural)).toEqual(["Student 1", "Student 2", "Student 10"]);
    expect(["No.1", "No.10", "No.9"].sort(compareNatural)).toEqual(["No.1", "No.9", "No.10"]);
  });
});

describe("starter seed data counts", () => {
  it("includes all corrected core seed rows", () => {
    expect(equipmentSeeds).toHaveLength(92);
    expect(pipetteSeeds).toHaveLength(24);
    expect(pipetteScheduleSeeds).toHaveLength(24);
    expect(analyticalColumnSeeds).toHaveLength(39);
    expect(preparativeColumnSeeds).toHaveLength(6);
  });
});
