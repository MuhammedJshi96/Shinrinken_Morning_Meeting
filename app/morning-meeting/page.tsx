import Link from "next/link";
import { reportOwnDutyIssueAction, saveDailyDutyAssignmentsAction, updateDailyDutyAction, updateEquipmentCheckAction } from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { isEditor } from "@/lib/permissions";
import { DAILY_DUTY_ROLE_TYPES } from "@/lib/person-rules";
import { CLEANING_STATUSES, DAILY_DUTY_STATUSES, EQUIPMENT_STATUSES, labelForStatus, SEMESTER_STATUSES } from "@/lib/status-options";
import { dateKey, displayDate, localDate, sortByNaturalName, todayUtc } from "@/lib/utils";

export const dynamic = "force-dynamic";

function startOfIsoWeek(date: Date) {
  const result = new Date(date.getTime());
  const day = result.getUTCDay() === 0 ? 7 : result.getUTCDay();
  result.setUTCDate(result.getUTCDate() - (day - 1));
  return result;
}

export default async function MorningMeetingPage({
  searchParams,
}: {
  searchParams: Promise<{ reviewDate?: string }>;
}) {
  const query = await searchParams;
  const [semester, profile] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
  ]);
  if (!semester) return <PageHeading title="Morning meeting" description="No active semester exists." />;
  const today = todayUtc();
  const tomorrow = new Date(today.getTime() + 86400000);
  const weekStart = startOfIsoWeek(today);
  const weekEnd = new Date(weekStart.getTime() + 7 * 86400000);
  const pendingRecords = await prisma.taskOccurrence.findMany({
    where: {
      semesterId: semester.id,
      template: { category: "DAILY_DUTY" },
      dutyDate: { lt: today },
      status: DAILY_DUTY_STATUSES.PENDING,
      assignments: { some: {} },
    },
    select: { dutyDate: true },
    orderBy: { dutyDate: "asc" },
  });
  const pendingDayKeys = [...new Set(pendingRecords.map((record) => dateKey(record.dutyDate)))];
  const requestedDate =
    query.reviewDate && /^\d{4}-\d{2}-\d{2}$/.test(query.reviewDate) ? localDate(query.reviewDate) : null;
  const selectedPastDate =
    requestedDate && requestedDate < today && requestedDate >= semester.startDate ? requestedDate : null;
  const newestPendingKey = pendingDayKeys[pendingDayKeys.length - 1];
  const confirmationDate =
    selectedPastDate ?? (newestPendingKey ? localDate(newestPendingKey) : new Date(today.getTime() - 86400000));
  const confirmationKey = dateKey(confirmationDate);
  const confirmationEnd = new Date(confirmationDate.getTime() + 86400000);
  const earlierPendingKey = [...pendingDayKeys].reverse().find((day) => day < confirmationKey);
  const laterPendingKey = pendingDayKeys.find((day) => day > confirmationKey);
  const canConfirm = isEditor(profile?.appRole);
  const canAssign = isEditor(profile?.appRole);
  const [
    confirmations,
    checks,
    todayDuties,
    todaysPipettes,
    todaysInstruments,
    currentCleaning,
    todaysSafety,
    wasteRecords,
    activePeople,
  ] = await Promise.all([
    prisma.taskOccurrence.findMany({
      where: {
        semesterId: semester.id,
        template: { category: "DAILY_DUTY" },
        dutyDate: { gte: confirmationDate, lt: confirmationEnd },
      },
      include: { template: true, assignments: { include: { person: true }, orderBy: { position: "asc" } } },
      orderBy: { templateId: "asc" },
    }),
    prisma.equipmentCheckOccurrence.findMany({
      where: { semesterId: semester.id, checkDate: { gte: today, lt: tomorrow } },
      include: { assignments: { include: { person: true } } },
      orderBy: [{ roomOrArea: "asc" }, { equipmentName: "asc" }],
    }),
    prisma.taskOccurrence.findMany({
      where: {
        semesterId: semester.id,
        template: { category: "DAILY_DUTY" },
        dutyDate: { gte: today, lt: tomorrow },
      },
      include: { template: true, assignments: { include: { person: true } } },
      orderBy: { templateId: "asc" },
    }),
    prisma.pipetteCheckOccurrence.findMany({
      where: { semesterId: semester.id, checkDate: { gte: today, lt: tomorrow } },
      include: { schedule: { include: { pipette: true } }, assignedPerson: true },
      orderBy: { scheduleId: "asc" },
    }),
    prisma.taskOccurrence.findMany({
      where: {
        semesterId: semester.id,
        template: { category: "SPECIALIST_INSTRUMENT" },
        OR: [
          { template: { key: "LC_QTOF_MS" }, dutyDate: { gte: today, lt: tomorrow } },
          {
            template: { key: "MPLC_PURE_C850" },
            OR: [
              { dutyDate: { gte: weekStart, lt: weekEnd } },
              { dutyDate: { lt: weekStart }, status: { not: CLEANING_STATUSES.COMPLETED } },
            ],
          },
        ],
      },
      include: { template: true, assignments: { include: { person: true }, orderBy: { position: "asc" } } },
      orderBy: { templateId: "asc" },
    }),
    prisma.cleaningOccurrence.findFirst({
      where: { semesterId: semester.id, taskType: "813_CLEANING", startDate: { lte: today }, endDate: { gte: today } },
      include: { assignments: { include: { person: true }, orderBy: { position: "asc" } } },
    }),
    prisma.safetySchedule.findMany({
      where: { semesterId: semester.id, date: { gte: today, lt: tomorrow } },
      include: { assignments: { include: { person: true }, orderBy: { position: "asc" } } },
      orderBy: { id: "asc" },
    }),
    prisma.wasteDisposalRecord.findMany({
      where: { semesterId: semester.id },
      include: { assignments: { include: { person: true }, orderBy: { position: "asc" } }, supervisor: true },
      orderBy: { id: "asc" },
    }),
    canAssign
      ? prisma.person.findMany({ where: { active: true, roleType: { in: [...DAILY_DUTY_ROLE_TYPES] } }, orderBy: [{ roleType: "asc" }, { name: "asc" }] })
      : Promise.resolve([]),
  ]);
  const orderedPeople = sortByNaturalName(activePeople);
  const reportingPersonId = profile?.appRole === "MEMBER" ? profile.personId : null;
  const nextWaste =
    wasteRecords.find((record) => record.disposalDate && record.disposalDate >= today && record.status !== "COMPLETED") ??
    wasteRecords.find((record) => record.status !== "COMPLETED");

  return (
    <>
      <PageHeading
        eyebrow="Fast daily workflow"
        title="Morning meeting board"
        description={`${displayDate(today)}: confirm past rotating duties and review today's scheduled equipment checks.`}
      />
      <Card className="mb-5 border-primary/20">
        <CardHeader>
          <CardTitle>Today&apos;s rotating duties</CardTitle>
          <CardDescription>Review today&apos;s assignments. Admins and the meeting host can make same-day assignment changes directly here.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 lg:grid-cols-3">
            {todayDuties.map((duty) => (
              <div key={duty.id} className="rounded-xl border border-border bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">{duty.template.title}</p>
                  <StatusBadge status={duty.status} />
                </div>
                <p className="mt-3 text-sm text-muted-foreground">
                  {duty.assignments.map((assignment) => assignment.person.name).join(", ") || "No one assigned"}
                </p>
                {canAssign ? (
                  <details className="mt-4 border-t pt-3">
                    <summary className="cursor-pointer text-sm font-medium text-primary">Assign members for today</summary>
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
                            {orderedPeople.map((person) => (
                              <option value={person.id} key={person.id}>{person.name}</option>
                            ))}
                          </Select>
                        </label>
                      ))}
                      <Button type="submit" variant="outline" size="sm">Save today&apos;s assignment</Button>
                    </form>
                  </details>
                ) : null}
                {reportingPersonId && duty.assignments.some((assignment) => assignment.personId === reportingPersonId) ? (
                  <details className="mt-4 border-t pt-3">
                    <summary className="cursor-pointer text-sm font-medium text-primary">Report a problem with my duty</summary>
                    <form action={reportOwnDutyIssueAction} className="mt-3 space-y-2 rounded-xl bg-muted/50 p-3">
                      <input type="hidden" name="occurrenceId" value={duty.id} />
                      <Input name="notes" required placeholder="Briefly explain what needs attention" />
                      <Button type="submit" variant="outline" size="sm">Send problem report</Button>
                    </form>
                  </details>
                ) : null}
              </div>
            ))}
          </div>
          <Link href="/daily-duties" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Adjust daily assignments
          </Link>
        </CardContent>
      </Card>
      <Card className="mb-5">
        <CardHeader>
          <CardTitle>Today&apos;s operational overview</CardTitle>
          <CardDescription>Quick links for the checks and planned responsibilities outside the rotating duties above.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Link href="/pipettes" className="rounded-xl border bg-white p-3 transition hover:border-primary/30 hover:bg-muted">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pipettes</p>
            <p className="mt-2 text-2xl font-semibold">{todaysPipettes.length}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {todaysPipettes.length
                ? todaysPipettes.map((check) => check.assignedPerson?.name ?? "Unassigned").join(", ")
                : "No checks due today"}
            </p>
          </Link>
          <Link href="/instruments" className="rounded-xl border bg-white p-3 transition hover:border-primary/30 hover:bg-muted">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Special instruments</p>
            <p className="mt-2 text-2xl font-semibold">{todaysInstruments.length}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {todaysInstruments.map((entry) => `${entry.template.key === "LC_QTOF_MS" ? "LC-QTOF-MS" : "MPLC"}: ${entry.assignments[0]?.person.name ?? "Unassigned"}`).join(" | ") || "No check due today"}
            </p>
          </Link>
          <Link href="/cleaning" className="rounded-xl border bg-white p-3 transition hover:border-primary/30 hover:bg-muted">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">813 cleaning</p>
            <p className="mt-2 font-semibold">{currentCleaning?.item ?? "No active week"}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {currentCleaning?.assignments.map((assignment) => assignment.person.name).join(", ") || "No people assigned"}
            </p>
            {currentCleaning ? <StatusBadge status={currentCleaning.status} /> : null}
          </Link>
          <Link href="/safety" className="rounded-xl border bg-white p-3 transition hover:border-primary/30 hover:bg-muted">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Safety / patrol</p>
            <p className="mt-2 text-2xl font-semibold">{todaysSafety.length}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {todaysSafety.map((schedule) => `${schedule.type === "PATROL" ? "Patrol" : "Safety guide"}: ${schedule.assignments[0]?.person.name ?? "Unassigned"}`).join(" | ") || "Nothing planned today"}
            </p>
          </Link>
          <Link href="/waste-disposal" className="rounded-xl border bg-white p-3 transition hover:border-primary/30 hover:bg-muted">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Next waste disposal</p>
            <p className="mt-2 font-semibold">{nextWaste?.month ?? "No record"}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {nextWaste ? `Supervisor: ${nextWaste.supervisor?.name ?? "Unassigned"}` : "No monthly plan created"}
            </p>
            {nextWaste ? <StatusBadge status={nextWaste.status} /> : null}
          </Link>
        </CardContent>
      </Card>
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Completion review</CardTitle>
              <Badge variant={pendingDayKeys.length ? "warning" : "success"}>
                {pendingDayKeys.length} dates pending
              </Badge>
            </div>
            <CardDescription>
              Choose any previous day to confirm or correct its rotating duty record. The newest pending day opens first.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-xl border bg-muted/50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Reviewing date</p>
              <p className="mt-1 text-lg font-semibold">{displayDate(confirmationDate)}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {earlierPendingKey ? (
                  <Link href={`/morning-meeting?reviewDate=${earlierPendingKey}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                    Earlier pending
                  </Link>
                ) : null}
                {laterPendingKey ? (
                  <Link href={`/morning-meeting?reviewDate=${laterPendingKey}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                    Later pending
                  </Link>
                ) : null}
                {newestPendingKey && newestPendingKey !== confirmationKey ? (
                  <Link href={`/morning-meeting?reviewDate=${newestPendingKey}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                    Jump to newest pending
                  </Link>
                ) : null}
              </div>
              <form action="/morning-meeting" className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Input
                  type="date"
                  name="reviewDate"
                  defaultValue={confirmationKey}
                  min={dateKey(semester.startDate)}
                  max={dateKey(new Date(today.getTime() - 86400000))}
                  aria-label="Choose completion review date"
                  className="sm:max-w-[190px]"
                />
                <Button type="submit" variant="secondary" size="sm">View date</Button>
              </form>
            </div>
            {confirmations.length === 0 ? (
              <p className="text-sm text-muted-foreground">No rotating duty records were created for this selected date.</p>
            ) : null}
            {confirmations.map((duty) => (
              <div key={duty.id} className="rounded-xl border bg-white p-4">
                <div className="mb-3 flex justify-between gap-2">
                  <div>
                    <p className="font-medium">{duty.template.title}</p>
                    <p className="text-xs text-muted-foreground">{displayDate(duty.dutyDate)}</p>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {duty.assignments.map((assignment) => assignment.person.name).join(", ") || "No one assigned"}
                    </p>
                  </div>
                  <StatusBadge status={duty.status} />
                </div>
                {canConfirm ? (
                  <div className="space-y-2">
                    <form action={updateDailyDutyAction}>
                      <input type="hidden" name="occurrenceId" value={duty.id} />
                      <input type="hidden" name="status" value={DAILY_DUTY_STATUSES.COMPLETED} />
                      <Button type="submit" className="w-full sm:w-auto">Mark completed</Button>
                    </form>
                    <details>
                      <summary className="cursor-pointer text-sm font-medium text-primary">Record a different outcome or note</summary>
                      <form action={updateDailyDutyAction} className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                        <input type="hidden" name="occurrenceId" value={duty.id} />
                        <Select name="status" defaultValue={duty.status}>
                          {Object.values(DAILY_DUTY_STATUSES).map((status) => (
                            <option value={status} key={status}>{labelForStatus(status)}</option>
                          ))}
                        </Select>
                        <Input name="notes" defaultValue={duty.notes ?? ""} placeholder="Notes if needed" />
                        <Button type="submit" variant="outline" size="sm">Save outcome</Button>
                      </form>
                    </details>
                  </div>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Equipment due today</CardTitle>
            <CardDescription>{checks.length ? `${checks.length} synchronized checks from the ${checks[0].weekPattern === "SECOND" ? "Second week" : "First week"} schedule for ${displayDate(today)}.` : "No equipment checks scheduled today."}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {checks.map((check) => (
              <div key={check.id} className="rounded-xl border bg-white p-4">
                <div className="mb-3 flex justify-between gap-2">
                  <div>
                    <p className="font-medium">{check.equipmentName}</p>
                    <p className="text-xs text-muted-foreground">{check.roomOrArea} | {check.assignments[0]?.person.name}</p>
                  </div>
                  <StatusBadge status={check.status} />
                </div>
                {canConfirm ? (
                  <div className="space-y-2">
                    <form action={updateEquipmentCheckAction}>
                      <input type="hidden" name="occurrenceId" value={check.id} />
                      <input type="hidden" name="status" value={EQUIPMENT_STATUSES.COMPLETED} />
                      <Button type="submit" size="sm" className="w-full sm:w-auto">Mark completed</Button>
                    </form>
                    <details>
                      <summary className="cursor-pointer text-sm font-medium text-primary">Record problem or not applicable</summary>
                      <form action={updateEquipmentCheckAction} className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto]">
                        <input type="hidden" name="occurrenceId" value={check.id} />
                        <Select name="status" defaultValue={check.status}>
                          {Object.values(EQUIPMENT_STATUSES).map((status) => (
                            <option value={status} key={status}>{labelForStatus(status)}</option>
                          ))}
                        </Select>
                        <Button type="submit" variant="outline" size="sm">Save status</Button>
                      </form>
                    </details>
                  </div>
                ) : null}
              </div>
            ))}
            <Link href={`/equipment-checks?date=${dateKey(today)}`} className={buttonVariants({ variant: "outline" })}>
              Open synchronized schedule for today
            </Link>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
