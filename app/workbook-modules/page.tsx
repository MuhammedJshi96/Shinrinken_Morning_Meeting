import Link from "next/link";
import { ClipboardList, FileQuestion, PauseCircle } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { extraModuleDefinitions } from "@/lib/extra-modules";

export const dynamic = "force-dynamic";

const startedModuleHref: Record<string, string> = {
  NMR_SYSTEM: "/nmr-system",
  FREEZE_DRYER: "/freeze-dryer",
  CHECKOUT_PROCEDURES: "/checkout-procedures",
  CARDBOARD: "/cardboard",
  DEEP_CLEANING: "/deep-cleaning",
  WASH_BASIN_MANAGEMENT: "/wash-basin",
  HPLC_SYSTEM: "/hplc-system",
  ORDERING_PERSON: "/ordering-person",
};

export default function WorkbookModulesPage() {
  return (
    <>
      <PageHeading
        eyebrow="Workbook reference"
        title="Additional workbook modules"
        description="Excel-only topics are now being converted into simple, usable tabs without overcomplicating the system."
        action={<Badge variant="success">Safe modules started</Badge>}
      />

      <div className="mb-5 grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileQuestion className="h-5 w-5 text-primary" />
              Why this stays simple
            </CardTitle>
            <CardDescription>The workbook sheets are small, so the app keeps them clean and practical.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Each started module follows the workbook shape first: simple contacts, weekly checks, or short procedures. More advanced tracking can be added after the lab uses these pages.
            </p>
            <div className="rounded-2xl bg-sky-50 p-4 text-sky-950">
              Current scope: safe operational starter pages. Next scope: polish details after real users try them.
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-primary" />
              Safe build order
            </CardTitle>
            <CardDescription>Each module is built only as far as the workbook clearly supports.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            {["Confirm Excel logic", "Build one workflow", "Test with real duties"].map((step, index) => (
              <div key={step} className="rounded-2xl border bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Step {index + 1}</p>
                <p className="mt-2 font-semibold">{step}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {extraModuleDefinitions.map((module) => (
          <Card key={module.key}>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle>{module.title}</CardTitle>
                  <CardDescription>{module.category}</CardDescription>
                </div>
                <Badge variant={startedModuleHref[module.key] ? "success" : "warning"} className="gap-1">
                  <PauseCircle className="h-3.5 w-3.5" />
                  {startedModuleHref[module.key] ? "Started" : "Waiting"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">{module.starterPurpose}</p>
              {startedModuleHref[module.key] ? (
                <Link href={startedModuleHref[module.key]} className={buttonVariants({ variant: "default", size: "sm" })}>
                  Open started workspace
                </Link>
              ) : null}
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                {startedModuleHref[module.key]
                  ? "Started as a simple operational workspace using the confirmed Excel rules."
                  : "Not assigned yet. No tracking, scoring, or reminders are created from this item."}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
