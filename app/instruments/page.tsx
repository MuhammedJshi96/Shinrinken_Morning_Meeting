import Link from "next/link";
import { initializeInstrumentSchedulesAction } from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { SEMESTER_STATUSES } from "@/lib/status-options";

export const dynamic = "force-dynamic";

export default async function InstrumentsOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ initialized?: string }>;
}) {
  const query = await searchParams;
  const [semester, profile] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
  ]);
  if (!semester) return <PageHeading title="Special instruments" description="No active semester exists." />;

  const [lcCount, mplcCount] = await Promise.all([
    prisma.taskOccurrence.count({ where: { semesterId: semester.id, template: { key: "LC_QTOF_MS" } } }),
    prisma.taskOccurrence.count({ where: { semesterId: semester.id, template: { key: "MPLC_PURE_C850" } } }),
  ]);
  const canAdmin = profile?.appRole === "ADMIN";
  const total = lcCount + mplcCount;

  return (
    <>
      <PageHeading
        title="Special instruments"
        description="The combined page was split into two focused workspaces so LC-QTOF-MS and MPLC can be tracked cleanly."
        action={<Badge variant="info">{total} semester records</Badge>}
      />
      {query.initialized ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Instrument schedules created for the active semester.
        </p>
      ) : null}
      {canAdmin && total === 0 ? (
        <Card className="mb-5 border-primary/20">
          <CardHeader>
            <CardTitle>Set up instrument checks</CardTitle>
            <CardDescription>Create daily LC-QTOF-MS entries and weekly MPLC PURE C-850 entries for this semester.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={initializeInstrumentSchedulesAction}>
              <input type="hidden" name="returnTo" value="/instruments" />
              <Button type="submit">Create instrument schedules</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="overflow-hidden border-primary/20">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>LC-QTOF-MS</CardTitle>
              <Badge variant="neutral">{lcCount} daily records</Badge>
            </div>
            <CardDescription>One responsible person for the full semester, with daily weekday status and problem notes.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/lc-qtof-ms" className={buttonVariants({ variant: "default" })}>
              Open LC-QTOF-MS
            </Link>
          </CardContent>
        </Card>
        <Card className="overflow-hidden border-primary/20">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>MPLC PURE C-850</CardTitle>
              <Badge variant="neutral">{mplcCount} weekly records</Badge>
            </div>
            <CardDescription>Weekly assignment for up to two people. Open MPLC rows stay visible through the week until completed.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/mplc-pure-c850" className={buttonVariants({ variant: "default" })}>
              Open MPLC PURE C-850
            </Link>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
