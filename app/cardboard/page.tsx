import { PackageCheck, Recycle, Sparkles } from "lucide-react";
import {
  initializeCardboardDutyAction,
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
import { CLEANING_TASK_TYPES, CARDBOARD_PROCEDURE } from "@/lib/operational-modules";
import { isEditor } from "@/lib/permissions";
import { STUDENT_ROLE_TYPES } from "@/lib/person-rules";
import { CLEANING_STATUSES, labelForStatus, SEMESTER_STATUSES } from "@/lib/status-options";
import { displayDate, sortByNaturalName } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CardboardPage({
  searchParams,
}: {
  searchParams: Promise<{ initialized?: string; saved?: string }>;
}) {
  const query = await searchParams;
  const [semester, profile, students] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
    prisma.person.findMany({ where: { active: true, roleType: { in: [...STUDENT_ROLE_TYPES] } }, orderBy: { name: "asc" } }),
  ]);
  if (!semester) return <PageHeading title="Cardboard duty" description="No active semester exists." />;
  const canEdit = isEditor(profile?.appRole);
  const orderedStudents = sortByNaturalName(students);
  const records = await prisma.cleaningOccurrence.findMany({
    where: { semesterId: semester.id, taskType: CLEANING_TASK_TYPES.CARDBOARD },
    include: { assignments: { include: { person: true }, orderBy: { position: "asc" } } },
    orderBy: [{ startDate: "asc" }, { id: "asc" }],
  });

  return (
    <>
      <PageHeading
        eyebrow="Weekly Thursday duty"
        title="Cardboard duty"
        description="Collect cardboard and shredded paper once per week on Thursday. Assign up to two students each time."
        action={<Badge variant="info">{records.length} Thursday records</Badge>}
      />
      {query.initialized ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Cardboard Thursday records checked. New records created: {query.initialized}.</p> : null}
      {query.saved ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Cardboard record saved.</p> : null}

      <div className="mb-5 grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
        <Card className="border-primary/20 bg-gradient-to-br from-white via-emerald-50/60 to-amber-50/70">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Recycle className="h-5 w-5 text-primary" />
              <CardTitle>Simple procedure</CardTitle>
            </div>
            <CardDescription>Derived from the Cardboard Excel sheet.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {CARDBOARD_PROCEDURE.map((step, index) => (
              <div key={step} className="rounded-2xl border bg-white/90 p-4 transition hover:-translate-y-0.5 hover:shadow-card">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Step {index + 1}</p>
                <p className="mt-1 text-sm text-muted-foreground">{step}</p>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Semester setup</CardTitle>
            <CardDescription>Creates one Thursday row per semester week. Assignments are edited below.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">Current active semester: {semester.name}</p>
            {canEdit ? (
              <form action={initializeCardboardDutyAction}>
                <Button type="submit" variant="outline">Create missing Thursday rows</Button>
              </form>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {records.length === 0 ? (
          <Card className="xl:col-span-2">
            <CardContent className="p-6 text-sm text-muted-foreground">No cardboard rows yet. Create the Thursday rows to begin.</CardContent>
          </Card>
        ) : records.map((record) => (
          <Card key={record.id} className="transition hover:-translate-y-0.5 hover:shadow-card">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <PackageCheck className="h-5 w-5 text-primary" />
                    Week {record.weekNumber ?? "-"} - {displayDate(record.startDate)}
                  </CardTitle>
                  <CardDescription>{record.assignments.map((assignment) => assignment.person.name).join(", ") || "No students assigned yet"}</CardDescription>
                </div>
                <StatusBadge status={record.status} />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {canEdit ? (
                <>
                  <form action={saveOperationalCleaningAssignmentsAction} className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
                    <input type="hidden" name="returnTo" value="/cardboard" />
                    <input type="hidden" name="occurrenceId" value={record.id} />
                    {[1, 2].map((position) => (
                      <Select key={position} name={`person${position}Id`} defaultValue={record.assignments.find((assignment) => assignment.position === position)?.personId ?? ""}>
                        <option value="">Student {position}</option>
                        {orderedStudents.map((student) => <option key={student.id} value={student.id}>{student.name}</option>)}
                      </Select>
                    ))}
                    <Button type="submit" variant="outline" size="sm">Save people</Button>
                  </form>
                  <div className="space-y-2 rounded-xl bg-muted p-3">
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <form action={updateCleaningOccurrenceAction}>
                        <input type="hidden" name="returnTo" value="/cardboard" />
                        <input type="hidden" name="occurrenceId" value={record.id} />
                        <input type="hidden" name="status" value={CLEANING_STATUSES.COMPLETED} />
                        <Button type="submit" size="sm" className="w-full sm:w-auto">Complete</Button>
                      </form>
                      <form action={updateCleaningOccurrenceAction}>
                        <input type="hidden" name="returnTo" value="/cardboard" />
                        <input type="hidden" name="occurrenceId" value={record.id} />
                        <input type="hidden" name="status" value={CLEANING_STATUSES.NOT_APPLICABLE} />
                        <input type="hidden" name="notes" value="No cardboard collection needed this week." />
                        <Button type="submit" variant="outline" size="sm" className="w-full sm:w-auto">Not needed</Button>
                      </form>
                    </div>
                    <details>
                      <summary className="cursor-pointer text-sm font-medium text-primary">Problem, note, or manual status</summary>
                      <form action={updateCleaningOccurrenceAction} className="mt-3 grid gap-2 md:grid-cols-[180px_1fr_auto]">
                        <input type="hidden" name="returnTo" value="/cardboard" />
                        <input type="hidden" name="occurrenceId" value={record.id} />
                        <Select name="status" defaultValue={record.status}>
                          {Object.values(CLEANING_STATUSES).map((status) => <option key={status} value={status}>{labelForStatus(status)}</option>)}
                        </Select>
                        <Input name="notes" defaultValue={record.notes ?? ""} placeholder="Notes, e.g. not needed this week" />
                        <Button type="submit" variant="outline" size="sm">Save status</Button>
                      </form>
                    </details>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">{record.notes || "No notes."}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="mt-5 rounded-2xl border bg-white p-4 text-sm text-muted-foreground">
        <Sparkles className="mr-2 inline h-4 w-4 text-primary" />
        Only students are selectable here, matching your rule for cardboard duty.
      </p>
    </>
  );
}
