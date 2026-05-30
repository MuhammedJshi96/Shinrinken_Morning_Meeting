import { ComplianceModuleWorkspace } from "@/components/compliance/compliance-module-workspace";

export const dynamic = "force-dynamic";

export default async function InsuranceCompliancePage({
  searchParams,
}: {
  searchParams: Promise<{ initialized?: string }>;
}) {
  const query = await searchParams;
  return (
    <ComplianceModuleWorkspace
      moduleKey="insurance"
      title="Insurance compliance"
      description="Simple checklist for confirming insurance completion by student."
      returnTo="/compliance/insurance"
      initialized={query.initialized}
    />
  );
}
