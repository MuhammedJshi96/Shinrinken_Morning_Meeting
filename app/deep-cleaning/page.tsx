import { CalendarClock, Sparkles, UsersRound } from "lucide-react";
import {
  createDeepCleaningEventAction,
  saveOperationalCleaningAssignmentsAction,
  updateCleaningOccurrenceAction,
} from "@/app/actions";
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
import { CLEANING_STATUSES, labelForStatus, SEMESTER_STATUSES } from "@/lib/status-options";
import { dateKey, displayDate, sortByNaturalName, todayUtc } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DeepCleaningPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; saved?: string }>;
}) {
  const query = await searchParams;
  const [semester, profile, people] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
    prisma.person.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  if (!semester) return <PageHeading title="Deep cleaning" description="No active semester exists." />;
  const canEdit = isEditor(profile?.appRole);
  const orderedPeople = sortByNaturalName(people);
  const records = await prisma.cleaningOccurrence.findMany({
    where: { semesterId: semester.id, taskType: CLEANING_TASK_TYPES.DEEP_CLEANING },
    include: { assignments: { include: { person: true }, orderBy: { position: "asc" } } },
    orderBy: [{ startDate: "asc" }, { id: "asc" }],
  });

  return (
    <>
      <PageHeading
        eyebrow="Twice per year"
        title="Deep cleaning"
        description="A simple planning tab for setting deep-cleaning dates and supervisors/coordinators from the full member list."
        action={<Badge variant="info">{records.length} planned event(s)</Badge>}
      />
      {query.created ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Deep cleaning event created.</p> : null}
      {query.saved ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Deep cleaning record saved.</p> : null}

      <div className="mb-5 grid gap-5 xl:grid-cols-[0.75fr_1.25fr]">
        <Card className="border-primary/20 bg-gradient-to-br from-white via-sky-50 to-emerald-50">
          <CardHeader>
            <div className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-primary" />
              <CardTitle>Planning rule</CardTitle>
            </div>
            <CardDescription>Based on the Excel sheet: twice per year with people in charge.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <div className="rounded-2xl border bg-white/90 p-4 transition hover:-translate-y-0.5 hover:shadow-card">
              Create two events per year, set the cleaning date, and choose supervisors/coordinators.
            </div>
            <div className="rounded-2xl border bg-white/90 p-4 transition hover:-translate-y-0.5 hover:shadow-card">
              This tab intentionally does not force a detailed checklist yet. It keeps the workflow simple until the lab confirms more rules.
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Create deep cleaning event</CardTitle>
            <CardDescription>Choose any active member as supervisor/coordinator.</CardDescription>
          </CardHeader>
          <CardContent>
            {canEdit ? (
              <form action={createDeepCleaningEventAction} className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <Input name="title" placeholder="Deep cleaning title" defaultValue="Deep cleaning" />
                <Input name="cleaningDate" type="date" defaultValue={dateKey(todayUtc())} required />
                {[1, 2, 3, 4].map((position) => (
                  <Select key={position} name={`person${position}Id`}>
                    <option value="">{position === 1 ? "Main supervisor" : `Coordinator ${position}`}</option>
                    {orderedPeople.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                  </Select>
                ))}
                <Input name="notes" placeholder="Notes" className="xl:col-span-3" />
                <Button type="submit">Create event</Button>
              </form>
            ) : (
              <p className="text-sm text-muted-foreground">Sign in as Admin or Host to create deep cleaning events.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {records.length === 0 ? (
          <Card className="xl:col-span-2">
            <CardContent className="p-6 text-sm text-muted-foreground">No deep cleaning events planned yet.</CardContent>
          </Card>
        ) : records.map((record) => (
          <Card key={record.id} className="transition hover:-translate-y-0.5 hover:shadow-card">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle>{record.item ?? "Deep cleaning"}</CardTitle>
                  <CardDescription>{displayDate(record.startDate)} | {record.assignments.map((assignment) => assignment.person.name).join(", ") || "No supervisors/coordinators assigned"}</CardDescription>
                </div>
                <StatusBadge status={record.status} />
              </div>
            </CardHeader>
            <CardContent>
              {canEdit ? (
                <form action={saveOperationalCleaningAssignmentsAction} className="space-y-3">
                  <input type="hidden" name="returnTo" value="/deep-cleaning" />
                  <input type="hidden" name="occurrenceId" value={record.id} />
                  <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
                    <Input name="title" defaultValue={record.item ?? "Deep cleaning"} />
                    <Input name="cleaningDate" type="date" defaultValue={dateKey(record.startDate)} />
                    {[1, 2, 3, 4].map((position) => (
                      <Select key={position} name={`person${position}Id`} defaultValue={record.assignments.find((assignment) => assignment.position === position)?.personId ?? ""}>
                        <option value="">{position === 1 ? "Main supervisor" : `Coordinator ${position}`}</option>
                        {orderedPeople.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                      </Select>
                    ))}
                  </div>
                  <Input name="notes" defaultValue={record.notes ?? ""} placeholder="Notes" />
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" variant="outline">Save planning</Button>
                  </div>
                </form>
              ) : (
                <p className="text-sm text-muted-foreground">{record.notes || "No notes."}</p>
              )}
              {canEdit ? (
                <form action={updateCleaningOccurrenceAction} className="mt-3 grid gap-2 rounded-xl bg-muted p-3 md:grid-cols-[180px_1fr_auto]">
                  <input type="hidden" name="returnTo" value="/deep-cleaning" />
                  <input type="hidden" name="occurrenceId" value={record.id} />
                  <Select name="status" defaultValue={record.status}>
                    {Object.values(CLEANING_STATUSES).map((status) => <option key={status} value={status}>{labelForStatus(status)}</option>)}
                  </Select>
                  <Input name="notes" defaultValue={record.notes ?? ""} placeholder="Status notes" />
                  <Button type="submit" size="sm">Save status</Button>
                </form>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="mt-5 rounded-2xl border bg-white p-4 text-sm text-muted-foreground">
        <UsersRound className="mr-2 inline h-4 w-4 text-primary" />
        Supervisor/coordinator choices intentionally use the whole active member list, matching your instruction.
        <Sparkles className="ml-2 inline h-4 w-4 text-primary" />
      </p>
    </>
  );
}
