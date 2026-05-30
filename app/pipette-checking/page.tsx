import Link from "next/link";
import { createPipetteDetailedCheckSessionAction, deletePipetteDetailedCheckSessionAction } from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import {
  DEFAULT_Z_FACTOR,
  PIPETTE_CHECK_TRY_OPTIONS,
  formatNumber,
  labelForPipetteCheckMode,
  triesForMode,
  type PipetteTargetSummary,
  zFactorForWater,
} from "@/lib/pipette-checking";
import {
  PIPETTE_DETAILED_CHECK_MODES,
  PIPETTE_DETAILED_CHECK_STATUSES,
  SEMESTER_STATUSES,
  labelForStatus,
} from "@/lib/status-options";
import { compareNatural, dateKey, displayDate, sortByNaturalName, todayUtc } from "@/lib/utils";

export const dynamic = "force-dynamic";

function statusVariant(status: string): "neutral" | "success" | "warning" | "danger" | "info" {
  if (status === PIPETTE_DETAILED_CHECK_STATUSES.PASS) return "success";
  if (status === PIPETTE_DETAILED_CHECK_STATUSES.FAIL) return "danger";
  return "warning";
}

function parseSummary(value: string | null) {
  if (!value) return [] as PipetteTargetSummary[];
  try {
    return JSON.parse(value) as PipetteTargetSummary[];
  } catch {
    return [] as PipetteTargetSummary[];
  }
}

function rangeLabel(model: { volumeMinUl: number | null; volumeMaxUl: number | null }) {
  if (model.volumeMinUl == null || model.volumeMaxUl == null) return "Range not recorded";
  if (model.volumeMinUl === model.volumeMaxUl) return `${formatNumber(model.volumeMaxUl)} uL fixed`;
  return `${formatNumber(model.volumeMinUl)}-${formatNumber(model.volumeMaxUl)} uL`;
}

