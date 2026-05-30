import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AfterHoursPolicyPage() {
  const policy = await prisma.policyPage.findUnique({ where: { slug: "after-hours-weekend" } });
  return (
    <>
      <PageHeading
        title={policy?.title ?? "After-hours and weekend experiments"}
        description="Policy information only: approval is intentionally not handled in this application."
        action={<Badge variant="warning">Use Slack approval channel</Badge>}
      />
      <Card>
        <CardHeader><CardTitle>Important rule</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm leading-7">
          <p>{policy?.content}</p>
          <p className="rounded-xl bg-amber-50 p-4 text-amber-900">
            Before conducting work outside normal hours, follow the guidance from your laboratory and sensei and use the dedicated Slack channel for actual approval.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
