import { confirmWasteDisposalAction, updateWasteDisposalAction } from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { GENERAL_DUTY_ROLE_TYPES } from "@/lib/person-rules";
import {
  labelForStatus,
  SEMESTER_STATUSES,
  SUPERVISOR_CONFIRMATION_STATUSES,
  WASTE_STATUSES,
} from "@/lib/status-options";
import { dateKey, sortByNaturalName } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function WasteDisposalPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const query = await searchParams;
  const [semester, profile, people] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
    prisma.person.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  if (!semester) return <PageHeading title="Waste disposal" description="No active semester exists." />;
  const records = await prisma.wasteDisposalRecord.findMany({
    where: { semesterId: semester.id },
    include: { assignments: { include: { person: true }, orderBy: { position: "asc" } }, supervisor: true },
    orderBy: [{ disposalDate: { sort: "asc", nulls: "last" } }, { id: "asc" }],
  });
  const canAdmin = profile?.appRole === "ADMIN";
  const canPlan = canAdmin || profile?.appRole === "MORNING_HOLDER";
  const canConfirm = canAdmin || profile?.appRole === "SUPERVISOR";
  const orderedPeople = sortByNaturalName(people);
  const dutyPeople = orderedPeople.filter((person) => (GENERAL_DUTY_ROLE_TYPES as readonly string[]).includes(person.roleType));
  const supervisors = orderedPeople.filter((person) => person.roleType === "supervisor");

  return (
    <>
      <PageHeading
        title="Waste disposal"
        description="Plan monthly disposal, record waste-can totals, and collect required supervisor confirmation."
        action={<Badge variant="warning">Supervisor confirmation required</Badge>}
      />
      {query.saved ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Waste disposal details saved.
        </p>
      ) : null}
      <div className="grid gap-4 xl:grid-cols-2">
        {records.map((record) => (
          <Card key={record.id}>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <CardTitle>{record.month}</CardTitle>
                <StatusBadge status={record.status} />
              </div>
              <CardDescription>
                Confirmation: {labelForStatus(record.supervisorConfirmationStatus)} by {record.supervisor?.name ?? "unassigned supervisor"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {canPlan ? (
                <form action={updateWasteDisposalAction} className="space-y-3">
                  <input type="hidden" name="recordId" value={record.id} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-sm font-medium">
                      Disposal date
                      <Input type="date" name="disposalDate" defaultValue={record.disposalDate ? dateKey(record.disposalDate) : ""} />
                    </label>
                    <label className="space-y-1 text-sm font-medium">
                      Disposal time
                      <Input type="time" name="disposalTime" defaultValue={record.disposalTime ?? ""} />
                    </label>
                    <label className="space-y-1 text-sm font-medium">
                      Document deadline
                      <Input type="date" name="documentSubmissionDeadline" defaultValue={record.documentSubmissionDeadline ? dateKey(record.documentSubmissionDeadline) : ""} />
                    </label>
                    <label className="space-y-1 text-sm font-medium">
                      Status
                      <Select name="status" defaultValue={record.status} className="w-full">
                        {Object.values(WASTE_STATUSES).map((status) => (
                          <option key={status} value={status}>{labelForStatus(status)}</option>
                        ))}
                      </Select>
                    </label>
                    <label className="space-y-1 text-sm font-medium">
                      Confirming supervisor
                      <Select name="supervisorId" defaultValue={record.supervisorId ?? ""} className="w-full">
                        <option value="">Not assigned</option>
                        {supervisors.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                      </Select>
                    </label>
                    <label className="space-y-1 text-sm font-medium">
                      Normal waste cans
                      <Input type="number" min="0" name="normalWasteCans" defaultValue={record.normalWasteCans ?? ""} />
                    </label>
                    <label className="space-y-1 text-sm font-medium">
                      Halogen waste cans
                      <Input type="number" min="0" name="halogenWasteCans" defaultValue={record.halogenWasteCans ?? ""} />
                    </label>
                    {[1, 2].map((position) => (
                      <label key={position} className="space-y-1 text-sm font-medium">
                        Assigned person {position}
                        <Select name={`person${position}Id`} defaultValue={record.assignments.find((item) => item.position === position)?.personId ?? ""} className="w-full">
                          <option value="">Not assigned</option>
                          {dutyPeople.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                        </Select>
                      </label>
                    ))}
                  </div>
                  <Input name="notes" defaultValue={record.notes ?? ""} placeholder="Notes or problem details" />
                  <Button type="submit" size="sm">Save monthly record</Button>
                </form>
              ) : (
                <div className="text-sm text-muted-foreground">
                  <p>Assigned: {record.assignments.map((entry) => entry.person.name).join(", ") || "Not assigned"}</p>
                  <p>Total cans: {record.totalCans ?? "Not entered"}</p>
                </div>
              )}
              {canConfirm ? (
                <form action={confirmWasteDisposalAction} className="flex flex-col gap-2 border-t pt-4 sm:flex-row">
                  <input type="hidden" name="recordId" value={record.id} />
                  <Select name="supervisorConfirmationStatus" defaultValue={record.supervisorConfirmationStatus} className="flex-1">
                    {Object.values(SUPERVISOR_CONFIRMATION_STATUSES).map((status) => (
                      <option key={status} value={status}>{labelForStatus(status)}</option>
                    ))}
                  </Select>
                  <Button type="submit" variant="outline" size="sm">Save confirmation</Button>
                </form>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
