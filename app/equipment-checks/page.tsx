import Link from "next/link";
import { saveEquipmentAssignmentsAction, saveRecurringEquipmentAssignmentsAction, updateEquipmentCheckAction } from "@/app/actions";
import { DayNavigator } from "@/components/day-navigator";
import { PageHeading } from "@/components/page-heading";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { isEditor } from "@/lib/permissions";
import { GENERAL_DUTY_ROLE_TYPES } from "@/lib/person-rules";
import { semesterWeekNumber, weekPatternFor } from "@/lib/semester-week";
import { EQUIPMENT_STATUSES, labelForStatus, SEMESTER_STATUSES } from "@/lib/status-options";
import { dateKey, displayDate, localDate, sortByNaturalName, todayUtc } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function EquipmentChecksPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; assignmentSaved?: string }>;
}) {
  const query = await searchParams;
  const date = query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date) ? localDate(query.date) : todayUtc();
  const [semester, profile] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
  ]);
  if (!semester) return <PageHeading title="Equipment checks" description="No active semester exists." />;
  const end = new Date(date.getTime() + 86400000);
  const canEdit = isEditor(profile?.appRole);
  const canAssign = isEditor(profile?.appRole);
  const [checks, activePeople] = await Promise.all([
    prisma.equipmentCheckOccurrence.findMany({
      where: { semesterId: semester.id, checkDate: { gte: date, lt: end } },
      include: { equipment: true, assignments: { include: { person: true } } },
      orderBy: [{ roomOrArea: "asc" }, { equipmentName: "asc" }],
    }),
    canAssign
      ? prisma.person.findMany({ where: { active: true, roleType: { in: [...GENERAL_DUTY_ROLE_TYPES] } }, orderBy: { name: "asc" } })
      : Promise.resolve([]),
  ]);
  const orderedPeople = sortByNaturalName(activePeople);
  const week = semesterWeekNumber(date, semester.startDate);
  const pattern = weekPatternFor(date, semester.startDate);

  return (
    <>
      <PageHeading
        title="Equipment check schedule"
        description={`Semester week ${week}: ${pattern === "FIRST" ? "First week" : "Second week"} templates are used. Checks are based on semester week number, not calendar week number.`}
      />
      <DayNavigator date={date} basePath="/equipment-checks" note="Equipment checks are shown for one day at a time; use Next to move through the schedule." />
      {query.assignmentSaved ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Equipment assignees saved for every matching date in this semester schedule.
        </p>
      ) : null}
      <p className="mb-4 rounded-xl border bg-white p-3 text-sm text-muted-foreground">
        {displayDate(date)} | {checks.length}{" "}checks scheduled. When this is today&apos;s date, the Morning meeting equipment panel reads and updates these same records.
      </p>
      <div className="space-y-3">
        {checks.length === 0 ? <Card><CardContent className="pt-5 text-sm text-muted-foreground">No equipment checks are scheduled for this date.</CardContent></Card> : null}
        {checks.map((check) => (
          <Card key={check.id}>
            <CardContent className="space-y-4 pt-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <Link href={`/equipment/${check.equipment.slug}`} className="font-semibold text-primary hover:underline">
                    {check.equipmentName}
                  </Link>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {check.roomOrArea} | Assigned: {check.assignments.map((entry) => entry.person.name).join(", ") || "Not assigned"}
                  </p>
                </div>
                <StatusBadge status={check.status} />
              </div>
              {canEdit ? (
                <div className="space-y-3 border-t pt-4">
                  <form action={updateEquipmentCheckAction}>
                    <input type="hidden" name="occurrenceId" value={check.id} />
                    <input type="hidden" name="status" value={EQUIPMENT_STATUSES.COMPLETED} />
                    <Button type="submit" className="w-full sm:w-auto">Mark completed</Button>
                  </form>
                  <details>
                    <summary className="cursor-pointer text-sm font-medium text-primary">Record problem, not applicable, or notes</summary>
                    <form action={updateEquipmentCheckAction} className="mt-3 grid gap-3 rounded-xl bg-muted/60 p-3 sm:grid-cols-[180px_1fr_auto] sm:items-end">
                      <input type="hidden" name="occurrenceId" value={check.id} />
                      <label className="text-sm font-medium">
                        <span className="mb-1 block text-muted-foreground">Check status</span>
                        <Select name="status" defaultValue={check.status}>
                          {Object.values(EQUIPMENT_STATUSES).map((status) => (
                            <option key={status} value={status}>{labelForStatus(status)}</option>
                          ))}
                        </Select>
                      </label>
                      <Input name="notes" defaultValue={check.notes ?? ""} placeholder="Problem or maintenance note" />
                      <Button type="submit" variant="outline" size="sm">Save status</Button>
                    </form>
                  </details>
                </div>
              ) : null}
              {canAssign ? (
                <details className="border-t pt-4">
                  <summary className="cursor-pointer text-sm font-medium text-primary">Manage assigned members</summary>
                  <form action={saveEquipmentAssignmentsAction} className="mt-3 grid gap-3 rounded-xl bg-muted/60 p-3 md:grid-cols-3">
                    <input type="hidden" name="occurrenceId" value={check.id} />
                    <input type="hidden" name="viewDate" value={dateKey(date)} />
                    {[1, 2, 3].map((position) => (
                      <label className="text-sm font-medium" key={position}>
                        <span className="mb-1 block text-muted-foreground">{position === 1 ? "Lead person" : `Backup ${position - 1}`}</span>
                        <Select
                          name={`person${position}Id`}
                          defaultValue={check.assignments.find((assignment) => assignment.position === position)?.personId ?? ""}
                        >
                          <option value="">{position === 1 ? "No lead assigned" : "No backup"}</option>
                          {orderedPeople.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                        </Select>
                      </label>
                    ))}
                    <div className="flex flex-col gap-2 md:col-span-3 sm:flex-row sm:justify-end">
                      <Button type="submit" variant="outline" size="sm">Save this date only</Button>
                      <Button type="submit" formAction={saveRecurringEquipmentAssignmentsAction} size="sm">
                        Apply to semester schedule
                      </Button>
                    </div>
                  </form>
                </details>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
