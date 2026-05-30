import { mkdir } from "node:fs/promises";
import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client";
import { EXTRA_MODULE_CATEGORY } from "../lib/extra-modules";
import {
  CLEANING_STATUSES,
  COMPLIANCE_STATUSES,
  DAILY_DUTY_STATUSES,
  EQUIPMENT_STATUSES,
  PIPETTE_STATUSES,
  SAFETY_STATUSES,
  SEMESTER_STATUSES,
  SUPERVISOR_CONFIRMATION_STATUSES,
  WASTE_STATUSES,
} from "../lib/status-options";
import { WORKBOOK_MODULE_SETTING_KEYS } from "../lib/workbook-module-settings";

const prisma = new PrismaClient({
  adapter: new PrismaBetterSqlite3({
    url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
  }),
});

async function countAssignmentState(semesterId: number) {
  const [
    activePeople,
    roleAssignments,
    dutyAssignments,
    dutyCounts,
    equipmentAssignments,
    pipetteSchedulesAssigned,
    pipetteOccurrencesAssigned,
    cleaningGroupMembers,
    cleaningOccurrenceAssignments,
    complianceOwners,
    wasteAssignments,
    safetyAssignments,
    extraModuleRecords,
  ] = await Promise.all([
    prisma.person.count({ where: { active: true } }),
    prisma.roleAssignment.count({ where: { semesterId } }),
    prisma.dutyAssignment.count({ where: { occurrence: { semesterId } } }),
    prisma.dutyCount.count({ where: { semesterId } }),
    prisma.equipmentCheckAssignment.count({ where: { occurrence: { semesterId } } }),
    prisma.pipetteCheckSchedule.count({ where: { assignedPersonId: { not: null } } }),
    prisma.pipetteCheckOccurrence.count({ where: { semesterId, assignedPersonId: { not: null } } }),
    prisma.cleaningGroupMember.count({ where: { group: { semesterId } } }),
    prisma.cleaningOccurrenceAssignment.count({ where: { occurrence: { semesterId } } }),
    prisma.complianceModule.count({ where: { personInChargeId: { not: null } } }),
    prisma.wasteDisposalAssignment.count({ where: { record: { semesterId } } }),
    prisma.safetyAssignment.count({ where: { schedule: { semesterId } } }),
    prisma.taskOccurrence.count({ where: { semesterId, template: { category: EXTRA_MODULE_CATEGORY } } }),
  ]);

  return {
    activePeople,
    roleAssignments,
    dutyAssignments,
    dutyCounts,
    equipmentAssignments,
    pipetteSchedulesAssigned,
    pipetteOccurrencesAssigned,
    cleaningGroupMembers,
    cleaningOccurrenceAssignments,
    complianceOwners,
    wasteAssignments,
    safetyAssignments,
    extraModuleRecords,
  };
}

const semester = await prisma.semester.findFirst({
  where: { status: SEMESTER_STATUSES.ACTIVE },
  select: { id: true, name: true },
});

if (!semester) {
  throw new Error("No active semester was found. Create or activate a semester first.");
}

