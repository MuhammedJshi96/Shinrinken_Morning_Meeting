import { reportOwnDutyIssueAction, saveDailyDutyAssignmentsAction, updateDailyDutyAction } from "@/app/actions";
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
import { DAILY_DUTY_ROLE_TYPES } from "@/lib/person-rules";
import { DAILY_DUTY_STATUSES, SEMESTER_STATUSES, labelForStatus } from "@/lib/status-options";
import { localDate, sortByNaturalName, todayUtc } from "@/lib/utils";

export const dynamic = "force-dynamic";

const DAY_MS = 24 * 60 * 60 * 1000;

export default async function DailyDutiesPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const query = await searchParams;
  const date = query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date) ? localDate(query.date) : todayUtc();
  const end = new Date(date.getTime() + DAY_MS);
  const [semester, profile] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
  ]);
  if (!semester) return <PageHeading title="Daily duties" description="No active semester exists yet." />;
  const canEdit = isEditor(profile?.appRole);
  const canAssign = isEditor(profile?.appRole);
  const [duties, activePeople, dutyCounts, templates] = await Promise.all([
    prisma.taskOccurrence.findMany({
      where: { semesterId: semester.id, dutyDate: { gte: date, lt: end }, template: { category: "DAILY_DUTY" } },
      include: { template: true, assignments: { include: { person: true }, orderBy: { position: "asc" } } },
      orderBy: { templateId: "asc" },
    }),
    prisma.person.findMany({ where: { active: true, roleType: { in: [...DAILY_DUTY_ROLE_TYPES] } }, orderBy: { name: "asc" } }),
    prisma.dutyCount.findMany({ where: { semesterId: semester.id } }),
    prisma.taskTemplate.findMany({ where: { category: "DAILY_DUTY" }, orderBy: { id: "asc" } }),
  ]);
  const orderedPeople = sortByNaturalName(activePeople);
  const reportingPersonId = profile?.appRole === "MEMBER" ? profile.personId : null;
  const countFor = (taskKey: string, personId: number) =>
    dutyCounts.find((count) => count.taskKey === taskKey && count.personId === personId) ??
    { assignedCount: 0, completedCount: 0 };

  return (
    <>
      <PageHeading
        title="Daily rotating duties"
        description="Review and manage the three rotating duties for one selected date. Outcomes are confirmed at the following morning meeting."
        action={<Badge variant="info">{duties.length} scheduled</Badge>}
      />
      <DayNavigator date={date} basePath="/daily-duties" note="Daily duties are displayed one day at a time in chronological navigation order." />
      {!canEdit ? (
        <div className="mb-5 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
          You are viewing duties as a member. You may report a problem on your own assigned duty; only the host or admin confirms completion.
        </div>
      ) : null}
      {canAssign ? (
        <details className="mb-5 rounded-2xl border border-border bg-white p-4 shadow-sm">
          <summary className="cursor-pointer list-none font-medium text-primary">
            Assignment planning support
            <span className="ml-3 text-sm font-normal text-muted-foreground">Open only when arranging future duties</span>
          </summary>
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            {templates.map((task) => {
              const candidates = [...orderedPeople]
                .map((person) => ({ person, count: countFor(task.key, person.id) }))
                .sort((left, right) => left.count.assignedCount - right.count.assignedCount || left.person.name.localeCompare(right.person.name))
                .slice(0, 8);
              return (
                <div key={task.key} className="rounded-xl border border-border bg-muted/40 p-3">
                  <p className="mb-2 text-sm font-semibold">{task.title}</p>
                  <p className="mb-3 text-xs text-muted-foreground">Up to eight eligible students with fewer scheduled turns appear first.</p>
                  <div className="space-y-2 text-sm">
                    {candidates.map(({ person, count }) => (
                      <div key={person.id} className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2">
                        <span className="truncate">{person.name}</span>
                        <span className="whitespace-nowrap text-xs text-muted-foreground">{count.assignedCount} scheduled | {count.completedCount} done</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </details>
      ) : null}
      {duties.length === 0 ? (
        <Card>
          <CardContent className="pt-5 text-sm text-muted-foreground">No rotating duties are scheduled for this date.</CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-3">
          {duties.map((duty) => (
            <Card key={duty.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>{duty.template.title}</CardTitle>
                  <CardDescription>Assigned members</CardDescription>
                </div>
                <StatusBadge status={duty.status} />
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-xl bg-muted/60 px-3 py-3 text-sm">
                  {duty.assignments.map((entry) => entry.person.name).join(", ") || "No one assigned"}
                </div>
                {canEdit ? (
                  <div className="space-y-3 border-t pt-4">
                    <form action={updateDailyDutyAction}>
                      <input type="hidden" name="occurrenceId" value={duty.id} />
                      <input type="hidden" name="status" value={DAILY_DUTY_STATUSES.COMPLETED} />
                      <Button type="submit" className="w-full">Mark completed</Button>
                    </form>
                    <details>
                      <summary className="cursor-pointer text-sm font-medium text-primary">Record another outcome or add notes</summary>
                      <form action={updateDailyDutyAction} className="mt-3 space-y-3 rounded-xl bg-muted/50 p-3">
                        <input type="hidden" name="occurrenceId" value={duty.id} />
                        <label className="block text-sm font-medium">
                          <span className="mb-1 block text-muted-foreground">Outcome</span>
                          <Select name="status" defaultValue={duty.status}>
                            {Object.values(DAILY_DUTY_STATUSES).map((status) => (
                              <option key={status} value={status}>{labelForStatus(status)}</option>
                            ))}
                          </Select>
                        </label>
                        <Input name="notes" defaultValue={duty.notes ?? ""} placeholder="Optional note" />
                        <Button type="submit" variant="outline" size="sm">Save outcome</Button>
                      </form>
                    </details>
                  </div>
                ) : null}
                {reportingPersonId && duty.assignments.some((assignment) => assignment.personId === reportingPersonId) ? (
                  <details className="border-t pt-4">
                    <summary className="cursor-pointer text-sm font-medium text-primary">Report a problem with my duty</summary>
                    <form action={reportOwnDutyIssueAction} className="mt-3 space-y-3 rounded-xl bg-muted/50 p-3">
                      <input type="hidden" name="occurrenceId" value={duty.id} />
                      <Input name="notes" required placeholder="Briefly explain the issue" />
                      <Button type="submit" variant="outline" size="sm">Send problem report</Button>
                    </form>
                  </details>
                ) : null}
                {canAssign ? (
                  <details className="border-t pt-4">
                    <summary className="cursor-pointer text-sm font-medium text-primary">Change assigned members</summary>
                    <form action={saveDailyDutyAssignmentsAction} className="mt-3 space-y-3 rounded-xl bg-muted/50 p-3">
                      <input type="hidden" name="occurrenceId" value={duty.id} />
                      {[1, 2].map((position) => (
                        <label className="block text-sm font-medium" key={position}>
                          <span className="mb-1 block text-muted-foreground">{position === 1 ? "Lead person" : "Second person"}</span>
                          <Select
                            name={`person${position}Id`}
                            defaultValue={duty.assignments.find((assignment) => assignment.position === position)?.personId ?? ""}
                          >
                            <option value="">{position === 1 ? "No lead assigned" : "No second person"}</option>
                            {orderedPeople.map((person) => {
                              const count = countFor(duty.template.key, person.id);
                              return (
                                <option value={person.id} key={person.id}>
                                  {person.name} ({count.assignedCount} scheduled this semester)
                                </option>
                              );
                            })}
                          </Select>
                        </label>
                      ))}
                      <Button type="submit" variant="outline" size="sm">Save assignment</Button>
                    </form>
                  </details>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <Card className="mt-6">
        <CardHeader><CardTitle>Status guide</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {Object.values(DAILY_DUTY_STATUSES).map((status) => <StatusBadge key={status} status={status} />)}
        </CardContent>
      </Card>
    </>
  );
}
