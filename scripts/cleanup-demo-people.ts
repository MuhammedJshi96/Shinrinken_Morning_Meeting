import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client";
import {
  DAILY_DUTY_ROLE_TYPES,
  GENERAL_DUTY_ROLE_TYPES,
  ROOM_CLEANING_ROLE_TYPES,
  STUDENT_ROLE_TYPES,
  ADMIN_ACCESS_ROLE_TYPES,
  HOST_ACCESS_ROLE_TYPES,
} from "../lib/person-rules";
import { rebuildDutyCounts } from "../lib/duty-counts";

const prisma = new PrismaClient({
  adapter: new PrismaBetterSqlite3({
    url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
  }),
});

type PersonLite = {
  id: number;
  name: string;
  roleType: string;
  active: boolean;
};

function allowed(person: PersonLite | null | undefined, roleTypes: readonly string[]) {
  return Boolean(person?.active && roleTypes.includes(person.roleType));
}

function nextCandidate(candidates: PersonLite[], usedIds: Set<number>, salt: number) {
  const available = candidates.filter((person) => !usedIds.has(person.id));
  const source = available.length ? available : candidates;
  if (source.length === 0) throw new Error("No eligible candidate exists for cleanup.");
  return source[Math.abs(salt) % source.length];
}

async function replaceDutyAssignments(
  candidates: PersonLite[],
  roleTypes: readonly string[],
  category?: string,
) {
  const assignments = await prisma.dutyAssignment.findMany({
    include: {
      person: true,
      occurrence: { include: { template: true } },
    },
    orderBy: { id: "asc" },
  });

  for (const assignment of assignments) {
    if (category && assignment.occurrence.template.category !== category) continue;
    if (allowed(assignment.person, roleTypes)) continue;

    const existing = await prisma.dutyAssignment.findMany({
      where: { occurrenceId: assignment.occurrenceId, NOT: { id: assignment.id } },
      select: { personId: true },
    });
    const replacement = nextCandidate(candidates, new Set(existing.map((item) => item.personId)), assignment.id);
    await prisma.dutyAssignment.update({ where: { id: assignment.id }, data: { personId: replacement.id } });
  }
}

async function replaceEquipmentAssignments(candidates: PersonLite[]) {
  const assignments = await prisma.equipmentCheckAssignment.findMany({
    include: { person: true },
    orderBy: { id: "asc" },
  });
  for (const assignment of assignments) {
    if (allowed(assignment.person, GENERAL_DUTY_ROLE_TYPES)) continue;
    const existing = await prisma.equipmentCheckAssignment.findMany({
      where: { occurrenceId: assignment.occurrenceId, NOT: { id: assignment.id } },
      select: { personId: true },
    });
    const replacement = nextCandidate(candidates, new Set(existing.map((item) => item.personId)), assignment.id);
    await prisma.equipmentCheckAssignment.update({ where: { id: assignment.id }, data: { personId: replacement.id } });
  }
}

async function replacePipetteAssignments(candidates: PersonLite[]) {
  const schedules = await prisma.pipetteCheckSchedule.findMany({ include: { assignedPerson: true }, orderBy: { id: "asc" } });
  for (const schedule of schedules) {
    if (!schedule.assignedPersonId || allowed(schedule.assignedPerson, GENERAL_DUTY_ROLE_TYPES)) continue;
    const replacement = nextCandidate(candidates, new Set(), schedule.id);
    await prisma.pipetteCheckSchedule.update({ where: { id: schedule.id }, data: { assignedPersonId: replacement.id } });
  }

  const checks = await prisma.pipetteCheckOccurrence.findMany({ include: { assignedPerson: true }, orderBy: { id: "asc" } });
  for (const check of checks) {
    if (!check.assignedPersonId || allowed(check.assignedPerson, GENERAL_DUTY_ROLE_TYPES)) continue;
    const replacement = nextCandidate(candidates, new Set(), check.id);
    await prisma.pipetteCheckOccurrence.update({ where: { id: check.id }, data: { assignedPersonId: replacement.id } });
  }
}

