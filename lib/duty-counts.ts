import type { PrismaClient } from "@/generated/prisma/client";
import {
  DAILY_DUTY_STATUSES,
} from "@/lib/status-options";

export async function rebuildDutyCounts(prisma: PrismaClient, semesterId: number) {
  const occurrences = await prisma.taskOccurrence.findMany({
    where: { semesterId, template: { category: "DAILY_DUTY" } },
    include: { template: true, assignments: true },
  });

  const totals = new Map<
    string,
    {
      personId: number;
      taskKey: string;
      assignedCount: number;
      completedCount: number;
      missedCount: number;
      lastAssignedDate: Date | null;
      lastCompletedDate: Date | null;
    }
  >();

  for (const occurrence of occurrences) {
    for (const assignment of occurrence.assignments) {
      const key = `${assignment.personId}:${occurrence.template.key}`;
      const total = totals.get(key) ?? {
        personId: assignment.personId,
        taskKey: occurrence.template.key,
        assignedCount: 0,
        completedCount: 0,
        missedCount: 0,
        lastAssignedDate: null,
        lastCompletedDate: null,
      };
      total.assignedCount += 1;
      if (!total.lastAssignedDate || total.lastAssignedDate < occurrence.dutyDate) {
        total.lastAssignedDate = occurrence.dutyDate;
      }
      if (occurrence.status === DAILY_DUTY_STATUSES.COMPLETED) {
        total.completedCount += 1;
        if (!total.lastCompletedDate || total.lastCompletedDate < occurrence.dutyDate) {
          total.lastCompletedDate = occurrence.dutyDate;
        }
      }
      if (occurrence.status === DAILY_DUTY_STATUSES.NOT_COMPLETED) {
        total.missedCount += 1;
      }
      totals.set(key, total);
    }
  }

  await prisma.dutyCount.deleteMany({ where: { semesterId } });
  if (totals.size) {
    await prisma.dutyCount.createMany({
      data: [...totals.values()].map((total) => ({
        semesterId,
        ...total,
      })),
    });
  }
}

export function assignmentBalance(
  count: number,
  average: number,
): "LOW" | "BALANCED" | "HIGH" {
  if (count < average - 1) return "LOW";
  if (count > average + 1) return "HIGH";
  return "BALANCED";
}
