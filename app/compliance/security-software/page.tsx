import { ComplianceModuleWorkspace } from "@/components/compliance/compliance-module-workspace";

export const dynamic = "force-dynamic";

export default async function SecuritySoftwareCompliancePage({
  searchParams,
}: {
  searchParams: Promise<{ initialized?: string }>;
}) {
  const query = await searchParams;
  return (
    <ComplianceModuleWorkspace
      moduleKey="security-software"
      title="Security software compliance"
      description="Track evidence that each student computer has suitable security software installed and updated."
      returnTo="/compliance/security-software"
      initialized={query.initialized}
    />
  );
}
