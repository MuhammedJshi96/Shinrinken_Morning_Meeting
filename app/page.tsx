import Link from "next/link";
import { AlertCircle, CalendarCheck, ClipboardList, FlaskConical } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { StatCard } from "@/components/dashboard/stat-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { CLEANING_TASK_TYPES } from "@/lib/operational-modules";
import {
  NMR_REQUEST_STATUSES,
  NMR_SYSTEMS,
  WORKBOOK_MODULE_SETTING_KEYS,
  parseNmrRequestEntries,
} from "@/lib/workbook-module-settings";
import { displayDate, localDate, todayUtc } from "@/lib/utils";
import { CLEANING_STATUSES, SEMESTER_STATUSES } from "@/lib/status-options";

export const dynamic = "force-dynamic";

type PersonalDuty = {
  id: string;
  title: string;
  date: Date;
  status: string;
  detail: string;
  href: string;
};

function PersonalDutyList({ duties }: { duties: PersonalDuty[] }) {
  if (duties.length === 0) {
    return <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">No assigned items found in this group.</p>;
  }

  return (
    <div className="space-y-3">
      {duties.map((duty) => (
        <Link key={duty.id} href={duty.href} className="block rounded-xl border bg-white p-4 transition hover:border-primary/30 hover:bg-muted/40">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium">{duty.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{displayDate(duty.date)} - {duty.detail}</p>
            </div>
            <StatusBadge status={duty.status} />
          </div>
        </Link>
      ))}
    </div>
  );
}

function startOfIsoWeek(date: Date) {
  const result = new Date(date.getTime());
  const day = result.getUTCDay() === 0 ? 7 : result.getUTCDay();
  result.setUTCDate(result.getUTCDate() - (day - 1));
  return result;
}