function numberParam(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export default async function PipetteCheckingPage({
  searchParams,
}: {
  searchParams: Promise<{
    pipetteId?: string;
    modelId?: string;
    mode?: string;
    triesPerTarget?: string;
    temperatureC?: string;
    airPressureKpa?: string;
    humidityPercent?: string;
    created?: string;
    deleted?: string;
    sessionId?: string;
  }>;
}) {
  const query = await searchParams;
  const selectedSessionId = query.sessionId && Number.isInteger(Number(query.sessionId)) ? Number(query.sessionId) : null;
  const [semester, profile, pipettes, models, people, recentSessions, selectedSession] = await Promise.all([
    prisma.semester.findFirst({ where: { status: SEMESTER_STATUSES.ACTIVE } }),
    getCurrentProfile(),
    prisma.pipette.findMany({ include: { model: true }, orderBy: [{ room: "asc" }, { number: "asc" }] }),
    prisma.pipetteModel.findMany({
      where: { active: true },
      include: { criteria: { orderBy: [{ sequence: "asc" }, { targetVolumeUl: "asc" }] } },
      orderBy: [{ manufacturer: "asc" }, { series: "asc" }, { volumeMaxUl: "asc" }, { modelCode: "asc" }],
    }),
    prisma.person.findMany({ where: { active: true }, orderBy: [{ roleType: "asc" }, { name: "asc" }] }),
    prisma.pipetteDetailedCheckSession.findMany({
      include: {
        pipette: true,
        model: true,
        checker: true,
        measurements: { orderBy: [{ targetVolumeUl: "asc" }, { trialNumber: "asc" }] },
      },
      orderBy: [{ checkDate: "desc" }, { createdAt: "desc" }],
      take: 12,
    }),
    selectedSessionId
      ? prisma.pipetteDetailedCheckSession.findUnique({
          where: { id: selectedSessionId },
          include: {
            pipette: true,
            model: true,
            checker: true,
            measurements: { orderBy: [{ targetVolumeUl: "asc" }, { trialNumber: "asc" }] },
          },
        })
      : null,
  ]);

  if (!semester) return <PageHeading title="Pipette Checking System" description="No active semester exists." />;

  const canAdmin = profile?.appRole === "ADMIN";
  const canSubmit = Boolean(profile);
  const orderedPipettes = [...pipettes].sort(
    (left, right) => compareNatural(left.room, right.room) || compareNatural(left.number, right.number),
  );
  const selectedPipette =
    query.pipetteId && Number.isInteger(Number(query.pipetteId))
      ? orderedPipettes.find((pipette) => pipette.id === Number(query.pipetteId))
      : null;
  const selectedModelId =
    query.modelId && Number.isInteger(Number(query.modelId))
      ? Number(query.modelId)
      : selectedPipette?.modelId ?? null;
  const selectedModel = selectedModelId ? models.find((model) => model.id === selectedModelId) : null;
  const requestedMode = (Object.values(PIPETTE_DETAILED_CHECK_MODES) as string[]).includes(query.mode ?? "")
    ? query.mode!
    : PIPETTE_DETAILED_CHECK_MODES.ROUTINE;
  const triesPerTarget = triesForMode(requestedMode, Number(query.triesPerTarget ?? 3));
  const selectedDate = todayUtc();
  const selectedTemperatureC = numberParam(query.temperatureC, 22.5);
  const selectedAirPressureKpa = numberParam(query.airPressureKpa, 100);
  const selectedHumidityPercent = numberParam(query.humidityPercent, 50);
  const suggestedZFactor = zFactorForWater(selectedTemperatureC, selectedAirPressureKpa) ?? DEFAULT_Z_FACTOR;
  const checkingCriteria =
    requestedMode === PIPETTE_DETAILED_CHECK_MODES.ROUTINE
      ? [...(selectedModel?.criteria ?? [])].sort((left, right) => right.targetVolumeUl - left.targetVolumeUl).slice(0, 1)
      : selectedModel?.criteria ?? [];
  const recordForModal = selectedSession ?? null;

  return (
    <>
      <PageHeading
        eyebrow="Pipette Management System"
        title="Pipette Checking System"
        description="Routine checks now use only the highest model volume. Post-cleaning calibration still uses the full official target list."
        action={<Badge variant="info">{models.length} model records</Badge>}
      />

      {query.created ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Pipette detailed check submitted and calculated.
        </p>
      ) : null}
      {query.deleted ? (
        <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Pipette check record deleted.
        </p>
      ) : null}

      <div className="mb-5 grid gap-4 xl:grid-cols-4">
        <Card className="border-primary/20">
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Routine mode</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Uses only the highest possible volume for the selected model, with 3, 5, or 10 weighing tries.
            </p>
          </CardContent>
        </Card>
        <Card className="border-primary/20">
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Post-cleaning mode</p>
            <p className="mt-2 text-sm text-muted-foreground">Uses the official 10-point inspection across all manual target volumes.</p>
          </CardContent>
        </Card>
        <Card className="border-primary/20">
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Photos</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Weighing photos are recommended and shown in the record popup, but they are no longer required to pass.
            </p>
          </CardContent>
        </Card>
        <Card className="border-primary/20">
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Z factor</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Default is 1.0034. Thermo table suggestions use temperature plus air pressure; humidity is recorded separately.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="mb-5 grid gap-3 md:grid-cols-2">
        <Link href="/pipette-checking/inventory-models" className={buttonVariants({ variant: "outline" })}>
          Open inventory model links
        </Link>
        <Link href="/pipette-checking/models" className={buttonVariants({ variant: "outline" })}>
          Open manual model library
        </Link>
      </div>

      <div className="grid gap-5 2xl:grid-cols-[1.08fr_0.92fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Prepare a checking form</CardTitle>
              <CardDescription>
                Choose a pipette or manual model. Change temperature and pressure, then press Prepare to refresh the Z factor suggestion.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form action="/pipette-checking" method="get" className="grid gap-3 xl:grid-cols-[1fr_1fr_210px_130px]">
                <Select name="pipetteId" defaultValue={selectedPipette?.id ?? ""}>
                  <option value="">No inventory pipette selected</option>
                  {orderedPipettes.map((pipette) => (
                    <option key={pipette.id} value={pipette.id}>
                      Room {pipette.room} | {pipette.number} | {pipette.volumeRange ?? "No range"}
                    </option>
                  ))}
                </Select>
                <Select name="modelId" defaultValue={selectedModel?.id ?? ""}>
                  <option value="">Choose model manually</option>
                  {models.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.displayName} | {model.modelCode}
                    </option>
                  ))}
                </Select>
                <Select name="mode" defaultValue={requestedMode}>
                  <option value={PIPETTE_DETAILED_CHECK_MODES.ROUTINE}>Routine highest-volume check</option>
                  <option value={PIPETTE_DETAILED_CHECK_MODES.POST_CLEANING}>Post-cleaning calibration</option>
                </Select>
                <Select name="triesPerTarget" defaultValue={triesPerTarget}>
                  {PIPETTE_CHECK_TRY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option} tries
                    </option>
                  ))}
                </Select>
                <Input name="temperatureC" type="number" step="0.1" defaultValue={selectedTemperatureC} placeholder="Temperature C" />
                <Input name="airPressureKpa" type="number" step="0.1" defaultValue={selectedAirPressureKpa} placeholder="Air pressure kPa" />
                <Input name="humidityPercent" type="number" step="0.1" defaultValue={selectedHumidityPercent} placeholder="Humidity %" />
                <Button type="submit" variant="secondary">Prepare</Button>
              </form>
            </CardContent>
          </Card>

          {selectedModel ? (
            <Card className="border-primary/20">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>Submit weighing check</CardTitle>
                    <CardDescription>
                      {selectedModel.displayName} | {rangeLabel(selectedModel)} | {labelForPipetteCheckMode(requestedMode)}
                    </CardDescription>
                  </div>
                  <Badge variant="info">
                    {requestedMode === PIPETTE_DETAILED_CHECK_MODES.ROUTINE ? "Highest volume only" : "Full target list"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                {checkingCriteria.length === 0 ? (
                  <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
                    This model has no criteria yet. Admin should add at least one target volume first.
                  </p>
                ) : !canSubmit ? (
                  <div className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
                    Sign in first to submit a pipette checking record.
                    <Link href="/login" className="ml-2 font-medium text-primary hover:underline">Open login</Link>
                  </div>
                ) : (
                  <form action={createPipetteDetailedCheckSessionAction} className="space-y-5">
                    <input type="hidden" name="returnTo" value="/pipette-checking" />
                    <input type="hidden" name="modelId" value={selectedModel.id} />
                    <input type="hidden" name="mode" value={requestedMode} />
                    <input type="hidden" name="triesPerTarget" value={triesPerTarget} />
                    {selectedPipette ? <input type="hidden" name="pipetteId" value={selectedPipette.id} /> : null}
                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                      <label className="space-y-1 text-sm font-medium">
                        Checker
                        <Select name="checkerId" defaultValue={profile?.personId ?? ""}>
                          <option value="">Current signed-in user</option>
                          {sortByNaturalName(people).map((person) => (
                            <option key={person.id} value={person.id}>
                              {person.name}
                            </option>
                          ))}
                        </Select>
                      </label>
                      <label className="space-y-1 text-sm font-medium">
                        Check date
                        <Input name="checkDate" type="date" defaultValue={dateKey(selectedDate)} />
                      </label>
                      <label className="space-y-1 text-sm font-medium">
                        Z factor
                        <Input name="zFactor" type="number" step="0.0001" defaultValue={formatNumber(suggestedZFactor, 4)} />
                      </label>
                      <label className="space-y-1 text-sm font-medium">
                        Balance ID
                        <Input name="balanceId" placeholder="Optional" />
                      </label>
                      <label className="space-y-1 text-sm font-medium">
                        Temperature C
                        <Input name="temperatureC" type="number" step="0.1" defaultValue={selectedTemperatureC} />
                      </label>
                      <label className="space-y-1 text-sm font-medium">
                        Air pressure kPa
                        <Input name="airPressureKpa" type="number" step="0.1" defaultValue={selectedAirPressureKpa} />
                      </label>
                      <label className="space-y-1 text-sm font-medium">
                        Humidity %
                        <Input name="humidityPercent" type="number" step="0.1" defaultValue={selectedHumidityPercent} />
                      </label>
                      <label className="space-y-1 text-sm font-medium">
                        Notes
                        <Input name="notes" placeholder="Cleaning, problem, tip type, or other note" />
                      </label>
                    </div>

                    <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950">
                      Suggested Z factor: <span className="font-semibold">{formatNumber(suggestedZFactor, 4)}</span> from the nearest Thermo table row
                      for {formatNumber(selectedTemperatureC, 1)} C and {formatNumber(selectedAirPressureKpa, 1)} kPa. You can manually edit it before submitting.
                    </div>

                    <div className="space-y-4">
                      {checkingCriteria.map((criterion) => (
                        <section key={criterion.id} className="rounded-2xl border bg-white p-4">
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-semibold">{formatNumber(criterion.targetVolumeUl)} uL target</p>
                              <p className="text-sm text-muted-foreground">
                                Accuracy {criterion.accuracyPercentLimit != null ? `+/-${criterion.accuracyPercentLimit}%` : "not set"}
                                {criterion.accuracyUlLimit != null ? ` / +/-${criterion.accuracyUlLimit} uL` : ""} | CV{" "}
                                {criterion.precisionCvPercentLimit != null ? `<= ${criterion.precisionCvPercentLimit}%` : "not set"}
                              </p>
                            </div>
                            <Badge variant="neutral">{triesPerTarget} weighing tries</Badge>
                          </div>
                          <div className="grid gap-3 md:grid-cols-2">
                            {Array.from({ length: triesPerTarget }, (_, index) => {
                              const trial = index + 1;
                              const key = `${criterion.id}_${trial}`;
                              return (
                                <div key={key} className="rounded-xl bg-muted/50 p-3">
                                  <p className="mb-2 text-sm font-semibold">Try {trial}</p>
                                  <label className="mb-2 block space-y-1 text-sm font-medium">
                                    Measured mass (mg)
                                    <Input name={`mass_${key}`} type="number" min="0" step="0.0001" required placeholder="Example: 100.23" />
                                  </label>
                                  <label className="block space-y-1 text-sm font-medium">
                                    Optional weighing photo
                                    <Input name={`image_${key}`} type="file" accept="image/*" />
                                  </label>
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      ))}
                    </div>
                    <Button type="submit" size="lg">Submit and calculate pass/fail</Button>
                  </form>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-5 text-sm text-muted-foreground">
                Choose a pipette or model above to open the detailed weighing form.
              </CardContent>
            </Card>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Recent detailed records</CardTitle>
            <CardDescription>Open a record to review calculations and larger photo previews.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentSessions.length === 0 ? (
              <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">No detailed pipette checks submitted yet.</p>
            ) : null}
            {recentSessions.map((session) => {
              const summaries = parseSummary(session.summaryJson);
              return (
                <div key={session.id} className="rounded-2xl border bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">
                        {session.pipette ? `Room ${session.pipette.room} | ${session.pipette.number}` : session.model.displayName}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {displayDate(session.checkDate)} | {session.checker?.name ?? "No checker"} | {labelForPipetteCheckMode(session.mode)}
                      </p>
                    </div>
                    <Badge variant={statusVariant(session.status)}>{labelForStatus(session.status)}</Badge>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {summaries.slice(0, 2).map((summary) => (
                      <div key={summary.targetVolumeUl} className="rounded-xl bg-muted/60 p-3 text-sm">
                        <p className="font-semibold">{formatNumber(summary.targetVolumeUl)} uL</p>
                        <p className="text-muted-foreground">Mean: {formatNumber(summary.meanVolumeUl)} uL</p>
                        <p className="text-muted-foreground">CV: {formatNumber(summary.cvPercent, 2)}%</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link href={`/pipette-checking?sessionId=${session.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      Show record
                    </Link>
                    {canAdmin ? (
                      <form action={deletePipetteDetailedCheckSessionAction}>
                        <input type="hidden" name="sessionId" value={session.id} />
                        <Button type="submit" variant="outline" size="sm">Delete record</Button>
                      </form>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {recordForModal ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="mx-auto max-w-6xl rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Pipette check record</p>
                <h2 className="mt-1 text-2xl font-semibold">
                  {recordForModal.pipette ? `Room ${recordForModal.pipette.room} | ${recordForModal.pipette.number}` : recordForModal.model.displayName}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {displayDate(recordForModal.checkDate)} | {recordForModal.checker?.name ?? "No checker"} | {labelForPipetteCheckMode(recordForModal.mode)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant={statusVariant(recordForModal.status)}>{labelForStatus(recordForModal.status)}</Badge>
                <Link href="/pipette-checking" className={buttonVariants({ variant: "outline", size: "sm" })}>Close</Link>
              </div>
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
              <div className="space-y-3">
                <Card>
                  <CardHeader>
                    <CardTitle>Calculation summary</CardTitle>
                    <CardDescription>
                      Z factor {formatNumber(recordForModal.zFactor, 4)}
                      {recordForModal.temperatureC != null ? ` | ${formatNumber(recordForModal.temperatureC, 1)} C` : ""}
                      {recordForModal.airPressureKpa != null ? ` | ${formatNumber(recordForModal.airPressureKpa, 1)} kPa` : ""}
                      {recordForModal.humidityPercent != null ? ` | ${formatNumber(recordForModal.humidityPercent, 1)}% humidity` : ""}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                    {parseSummary(recordForModal.summaryJson).map((summary) => (
                      <div key={summary.targetVolumeUl} className="rounded-xl bg-muted/60 p-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold">{formatNumber(summary.targetVolumeUl)} uL target</p>
                          <Badge variant={summary.pass ? "success" : "danger"}>{summary.pass ? "Pass" : "Fail"}</Badge>
                        </div>
                        <p className="mt-1 text-muted-foreground">Mean: {formatNumber(summary.meanVolumeUl, 4)} uL</p>
                        <p className="text-muted-foreground">Error: {formatNumber(summary.systematicErrorPercent, 2)}%</p>
                        <p className="text-muted-foreground">CV: {formatNumber(summary.cvPercent, 2)}%</p>
                        <p className="text-xs text-muted-foreground">{summary.reason}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
              <Card>
                <CardHeader>
                  <CardTitle>Raw tries and photos</CardTitle>
                  <CardDescription>Photos are optional; records without photos remain valid.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  {recordForModal.measurements.map((measurement) => (
                    <div key={measurement.id} className="rounded-2xl border bg-muted/30 p-3 text-sm">
                      <p className="font-semibold">
                        {formatNumber(measurement.targetVolumeUl)} uL | try {measurement.trialNumber}
                      </p>
                      <p className="text-muted-foreground">
                        {formatNumber(measurement.measuredMassMg, 4)} mg = {formatNumber(measurement.measuredVolumeUl, 4)} uL
                      </p>
                      {measurement.imagePath ? (
                        <a href={measurement.imagePath} target="_blank" className="mt-3 block overflow-hidden rounded-xl border bg-white">
                          <img src={measurement.imagePath} alt="Pipette weighing evidence" className="max-h-80 w-full object-contain" />
                        </a>
                      ) : (
                        <div className="mt-3 rounded-xl border border-dashed bg-white p-6 text-center text-muted-foreground">
                          No photo uploaded for this try.
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
