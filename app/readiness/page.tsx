import Link from "next/link";
import { CheckCircle2, CircleDashed, ClipboardList, TriangleAlert } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { CLEANING_TASK_TYPES } from "@/lib/operational-modules";
import { STUDENT_ROLE_TYPES } from "@/lib/person-rules";
import { SEMESTER_STATUSES } from "@/lib/status-options";
import {
  NMR_REQUEST_STATUSES,
  NMR_SYSTEMS,
  WORKBOOK_MODULE_SETTING_KEYS,
  parseNmrRequestEntries,
  parseWorkbookModuleRows,
} from "@/lib/workbook-module-settings";
import { todayUtc } from "@/lib/utils";

export const dynamic = "force-dynamic";

const workingModules = [
  "People, roles, semesters and local access roles",
  "Morning meeting, rotating duties and equipment checks",
  "Pipette, specialist instrument, room cleaning and 813 cleaning tracking",
  "Waste disposal, compliance, safety/patrol and guidance library",
  "Column inventory, Duty Compass, CSV export and local backup",
  "Master data overview, QR-ready link directory and started workbook modules",
];

const futureDeploymentWork = [
  "Generate visible QR image files after the local workflows and final URLs are approved.",
  "Replace local login with secure online authentication before deployment outside this computer.",
  "Replace SQLite with PostgreSQL/Supabase only after the local version is approved.",
  "Review policy wording and completion authority with the laboratory before real use.",
];

const localTrialSteps = [
  "Rename or create the real active semester before the first official lab trial.",
  "Enter real role, daily, equipment, pipette, cleaning, compliance, safety, waste, LC-QTOF-MS, MPLC, and NMR assignments.",
  "Run one morning meeting using only the app and record what feels slow or unclear.",
  "Create a local backup after the first successful trial and before any large correction pass.",
];

function readinessVariant(status: "READY" | "NEEDS_DATA" | "REVIEW") {
  if (status === "READY") return "success";
  if (status === "NEEDS_DATA") return "warning";
  return "info";
}

function readinessIcon(status: "READY" | "NEEDS_DATA" | "REVIEW") {
  if (status === "READY") return CheckCircle2;
  if (status === "NEEDS_DATA") return TriangleAlert;
  return CircleDashed;
}

