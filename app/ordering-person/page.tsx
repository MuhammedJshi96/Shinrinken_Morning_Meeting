import { ClipboardList, Sparkles } from "lucide-react";
import { saveWorkbookModuleRowAction } from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { isEditor } from "@/lib/permissions";
import {
  ORDERING_AREAS,
  WORKBOOK_MODULE_SETTING_KEYS,
  parseWorkbookModuleRows,
} from "@/lib/workbook-module-settings";
import { sortByNaturalName } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function OrderingPersonPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const query = await searchParams;
  const [setting, people, profile] = await Promise.all([
    prisma.appSetting.findUnique({ where: { key: WORKBOOK_MODULE_SETTING_KEYS.ORDERING_AREAS } }),
    prisma.person.findMany({ where: { active: true, roleType: { in: ["staff", "supervisor"] } }, orderBy: { name: "asc" } }),
    getCurrentProfile(),
  ]);
  const rows = parseWorkbookModuleRows(setting?.value ?? null);
  const orderedPeople = sortByNaturalName(people);
  const peopleById = new Map(orderedPeople.map((person) => [person.id, person.name]));
  const canEdit = isEditor(profile?.appRole);

  return (
    <>
      <PageHeading
        eyebrow="Purchasing contacts"
        title="Ordering Person"
        description="A clean contact table for ordering areas such as solvents, HPLC, LC-MS, 813/315, 809, and daily supplies."
        action={<Badge variant="info">{ORDERING_AREAS.length} ordering areas</Badge>}
      />
      {query.saved ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Ordering contact saved.</p> : null}

      <Card className="mb-5 border-primary/20 bg-gradient-to-br from-white via-emerald-50 to-amber-50">
        <CardHeader>
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-primary" />
            <CardTitle>Simple ordering rule</CardTitle>
          </div>
          <CardDescription>The workbook note says to inform the person in charge in advance. This page keeps those contacts easy to find.</CardDescription>
        </CardHeader>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        {ORDERING_AREAS.map((area) => {
          const row = rows[area.key];
          const names = row?.personIds.map((id) => peopleById.get(id)).filter(Boolean).join(", ");
          return (
            <Card key={area.key} className="transition hover:-translate-y-0.5 hover:shadow-card">
              <CardHeader>
                <CardTitle>{area.label}</CardTitle>
                <CardDescription>{names || "No ordering contacts assigned yet"}</CardDescription>
              </CardHeader>
              <CardContent>
                {canEdit ? (
                  <form action={saveWorkbookModuleRowAction} className="space-y-3">
                    <input type="hidden" name="returnTo" value="/ordering-person" />
                    <input type="hidden" name="settingKey" value={WORKBOOK_MODULE_SETTING_KEYS.ORDERING_AREAS} />
                    <input type="hidden" name="rowKey" value={area.key} />
                    <input type="hidden" name="maxPeople" value="3" />
                    <div className="grid gap-2 md:grid-cols-3">
                      {[1, 2, 3].map((position) => (
                        <Select key={position} name={`person${position}Id`} defaultValue={row?.personIds[position - 1] ?? ""}>
                          <option value="">{position === 1 ? "Main contact" : `Backup ${position - 1}`}</option>
                          {orderedPeople.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                        </Select>
                      ))}
                    </div>
                    <Input name="notes" defaultValue={row?.notes ?? ""} placeholder="Ordering notes or request rule" />
                    <Button type="submit" variant="outline" size="sm">Save contacts</Button>
                  </form>
                ) : (
                  <p className="text-sm text-muted-foreground">{row?.notes || "Please inform the person in charge in advance."}</p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
      <p className="mt-5 rounded-2xl border bg-white p-4 text-sm text-muted-foreground">
        <Sparkles className="mr-2 inline h-4 w-4 text-primary" />
        Only staff and supervisors are selectable here, matching the workbook staff-contact style.
      </p>
    </>
  );
}
