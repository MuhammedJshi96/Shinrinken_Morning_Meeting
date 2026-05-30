import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client";
import { generateSemesterOccurrences } from "../lib/schedule-generation";
import { localDate } from "../lib/utils";
import { COMPLIANCE_STATUSES, SAFETY_STATUSES, SEMESTER_STATUSES } from "../lib/status-options";
import { DEFAULT_GUIDANCE_LIBRARY_ITEMS } from "../lib/guidance-defaults";
import { equipmentSeeds } from "./seed-data/equipment";
import { analyticalColumnSeeds, preparativeColumnSeeds } from "./seed-data/inventory";
import {
  laterWorkbookModules,
  nmrTypes,
  roles,
  rooms,
  safetyTopics,
} from "./seed-data/master-data";
import { pipetteScheduleSeeds, pipetteSeeds } from "./seed-data/pipettes";
import { pipetteModelSeeds } from "./seed-data/pipette-models";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
});
const prisma = new PrismaClient({ adapter });

async function clearDatabase() {
  await prisma.backupLog.deleteMany();
  await prisma.appSetting.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.policyPage.deleteMany();
  await prisma.guidanceLibraryItem.deleteMany();
  await prisma.inventoryColumn.deleteMany();
  await prisma.safetyAssignment.deleteMany();
  await prisma.safetySchedule.deleteMany();
  await prisma.wasteDisposalAssignment.deleteMany();
  await prisma.wasteDisposalRecord.deleteMany();
  await prisma.complianceRecord.deleteMany();
  await prisma.complianceModule.deleteMany();
  await prisma.cleaningOccurrenceAssignment.deleteMany();
  await prisma.cleaningOccurrence.deleteMany();
  await prisma.cleaningGroupMember.deleteMany();
  await prisma.cleaningGroup.deleteMany();
  await prisma.pipetteDetailedMeasurement.deleteMany();
  await prisma.pipetteDetailedCheckSession.deleteMany();
  await prisma.pipetteCheckOccurrence.deleteMany();
  await prisma.pipetteCheckSchedule.deleteMany();
  await prisma.pipette.deleteMany();
  await prisma.pipetteModelCriterion.deleteMany();
  await prisma.pipetteModel.deleteMany();
  await prisma.equipmentCheckAssignment.deleteMany();
  await prisma.equipmentCheckOccurrence.deleteMany();
  await prisma.equipmentCheckTemplate.deleteMany();
  await prisma.equipment.deleteMany();
  await prisma.dutyCount.deleteMany();
  await prisma.dutyAssignment.deleteMany();
  await prisma.taskOccurrence.deleteMany();
  await prisma.taskTemplate.deleteMany();
  await prisma.roleAssignment.deleteMany();
  await prisma.role.deleteMany();
  await prisma.localAccessProfile.deleteMany();
  await prisma.nmrType.deleteMany();
  await prisma.safetyTopic.deleteMany();
  await prisma.room.deleteMany();
  await prisma.semester.deleteMany();
  await prisma.person.deleteMany();
}

