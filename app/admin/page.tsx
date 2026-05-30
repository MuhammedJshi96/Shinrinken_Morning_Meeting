import Link from "next/link";
import { clearActiveSemesterAssignmentsAction, createLocalBackupAction } from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { displayDate } from "@/lib/utils";
import {
  WORKBOOK_MODULE_SETTING_KEYS,
  parseNmrRequestEntries,
  parseWorkbookModuleRows,
} from "@/lib/workbook-module-settings";

export const dynamic = "force-dynamic";

function settingSummary(key: string, value: string) {
  if (key === WORKBOOK_MODULE_SETTING_KEYS.NMR_REQUEST_ENTRIES) {
    const entries = parseNmrRequestEntries(value);
    const completed = entries.filter((entry) => entry.status === "COMPLETED").length;
    return `${entries.length} NMR request records, ${completed} completed.`;
  }
  if (
    key === WORKBOOK_MODULE_SETTING_KEYS.NMR_SYSTEM_RESPONSIBLES ||
    key === WORKBOOK_MODULE_SETTING_KEYS.HPLC_MACHINES ||
    key === WORKBOOK_MODULE_SETTING_KEYS.ORDERING_AREAS
  ) {
    const rows = parseWorkbookModuleRows(value);
    return `${Object.keys(rows).length} configured rows.`;
  }
  if (key === WORKBOOK_MODULE_SETTING_KEYS.NMR_SAMPLE_COUNTS) {
    try {
      return `${Object.keys(JSON.parse(value) as Record<string, number>).length} manual NMR count rows.`;
    } catch {
      return "Manual NMR count setting.";
    }
  }
  return value.length > 180 ? `${value.slice(0, 180)}...` : value;
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ assignmentReset?: string }>;
}) {
  const query = await searchParams;
  const profile = await getCurrentProfile();
  const [equipment, pipettes, analytical, preparative, logs, settings] = await Promise.all([
    prisma.equipmentCheckTemplate.count(),
    prisma.pipette.count(),
    prisma.inventoryColumn.count({ where: { inventoryType: "ANALYTICAL" } }),
    prisma.inventoryColumn.count({ where: { inventoryType: "PREPARATIVE" } }),
    prisma.backupLog.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.appSetting.findMany(),
  ]);
  const admin = profile?.appRole === "ADMIN";

  return (
    <>
      <PageHeading
        title="Admin dashboard"
        description="Local management tools and seed-data checks. Sign in as administrator to create backups or export records."
        action={<Badge variant={admin ? "success" : "warning"}>{admin ? "Admin enabled" : "View only"}</Badge>}
      />
      {query.assignmentReset ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Active-semester assignment memory was cleared after creating a local backup.
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Equipment templates", equipment],
          ["Pipettes", pipettes],
          ["Analytical columns", analytical],
          ["Preparative columns", preparative],
        ].map(([label, number]) => (
          <Card key={String(label)}><CardContent className="pt-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold">{number}</p></CardContent></Card>
        ))}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Local backup and export</CardTitle>
            <CardDescription>Files stay inside this project&apos;s local backups folder. No OneDrive or cloud backup is used.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {admin ? (
              <>
                <form action={createLocalBackupAction}>
                  <Button type="submit">Create SQLite backup snapshot</Button>
                </form>
                <div className="flex flex-wrap gap-2">
                  {[
                    "people",
                    "semesters",
                    "roles",
                    "daily-duties",
                    "equipment-checks",
                    "pipettes",
                    "instruments",
                    "cleaning",
                    "waste-disposal",
                    "compliance",
                    "safety",
                    "inventory",
                    "guidance-library",
                  ].map((table) => (
                    <Link key={table} href={`/api/export/${table}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      Export {table}.csv
                    </Link>
                  ))}
                </div>
              </>
            ) : <p className="text-sm text-muted-foreground">Sign in as administrator to use backup or export buttons.</p>}
            <div>
              <p className="mb-2 text-sm font-medium">Recent backups</p>
              {logs.length === 0 ? <p className="text-sm text-muted-foreground">No backup has been created yet.</p> : logs.map((log) => (
                <p key={log.id} className="text-sm text-muted-foreground">{displayDate(log.createdAt)} | {log.fileName}</p>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Confirmed setup decisions</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {settings.map((setting) => (
              <div key={setting.id} className="rounded-xl border bg-white p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{setting.key.replaceAll("_", " ")}</p>
                <p className="mt-1 text-sm">{settingSummary(setting.key, setting.value)}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <Card className="mt-5 border-rose-200 bg-rose-50/50">
        <CardHeader>
          <CardTitle className="text-rose-950">Reset assignment memory</CardTitle>
          <CardDescription className="text-rose-900/80">
            Creates a local SQLite backup first, then clears active-semester assignments and task statuses. People, rooms, equipment, inventory, library records, and generated schedule rows stay in place.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {admin ? (
            <details className="rounded-2xl border border-rose-200 bg-white p-4">
              <summary className="cursor-pointer list-none text-sm font-semibold text-rose-950">
                Show reset button
              </summary>
              <p className="mt-2 text-sm text-rose-900/80">
                Use this when preparing a clean semester assignment setup. The backup file is written to the local backups folder before anything is cleared.
              </p>
              <form action={clearActiveSemesterAssignmentsAction} className="mt-3">
                <Button type="submit" variant="outline" className="border-rose-300 text-rose-950 hover:bg-rose-100">
                  Clear active-semester assignments
                </Button>
              </form>
            </details>
          ) : (
            <p className="text-sm text-rose-900/80">Sign in as Admin to clear assignment memory.</p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
