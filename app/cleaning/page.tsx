import {
  initializeRoomCleaningOccurrencesAction,
  saveCleaningGroupAction,
  saveCleaningOccurrenceAssignmentsAction,
  updateCleaningOccurrenceAction,
} from "@/app/actions";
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
import { CLEANING_TASK_TYPES } from "@/lib/operational-modules";
import { isEditor } from "@/lib/permissions";
import { GENERAL_DUTY_ROLE_TYPES, ROOM_CLEANING_ROLE_TYPES } from "@/lib/person-rules";
import { CLEANING_STATUSES, labelForStatus, SEMESTER_STATUSES } from "@/lib/status-options";
import { dateKey, displayDate, localDate, sortByNaturalName, todayUtc } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CleaningPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; groupSaved?: string; roomInitialized?: string }>;
}) {
  const query = await searchParams;
  const [semester, profile, activePeople, roomCleaningPeople] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
    prisma.person.findMany({ where: { active: true, roleType: { in: [...GENERAL_DUTY_ROLE_TYPES] } }, orderBy: { name: "asc" } }),
    prisma.person.findMany({ where: { active: true, roleType: { in: [...ROOM_CLEANING_ROLE_TYPES] } }, orderBy: { name: "asc" } }),
  ]);
  if (!semester) return <PageHeading title="Cleaning duties" description="No active semester exists." />;
  const date = query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date) ? localDate(query.date) : todayUtc();
  const [records, roomRecords, groups] = await Promise.all([
    prisma.cleaningOccurrence.findMany({
      where: { semesterId: semester.id, taskType: "813_CLEANING", startDate: { lte: date }, endDate: { gte: date } },
      include: { assignments: { include: { person: true }, orderBy: { position: "asc" } } },
      orderBy: { weekNumber: "asc" },
    }),
    prisma.cleaningOccurrence.findMany({
      where: { semesterId: semester.id, taskType: CLEANING_TASK_TYPES.ROOM_CLEANING, startDate: date },
      orderBy: [{ roomOrArea: "asc" }, { id: "asc" }],
    }),
    prisma.cleaningGroup.findMany({
      where: { semesterId: semester.id },
      include: { room: true, members: { include: { person: true } } },
      orderBy: { room: { code: "asc" } },
    }),
  ]);
  const canEditStatus = isEditor(profile?.appRole);
  const canAssign = isEditor(profile?.appRole);
  const orderedPeople = sortByNaturalName(activePeople);
  const orderedRoomCleaningPeople = sortByNaturalName(roomCleaningPeople);
  const groupsByRoom = new Map(groups.map((group) => [
    group.room.code,
    sortByNaturalName(group.members.map((member) => member.person)).map((person) => person.name),
  ]));
  const isRoomCleaningDay = date.getUTCDay() === 2 || date.getUTCDay() === 5;
  return (
    <>
      <PageHeading
        title="Cleaning duties"
        description="Manage Tuesday/Friday room-cleaning completion records, room groups, and the weekly two-person 813 cleaning rotation."
        action={<Badge variant="info">Tue/Fri room cleaning</Badge>}
      />
      <DayNavigator date={date} basePath="/cleaning" note="Room cleaning appears on Tuesday and Friday. The 813 duty shown below is the weekly assignment active on the selected date." />
      {query.groupSaved ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Room cleaning group saved for this semester.
        </p>
      ) : null}
      {query.roomInitialized ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Room cleaning Tuesday/Friday records checked. New records created: {query.roomInitialized}.
        </p>
      ) : null}

      <Card className="mb-5">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Room cleaning for selected date</CardTitle>
              <CardDescription>
                Each room has a dated row on Tuesday and Friday. People come from the semester room-cleaning groups below.
              </CardDescription>
            </div>
            <Badge variant={isRoomCleaningDay ? "success" : "neutral"}>
              {isRoomCleaningDay ? `${roomRecords.length} room rows` : "No Tue/Fri cleaning"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {canAssign ? (
            <form action={initializeRoomCleaningOccurrencesAction}>
              <Button type="submit" variant="outline">Create missing Tue/Fri room rows</Button>
            </form>
          ) : null}
          {!isRoomCleaningDay ? (
            <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
              The selected date is not Tuesday or Friday, so normal room cleaning is not scheduled for this day.
            </p>
          ) : roomRecords.length === 0 ? (
            <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
              No room-cleaning rows exist for this selected date yet. Create the missing Tuesday/Friday rows to start tracking.
            </p>
          ) : (
            <div className="grid gap-3 xl:grid-cols-2">
              {roomRecords.map((record) => {
                const groupMembers = groupsByRoom.get(record.roomOrArea) ?? [];
                return (
                  <div key={record.id} className="rounded-xl border bg-white p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">Room {record.roomOrArea}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {groupMembers.length ? groupMembers.join(", ") : "No group members assigned yet"}
                        </p>
                      </div>
                      <StatusBadge status={record.status} />
                    </div>
                    {canEditStatus ? (
                      <div className="mt-3 space-y-2 border-t pt-3">
                        <form action={updateCleaningOccurrenceAction}>
                          <input type="hidden" name="occurrenceId" value={record.id} />
                          <input type="hidden" name="status" value={CLEANING_STATUSES.COMPLETED} />
                          <Button type="submit" size="sm" className="w-full sm:w-auto">Mark completed</Button>
                        </form>
                        <details>
                          <summary className="cursor-pointer text-sm font-medium text-primary">Record problem, not applicable, or notes</summary>
                          <form action={updateCleaningOccurrenceAction} className="mt-3 grid gap-2 rounded-xl bg-muted p-3 md:grid-cols-[180px_1fr_auto]">
                            <input type="hidden" name="occurrenceId" value={record.id} />
                            <Select name="status" defaultValue={record.status}>
                              {Object.values(CLEANING_STATUSES).map((status) => (
                                <option value={status} key={status}>{labelForStatus(status)}</option>
                              ))}
                            </Select>
                            <Input name="notes" defaultValue={record.notes ?? ""} placeholder="Room cleaning notes" />
                            <Button type="submit" variant="outline" size="sm">Save status</Button>
                          </form>
                        </details>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mb-5">
        <CardHeader>
          <CardTitle>813 cleaning duty for selected date</CardTitle>
          <CardDescription>Odd semester weeks use Autoclave; even weeks use Refrigerators.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {records.length === 0 ? <p className="text-sm text-muted-foreground">No 813 cleaning record covers this date.</p> : null}
          {records.map((record) => (
            <div key={record.id} className="rounded-xl border bg-white p-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <p className="font-semibold">Week {record.weekNumber}: {record.item}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {displayDate(record.startDate)} - {record.endDate ? displayDate(record.endDate) : ""} | {record.assignments.map((assignment) => assignment.person.name).join(", ")}
                  </p>
                </div>
                <StatusBadge status={record.status} />
              </div>
              {canEditStatus ? (
                <div className="mt-3 space-y-2 border-t pt-3">
                  <form action={updateCleaningOccurrenceAction}>
                    <input type="hidden" name="occurrenceId" value={record.id} />
                    <input type="hidden" name="status" value={CLEANING_STATUSES.COMPLETED} />
                    <Button type="submit" className="w-full sm:w-auto">Mark completed</Button>
                  </form>
                  <details>
                    <summary className="cursor-pointer text-sm font-medium text-primary">Record problem, not applicable, or notes</summary>
                    <form action={updateCleaningOccurrenceAction} className="mt-3 flex flex-col gap-2 rounded-xl bg-muted p-3 sm:flex-row">
                      <input type="hidden" name="occurrenceId" value={record.id} />
                      <Select name="status" defaultValue={record.status} className="sm:w-48">
                        {Object.values(CLEANING_STATUSES).map((status) => (
                          <option value={status} key={status}>{labelForStatus(status)}</option>
                        ))}
                      </Select>
                      <Input name="notes" defaultValue={record.notes ?? ""} placeholder="Cleaning notes" />
                      <Button type="submit" variant="outline" size="sm">Save status</Button>
                    </form>
                  </details>
                </div>
              ) : null}
              {canAssign ? (
                <form action={saveCleaningOccurrenceAssignmentsAction} className="mt-3 grid gap-2 rounded-xl bg-muted p-3 sm:grid-cols-[1fr_1fr_auto]">
                  <input type="hidden" name="occurrenceId" value={record.id} />
                  {[1, 2].map((position) => (
                    <Select
                      key={position}
                      name={`person${position}Id`}
                      defaultValue={record.assignments.find((assignment) => assignment.position === position)?.personId ?? ""}
                    >
                      <option value="">Not assigned</option>
                      {orderedPeople.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}
                    </Select>
                  ))}
                  <Button type="submit" variant="outline" size="sm">Save people</Button>
                </form>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Room cleaning groups</CardTitle>
          <CardDescription>Up to six people per room for the active semester. Groups can change each semester.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 xl:grid-cols-2">
          {groups.map((group) => (
            <div key={group.id} className="rounded-xl border bg-white p-4">
              <p className="mb-3 font-semibold">Room {group.room.code}</p>
              {canAssign ? (
                <form action={saveCleaningGroupAction} className="space-y-3">
                  <input type="hidden" name="groupId" value={group.id} />
                  <input type="hidden" name="viewDate" value={dateKey(date)} />
                  <div className="grid gap-2 sm:grid-cols-2">
                    {Array.from({ length: 6 }, (_, index) => (
                      <Select
                        key={index}
                        name={`person${index + 1}Id`}
                        defaultValue={group.members[index]?.personId ?? ""}
                        aria-label={`Room ${group.room.code} member ${index + 1}`}
                      >
                        <option value="">Open position</option>
                        {orderedRoomCleaningPeople.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                      </Select>
                    ))}
                  </div>
                  <Button type="submit" variant="outline" size="sm">Save group</Button>
                </form>
              ) : (
                <p className="text-sm text-muted-foreground">{group.members.map((member) => member.person.name).join(", ") || "No members assigned"}</p>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
