import { BookOpenCheck, CheckCircle2, Sparkles } from "lucide-react";
import {
  createCheckoutProcedureRecordAction,
  deleteCheckoutProcedureRecordAction,
  updateCheckoutProcedureRecordAction,
} from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { isEditor } from "@/lib/permissions";
import {
  CHECKOUT_PROCEDURE_GROUPS,
  CHECKOUT_PROCEDURE_ITEMS,
  CLEANING_TASK_TYPES,
  checkoutProgress,
  parseCheckoutNotes,
} from "@/lib/operational-modules";
import { CLEANING_STATUSES, SEMESTER_STATUSES } from "@/lib/status-options";
import { dateKey, displayDate, sortByNaturalName, todayUtc } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CheckoutProceduresPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; saved?: string; deleted?: string }>;
}) {
  const query = await searchParams;
  const [semester, profile, people] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
    prisma.person.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  if (!semester) return <PageHeading title="Checkout procedures" description="No active semester exists." />;
  const canEdit = isEditor(profile?.appRole);
  const canAdmin = profile?.appRole === "ADMIN";
  const records = await prisma.cleaningOccurrence.findMany({
    where: { semesterId: semester.id, taskType: CLEANING_TASK_TYPES.CHECKOUT },
    include: { assignments: { include: { person: true }, orderBy: { position: "asc" } } },
    orderBy: [{ startDate: "asc" }, { id: "asc" }],
  });
  const orderedPeople = sortByNaturalName(people);

  return (
    <>
      <PageHeading
        eyebrow="Extra module"
        title="Checkout procedures"
        description="A simple Excel-derived leaving checklist: transfer tasks, clean glassware, clear spaces, clear desk, handle samples, and get sensei confirmation."
        action={<Badge variant="success">Own tab</Badge>}
      />
      {query.created ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Checkout record created.</p> : null}
      {query.saved ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Checkout checklist saved.</p> : null}
      {query.deleted ? <p className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">Checkout record deleted.</p> : null}

      <div className="mb-5 grid gap-5 xl:grid-cols-[0.75fr_1.25fr]">
        <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-white via-emerald-50/50 to-sky-50/60">
          <CardHeader>
            <div className="flex items-center gap-2">
              <BookOpenCheck className="h-5 w-5 text-primary" />
              <CardTitle>Procedure from Excel</CardTitle>
            </div>
            <CardDescription>Keep it light: check the required areas and confirm when sensei approves.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {CHECKOUT_PROCEDURE_GROUPS.map((group, index) => (
              <div key={group.title} className="rounded-2xl border bg-white/85 p-4 transition hover:-translate-y-0.5 hover:shadow-card">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Area {index + 1}</p>
                <p className="mt-1 font-semibold">{group.title}</p>
                <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                  {group.items.map((item) => <li key={item.key}>- {item.label}</li>)}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Add person to checkout list</CardTitle>
            <CardDescription>The Excel sheet tracks name, date of leaving, check status, and sensei confirmation.</CardDescription>
          </CardHeader>
          <CardContent>
            {canEdit ? (
              <form action={createCheckoutProcedureRecordAction} className="grid gap-3 md:grid-cols-[1fr_220px_auto]">
                <Select name="personId" required>
                  <option value="">Choose person leaving</option>
                  {orderedPeople.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                </Select>
                <Input name="leavingDate" type="date" defaultValue={dateKey(todayUtc())} required />
                <Button type="submit">Create checklist</Button>
              </form>
            ) : (
              <p className="text-sm text-muted-foreground">Sign in as Admin or Host to create checkout records.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {records.length === 0 ? (
          <Card className="xl:col-span-2">
            <CardContent className="p-6 text-sm text-muted-foreground">No checkout records yet.</CardContent>
          </Card>
        ) : records.map((record) => {
          const notes = parseCheckoutNotes(record.notes);
          const progress = checkoutProgress(notes);
          const personName = record.assignments[0]?.person.name ?? record.item ?? "Unassigned person";
          const isFinished =
            progress.percent === 100 &&
            record.status === CLEANING_STATUSES.COMPLETED &&
            notes.senseiConfirmed;
          const recordContent = (
            <>
              <CardHeader className="bg-gradient-to-r from-white to-emerald-50">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle>{personName}</CardTitle>
                    <CardDescription>Date of leaving: {displayDate(record.startDate)}</CardDescription>
                  </div>
                  <StatusBadge status={record.status} />
                </div>
                <div className="mt-3 h-2 rounded-full bg-secondary">
                  <div className="h-2 rounded-full bg-primary transition-all" style={{ width: `${progress.percent}%` }} />
                </div>
                <p className="text-xs text-muted-foreground">{progress.done} / {progress.total} checklist items complete</p>
              </CardHeader>
              <CardContent className="space-y-4">
                {canEdit ? (
                  <>
                    <form action={updateCheckoutProcedureRecordAction} className="space-y-4">
                      <input type="hidden" name="occurrenceId" value={record.id} />
                      {CHECKOUT_PROCEDURE_GROUPS.map((group) => (
                        <div key={group.title} className="rounded-2xl border bg-white p-4">
                          <p className="font-semibold">{group.title}</p>
                          <div className="mt-3 grid gap-2">
                            {group.items.map((item) => (
                              <label key={item.key} className="flex items-start gap-3 rounded-xl bg-muted/60 p-3 text-sm">
                                <input type="checkbox" name={item.key} defaultChecked={notes.checklist[item.key]} className="mt-1 h-4 w-4" />
                                <span>{item.label}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}
                      <div className="grid gap-3 md:grid-cols-2">
                        <label className="flex items-center gap-3 rounded-xl border bg-white p-3 text-sm font-medium">
                          <input type="checkbox" name="checkStatus" defaultChecked={record.status === CLEANING_STATUSES.COMPLETED} className="h-4 w-4" />
                          Final check status complete
                        </label>
                        <label className="flex items-center gap-3 rounded-xl border bg-white p-3 text-sm font-medium">
                          <input type="checkbox" name="senseiConfirmed" defaultChecked={notes.senseiConfirmed} className="h-4 w-4" />
                          Sensei confirmation
                        </label>
                      </div>
                      <Input name="notes" defaultValue={notes.notes} placeholder="Optional notes" />
                      <Button type="submit">Save checkout checklist</Button>
                    </form>
                    {canAdmin ? (
                      <details className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
                        <summary className="cursor-pointer list-none text-sm font-semibold text-rose-900">Admin delete record</summary>
                        <p className="mt-2 text-sm text-rose-900/80">
                          Delete only if this checkout row was created by mistake. This removes the checklist and its assignee link.
                        </p>
                        <form action={deleteCheckoutProcedureRecordAction} className="mt-3">
                          <input type="hidden" name="occurrenceId" value={record.id} />
                          <Button type="submit" variant="outline" size="sm" className="border-rose-300 text-rose-900 hover:bg-rose-100">
                            Delete checkout record
                          </Button>
                        </form>
                      </details>
                    ) : null}
                  </>
                ) : (
                  <div className="grid gap-2">
                    {CHECKOUT_PROCEDURE_ITEMS.map((item) => (
                      <div key={item.key} className="flex items-center gap-2 rounded-xl bg-muted p-3 text-sm">
                        <CheckCircle2 className={notes.checklist[item.key] ? "h-4 w-4 text-emerald-700" : "h-4 w-4 text-muted-foreground"} />
                        {item.label}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </>
          );
          if (isFinished) {
            return (
              <details key={record.id} className="overflow-hidden rounded-2xl border bg-white shadow-sm">
                <summary className="cursor-pointer list-none bg-gradient-to-r from-emerald-50 via-white to-sky-50 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-lg font-semibold">{personName}</p>
                      <p className="text-sm text-muted-foreground">Date of leaving: {displayDate(record.startDate)}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="success">100% complete</Badge>
                      <StatusBadge status={record.status} />
                      <span className="rounded-xl border bg-white px-3 py-2 text-sm font-medium text-primary">Expand full record</span>
                    </div>
                  </div>
                </summary>
                <div className="border-t">{recordContent}</div>
              </details>
            );
          }
          return (
            <Card key={record.id} className="overflow-hidden">
              {recordContent}
            </Card>
          );
        })}
      </div>
      <div className="mt-5 rounded-2xl border bg-white p-4 text-sm text-muted-foreground">
        <Sparkles className="mr-2 inline h-4 w-4 text-primary" />
        This module intentionally stays simple: it follows the Excel checklist and avoids extra approval workflow until the lab asks for it.
      </div>
    </>
  );
}
