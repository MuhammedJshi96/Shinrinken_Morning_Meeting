import { ClipboardList, CheckCircle2, Trash2 } from "lucide-react";
import {
  completeNmrRequestEntryAction,
  createNmrRequestEntryAction,
  deleteNmrRequestEntryAction,
  saveWorkbookModuleRowAction,
  updateNmrRequestEntryAction,
} from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { PERSON_ROLE_TYPES, labelForRoleType } from "@/lib/person-rules";
import { isEditor } from "@/lib/permissions";
import {
  NMR_REQUEST_STATUSES,
  NMR_SYSTEMS,
  WORKBOOK_MODULE_SETTING_KEYS,
  parseNmrRequestEntries,
  parseWorkbookModuleRows,
} from "@/lib/workbook-module-settings";
import { dateKey, displayDate, localDate, sortByNaturalName, todayUtc } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function NmrSystemPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; requestSaved?: string; requestDeleted?: string; requestCompleted?: string }>;
}) {
  const query = await searchParams;
  const [responsibleSetting, requestSetting, people, nmrTypes, profile] = await Promise.all([
    prisma.appSetting.findUnique({ where: { key: WORKBOOK_MODULE_SETTING_KEYS.NMR_SYSTEM_RESPONSIBLES } }),
    prisma.appSetting.findUnique({ where: { key: WORKBOOK_MODULE_SETTING_KEYS.NMR_REQUEST_ENTRIES } }),
    prisma.person.findMany({ where: { active: true, roleType: { in: [...PERSON_ROLE_TYPES] } }, orderBy: { name: "asc" } }),
    prisma.nmrType.findMany({ orderBy: { name: "asc" } }),
    getCurrentProfile(),
  ]);
  const responsibleRows = parseWorkbookModuleRows(responsibleSetting?.value ?? null);
  const requestEntries = parseNmrRequestEntries(requestSetting?.value ?? null);
  const orderedPeople = sortByNaturalName(people);
  const peopleById = new Map(orderedPeople.map((person) => [person.id, person]));
  const canEdit = isEditor(profile?.appRole);
  const today = todayUtc();
  const completedRequests = requestEntries.filter((entry) => entry.status === NMR_REQUEST_STATUSES.COMPLETED);
  const pendingRequests = requestEntries.length - completedRequests.length;
  const completedByPerson = completedRequests.reduce<Record<number, number>>((counts, entry) => {
    counts[entry.personId] = (counts[entry.personId] ?? 0) + 1;
    return counts;
  }, {});
  const totalByPerson = requestEntries.reduce<Record<number, number>>((counts, entry) => {
    counts[entry.personId] = (counts[entry.personId] ?? 0) + 1;
    return counts;
  }, {});
  const trackedPeople = orderedPeople
    .filter((person) => totalByPerson[person.id] || completedByPerson[person.id])
    .sort((left, right) =>
      (completedByPerson[right.id] ?? 0) - (completedByPerson[left.id] ?? 0) || left.name.localeCompare(right.name),
    );

  return (
    <>
      <PageHeading
        eyebrow="Instrument request board"
        title="NMR System"
        description="Semester-level NMR system contacts, sample requests for any active member, and a completion tracker that updates when requests are marked complete."
        action={<Badge variant="info">{completedRequests.length} completed / {requestEntries.length || "-"} requests</Badge>}
      />
      {query.saved ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">NMR system responsible people saved.</p> : null}
      {query.requestSaved ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">NMR request record saved.</p> : null}
      {query.requestCompleted ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">NMR request completed and tracker updated.</p> : null}
      {query.requestDeleted ? <p className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">NMR request record deleted.</p> : null}

      <div className="mb-5 grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
        <Card>
          <CardHeader>
            <CardTitle>Semester responsible people</CardTitle>
            <CardDescription>
              These contacts are assigned for the whole semester, not by day or week.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {NMR_SYSTEMS.map((system) => {
              const row = responsibleRows[system.key];
              const names = row?.personIds
                .map((id) => peopleById.get(id)?.name)
                .filter(Boolean)
                .join(", ");
              return (
                <div key={system.key} className="rounded-2xl border bg-white p-4">
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{system.label}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{names || "No responsible people assigned yet"}</p>
                      {row?.notes ? <p className="mt-1 text-sm text-muted-foreground">{row.notes}</p> : null}
                    </div>
                    <Badge variant="neutral">Semester</Badge>
                  </div>
                  {canEdit ? (
                    <form action={saveWorkbookModuleRowAction} className="grid gap-2 xl:grid-cols-[1fr_1fr_1fr_1fr_auto]">
                      <input type="hidden" name="returnTo" value="/nmr-system" />
                      <input type="hidden" name="settingKey" value={WORKBOOK_MODULE_SETTING_KEYS.NMR_SYSTEM_RESPONSIBLES} />
                      <input type="hidden" name="rowKey" value={system.key} />
                      <input type="hidden" name="maxPeople" value="3" />
                      {[1, 2, 3].map((position) => (
                        <Select key={position} name={`person${position}Id`} defaultValue={row?.personIds[position - 1] ?? ""}>
                          <option value="">{position === 1 ? "Main responsible person" : `Backup ${position - 1}`}</option>
                          {orderedPeople.map((person) => (
                            <option key={person.id} value={person.id}>{person.name}</option>
                          ))}
                        </Select>
                      ))}
                      <Input name="notes" defaultValue={row?.notes ?? ""} placeholder="Notes" />
                      <Button type="submit" variant="outline" size="sm">Save</Button>
                    </form>
                  ) : null}
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="border-primary/20 bg-gradient-to-br from-white via-sky-50 to-emerald-50">
          <CardHeader>
            <CardTitle>NMR completion tracker</CardTitle>
            <CardDescription>
              This tracker counts only completed requests, so it updates when the host/admin clicks Complete.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border bg-white/90 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Completed</p>
                <p className="mt-2 text-3xl font-semibold">{completedRequests.length}</p>
              </div>
              <div className="rounded-2xl border bg-white/90 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Pending</p>
                <p className="mt-2 text-3xl font-semibold">{pendingRequests}</p>
              </div>
              <div className="rounded-2xl border bg-white/90 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Active users</p>
                <p className="mt-2 text-3xl font-semibold">{trackedPeople.length}</p>
              </div>
            </div>
            {trackedPeople.length === 0 ? (
              <p className="rounded-2xl border bg-white/80 p-4 text-sm text-muted-foreground">No completed NMR requests yet.</p>
            ) : (
              <div className="overflow-hidden rounded-2xl border bg-white">
                {trackedPeople.map((person) => (
                  <div key={person.id} className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 last:border-b-0">
                    <div>
                      <p className="font-semibold">{person.name}</p>
                      <p className="text-xs text-muted-foreground">{labelForRoleType(person.roleType)}</p>
                    </div>
                    <div className="flex gap-2">
                      <Badge variant="success">{completedByPerson[person.id] ?? 0} completed</Badge>
                      <Badge variant="neutral">{totalByPerson[person.id] ?? 0} total</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="gap-3 xl:flex xl:flex-row xl:items-start xl:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-primary" />
              NMR request records
            </CardTitle>
            <CardDescription>
              Submit samples for either NMR system. Any active lab member can be selected as the request user.
            </CardDescription>
          </div>
          <Badge variant="info">{requestEntries.length} request rows</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          {canEdit ? (
            <form action={createNmrRequestEntryAction} className="grid gap-3 rounded-2xl border bg-muted/50 p-4 lg:grid-cols-[150px_1fr_1fr_100px_110px_140px_1fr_auto]">
              <label className="space-y-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Date
                <Input type="date" name="requestDate" defaultValue={dateKey(today)} required />
              </label>
              <label className="space-y-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                System
                <Select name="systemKey" required>
                  {NMR_SYSTEMS.map((system) => <option key={system.key} value={system.key}>{system.label}</option>)}
                </Select>
              </label>
              <label className="space-y-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                User
                <Select name="personId" required>
                  <option value="">Choose active member</option>
                  {orderedPeople.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                </Select>
              </label>
              <label className="space-y-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                No.
                <Input name="sampleNo" placeholder="No." />
              </label>
              <label className="space-y-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Weight
                <Input name="weightMg" placeholder="mg" />
              </label>
              <label className="space-y-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Type
                <Select name="nmrType">
                  <option value="">Choose type</option>
                  {nmrTypes.map((type) => <option key={type.id} value={type.name}>{type.name}</option>)}
                </Select>
              </label>
              <label className="space-y-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Result
                <Input name="result" placeholder="Result later" />
              </label>
              <Button type="submit" className="self-end">Add</Button>
            </form>
          ) : null}
          {requestEntries.length === 0 ? (
            <p className="rounded-2xl border bg-white p-4 text-sm text-muted-foreground">
              No NMR request records yet. Add the first record when someone submits an NMR sample.
            </p>
          ) : (
            <div className="overflow-hidden rounded-2xl border">
              <div className="hidden grid-cols-[110px_1fr_1fr_80px_90px_110px_120px_180px] bg-muted px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground xl:grid">
                <span>Date</span>
                <span>System</span>
                <span>User</span>
                <span>No.</span>
                <span>Weight</span>
                <span>NMR type</span>
                <span>Status</span>
                <span>Actions</span>
              </div>
              <div className="divide-y">
                {requestEntries.map((entry) => {
                  const person = peopleById.get(entry.personId);
                  const system = NMR_SYSTEMS.find((item) => item.key === entry.systemKey) ?? NMR_SYSTEMS[0];
                  const isCompleted = entry.status === NMR_REQUEST_STATUSES.COMPLETED;
                  return (
                    <div key={entry.id} className="grid gap-3 bg-white p-4 xl:grid-cols-[110px_1fr_1fr_80px_90px_110px_120px_180px] xl:items-center">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground xl:hidden">Date</p>
                        <p className="font-medium">{displayDate(localDate(entry.requestDate))}</p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground xl:hidden">System</p>
                        <p className="text-sm">{system.label}</p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground xl:hidden">User</p>
                        <p>{person?.name ?? `Person #${entry.personId}`}</p>
                        {person ? <p className="text-xs text-muted-foreground">{labelForRoleType(person.roleType)}</p> : null}
                      </div>
                      <p><span className="mr-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground xl:hidden">No.</span>{entry.sampleNo || "-"}</p>
                      <p><span className="mr-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground xl:hidden">Weight</span>{entry.weightMg || "-"}</p>
                      <Badge variant="neutral" className="w-fit">{entry.nmrType || "No type"}</Badge>
                      <div className="space-y-1">
                        <Badge variant={isCompleted ? "success" : "warning"}>{isCompleted ? "Completed" : "Pending"}</Badge>
                        {entry.completedAt ? <p className="text-xs text-muted-foreground">{displayDate(new Date(entry.completedAt))}</p> : null}
                      </div>
                      {canEdit ? (
                        <div className="flex flex-wrap gap-2">
                          {!isCompleted ? (
                            <form action={completeNmrRequestEntryAction}>
                              <input type="hidden" name="entryId" value={entry.id} />
                              <Button type="submit" size="sm" className="w-full sm:w-auto">
                                <CheckCircle2 className="h-4 w-4" />
                                Complete
                              </Button>
                            </form>
                          ) : null}
                          <details className="w-full rounded-xl border bg-muted/40 p-2 xl:w-auto">
                            <summary className="cursor-pointer list-none text-xs font-medium text-primary">Edit</summary>
                            <form action={updateNmrRequestEntryAction} className="mt-3 grid gap-2">
                              <input type="hidden" name="entryId" value={entry.id} />
                              <Input type="date" name="requestDate" defaultValue={entry.requestDate} required />
                              <Select name="systemKey" defaultValue={entry.systemKey} required>
                                {NMR_SYSTEMS.map((systemOption) => <option key={systemOption.key} value={systemOption.key}>{systemOption.label}</option>)}
                              </Select>
                              <Select name="personId" defaultValue={entry.personId} required>
                                {orderedPeople.map((personOption) => <option key={personOption.id} value={personOption.id}>{personOption.name}</option>)}
                              </Select>
                              <Input name="sampleNo" defaultValue={entry.sampleNo} placeholder="No." />
                              <Input name="weightMg" defaultValue={entry.weightMg} placeholder="Weight mg" />
                              <Select name="nmrType" defaultValue={entry.nmrType}>
                                <option value="">No type</option>
                                {nmrTypes.map((type) => <option key={type.id} value={type.name}>{type.name}</option>)}
                                {entry.nmrType && !nmrTypes.some((type) => type.name === entry.nmrType) ? <option value={entry.nmrType}>{entry.nmrType}</option> : null}
                              </Select>
                              <Input name="result" defaultValue={entry.result} placeholder="Result" />
                              <Input name="notes" defaultValue={entry.notes} placeholder="Optional note" />
                              <Button type="submit" variant="outline" size="sm">Save</Button>
                            </form>
                          </details>
                          <form action={deleteNmrRequestEntryAction}>
                            <input type="hidden" name="entryId" value={entry.id} />
                            <Button type="submit" variant="outline" size="sm" className="border-rose-200 text-rose-900 hover:bg-rose-50">
                              <Trash2 className="h-4 w-4" />
                              Delete
                            </Button>
                          </form>
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">View only</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
