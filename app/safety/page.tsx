import Link from "next/link";
import { createSafetyScheduleAction, updateSafetyPlanAction, updateSafetyScheduleAction } from "@/app/actions";
import { DayNavigator } from "@/components/day-navigator";
import { PageHeading } from "@/components/page-heading";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { GENERAL_DUTY_ROLE_TYPES } from "@/lib/person-rules";
import { labelForStatus, SAFETY_STATUSES, SEMESTER_STATUSES } from "@/lib/status-options";
import { dateKey, displayDate, localDate, sortByNaturalName, todayUtc } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function SafetyPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; view?: string; created?: string; planSaved?: string }>;
}) {
  const query = await searchParams;
  const date = query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date) ? localDate(query.date) : todayUtc();
  const end = new Date(date.getTime() + 86400000);
  const fullPlan = query.view === "all";
  const [semester, profile, people, topics] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
    prisma.person.findMany({ where: { active: true, roleType: { in: [...GENERAL_DUTY_ROLE_TYPES] } }, orderBy: { name: "asc" } }),
    prisma.safetyTopic.findMany({ orderBy: { title: "asc" } }),
  ]);
  if (!semester) return <PageHeading title="Safety guide and patrol" description="No active semester exists." />;
  const schedules = await prisma.safetySchedule.findMany({
    where: {
      semesterId: semester.id,
      ...(fullPlan ? {} : { date: { gte: date, lt: end } }),
    },
    include: { assignments: { include: { person: true } } },
    orderBy: { date: "asc" },
  });
  const canPlan = profile?.appRole === "ADMIN" || profile?.appRole === "MORNING_HOLDER";
  const canUpdate = canPlan;
  const orderedPeople = sortByNaturalName(people);

  return (
    <>
      <PageHeading
        title="Safety guide and patrol"
        description="Pre-assign safety guidance and patrol duties at the start of the semester following sensei guidance. Patrols are usually Thursdays."
        action={<Badge variant="info">{schedules.length} {fullPlan ? "semester entries" : "on this date"}</Badge>}
      />
      <DayNavigator date={date} basePath="/safety" note={fullPlan ? "Full semester planning view is open below; select a day to return to daily operations." : "Showing safety and patrol duties scheduled for one selected date."} />
      <div className="mb-5 flex justify-end">
        <Link
          href={fullPlan ? `/safety?date=${dateKey(date)}` : `/safety?date=${dateKey(date)}&view=all`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          {fullPlan ? "Return to selected date" : "View full semester plan"}
        </Link>
      </div>
      {query.created ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Safety schedule item created.</p> : null}
      {query.planSaved ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Safety plan date and assigned person saved.</p> : null}
      {canPlan ? (
        <Card className="mb-5">
          <CardHeader>
            <CardTitle>Add safety guide or patrol duty</CardTitle>
            <CardDescription>Assign one responsible member for this scheduled entry.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={createSafetyScheduleAction} className="grid gap-4 md:grid-cols-2">
              <input type="hidden" name="viewDate" value={dateKey(date)} />
              <label className="space-y-1 text-sm font-medium">
                Date
                <Input required type="date" name="date" />
              </label>
              <label className="space-y-1 text-sm font-medium">
                Type
                <Select name="type" className="w-full">
                  <option value="PATROL">Patrol</option>
                  <option value="SAFETY_GUIDE">Safety guide</option>
                </Select>
              </label>
              <label className="space-y-1 text-sm font-medium">
                Topic
                <Select name="topic" className="w-full">
                  {topics.map((topic) => <option value={topic.title} key={topic.id}>{topic.title}</option>)}
                </Select>
              </label>
              <label className="space-y-1 text-sm font-medium">
                Assigned person
                <Select required name="assignedPersonId" className="w-full">
                  <option value="">Choose person</option>
                  {orderedPeople.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}
                </Select>
              </label>
              <label className="space-y-1 text-sm font-medium md:col-span-2">
                Notes
                <Input name="notes" placeholder="Optional note" />
              </label>
              <div className="md:col-span-2">
                <Button type="submit">Add scheduled duty</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
      <div className="space-y-3">
        {schedules.length === 0 ? (
          <Card><CardContent className="pt-5 text-sm text-muted-foreground">No safety or patrol duties are scheduled for this date.</CardContent></Card>
        ) : schedules.map((schedule) => (
          <Card key={schedule.id}>
            <CardContent className="space-y-4 pt-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="info">{schedule.type === "PATROL" ? "Patrol" : "Safety guide"}</Badge>
                    <p className="text-sm text-muted-foreground">{displayDate(schedule.date)} | {schedule.day}</p>
                  </div>
                  <p className="mt-3 text-base font-semibold">{schedule.topic || "No topic entered"}</p>
                </div>
                <StatusBadge status={schedule.status} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-muted/60 p-3 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Responsible member</p>
                  <p className="mt-2 font-medium">{schedule.assignments.map((item) => item.person.name).join(", ") || "Not assigned"}</p>
                </div>
                <div className="rounded-xl bg-muted/60 p-3 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notes</p>
                  <p className="mt-2 text-muted-foreground">{schedule.notes || "No notes entered"}</p>
                </div>
              </div>
              {canUpdate ? (
                <div className="flex flex-col gap-3 border-t pt-4">
                  <form action={updateSafetyScheduleAction}>
                    <input type="hidden" name="scheduleId" value={schedule.id} />
                    <input type="hidden" name="status" value={SAFETY_STATUSES.COMPLETED} />
                    <Button type="submit" className="w-full sm:w-auto">Mark completed</Button>
                  </form>
                  <details>
                    <summary className="cursor-pointer text-sm font-medium text-primary">Record another status or notes</summary>
                    <form action={updateSafetyScheduleAction} className="mt-3 grid gap-3 rounded-xl bg-muted/50 p-3 sm:grid-cols-[180px_1fr_auto] sm:items-end">
                      <input type="hidden" name="scheduleId" value={schedule.id} />
                      <Select name="status" defaultValue={schedule.status}>
                        {Object.values(SAFETY_STATUSES).map((status) => (
                          <option value={status} key={status}>{labelForStatus(status)}</option>
                        ))}
                      </Select>
                      <Input name="notes" defaultValue={schedule.notes ?? ""} placeholder="Notes" />
                      <Button type="submit" variant="outline" size="sm">Save status</Button>
                    </form>
                  </details>
                </div>
              ) : null}
              {canPlan ? (
                <details className="rounded-xl border bg-muted/40 p-3">
                  <summary className="cursor-pointer text-sm font-medium text-primary">Edit planned date, topic, or assigned person</summary>
                  <form action={updateSafetyPlanAction} className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input type="hidden" name="scheduleId" value={schedule.id} />
                    <input type="hidden" name="viewDate" value={dateKey(date)} />
                    <input type="hidden" name="returnView" value={fullPlan ? "all" : ""} />
                    <label className="space-y-1 text-sm font-medium">
                      Date
                      <Input required type="date" name="date" defaultValue={dateKey(schedule.date)} />
                    </label>
                    <label className="space-y-1 text-sm font-medium">
                      Type
                      <Select name="type" defaultValue={schedule.type} className="w-full">
                        <option value="PATROL">Patrol</option>
                        <option value="SAFETY_GUIDE">Safety guide</option>
                      </Select>
                    </label>
                    <label className="space-y-1 text-sm font-medium">
                      Topic
                      <Select name="topic" defaultValue={schedule.topic ?? ""} className="w-full">
                        {schedule.topic && !topics.some((topic) => topic.title === schedule.topic) ? <option value={schedule.topic}>{schedule.topic}</option> : null}
                        {topics.map((topic) => <option value={topic.title} key={topic.id}>{topic.title}</option>)}
                      </Select>
                    </label>
                    <label className="space-y-1 text-sm font-medium">
                      Assigned person
                      <Select required name="assignedPersonId" defaultValue={schedule.assignments[0]?.personId ?? ""} className="w-full">
                        <option value="">Choose person</option>
                        {orderedPeople.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}
                      </Select>
                    </label>
                    <div className="sm:col-span-2">
                      <Button type="submit" variant="outline" size="sm">Save plan changes</Button>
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
