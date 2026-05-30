import Link from "next/link";
import { Activity, ClipboardCheck, Compass, Users } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { StatCard } from "@/components/dashboard/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { DAILY_DUTY_ROLE_TYPES, GENERAL_DUTY_ROLE_TYPES } from "@/lib/person-rules";
import { SEMESTER_STATUSES } from "@/lib/status-options";
import { compareNatural, todayUtc } from "@/lib/utils";

export const dynamic = "force-dynamic";

const tasks = [
  { key: "DRAINING_BOARD", label: "Draining board" },
  { key: "ORGANIC_SOLVENTS_GARBAGE", label: "Organic solvents" },
  { key: "ROOM_315_CHECKING", label: "315 check" },
  { key: "PIPETTES", label: "Pipettes" },
  { key: "EQUIPMENT", label: "Equipment checks" },
  { key: "LC_QTOF_MS", label: "LC-QTOF-MS" },
  { key: "MPLC_PURE_C850", label: "MPLC" },
  { key: "CLEANING_813", label: "813 cleaning" },
  { key: "SAFETY", label: "Safety / patrol" },
  { key: "WASTE", label: "Waste disposal" },
] as const;

type TaskKey = (typeof tasks)[number]["key"];
type ActivityCell = { due: number; handled: number };
type ActivityRow = {
  personId: number;
  name: string;
  roleType: string;
  active: boolean;
  cells: Record<TaskKey, ActivityCell>;
  due: number;
  handled: number;
};

function blankCells() {
  return Object.fromEntries(tasks.map((task) => [task.key, { due: 0, handled: 0 }])) as Record<TaskKey, ActivityCell>;
}

function handledStatus(status: string) {
  return ["COMPLETED", "PROBLEM_FOUND", "UNDER_MAINTENANCE", "UNDER_CLEANING"].includes(status);
}

function progressWidth(cell: ActivityCell) {
  return cell.due ? Math.round((cell.handled / cell.due) * 100) : 0;
}

function assignmentRoleTypesForTask(taskKey: TaskKey) {
  return ["DRAINING_BOARD", "ORGANIC_SOLVENTS_GARBAGE", "ROOM_315_CHECKING"].includes(taskKey)
    ? DAILY_DUTY_ROLE_TYPES
    : GENERAL_DUTY_ROLE_TYPES;
}

