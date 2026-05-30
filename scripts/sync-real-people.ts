import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaBetterSqlite3({
    url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
  }),
});

type RealPerson = {
  slot?: string;
  name: string;
  roleType: string;
  aliases?: string[];
};

const realPeople: RealPerson[] = [
  { slot: "Student 1", name: "Tanvir", roleType: "phd_student" },
  { slot: "Student 2", name: "Yankun", roleType: "phd_student" },
  { slot: "Student 3", name: "Meng", roleType: "phd_student" },
  { slot: "Student 4", name: "Kaya", roleType: "phd_student" },
  { slot: "Student 5", name: "Shin", roleType: "master_student" },
  { slot: "Student 6", name: "Matar", roleType: "master_student" },
  { slot: "Student 7", name: "Mori", roleType: "master_student" },
  { slot: "Student 8", name: "Jonathan", roleType: "master_student" },
  { slot: "Student 9", name: "Kita", roleType: "master_student" },
  { slot: "Student 10", name: "Ryu", roleType: "master_student" },
  { slot: "Student 11", name: "Kotoge", roleType: "master_student" },
  { slot: "Student 12", name: "Nagao", roleType: "master_student" },
  { slot: "Student 13", name: "Ono", roleType: "master_student" },
  { slot: "Student 14", name: "Lee", roleType: "master_student" },
  { slot: "Student 15", name: "Kawasaki", roleType: "master_student" },
  { slot: "Student 16", name: "Danke", roleType: "master_student" },
  { slot: "Student 17", name: "Fei", roleType: "master_student" },
  { slot: "Student 18", name: "Zheng", roleType: "master_student" },
  { slot: "Student 19", name: "Jeshi", roleType: "research_student", aliases: ["Muhammed Al-Jeshi"] },
  { slot: "Student 20", name: "Goto", roleType: "bachelor_student" },
  { slot: "Student 21", name: "Kuriyama", roleType: "bachelor_student" },
  { slot: "Student 22", name: "Tano", roleType: "bachelor_student" },
  { slot: "Student 23", name: "Nagano", roleType: "bachelor_student" },

  { slot: "Staff 1", name: "Tomimatsu", roleType: "staff" },
  { slot: "Staff 2", name: "Dr. Xu", roleType: "staff" },
  { slot: "Staff 3", name: "Dr. Isa", roleType: "staff" },
  { slot: "Staff 4", name: "Dr. Wang", roleType: "staff" },
  { slot: "Staff 5", name: "Inoue", roleType: "staff" },
  { slot: "Staff 6", name: "Dr. Nagata", roleType: "staff" },
  { slot: "Staff 7", name: "Dr. Matsumoto", roleType: "staff" },
  { slot: "Staff 8", name: "Dr. Waleed", roleType: "postdoc" },
  { slot: "Staff 9", name: "Dr. Moataz", roleType: "postdoc" },
  { slot: "Staff 10", name: "Dr. Amira", roleType: "postdoc" },
  { slot: "Staff 11", name: "Dr. Moustafa", roleType: "postdoc" },
  { slot: "Staff 12", name: "Takehara", roleType: "postdoc" },
  { slot: "Staff 13", name: "Tajika", roleType: "secretary" },
  { slot: "Staff 14", name: "Watanabe", roleType: "secretary" },
  { slot: "Demo Supervisor", name: "Atsushi KUME (Professor)", roleType: "supervisor" },
  { slot: "Staff 15", name: "Kuniyoshi SHIMIZU", roleType: "supervisor" },
];

