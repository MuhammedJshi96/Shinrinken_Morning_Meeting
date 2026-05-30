import { initializeInstrumentSchedulesAction, saveLcSemesterResponsibleAction } from "@/app/actions";
import { DayNavigator } from "@/components/day-navigator";
import { InstrumentRecordList } from "@/components/instruments/instrument-record-list";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { LC_QTOF_MS_CHECKLIST } from "@/lib/operational-modules";
import { isEditor } from "@/lib/permissions";
import { GENERAL_DUTY_ROLE_TYPES } from "@/lib/person-rules";
import { SEMESTER_STATUSES } from "@/lib/status-options";
import { dateKey, displayDate, localDate, sortByNaturalName, todayUtc } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function LcQtofMsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; initialized?: string; lcSaved?: string }>;
}) {
  const query = await searchParams;
  const [semester, profile] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
  ]);
  if (!semester) return <PageHeading title="LC-QTOF-MS" description="No active semester exists." />;

  const date = query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date) ? localDate(query.date) : todayUtc();
  const end = new Date(date.getTime() + 86400000);
  const dateValue = dateKey(date);
  const [allCount, records, activePeople, lcAssignments] = await Promise.all([
    prisma.taskOccurrence.count({ where: { semesterId: semester.id, template: { key: "LC_QTOF_MS" } } }),
    prisma.taskOccurrence.findMany({
      where: {
        semesterId: semester.id,
        template: { key: "LC_QTOF_MS" },
        dutyDate: { gte: date, lt: end },
      },
      include: { template: true, assignments: { include: { person: true }, orderBy: { position: "asc" } } },
      orderBy: [{ dutyDate: "asc" }, { templateId: "asc" }],
    }),
    prisma.person.findMany({ where: { active: true, roleType: { in: [...GENERAL_DUTY_ROLE_TYPES] } }, orderBy: { name: "asc" } }),
    prisma.taskOccurrence.findMany({
      where: { semesterId: semester.id, template: { key: "LC_QTOF_MS" } },
      include: { assignments: { include: { person: true } } },
    }),
  ]);

  const canAdmin = profile?.appRole === "ADMIN";
  const canAssign = isEditor(profile?.appRole);
  const canEdit = isEditor(profile?.appRole);
  const orderedPeople = sortByNaturalName(activePeople);
  const lcPersonIds = new Set(lcAssignments.flatMap((record) => record.assignments.map((assignment) => assignment.personId)));
  const lcResponsible =
    lcPersonIds.size === 1
      ? lcAssignments.flatMap((record) => record.assignments).find((assignment) => lcPersonIds.has(assignment.personId))?.person
      : undefined;

  return (
    <>
      <PageHeading
        title="LC-QTOF-MS"
        description={`Daily weekday status for ${displayDate(date)}. The semester responsible person is applied across all LC-QTOF-MS dates.`}
        action={<Badge variant="info">{allCount} semester records</Badge>}
      />
      {query.initialized ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Instrument schedules created for the active semester.</p> : null}
      {query.lcSaved ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">LC-QTOF-MS semester responsibility saved and applied to all daily LC checks.</p> : null}
      <DayNavigator date={date} basePath="/lc-qtof-ms" note="LC-QTOF-MS is checked on weekdays, one day at a time." />

      {canAdmin && allCount === 0 ? (
        <Card className="mb-5 border-primary/20">
          <CardHeader>
            <CardTitle>Set up LC-QTOF-MS checks</CardTitle>
            <CardDescription>Create daily LC-QTOF-MS entries and weekly MPLC entries for this semester.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={initializeInstrumentSchedulesAction}>
              <input type="hidden" name="returnTo" value="/lc-qtof-ms" />
              <Button type="submit">Create instrument schedules</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-5">
          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle>Semester responsible person</CardTitle>
              <CardDescription>
                {lcPersonIds.size > 1
                  ? "Existing daily assignments differ. Save one responsible person to correct all dates."
                  : lcResponsible?.name ?? "Not assigned yet."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {canAssign ? (
                <form action={saveLcSemesterResponsibleAction} className="grid gap-2 sm:grid-cols-[1fr_auto]">
                  <input type="hidden" name="returnTo" value="/lc-qtof-ms" />
                  <input type="hidden" name="viewDate" value={dateValue} />
                  <Select name="assignedPersonId" defaultValue={lcResponsible?.id ?? ""}>
                    <option value="">No person assigned</option>
                    {orderedPeople.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name}
                      </option>
                    ))}
                  </Select>
                  <Button type="submit">Save semester person</Button>
                </form>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Read-only check guide</CardTitle>
              <CardDescription>Reference items from the Excel sheet. Completion is recorded once per day.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {LC_QTOF_MS_CHECKLIST.map((group) => (
                <div key={group.group} className="rounded-xl bg-muted/60 p-3">
                  <p className="text-sm font-semibold">{group.group}</p>
                  <ul className="mt-2 space-y-2 text-sm text-muted-foreground">
                    {group.items.map((item) => (
                      <li key={item} className="flex gap-2">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Daily LC-QTOF-MS record</CardTitle>
            <CardDescription>Use Complete for the fast morning check, or open details only when a problem needs notes.</CardDescription>
          </CardHeader>
          <CardContent>
            <InstrumentRecordList
              entries={records}
              canEdit={canEdit}
              canAssign={canAssign}
              activePeople={orderedPeople}
              allowOccurrenceAssignment={false}
              returnTo="/lc-qtof-ms"
              viewDate={dateValue}
            />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