async function replaceCleaningData(generalCandidates: PersonLite[], roomCandidates: PersonLite[]) {
  const occurrenceAssignments = await prisma.cleaningOccurrenceAssignment.findMany({
    include: { person: true },
    orderBy: { id: "asc" },
  });
  for (const assignment of occurrenceAssignments) {
    if (allowed(assignment.person, GENERAL_DUTY_ROLE_TYPES)) continue;
    const existing = await prisma.cleaningOccurrenceAssignment.findMany({
      where: { occurrenceId: assignment.occurrenceId, NOT: { id: assignment.id } },
      select: { personId: true },
    });
    const replacement = nextCandidate(generalCandidates, new Set(existing.map((item) => item.personId)), assignment.id);
    await prisma.cleaningOccurrenceAssignment.update({ where: { id: assignment.id }, data: { personId: replacement.id } });
  }

  const memberships = await prisma.cleaningGroupMember.findMany({ include: { person: true }, orderBy: { id: "asc" } });
  for (const membership of memberships) {
    if (allowed(membership.person, ROOM_CLEANING_ROLE_TYPES)) continue;
    const existing = await prisma.cleaningGroupMember.findMany({
      where: { groupId: membership.groupId, NOT: { id: membership.id } },
      select: { personId: true },
    });
    const replacement = nextCandidate(roomCandidates, new Set(existing.map((item) => item.personId)), membership.id);
    await prisma.cleaningGroupMember.update({ where: { id: membership.id }, data: { personId: replacement.id } });
  }
}

async function replaceSafetyAndWaste(generalCandidates: PersonLite[]) {
  const safety = await prisma.safetyAssignment.findMany({ include: { person: true }, orderBy: { id: "asc" } });
  for (const assignment of safety) {
    if (allowed(assignment.person, GENERAL_DUTY_ROLE_TYPES)) continue;
    const existing = await prisma.safetyAssignment.findMany({
      where: { scheduleId: assignment.scheduleId, NOT: { id: assignment.id } },
      select: { personId: true },
    });
    const replacement = nextCandidate(generalCandidates, new Set(existing.map((item) => item.personId)), assignment.id);
    await prisma.safetyAssignment.update({ where: { id: assignment.id }, data: { personId: replacement.id } });
  }

  const waste = await prisma.wasteDisposalAssignment.findMany({ include: { person: true }, orderBy: { id: "asc" } });
  for (const assignment of waste) {
    if (allowed(assignment.person, GENERAL_DUTY_ROLE_TYPES)) continue;
    const existing = await prisma.wasteDisposalAssignment.findMany({
      where: { recordId: assignment.recordId, NOT: { id: assignment.id } },
      select: { personId: true },
    });
    const replacement = nextCandidate(generalCandidates, new Set(existing.map((item) => item.personId)), assignment.id);
    await prisma.wasteDisposalAssignment.update({ where: { id: assignment.id }, data: { personId: replacement.id } });
  }
}

async function cleanupCompliance(studentCandidates: PersonLite[]) {
  await prisma.complianceRecord.deleteMany({
    where: {
      OR: [
        { person: { active: false } },
        { person: { roleType: { notIn: [...STUDENT_ROLE_TYPES] } } },
      ],
    },
  });

  const semester = await prisma.semester.findFirst({ where: { status: "ACTIVE" } });
  if (!semester) return;
  const modules = await prisma.complianceModule.findMany();
  await prisma.$transaction(
    modules.flatMap((module) =>
      studentCandidates.map((student) =>
        prisma.complianceRecord.upsert({
          where: {
            semesterId_moduleId_personId: {
              semesterId: semester.id,
              moduleId: module.id,
              personId: student.id,
            },
          },
          create: { semesterId: semester.id, moduleId: module.id, personId: student.id, status: "NOT_STARTED" },
          update: {},
        }),
      ),
    ),
  );
}

async function cleanupLocalAccessProfiles() {
  const profiles = await prisma.localAccessProfile.findMany({ include: { person: true } });
  for (const profile of profiles) {
    const valid =
      profile.person?.active &&
      ((profile.appRole === "ADMIN" && (ADMIN_ACCESS_ROLE_TYPES as readonly string[]).includes(profile.person.roleType)) ||
        (profile.appRole === "MORNING_HOLDER" && (HOST_ACCESS_ROLE_TYPES as readonly string[]).includes(profile.person.roleType)) ||
        (profile.appRole === "MEMBER" && (STUDENT_ROLE_TYPES as readonly string[]).includes(profile.person.roleType)) ||
        (profile.appRole === "SUPERVISOR" && profile.person.roleType === "supervisor"));
    if (!valid) {
      await prisma.localAccessProfile.delete({ where: { id: profile.id } });
    }
  }
}

