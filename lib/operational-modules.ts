export const CLEANING_TASK_TYPES = {
  ROOM_CLEANING: "ROOM_CLEANING",
  CHECKOUT: "CHECKOUT_PROCEDURE",
  CARDBOARD: "CARDBOARD",
  DEEP_CLEANING: "DEEP_CLEANING",
  WASH_BASIN: "WASH_BASIN",
  FREEZE_DRYER: "FREEZE_DRYER",
} as const;

export const CHECKOUT_PROCEDURE_GROUPS = [
  {
    title: "Assigned task transfer",
    items: [
      { key: "morningMeetingTasks", label: "Morning meeting tasks" },
      { key: "transferKnowledge", label: "Transfer knowledge to the newly assigned persons" },
    ],
  },
  {
    title: "Glassware",
    items: [
      { key: "cleanGlassware", label: "Clean up what can be cleaned" },
    ],
  },
  {
    title: "Space",
    items: [
      { key: "clearLabPlace", label: "Clear your place" },
      { key: "restoreLabSpace", label: "Clean and return the space to the initial state" },
      { key: "clearColdStorage", label: "Clear space in refrigerators, incubators, and low-temperature room" },
    ],
  },
  {
    title: "Desk",
    items: [
      { key: "clearDesk", label: "Clear your desk/place" },
      { key: "restoreDesk", label: "Clean and return the desk to the initial state" },
    ],
  },
  {
    title: "Samples",
    items: [
      { key: "transferProjectSamples", label: "Transfer project samples to the person in charge" },
      { key: "discardUnwantedSamples", label: "Discard unwanted samples" },
    ],
  },
] as const;

export const CHECKOUT_ITEM_KEYS = CHECKOUT_PROCEDURE_GROUPS.flatMap((group) =>
  group.items.map((item) => item.key),
);

export const CHECKOUT_PROCEDURE_ITEMS = CHECKOUT_PROCEDURE_GROUPS.flatMap((group) =>
  group.items.map((item) => ({ key: item.key, label: item.label })),
) as readonly { key: string; label: string }[];

export type CheckoutNotes = {
  checklist: Record<string, boolean>;
  senseiConfirmed: boolean;
  notes: string;
};

export function emptyCheckoutNotes(): CheckoutNotes {
  return {
    checklist: Object.fromEntries(CHECKOUT_ITEM_KEYS.map((key) => [key, false])),
    senseiConfirmed: false,
    notes: "",
  };
}

export function parseCheckoutNotes(value: string | null): CheckoutNotes {
  const fallback = emptyCheckoutNotes();
  if (!value) return fallback;
  try {
    const parsed = JSON.parse(value) as Partial<CheckoutNotes>;
    return {
      checklist: { ...fallback.checklist, ...(parsed.checklist ?? {}) },
      senseiConfirmed: Boolean(parsed.senseiConfirmed),
      notes: typeof parsed.notes === "string" ? parsed.notes : "",
    };
  } catch {
    return { ...fallback, notes: value };
  }
}

export function checkoutProgress(notes: CheckoutNotes) {
  const done = CHECKOUT_ITEM_KEYS.filter((key) => notes.checklist[key]).length;
  return {
    done,
    total: CHECKOUT_ITEM_KEYS.length,
    percent: CHECKOUT_ITEM_KEYS.length ? Math.round((done / CHECKOUT_ITEM_KEYS.length) * 100) : 0,
  };
}

export const CARDBOARD_PROCEDURE = [
  "On Thursday, collect cardboard and shredded used paper from each room.",
  "Take collected cardboard and shredded paper to the recycling storage room.",
  "Collect cardboard in principle; if there is nothing to collect, record that it was not needed.",
] as const;

export const WASH_BASIN_DUTIES = [
  "Follow the glassware in the wash basin.",
  "If there is uncleaned glassware, report it on Slack.",
  "Check that all members label glassware before putting it in the basin when soaking is needed.",
  "Remind members to wash glassware after completing usage.",
  "Check the key registration of the shelf of 809.",
] as const;

export const FREEZE_DRYER_CHECKS = [
  "Check the assigned Freeze Dryer for this semester week: odd weeks use No.1 and even weeks use No.2.",
  "Check the oil index and record any concerning value or color.",
  "Change oil if needed or report that maintenance is required.",
  "Check filter color using the provided reference picture/manual.",
  "Clean dust around the equipment if needed.",
] as const;

export const FREEZE_DRYER_OIL_INDEX_OPTIONS = [
  { value: "-", label: "Not recorded", color: "#e5e7eb", textColor: "#374151" },
  { value: "1", label: "1 - pale yellow / good", color: "#FFE89F", textColor: "#3f2f00" },
  { value: "2", label: "2 - yellow", color: "#FFD13F", textColor: "#3f2f00" },
  { value: "3", label: "3 - amber", color: "#FFC000", textColor: "#3f2f00" },
  { value: "4", label: "4 - orange / watch", color: "#DF6613", textColor: "#ffffff" },
  { value: "5", label: "5 - red / maintenance likely", color: "#C00000", textColor: "#ffffff" },
  { value: "6", label: "6 - dark red / urgent", color: "#860000", textColor: "#ffffff" },
  { value: "7", label: "7 - almost black / stop and report", color: "#3E0000", textColor: "#ffffff" },
] as const;

export type FreezeDryerNotes = {
  oilIndex: string;
  notes: string;
};

export function freezeDryerTargetForWeek(weekNumber: number | null) {
  return weekNumber && weekNumber % 2 === 0 ? "Freeze Dryer No.2" : "Freeze Dryer No.1";
}

export function oilIndexOption(value: string | null | undefined) {
  return FREEZE_DRYER_OIL_INDEX_OPTIONS.find((option) => option.value === value) ?? FREEZE_DRYER_OIL_INDEX_OPTIONS[0];
}

export function parseFreezeDryerNotes(value: string | null): FreezeDryerNotes {
  if (!value) return { oilIndex: "-", notes: "" };
  try {
    const parsed = JSON.parse(value) as Partial<FreezeDryerNotes>;
    return {
      oilIndex: typeof parsed.oilIndex === "string" ? parsed.oilIndex : "-",
      notes: typeof parsed.notes === "string" ? parsed.notes : "",
    };
  } catch {
    return { oilIndex: "-", notes: value };
  }
}

export const LC_QTOF_MS_CHECKLIST = [
  {
    group: "Instrumental check",
    items: [
      "Auto sampler",
      "DAD",
      "Pump: pressure and noise",
      "TOF vacuum",
      "Ion source: nebulizer and surrounding area",
      "Reference abundance",
      "MCP (+) / (-)",
    ],
  },
  {
    group: "Occasional checking",
    items: [
      "Waste: organic and water",
      "Nitrogen gas",
      "Nitrogen supplier",
      "PC",
      "Stock solvent",
      "Ventilator",
    ],
  },
] as const;
