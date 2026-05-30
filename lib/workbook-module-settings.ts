export const WORKBOOK_MODULE_SETTING_KEYS = {
  NMR_REQUEST_DAYS: "workbook-module:nmr-request-days",
  NMR_SYSTEM_RESPONSIBLES: "workbook-module:nmr-system-responsibles",
  NMR_REQUEST_ENTRIES: "workbook-module:nmr-request-entries",
  NMR_SAMPLE_COUNTS: "workbook-module:nmr-sample-counts",
  HPLC_MACHINES: "workbook-module:hplc-machines",
  ORDERING_AREAS: "workbook-module:ordering-areas",
} as const;

export const WORKBOOK_MODULE_ROUTES = [
  "/nmr-system",
  "/freeze-dryer",
  "/hplc-system",
  "/ordering-person",
] as const;

export const NMR_REQUEST_DAYS = [
  { key: "monday", label: "Monday" },
  { key: "tuesday", label: "Tuesday" },
  { key: "wednesday", label: "Wednesday" },
  { key: "thursday", label: "Thursday" },
  { key: "friday", label: "Friday" },
] as const;

export const NMR_SYSTEMS = [
  { key: "faculty-agriculture", label: "NMR at Faculty of Agriculture" },
  { key: "faculty-engineering", label: "NMR at Faculty of Engineering" },
] as const;

export const NMR_REQUEST_STATUSES = {
  PENDING: "PENDING",
  COMPLETED: "COMPLETED",
} as const;

export const HPLC_MACHINES = [
  { key: "hplc-1220-agilent", label: "HPLC 1220 (Agilent)" },
  { key: "hplc-1260-agilent", label: "HPLC 1260 (Agilent)" },
] as const;

export const ORDERING_AREAS = [
  { key: "809-solvents", label: "809 Solvents" },
  { key: "hplc-related", label: "HPLC related" },
  { key: "lc-ms-related", label: "LC-MS related" },
  { key: "813-315", label: "813 / 315" },
  { key: "809", label: "809" },
  { key: "daily", label: "Daily" },
] as const;

export type WorkbookModuleRow = {
  personIds: number[];
  notes: string;
};

export type NmrRequestEntry = {
  id: string;
  requestDate: string;
  systemKey: string;
  personId: number;
  sampleNo: string;
  weightMg: string;
  nmrType: string;
  result: string;
  notes: string;
  status: string;
  completedAt: string;
};

export function parseWorkbookModuleRows(value: string | null) {
  if (!value) return {} as Record<string, WorkbookModuleRow>;
  try {
    const parsed = JSON.parse(value) as Record<string, Partial<WorkbookModuleRow>>;
    return Object.fromEntries(
      Object.entries(parsed).map(([key, row]) => [
        key,
        {
          personIds: Array.isArray(row.personIds)
            ? row.personIds.filter((id): id is number => Number.isInteger(id) && id > 0)
            : [],
          notes: typeof row.notes === "string" ? row.notes : "",
        },
      ]),
    );
  } catch {
    return {};
  }
}

export function parseNmrRequestEntries(value: string | null) {
  if (!value) return [] as NmrRequestEntry[];
  try {
    const parsed = JSON.parse(value) as Partial<NmrRequestEntry>[];
    return parsed
      .filter((entry) =>
        typeof entry.id === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(String(entry.requestDate ?? "")) &&
        Number.isInteger(entry.personId) &&
        Number(entry.personId) > 0,
      )
      .map((entry) => ({
        id: entry.id!,
        requestDate: entry.requestDate!,
        systemKey: typeof entry.systemKey === "string" ? entry.systemKey : NMR_SYSTEMS[0].key,
        personId: entry.personId!,
        sampleNo: typeof entry.sampleNo === "string" ? entry.sampleNo : "",
        weightMg: typeof entry.weightMg === "string" ? entry.weightMg : "",
        nmrType: typeof entry.nmrType === "string" ? entry.nmrType : "",
        result: typeof entry.result === "string" ? entry.result : "",
        notes: typeof entry.notes === "string" ? entry.notes : "",
        status: entry.status === NMR_REQUEST_STATUSES.COMPLETED ? NMR_REQUEST_STATUSES.COMPLETED : NMR_REQUEST_STATUSES.PENDING,
        completedAt: typeof entry.completedAt === "string" ? entry.completedAt : "",
      }))
      .sort((left, right) =>
        left.requestDate.localeCompare(right.requestDate) ||
        left.sampleNo.localeCompare(right.sampleNo, undefined, { numeric: true, sensitivity: "base" }),
      );
  } catch {
    return [];
  }
}

export function parseNmrSampleCounts(value: string | null) {
  if (!value) return {} as Record<string, number>;
  try {
    const parsed = JSON.parse(value) as Record<string, number>;
    return Object.fromEntries(
      Object.entries(parsed).filter(([, count]) => Number.isInteger(count) && count >= 0),
    );
  } catch {
    return {};
  }
}
