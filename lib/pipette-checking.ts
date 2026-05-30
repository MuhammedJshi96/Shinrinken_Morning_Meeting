import {
  PIPETTE_DETAILED_CHECK_MODES,
  PIPETTE_DETAILED_CHECK_STATUSES,
} from "@/lib/status-options";

export const PIPETTE_CHECK_TRY_OPTIONS = [3, 5, 10] as const;
export const DEFAULT_Z_FACTOR = 1.0034;

const zFactorTable = {
  pressures: [80, 85, 90, 95, 100, 101, 105],
  rows: [
    { temperature: 15.0, values: [1.0017, 1.0018, 1.0019, 1.0019, 1.0020, 1.0020, 1.0020] },
    { temperature: 15.5, values: [1.0018, 1.0019, 1.0019, 1.0020, 1.0020, 1.0020, 1.0021] },
    { temperature: 16.0, values: [1.0019, 1.0020, 1.0020, 1.0021, 1.0021, 1.0021, 1.0022] },
    { temperature: 16.5, values: [1.0020, 1.0020, 1.0021, 1.0021, 1.0022, 1.0022, 1.0022] },
    { temperature: 17.0, values: [1.0021, 1.0021, 1.0022, 1.0022, 1.0023, 1.0023, 1.0023] },
    { temperature: 17.5, values: [1.0022, 1.0022, 1.0023, 1.0023, 1.0024, 1.0024, 1.0024] },
    { temperature: 18.0, values: [1.0022, 1.0023, 1.0023, 1.0024, 1.0025, 1.0025, 1.0025] },
    { temperature: 18.5, values: [1.0023, 1.0024, 1.0024, 1.0025, 1.0025, 1.0026, 1.0026] },
    { temperature: 19.0, values: [1.0024, 1.0025, 1.0025, 1.0026, 1.0026, 1.0027, 1.0027] },
    { temperature: 19.5, values: [1.0025, 1.0026, 1.0026, 1.0027, 1.0027, 1.0028, 1.0028] },
    { temperature: 20.0, values: [1.0026, 1.0027, 1.0027, 1.0028, 1.0028, 1.0029, 1.0029] },
    { temperature: 20.5, values: [1.0027, 1.0028, 1.0028, 1.0029, 1.0029, 1.0030, 1.0030] },
    { temperature: 21.0, values: [1.0028, 1.0029, 1.0029, 1.0030, 1.0031, 1.0031, 1.0031] },
    { temperature: 21.5, values: [1.0030, 1.0030, 1.0031, 1.0031, 1.0032, 1.0032, 1.0032] },
    { temperature: 22.0, values: [1.0031, 1.0031, 1.0032, 1.0032, 1.0033, 1.0033, 1.0033] },
    { temperature: 22.5, values: [1.0032, 1.0032, 1.0033, 1.0033, 1.0034, 1.0034, 1.0034] },
    { temperature: 23.0, values: [1.0033, 1.0033, 1.0034, 1.0034, 1.0035, 1.0035, 1.0036] },
    { temperature: 23.5, values: [1.0034, 1.0035, 1.0035, 1.0036, 1.0036, 1.0036, 1.0037] },
    { temperature: 24.0, values: [1.0035, 1.0036, 1.0036, 1.0037, 1.0037, 1.0038, 1.0038] },
    { temperature: 24.5, values: [1.0037, 1.0037, 1.0038, 1.0038, 1.0039, 1.0039, 1.0039] },
    { temperature: 25.0, values: [1.0038, 1.0038, 1.0039, 1.0039, 1.0040, 1.0040, 1.0040] },
    { temperature: 25.5, values: [1.0039, 1.0040, 1.0040, 1.0041, 1.0041, 1.0041, 1.0042] },
    { temperature: 26.0, values: [1.0040, 1.0041, 1.0041, 1.0042, 1.0042, 1.0043, 1.0043] },
    { temperature: 26.5, values: [1.0042, 1.0042, 1.0043, 1.0043, 1.0044, 1.0044, 1.0044] },
    { temperature: 27.0, values: [1.0043, 1.0044, 1.0044, 1.0045, 1.0045, 1.0045, 1.0046] },
    { temperature: 27.5, values: [1.0045, 1.0045, 1.0046, 1.0046, 1.0047, 1.0047, 1.0047] },
    { temperature: 28.0, values: [1.0046, 1.0046, 1.0047, 1.0047, 1.0048, 1.0048, 1.0048] },
    { temperature: 28.5, values: [1.0047, 1.0048, 1.0048, 1.0049, 1.0049, 1.0050, 1.0050] },
    { temperature: 29.0, values: [1.0049, 1.0049, 1.0050, 1.0050, 1.0051, 1.0051, 1.0051] },
    { temperature: 29.5, values: [1.0050, 1.0051, 1.0051, 1.0052, 1.0052, 1.0052, 1.0053] },
    { temperature: 30.0, values: [1.0052, 1.0052, 1.0053, 1.0053, 1.0054, 1.0054, 1.0054] },
  ],
};

