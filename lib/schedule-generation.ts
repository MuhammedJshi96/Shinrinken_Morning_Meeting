import type { PrismaClient, Semester } from "@/generated/prisma/client";
import { rebuildDutyCounts } from "@/lib/duty-counts";
import {
  DAILY_DUTY_STATUSES,
  EQUIPMENT_STATUSES,
  PIPETTE_STATUSES,
} from "@/lib/status-options";
import { CLEANING_TASK_TYPES } from "@/lib/operational-modules";
import {
  datesBetween,
  semesterWeekNumber,
  weekPatternFor,
} from "@/lib/semester-week";
import { DAILY_DUTY_ROLE_TYPES, GENERAL_DUTY_ROLE_TYPES, HOST_ACCESS_ROLE_TYPES } from "@/lib/person-rules";
import { sortByNaturalName } from "@/lib/utils";

const DAY_MS = 1000 * 60 * 60 * 24;

export async function generateSemesterOccurrences(
  prisma: PrismaClient,
  semester: Semester,
  options: { demoHistory?: boolean } = {},
) {
  const people = sortByNaturalName(await prisma.person.findMany({
    where: { roleType: { in: [...DAILY_DUTY_ROLE_TYPES] }, active: true },
    orderBy: { name: "asc" },
  }));
  const dutyPeople = sortByNaturalName(await prisma.person.findMany({
    where: { roleType: { in: [...GENERAL_DUTY_ROLE_TYPES] }, active: true },
    orderBy: { name: "asc" },
  }));
  const holder = await prisma.person.findFirst({
    where: { active: true, roleType: { in: [...HOST_ACCESS_ROLE_TYPES] } },
  });
  if (people.length === 0) {
    throw new Error("Create at least one active student before generating daily duty schedules.");
  }
  if (dutyPeople.length === 0) {
    throw new Error("Create at least one active duty-eligible member before generating semester schedules.");
  }
  const dates = datesBetween(semester.startDate, semester.endDate);
  const weekdays = dates.filter((date) => date.getUTCDay() >= 1 && date.getUTCDay() <= 5);

  await prisma.taskOccurrence.deleteMany({ where: { semesterId: semester.id } });
  await prisma.equipmentCheckOccurrence.deleteMany({ where: { semesterId: semester.id } });
  await prisma.pipetteCheckOccurrence.deleteMany({ where: { semesterId: semester.id } });
  await prisma.cleaningOccurrence.deleteMany({ where: { semesterId: semester.id } });

  const dailyTemplates = await prisma.taskTemplate.findMany({
    where: { frequency: "DAILY_ROTATING" },
    orderBy: { id: "asc" },
  });

  for (const [dateIndex, date] of weekdays.entries()) {
    for (const [taskIndex, template] of dailyTemplates.entries()) {
      const completedDemoRecord = Boolean(options.demoHistory && dateIndex < 10);
      const person = people[(dateIndex + taskIndex) % people.length];
      await prisma.taskOccurrence.create({
        data: {
          templateId: template.id,
          semesterId: semester.id,
          dutyDate: date,
          status: completedDemoRecord
            ? DAILY_DUTY_STATUSES.COMPLETED
            : DAILY_DUTY_STATUSES.PENDING,
          checkedById: completedDemoRecord ? holder?.id : undefined,
          checkedDate: completedDemoRecord
            ? new Date(date.getTime() + DAY_MS)
            : undefined,
          assignments: {
            create: [{ personId: person.id, position: 1 }],
          },
        },
      });
    }
  }

  const specialistTemplates = await prisma.taskTemplate.findMany({
    where: { category: "SPECIALIST_INSTRUMENT" },
  });
  for (const date of weekdays) {
    for (const template of specialistTemplates) {
      const isLcDaily = template.key === "LC_QTOF_MS";
      const isMplcWeekly = template.key === "MPLC_PURE_C850" && date.getUTCDay() === 1;
      if (!isLcDaily && !isMplcWeekly) continue;
      await prisma.taskOccurrence.create({
        data: {
          templateId: template.id,
          semesterId: semester.id,
          dutyDate: date,
          status: "NOT_CHECKED",
          assignments:
            options.demoHistory && isLcDaily && dutyPeople.length
              ? { create: [{ personId: dutyPeople[0].id, position: 1 }] }
              : undefined,
        },
      });
    }
  }

  const equipmentTemplates = await prisma.equipmentCheckTemplate.findMany({
    include: { equipment: true, room: true },
  });
  for (const date of weekdays) {
    const pattern = weekPatternFor(date, semester.startDate);
    for (const [index, template] of equipmentTemplates.entries()) {
      if (
        template.dayOfWeek !== date.getUTCDay() ||
        template.weekPattern !== pattern
      ) {
        continue;
      }
      const person = dutyPeople[index % dutyPeople.length];
      await prisma.equipmentCheckOccurrence.create({
        data: {
          templateId: template.id,
          equipmentId: template.equipmentId,
          semesterId: semester.id,
          checkDate: date,
          semesterWeekNumber: semesterWeekNumber(date, semester.startDate),
          weekPattern: pattern,
          dayOfWeek: template.dayOfWeek,
          roomOrArea: template.room?.code ?? "Common",
          equipmentName: template.equipment.name,
          status: EQUIPMENT_STATUSES.NOT_CHECKED,
          assignments: {
            create: [{ personId: person.id, position: 1 }],
          },
        },
      });
    }
  }

  const pipetteSchedules = await prisma.pipetteCheckSchedule.findMany();
  let sampleStatusIndex = 0;
  const demoStatuses = [
    PIPETTE_STATUSES.COMPLETED,
    PIPETTE_STATUSES.IN_PROGRESS,
    PIPETTE_STATUSES.MAINTENANCE,
    PIPETTE_STATUSES.CLEANING,
  ];
  for (const date of weekdays) {
    const pattern = weekPatternFor(date, semester.startDate);
    for (const schedule of pipetteSchedules) {
      if (schedule.dayOfWeek !== date.getUTCDay() || schedule.weekPattern !== pattern) {
        continue;
      }
      await prisma.pipetteCheckOccurrence.create({
        data: {
          scheduleId: schedule.id,
          semesterId: semester.id,
          checkDate: date,
          assignedPersonId: schedule.assignedPersonId,
          status:
            options.demoHistory && sampleStatusIndex < 12
              ? demoStatuses[sampleStatusIndex++ % demoStatuses.length]
              : PIPETTE_STATUSES.IN_PROGRESS,
        },
      });
    }
  }

  let roomCleaningGroups = await prisma.cleaningGroup.findMany({
    where: { semesterId: semester.id },
    include: { room: true },
    orderBy: { room: { code: "asc" } },
  });
  if (roomCleaningGroups.length === 0) {
    const rooms = await prisma.room.findMany({
      where: { code: { not: "Common" } },
      orderBy: { code: "asc" },
    });
    await prisma.cleaningGroup.createMany({
      data: rooms.map((room) => ({ semesterId: semester.id, roomId: room.id })),
    });
    roomCleaningGroups = await prisma.cleaningGroup.findMany({
      where: { semesterId: semester.id },
      include: { room: true },
      orderBy: { room: { code: "asc" } },
    });
  }

  for (const date of dates) {
    if (date.getUTCDay() !== 2 && date.getUTCDay() !== 5) continue;
    const dayLabel = date.getUTCDay() === 2 ? "Tuesday" : "Friday";
    for (const group of roomCleaningGroups) {
      await prisma.cleaningOccurrence.create({
        data: {
          semesterId: semester.id,
          taskType: CLEANING_TASK_TYPES.ROOM_CLEANING,
          roomOrArea: group.room.code,
          startDate: date,
          endDate: date,
          weekNumber: semesterWeekNumber(date, semester.startDate),
          item: `${dayLabel} room cleaning`,
          status: "NOT_CHECKED",
        },
      });
    }
  }

  // 813 cleaning starts with Autoclave in semester week 1, as confirmed.
  for (let week = 1; ; week += 1) {
    const startDate = new Date(semester.startDate.getTime() + (week - 1) * 7 * DAY_MS);
    if (startDate > semester.endDate) break;
    const endDate = new Date(Math.min(startDate.getTime() + 6 * DAY_MS, semester.endDate.getTime()));
    const firstPerson = dutyPeople[((week - 1) * 2) % dutyPeople.length];
    const secondPerson = dutyPeople[((week - 1) * 2 + 1) % dutyPeople.length];
    await prisma.cleaningOccurrence.create({
      data: {
        semesterId: semester.id,
        taskType: "813_CLEANING",
        roomOrArea: "813",
        startDate,
        endDate,
        weekNumber: week,
        item: week % 2 === 1 ? "Autoclave" : "Refrigerators",
        status: "NOT_CHECKED",
        assignments: {
          create: [
            { personId: firstPerson.id, position: 1 },
            { personId: secondPerson.id, position: 2 },
          ],
        },
      },
    });
  }

  for (let week = 1; ; week += 1) {
    const startDate = new Date(semester.startDate.getTime() + (week - 1) * 7 * DAY_MS);
    if (startDate > semester.endDate) break;
    const endDate = new Date(Math.min(startDate.getTime() + 6 * DAY_MS, semester.endDate.getTime()));
    await prisma.cleaningOccurrence.create({
      data: {
        semesterId: semester.id,
        taskType: CLEANING_TASK_TYPES.WASH_BASIN,
        roomOrArea: "808 and 809",
        startDate,
        endDate,
        weekNumber: week,
        item: "Wash basin management",
        status: "NOT_CHECKED",
      },
    });
  }

  for (let week = 1; ; week += 1) {
    const startDate = new Date(semester.startDate.getTime() + (week - 1) * 7 * DAY_MS);
    if (startDate > semester.endDate) break;
    const endDate = new Date(Math.min(startDate.getTime() + 6 * DAY_MS, semester.endDate.getTime()));
    await prisma.cleaningOccurrence.create({
      data: {
        semesterId: semester.id,
        taskType: CLEANING_TASK_TYPES.FREEZE_DRYER,
        roomOrArea: "5-809",
        startDate,
        endDate,
        weekNumber: week,
        item: "Freeze Dryer No.1 and No.2",
        status: "NOT_CHECKED",
      },
    });
  }

  for (let date = new Date(semester.startDate); date <= semester.endDate; date = new Date(date.getTime() + DAY_MS)) {
    if (date.getUTCDay() !== 4) continue;
    await prisma.cleaningOccurrence.create({
      data: {
        semesterId: semester.id,
        taskType: CLEANING_TASK_TYPES.CARDBOARD,
        roomOrArea: "All rooms",
        startDate: date,
        endDate: date,
        weekNumber: semesterWeekNumber(date, semester.startDate),
        item: "Cardboard and shredded paper collection",
        status: "NOT_CHECKED",
      },
    });
  }

  await rebuildDutyCounts(prisma, semester.id);
}
