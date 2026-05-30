import Link from "next/link";
import { initializeComplianceRecordsAction } from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { COMPLIANCE_STATUSES, SEMESTER_STATUSES } from "@/lib/status-options";

export const dynamic = "force-dynamic";

const complianceCards = [
  {
    title: "Insurance",
    href: "/compliance/insurance",
    match: (name: string) => name.toLowerCase().includes("insurance"),
    description: "Track whether each student has completed the insurance requirement.",
  },
  {
    title: "Security software",
    href: "/compliance/security-software",
    match: (name: string) => name.toLowerCase().includes("security"),
    description: "Track proof that security software is installed and up to date.",
  },
  {
    title: "Risk assessment",
    href: "/compliance/risk-assessment",
    match: (name: string) => name.toLowerCase().includes("risk"),
    description: "Track risk assessment submission and returned dates.",
  },
];

export default async function ComplianceOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ initialized?: string }>;
}) {
  const query = await searchParams;
  const [semester, profile, modules] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
    prisma.complianceModule.findMany({
      include: { records: true, personInCharge: true },
      orderBy: { id: "asc" },
    }),
  ]);
  if (!semester) return <PageHeading title="Compliance management" description="No active semester exists." />;

  const canAdmin = profile?.appRole === "ADMIN";
  const currentRecords = modules.flatMap((module) => module.records.filter((record) => record.semesterId === semester.id));
  const completed = currentRecords.filter((record) => record.status === COMPLIANCE_STATUSES.COMPLETED).length;

  return (
    <>
      <PageHeading
        title="Compliance management"
        description="The three compliance checks now have separate pages, which makes each tracker easier to read and manage."
        action={<Badge variant="info">{completed} / {currentRecords.length || "-"} completed</Badge>}
      />
      {query.initialized ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Compliance checklists are ready for the active students in this semester.
        </p>
      ) : null}
      {canAdmin && currentRecords.length === 0 ? (
        <Card className="mb-5 border-primary/20">
          <CardHeader>
            <CardTitle>Start this semester&apos;s checklists</CardTitle>
            <CardDescription>Create one checklist item per active student for all compliance modules.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={initializeComplianceRecordsAction}>
              <input type="hidden" name="returnTo" value="/compliance" />
              <Button type="submit">Create compliance checklist records</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-3">
        {complianceCards.map((card) => {
          const module = modules.find((candidate) => card.match(candidate.name));
          const records = module?.records.filter((record) => record.semesterId === semester.id) ?? [];
          const moduleCompleted = records.filter((record) => record.status === COMPLIANCE_STATUSES.COMPLETED).length;
          return (
            <Card key={card.href} className="overflow-hidden border-primary/20">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>{card.title}</CardTitle>
                  <Badge variant={moduleCompleted === records.length && records.length > 0 ? "success" : "neutral"}>
                    {moduleCompleted} / {records.length || "-"}
                  </Badge>
                </div>
                <CardDescription>{card.description}</CardDescription>
                <p className="text-sm text-muted-foreground">Owner: {module?.personInCharge?.name ?? "Not assigned"}</p>
              </CardHeader>
              <CardContent>
                <Link href={card.href} className={buttonVariants({ variant: "default" })}>
                  Open {card.title}
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </>
  );
}