export default async function DashboardPage() {
  const today = todayUtc();
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
  const weekStart = startOfIsoWeek(today);
  const [semester, profile] = await Promise.all([
    prisma.semester.findFirst({
      where: { status: SEMESTER_STATUSES.ACTIVE },
    }),
    getCurrentProfile(),
  ]);
  if (!semester) {
    return <PageHeading title="No active semester" description="Choose an admin role and create the first semester." />;
  }

  const personId = profile?.personId ?? null;
  const [
    pending,
    dueEquipment,
    todayDuties,
    people,
    dutySummary,
    myDaily,
    myEquipment,
    myPipettes,
    myInstruments,
    myCleaning,
    mySafety,
    myWaste,
    nmrRequestSetting,
  ] = await Promise.all([
    prisma.taskOccurrence.count({
      where: {
        semesterId: semester.id,
        dutyDate: { lt: today },
        status: "PENDING_CONFIRMATION",
        assignments: { some: {} },
      },
    }),
    prisma.equipmentCheckOccurrence.findMany({
      where: { semesterId: semester.id, checkDate: { gte: today, lt: tomorrow } },
      include: { assignments: { include: { person: true } } },
      orderBy: { roomOrArea: "asc" },
    }),
    prisma.taskOccurrence.findMany({
      where: { semesterId: semester.id, dutyDate: { gte: today, lt: tomorrow }, template: { category: "DAILY_DUTY" } },
      include: { template: true, assignments: { include: { person: true } } },
      orderBy: { templateId: "asc" },
    }),
    prisma.person.count({ where: { active: true } }),
    prisma.dutyCount.aggregate({
      where: { semesterId: semester.id },
      _sum: { assignedCount: true, completedCount: true, missedCount: true },
    }),
    personId
      ? prisma.taskOccurrence.findMany({
          where: {
            semesterId: semester.id,
            dutyDate: { gte: today },
            template: { category: "DAILY_DUTY" },
            assignments: { some: { personId } },
          },
          include: { template: true },
          orderBy: [{ dutyDate: "asc" }, { templateId: "asc" }],
          take: 8,
        })
      : Promise.resolve([]),
    personId
      ? prisma.equipmentCheckOccurrence.findMany({
          where: { semesterId: semester.id, checkDate: { gte: today }, assignments: { some: { personId } } },
          orderBy: [{ checkDate: "asc" }, { roomOrArea: "asc" }, { equipmentName: "asc" }],
          take: 8,
        })
      : Promise.resolve([]),
    personId
      ? prisma.pipetteCheckOccurrence.findMany({
          where: { semesterId: semester.id, checkDate: { gte: today }, assignedPersonId: personId },
          include: { schedule: { include: { pipette: true } } },
          orderBy: { checkDate: "asc" },
          take: 8,
        })
      : Promise.resolve([]),
    personId
      ? prisma.taskOccurrence.findMany({
          where: {
            semesterId: semester.id,
            template: { category: "SPECIALIST_INSTRUMENT" },
            assignments: { some: { personId } },
            OR: [
              { template: { key: "LC_QTOF_MS" }, dutyDate: { gte: today } },
              {
                template: { key: "MPLC_PURE_C850" },
                OR: [
                  { dutyDate: { gte: weekStart } },
                  { dutyDate: { lt: weekStart }, status: { not: CLEANING_STATUSES.COMPLETED } },
                ],
              },
            ],
          },
          include: { template: true },
          orderBy: [{ dutyDate: "asc" }, { templateId: "asc" }],
          take: 8,
        })
      : Promise.resolve([]),
    personId
      ? prisma.cleaningOccurrence.findMany({
          where: { semesterId: semester.id, endDate: { gte: today }, assignments: { some: { personId } } },
          orderBy: [{ startDate: "asc" }, { id: "asc" }],
          take: 8,
        })
      : Promise.resolve([]),
    personId
      ? prisma.safetySchedule.findMany({
          where: { semesterId: semester.id, date: { gte: today }, assignments: { some: { personId } } },
          orderBy: [{ date: "asc" }, { id: "asc" }],
          take: 8,
        })
      : Promise.resolve([]),
    personId
      ? prisma.wasteDisposalRecord.findMany({
          where: { semesterId: semester.id, assignments: { some: { personId } }, status: { not: "COMPLETED" } },
          orderBy: [{ disposalDate: { sort: "asc", nulls: "last" } }, { id: "asc" }],
          take: 4,
        })
      : Promise.resolve([]),
    prisma.appSetting.findUnique({ where: { key: WORKBOOK_MODULE_SETTING_KEYS.NMR_REQUEST_ENTRIES } }),
  ]);

  const myRoomCleaningGroups = personId
    ? await prisma.cleaningGroup.findMany({
        where: { semesterId: semester.id, members: { some: { personId } } },
        include: { room: true },
      })
    : [];
  const myRoomCleaningRooms = myRoomCleaningGroups.map((group) => group.room.code);
  const myRoomCleaning = personId && myRoomCleaningRooms.length
    ? await prisma.cleaningOccurrence.findMany({
        where: {
          semesterId: semester.id,
          taskType: CLEANING_TASK_TYPES.ROOM_CLEANING,
          roomOrArea: { in: myRoomCleaningRooms },
          startDate: { gte: today },
        },
        orderBy: [{ startDate: "asc" }, { roomOrArea: "asc" }],
        take: 8,
      })
    : [];

  const dailyPersonalDuties: PersonalDuty[] = [
    ...parseNmrRequestEntries(nmrRequestSetting?.value ?? null)
      .filter((entry) =>
        personId &&
        entry.personId === personId &&
        (entry.status !== NMR_REQUEST_STATUSES.COMPLETED || localDate(entry.requestDate) >= today),
      )
      .slice(0, 8)
      .map((entry) => {
        const system = NMR_SYSTEMS.find((item) => item.key === entry.systemKey);
        return {
          id: `nmr-${entry.id}`,
          title: `NMR request${entry.sampleNo ? ` - ${entry.sampleNo}` : ""}`,
          date: localDate(entry.requestDate),
          status: entry.status,
          detail: system?.label ?? "NMR system",
          href: "/nmr-system",
        };
      }),
    ...myDaily.map((duty) => ({
      id: `daily-${duty.id}`,
      title: duty.template.title,
      date: duty.dutyDate,
      status: duty.status,
      detail: "Daily rotating duty",
      href: `/daily-duties?date=${duty.dutyDate.toISOString().slice(0, 10)}`,
    })),
    ...myPipettes.map((check) => ({
      id: `pipette-${check.id}`,
      title: `Pipette ${check.schedule.pipette.number}`,
      date: check.checkDate,
      status: check.status,
      detail: `Room ${check.schedule.pipette.room}`,
      href: `/pipettes?date=${check.checkDate.toISOString().slice(0, 10)}`,
    })),
    ...myInstruments
      .filter((entry) => entry.template.key === "LC_QTOF_MS")
      .map((entry) => ({
        id: `lc-${entry.id}`,
        title: entry.template.title,
        date: entry.dutyDate,
        status: entry.status,
        detail: "Daily specialist instrument record",
        href: `/lc-qtof-ms?date=${entry.dutyDate.toISOString().slice(0, 10)}`,
      })),
  ].sort((left, right) => left.date.getTime() - right.date.getTime()).slice(0, 8);

  const weeklyPersonalDuties: PersonalDuty[] = [
    ...myRoomCleaning.map((cleaning) => ({
      id: `room-cleaning-${cleaning.id}`,
      title: `Room ${cleaning.roomOrArea} cleaning`,
      date: cleaning.startDate,
      status: cleaning.status,
      detail: cleaning.item ?? "Tuesday/Friday room cleaning",
      href: `/cleaning?date=${cleaning.startDate.toISOString().slice(0, 10)}`,
    })),
    ...myCleaning.map((cleaning) => ({
      id: `cleaning-${cleaning.id}`,
      title: `${cleaning.roomOrArea} cleaning - ${cleaning.item ?? cleaning.taskType}`,
      date: cleaning.startDate,
      status: cleaning.status,
      detail: cleaning.endDate ? `${displayDate(cleaning.startDate)} to ${displayDate(cleaning.endDate)}` : "Cleaning duty",
      href: `/cleaning?date=${cleaning.startDate.toISOString().slice(0, 10)}`,
    })),
    ...myInstruments
      .filter((entry) => entry.template.key !== "LC_QTOF_MS")
      .map((entry) => ({
        id: `instrument-${entry.id}`,
        title: entry.template.title,
        date: entry.dutyDate,
        status: entry.status,
        detail: "Weekly specialist instrument record",
        href: `/mplc-pure-c850?date=${entry.dutyDate.toISOString().slice(0, 10)}`,
      })),
    ...mySafety.map((safety) => ({
      id: `safety-${safety.id}`,
      title: safety.type === "PATROL" ? "Safety patrol" : "Safety guide",
      date: safety.date,
      status: safety.status,
      detail: safety.topic ?? "Safety schedule",
      href: `/safety?date=${safety.date.toISOString().slice(0, 10)}`,
    })),
    ...myWaste.map((waste) => ({
      id: `waste-${waste.id}`,
      title: `Waste disposal - ${waste.month}`,
      date: waste.disposalDate ?? today,
      status: waste.status,
      detail: waste.disposalDate ? "Planned disposal" : "Date not set",
      href: "/waste-disposal",
    })),
  ].sort((left, right) => left.date.getTime() - right.date.getTime()).slice(0, 8);

  const equipmentPersonalDuties: PersonalDuty[] = myEquipment.map((check) => ({
    id: `equipment-${check.id}`,
    title: check.equipmentName,
    date: check.checkDate,
    status: check.status,
    detail: check.roomOrArea,
    href: `/equipment-checks?date=${check.checkDate.toISOString().slice(0, 10)}`,
  }));

  const elapsed = Math.max(0, today.getTime() - semester.startDate.getTime());
  const span = semester.endDate.getTime() - semester.startDate.getTime();
  const progress = Math.min(100, Math.round((elapsed / span) * 100));

  return (
    <>
      <PageHeading
        eyebrow="Lab dashboard"
        title={profile?.person ? `Good morning, ${profile.person.name}` : "Good morning, lab team"}
        description={`Today is ${displayDate(today)}. The local app is using the real lab member list.`}
        action={<Badge variant="info">{profile?.appRole ?? "Not signed in"}</Badge>}
      />
      {personId ? (
        <Card className="mb-5 border-primary/20">
          <CardHeader>
            <CardTitle>My assigned duties</CardTitle>
            <CardDescription>Personal schedule for the signed-in member. Items are sorted from earliest to latest.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 xl:grid-cols-3">
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">Daily and checks</h2>
              <PersonalDutyList duties={dailyPersonalDuties} />
            </section>
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">Weekly and scheduled</h2>
              <PersonalDutyList duties={weeklyPersonalDuties} />
            </section>
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">Equipment checks</h2>
              <PersonalDutyList duties={equipmentPersonalDuties} />
            </section>
          </CardContent>
        </Card>
      ) : (
        <Card className="mb-5 border-primary/20">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">Sign in to see your assigned duties directly on this dashboard.</p>
            <Link href="/login" className={buttonVariants({ variant: "default", size: "sm" })}>
              Sign in
            </Link>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pending confirmations" value={pending} note="Assigned previous daily duties" icon={AlertCircle} />
        <StatCard label="Equipment checks today" value={dueEquipment.length} note="First/Second week pattern" icon={FlaskConical} />
        <StatCard label="Today's rotating duties" value={todayDuties.length} note="Morning meeting workflow" icon={ClipboardList} />
        <StatCard label="Active people" value={people} note="Real lab members" icon={CalendarCheck} />
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {[
          ["/morning-meeting", "Morning meeting"],
          ["/pipette-checking", "Pipette checking"],
          ["/instruments", "Special instruments"],
          ["/waste-disposal", "Waste disposal"],
          ["/compliance", "Compliance"],
          ["/safety", "Safety & patrol"],
          ["/contributions", "Duty Compass"],
          ["/library", "Guidance library"],
          ["/master-data", "Master data"],
          ["/qr-directory", "QR links"],
          ["/workbook-modules", "Extra modules"],
          ["/readiness", "Release readiness"],
        ].map(([href, label]) => (
          <Link key={href} href={href} className={buttonVariants({ variant: "outline", size: "sm" })}>
            {label}
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <Card>
          <CardHeader>
            <CardTitle>Today&apos;s duties</CardTitle>
            <CardDescription>Quick view for the morning meeting holder.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {todayDuties.map((duty) => (
              <div key={duty.id} className="flex flex-col justify-between gap-2 rounded-xl bg-muted p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="font-medium">{duty.template.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {duty.assignments.map((entry) => entry.person.name).join(", ")}
                  </p>
                </div>
                <StatusBadge status={duty.status} />
              </div>
            ))}
            <Link href="/morning-meeting" className={buttonVariants({ variant: "default" })}>
              Open morning meeting view
            </Link>
          </CardContent>
        </Card>
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>{semester.name}</CardTitle>
              <CardDescription>{displayDate(semester.startDate)} - {displayDate(semester.endDate)}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-2 flex justify-between text-sm">
                <span>Semester progress</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 rounded-full bg-secondary">
                <div className="h-2 rounded-full bg-primary" style={{ width: `${progress}%` }} />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Rotating duty record</CardTitle>
              <CardDescription>Semester totals, with fair task follow-up available in Duty Compass.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-muted p-3">
                <span className="text-muted-foreground">Scheduled assignments</span>
                <span className="font-semibold">{dutySummary._sum.assignedCount ?? 0}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-muted p-3">
                <span className="text-muted-foreground">Confirmed completed</span>
                <span className="font-semibold">{dutySummary._sum.completedCount ?? 0}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-muted p-3">
                <span className="text-muted-foreground">Not completed</span>
                <span className="font-semibold">{dutySummary._sum.missedCount ?? 0}</span>
              </div>
              <Link href="/contributions" className={buttonVariants({ variant: "outline", size: "sm" })}>
                Open Duty Compass
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
