import { initializeInstrumentSchedulesAction } from "@/app/actions";
import { DayNavigator } from "@/components/day-navigator";
import { InstrumentRecordList } from "@/components/instruments/instrument-record-list";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { isEditor } from "@/lib/permissions";
import { GENERAL_DUTY_ROLE_TYPES } from "@/lib/person-rules";
import { CLEANING_STATUSES, SEMESTER_STATUSES } from "@/lib/status-options";
import { dateKey, displayDate, localDate, sortByNaturalName, todayUtc } from "@/lib/utils";

export const dynamic = "force-dynamic";

function startOfIsoWeek(date: Date) {
  const result = new Date(date.getTime());
  const day = result.getUTCDay() === 0 ? 7 : result.getUTCDay();
  result.setUTCDate(result.getUTCDate() - (day - 1));
  return result;
}

export default async function MplcPureC850Page({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; initialized?: string }>;
}) {
  const query = await searchParams;
  const [semester, profile] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
  ]);
  if (!semester) return <PageHeading title="MPLC PURE C-850" description="No active semester exists." />;

  const date = query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date) ? localDate(query.date) : todayUtc();
  const weekStart = startOfIsoWeek(date);
  const weekEnd = new Date(weekStart.getTime() + 7 * 86400000);
  const dateValue = dateKey(date);
  const [allCount, records, activePeople] = await Promise.all([
    prisma.taskOccurrence.count({ where: { semesterId: semester.id, template: { key: "MPLC_PURE_C850" } } }),
    prisma.taskOccurrence.findMany({
      where: {
        semesterId: semester.id,
        template: { key: "MPLC_PURE_C850" },
        OR: [
          { dutyDate: { gte: weekStart, lt: weekEnd } },
          { dutyDate: { lt: weekStart }, status: { not: CLEANING_STATUSES.COMPLETED } },
        ],
      },
      include: { template: true, assignments: { include: { person: true }, orderBy: { position: "asc" } } },
      orderBy: [{ dutyDate: "asc" }, { templateId: "asc" }],
    }),
    prisma.person.findMany({ where: { active: true, roleType: { in: [...GENERAL_DUTY_ROLE_TYPES] } }, orderBy: { name: "asc" } }),
  ]);

  const canAdmin = profile?.appRole === "ADMIN";
  const canAssign = isEditor(profile?.appRole);
  const canEdit = isEditor(profile?.appRole);
  const orderedPeople = sortByNaturalName(activePeople);
  const overdueCount = records.filter((record) => record.dutyDate < weekStart && record.status !== CLEANING_STATUSES.COMPLETED).length;

  return (
    <>
      <PageHeading
        title="MPLC PURE C-850"
        description={`Weekly status for ${displayDate(weekStart)} to ${displayDate(new Date(weekEnd.getTime() - 86400000))}. Open rows stay visible until completed.`}
        action={<Badge variant={overdueCount ? "warning" : "info"}>{overdueCount ? `${overdueCount} overdue` : `${allCount} semester records`}</Badge>}
      />
      {query.initialized ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Instrument schedules created for the active semester.</p> : null}
      <DayNavigator date={date} basePath="/mplc-pure-c850" note="MPLC is weekly. The current weekly row remains visible through the week, and unfinished older rows stay open." />

      {canAdmin && allCount === 0 ? (
        <Card className="mb-5 border-primary/20">
          <CardHeader>
            <CardTitle>Set up MPLC checks</CardTitle>
            <CardDescription>Create daily LC-QTOF-MS entries and weekly MPLC PURE C-850 entries for this semester.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={initializeInstrumentSchedulesAction}>
              <input type="hidden" name="returnTo" value="/mplc-pure-c850" />
              <Button type="submit">Create instrument schedules</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Weekly MPLC record</CardTitle>
          <CardDescription>Assign up to two people. Check ELSD/UV, solvent and injection, and line condition.</CardDescription>
        </CardHeader>
        <CardContent>
          <InstrumentRecordList
            entries={records}
            canEdit={canEdit}
            canAssign={canAssign}
            activePeople={orderedPeople}
            allowOccurrenceAssignment
            returnTo="/mplc-pure-c850"
            viewDate={dateValue}
            emptyText="No MPLC row is open for this selected week."
          />
        </CardContent>
      </Card>
    </>
  );
}