export default async function ReadinessPage() {
  const semester = await prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } });
  const today = todayUtc();
  const [
    activePeople,
    activeStudents,
    roleAssignments,
    dailyAssignments,
    equipmentAssignments,
    pipetteAssignedChecks,
    pipetteModelCount,
    pipetteCriterionCount,
    pipetteDetailedChecks,
    roomCleaningRows,
    roomCleaningCompleted,
    cleaningGroupMembers,
    complianceOwners,
    complianceRecords,
    complianceCompleted,
    wasteRecords,
    wasteAssignedRecords,
    safetyRows,
    safetyAssignedRows,
    instrumentAssignments,
    libraryItems,
    backupLogs,
  ] = semester
    ? await Promise.all([
        prisma.person.count({ where: { active: true } }),
        prisma.person.count({ where: { active: true, roleType: { in: [...STUDENT_ROLE_TYPES] } } }),
        prisma.roleAssignment.count({ where: { semesterId: semester.id } }),
        prisma.dutyAssignment.count({ where: { occurrence: { semesterId: semester.id } } }),
        prisma.equipmentCheckAssignment.count({ where: { occurrence: { semesterId: semester.id } } }),
        prisma.pipetteCheckOccurrence.count({ where: { semesterId: semester.id, assignedPersonId: { not: null } } }),
        prisma.pipetteModel.count({ where: { active: true } }),
        prisma.pipetteModelCriterion.count(),
        prisma.pipetteDetailedCheckSession.count({ where: { semesterId: semester.id } }),
        prisma.cleaningOccurrence.count({ where: { semesterId: semester.id, taskType: CLEANING_TASK_TYPES.ROOM_CLEANING } }),
        prisma.cleaningOccurrence.count({
          where: {
            semesterId: semester.id,
            taskType: CLEANING_TASK_TYPES.ROOM_CLEANING,
            startDate: { lte: today },
            status: "COMPLETED",
          },
        }),
        prisma.cleaningGroupMember.count({ where: { group: { semesterId: semester.id } } }),
        prisma.complianceModule.count({ where: { personInChargeId: { not: null } } }),
        prisma.complianceRecord.count({ where: { semesterId: semester.id } }),
        prisma.complianceRecord.count({ where: { semesterId: semester.id, status: "COMPLETED" } }),
        prisma.wasteDisposalRecord.count({ where: { semesterId: semester.id } }),
        prisma.wasteDisposalRecord.count({ where: { semesterId: semester.id, assignments: { some: {} } } }),
        prisma.safetySchedule.count({ where: { semesterId: semester.id } }),
        prisma.safetySchedule.count({ where: { semesterId: semester.id, assignments: { some: {} } } }),
        prisma.dutyAssignment.count({ where: { occurrence: { semesterId: semester.id, template: { category: "SPECIALIST_INSTRUMENT" } } } }),
        prisma.guidanceLibraryItem.count(),
        prisma.backupLog.count(),
      ])
    : Array(22).fill(0);
  const [nmrResponsibleSetting, nmrRequestSetting, cardboardRows, washBasinRows, freezeDryerRows] = semester
    ? await Promise.all([
        prisma.appSetting.findUnique({ where: { key: WORKBOOK_MODULE_SETTING_KEYS.NMR_SYSTEM_RESPONSIBLES } }),
        prisma.appSetting.findUnique({ where: { key: WORKBOOK_MODULE_SETTING_KEYS.NMR_REQUEST_ENTRIES } }),
        prisma.cleaningOccurrence.count({ where: { semesterId: semester.id, taskType: CLEANING_TASK_TYPES.CARDBOARD } }),
        prisma.cleaningOccurrence.count({ where: { semesterId: semester.id, taskType: CLEANING_TASK_TYPES.WASH_BASIN } }),
        prisma.cleaningOccurrence.count({ where: { semesterId: semester.id, taskType: CLEANING_TASK_TYPES.FREEZE_DRYER } }),
      ])
    : [null, null, 0, 0, 0] as const;
  const nmrResponsibleRows = parseWorkbookModuleRows(nmrResponsibleSetting?.value ?? null);
  const nmrSystemsAssigned = NMR_SYSTEMS.filter((system) => (nmrResponsibleRows[system.key]?.personIds.length ?? 0) > 0).length;
  const nmrRequests = parseNmrRequestEntries(nmrRequestSetting?.value ?? null);
  const nmrCompleted = nmrRequests.filter((entry) => entry.status === NMR_REQUEST_STATUSES.COMPLETED).length;
  const isDemoSemester = !semester || /demo|replace before real use/i.test(semester.name);

  const checks = [
    {
      title: "Active semester",
      status: semester && !isDemoSemester ? "READY" : "REVIEW",
      detail: semester
        ? isDemoSemester
          ? `Current term is still named "${semester.name}". Rename/create the real term before official use.`
          : `${semester.name} is the active operational semester.`
        : "No active semester exists.",
      href: "/semesters",
    },
    {
      title: "People database",
      status: activePeople >= 10 && activeStudents >= 1 ? "READY" : "NEEDS_DATA",
      detail: `${activePeople} active people, ${activeStudents} active students.`,
      href: "/people",
    },
    {
      title: "Semester roles",
      status: roleAssignments > 0 ? "READY" : "NEEDS_DATA",
      detail: `${roleAssignments} active-semester role assignments.`,
      href: "/roles",
    },
    {
      title: "Daily duty assignments",
      status: dailyAssignments > 0 ? "READY" : "NEEDS_DATA",
      detail: `${dailyAssignments} rotating duty assignment rows.`,
      href: "/daily-duties",
    },
    {
      title: "Equipment checks",
      status: equipmentAssignments > 0 ? "READY" : "NEEDS_DATA",
      detail: `${equipmentAssignments} equipment assignment rows.`,
      href: "/equipment-checks",
    },
    {
      title: "Pipette checks",
      status: pipetteAssignedChecks > 0 ? "READY" : "NEEDS_DATA",
      detail: `${pipetteAssignedChecks} dated pipette checks have responsible people.`,
      href: "/pipettes",
    },
    {
      title: "Pipette detailed checking",
      status: pipetteModelCount > 0 && pipetteCriterionCount > 0 ? "READY" : "NEEDS_DATA",
      detail: `${pipetteModelCount} active models, ${pipetteCriterionCount} manual criteria, ${pipetteDetailedChecks} submitted detailed check records.`,
      href: "/pipette-checking",
    },
    {
      title: "NMR systems",
      status: nmrSystemsAssigned === NMR_SYSTEMS.length ? "READY" : "NEEDS_DATA",
      detail: `${nmrSystemsAssigned}/${NMR_SYSTEMS.length} systems have semester responsible people; ${nmrCompleted}/${nmrRequests.length} requests completed.`,
      href: "/nmr-system",
    },
    {
      title: "Room cleaning",
      status: roomCleaningRows > 0 && cleaningGroupMembers > 0 ? "READY" : "NEEDS_DATA",
      detail: `${roomCleaningRows} Tue/Fri rows, ${cleaningGroupMembers} group memberships, ${roomCleaningCompleted} completed rows so far.`,
      href: "/cleaning",
    },
    {
      title: "Compliance",
      status: complianceRecords > 0 && complianceOwners > 0 ? "READY" : "NEEDS_DATA",
      detail: `${complianceOwners} module owners, ${complianceCompleted}/${complianceRecords} completed records.`,
      href: "/compliance",
    },
    {
      title: "Waste disposal",
      status: wasteRecords > 0 && wasteAssignedRecords > 0 ? "READY" : "NEEDS_DATA",
      detail: `${wasteAssignedRecords}/${wasteRecords} waste records have assigned people.`,
      href: "/waste-disposal",
    },
    {
      title: "Safety and patrol",
      status: safetyRows > 0 && safetyAssignedRows > 0 ? "READY" : "NEEDS_DATA",
      detail: `${safetyAssignedRows}/${safetyRows} schedule rows have assigned people.`,
      href: "/safety",
    },
    {
      title: "Special instruments",
      status: instrumentAssignments > 0 ? "READY" : "NEEDS_DATA",
      detail: `${instrumentAssignments} LC-QTOF-MS/MPLC assignment rows.`,
      href: "/instruments",
    },
    {
      title: "Workbook weekly modules",
      status: cardboardRows > 0 && washBasinRows > 0 && freezeDryerRows > 0 ? "READY" : "NEEDS_DATA",
      detail: `${cardboardRows} cardboard, ${washBasinRows} wash basin, ${freezeDryerRows} freeze dryer rows.`,
      href: "/workbook-modules",
    },
    {
      title: "Guidance library",
      status: libraryItems > 0 ? "READY" : "REVIEW",
      detail: `${libraryItems} library records plus built-in poster resources.`,
      href: "/library",
    },
    {
      title: "Local backup",
      status: backupLogs > 0 ? "READY" : "REVIEW",
      detail: `${backupLogs} backup snapshot log records.`,
      href: "/admin",
    },
  ] as const;
  const readyCount = checks.filter((check) => check.status === "READY").length;

  return (
    <>
      <PageHeading
        eyebrow="Local release checkpoint"
        title="Release readiness"
        description="A live readiness board showing what is already usable and where real assignments or lab review are still needed."
        action={<Badge variant={readyCount >= checks.length - 2 ? "success" : "warning"}>{readyCount} / {checks.length} ready</Badge>}
      />
      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Operational foundation implemented</CardTitle>
            <CardDescription>These modules are ready for local testing with real corrections.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {workingModules.map((module) => (
              <div key={module} className="flex gap-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-950">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>{module}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Live operational checklist</CardTitle>
            <CardDescription>Use this as the admin launch checklist before a real morning meeting trial.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {checks.map((check) => {
              const Icon = readinessIcon(check.status);
              return (
                <Link key={check.title} href={check.href} className="rounded-2xl border bg-white p-4 transition hover:border-primary/30 hover:bg-muted/40">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{check.title}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{check.detail}</p>
                    </div>
                    <Badge variant={readinessVariant(check.status)} className="shrink-0">
                      <Icon className="h-3.5 w-3.5" />
                      {check.status === "READY" ? "Ready" : check.status === "NEEDS_DATA" ? "Needs data" : "Review"}
                    </Badge>
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>
      <Card className="mt-5 border-primary/20">
        <CardHeader>
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-primary" />
            <CardTitle>Remaining before online deployment</CardTitle>
          </div>
          <CardDescription>
            These are intentionally postponed until the local version is approved by real users.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {futureDeploymentWork.map((item) => (
            <div key={item} className="rounded-xl border bg-white p-4 text-sm">{item}</div>
          ))}
        </CardContent>
      </Card>
      <Card className="mt-5">
        <CardHeader>
          <CardTitle>Recommended local trial sequence</CardTitle>
          <CardDescription>Use this order to move from polished local version to a realistic lab test without losing control of the data.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {localTrialSteps.map((item, index) => (
            <div key={item} className="rounded-xl border bg-white p-4 text-sm">
              <Badge variant="neutral" className="mb-2">Step {index + 1}</Badge>
              <p>{item}</p>
            </div>
          ))}
        </CardContent>
      </Card>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/admin" className={buttonVariants({ variant: "default", size: "sm" })}>Open Admin tools</Link>
        <Link href="/morning-meeting" className={buttonVariants({ variant: "outline", size: "sm" })}>Run morning meeting trial</Link>
      </div>
    </>
  );
}
