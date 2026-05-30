import { notFound } from "next/navigation";
import { DayNavigator } from "@/components/day-navigator";
import { PageHeading } from "@/components/page-heading";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { localDate, todayUtc } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function EquipmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const date = query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date) ? localDate(query.date) : todayUtc();
  const end = new Date(date.getTime() + 86400000);
  const equipment = await prisma.equipment.findUnique({
    where: { slug },
    include: {
      room: true,
      checkTemplates: true,
      checkOccurrences: {
        where: { checkDate: { gte: date, lt: end } },
        include: { assignments: { include: { person: true } } },
        orderBy: { checkDate: "asc" },
      },
    },
  });
  if (!equipment) notFound();
  const template = equipment.checkTemplates[0];

  return (
    <>
      <PageHeading
        eyebrow="QR-code-ready stable page"
        title={equipment.name}
        description="This address stays stable for this equipment. A future QR code can point here once the app is online."
        action={<Badge variant="info">{equipment.room?.code ?? "Common"}</Badge>}
      />
      <DayNavigator date={date} basePath={`/equipment/${slug}`} note="Showing this equipment check record for one selected day." />
      <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <Card>
          <CardHeader><CardTitle>Checking guidance</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p><span className="text-muted-foreground">Pattern: </span>{template?.weekPattern === "FIRST" ? "First week" : "Second week"}</p>
            <p><span className="text-muted-foreground">Day number: </span>{template?.dayOfWeek}</p>
            <p><span className="text-muted-foreground">Criteria: </span>{template?.criteria ?? "No specific criterion entered yet."}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Check on selected date</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {equipment.checkOccurrences.length === 0 ? (
              <p className="text-sm text-muted-foreground">This equipment is not scheduled for checking on the selected date.</p>
            ) : null}
            {equipment.checkOccurrences.map((check) => (
              <div key={check.id} className="flex flex-col justify-between gap-2 rounded-xl bg-muted p-3 sm:flex-row sm:items-center">
                <div className="text-sm">
                  <p className="text-muted-foreground">{check.assignments.map((entry) => entry.person.name).join(", ")}</p>
                </div>
                <StatusBadge status={check.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
