import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAppRole } from "@/lib/permissions";
import { compareNatural } from "@/lib/utils";

function csvEscape(value: unknown) {
  if (value === null || value === undefined) return "";
  const text = String(value).replaceAll('"', '""');
  return `"${text}"`;
}

function csv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  return [
    headers.map(csvEscape).join(","),
    ...rows.map((row) => headers.map((header) => csvEscape(row[header])).join(",")),
  ].join("\n");
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ table: string }> },
) {
  await requireAppRole(["ADMIN"]);
  const { table } = await params;
  let rows: Record<string, unknown>[];

  switch (table) {
    case "people":
      rows = (await prisma.person.findMany({
        select: { id: true, name: true, roleType: true, email: true, active: true },
        orderBy: [{ active: "desc" }, { name: "asc" }],
      }))
        .sort((left, right) => Number(right.active) - Number(left.active) || compareNatural(left.name, right.name))
        .map((row) => ({ ...row }));
      break;
    case "semesters":
      rows = (await prisma.semester.findMany({
        select: {
          id: true,
          name: true,
          startDate: true,
          endDate: true,
          status: true,
          copiedFromSemesterId: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: [{ startDate: "asc" }, { id: "asc" }],
      })).map((row) => ({ ...row }));
      break;
    case "roles":
      rows = (await prisma.roleAssignment.findMany({
        include: { semester: true, role: true, person: true },
        orderBy: [{ semesterId: "asc" }, { role: { name: "asc" } }, { position: "asc" }],
      }))
        .sort((left, right) =>
          compareNatural(left.semester.name, right.semester.name) ||
          compareNatural(left.role.name, right.role.name) ||
          left.position - right.position,
        )
        .map((row) => ({
          semester: row.semester.name,
          role: row.role.name,
          position: row.position,
          person: row.person.name,
          personRoleType: row.person.roleType,
        }));
      break;
    case "pipettes":
      rows = (await prisma.pipette.findMany({
        select: { id: true, room: true, number: true, volumeRange: true },
        orderBy: [{ room: "asc" }, { number: "asc" }],
      }))
        .sort((left, right) => compareNatural(left.room, right.room) || compareNatural(left.number, right.number))
        .map((row) => ({ ...row }));
      break;
    case "inventory":
      rows = (await prisma.inventoryColumn.findMany({
        orderBy: [{ inventoryType: "asc" }, { id: "asc" }],
      })).map((row) => ({ ...row }));
      break;
    case "guidance-library":
      rows = (await prisma.guidanceLibraryItem.findMany({
        orderBy: [{ category: "asc" }, { title: "asc" }],
      })).map((row) => ({ ...row }));
      break;
    case "equipment-checks":
      rows = (await prisma.equipmentCheckOccurrence.findMany({
        select: {
          id: true,
          checkDate: true,
          semesterWeekNumber: true,
          weekPattern: true,
          roomOrArea: true,
          equipmentName: true,
          status: true,
          notes: true,
        },
        orderBy: [{ checkDate: "asc" }, { roomOrArea: "asc" }, { equipmentName: "asc" }],
      })).map((row) => ({ ...row }));
      break;
    case "daily-duties":
      rows = (await prisma.taskOccurrence.findMany({
        where: { template: { category: "DAILY_DUTY" } },
        include: { template: true, assignments: { include: { person: true }, orderBy: { position: "asc" } } },
        orderBy: [{ dutyDate: "asc" }, { templateId: "asc" }],
      })).map((row) => ({
        date: row.dutyDate,
        duty: row.template.title,
        assignedPeople: row.assignments.map((assignment) => assignment.person.name).join("; "),
        status: row.status,
        notes: row.notes,
      }));
      break;
    case "cleaning":
      rows = (await prisma.cleaningOccurrence.findMany({
        include: { assignments: { include: { person: true }, orderBy: { position: "asc" } } },
        orderBy: [{ startDate: "asc" }, { id: "asc" }],
      })).map((row) => ({
        taskType: row.taskType,
        roomOrArea: row.roomOrArea,
        startDate: row.startDate,
        endDate: row.endDate,
        weekNumber: row.weekNumber,
        item: row.item,
        assignedPeople: row.assignments.map((assignment) => assignment.person.name).join("; "),
        status: row.status,
        notes: row.notes,
      }));
      break;
    case "waste-disposal":
      rows = (await prisma.wasteDisposalRecord.findMany({
        include: { assignments: { include: { person: true }, orderBy: { position: "asc" } }, supervisor: true },
        orderBy: [{ disposalDate: { sort: "asc", nulls: "last" } }, { id: "asc" }],
      })).map((row) => ({
        month: row.month,
        disposalDate: row.disposalDate,
        disposalTime: row.disposalTime,
        assignedPeople: row.assignments.map((assignment) => assignment.person.name).join("; "),
        documentSubmissionDeadline: row.documentSubmissionDeadline,
        normalWasteCans: row.normalWasteCans,
        halogenWasteCans: row.halogenWasteCans,
        totalCans: row.totalCans,
        status: row.status,
        supervisorConfirmationStatus: row.supervisorConfirmationStatus,
        supervisor: row.supervisor?.name,
        notes: row.notes,
      }));
      break;
    case "compliance":
      rows = (await prisma.complianceRecord.findMany({
        include: { module: true, person: true, checkedBy: true },
        orderBy: [{ moduleId: "asc" }, { personId: "asc" }],
      })).map((row) => ({
        module: row.module.name,
        person: row.person.name,
        status: row.status,
        checkedBy: row.checkedBy?.name,
        checkedAt: row.checkedAt,
        notes: row.notes,
      }));
      break;
    case "safety":
      rows = (await prisma.safetySchedule.findMany({
        include: { assignments: { include: { person: true }, orderBy: { position: "asc" } } },
        orderBy: [{ date: "asc" }, { id: "asc" }],
      })).map((row) => ({
        date: row.date,
        day: row.day,
        type: row.type,
        topic: row.topic,
        assignedPeople: row.assignments.map((assignment) => assignment.person.name).join("; "),
        status: row.status,
        notes: row.notes,
      }));
      break;
    case "instruments":
      rows = (await prisma.taskOccurrence.findMany({
        where: { template: { category: "SPECIALIST_INSTRUMENT" } },
        include: { template: true, assignments: { include: { person: true }, orderBy: { position: "asc" } } },
        orderBy: [{ dutyDate: "asc" }, { templateId: "asc" }],
      })).map((row) => ({
        instrument: row.template.title,
        date: row.dutyDate,
        assignedPeople: row.assignments.map((assignment) => assignment.person.name).join("; "),
        status: row.status,
        notes: row.notes,
      }));
      break;
    default:
      return NextResponse.json({ error: "Unknown export." }, { status: 404 });
  }

  return new NextResponse(csv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${table}.csv"`,
    },
  });
}