function modelSlug(manufacturer: string, series: string, modelCode: string) {
  return `${manufacturer}-${series}-${modelCode}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
}

async function seed() {
  await clearDatabase();

  await prisma.person.createMany({
    data: [
      ...Array.from({ length: 25 }, (_, index) => ({
        name: `Student ${index + 1}`,
        roleType: "master_student",
      })),
      ...Array.from({ length: 25 }, (_, index) => ({
        name: `Staff ${index + 1}`,
        roleType: "staff",
      })),
      { name: "Demo Admin", roleType: "admin" },
      { name: "Demo Supervisor", roleType: "supervisor" },
    ],
  });
  const people = await prisma.person.findMany();
  const personByName = new Map(people.map((person) => [person.name, person]));

  await prisma.localAccessProfile.createMany({
    data: [
      {
        label: "Admin - setup and editing",
        appRole: "ADMIN",
        personId: personByName.get("Demo Admin")!.id,
        isDefault: true,
      },
      {
        label: "Morning meeting holder - confirms daily duties",
        appRole: "MORNING_HOLDER",
        personId: personByName.get("Student 2")!.id,
      },
      {
        label: "Supervisor - later waste confirmation",
        appRole: "SUPERVISOR",
        personId: personByName.get("Demo Supervisor")!.id,
      },
      {
        label: "Lab member - view own and public tasks",
        appRole: "MEMBER",
        personId: personByName.get("Student 1")!.id,
      },
    ],
  });

  await prisma.room.createMany({
    data: rooms.map((code) => ({ code, name: code === "Common" ? "Common areas" : `Room ${code}` })),
  });
  const roomRecords = await prisma.room.findMany();
  const roomByCode = new Map(roomRecords.map((room) => [room.code, room]));

  await prisma.safetyTopic.createMany({
    data: safetyTopics.map((title) => ({ title })),
  });
  await prisma.nmrType.createMany({
    data: nmrTypes.map((name) => ({ name })),
  });

  const semester = await prisma.semester.create({
    data: {
      name: "Demo Semester - Replace Before Real Use",
      startDate: localDate("2026-04-01"),
      endDate: localDate("2026-09-30"),
      status: SEMESTER_STATUSES.ACTIVE,
    },
  });

  for (const [index, name] of roles.entries()) {
    const role = await prisma.role.create({ data: { name } });
    const assigneeName = index < 16 ? `Student ${index + 1}` : `Staff ${index - 15}`;
    await prisma.roleAssignment.create({
      data: {
        semesterId: semester.id,
        roleId: role.id,
        personId: personByName.get(assigneeName)!.id,
        position: 1,
      },
    });
  }

  await prisma.taskTemplate.createMany({
    data: [
      { key: "DRAINING_BOARD", title: "Draining board", category: "DAILY_DUTY", frequency: "DAILY_ROTATING", maxAssignees: 2 },
      { key: "ORGANIC_SOLVENTS_GARBAGE", title: "Organic solvents & garbage", category: "DAILY_DUTY", frequency: "DAILY_ROTATING", maxAssignees: 2 },
      { key: "ROOM_315_CHECKING", title: "315 checking", category: "DAILY_DUTY", frequency: "DAILY_ROTATING", maxAssignees: 2 },
      { key: "LC_QTOF_MS", title: "LC-QTOF-MS (5-601)", category: "SPECIALIST_INSTRUMENT", frequency: "DAILY", maxAssignees: 1 },
      { key: "MPLC_PURE_C850", title: "MPLC PURE C-850", category: "SPECIALIST_INSTRUMENT", frequency: "WEEKLY", maxAssignees: 2 },
    ],
  });

  for (const [index, item] of equipmentSeeds.entries()) {
    const areaCode = item.area.replace("5-", "");
    const room = roomByCode.get(areaCode) ?? roomByCode.get("Common")!;
    const equipment = await prisma.equipment.create({
      data: {
        slug: `equipment-${String(index + 1).padStart(3, "0")}`,
        name: item.name,
        roomId: room.id,
        category: "Routine equipment check",
      },
    });
    await prisma.equipmentCheckTemplate.create({
      data: {
        equipmentId: equipment.id,
        roomId: room.id,
        dayOfWeek: item.dayOfWeek,
        weekPattern: item.weekPattern,
        criteria: item.criteria,
      },
    });
  }

  for (const modelSeed of pipetteModelSeeds) {
    await prisma.pipetteModel.create({
      data: {
        slug: modelSlug(modelSeed.manufacturer, modelSeed.series, modelSeed.modelCode),
        manufacturer: modelSeed.manufacturer,
        series: modelSeed.series,
        modelCode: modelSeed.modelCode,
        displayName: modelSeed.displayName,
        channelType: modelSeed.channelType,
        channels: modelSeed.channels,
        volumeMinUl: modelSeed.volumeMinUl,
        volumeMaxUl: modelSeed.volumeMaxUl,
        incrementUl: modelSeed.incrementUl,
        manualFileName: modelSeed.manualFileName,
        manualPage: modelSeed.manualPage,
        notes: modelSeed.notes,
        criteria: {
          create: modelSeed.criteria.map((criterion, index) => ({
            targetVolumeUl: criterion.targetVolumeUl,
            accuracyPercentLimit: criterion.accuracyPercentLimit,
            accuracyUlLimit: criterion.accuracyUlLimit,
            precisionCvPercentLimit: criterion.precisionCvPercentLimit,
            precisionUlLimit: criterion.precisionUlLimit,
            sequence: index + 1,
            notes: criterion.notes,
          })),
        },
      },
    });
  }

  for (const pipetteSeed of pipetteSeeds) {
    await prisma.pipette.create({
      data: {
        slug: `pipette-${pipetteSeed.room}-${pipetteSeed.number.replace(".", "").toLowerCase()}`,
        room: pipetteSeed.room,
        number: pipetteSeed.number,
        volumeRange: pipetteSeed.volumeRange,
      },
    });
  }
  const pipettes = await prisma.pipette.findMany();
  for (const schedule of pipetteScheduleSeeds) {
    const pipette = pipettes.find(
      (item) => item.room === schedule.room && item.number === schedule.number,
    )!;
    await prisma.pipetteCheckSchedule.create({
      data: {
        pipetteId: pipette.id,
        weekPattern: schedule.weekPattern,
        dayOfWeek: schedule.dayOfWeek,
        assignedPersonPlaceholder: schedule.person,
        assignedPersonId: personByName.get(schedule.person)!.id,
      },
    });
  }

  await prisma.inventoryColumn.createMany({
    data: [
      ...analyticalColumnSeeds.map((item) => ({
        inventoryType: "ANALYTICAL",
        ...item,
      })),
      ...preparativeColumnSeeds.map((columnName) => ({
        inventoryType: "PREPARATIVE",
        columnName,
      })),
    ],
  });

  await prisma.guidanceLibraryItem.createMany({
    data: DEFAULT_GUIDANCE_LIBRARY_ITEMS.map((item) => ({ ...item })),
  });
  await prisma.policyPage.create({
    data: {
      slug: "after-hours-weekend",
      title: "After-hours and weekend experiment policy",
      content:
        "This app does not approve after-hours or weekend experiments. Follow the laboratory policy and request any required approval through the dedicated Slack channel.",
    },
  });

  await prisma.complianceModule.createMany({
    data: [
      { name: "Insurance", personInChargeId: personByName.get("Student 15")!.id },
      { name: "Security software", personInChargeId: personByName.get("Student 6")!.id },
      { name: "Risk assessment", personInChargeId: personByName.get("Staff 3")!.id },
    ],
  });
  const complianceModules = await prisma.complianceModule.findMany();
  await prisma.complianceRecord.createMany({
    data: complianceModules.flatMap((module) =>
      Array.from({ length: 25 }, (_, index) => ({
        semesterId: semester.id,
        moduleId: module.id,
        personId: personByName.get(`Student ${index + 1}`)!.id,
        status: COMPLIANCE_STATUSES.NOT_STARTED,
      })),
    ),
  });

  for (const [index, code] of rooms.filter((room) => room !== "Common").entries()) {
    const group = await prisma.cleaningGroup.create({
      data: { semesterId: semester.id, roomId: roomByCode.get(code)!.id },
    });
    await prisma.cleaningGroupMember.createMany({
      data: Array.from({ length: 5 }, (_, offset) => ({
        groupId: group.id,
        personId: personByName.get(`Student ${((index * 3 + offset) % 25) + 1}`)!.id,
      })),
    });
  }

  await prisma.wasteDisposalRecord.createMany({
    data: ["Apr", "May", "Jun", "Jul", "Aug", "Sep"].map((month) => ({
      semesterId: semester.id,
      month,
      status: "NOT_SCHEDULED",
      supervisorConfirmationStatus: "PENDING",
      supervisorId: personByName.get("Demo Supervisor")!.id,
    })),
  });

  for (const entry of [
    { date: "2026-05-28", type: "PATROL", topic: "Patrol of Experimental Room", person: "Student 4" },
    { date: "2026-06-04", type: "SAFETY_GUIDE", topic: "Fire Prevention", person: "Student 5" },
    { date: "2026-06-11", type: "PATROL", topic: "Patrol of Experimental Room", person: "Student 6" },
    { date: "2026-06-18", type: "SAFETY_GUIDE", topic: "Risk Assessment", person: "Student 7" },
  ]) {
    const date = localDate(entry.date);
    const day = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(date);
    await prisma.safetySchedule.create({
      data: {
        semesterId: semester.id,
        date,
        day,
        type: entry.type,
        topic: entry.topic,
        status: SAFETY_STATUSES.SCHEDULED,
        assignments: { create: [{ personId: personByName.get(entry.person)!.id, position: 1 }] },
      },
    });
  }

  await prisma.appSetting.createMany({
    data: [
      { key: "source_workbook", value: "Morning Meeting Explanation Sheets.xlsx (preserved unchanged)" },
      { key: "later_workbook_modules", value: laterWorkbookModules.join("; ") },
      { key: "storage_decision", value: "Local SQLite and local backups only; OneDrive excluded." },
    ],
  });

  await generateSemesterOccurrences(prisma, semester, { demoHistory: true });

  const equipmentCount = await prisma.equipmentCheckTemplate.count();
  const pipetteCount = await prisma.pipette.count();
  const scheduleCount = await prisma.pipetteCheckSchedule.count();
  const analyticalCount = await prisma.inventoryColumn.count({ where: { inventoryType: "ANALYTICAL" } });
  const preparativeCount = await prisma.inventoryColumn.count({ where: { inventoryType: "PREPARATIVE" } });
  console.log(
    `Seed complete: ${equipmentCount} equipment templates, ${pipetteCount} pipettes, ${scheduleCount} pipette schedules, ${analyticalCount} analytical columns, ${preparativeCount} preparative columns.`,
  );
}

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
