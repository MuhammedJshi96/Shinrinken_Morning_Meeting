import { Snowflake, Sparkles } from "lucide-react";
import {
  initializeFreezeDryerDutyAction,
  saveOperationalCleaningAssignmentsAction,
  updateFreezeDryerOccurrenceAction,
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
import {
  CLEANING_TASK_TYPES,
  FREEZE_DRYER_CHECKS,
  FREEZE_DRYER_OIL_INDEX_OPTIONS,
  freezeDryerTargetForWeek,
  oilIndexOption,
  parseFreezeDryerNotes,
} from "@/lib/operational-modules";
import { GENERAL_DUTY_ROLE_TYPES } from "@/lib/person-rules";
import { isEditor } from "@/lib/permissions";
import { CLEANING_STATUSES, labelForStatus, SEMESTER_STATUSES } from "@/lib/status-options";
import { displayDate, sortByNaturalName } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function FreezeDryerPage({
  searchParams,
}: {
  searchParams: Promise<{ initialized?: string; saved?: string }>;
}) {
  const query = await searchParams;
  const [semester, profile, people] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
    prisma.person.findMany({ where: { active: true, roleType: { in: [...GENERAL_DUTY_ROLE_TYPES] } }, orderBy: { name: "asc" } }),
  ]);
  if (!semester) return <PageHeading title="Freeze Dryer" description="No active semester exists." />;
  const canEdit = isEditor(profile?.appRole);
  const orderedPeople = sortByNaturalName(people);
  const records = await prisma.cleaningOccurrence.findMany({
    where: { semesterId: semester.id, taskType: CLEANING_TASK_TYPES.FREEZE_DRYER },
    include: { assignments: { include: { person: true }, orderBy: { position: "asc" } } },
    orderBy: [{ weekNumber: "asc" }, { startDate: "asc" }],
  });

  return (
    <>
      <PageHeading
        eyebrow="Weekly instrument duty"
        title="Freeze Dryer"
        description="Excel-derived weekly check for Freeze Dryer No.1 and No.2 in room 809, including oil index and maintenance notes."
        action={<Badge variant="info">{records.length} weekly records</Badge>}
      />
      {query.initialized ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Freeze Dryer weekly rows checked. New records created: {query.initialized}.</p> : null}
      {query.saved ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Freeze Dryer record saved.</p> : null}

      <div className="mb-5 grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
        <Card className="border-primary/20 bg-gradient-to-br from-white via-sky-50 to-emerald-50">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Snowflake className="h-5 w-5 text-primary" />
              <CardTitle>Check procedure</CardTitle>
            </div>
            <CardDescription>Kept simple so the weekly holder can record what matters quickly.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {FREEZE_DRYER_CHECKS.map((step, index) => (
              <div key={step} className="rounded-2xl border bg-white/90 p-4 transition hover:-translate-y-0.5 hover:shadow-card">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Check {index + 1}</p>
                <p className="mt-1 text-sm text-muted-foreground">{step}</p>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Semester setup</CardTitle>
            <CardDescription>Create one weekly row for the active semester, then assign one or two people.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">Current active semester: {semester.name}</p>
            {canEdit ? (
              <form action={initializeFreezeDryerDutyAction}>
                <Button type="submit" variant="outline">Create missing weekly rows</Button>
              </form>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {records.length === 0 ? (
          <Card className="xl:col-span-2">
            <CardContent className="p-6 text-sm text-muted-foreground">No Freeze Dryer weekly records yet.</CardContent>
          </Card>
        ) : records.map((record) => (
          <Card key={record.id} className="transition hover:-translate-y-0.5 hover:shadow-card">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle>Week {record.weekNumber} - {record.item || freezeDryerTargetForWeek(record.weekNumber)}</CardTitle>
                  <CardDescription>
                    {displayDate(record.startDate)} - {record.endDate ? displayDate(record.endDate) : ""} | {record.assignments.map((assignment) => assignment.person.name).join(", ") || "No people assigned"}
                  </CardDescription>
                </div>
                <StatusBadge status={record.status} />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {(() => {
                const details = parseFreezeDryerNotes(record.notes);
                const oil = oilIndexOption(details.oilIndex);
                return (
                  <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
                    <div className="rounded-xl border p-3" style={{ backgroundColor: oil.color, color: oil.textColor }}>
                      <p className="text-xs font-semibold uppercase tracking-wide opacity-80">Oil index</p>
                      <p className="mt-1 text-lg font-semibold">{oil.label}</p>
                    </div>
                    <div className="rounded-xl bg-muted/60 p-3 text-sm">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notes</p>
                      <p className="mt-2 text-muted-foreground">{details.notes || "No oil/filter/dust notes yet."}</p>
                    </div>
                  </div>
                );
              })()}
              {canEdit ? (
                <>
                  <form action={saveOperationalCleaningAssignmentsAction} className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
                    <input type="hidden" name="returnTo" value="/freeze-dryer" />
                    <input type="hidden" name="occurrenceId" value={record.id} />
                    {[1, 2].map((position) => (
                      <Select key={position} name={`person${position}Id`} defaultValue={record.assignments.find((assignment) => assignment.position === position)?.personId ?? ""}>
                        <option value="">Person {position}</option>
                        {orderedPeople.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                      </Select>
                    ))}
                    <Button type="submit" variant="outline" size="sm">Save people</Button>
                  </form>
                  <div className="space-y-2 rounded-xl bg-muted p-3">
                    <form action={updateFreezeDryerOccurrenceAction}>
                      <input type="hidden" name="occurrenceId" value={record.id} />
                      <input type="hidden" name="status" value={CLEANING_STATUSES.COMPLETED} />
                      <input type="hidden" name="oilIndex" value={parseFreezeDryerNotes(record.notes).oilIndex} />
                      <input type="hidden" name="notes" value={parseFreezeDryerNotes(record.notes).notes} />
                      <Button type="submit" size="sm" className="w-full sm:w-auto">Complete</Button>
                    </form>
                    <details>
                      <summary className="cursor-pointer text-sm font-medium text-primary">Oil index, color, maintenance note, or problem</summary>
                      <form action={updateFreezeDryerOccurrenceAction} className="mt-3 grid gap-2 md:grid-cols-[180px_220px_1fr_auto]">
                        <input type="hidden" name="occurrenceId" value={record.id} />
                        <Select name="status" defaultValue={record.status}>
                          {Object.values(CLEANING_STATUSES).map((status) => <option key={status} value={status}>{labelForStatus(status)}</option>)}
                        </Select>
                        <Select name="oilIndex" defaultValue={parseFreezeDryerNotes(record.notes).oilIndex}>
                          {FREEZE_DRYER_OIL_INDEX_OPTIONS.map((option) => (
                            <option
                              key={option.value}
                              value={option.value}
                              style={{ backgroundColor: option.color, color: option.textColor }}
                            >
                              {option.label}
                            </option>
                          ))}
                        </Select>
                        <Input name="notes" defaultValue={parseFreezeDryerNotes(record.notes).notes} placeholder="Filter color, dust, oil change, or problem notes" />
                        <Button type="submit" variant="outline" size="sm">Save check</Button>
                      </form>
                    </details>
                  </div>
                </>
              ) : (
                null
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="mt-5 rounded-2xl border bg-white p-4 text-sm text-muted-foreground">
        <Sparkles className="mr-2 inline h-4 w-4 text-primary" />
        This replaces the Excel weekly duty table without adding a complicated maintenance system yet.
      </p>
    </>
  );
}
