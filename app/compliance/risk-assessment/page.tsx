import { ComplianceModuleWorkspace } from "@/components/compliance/compliance-module-workspace";

export const dynamic = "force-dynamic";

export default async function RiskAssessmentCompliancePage({
  searchParams,
}: {
  searchParams: Promise<{ initialized?: string }>;
}) {
  const query = await searchParams;
  return (
    <ComplianceModuleWorkspace
      moduleKey="risk-assessment"
      title="Risk assessment compliance"
      description="Track risk assessment submission, returned date, notes, and completion."
      returnTo="/compliance/risk-assessment"
      initialized={query.initialized}
    />
  );
}
