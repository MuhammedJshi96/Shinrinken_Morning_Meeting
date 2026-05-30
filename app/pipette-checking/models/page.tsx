import Link from "next/link";
import {
  addPipetteModelCriterionAction,
  createPipetteModelAction,
  deactivatePipetteModelAction,
} from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { formatNumber } from "@/lib/pipette-checking";

export const dynamic = "force-dynamic";

function rangeLabel(model: { volumeMinUl: number | null; volumeMaxUl: number | null }) {
  if (model.volumeMinUl == null || model.volumeMaxUl == null) return "Range not recorded";
  if (model.volumeMinUl === model.volumeMaxUl) return `${formatNumber(model.volumeMaxUl)} uL fixed`;
  return `${formatNumber(model.volumeMinUl)}-${formatNumber(model.volumeMaxUl)} uL`;
}

export default async function PipetteModelLibraryPage({
  searchParams,
}: {
  searchParams: Promise<{
    modelSaved?: string;
    criterionSaved?: string;
    modelArchived?: string;
    modelId?: string;
  }>;
}) {
  const query = await searchParams;
  const selectedModelId = query.modelId && Number.isInteger(Number(query.modelId)) ? Number(query.modelId) : null;
  const [profile, models] = await Promise.all([
    getCurrentProfile(),
    prisma.pipetteModel.findMany({
      where: { active: true },
      include: { criteria: { orderBy: [{ sequence: "asc" }, { targetVolumeUl: "asc" }] } },
      orderBy: [{ manufacturer: "asc" }, { series: "asc" }, { volumeMaxUl: "asc" }, { modelCode: "asc" }],
    }),
  ]);
  const canAdmin = profile?.appRole === "ADMIN";
  const groupedModels = models.reduce<Record<string, typeof models>>((groups, model) => {
    const key = `${model.manufacturer} | ${model.series}`;
    groups[key] ??= [];
    groups[key].push(model);
    return groups;
  }, {});
  const thermoCount = models.filter((model) => model.manufacturer === "Thermo Scientific").length;

  return (
    <>
      <PageHeading
        eyebrow="Pipette Checking System"
        title="Manual model library"
        description="Manual criteria are kept here, away from the daily checking form. Admins can add future models without coding."
        action={<Badge variant="info">{models.length} active models</Badge>}
      />

      {query.modelSaved ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Pipette model saved.</p>
      ) : null}
      {query.criterionSaved ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Model criterion saved.</p>
      ) : null}
      {query.modelArchived ? (
        <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Pipette model hidden from active selection.
        </p>
      ) : null}

      <div className="mb-5 grid gap-3 md:grid-cols-3">
        <Card className="border-primary/20">
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Thermo added</p>
            <p className="mt-2 text-sm text-muted-foreground">{thermoCount} Finnpipette model records are available from the uploaded manual.</p>
          </CardContent>
        </Card>
        <Link href="/pipette-checking" className={buttonVariants({ variant: "outline" })}>Back to checking form</Link>
        <Link href="/pipette-checking/inventory-models" className={buttonVariants({ variant: "outline" })}>Open inventory links</Link>
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.82fr_1.18fr]">
        {canAdmin ? (
          <Card>
            <CardHeader>
              <CardTitle>Add a new pipette model</CardTitle>
              <CardDescription>Add the model card first, then add one or more target-volume criteria below.</CardDescription>
            </CardHeader>
            <CardContent>
              <form action={createPipetteModelAction} className="grid gap-3">
                <Input name="manufacturer" required placeholder="Manufacturer, e.g. Thermo Scientific" />
                <Input name="series" required placeholder="Series, e.g. Finnpipette" />
                <Input name="modelCode" required placeholder="Model code" />
                <Input name="displayName" required placeholder="Display name" />
                <div className="grid gap-3 sm:grid-cols-3">
                  <Select name="channelType" defaultValue="SINGLE_VARIABLE">
                    <option value="SINGLE_VARIABLE">Single variable</option>
                    <option value="SINGLE_FIXED">Single fixed</option>
                    <option value="MULTI_VARIABLE">Multi-channel variable</option>
                  </Select>
                  <Input name="channels" type="number" min="1" max="12" defaultValue="1" placeholder="Channels" />
                  <Input name="incrementUl" type="number" step="0.0001" placeholder="Increment uL" />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input name="volumeMinUl" type="number" step="0.0001" placeholder="Min volume uL" />
                  <Input name="volumeMaxUl" type="number" step="0.0001" placeholder="Max volume uL" />
                </div>
                <Input name="manualFileName" placeholder="Manual file name or source" />
                <Input name="manualPage" placeholder="Manual page/table" />
                <Input name="notes" placeholder="Optional note" />
                <Button type="submit">Add model</Button>
              </form>
            </CardContent>
          </Card>
        ) : null}

        <Card className={canAdmin ? "" : "xl:col-span-2"}>
          <CardHeader>
            <CardTitle>Active model criteria</CardTitle>
            <CardDescription>Routine checks use the highest target volume. Post-cleaning checks use all target rows.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {Object.entries(groupedModels).map(([group, groupModels]) => {
              const groupIsOpen = selectedModelId ? groupModels.some((model) => model.id === selectedModelId) : false;
              return (
                <details key={group} open={groupIsOpen} className="rounded-2xl border bg-white p-4">
                  <summary className="cursor-pointer list-none">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">{group}</p>
                      <Badge variant="neutral">{groupModels.length} models</Badge>
                    </div>
                  </summary>
                  <div className="mt-3 grid gap-3">
                    {groupModels.map((model) => (
                      <div key={model.id} className="rounded-xl bg-muted/50 p-3 text-sm">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold">{model.displayName}</p>
                            <p className="text-muted-foreground">
                              {model.modelCode} | {rangeLabel(model)} | {model.channels} channel{model.channels === 1 ? "" : "s"}
                            </p>
                            <p className="text-xs text-muted-foreground">{model.manualFileName} | {model.manualPage}</p>
                          </div>
                          <Badge variant="info">{model.criteria.length} criteria</Badge>
                        </div>
                        <div className="mt-3 grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
                          {model.criteria.map((criterion) => (
                            <div key={criterion.id} className="rounded-lg bg-white p-2">
                              <p className="font-medium">{formatNumber(criterion.targetVolumeUl)} uL</p>
                              <p className="text-muted-foreground">
                                Accuracy {criterion.accuracyPercentLimit != null ? `+/-${criterion.accuracyPercentLimit}%` : "-"}
                                {criterion.accuracyUlLimit != null ? ` / +/-${criterion.accuracyUlLimit} uL` : ""}
                              </p>
                              <p className="text-muted-foreground">
                                CV {criterion.precisionCvPercentLimit != null ? `<= ${criterion.precisionCvPercentLimit}%` : "-"}
                              </p>
                            </div>
                          ))}
                        </div>
                        {canAdmin ? (
                          <details className="mt-3">
                            <summary className="cursor-pointer text-sm font-medium text-primary">Admin: add criterion or hide model</summary>
                            <div className="mt-3 grid gap-3 rounded-xl bg-white p-3">
                              <form action={addPipetteModelCriterionAction} className="grid gap-2 md:grid-cols-6">
                                <input type="hidden" name="modelId" value={model.id} />
                                <Input name="targetVolumeUl" type="number" step="0.0001" required placeholder="Target uL" />
                                <Input name="accuracyPercentLimit" type="number" step="0.0001" placeholder="Accuracy %" />
                                <Input name="accuracyUlLimit" type="number" step="0.0001" placeholder="Accuracy uL" />
                                <Input name="precisionCvPercentLimit" type="number" step="0.0001" placeholder="CV %" />
                                <Input name="precisionUlLimit" type="number" step="0.0001" placeholder="Precision uL" />
                                <Button type="submit" variant="outline" size="sm">Save criterion</Button>
                              </form>
                              <form action={deactivatePipetteModelAction}>
                                <input type="hidden" name="modelId" value={model.id} />
                                <Button type="submit" variant="outline" size="sm">Hide model from active list</Button>
                              </form>
                            </div>
                          </details>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </details>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