export default async function ContributionsPage({
  searchParams,
}: {
  searchParams: Promise<{ task?: string; memberId?: string }>;
}) {
  const query = await searchParams;
  const semester = await prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } });
  if (!semester) return <PageHeading title="Duty Compass" description="No active semester exists." />;
  const selectedTask = tasks.find((task) => task.key === query.task) ?? tasks[0];
  const today = todayUtc();
  const throughToday = new Date(today.getTime() + 24 * 60 * 60 * 1000);
  const [people, daily, equipment, pipettes, instruments, cleaning, safety, waste] = await Promise.all([
    prisma.person.findMany(),
    prisma.taskOccurrence.findMany({
      where: { semesterId: semester.id, template: { category: "DAILY_DUTY" }, dutyDate: { lt: throughToday } },
      select: { status: true, template: { select: { key: true } }, assignments: { select: { personId: true } } },
    }),
    prisma.equipmentCheckOccurrence.findMany({
      where: { semesterId: semester.id, checkDate: { lt: throughToday } },
      select: { status: true, assignments: { select: { personId: true } } },
    }),
    prisma.pipetteCheckOccurrence.findMany({
      where: { semesterId: semester.id, checkDate: { lt: throughToday }, assignedPersonId: { not: null } },
      select: { status: true, assignedPersonId: true },
    }),
    prisma.taskOccurrence.findMany({
      where: { semesterId: semester.id, dutyDate: { lt: throughToday }, template: { category: "SPECIALIST_INSTRUMENT" } },
      select: { status: true, template: { select: { key: true } }, assignments: { select: { personId: true } } },
    }),
    prisma.cleaningOccurrence.findMany({
      where: { semesterId: semester.id, taskType: "813_CLEANING", startDate: { lte: today } },
      select: { status: true, assignments: { select: { personId: true } } },
    }),
    prisma.safetySchedule.findMany({
      where: { semesterId: semester.id, date: { lt: throughToday } },
      select: { status: true, assignments: { select: { personId: true } } },
    }),
    prisma.wasteDisposalRecord.findMany({
      where: { semesterId: semester.id, disposalDate: { lt: throughToday } },
      select: { status: true, assignments: { select: { personId: true } } },
    }),
  ]);
  const rows = new Map<number, ActivityRow>(
    people.map((person) => [person.id, { personId: person.id, name: person.name, roleType: person.roleType, active: person.active, cells: blankCells(), due: 0, handled: 0 }]),
  );
  const add = (personId: number | null, key: TaskKey, isHandled: boolean) => {
    if (!personId) return;
    const row = rows.get(personId);
    if (!row) return;
    row.cells[key].due += 1;
    row.due += 1;
    if (isHandled) {
      row.cells[key].handled += 1;
      row.handled += 1;
    }
  };
  for (const record of daily) {
    if (!tasks.some((task) => task.key === record.template.key)) continue;
    for (const assignment of record.assignments) add(assignment.personId, record.template.key as TaskKey, record.status === "COMPLETED");
  }
  for (const record of equipment) for (const assignment of record.assignments) add(assignment.personId, "EQUIPMENT", handledStatus(record.status));
  for (const record of pipettes) add(record.assignedPersonId, "PIPETTES", handledStatus(record.status));
  for (const record of instruments) {
    const key = record.template.key === "LC_QTOF_MS" ? "LC_QTOF_MS" : "MPLC_PURE_C850";
    for (const assignment of record.assignments) add(assignment.personId, key, handledStatus(record.status));
  }
  for (const record of cleaning) for (const assignment of record.assignments) add(assignment.personId, "CLEANING_813", handledStatus(record.status));
  for (const record of safety) for (const assignment of record.assignments) add(assignment.personId, "SAFETY", record.status === "COMPLETED");
  for (const record of waste) for (const assignment of record.assignments) add(assignment.personId, "WASTE", record.status === "COMPLETED");

  const activityRows = [...rows.values()]
    .filter((row) => row.due > 0)
    .sort((left, right) => compareNatural(left.name, right.name));
  const roleTypesForSelectedTask = assignmentRoleTypesForTask(selectedTask.key);
  const assignablePeople = [...rows.values()]
    .filter((row) => row.active && (roleTypesForSelectedTask as readonly string[]).includes(row.roleType))
    .sort((left, right) => compareNatural(left.name, right.name));
  const selectedMemberId = Number(query.memberId);
  const selectedMember = activityRows.find((row) => row.personId === selectedMemberId) ?? activityRows[0];
  const selectedTaskRows = activityRows
    .filter((row) => row.cells[selectedTask.key].due > 0)
    .sort((left, right) =>
      right.cells[selectedTask.key].handled - left.cells[selectedTask.key].handled ||
      compareNatural(left.name, right.name),
    );
  const assignmentCandidates = [...assignablePeople]
    .sort((left, right) =>
      left.cells[selectedTask.key].due - right.cells[selectedTask.key].due ||
      compareNatural(left.name, right.name),
    )
    .slice(0, 8);
  const taskTotals = tasks.map((task) => {
    const due = activityRows.reduce((sum, row) => sum + row.cells[task.key].due, 0);
    const handled = activityRows.reduce((sum, row) => sum + row.cells[task.key].handled, 0);
    return { ...task, due, handled };
  });
  const totalDue = activityRows.reduce((sum, row) => sum + row.due, 0);
  const totalHandled = activityRows.reduce((sum, row) => sum + row.handled, 0);

  return (
    <>
      <PageHeading
        eyebrow="Fair assignments and follow-up"
        title="Duty Compass"
        description="Choose one responsibility at a time for fair assignment planning, then open a member passport to understand their complete duty history through today."
        action={<Badge variant="info">{semester.name}</Badge>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Members involved" value={activityRows.length} note="Duties due through today" icon={Users} />
        <StatCard label="Handled records" value={totalHandled} note="Completed or properly reported" icon={ClipboardCheck} />
        <StatCard label="Records due so far" value={totalDue} note="Future dates excluded" icon={Activity} />
        <StatCard label="Duty types covered" value={tasks.length} note="Tracked separately" icon={Compass} />
      </div>
      <Card className="mt-5">
        <CardHeader>
          <CardTitle>Choose a duty lens</CardTitle>
          <CardDescription>Each lens shows only one task so assignment decisions stay quick and understandable.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {taskTotals.map((task) => (
            <Link
              key={task.key}
              href={`/contributions?task=${task.key}${selectedMember ? `&memberId=${selectedMember.personId}` : ""}`}
              className={task.key === selectedTask.key
                ? "rounded-xl border border-primary bg-secondary px-3 py-2 text-sm font-medium text-primary"
                : "rounded-xl border bg-white px-3 py-2 text-sm text-muted-foreground transition hover:bg-muted"}
            >
              {task.label} <span className="ml-1 text-xs">{task.handled}/{task.due}</span>
            </Link>
          ))}
        </CardContent>
      </Card>
      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>{selectedTask.label}: next-assignment guide</CardTitle>
            <CardDescription>Up to eight eligible members with fewer previous turns appear first. Use this as a fair planning guide, not a performance ranking.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {assignmentCandidates.map((row, index) => (
              <div key={row.personId} className="flex items-center justify-between gap-3 rounded-xl border bg-white p-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{row.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {row.cells[selectedTask.key].handled} handled of {row.cells[selectedTask.key].due} assigned
                  </p>
                </div>
                <Badge variant={index < 3 ? "success" : "neutral"}>{index < 3 ? "Good next option" : "Available"}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recorded follow-up: {selectedTask.label}</CardTitle>
            <CardDescription>Progress for members who have already been assigned this duty through today.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {selectedTaskRows.length === 0 ? <p className="text-sm text-muted-foreground">No due records for this task yet.</p> : null}
            {selectedTaskRows.slice(0, 12).map((row) => {
              const cell = row.cells[selectedTask.key];
              return (
                <div key={row.personId}>
                  <div className="mb-1 flex justify-between gap-3 text-sm">
                    <span className="font-medium">{row.name}</span>
                    <span className="text-muted-foreground">{cell.handled} / {cell.due} handled</span>
                  </div>
                  <div className="h-2 rounded-full bg-secondary">
                    <div className="h-2 rounded-full bg-primary" style={{ width: `${progressWidth(cell)}%` }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
      <Card className="mt-5">
        <CardHeader>
          <CardTitle>Member duty passport</CardTitle>
          <CardDescription>Select a member to see their task-by-task record in one compact profile.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form action="/contributions" className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <input type="hidden" name="task" value={selectedTask.key} />
            <label className="w-full max-w-md text-sm font-medium">
              <span className="mb-1 block text-muted-foreground">Member</span>
              <Select name="memberId" defaultValue={selectedMember?.personId ?? ""}>
                {activityRows.map((row) => <option key={row.personId} value={row.personId}>{row.name}</option>)}
              </Select>
            </label>
            <Button type="submit" variant="secondary">Open passport</Button>
          </form>
          {selectedMember ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-secondary p-4">
                <div>
                  <p className="text-lg font-semibold">{selectedMember.name}</p>
                  <p className="text-sm text-muted-foreground">Work due through today only</p>
                </div>
                <Badge variant="success">{selectedMember.handled} of {selectedMember.due} handled</Badge>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {tasks.map((task) => {
                  const cell = selectedMember.cells[task.key];
                  return (
                    <div key={task.key} className="rounded-xl border bg-white p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{task.label}</p>
                      <p className="mt-2 text-xl font-semibold text-primary">{cell.handled}</p>
                      <p className="text-xs text-muted-foreground">of {cell.due} due</p>
                    </div>
                  );
                })}
              </div>
            </>
          ) : <p className="text-sm text-muted-foreground">No member activity has been recorded yet.</p>}
        </CardContent>
      </Card>
    </>
  );
}
