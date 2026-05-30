import { savePipetteOccurrenceAssignmentAction, savePipetteScheduleAssignmentAction, updatePipetteCheckAction } from "@/app/actions";
import { DayNavigator } from "@/components/day-navigator";
import { PageHeading } from "@/components/page-heading";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { isEditor } from "@/lib/permissions";
import { GENERAL_DUTY_ROLE_TYPES } from "@/lib/person-rules";
import { semesterWeekNumber, weekPatternFor } from "@/lib/semester-week";
import { PIPETTE_STATUSES, PIPETTE_STATUS_SYMBOLS, SEMESTER_STATUSES, labelForStatus } from "@/lib/status-options";
import { compareNatural, dateKey, localDate, sortByNaturalName, todayUtc } from "@/lib/utils";

export const dynamic = "force-dynamic";

const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default async function PipettesPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; assignmentSaved?: string; dailyAssignmentSaved?: string }>;
}) {
  const query = await searchParams;
  const date = query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date) ? localDate(query.date) : todayUtc();
  const [semester, profile] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
  ]);
  if (!semester) return <PageHeading title="Pipette inventory" description="No active semester exists." />;
  const pattern = weekPatternFor(date, semester.startDate);
  const [pipettes, todaysChecks, activePeople] = await Promise.all([
    prisma.pipette.findMany({
      include: { schedules: { include: { assignedPerson: true } } },
      orderBy: [{ room: "asc" }, { number: "asc" }],
    }),
    prisma.pipetteCheckOccurrence.findMany({
      where: { semesterId: semester.id, checkDate: date },
      include: { schedule: { include: { pipette: true } }, assignedPerson: true },
      orderBy: { scheduleId: "asc" },
    }),
    prisma.person.findMany({ where: { active: true, roleType: { in: [...GENERAL_DUTY_ROLE_TYPES] } }, orderBy: { name: "asc" } }),
  ]);
  const canEdit = isEditor(profile?.appRole);
  const canCoordinate = isEditor(profile?.appRole);
  const orderedPipettes = [...pipettes].sort(
    (left, right) => compareNatural(left.room, right.room) || compareNatural(left.number, right.number),
  );
  const orderedPeople = sortByNaturalName(activePeople);
  const rooms = [...new Set(orderedPipettes.map((pipette) => pipette.room))];
  const scheduleRows = orderedPipettes
    .flatMap((pipette) => pipette.schedules.map((schedule) => ({ pipette, schedule })))
    .sort((left, right) =>
      left.schedule.weekPattern.localeCompare(right.schedule.weekPattern) ||
      left.schedule.dayOfWeek - right.schedule.dayOfWeek ||
      left.pipette.room.localeCompare(right.pipette.room, undefined, { numeric: true }) ||
      left.pipette.number.localeCompare(right.pipette.number, undefined, { numeric: true }),
    );
  const optionPeopleFor = (assignedPerson: { id: number; name: string; active: boolean } | null) => [
    ...orderedPeople,
    ...(assignedPerson && !orderedPeople.some((person) => person.id === assignedPerson.id) ? [assignedPerson] : []),
  ];

  return (
    <>
      <PageHeading
        eyebrow="Daily measurement tools"
        title="Pipette inventory and checks"
        description={`Semester week ${semesterWeekNumber(date, semester.startDate)} uses the ${pattern === "FIRST" ? "First" : "Second"} week checking plan.`}
        action={<Badge variant="info">{pipettes.length} registered pipettes</Badge>}
      />
      <DayNavigator date={date} basePath="/pipettes" note="See checks for one date, then open the assignment schedule only when it needs changing." />
      {query.assignmentSaved ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          The recurring pipette responsibility and generated checks for this semester were updated.
        </p>
      ) : null}
      {query.dailyAssignmentSaved ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Responsible member updated for this selected day only.
        </p>
      ) : null}
      <Card className="mb-5">
        <CardContent className="flex flex-wrap gap-2 p-4">
          <p className="mr-2 self-center text-sm font-medium text-muted-foreground">Status key</p>
          {Object.entries(PIPETTE_STATUS_SYMBOLS).map(([status, symbol]) => (
            <Badge key={status} variant="neutral">{symbol} {labelForStatus(status)}</Badge>
          ))}
        </CardContent>
      </Card>
      <div className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
        <Card>
          <CardHeader>
            <CardTitle>Checks due on this date</CardTitle>
            <CardDescription>{todaysChecks.length} pipette checks follow the selected day&apos;s rotation.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {todaysChecks.length === 0 ? (
              <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">No pipettes are due on this selected date.</p>
            ) : null}
            {todaysChecks.map((check) => (
              <div key={check.id} className="rounded-xl border bg-white p-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">Room {check.schedule.pipette.room} | {check.schedule.pipette.number}</p>
                    <p className="mt-1 text-muted-foreground">
                      {check.schedule.pipette.volumeRange ?? "Volume range not recorded"} | Assigned: {check.assignedPerson?.name ?? "Not assigned"}
                    </p>
                  </div>
                  <StatusBadge status={check.status} />
                </div>
                {canEdit ? (
                  <div className="mt-4 space-y-3 border-t pt-3">
                    <form action={updatePipetteCheckAction}>
                      <input type="hidden" name="occurrenceId" value={check.id} />
                      <input type="hidden" name="status" value={PIPETTE_STATUSES.COMPLETED} />
                      <Button type="submit" className="w-full sm:w-auto">Mark completed</Button>
                    </form>
                    <details>
                      <summary className="cursor-pointer text-sm font-medium text-primary">Record maintenance, cleaning, or notes</summary>
                      <form action={updatePipetteCheckAction} className="mt-3 space-y-3 rounded-xl bg-muted/45 p-3">
                      <input type="hidden" name="occurrenceId" value={check.id} />
                      <Select name="status" defaultValue={check.status}>
                        {Object.values(PIPETTE_STATUSES).map((status) => (
                          <option key={status} value={status}>{PIPETTE_STATUS_SYMBOLS[status]} {labelForStatus(status)}</option>
                        ))}
                      </Select>
                      <Input name="notes" defaultValue={check.notes ?? ""} placeholder="Notes for maintenance, cleaning, or problems" />
                      <Button type="submit" size="sm">Save check result</Button>
                      </form>
                    </details>
                  </div>
                ) : null}
                {canCoordinate ? (
                  <details className="mt-3 border-t pt-3">
                    <summary className="cursor-pointer text-sm font-medium text-primary">Assign a different person for this date</summary>
                    <form action={savePipetteOccurrenceAssignmentAction} className="mt-3 flex flex-col gap-2 rounded-xl bg-muted/45 p-3 sm:flex-row">
                      <input type="hidden" name="occurrenceId" value={check.id} />
                      <input type="hidden" name="viewDate" value={dateKey(date)} />
                      <Select name="assignedPersonId" defaultValue={check.assignedPersonId ?? ""}>
                        <option value="">Not assigned</option>
                        {optionPeopleFor(check.assignedPerson).map((person) => (
                          <option key={person.id} value={person.id}>{person.name}</option>
                        ))}
                      </Select>
                      <Button type="submit" variant="outline" size="sm">Save this day only</Button>
                    </form>
                  </details>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Inventory by room</CardTitle>
            <CardDescription>A quick reference for available pipettes and their volume ranges.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {rooms.map((room) => {
              const roomPipettes = orderedPipettes.filter((pipette) => pipette.room === room);
              return (
                <section key={room} className="rounded-xl border bg-muted/30 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="font-semibold">Room {room}</p>
                    <Badge variant="neutral">{roomPipettes.length} pipettes</Badge>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {roomPipettes.map((pipette) => (
                      <div key={pipette.id} className="rounded-lg bg-white p-3 text-sm shadow-sm">
                        <p className="font-medium">{pipette.number}</p>
                        <p className="mt-1 text-muted-foreground">{pipette.volumeRange ?? "Volume not recorded"}</p>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </CardContent>
        </Card>
      </div>
      <details className="mt-5 rounded-2xl border border-border bg-white p-4 shadow-sm">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 font-medium text-primary">
          <span>Recurring responsibility schedule</span>
          <span className="text-sm font-normal text-muted-foreground">{scheduleRows.length} scheduled pipettes | Open to assign members</span>
        </summary>
        <div className="mt-4">
          <div className="space-y-3 lg:hidden">
            {scheduleRows.map(({ pipette, schedule }) => (
              <div key={schedule.id} className="rounded-xl border bg-white p-3 text-sm">
                <div className="flex justify-between gap-2">
                  <p className="font-semibold">Room {pipette.room} | {pipette.number}</p>
                  <Badge variant="neutral">{pipette.volumeRange ?? "Not recorded"}</Badge>
                </div>
                <p className="mt-2 text-muted-foreground">
                  {schedule.weekPattern === "FIRST" ? "First" : "Second"} week | {dayLabels[schedule.dayOfWeek]} | {schedule.assignedPerson?.name ?? "Not assigned"}
                </p>
                {canCoordinate ? (
                  <form action={savePipetteScheduleAssignmentAction} className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input type="hidden" name="scheduleId" value={schedule.id} />
                    <input type="hidden" name="viewDate" value={dateKey(date)} />
                    <Select name="assignedPersonId" defaultValue={schedule.assignedPersonId ?? ""}>
                      <option value="">Not assigned</option>
                      {optionPeopleFor(schedule.assignedPerson).map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.name}{person.active ? "" : " (inactive - replace)"}
                        </option>
                      ))}
                    </Select>
                    <Button type="submit" variant="outline" size="sm">Save assignee</Button>
                  </form>
                ) : null}
              </div>
            ))}
          </div>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[700px] text-sm">
              <thead>
                <tr>
                  <th className="pb-3 text-left">Pipette</th>
                  <th className="pb-3 text-left">Volume range</th>
                  <th className="pb-3 text-left">Rotation</th>
                  <th className="pb-3 text-left">Responsible member</th>
                  {canCoordinate ? <th className="pb-3 text-left">Change recurring assignment</th> : null}
                </tr>
              </thead>
              <tbody>
                {scheduleRows.map(({ pipette, schedule }) => (
                  <tr key={schedule.id} className="border-t">
                    <td className="py-3 font-medium">Room {pipette.room} | {pipette.number}</td>
                    <td className="py-3">{pipette.volumeRange ?? "Not recorded"}</td>
                    <td className="py-3">{schedule.weekPattern === "FIRST" ? "First" : "Second"} week | {dayLabels[schedule.dayOfWeek]}</td>
                    <td className="py-3">{schedule.assignedPerson?.name ?? "Not assigned"}</td>
                    {canCoordinate ? (
                      <td className="py-3">
                        <form action={savePipetteScheduleAssignmentAction} className="flex gap-2">
                          <input type="hidden" name="scheduleId" value={schedule.id} />
                          <input type="hidden" name="viewDate" value={dateKey(date)} />
                          <Select name="assignedPersonId" defaultValue={schedule.assignedPersonId ?? ""} className="min-w-[220px]">
                            <option value="">Not assigned</option>
                            {optionPeopleFor(schedule.assignedPerson).map((person) => (
                              <option key={person.id} value={person.id}>{person.name}</option>
                            ))}
                          </Select>
                          <Button type="submit" variant="outline" size="sm">Save</Button>
                        </form>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>
    </>
  );
}