async function mergePersonReferences(sourceId: number, targetId: number) {
  if (sourceId === targetId) return;
  await prisma.$transaction(async (tx) => {
    await tx.localAccessProfile.updateMany({ where: { personId: sourceId }, data: { personId: targetId } });
    await tx.roleAssignment.updateMany({ where: { personId: sourceId }, data: { personId: targetId } });
    await tx.taskOccurrence.updateMany({ where: { checkedById: sourceId }, data: { checkedById: targetId } });
    await tx.equipmentCheckOccurrence.updateMany({ where: { checkedById: sourceId }, data: { checkedById: targetId } });
    await tx.pipetteCheckSchedule.updateMany({ where: { assignedPersonId: sourceId }, data: { assignedPersonId: targetId } });
    await tx.pipetteCheckOccurrence.updateMany({ where: { assignedPersonId: sourceId }, data: { assignedPersonId: targetId } });
    await tx.pipetteCheckOccurrence.updateMany({ where: { checkedById: sourceId }, data: { checkedById: targetId } });
    await tx.cleaningOccurrenceAssignment.updateMany({ where: { personId: sourceId }, data: { personId: targetId } });
    await tx.complianceModule.updateMany({ where: { personInChargeId: sourceId }, data: { personInChargeId: targetId } });
    await tx.complianceRecord.updateMany({ where: { checkedById: sourceId }, data: { checkedById: targetId } });
    await tx.wasteDisposalAssignment.updateMany({ where: { personId: sourceId }, data: { personId: targetId } });
    await tx.wasteDisposalRecord.updateMany({ where: { supervisorId: sourceId }, data: { supervisorId: targetId } });
    await tx.safetyAssignment.updateMany({ where: { personId: sourceId }, data: { personId: targetId } });

    const dutyAssignments = await tx.dutyAssignment.findMany({ where: { personId: sourceId } });
    for (const assignment of dutyAssignments) {
      const conflict = await tx.dutyAssignment.findFirst({
        where: { occurrenceId: assignment.occurrenceId, personId: targetId },
      });
      if (conflict) {
        await tx.dutyAssignment.delete({ where: { id: assignment.id } });
      } else {
        await tx.dutyAssignment.update({ where: { id: assignment.id }, data: { personId: targetId } });
      }
    }

    const equipmentAssignments = await tx.equipmentCheckAssignment.findMany({ where: { personId: sourceId } });
    for (const assignment of equipmentAssignments) {
      const conflict = await tx.equipmentCheckAssignment.findFirst({
        where: { occurrenceId: assignment.occurrenceId, personId: targetId },
      });
      if (conflict) {
        await tx.equipmentCheckAssignment.delete({ where: { id: assignment.id } });
      } else {
        await tx.equipmentCheckAssignment.update({ where: { id: assignment.id }, data: { personId: targetId } });
      }
    }

    const cleaningMemberships = await tx.cleaningGroupMember.findMany({ where: { personId: sourceId } });
    for (const membership of cleaningMemberships) {
      const conflict = await tx.cleaningGroupMember.findFirst({
        where: { groupId: membership.groupId, personId: targetId },
      });
      if (conflict) {
        await tx.cleaningGroupMember.delete({ where: { id: membership.id } });
      } else {
        await tx.cleaningGroupMember.update({ where: { id: membership.id }, data: { personId: targetId } });
      }
    }

    const counts = await tx.dutyCount.findMany({ where: { personId: sourceId } });
    for (const count of counts) {
      const target = await tx.dutyCount.findFirst({
        where: { semesterId: count.semesterId, personId: targetId, taskKey: count.taskKey },
      });
      if (target) {
        await tx.dutyCount.update({
          where: { id: target.id },
          data: {
            assignedCount: target.assignedCount + count.assignedCount,
            completedCount: target.completedCount + count.completedCount,
            missedCount: target.missedCount + count.missedCount,
            lastAssignedDate:
              !target.lastAssignedDate || (count.lastAssignedDate && count.lastAssignedDate > target.lastAssignedDate)
                ? count.lastAssignedDate
                : target.lastAssignedDate,
            lastCompletedDate:
              !target.lastCompletedDate || (count.lastCompletedDate && count.lastCompletedDate > target.lastCompletedDate)
                ? count.lastCompletedDate
                : target.lastCompletedDate,
          },
        });
        await tx.dutyCount.delete({ where: { id: count.id } });
      } else {
        await tx.dutyCount.update({ where: { id: count.id }, data: { personId: targetId } });
      }
    }

    const complianceRecords = await tx.complianceRecord.findMany({ where: { personId: sourceId } });
    for (const record of complianceRecords) {
      const conflict = await tx.complianceRecord.findFirst({
        where: { semesterId: record.semesterId, moduleId: record.moduleId, personId: targetId },
      });
      if (conflict) {
        await tx.complianceRecord.delete({ where: { id: record.id } });
      } else {
        await tx.complianceRecord.update({ where: { id: record.id }, data: { personId: targetId } });
      }
    }
  });
}

async function findByAnyName(names: string[]) {
  return prisma.person.findFirst({
    where: { OR: names.map((name) => ({ name })) },
    orderBy: { id: "asc" },
  });
}

async function syncPerson(person: RealPerson) {
  const target = await findByAnyName([person.name, ...(person.aliases ?? [])]);
  const slotPerson = person.slot ? await prisma.person.findFirst({ where: { name: person.slot } }) : null;

  if (target && slotPerson && target.id !== slotPerson.id) {
    await mergePersonReferences(slotPerson.id, target.id);
    await prisma.person.update({
      where: { id: target.id },
      data: { name: person.name, roleType: person.roleType, active: true },
    });
    await prisma.person.update({
      where: { id: slotPerson.id },
      data: { name: `Archived placeholder ${person.slot}`, active: false },
    });
    return;
  }

  const record = target ?? slotPerson;
  if (record) {
    await prisma.person.update({
      where: { id: record.id },
      data: { name: person.name, roleType: person.roleType, active: true },
    });
    return;
  }

  await prisma.person.create({
    data: { name: person.name, roleType: person.roleType, active: true },
  });
}

for (const person of realPeople) {
  await syncPerson(person);
}

const activeRealNames = new Set(realPeople.map((person) => person.name));
const leftovers = await prisma.person.findMany({
  where: {
    OR: [
      { name: { startsWith: "Student " } },
      { name: { startsWith: "Staff " } },
      { name: "Demo Admin" },
    ],
  },
});
for (const leftover of leftovers) {
  if (activeRealNames.has(leftover.name)) continue;
  await prisma.person.update({
    where: { id: leftover.id },
    data: {
      name: leftover.name === "Demo Admin" ? "Local Admin Profile (legacy)" : `Archived placeholder ${leftover.name}`,
      active: false,
    },
  });
}

const profiles = await prisma.localAccessProfile.findMany({ include: { person: true } });
for (const profile of profiles) {
  if (!profile.person) continue;
  const label =
    profile.appRole === "ADMIN"
      ? `${profile.person.name} - admin access`
      : profile.appRole === "MORNING_HOLDER"
        ? `${profile.person.name} - host access`
        : profile.appRole === "SUPERVISOR"
          ? `${profile.person.name} - supervisor access`
          : `${profile.person.name} - student access`;
  await prisma.localAccessProfile.update({ where: { id: profile.id }, data: { label } });
}

const summary = await prisma.person.groupBy({
  by: ["roleType"],
  where: { active: true },
  _count: { _all: true },
});
console.log("Real people synced.");
for (const row of summary.sort((left, right) => left.roleType.localeCompare(right.roleType))) {
  console.log(`${row.roleType}: ${row._count._all}`);
}

await prisma.$disconnect();
