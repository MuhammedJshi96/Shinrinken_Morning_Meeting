import {
  completeComplianceRecordAction,
  initializeComplianceRecordsAction,
  updateComplianceOwnerAction,
  updateComplianceRecordAction,
} from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  complianceModuleHelp,
  isRiskAssessmentModule,
  isSecuritySoftwareModule,
  parseComplianceDetails,
} from "@/lib/compliance-details";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { GENERAL_DUTY_ROLE_TYPES } from "@/lib/person-rules";
import { COMPLIANCE_STATUSES, labelForStatus, SEMESTER_STATUSES } from "@/lib/status-options";
import { sortByNaturalName } from "@/lib/utils";

type ComplianceModuleKey = "insurance" | "security-software" | "risk-assessment";

const moduleMatchers: Record<ComplianceModuleKey, (name: string) => boolean> = {
  insurance: (name) => name.toLowerCase().includes("insurance"),
  "security-software": (name) => name.toLowerCase().includes("security"),
  "risk-assessment": (name) => name.toLowerCase().includes("risk"),
};

export async function ComplianceModuleWorkspace({
  moduleKey,
  title,
  description,
  returnTo,
  initialized,
}: {
  moduleKey: ComplianceModuleKey;
  title: string;
  description: string;
  returnTo: string;
  initialized?: string;
}) {
  const [semester, profile, people, modules] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
    prisma.person.findMany({
      where: { active: true, roleType: { in: [...GENERAL_DUTY_ROLE_TYPES] } },
      orderBy: { name: "asc" },
    }),
    prisma.complianceModule.findMany({
      include: {
        personInCharge: true,
        records: { include: { person: true }, orderBy: { personId: "asc" } },
      },
      orderBy: { id: "asc" },
    }),
  ]);

  if (!semester) return <PageHeading title={title} description="No active semester exists." />;

  const module = modules.find((candidate) => moduleMatchers[moduleKey](candidate.name));
  if (!module) {
    return (
      <PageHeading
        title={title}
        description="This compliance module has not been seeded yet. Please check the seed data or admin setup."
      />
    );
  }

  const canAdmin = profile?.appRole === "ADMIN";
  const canRecord = canAdmin || profile?.appRole === "MORNING_HOLDER";
  const orderedPeople = sortByNaturalName(people);
  const records = module.records.filter((record) => record.semesterId === semester.id);
  const completed = records.filter((record) => record.status === COMPLIANCE_STATUSES.COMPLETED).length;
  const help = complianceModuleHelp(module.name);

  return (
    <>
      <PageHeading
        title={title}
        description={description}
        action={<Badge variant={completed === records.length && records.length > 0 ? "success" : "info"}>{completed} / {records.length || "-"} completed</Badge>}
      />

      {initialized ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Compliance checklists are ready for the active students in this semester.
        </p>
      ) : null}

      {canAdmin && records.length === 0 ? (
        <Card className="mb-5 border-primary/20">
          <CardHeader>
            <CardTitle>Start this semester&apos;s checklists</CardTitle>
            <CardDescription>Create one checklist item per active student for all compliance modules.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={initializeComplianceRecordsAction}>
              <input type="hidden" name="returnTo" value={returnTo} />
              <Button type="submit">Create compliance checklist records</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <CardHeader className="gap-3 xl:flex xl:flex-row xl:items-start xl:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>{module.name}</CardTitle>
              <Badge variant={completed === records.length && records.length > 0 ? "success" : "neutral"}>
                {completed} / {records.length || "-"}
              </Badge>
            </div>
            <CardDescription className="mt-2">
              Person in charge: {module.personInCharge?.name ?? "Not assigned"} | {help.short}
            </CardDescription>
            <p className="mt-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{help.fields}</p>
          </div>
          {canAdmin ? (
            <form action={updateComplianceOwnerAction} className="grid gap-2 sm:grid-cols-[minmax(220px,1fr)_auto]">
              <input type="hidden" name="moduleId" value={module.id} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <Select name="personInChargeId" defaultValue={module.personInChargeId ?? ""}>
                <option value="">No owner</option>
                {orderedPeople.map((person) => (
                  <option value={person.id} key={person.id}>
                    {person.name}
                  </option>
                ))}
              </Select>
              <Button type="submit" variant="outline" size="sm">
                Save owner
              </Button>
            </form>
          ) : null}
        </CardHeader>
        <CardContent>
          {records.length === 0 ? (
            <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">Checklist records have not been generated yet.</p>
          ) : (
            <div className="grid gap-3 xl:grid-cols-2">
              {records.map((record) => {
                const details = parseComplianceDetails(record.notes);
                return (
                  <div key={record.id} className="rounded-2xl border bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">{record.person.name}</p>
                        <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                          {isSecuritySoftwareModule(module.name) && details.evidenceNote ? <Badge variant="info">Evidence noted</Badge> : null}
                          {isRiskAssessmentModule(module.name) && details.submissionDate ? <Badge variant="neutral">Submitted {details.submissionDate}</Badge> : null}
                          {isRiskAssessmentModule(module.name) && details.returnDate ? <Badge variant="success">Returned {details.returnDate}</Badge> : null}
                        </div>
                      </div>
                      <StatusBadge status={record.status} />
                    </div>
                    {details.notes ? <p className="mt-3 text-sm text-muted-foreground">{details.notes}</p> : null}
                    {canRecord ? (
                      <div className="mt-3 space-y-2 rounded-xl bg-muted/50 p-3">
                        {record.status !== COMPLIANCE_STATUSES.COMPLETED ? (
                          <form action={completeComplianceRecordAction}>
                            <input type="hidden" name="recordId" value={record.id} />
                            <input type="hidden" name="returnTo" value={returnTo} />
                            <Button type="submit" size="sm" className="w-full sm:w-auto">
                              Complete
                            </Button>
                          </form>
                        ) : null}
                        <details>
                          <summary className="cursor-pointer list-none text-sm font-medium text-primary">
                            More details or another status
                          </summary>
                          <form action={updateComplianceRecordAction} className="mt-3 grid gap-3">
                            <input type="hidden" name="recordId" value={record.id} />
                            <input type="hidden" name="returnTo" value={returnTo} />
                            <label className="space-y-1 text-sm font-medium">
                              Status
                              <Select name="status" defaultValue={record.status}>
                                {Object.values(COMPLIANCE_STATUSES).map((status) => (
                                  <option value={status} key={status}>
                                    {labelForStatus(status)}
                                  </option>
                                ))}
                              </Select>
                            </label>
                            {isSecuritySoftwareModule(module.name) ? (
                              <label className="space-y-1 text-sm font-medium">
                                Screenshot / evidence note
                                <Input name="evidenceNote" defaultValue={details.evidenceNote} placeholder="Example: screenshot received on Slack" />
                              </label>
                            ) : null}
                            {isRiskAssessmentModule(module.name) ? (
                              <div className="grid gap-3 sm:grid-cols-2">
                                <label className="space-y-1 text-sm font-medium">
                                  Submission date
                                  <Input name="submissionDate" type="date" defaultValue={details.submissionDate} />
                                </label>
                                <label className="space-y-1 text-sm font-medium">
                                  Return date
                                  <Input name="returnDate" type="date" defaultValue={details.returnDate} />
                                </label>
                              </div>
                            ) : null}
                            <label className="space-y-1 text-sm font-medium">
                              Notes
                              <Input name="notes" defaultValue={details.notes} placeholder="Optional note" />
                            </label>
                            <Button type="submit" variant="outline" size="sm" className="w-full sm:w-auto">
                              Save details
                            </Button>
                          </form>
                        </details>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