const before = await countAssignmentState(semester.id);
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const fileName = `pre-assignment-reset-${stamp}.db`;
const backupFolder = path.join(process.cwd(), "backups");
const backupPath = path.join(backupFolder, fileName).replace(/'/g, "''");

await mkdir(backupFolder, { recursive: true });
await prisma.$executeRawUnsafe(`VACUUM INTO '${backupPath}'`);
await prisma.backupLog.create({
  data: {
    fileName,
    backupType: "PRE_ASSIGNMENT_RESET",
    notes: `Automatic backup before clearing assignment memory for ${semester.name}.`,
  },
});

await prisma.$transaction(async (transaction) => {
  await transaction.roleAssignment.deleteMany({ where: { semesterId: semester.id } });
  await transaction.dutyAssignment.deleteMany({ where: { occurrence: { semesterId: semester.id } } });
  await transaction.dutyCount.deleteMany({ where: { semesterId: semester.id } });

  await transaction.taskOccurrence.deleteMany({
    where: { semesterId: semester.id, template: { category: EXTRA_MODULE_CATEGORY } },
  });
  await transaction.taskOccurrence.updateMany({
    where: { semesterId: semester.id, template: { category: "DAILY_DUTY" } },
    data: {
      status: DAILY_DUTY_STATUSES.PENDING,
      checkedById: null,
      checkedDate: null,
      notes: null,
    },
  });
  await transaction.taskOccurrence.updateMany({
    where: { semesterId: semester.id, template: { category: "SPECIALIST_INSTRUMENT" } },
    data: {
      status: CLEANING_STATUSES.NOT_CHECKED,
      checkedById: null,
      checkedDate: null,
      notes: null,
    },
  });

  await transaction.equipmentCheckAssignment.deleteMany({ where: { occurrence: { semesterId: semester.id } } });
  await transaction.equipmentCheckOccurrence.updateMany({
    where: { semesterId: semester.id },
    data: {
      status: EQUIPMENT_STATUSES.NOT_CHECKED,
      checkedById: null,
      checkedAt: null,
      notes: null,
    },
  });

  await transaction.pipetteCheckSchedule.updateMany({ data: { assignedPersonId: null } });
  await transaction.pipetteCheckOccurrence.updateMany({
    where: { semesterId: semester.id },
    data: {
      assignedPersonId: null,
      checkedById: null,
      checkedAt: null,
      notes: null,
      status: PIPETTE_STATUSES.IN_PROGRESS,
    },
  });

  await transaction.cleaningGroupMember.deleteMany({ where: { group: { semesterId: semester.id } } });
  await transaction.cleaningOccurrenceAssignment.deleteMany({ where: { occurrence: { semesterId: semester.id } } });
  await transaction.cleaningOccurrence.updateMany({
    where: { semesterId: semester.id },
    data: {
      status: CLEANING_STATUSES.NOT_CHECKED,
      notes: null,
    },
  });

  await transaction.complianceModule.updateMany({ data: { personInChargeId: null } });
  await transaction.complianceRecord.updateMany({
    where: { semesterId: semester.id },
    data: {
      status: COMPLIANCE_STATUSES.NOT_STARTED,
      checkedById: null,
      checkedAt: null,
      notes: null,
    },
  });

  await transaction.wasteDisposalAssignment.deleteMany({ where: { record: { semesterId: semester.id } } });
  await transaction.wasteDisposalRecord.updateMany({
    where: { semesterId: semester.id },
    data: {
      status: WASTE_STATUSES.NOT_SCHEDULED,
      supervisorConfirmationStatus: SUPERVISOR_CONFIRMATION_STATUSES.PENDING,
      supervisorId: null,
      notes: null,
    },
  });

  await transaction.safetyAssignment.deleteMany({ where: { schedule: { semesterId: semester.id } } });
  await transaction.safetySchedule.updateMany({
    where: { semesterId: semester.id },
    data: {
      status: SAFETY_STATUSES.SCHEDULED,
      notes: null,
    },
  });
  await transaction.appSetting.deleteMany({
    where: {
      key: {
        in: [
          WORKBOOK_MODULE_SETTING_KEYS.NMR_REQUEST_DAYS,
          WORKBOOK_MODULE_SETTING_KEYS.NMR_SYSTEM_RESPONSIBLES,
          WORKBOOK_MODULE_SETTING_KEYS.NMR_REQUEST_ENTRIES,
          WORKBOOK_MODULE_SETTING_KEYS.NMR_SAMPLE_COUNTS,
          WORKBOOK_MODULE_SETTING_KEYS.HPLC_MACHINES,
          WORKBOOK_MODULE_SETTING_KEYS.ORDERING_AREAS,
        ],
      },
    },
  });
});

const after = await countAssignmentState(semester.id);

console.log(`Assignment memory reset for active semester: ${semester.name}`);
console.log(`Backup created first: backups/${fileName}`);
console.table([
  { state: "before", ...before },
  { state: "after", ...after },
]);

await prisma.$disconnect();
