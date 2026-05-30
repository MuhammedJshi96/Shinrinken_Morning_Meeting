import Link from "next/link";
import { assignPipetteModelAction } from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { compareNatural } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PipetteInventoryModelLinksPage({
  searchParams,
}: {
  searchParams: Promise<{ inventoryLinked?: string }>;
}) {
  const query = await searchParams;
  const [profile, pipettes, models] = await Promise.all([
    getCurrentProfile(),
    prisma.pipette.findMany({ include: { model: true }, orderBy: [{ room: "asc" }, { number: "asc" }] }),
    prisma.pipetteModel.findMany({
      where: { active: true },
      orderBy: [{ manufacturer: "asc" }, { series: "asc" }, { volumeMaxUl: "asc" }, { modelCode: "asc" }],
    }),
  ]);
  const canAdmin = profile?.appRole === "ADMIN";
  const orderedPipettes = [...pipettes].sort(
    (left, right) => compareNatural(left.room, right.room) || compareNatural(left.number, right.number),
  );
  const linkedCount = orderedPipettes.filter((pipette) => pipette.modelId).length;

  return (
    <>
      <PageHeading
        eyebrow="Pipette Checking System"
        title="Inventory model links"
        description="Connect each physical pipette in the inventory to one manual model. This keeps the checking form clean and fast."
        action={<Badge variant="info">{linkedCount}/{orderedPipettes.length} linked</Badge>}
      />

      {query.inventoryLinked ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Inventory pipette model link saved.
        </p>
      ) : null}

      <div className="mb-5 flex flex-wrap gap-2">
        <Link href="/pipette-checking" className={buttonVariants({ variant: "outline" })}>Back to checking form</Link>
        <Link href="/pipette-checking/models" className={buttonVariants({ variant: "outline" })}>Open model library</Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Physical pipettes</CardTitle>
          <CardDescription>
            Admins can edit the model link. Other users can read the list to understand which manual criteria will be used.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 xl:grid-cols-2">
          {orderedPipettes.map((pipette) => (
            <div key={pipette.id} className="rounded-2xl border bg-white p-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-base font-semibold">Room {pipette.room} | {pipette.number}</p>
                  <p className="mt-1 text-muted-foreground">{pipette.volumeRange ?? "No volume range recorded"}</p>
                  <p className="mt-1 text-muted-foreground">
                    Current model: <span className="font-medium text-slate-700">{pipette.model?.displayName ?? "No model linked"}</span>
                  </p>
                </div>
                <Badge variant={pipette.modelId ? "success" : "warning"}>{pipette.modelId ? "Linked" : "Needs link"}</Badge>
              </div>
              {canAdmin ? (
                <form action={assignPipetteModelAction} className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]">
                  <input type="hidden" name="pipetteId" value={pipette.id} />
                  <Select name="modelId" defaultValue={pipette.modelId ?? ""}>
                    <option value="">No model linked</option>
                    {models.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.displayName} | {model.modelCode}
                      </option>
                    ))}
                  </Select>
                  <Button type="submit" variant="outline" size="sm">Save</Button>
                </form>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
