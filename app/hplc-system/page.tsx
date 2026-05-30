import { Gauge, Sparkles } from "lucide-react";
import { saveWorkbookModuleRowAction } from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { GENERAL_DUTY_ROLE_TYPES } from "@/lib/person-rules";
import { isEditor } from "@/lib/permissions";
import {
  HPLC_MACHINES,
  WORKBOOK_MODULE_SETTING_KEYS,
  parseWorkbookModuleRows,
} from "@/lib/workbook-module-settings";
import { sortByNaturalName } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HplcSystemPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const query = await searchParams;
  const [setting, people, profile] = await Promise.all([
    prisma.appSetting.findUnique({ where: { key: WORKBOOK_MODULE_SETTING_KEYS.HPLC_MACHINES } }),
    prisma.person.findMany({ where: { active: true, roleType: { in: [...GENERAL_DUTY_ROLE_TYPES] } }, orderBy: { name: "asc" } }),
    getCurrentProfile(),
  ]);
  const rows = parseWorkbookModuleRows(setting?.value ?? null);
  const orderedPeople = sortByNaturalName(people);
  const peopleById = new Map(orderedPeople.map((person) => [person.id, person.name]));
  const canEdit = isEditor(profile?.appRole);

  return (
    <>
      <PageHeading
        eyebrow="Instrument ownership"
        title="HPLC System"
        description="Simple person-in-charge table for HPLC 1220 and HPLC 1260, matching the workbook sheet."
        action={<Badge variant="info">{HPLC_MACHINES.length} machines</Badge>}
      />
      {query.saved ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">HPLC responsibility saved.</p> : null}

      <div className="mb-5 rounded-3xl border bg-gradient-to-br from-white via-sky-50 to-emerald-50 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Gauge className="h-6 w-6 text-primary" />
          <div>
            <p className="font-semibold">Workbook rule</p>
            <p className="text-sm text-muted-foreground">The original sheet only records each HPLC machine and the person in charge, so this page stays intentionally simple.</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {HPLC_MACHINES.map((machine) => {
          const row = rows[machine.key];
          const names = row?.personIds.map((id) => peopleById.get(id)).filter(Boolean).join(", ");
          return (
            <Card key={machine.key} className="transition hover:-translate-y-0.5 hover:shadow-card">
              <CardHeader>
                <CardTitle>{machine.label}</CardTitle>
                <CardDescription>{names || "No person in charge assigned yet"}</CardDescription>
              </CardHeader>
              <CardContent>
                {canEdit ? (
                  <form action={saveWorkbookModuleRowAction} className="space-y-3">
                    <input type="hidden" name="returnTo" value="/hplc-system" />
                    <input type="hidden" name="settingKey" value={WORKBOOK_MODULE_SETTING_KEYS.HPLC_MACHINES} />
                    <input type="hidden" name="rowKey" value={machine.key} />
                    <input type="hidden" name="maxPeople" value="2" />
                    <div className="grid gap-2 md:grid-cols-2">
                      {[1, 2].map((position) => (
                        <Select key={position} name={`person${position}Id`} defaultValue={row?.personIds[position - 1] ?? ""}>
                          <option value="">{position === 1 ? "Main person" : "Backup person"}</option>
                          {orderedPeople.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                        </Select>
                      ))}
                    </div>
                    <Input name="notes" defaultValue={row?.notes ?? ""} placeholder="Short notes, usage rule, or contact details" />
                    <Button type="submit" variant="outline" size="sm">Save HPLC owner</Button>
                  </form>
                ) : (
                  <p className="text-sm text-muted-foreground">{row?.notes || "No notes."}</p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
      <p className="mt-5 rounded-2xl border bg-white p-4 text-sm text-muted-foreground">
        <Sparkles className="mr-2 inline h-4 w-4 text-primary" />
        Later, this can connect to column inventory and maintenance logs. For now, it gives students a clean place to find the responsible people.
      </p>
    </>
  );
}