export type PipetteCheckMode =
  (typeof PIPETTE_DETAILED_CHECK_MODES)[keyof typeof PIPETTE_DETAILED_CHECK_MODES];

export type PipetteTargetSummary = {
  targetVolumeUl: number;
  tries: number;
  meanVolumeUl: number;
  systematicErrorPercent: number;
  systematicErrorUl: number;
  cvPercent: number;
  pass: boolean;
  reason: string;
};

export function labelForPipetteCheckMode(mode: string) {
  if (mode === PIPETTE_DETAILED_CHECK_MODES.POST_CLEANING) {
    return "Official post-cleaning calibration";
  }
  return "Routine daily detailed check";
}

export function triesForMode(mode: string, requestedTries: number) {
  if (mode === PIPETTE_DETAILED_CHECK_MODES.POST_CLEANING) return 10;
  return PIPETTE_CHECK_TRY_OPTIONS.includes(requestedTries as 3 | 5 | 10) ? requestedTries : 3;
}

function closestIndex(values: number[], target: number) {
  let bestIndex = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  values.forEach((value, index) => {
    const distance = Math.abs(value - target);
    if (distance < bestDistance) {
      bestIndex = index;
      bestDistance = distance;
    }
  });
  return bestIndex;
}

export function zFactorForWater(temperatureC?: number | null, airPressureKpa?: number | null) {
  if (temperatureC == null || airPressureKpa == null) return DEFAULT_Z_FACTOR;
  const rowIndex = closestIndex(zFactorTable.rows.map((row) => row.temperature), temperatureC);
  const pressureIndex = closestIndex(zFactorTable.pressures, airPressureKpa);
  return zFactorTable.rows[rowIndex]?.values[pressureIndex] ?? DEFAULT_Z_FACTOR;
}

export function mean(values: number[]) {
  return values.reduce((total, value) => total + value, 0) / values.length;
}

export function sampleStandardDeviation(values: number[]) {
  if (values.length < 2) return 0;
  const average = mean(values);
  const variance = values.reduce((total, value) => total + (value - average) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

export function summarizeTarget({
  targetVolumeUl,
  measuredVolumes,
  accuracyPercentLimit,
  accuracyUlLimit,
  precisionCvPercentLimit,
}: {
  targetVolumeUl: number;
  measuredVolumes: number[];
  accuracyPercentLimit?: number | null;
  accuracyUlLimit?: number | null;
  precisionCvPercentLimit?: number | null;
}): PipetteTargetSummary {
  const meanVolumeUl = mean(measuredVolumes);
  const systematicErrorUl = meanVolumeUl - targetVolumeUl;
  const systematicErrorPercent = (systematicErrorUl / targetVolumeUl) * 100;
  const cvPercent = meanVolumeUl === 0 ? 0 : (sampleStandardDeviation(measuredVolumes) / meanVolumeUl) * 100;
  const accuracyPercentPass =
    accuracyPercentLimit == null || Math.abs(systematicErrorPercent) <= accuracyPercentLimit;
  const accuracyUlPass = accuracyUlLimit == null || Math.abs(systematicErrorUl) <= accuracyUlLimit;
  const precisionPass = precisionCvPercentLimit == null || cvPercent <= precisionCvPercentLimit;
  const pass = accuracyPercentPass && accuracyUlPass && precisionPass;
  const reason = pass
    ? "Within manual limits"
    : [
        !accuracyPercentPass ? "accuracy % outside limit" : null,
        !accuracyUlPass ? "accuracy uL outside limit" : null,
        !precisionPass ? "CV outside limit" : null,
      ]
        .filter(Boolean)
        .join(", ");
  return {
    targetVolumeUl,
    tries: measuredVolumes.length,
    meanVolumeUl,
    systematicErrorPercent,
    systematicErrorUl,
    cvPercent,
    pass,
    reason,
  };
}

export function overallPipetteCheckStatus(summaries: PipetteTargetSummary[]) {
  if (summaries.length === 0) return PIPETTE_DETAILED_CHECK_STATUSES.REVIEW;
  return summaries.every((summary) => summary.pass)
    ? PIPETTE_DETAILED_CHECK_STATUSES.PASS
    : PIPETTE_DETAILED_CHECK_STATUSES.FAIL;
}

export function formatNumber(value: number, digits = 3) {
  return Number.isFinite(value) ? value.toFixed(digits).replace(/\.?0+$/, "") : "-";
}