async function deleteUnusedDemoPeople() {
  const demoPeople = await prisma.person.findMany({
    where: {
      OR: [
        { name: { startsWith: "Archived placeholder " } },
        { name: "Local Admin Profile (legacy)" },
        { active: false },
      ],
    },
    include: {
      _count: {
        select: {
          localAccessProfiles: true,
          roleAssignments: true,
          dutyAssignments: true,
          taskChecks: true,
          dutyCounts: true,
          equipmentAssignments: true,
          equipmentChecks: true,
          pipetteSchedules: true,
          pipetteAssignments: true,
          pipetteChecks: true,
          cleaningMemberships: true,
          cleaningAssignments: true,
          complianceOwned: true,
          complianceRecords: true,
          complianceChecks: true,
          wasteAssignments: true,
          wasteSupervisions: true,
          safetyAssignments: true,
        },
      },
    },
  });

  let deleted = 0;
  let retained = 0;
  for (const person of demoPeople) {
    const hasLinks = Object.values(person._count).some((count) => count > 0);
    if (hasLinks) {
      retained += 1;
      continue;
    }
    await prisma.person.delete({ where: { id: person.id } });
    deleted += 1;
  }
  return { deleted, retained };
}

async function clearInactiveAuditLinks() {
  const inactive = await prisma.person.findMany({
    where: { active: false },
    select: { id: true },
  });
  const inactiveIds = inactive.map((person) => person.id);
  if (inactiveIds.length === 0) return;

  await prisma.taskOccurrence.updateMany({ where: { checkedById: { in: inactiveIds } }, data: { checkedById: null } });
  await prisma.equipmentCheckOccurrence.updateMany({ where: { checkedById: { in: inactiveIds } }, data: { checkedById: null } });
  await prisma.pipetteCheckOccurrence.updateMany({ where: { checkedById: { in: inactiveIds } }, data: { checkedById: null } });
  await prisma.complianceRecord.updateMany({ where: { checkedById: { in: inactiveIds } }, data: { checkedById: null } });
}

const people = await prisma.person.findMany({ orderBy: { id: "asc" } });
const students = people.filter((person) => allowed(person, STUDENT_ROLE_TYPES));
const dailyCandidates = people.filter((person) => allowed(person, DAILY_DUTY_ROLE_TYPES));
const generalCandidates = people.filter((person) => allowed(person, GENERAL_DUTY_ROLE_TYPES));
const roomCandidates = people.filter((person) => allowed(person, ROOM_CLEANING_ROLE_TYPES));

await replaceDutyAssignments(dailyCandidates, DAILY_DUTY_ROLE_TYPES, "DAILY_DUTY");
await replaceDutyAssignments(generalCandidates, GENERAL_DUTY_ROLE_TYPES, "SPECIALIST_INSTRUMENT");
await replaceEquipmentAssignments(generalCandidates);
await replacePipetteAssignments(generalCandidates);
await replaceCleaningData(generalCandidates, roomCandidates);
await replaceSafetyAndWaste(generalCandidates);
await cleanupCompliance(students);
await cleanupLocalAccessProfiles();
await clearInactiveAuditLinks();

const semesters = await prisma.semester.findMany();
for (const semester of semesters) {
  await rebuildDutyCounts(prisma, semester.id);
}

const deletionResult = await deleteUnusedDemoPeople();
const remainingDemo = await prisma.person.findMany({
  where: {
    OR: [
      { name: { startsWith: "Archived placeholder " } },
      { name: "Local Admin Profile (legacy)" },
      { active: false },
    ],
  },
  select: { id: true, name: true },
  orderBy: { id: "asc" },
});

console.log("Demo cleanup complete.");
console.log(`Deleted unused demo people: ${deletionResult.deleted}`);
console.log(`Retained linked inactive records: ${deletionResult.retained}`);
console.log(`Remaining hidden inactive records: ${remainingDemo.length}`);
for (const person of remainingDemo) console.log(`- ${person.id}: ${person.name}`);

await prisma.$disconnect();
