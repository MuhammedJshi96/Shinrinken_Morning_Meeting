export const EXTRA_MODULE_CATEGORY = "EXTRA_MODULE";

export const extraModuleDefinitions = [
  {
    key: "NMR_SYSTEM",
    title: "NMR System",
    category: "Instrument workflow",
    starterPurpose: "Track NMR contact/responsible people, checkout notes, reservation guidance, and later routine checks.",
  },
  {
    key: "FREEZE_DRYER",
    title: "Freeze Dryer",
    category: "Instrument workflow",
    starterPurpose: "Track responsible people, cleaning/reset expectations, check frequency, and problem notes.",
  },
  {
    key: "WASH_BASIN_MANAGEMENT",
    title: "Wash basin management",
    category: "Cleaning workflow",
    starterPurpose: "Track responsible people, room coverage, cleaning status, and confirmation notes.",
  },
  {
    key: "DEEP_CLEANING",
    title: "Deep Cleaning",
    category: "Cleaning workflow",
    starterPurpose: "Track deep-cleaning planning, assigned people, review status, and evidence notes.",
  },
  {
    key: "CARDBOARD",
    title: "Cardboard",
    category: "Shared duty",
    starterPurpose: "Track whether cardboard disposal is a rotating duty, reminder, or monthly checklist.",
  },
  {
    key: "HPLC_SYSTEM",
    title: "HPLC System",
    category: "Instrument workflow",
    starterPurpose: "Track system owner, status notes, column connection to inventory, and later maintenance/reservation rules.",
  },
  {
    key: "ORDERING_PERSON",
    title: "Ordering Person",
    category: "Role and purchasing",
    starterPurpose: "Track ordering responsibility, request notes, approval owner, and later purchasing status.",
  },
  {
    key: "CHECKOUT_PROCEDURES",
    title: "Checkout procedures",
    category: "Training and access",
    starterPurpose: "Track equipment checkout procedure ownership and later member approval/training evidence.",
  },
] as const;
