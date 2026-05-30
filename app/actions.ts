"use server";

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { rebuildDutyCounts } from "@/lib/duty-counts";
import { EXTRA_MODULE_CATEGORY } from "@/lib/extra-modules";
import { clearProfileCookie, setProfileCookie } from "@/lib/local-session";
import {
  CHECKOUT_ITEM_KEYS,
  CLEANING_TASK_TYPES,
  FREEZE_DRYER_OIL_INDEX_OPTIONS,
  emptyCheckoutNotes,
  freezeDryerTargetForWeek,
  parseCheckoutNotes,
} from "@/lib/operational-modules";
import { serializeComplianceDetails } from "@/lib/compliance-details";
import {
  DEFAULT_Z_FACTOR,
  overallPipetteCheckStatus,
  summarizeTarget,
  triesForMode,
  zFactorForWater,
} from "@/lib/pipette-checking";
import { requireAppRole } from "@/lib/permissions";
import {
  ADMIN_ACCESS_ROLE_TYPES,
  DAILY_DUTY_ROLE_TYPES,
  GENERAL_DUTY_ROLE_TYPES,
  HOST_ACCESS_ROLE_TYPES,
  PERSON_ROLE_TYPES,
  ROOM_CLEANING_ROLE_TYPES,
  STUDENT_ROLE_TYPES,
} from "@/lib/person-rules";
import { generateSemesterOccurrences } from "@/lib/schedule-generation";
import { datesBetween } from "@/lib/semester-week";
import { dateKey, localDate, sortByNaturalName, todayUtc } from "@/lib/utils";
import {
  NMR_REQUEST_STATUSES,
  NMR_SYSTEMS,
  WORKBOOK_MODULE_ROUTES,
  WORKBOOK_MODULE_SETTING_KEYS,
  parseNmrRequestEntries,
  parseWorkbookModuleRows,
} from "@/lib/workbook-module-settings";
import {
  dailyStatusSchema,
  equipmentStatusSchema,
  personSchema,
  roleSchema,
  semesterSchema,
} from "@/lib/validations";
import {
  CLEANING_STATUSES,
  COMPLIANCE_STATUSES,
  DAILY_DUTY_STATUSES,
  EQUIPMENT_STATUSES,
  PIPETTE_STATUSES,
  PIPETTE_DETAILED_CHECK_MODES,
  SAFETY_STATUSES,
  SEMESTER_STATUSES,
  SUPERVISOR_CONFIRMATION_STATUSES,
  WASTE_STATUSES,
} from "@/lib/status-options";

function integerValue(formData: FormData, field: string) {
  const value = Number(formData.get(field));
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`Invalid ${field}.`);
  }
  return value;
}

function optionalIntegerValue(formData: FormData, field: string) {
  const value = String(formData.get(field) ?? "").trim();
  if (!value) return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) {
    throw new Error(`Invalid ${field}.`);
  }
  return number;
}

function optionalCountValue(formData: FormData, field: string) {
  const value = String(formData.get(field) ?? "").trim();
  if (!value) return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) {
    throw new Error(`Invalid ${field}.`);
  }
  return number;
}

function optionalFloatValue(formData: FormData, field: string) {
  const value = String(formData.get(field) ?? "").trim();
  if (!value) return null;
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw new Error(`Invalid ${field}.`);
  }
  return number;
}

function requiredFloatValue(formData: FormData, field: string) {
  const number = optionalFloatValue(formData, field);
  if (number === null) {
    throw new Error(`Missing ${field}.`);
  }
  return number;
}

function textValue(formData: FormData, field: string, maxLength = 1000) {
  return String(formData.get(field) ?? "").trim().slice(0, maxLength);
}

function safeReturnPath(formData: FormData) {
  const requested = textValue(formData, "returnTo", 120);
  const allowed = ["/library", "/workbook-modules/checkout-procedures", "/checkout-procedures"];
  return allowed.includes(requested) ? requested : "/library";
}

function operationalReturnPath(formData: FormData, fallback: string) {
  const requested = textValue(formData, "returnTo", 160);
  const allowed = [
    "/checkout-procedures",
    "/cardboard",
    "/deep-cleaning",
    "/wash-basin",
    "/freeze-dryer",
    "/cleaning",
  ];
  return allowed.includes(requested) ? requested : fallback;
}

function instrumentReturnPath(formData: FormData, fallback = "/instruments") {
  const requested = textValue(formData, "returnTo", 160);
  const allowed = ["/instruments", "/lc-qtof-ms", "/mplc-pure-c850"];
  return allowed.includes(requested) ? requested : fallback;
}

function complianceReturnPath(formData: FormData, fallback = "/compliance") {
  const requested = textValue(formData, "returnTo", 180);
  const allowed = [
    "/compliance",
    "/compliance/insurance",
    "/compliance/security-software",
    "/compliance/risk-assessment",
  ];
  return allowed.includes(requested) ? requested : fallback;
}

function pipetteCheckingReturnPath(formData: FormData, fallback = "/pipette-checking") {
  const requested = textValue(formData, "returnTo", 160);
  const allowed = ["/pipette-checking", "/pipette-checking/inventory-models", "/pipette-checking/models", "/pipettes"];
  return allowed.includes(requested) ? requested : fallback;
}

function workbookModuleReturnPath(formData: FormData) {
  const requested = textValue(formData, "returnTo", 160);
  return (WORKBOOK_MODULE_ROUTES as readonly string[]).includes(requested) ? requested : "/workbook-modules";
}

function sameDay(date: Date) {
  return new Date(date.getTime());
}

function nextThursdayOnOrAfter(date: Date) {
  const result = sameDay(date);
  const diff = (4 - result.getUTCDay() + 7) % 7;
  result.setUTCDate(result.getUTCDate() + diff);
  return result;
}

function addDays(date: Date, days: number) {
  const result = sameDay(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

const GUIDANCE_UPLOAD_TYPES = new Map([
  ["image/png", ".png"],
  ["image/jpeg", ".jpg"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
  ["application/pdf", ".pdf"],
]);

const PIPETTE_CHECK_IMAGE_TYPES = new Map([
  ["image/png", ".png"],
  ["image/jpeg", ".jpg"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
]);

function safeFilePart(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

async function saveGuidanceUpload(formData: FormData) {
  const upload = formData.get("file");
  if (!(upload instanceof File) || upload.size === 0) return null;
  if (upload.size > 15 * 1024 * 1024) {
    throw new Error("Please upload a file smaller than 15 MB.");
  }

  const extension = GUIDANCE_UPLOAD_TYPES.get(upload.type);
  if (!extension) {
    throw new Error("Guidance uploads currently support PNG, JPG, WebP, GIF, and PDF files.");
  }

  const uploadFolder = path.join(process.cwd(), "public", "uploads", "guidance");
  await mkdir(uploadFolder, { recursive: true });
  const originalName = safeFilePart(upload.name.replace(/\.[^.]+$/, "")) || "guidance-material";
  const fileName = `${originalName}-${randomUUID()}${extension}`;
  const filePath = path.join(uploadFolder, fileName);
  await writeFile(filePath, Buffer.from(await upload.arrayBuffer()));
  return `/uploads/guidance/${fileName}`;
}

async function savePipetteCheckImage(upload: FormDataEntryValue | null, label: string) {
  if (!(upload instanceof File) || upload.size === 0) {
    return null;
  }
  if (upload.size > 8 * 1024 * 1024) {
    throw new Error(`The weighing photo for ${label} is larger than 8 MB.`);
  }
  const extension = PIPETTE_CHECK_IMAGE_TYPES.get(upload.type);
  if (!extension) {
    throw new Error("Pipette weighing photos must be PNG, JPG, WebP, or GIF images.");
  }

  const uploadFolder = path.join(process.cwd(), "public", "uploads", "pipette-checks");
  await mkdir(uploadFolder, { recursive: true });
  const fileName = `${safeFilePart(label) || "pipette-check"}-${randomUUID()}${extension}`;
  const filePath = path.join(uploadFolder, fileName);
  await writeFile(filePath, Buffer.from(await upload.arrayBuffer()));
  return `/uploads/pipette-checks/${fileName}`;
}

function optionalDateValue(formData: FormData, field: string) {
  const value = textValue(formData, field, 10);
  return value ? localDate(value) : null;
}

function allowedValue(formData: FormData, field: string, allowed: string[]) {
  const value = textValue(formData, field, 80);
  if (!allowed.includes(value)) {
    throw new Error(`Invalid ${field}.`);
  }
  return value;
}

async function ensurePeopleHaveRoleTypes(personIds: number[], roleTypes: readonly string[], message: string) {
  if (personIds.length === 0) return;
  const validPeople = await prisma.person.count({
    where: { id: { in: personIds }, active: true, roleType: { in: [...roleTypes] } },
  });
  if (validPeople !== personIds.length) {
    throw new Error(message);
  }
}

function revalidateOperationalModulePages() {
  revalidatePath("/checkout-procedures");
  revalidatePath("/workbook-modules/checkout-procedures");
  revalidatePath("/cardboard");
  revalidatePath("/deep-cleaning");
  revalidatePath("/wash-basin");
  revalidatePath("/freeze-dryer");
  revalidatePath("/cleaning");
  revalidatePath("/");
}

function revalidateWorkbookModulePages() {
  for (const route of WORKBOOK_MODULE_ROUTES) {
    revalidatePath(route);
  }
  revalidatePath("/workbook-modules");
}

function revalidateInstrumentPages() {
  revalidatePath("/instruments");
  revalidatePath("/lc-qtof-ms");
  revalidatePath("/mplc-pure-c850");
  revalidatePath("/morning-meeting");
  revalidatePath("/");
}

function revalidateCompliancePages() {
  revalidatePath("/compliance");
  revalidatePath("/compliance/insurance");
  revalidatePath("/compliance/security-software");
  revalidatePath("/compliance/risk-assessment");
  revalidatePath("/readiness");
  revalidatePath("/");
}

function revalidatePipettePages() {
  revalidatePath("/pipettes");
  revalidatePath("/pipette-checking");
  revalidatePath("/pipette-checking/inventory-models");
  revalidatePath("/pipette-checking/models");
  revalidatePath("/morning-meeting");
  revalidatePath("/readiness");
  revalidatePath("/");
}

async function localProfileForPerson(personId: number, appRole: string, label: string) {
  let profile = await prisma.localAccessProfile.findFirst({ where: { personId, appRole } });
  profile ??= await prisma.localAccessProfile.create({
    data: { personId, appRole, label },
  });
  if (profile.label !== label) {
    profile = await prisma.localAccessProfile.update({
      where: { id: profile.id },
      data: { label },
    });
  }
  return profile;
}

export async function chooseProfileAction(formData: FormData) {
  const profileId = integerValue(formData, "profileId");
  const profile = await prisma.localAccessProfile.findUnique({ where: { id: profileId } });
  if (!profile) throw new Error("That local profile does not exist.");
  if (profile.appRole === "ADMIN") {
    const password = textValue(formData, "adminPassword", 200);
    const expectedPassword = process.env.LOCAL_ADMIN_PASSWORD;
    if (!expectedPassword || password !== expectedPassword) {
      redirect("/login?error=admin-password");
    }
  }
  await setProfileCookie(profileId);
  redirect("/");
}

export async function chooseAdminProfileAction(formData: FormData) {
  const personId = integerValue(formData, "personId");
  const password = textValue(formData, "adminPassword", 200);
  const expectedPassword = process.env.LOCAL_ADMIN_PASSWORD;
  if (!expectedPassword || password !== expectedPassword) {
    redirect("/login?error=admin-password");
  }
  const person = await prisma.person.findFirstOrThrow({
    where: { id: personId, active: true, roleType: { in: [...ADMIN_ACCESS_ROLE_TYPES] } },
  });
  const profile = await localProfileForPerson(person.id, "ADMIN", `${person.name} - admin access`);
  await setProfileCookie(profile.id);
  redirect("/");
}

export async function chooseHostProfileAction(formData: FormData) {
  const personId = integerValue(formData, "personId");
  const person = await prisma.person.findFirstOrThrow({
    where: { id: personId, active: true, roleType: { in: [...HOST_ACCESS_ROLE_TYPES] } },
  });
  const profile = await localProfileForPerson(person.id, "MORNING_HOLDER", `${person.name} - host access`);
  await setProfileCookie(profile.id);
  redirect("/");
}

export async function chooseMemberProfileAction(formData: FormData) {
  const personId = integerValue(formData, "personId");
  const person = await prisma.person.findFirstOrThrow({
    where: {
      id: personId,
      active: true,
      roleType: { in: [...STUDENT_ROLE_TYPES] },
    },
  });
  let profile = await prisma.localAccessProfile.findFirst({
    where: { personId: person.id, appRole: "MEMBER" },
  });
  profile ??= await prisma.localAccessProfile.create({
    data: {
      label: `${person.name} - student access`,
      appRole: "MEMBER",
      personId: person.id,
    },
  });
  await setProfileCookie(profile.id);
  redirect("/");
}

export async function signOutAction() {
  await clearProfileCookie();
  redirect("/login");
}

export async function createPersonAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const parsed = personSchema.parse({
    name: formData.get("name"),
    roleType: formData.get("roleType"),
    email: formData.get("email"),
  });
  const person = await prisma.person.create({
    data: {
      name: parsed.name,
      roleType: parsed.roleType,
      email: parsed.email || null,
    },
  });
  revalidatePath("/people");
  revalidatePath("/roles");
  redirect(`/people?personId=${person.id}&created=1`);
}

export async function updatePersonAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const personId = integerValue(formData, "personId");
  const parsed = personSchema.parse({
    name: formData.get("name"),
    roleType: formData.get("roleType"),
    email: formData.get("email"),
  });
  await prisma.person.update({
    where: { id: personId },
    data: {
      name: parsed.name,
      roleType: parsed.roleType,
      email: parsed.email || null,
    },
  });
  revalidatePath("/people");
  revalidatePath("/roles");
  revalidatePath("/");
  redirect(`/people?personId=${personId}&saved=1`);
}

export async function togglePersonAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const personId = integerValue(formData, "personId");
  const person = await prisma.person.findUniqueOrThrow({ where: { id: personId } });
  await prisma.person.update({
    where: { id: personId },
    data: { active: !person.active },
  });
  revalidatePath("/people");
  revalidatePath("/roles");
  redirect(`/people?personId=${personId}&statusUpdated=1`);
}

export async function removePersonAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const personId = integerValue(formData, "personId");
  const person = await prisma.person.findUniqueOrThrow({
    where: { id: personId },
    include: {
      _count: {
        select: {
          localAccessProfiles: true,
          roleAssignments: true,
          dutyAssignments: true,
          taskChecks: true,
          dutyCounts: true,
          equipmentAssignments: true,
          equipmentChecks: true,
          pipetteSchedules: true,
          pipetteAssignments: true,
          pipetteChecks: true,
          cleaningMemberships: true,
          cleaningAssignments: true,
          complianceOwned: true,
          complianceRecords: true,
          complianceChecks: true,
          wasteAssignments: true,
          wasteSupervisions: true,
          safetyAssignments: true,
        },
      },
    },
  });
  if (person._count.localAccessProfiles > 0) {
    redirect(`/people?personId=${personId}&protected=1`);
  }

  // Never delete a person already used in schedules or history. Hiding them
  // from active selection keeps past records readable and auditable.
  const hasLinkedRecords = Object.values(person._count).some((count) => count > 0);
  if (hasLinkedRecords) {
    await prisma.person.update({
      where: { id: personId },
      data: { active: false },
    });
    revalidatePath("/people");
    revalidatePath("/roles");
    revalidatePath("/login");
    redirect(`/people?personId=${personId}&removed=archived`);
  }

  await prisma.person.delete({ where: { id: personId } });
  revalidatePath("/people");
  revalidatePath("/roles");
  revalidatePath("/login");
  redirect("/people?removed=deleted");
}

export async function createRoleAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const parsed = roleSchema.parse({ name: formData.get("name") });
  const role = await prisma.role.create({ data: { name: parsed.name } });
  revalidatePath("/roles");
  redirect(`/roles?roleId=${role.id}&created=1`);
}

export async function updateRoleAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const roleId = integerValue(formData, "roleId");
  const parsed = roleSchema.parse({ name: formData.get("name") });
  await prisma.role.update({
    where: { id: roleId },
    data: { name: parsed.name },
  });
  revalidatePath("/roles");
  redirect(`/roles?roleId=${roleId}&titleSaved=1`);
}

export async function saveRoleAssignmentsAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const semesterId = integerValue(formData, "semesterId");
  const roleId = integerValue(formData, "roleId");
  const assignments = [1, 2, 3]
    .map((position) => ({
      position,
      personId: Number(formData.get(`person${position}Id`) || 0),
    }))
    .filter(({ personId }) => Number.isInteger(personId) && personId > 0);
  const personIds = assignments.map(({ personId }) => personId);
  if (new Set(personIds).size !== personIds.length) {
    throw new Error("Choose a different person for each role position.");
  }
  const validPeople = await prisma.person.count({
    where: { id: { in: personIds }, active: true },
  });
  if (validPeople !== personIds.length) {
    throw new Error("Only active people can receive a new role assignment.");
  }
  await prisma.semester.findFirstOrThrow({
    where: { id: semesterId, status: SEMESTER_STATUSES.ACTIVE },
  });
  await prisma.role.findUniqueOrThrow({ where: { id: roleId } });

  await prisma.$transaction(async (transaction) => {
    await transaction.roleAssignment.deleteMany({ where: { semesterId, roleId } });
    if (assignments.length > 0) {
      await transaction.roleAssignment.createMany({
        data: assignments.map(({ personId, position }) => ({
          semesterId,
          roleId,
          personId,
          position,
        })),
      });
    }
  });
  revalidatePath("/roles");
  revalidatePath("/semesters");
  redirect(`/roles?roleId=${roleId}`);
}

export async function createSemesterAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const input = semesterSchema.parse({
    name: formData.get("name"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
    copyAssignments: formData.get("copyAssignments") === "on",
  });
  const active = await prisma.semester.findFirst({
    where: { status: SEMESTER_STATUSES.ACTIVE },
    include: { roleAssignments: true },
  });

  await prisma.semester.updateMany({
    where: { status: SEMESTER_STATUSES.ACTIVE },
    data: { status: SEMESTER_STATUSES.ARCHIVED },
  });
  const semester = await prisma.semester.create({
    data: {
      name: input.name,
      startDate: localDate(input.startDate),
      endDate: localDate(input.endDate),
      status: SEMESTER_STATUSES.ACTIVE,
      copiedFromSemesterId: active?.id,
    },
  });

  if (input.copyAssignments && active?.roleAssignments.length) {
    await prisma.roleAssignment.createMany({
      data: active.roleAssignments.map((assignment) => ({
        semesterId: semester.id,
        roleId: assignment.roleId,
        personId: assignment.personId,
        position: assignment.position,
      })),
    });
  }

  await generateSemesterOccurrences(prisma, semester);
  revalidatePath("/");
  revalidatePath("/semesters");
  revalidatePath("/daily-duties");
  revalidatePath("/equipment-checks");
  revalidatePath("/pipettes");
}

export async function saveDailyDutyAssignmentsAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const occurrenceId = integerValue(formData, "occurrenceId");
  const occurrence = await prisma.taskOccurrence.findUniqueOrThrow({
    where: { id: occurrenceId },
    include: { semester: true, template: true },
  });
  if (occurrence.semester.status !== SEMESTER_STATUSES.ACTIVE || occurrence.template.category !== "DAILY_DUTY") {
    throw new Error("Only active-semester daily duties can be assigned.");
  }
  const personIds = [optionalIntegerValue(formData, "person1Id"), optionalIntegerValue(formData, "person2Id")]
    .filter((personId): personId is number => personId !== null);
  if (new Set(personIds).size !== personIds.length) {
    throw new Error("Choose different people for each daily duty position.");
  }
  await ensurePeopleHaveRoleTypes(
    personIds,
    DAILY_DUTY_ROLE_TYPES,
    "Only active students can be assigned to daily rotating duties.",
  );
  await prisma.$transaction(async (transaction) => {
    await transaction.dutyAssignment.deleteMany({ where: { occurrenceId } });
    if (personIds.length) {
      await transaction.dutyAssignment.createMany({
        data: personIds.map((personId, index) => ({ occurrenceId, personId, position: index + 1 })),
      });
    }
  });
  await rebuildDutyCounts(prisma, occurrence.semesterId);
  revalidatePath("/daily-duties");
  revalidatePath("/morning-meeting");
  revalidatePath("/");
}

export async function saveEquipmentAssignmentsAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const occurrenceId = integerValue(formData, "occurrenceId");
  const occurrence = await prisma.equipmentCheckOccurrence.findUniqueOrThrow({
    where: { id: occurrenceId },
    include: { semester: true },
  });
  if (occurrence.semester.status !== SEMESTER_STATUSES.ACTIVE) {
    throw new Error("Only active-semester equipment checks can be assigned.");
  }
  const personIds = Array.from({ length: 3 }, (_, index) => optionalIntegerValue(formData, `person${index + 1}Id`))
    .filter((personId): personId is number => personId !== null);
  if (new Set(personIds).size !== personIds.length) {
    throw new Error("Choose different people for each equipment check position.");
  }
  await ensurePeopleHaveRoleTypes(
    personIds,
    GENERAL_DUTY_ROLE_TYPES,
    "Only active duty-eligible members can be assigned to equipment checks.",
  );
  await prisma.$transaction(async (transaction) => {
    await transaction.equipmentCheckAssignment.deleteMany({ where: { occurrenceId } });
    if (personIds.length) {
      await transaction.equipmentCheckAssignment.createMany({
        data: personIds.map((personId, index) => ({ occurrenceId, personId, position: index + 1 })),
      });
    }
  });
  revalidatePath("/equipment-checks");
  revalidatePath("/morning-meeting");
  revalidatePath("/");
}

export async function saveRecurringEquipmentAssignmentsAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const occurrenceId = integerValue(formData, "occurrenceId");
  const viewDate = String(formData.get("viewDate") ?? "").match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ?? "";
  const occurrence = await prisma.equipmentCheckOccurrence.findUniqueOrThrow({
    where: { id: occurrenceId },
    include: { semester: true },
  });
  if (occurrence.semester.status !== SEMESTER_STATUSES.ACTIVE) {
    throw new Error("Only active-semester equipment checks can be assigned.");
  }
  const personIds = Array.from({ length: 3 }, (_, index) => optionalIntegerValue(formData, `person${index + 1}Id`))
    .filter((personId): personId is number => personId !== null);
  if (new Set(personIds).size !== personIds.length) {
    throw new Error("Choose different people for each equipment check position.");
  }
  await ensurePeopleHaveRoleTypes(
    personIds,
    GENERAL_DUTY_ROLE_TYPES,
    "Only active duty-eligible members can be assigned to equipment checks.",
  );
  const matchingOccurrences = await prisma.equipmentCheckOccurrence.findMany({
    where: { semesterId: occurrence.semesterId, templateId: occurrence.templateId },
    select: { id: true },
  });
  const occurrenceIds = matchingOccurrences.map((entry) => entry.id);
  await prisma.$transaction(async (transaction) => {
    await transaction.equipmentCheckAssignment.deleteMany({ where: { occurrenceId: { in: occurrenceIds } } });
    if (personIds.length) {
      await transaction.equipmentCheckAssignment.createMany({
        data: occurrenceIds.flatMap((matchingId) =>
          personIds.map((personId, index) => ({ occurrenceId: matchingId, personId, position: index + 1 })),
        ),
      });
    }
  });
  revalidatePath("/equipment-checks");
  revalidatePath("/morning-meeting");
  revalidatePath("/");
  redirect(`/equipment-checks${viewDate ? `?date=${viewDate}&assignmentSaved=recurring` : "?assignmentSaved=recurring"}`);
}

export async function updateDailyDutyAction(formData: FormData) {
  const profile = await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const occurrenceId = integerValue(formData, "occurrenceId");
  const status = dailyStatusSchema.parse(formData.get("status"));
  const notes = String(formData.get("notes") ?? "").trim();
  const occurrence = await prisma.taskOccurrence.update({
    where: { id: occurrenceId },
    data: {
      status,
      notes: formData.has("notes") ? notes || null : undefined,
      checkedById: profile.personId,
      checkedDate: new Date(),
    },
  });
  await rebuildDutyCounts(prisma, occurrence.semesterId);
  revalidatePath("/");
  revalidatePath("/morning-meeting");
  revalidatePath("/daily-duties");
}

export async function reportOwnDutyIssueAction(formData: FormData) {
  const profile = await requireAppRole(["MEMBER"]);
  if (!profile.personId) throw new Error("A member identity is required to report a duty issue.");
  const occurrenceId = integerValue(formData, "occurrenceId");
  const notes = textValue(formData, "notes");
  if (!notes) throw new Error("Please describe the issue before reporting it.");
  const occurrence = await prisma.taskOccurrence.findFirstOrThrow({
    where: {
      id: occurrenceId,
      template: { category: "DAILY_DUTY" },
      assignments: { some: { personId: profile.personId } },
    },
  });
  await prisma.taskOccurrence.update({
    where: { id: occurrenceId },
    data: { status: "PROBLEM_REPORTED", notes },
  });
  await rebuildDutyCounts(prisma, occurrence.semesterId);
  revalidatePath("/");
  revalidatePath("/morning-meeting");
  revalidatePath("/daily-duties");
}

export async function updateEquipmentCheckAction(formData: FormData) {
  const profile = await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const occurrenceId = integerValue(formData, "occurrenceId");
  const status = equipmentStatusSchema.parse(formData.get("status"));
  const notes = String(formData.get("notes") ?? "").trim();
  await prisma.equipmentCheckOccurrence.update({
    where: { id: occurrenceId },
    data: {
      status,
      notes: formData.has("notes") ? notes || null : undefined,
      checkedById: profile.personId,
      checkedAt: new Date(),
    },
  });
  revalidatePath("/");
  revalidatePath("/morning-meeting");
  revalidatePath("/equipment-checks");
}

export async function updatePipetteCheckAction(formData: FormData) {
  const profile = await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const occurrenceId = integerValue(formData, "occurrenceId");
  const status = allowedValue(formData, "status", Object.values(PIPETTE_STATUSES));
  const notes = textValue(formData, "notes");
  await prisma.pipetteCheckOccurrence.update({
    where: { id: occurrenceId },
    data: {
      status,
      notes: formData.has("notes") ? notes || null : undefined,
      checkedById: profile.personId,
      checkedAt: new Date(),
    },
  });
  revalidatePath("/pipettes");
  revalidatePath("/");
}

export async function savePipetteScheduleAssignmentAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const scheduleId = integerValue(formData, "scheduleId");
  const assignedPersonId = optionalIntegerValue(formData, "assignedPersonId");
  const viewDate = String(formData.get("viewDate") ?? "").match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ?? "";
  const semester = await prisma.semester.findFirstOrThrow({ where: { status: SEMESTER_STATUSES.ACTIVE } });
  if (assignedPersonId) {
    await ensurePeopleHaveRoleTypes(
      [assignedPersonId],
      GENERAL_DUTY_ROLE_TYPES,
      "Only active duty-eligible members can be assigned to pipette checks.",
    );
  }
  await prisma.$transaction([
    prisma.pipetteCheckSchedule.update({
      where: { id: scheduleId },
      data: { assignedPersonId },
    }),
    prisma.pipetteCheckOccurrence.updateMany({
      where: { scheduleId, semesterId: semester.id },
      data: { assignedPersonId },
    }),
  ]);
  revalidatePath("/pipettes");
  redirect(`/pipettes?assignmentSaved=1${viewDate ? `&date=${viewDate}` : ""}`);
}

export async function savePipetteOccurrenceAssignmentAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const occurrenceId = integerValue(formData, "occurrenceId");
  const assignedPersonId = optionalIntegerValue(formData, "assignedPersonId");
  const viewDate = String(formData.get("viewDate") ?? "").match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ?? "";
  const occurrence = await prisma.pipetteCheckOccurrence.findUniqueOrThrow({
    where: { id: occurrenceId },
    include: { semester: true },
  });
  if (occurrence.semester.status !== SEMESTER_STATUSES.ACTIVE) {
    throw new Error("Only active-semester pipette checks can be assigned.");
  }
  if (assignedPersonId) {
    await ensurePeopleHaveRoleTypes(
      [assignedPersonId],
      GENERAL_DUTY_ROLE_TYPES,
      "Only active duty-eligible members can be assigned to pipette checks.",
    );
  }
  await prisma.pipetteCheckOccurrence.update({
    where: { id: occurrenceId },
    data: { assignedPersonId },
  });
  revalidatePath("/pipettes");
  revalidatePath("/morning-meeting");
  redirect(`/pipettes?dailyAssignmentSaved=1${viewDate ? `&date=${viewDate}` : ""}`);
}

export async function createPipetteModelAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const manufacturer = textValue(formData, "manufacturer", 120);
  const series = textValue(formData, "series", 120);
  const modelCode = textValue(formData, "modelCode", 120);
  const displayName = textValue(formData, "displayName", 180);
  if (!manufacturer || !series || !modelCode || !displayName) {
    throw new Error("Manufacturer, series, model code and display name are required.");
  }
  const slug = `${manufacturer}-${series}-${modelCode}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
  await prisma.pipetteModel.upsert({
    where: { slug },
    create: {
      slug,
      manufacturer,
      series,
      modelCode,
      displayName,
      channelType: allowedValue(formData, "channelType", ["SINGLE_VARIABLE", "SINGLE_FIXED", "MULTI_VARIABLE"]),
      channels: Math.max(1, Math.min(12, optionalCountValue(formData, "channels") ?? 1)),
      volumeMinUl: optionalFloatValue(formData, "volumeMinUl"),
      volumeMaxUl: optionalFloatValue(formData, "volumeMaxUl"),
      incrementUl: optionalFloatValue(formData, "incrementUl"),
      manualFileName: textValue(formData, "manualFileName", 220) || null,
      manualPage: textValue(formData, "manualPage", 120) || null,
      notes: textValue(formData, "notes", 1000) || null,
    },
    update: {
      manufacturer,
      series,
      modelCode,
      displayName,
      channelType: allowedValue(formData, "channelType", ["SINGLE_VARIABLE", "SINGLE_FIXED", "MULTI_VARIABLE"]),
      channels: Math.max(1, Math.min(12, optionalCountValue(formData, "channels") ?? 1)),
      volumeMinUl: optionalFloatValue(formData, "volumeMinUl"),
      volumeMaxUl: optionalFloatValue(formData, "volumeMaxUl"),
      incrementUl: optionalFloatValue(formData, "incrementUl"),
      manualFileName: textValue(formData, "manualFileName", 220) || null,
      manualPage: textValue(formData, "manualPage", 120) || null,
      notes: textValue(formData, "notes", 1000) || null,
      active: true,
    },
  });
  revalidatePipettePages();
  redirect("/pipette-checking/models?modelSaved=1");
}

export async function addPipetteModelCriterionAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const modelId = integerValue(formData, "modelId");
  const targetVolumeUl = requiredFloatValue(formData, "targetVolumeUl");
  await prisma.pipetteModelCriterion.upsert({
    where: { modelId_targetVolumeUl: { modelId, targetVolumeUl } },
    create: {
      modelId,
      targetVolumeUl,
      accuracyPercentLimit: optionalFloatValue(formData, "accuracyPercentLimit"),
      accuracyUlLimit: optionalFloatValue(formData, "accuracyUlLimit"),
      precisionCvPercentLimit: optionalFloatValue(formData, "precisionCvPercentLimit"),
      precisionUlLimit: optionalFloatValue(formData, "precisionUlLimit"),
      sequence: optionalCountValue(formData, "sequence") ?? 99,
      notes: textValue(formData, "notes", 500) || null,
    },
    update: {
      accuracyPercentLimit: optionalFloatValue(formData, "accuracyPercentLimit"),
      accuracyUlLimit: optionalFloatValue(formData, "accuracyUlLimit"),
      precisionCvPercentLimit: optionalFloatValue(formData, "precisionCvPercentLimit"),
      precisionUlLimit: optionalFloatValue(formData, "precisionUlLimit"),
      sequence: optionalCountValue(formData, "sequence") ?? 99,
      notes: textValue(formData, "notes", 500) || null,
    },
  });
  revalidatePipettePages();
  redirect(`/pipette-checking/models?modelId=${modelId}&criterionSaved=1`);
}

export async function assignPipetteModelAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const pipetteId = integerValue(formData, "pipetteId");
  const modelId = optionalIntegerValue(formData, "modelId");
  if (modelId) {
    await prisma.pipetteModel.findFirstOrThrow({ where: { id: modelId, active: true } });
  }
  await prisma.pipette.update({ where: { id: pipetteId }, data: { modelId } });
  revalidatePipettePages();
  redirect("/pipette-checking/inventory-models?inventoryLinked=1");
}

export async function deactivatePipetteModelAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const modelId = integerValue(formData, "modelId");
  await prisma.pipetteModel.update({ where: { id: modelId }, data: { active: false } });
  revalidatePipettePages();
  redirect("/pipette-checking/models?modelArchived=1");
}

export async function createPipetteDetailedCheckSessionAction(formData: FormData) {
  const profile = await requireAppRole(["ADMIN", "MORNING_HOLDER", "SUPERVISOR", "MEMBER"]);
  const returnTo = pipetteCheckingReturnPath(formData);
  const semester = await prisma.semester.findFirstOrThrow({ where: { status: SEMESTER_STATUSES.ACTIVE } });
  const modelId = integerValue(formData, "modelId");
  const pipetteId = optionalIntegerValue(formData, "pipetteId");
  const checkerId = optionalIntegerValue(formData, "checkerId") ?? profile.personId;
  if (checkerId) {
    await ensurePeopleHaveRoleTypes([checkerId], PERSON_ROLE_TYPES, "Only active lab members can submit a pipette check.");
  }
  const mode = allowedValue(formData, "mode", Object.values(PIPETTE_DETAILED_CHECK_MODES));
  const triesPerTarget = triesForMode(mode, Number(formData.get("triesPerTarget") ?? 3));
  const temperatureC = optionalFloatValue(formData, "temperatureC");
  const airPressureKpa = optionalFloatValue(formData, "airPressureKpa");
  const zFactor = optionalFloatValue(formData, "zFactor") ?? zFactorForWater(temperatureC, airPressureKpa) ?? DEFAULT_Z_FACTOR;
  const checkDate = optionalDateValue(formData, "checkDate") ?? todayUtc();
  const [model, allCriteria] = await Promise.all([
    prisma.pipetteModel.findFirstOrThrow({ where: { id: modelId, active: true } }),
    prisma.pipetteModelCriterion.findMany({ where: { modelId }, orderBy: [{ sequence: "asc" }, { targetVolumeUl: "asc" }] }),
  ]);
  if (allCriteria.length === 0) {
    throw new Error("This pipette model needs at least one target-volume criterion before checks can be submitted.");
  }
  const criteria =
    mode === PIPETTE_DETAILED_CHECK_MODES.ROUTINE
      ? [...allCriteria].sort((left, right) => right.targetVolumeUl - left.targetVolumeUl).slice(0, 1)
      : allCriteria;
  if (pipetteId) {
    await prisma.pipette.findUniqueOrThrow({ where: { id: pipetteId } });
  }

  const measurements: Array<{
    criterionId: number;
    targetVolumeUl: number;
    trialNumber: number;
    measuredMassMg: number;
    measuredVolumeUl: number;
    errorUl: number;
    errorPercent: number;
    imagePath: string | null;
  }> = [];
  const summaries = [];
  for (const criterion of criteria) {
    const measuredVolumes = [];
    for (let trial = 1; trial <= triesPerTarget; trial += 1) {
      const fieldKey = `${criterion.id}_${trial}`;
      const measuredMassMg = requiredFloatValue(formData, `mass_${fieldKey}`);
      if (measuredMassMg <= 0) {
        throw new Error("Measured mass values must be greater than zero.");
      }
      const measuredVolumeUl = measuredMassMg * zFactor;
      measuredVolumes.push(measuredVolumeUl);
      measurements.push({
        criterionId: criterion.id,
        targetVolumeUl: criterion.targetVolumeUl,
        trialNumber: trial,
        measuredMassMg,
        measuredVolumeUl,
        errorUl: measuredVolumeUl - criterion.targetVolumeUl,
        errorPercent: ((measuredVolumeUl - criterion.targetVolumeUl) / criterion.targetVolumeUl) * 100,
        imagePath: await savePipetteCheckImage(
          formData.get(`image_${fieldKey}`),
          `${model.modelCode}-${criterion.targetVolumeUl}uL-try-${trial}`,
        ),
      });
    }
    summaries.push(
      summarizeTarget({
        targetVolumeUl: criterion.targetVolumeUl,
        measuredVolumes,
        accuracyPercentLimit: criterion.accuracyPercentLimit,
        accuracyUlLimit: criterion.accuracyUlLimit,
        precisionCvPercentLimit: criterion.precisionCvPercentLimit,
      }),
    );
  }

  const status = overallPipetteCheckStatus(summaries);
  const session = await prisma.pipetteDetailedCheckSession.create({
    data: {
      semesterId: semester.id,
      pipetteId,
      modelId,
      checkerId,
      checkDate,
      mode,
      triesPerTarget,
      zFactor,
      temperatureC,
      airPressureKpa,
      humidityPercent: optionalFloatValue(formData, "humidityPercent"),
      balanceId: textValue(formData, "balanceId", 120) || null,
      status,
      summaryJson: JSON.stringify(summaries),
      notes: textValue(formData, "notes", 1000) || null,
      measurements: {
        create: measurements,
      },
    },
  });
  revalidatePipettePages();
  redirect(`${returnTo}?sessionId=${session.id}&created=1`);
}

export async function deletePipetteDetailedCheckSessionAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const sessionId = integerValue(formData, "sessionId");
  await prisma.pipetteDetailedCheckSession.delete({ where: { id: sessionId } });
  revalidatePipettePages();
  redirect("/pipette-checking?deleted=1");
}

export async function initializeInstrumentSchedulesAction(formData?: FormData) {
  await requireAppRole(["ADMIN"]);
  const returnTo = formData ? instrumentReturnPath(formData) : "/instruments";
  const semester = await prisma.semester.findFirstOrThrow({ where: { status: SEMESTER_STATUSES.ACTIVE } });
  const lc = await prisma.taskTemplate.upsert({
    where: { key: "LC_QTOF_MS" },
    update: {},
    create: {
      key: "LC_QTOF_MS",
      title: "LC-QTOF-MS (5-601)",
      category: "SPECIALIST_INSTRUMENT",
      frequency: "DAILY",
      maxAssignees: 1,
    },
  });
  const mplc = await prisma.taskTemplate.upsert({
    where: { key: "MPLC_PURE_C850" },
    update: {},
    create: {
      key: "MPLC_PURE_C850",
      title: "MPLC PURE C-850",
      category: "SPECIALIST_INSTRUMENT",
      frequency: "WEEKLY",
      maxAssignees: 2,
    },
  });
  const weekdays = datesBetween(semester.startDate, semester.endDate)
    .filter((date) => date.getUTCDay() >= 1 && date.getUTCDay() <= 5);
  await prisma.$transaction(
    weekdays.flatMap((date) => {
      const entries = [
        prisma.taskOccurrence.upsert({
          where: { templateId_semesterId_dutyDate: { templateId: lc.id, semesterId: semester.id, dutyDate: date } },
          create: { templateId: lc.id, semesterId: semester.id, dutyDate: date, status: CLEANING_STATUSES.NOT_CHECKED },
          update: {},
        }),
      ];
      if (date.getUTCDay() === 1) {
        entries.push(
          prisma.taskOccurrence.upsert({
            where: { templateId_semesterId_dutyDate: { templateId: mplc.id, semesterId: semester.id, dutyDate: date } },
            create: { templateId: mplc.id, semesterId: semester.id, dutyDate: date, status: CLEANING_STATUSES.NOT_CHECKED },
            update: {},
          }),
        );
      }
      return entries;
    }),
  );
  revalidateInstrumentPages();
  redirect(`${returnTo}?initialized=1`);
}

export async function updateInstrumentOccurrenceAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const returnTo = instrumentReturnPath(formData);
  const viewDate = String(formData.get("viewDate") ?? "").match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ?? "";
  const occurrenceId = integerValue(formData, "occurrenceId");
  const status = allowedValue(formData, "status", Object.values(CLEANING_STATUSES));
  await prisma.taskOccurrence.update({
    where: { id: occurrenceId },
    data: { status, notes: formData.has("notes") ? textValue(formData, "notes") || null : undefined },
  });
  revalidateInstrumentPages();
  redirect(`${returnTo}${viewDate ? `?date=${viewDate}` : ""}`);
}

export async function saveLcSemesterResponsibleAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const returnTo = instrumentReturnPath(formData);
  const assignedPersonId = optionalIntegerValue(formData, "assignedPersonId");
  const viewDate = String(formData.get("viewDate") ?? "").match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ?? "";
  const semester = await prisma.semester.findFirstOrThrow({ where: { status: SEMESTER_STATUSES.ACTIVE } });
  if (assignedPersonId) {
    await ensurePeopleHaveRoleTypes(
      [assignedPersonId],
      GENERAL_DUTY_ROLE_TYPES,
      "Only active duty-eligible members can be assigned to LC-QTOF-MS.",
    );
  }
  const occurrences = await prisma.taskOccurrence.findMany({
    where: { semesterId: semester.id, template: { key: "LC_QTOF_MS" } },
    select: { id: true },
  });
  const occurrenceIds = occurrences.map((occurrence) => occurrence.id);
  await prisma.$transaction(async (transaction) => {
    await transaction.dutyAssignment.deleteMany({ where: { occurrenceId: { in: occurrenceIds } } });
    if (assignedPersonId && occurrenceIds.length) {
      await transaction.dutyAssignment.createMany({
        data: occurrenceIds.map((occurrenceId) => ({
          occurrenceId,
          personId: assignedPersonId,
          position: 1,
        })),
      });
    }
  });
  revalidateInstrumentPages();
  redirect(`${returnTo}?lcSaved=1${viewDate ? `&date=${viewDate}` : ""}`);
}

export async function saveInstrumentAssignmentsAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const returnTo = instrumentReturnPath(formData);
  const viewDate = String(formData.get("viewDate") ?? "").match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ?? "";
  const occurrenceId = integerValue(formData, "occurrenceId");
  const occurrence = await prisma.taskOccurrence.findUniqueOrThrow({
    where: { id: occurrenceId },
    include: { semester: true, template: true },
  });
  if (occurrence.semester.status !== SEMESTER_STATUSES.ACTIVE || occurrence.template.category !== "SPECIALIST_INSTRUMENT") {
    throw new Error("Only active specialist instrument records can be assigned.");
  }
  const personIds = Array.from({ length: occurrence.template.maxAssignees }, (_, index) =>
    optionalIntegerValue(formData, `person${index + 1}Id`),
  ).filter((personId): personId is number => personId !== null);
  if (new Set(personIds).size !== personIds.length) throw new Error("Choose different assigned people.");
  await ensurePeopleHaveRoleTypes(
    personIds,
    GENERAL_DUTY_ROLE_TYPES,
    "Only active duty-eligible members can be assigned to specialist instruments.",
  );
  await prisma.$transaction(async (transaction) => {
    await transaction.dutyAssignment.deleteMany({ where: { occurrenceId } });
    if (personIds.length) {
      await transaction.dutyAssignment.createMany({
        data: personIds.map((personId, index) => ({ occurrenceId, personId, position: index + 1 })),
      });
    }
  });
  revalidateInstrumentPages();
  redirect(`${returnTo}${viewDate ? `?date=${viewDate}` : ""}`);
}

export async function createCheckoutProcedureRecordAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const semester = await prisma.semester.findFirstOrThrow({ where: { status: SEMESTER_STATUSES.ACTIVE } });
  const personId = integerValue(formData, "personId");
  const leavingDate = optionalDateValue(formData, "leavingDate");
  if (!leavingDate) throw new Error("Date of leaving is required.");
  await ensurePeopleHaveRoleTypes(
    [personId],
    PERSON_ROLE_TYPES,
    "Only active people can be added to the checkout procedure list.",
  );
  const person = await prisma.person.findUniqueOrThrow({ where: { id: personId } });
  await prisma.cleaningOccurrence.create({
    data: {
      semesterId: semester.id,
      taskType: CLEANING_TASK_TYPES.CHECKOUT,
      roomOrArea: "Shinrinken checkout",
      startDate: leavingDate,
      endDate: leavingDate,
      item: person.name,
      status: CLEANING_STATUSES.NOT_CHECKED,
      notes: JSON.stringify(emptyCheckoutNotes()),
      assignments: { create: [{ personId, position: 1 }] },
    },
  });
  revalidateOperationalModulePages();
  redirect("/checkout-procedures?created=1");
}

export async function updateCheckoutProcedureRecordAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const occurrenceId = integerValue(formData, "occurrenceId");
  const occurrence = await prisma.cleaningOccurrence.findUniqueOrThrow({
    where: { id: occurrenceId },
    include: { semester: true },
  });
  if (occurrence.semester.status !== SEMESTER_STATUSES.ACTIVE || occurrence.taskType !== CLEANING_TASK_TYPES.CHECKOUT) {
    throw new Error("Only active checkout procedure records can be edited here.");
  }
  const checklist = Object.fromEntries(CHECKOUT_ITEM_KEYS.map((key) => [key, formData.get(key) === "on"]));
  const notes = {
    ...parseCheckoutNotes(occurrence.notes),
    checklist,
    senseiConfirmed: formData.get("senseiConfirmed") === "on",
    notes: textValue(formData, "notes", 1200),
  };
  await prisma.cleaningOccurrence.update({
    where: { id: occurrenceId },
    data: {
      status: formData.get("checkStatus") === "on" ? CLEANING_STATUSES.COMPLETED : CLEANING_STATUSES.NOT_CHECKED,
      notes: JSON.stringify(notes),
    },
  });
  revalidateOperationalModulePages();
  redirect("/checkout-procedures?saved=1");
}

export async function deleteCheckoutProcedureRecordAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const occurrenceId = integerValue(formData, "occurrenceId");
  const occurrence = await prisma.cleaningOccurrence.findUniqueOrThrow({
    where: { id: occurrenceId },
  });
  if (occurrence.taskType !== CLEANING_TASK_TYPES.CHECKOUT) {
    throw new Error("Only checkout procedure records can be deleted here.");
  }
  await prisma.cleaningOccurrence.delete({ where: { id: occurrenceId } });
  revalidateOperationalModulePages();
  redirect("/checkout-procedures?deleted=1");
}

export async function initializeRoomCleaningOccurrencesAction() {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const semester = await prisma.semester.findFirstOrThrow({ where: { status: SEMESTER_STATUSES.ACTIVE } });
  let groups = await prisma.cleaningGroup.findMany({
    where: { semesterId: semester.id },
    include: { room: true },
    orderBy: { room: { code: "asc" } },
  });
  if (groups.length === 0) {
    const rooms = await prisma.room.findMany({
      where: { code: { not: "Common" } },
      orderBy: { code: "asc" },
    });
    await prisma.cleaningGroup.createMany({
      data: rooms.map((room) => ({ semesterId: semester.id, roomId: room.id })),
    });
    groups = await prisma.cleaningGroup.findMany({
      where: { semesterId: semester.id },
      include: { room: true },
      orderBy: { room: { code: "asc" } },
    });
  }

  let created = 0;
  for (let date = new Date(semester.startDate); date <= semester.endDate; date = addDays(date, 1)) {
    if (date.getUTCDay() !== 2 && date.getUTCDay() !== 5) continue;
    const dayLabel = date.getUTCDay() === 2 ? "Tuesday" : "Friday";
    for (const group of groups) {
      const existing = await prisma.cleaningOccurrence.findFirst({
        where: {
          semesterId: semester.id,
          taskType: CLEANING_TASK_TYPES.ROOM_CLEANING,
          roomOrArea: group.room.code,
          startDate: date,
        },
      });
      if (!existing) {
        await prisma.cleaningOccurrence.create({
          data: {
            semesterId: semester.id,
            taskType: CLEANING_TASK_TYPES.ROOM_CLEANING,
            roomOrArea: group.room.code,
            startDate: date,
            endDate: date,
            weekNumber: Math.floor((date.getTime() - semester.startDate.getTime()) / (7 * 86400000)) + 1,
            item: `${dayLabel} room cleaning`,
            status: CLEANING_STATUSES.NOT_CHECKED,
          },
        });
        created += 1;
      }
    }
  }
  revalidateOperationalModulePages();
  redirect(`/cleaning?roomInitialized=${created}`);
}

export async function initializeCardboardDutyAction() {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const semester = await prisma.semester.findFirstOrThrow({ where: { status: SEMESTER_STATUSES.ACTIVE } });
  let date = nextThursdayOnOrAfter(semester.startDate);
  let created = 0;
  while (date <= semester.endDate) {
    const existing = await prisma.cleaningOccurrence.findFirst({
      where: { semesterId: semester.id, taskType: CLEANING_TASK_TYPES.CARDBOARD, startDate: date },
    });
    if (!existing) {
      await prisma.cleaningOccurrence.create({
        data: {
          semesterId: semester.id,
          taskType: CLEANING_TASK_TYPES.CARDBOARD,
          roomOrArea: "All rooms",
          startDate: date,
          endDate: date,
          weekNumber: Math.floor((date.getTime() - semester.startDate.getTime()) / (7 * 86400000)) + 1,
          item: "Cardboard and shredded paper collection",
          status: CLEANING_STATUSES.NOT_CHECKED,
        },
      });
      created += 1;
    }
    date = addDays(date, 7);
  }
  revalidateOperationalModulePages();
  redirect(`/cardboard?initialized=${created}`);
}

export async function initializeWashBasinDutyAction() {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const semester = await prisma.semester.findFirstOrThrow({ where: { status: SEMESTER_STATUSES.ACTIVE } });
  let created = 0;
  for (let week = 1; ; week += 1) {
    const startDate = addDays(semester.startDate, (week - 1) * 7);
    if (startDate > semester.endDate) break;
    const endDate = new Date(Math.min(addDays(startDate, 6).getTime(), semester.endDate.getTime()));
    const existing = await prisma.cleaningOccurrence.findFirst({
      where: { semesterId: semester.id, taskType: CLEANING_TASK_TYPES.WASH_BASIN, weekNumber: week },
    });
    if (!existing) {
      await prisma.cleaningOccurrence.create({
        data: {
          semesterId: semester.id,
          taskType: CLEANING_TASK_TYPES.WASH_BASIN,
          roomOrArea: "808 and 809",
          startDate,
          endDate,
          weekNumber: week,
          item: "Wash basin management",
          status: CLEANING_STATUSES.NOT_CHECKED,
        },
      });
      created += 1;
    }
  }
  revalidateOperationalModulePages();
  redirect(`/wash-basin?initialized=${created}`);
}

export async function autoFillWashBasinAssignmentsAction() {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const semester = await prisma.semester.findFirstOrThrow({ where: { status: SEMESTER_STATUSES.ACTIVE } });
  const students = sortByNaturalName(await prisma.person.findMany({
    where: { active: true, roleType: { in: [...STUDENT_ROLE_TYPES] } },
    orderBy: { name: "asc" },
  }));
  if (students.length < 2) throw new Error("At least two active students are needed for wash basin assignment.");
  const records = await prisma.cleaningOccurrence.findMany({
    where: { semesterId: semester.id, taskType: CLEANING_TASK_TYPES.WASH_BASIN },
    orderBy: [{ weekNumber: "asc" }, { startDate: "asc" }],
  });
  await prisma.$transaction(async (transaction) => {
    for (const [index, record] of records.entries()) {
      const first = students[(index * 2) % students.length];
      const second = students[(index * 2 + 1) % students.length];
      await transaction.cleaningOccurrenceAssignment.deleteMany({ where: { occurrenceId: record.id } });
      await transaction.cleaningOccurrenceAssignment.createMany({
        data: [
          { occurrenceId: record.id, personId: first.id, position: 1 },
          { occurrenceId: record.id, personId: second.id, position: 2 },
        ],
      });
    }
  });
  revalidateOperationalModulePages();
  redirect("/wash-basin?autofilled=1");
}

export async function initializeFreezeDryerDutyAction() {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const semester = await prisma.semester.findFirstOrThrow({ where: { status: SEMESTER_STATUSES.ACTIVE } });
  let created = 0;
  for (let week = 1; ; week += 1) {
    const startDate = addDays(semester.startDate, (week - 1) * 7);
    if (startDate > semester.endDate) break;
    const endDate = new Date(Math.min(addDays(startDate, 6).getTime(), semester.endDate.getTime()));
    const item = freezeDryerTargetForWeek(week);
    const existing = await prisma.cleaningOccurrence.findFirst({
      where: { semesterId: semester.id, taskType: CLEANING_TASK_TYPES.FREEZE_DRYER, weekNumber: week },
    });
    if (!existing) {
      await prisma.cleaningOccurrence.create({
        data: {
          semesterId: semester.id,
          taskType: CLEANING_TASK_TYPES.FREEZE_DRYER,
          roomOrArea: "5-809",
          startDate,
          endDate,
          weekNumber: week,
          item,
          status: CLEANING_STATUSES.NOT_CHECKED,
        },
      });
      created += 1;
    } else if (existing.item !== item) {
      await prisma.cleaningOccurrence.update({
        where: { id: existing.id },
        data: { item },
      });
    }
  }
  revalidateOperationalModulePages();
  redirect(`/freeze-dryer?initialized=${created}`);
}

export async function updateFreezeDryerOccurrenceAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const occurrenceId = integerValue(formData, "occurrenceId");
  const occurrence = await prisma.cleaningOccurrence.findUniqueOrThrow({
    where: { id: occurrenceId },
    include: { semester: true },
  });
  if (occurrence.semester.status !== SEMESTER_STATUSES.ACTIVE || occurrence.taskType !== CLEANING_TASK_TYPES.FREEZE_DRYER) {
    throw new Error("Only active Freeze Dryer rows can be updated here.");
  }
  const oilIndex = allowedValue(
    formData,
    "oilIndex",
    FREEZE_DRYER_OIL_INDEX_OPTIONS.map((option) => option.value),
  );
  await prisma.cleaningOccurrence.update({
    where: { id: occurrenceId },
    data: {
      status: allowedValue(formData, "status", Object.values(CLEANING_STATUSES)),
      item: freezeDryerTargetForWeek(occurrence.weekNumber),
      notes: JSON.stringify({
        oilIndex,
        notes: textValue(formData, "notes", 1200),
      }),
    },
  });
  revalidateOperationalModulePages();
  redirect("/freeze-dryer?saved=1");
}

export async function saveWorkbookModuleRowAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const settingKey = allowedValue(formData, "settingKey", Object.values(WORKBOOK_MODULE_SETTING_KEYS));
  const rowKey = textValue(formData, "rowKey", 120);
  if (!rowKey) throw new Error("Missing row key.");
  const maxPeople = Math.min(Math.max(Number(formData.get("maxPeople") || 3), 1), 3);
  const personIds = Array.from({ length: maxPeople }, (_, index) =>
    optionalIntegerValue(formData, `person${index + 1}Id`),
  ).filter((personId): personId is number => personId !== null);
  if (new Set(personIds).size !== personIds.length) throw new Error("Choose different people.");
  const allowedRoleTypes = settingKey === WORKBOOK_MODULE_SETTING_KEYS.ORDERING_AREAS
    ? (["staff", "supervisor"] as const)
    : settingKey === WORKBOOK_MODULE_SETTING_KEYS.NMR_SYSTEM_RESPONSIBLES
      ? PERSON_ROLE_TYPES
      : GENERAL_DUTY_ROLE_TYPES;
  await ensurePeopleHaveRoleTypes(
    personIds,
    allowedRoleTypes,
    settingKey === WORKBOOK_MODULE_SETTING_KEYS.ORDERING_AREAS
      ? "Only active staff and supervisors can be ordering contacts."
      : settingKey === WORKBOOK_MODULE_SETTING_KEYS.NMR_SYSTEM_RESPONSIBLES
        ? "Only active people can be NMR responsible contacts."
      : "Only active duty-eligible members can be assigned here.",
  );

  const existing = await prisma.appSetting.findUnique({ where: { key: settingKey } });
  const rows = parseWorkbookModuleRows(existing?.value ?? null);
  rows[rowKey] = {
    personIds,
    notes: textValue(formData, "notes", 1200),
  };
  await prisma.appSetting.upsert({
    where: { key: settingKey },
    create: { key: settingKey, value: JSON.stringify(rows) },
    update: { value: JSON.stringify(rows) },
  });
  revalidateWorkbookModulePages();
  redirect(`${workbookModuleReturnPath(formData)}?saved=1`);
}

export async function saveNmrSampleCountsAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const counts: Record<string, number> = {};
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("sampleCount-")) continue;
    const personId = Number(key.replace("sampleCount-", ""));
    const countText = String(value ?? "").trim();
    const count = countText ? Number(countText) : 0;
    if (!Number.isInteger(personId) || personId < 1 || !Number.isInteger(count) || count < 0) {
      throw new Error("Sample counts must be whole numbers of 0 or higher.");
    }
    counts[String(personId)] = count;
  }
  await prisma.appSetting.upsert({
    where: { key: WORKBOOK_MODULE_SETTING_KEYS.NMR_SAMPLE_COUNTS },
    create: { key: WORKBOOK_MODULE_SETTING_KEYS.NMR_SAMPLE_COUNTS, value: JSON.stringify(counts) },
    update: { value: JSON.stringify(counts) },
  });
  revalidateWorkbookModulePages();
  redirect("/nmr-system?samplesSaved=1");
}

async function saveNmrRequestEntries(entries: ReturnType<typeof parseNmrRequestEntries>) {
  await prisma.appSetting.upsert({
    where: { key: WORKBOOK_MODULE_SETTING_KEYS.NMR_REQUEST_ENTRIES },
    create: { key: WORKBOOK_MODULE_SETTING_KEYS.NMR_REQUEST_ENTRIES, value: JSON.stringify(entries) },
    update: { value: JSON.stringify(entries) },
  });
}

export async function createNmrRequestEntryAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const requestDate = optionalDateValue(formData, "requestDate");
  if (!requestDate) throw new Error("Request date is required.");
  const systemKey = allowedValue(formData, "systemKey", NMR_SYSTEMS.map((system) => system.key));
  const personId = integerValue(formData, "personId");
  await ensurePeopleHaveRoleTypes(
    [personId],
    PERSON_ROLE_TYPES,
    "Only active people can be selected as NMR request users.",
  );
  const existing = await prisma.appSetting.findUnique({
    where: { key: WORKBOOK_MODULE_SETTING_KEYS.NMR_REQUEST_ENTRIES },
  });
  const entries = parseNmrRequestEntries(existing?.value ?? null);
  entries.push({
    id: randomUUID(),
    requestDate: dateKey(requestDate),
    systemKey,
    personId,
    sampleNo: textValue(formData, "sampleNo", 40),
    weightMg: textValue(formData, "weightMg", 40),
    nmrType: textValue(formData, "nmrType", 80),
    result: textValue(formData, "result", 160),
    notes: textValue(formData, "notes", 500),
    status: NMR_REQUEST_STATUSES.PENDING,
    completedAt: "",
  });
  await saveNmrRequestEntries(entries);
  revalidateWorkbookModulePages();
  redirect("/nmr-system?requestSaved=1");
}

export async function updateNmrRequestEntryAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const entryId = textValue(formData, "entryId", 80);
  const requestDate = optionalDateValue(formData, "requestDate");
  if (!entryId || !requestDate) throw new Error("Missing NMR request entry.");
  const systemKey = allowedValue(formData, "systemKey", NMR_SYSTEMS.map((system) => system.key));
  const personId = integerValue(formData, "personId");
  await ensurePeopleHaveRoleTypes(
    [personId],
    PERSON_ROLE_TYPES,
    "Only active people can be selected as NMR request users.",
  );
  const existing = await prisma.appSetting.findUniqueOrThrow({
    where: { key: WORKBOOK_MODULE_SETTING_KEYS.NMR_REQUEST_ENTRIES },
  });
  const entries = parseNmrRequestEntries(existing.value);
  const nextEntries = entries.map((entry) =>
    entry.id === entryId
      ? {
          ...entry,
          requestDate: dateKey(requestDate),
          systemKey,
          personId,
          sampleNo: textValue(formData, "sampleNo", 40),
          weightMg: textValue(formData, "weightMg", 40),
          nmrType: textValue(formData, "nmrType", 80),
          result: textValue(formData, "result", 160),
          notes: textValue(formData, "notes", 500),
        }
      : entry,
  );
  await saveNmrRequestEntries(nextEntries);
  revalidateWorkbookModulePages();
  redirect("/nmr-system?requestSaved=1");
}

export async function completeNmrRequestEntryAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const entryId = textValue(formData, "entryId", 80);
  const existing = await prisma.appSetting.findUniqueOrThrow({
    where: { key: WORKBOOK_MODULE_SETTING_KEYS.NMR_REQUEST_ENTRIES },
  });
  const entries = parseNmrRequestEntries(existing.value);
  const completedAt = new Date().toISOString();
  const nextEntries = entries.map((entry) =>
    entry.id === entryId
      ? {
          ...entry,
          status: NMR_REQUEST_STATUSES.COMPLETED,
          completedAt,
          result: entry.result || "Completed",
        }
      : entry,
  );
  await saveNmrRequestEntries(nextEntries);
  revalidateWorkbookModulePages();
  redirect("/nmr-system?requestCompleted=1");
}

export async function deleteNmrRequestEntryAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const entryId = textValue(formData, "entryId", 80);
  const existing = await prisma.appSetting.findUnique({
    where: { key: WORKBOOK_MODULE_SETTING_KEYS.NMR_REQUEST_ENTRIES },
  });
  const entries = parseNmrRequestEntries(existing?.value ?? null).filter((entry) => entry.id !== entryId);
  await saveNmrRequestEntries(entries);
  revalidateWorkbookModulePages();
  redirect("/nmr-system?requestDeleted=1");
}

export async function createDeepCleaningEventAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const semester = await prisma.semester.findFirstOrThrow({ where: { status: SEMESTER_STATUSES.ACTIVE } });
  const cleaningDate = optionalDateValue(formData, "cleaningDate");
  if (!cleaningDate) throw new Error("Cleaning date is required.");
  const supervisorIds = [1, 2, 3, 4]
    .map((position) => optionalIntegerValue(formData, `person${position}Id`))
    .filter((personId): personId is number => personId !== null);
  if (new Set(supervisorIds).size !== supervisorIds.length) {
    throw new Error("Choose different supervisors/coordinators.");
  }
  await ensurePeopleHaveRoleTypes(
    supervisorIds,
    PERSON_ROLE_TYPES,
    "Only active people can supervise or coordinate deep cleaning.",
  );
  await prisma.cleaningOccurrence.create({
    data: {
      semesterId: semester.id,
      taskType: CLEANING_TASK_TYPES.DEEP_CLEANING,
      roomOrArea: "Lab-wide",
      startDate: cleaningDate,
      endDate: cleaningDate,
      item: textValue(formData, "title", 160) || "Deep cleaning",
      status: CLEANING_STATUSES.NOT_CHECKED,
      notes: textValue(formData, "notes", 1200) || null,
      assignments: supervisorIds.length
        ? { create: supervisorIds.map((personId, index) => ({ personId, position: index + 1 })) }
        : undefined,
    },
  });
  revalidateOperationalModulePages();
  redirect("/deep-cleaning?created=1");
}

export async function saveOperationalCleaningAssignmentsAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const occurrenceId = integerValue(formData, "occurrenceId");
  const returnTo = operationalReturnPath(formData, "/cleaning");
  const occurrence = await prisma.cleaningOccurrence.findUniqueOrThrow({
    where: { id: occurrenceId },
    include: { semester: true },
  });
  if (occurrence.semester.status !== SEMESTER_STATUSES.ACTIVE) {
    throw new Error("Only active-semester records can be assigned.");
  }
  const maxPeople = occurrence.taskType === CLEANING_TASK_TYPES.DEEP_CLEANING ? 4 : 2;
  const personIds = Array.from({ length: maxPeople }, (_, index) =>
    optionalIntegerValue(formData, `person${index + 1}Id`),
  ).filter((personId): personId is number => personId !== null);
  if (new Set(personIds).size !== personIds.length) throw new Error("Choose different people.");

  const allowedRoleTypes = occurrence.taskType === CLEANING_TASK_TYPES.DEEP_CLEANING
    ? PERSON_ROLE_TYPES
    : occurrence.taskType === CLEANING_TASK_TYPES.CARDBOARD || occurrence.taskType === CLEANING_TASK_TYPES.WASH_BASIN
      ? STUDENT_ROLE_TYPES
      : GENERAL_DUTY_ROLE_TYPES;
  await ensurePeopleHaveRoleTypes(
    personIds,
    allowedRoleTypes,
    occurrence.taskType === CLEANING_TASK_TYPES.DEEP_CLEANING
      ? "Only active people can supervise or coordinate deep cleaning."
      : "Only active students can be assigned to this duty.",
  );
  await prisma.$transaction(async (transaction) => {
    await transaction.cleaningOccurrenceAssignment.deleteMany({ where: { occurrenceId } });
    if (personIds.length) {
      await transaction.cleaningOccurrenceAssignment.createMany({
        data: personIds.map((personId, index) => ({ occurrenceId, personId, position: index + 1 })),
      });
    }
    if (occurrence.taskType === CLEANING_TASK_TYPES.DEEP_CLEANING) {
      const cleaningDate = optionalDateValue(formData, "cleaningDate");
      await transaction.cleaningOccurrence.update({
        where: { id: occurrenceId },
        data: {
          startDate: cleaningDate ?? occurrence.startDate,
          endDate: cleaningDate ?? occurrence.endDate,
          item: textValue(formData, "title", 160) || occurrence.item,
          notes: textValue(formData, "notes", 1200) || null,
        },
      });
    }
  });
  revalidateOperationalModulePages();
  redirect(`${returnTo}?saved=1`);
}

export async function updateCleaningOccurrenceAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const occurrenceId = integerValue(formData, "occurrenceId");
  const status = allowedValue(formData, "status", Object.values(CLEANING_STATUSES));
  const notes = textValue(formData, "notes");
  const returnTo = operationalReturnPath(formData, "/cleaning");
  await prisma.cleaningOccurrence.update({
    where: { id: occurrenceId },
    data: { status, notes: formData.has("notes") ? notes || null : undefined },
  });
  revalidateOperationalModulePages();
  if (returnTo !== "/cleaning") redirect(`${returnTo}?saved=1`);
}

export async function saveCleaningOccurrenceAssignmentsAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const occurrenceId = integerValue(formData, "occurrenceId");
  const occurrence = await prisma.cleaningOccurrence.findUniqueOrThrow({
    where: { id: occurrenceId },
    include: { semester: true },
  });
  if (occurrence.semester.status !== SEMESTER_STATUSES.ACTIVE) {
    throw new Error("Only active-semester cleaning occurrences can be assigned.");
  }
  const personIds = [optionalIntegerValue(formData, "person1Id"), optionalIntegerValue(formData, "person2Id")]
    .filter((personId): personId is number => personId !== null);
  if (new Set(personIds).size !== personIds.length) throw new Error("Choose two different people for cleaning.");
  await ensurePeopleHaveRoleTypes(
    personIds,
    GENERAL_DUTY_ROLE_TYPES,
    "Only active duty-eligible members can be assigned to 813 cleaning.",
  );
  await prisma.$transaction(async (transaction) => {
    await transaction.cleaningOccurrenceAssignment.deleteMany({ where: { occurrenceId } });
    if (personIds.length) {
      await transaction.cleaningOccurrenceAssignment.createMany({
        data: personIds.map((personId, index) => ({ occurrenceId, personId, position: index + 1 })),
      });
    }
  });
  revalidatePath("/cleaning");
}

export async function saveCleaningGroupAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const groupId = integerValue(formData, "groupId");
  const viewDate = String(formData.get("viewDate") ?? "").match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ?? "";
  const group = await prisma.cleaningGroup.findUniqueOrThrow({
    where: { id: groupId },
    include: { semester: true },
  });
  if (group.semester.status !== SEMESTER_STATUSES.ACTIVE) {
    throw new Error("Only the active semester cleaning groups can be edited.");
  }
  const personIds = Array.from({ length: 6 }, (_, index) =>
    optionalIntegerValue(formData, `person${index + 1}Id`),
  ).filter((personId): personId is number => personId !== null);
  if (new Set(personIds).size !== personIds.length) {
    throw new Error("Choose different people for each cleaning group position.");
  }
  await ensurePeopleHaveRoleTypes(
    personIds,
    ROOM_CLEANING_ROLE_TYPES,
    "Only active room-cleaning-eligible members can be added to cleaning groups.",
  );
  await prisma.$transaction(async (transaction) => {
    await transaction.cleaningGroupMember.deleteMany({ where: { groupId } });
    if (personIds.length) {
      await transaction.cleaningGroupMember.createMany({
        data: personIds.map((personId) => ({ groupId, personId })),
      });
    }
  });
  revalidatePath("/cleaning");
  redirect(`/cleaning?groupSaved=1${viewDate ? `&date=${viewDate}` : ""}`);
}

export async function initializeComplianceRecordsAction(formData?: FormData) {
  await requireAppRole(["ADMIN"]);
  const returnTo = formData ? complianceReturnPath(formData) : "/compliance";
  const semester = await prisma.semester.findFirstOrThrow({
    where: { status: SEMESTER_STATUSES.ACTIVE },
  });
  const [modules, students] = await Promise.all([
    prisma.complianceModule.findMany(),
    prisma.person.findMany({
      where: {
        active: true,
        roleType: { in: [...STUDENT_ROLE_TYPES] },
      },
    }),
  ]);
  await prisma.$transaction(
    modules.flatMap((module) =>
      students.map((student) =>
        prisma.complianceRecord.upsert({
          where: {
            semesterId_moduleId_personId: {
              semesterId: semester.id,
              moduleId: module.id,
              personId: student.id,
            },
          },
          create: {
            semesterId: semester.id,
            moduleId: module.id,
            personId: student.id,
            status: COMPLIANCE_STATUSES.NOT_STARTED,
          },
          update: {},
        }),
      ),
    ),
  );
  revalidateCompliancePages();
  redirect(`${returnTo}?initialized=1`);
}

export async function updateComplianceOwnerAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const returnTo = complianceReturnPath(formData);
  const moduleId = integerValue(formData, "moduleId");
  const personInChargeId = optionalIntegerValue(formData, "personInChargeId");
  if (personInChargeId) {
    await ensurePeopleHaveRoleTypes(
      [personInChargeId],
      GENERAL_DUTY_ROLE_TYPES,
      "Only active duty-eligible members can own a compliance module.",
    );
  }
  await prisma.complianceModule.update({
    where: { id: moduleId },
    data: { personInChargeId },
  });
  revalidateCompliancePages();
  redirect(returnTo);
}

export async function updateComplianceRecordAction(formData: FormData) {
  const profile = await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const returnTo = complianceReturnPath(formData);
  const recordId = integerValue(formData, "recordId");
  const status = allowedValue(formData, "status", Object.values(COMPLIANCE_STATUSES));
  const notes = serializeComplianceDetails({
    notes: textValue(formData, "notes", 1000),
    evidenceNote: textValue(formData, "evidenceNote", 500),
    submissionDate: textValue(formData, "submissionDate", 10),
    returnDate: textValue(formData, "returnDate", 10),
  });
  await prisma.complianceRecord.update({
    where: { id: recordId },
    data: {
      status,
      notes,
      checkedById: profile.personId,
      checkedAt: new Date(),
    },
  });
  revalidateCompliancePages();
  redirect(returnTo);
}

export async function completeComplianceRecordAction(formData: FormData) {
  const profile = await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const returnTo = complianceReturnPath(formData);
  const recordId = integerValue(formData, "recordId");
  await prisma.complianceRecord.update({
    where: { id: recordId },
    data: {
      status: COMPLIANCE_STATUSES.COMPLETED,
      checkedById: profile.personId,
      checkedAt: new Date(),
    },
  });
  revalidateCompliancePages();
  redirect(returnTo);
}

export async function updateWasteDisposalAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const recordId = integerValue(formData, "recordId");
  const record = await prisma.wasteDisposalRecord.findUniqueOrThrow({
    where: { id: recordId },
    include: { semester: true },
  });
  if (record.semester.status !== SEMESTER_STATUSES.ACTIVE) {
    throw new Error("Only records in the active semester can be edited.");
  }
  const normalWasteCans = optionalCountValue(formData, "normalWasteCans");
  const halogenWasteCans = optionalCountValue(formData, "halogenWasteCans");
  const supervisorId = optionalIntegerValue(formData, "supervisorId");
  const assignedIds = [optionalIntegerValue(formData, "person1Id"), optionalIntegerValue(formData, "person2Id")]
    .filter((personId): personId is number => personId !== null);
  if (new Set(assignedIds).size !== assignedIds.length) {
    throw new Error("Choose different assigned people for waste disposal.");
  }
  await ensurePeopleHaveRoleTypes(
    assignedIds,
    GENERAL_DUTY_ROLE_TYPES,
    "Only active duty-eligible members can be assigned to waste disposal.",
  );
  if (supervisorId) {
    await prisma.person.findFirstOrThrow({ where: { id: supervisorId, active: true, roleType: "supervisor" } });
  }
  await prisma.$transaction(async (transaction) => {
    await transaction.wasteDisposalRecord.update({
      where: { id: recordId },
      data: {
        disposalDate: optionalDateValue(formData, "disposalDate"),
        disposalTime: textValue(formData, "disposalTime", 20) || null,
        documentSubmissionDeadline: optionalDateValue(formData, "documentSubmissionDeadline"),
        normalWasteCans,
        halogenWasteCans,
        totalCans: (normalWasteCans ?? 0) + (halogenWasteCans ?? 0),
        status: allowedValue(formData, "status", Object.values(WASTE_STATUSES)),
        supervisorId,
        notes: textValue(formData, "notes") || null,
      },
    });
    await transaction.wasteDisposalAssignment.deleteMany({ where: { recordId } });
    if (assignedIds.length) {
      await transaction.wasteDisposalAssignment.createMany({
        data: assignedIds.map((personId, index) => ({ recordId, personId, position: index + 1 })),
      });
    }
  });
  revalidatePath("/waste-disposal");
  redirect("/waste-disposal?saved=1");
}

export async function confirmWasteDisposalAction(formData: FormData) {
  const profile = await requireAppRole(["ADMIN", "SUPERVISOR"]);
  const recordId = integerValue(formData, "recordId");
  const confirmation = allowedValue(
    formData,
    "supervisorConfirmationStatus",
    Object.values(SUPERVISOR_CONFIRMATION_STATUSES),
  );
  await prisma.wasteDisposalRecord.update({
    where: { id: recordId },
    data: {
      supervisorConfirmationStatus: confirmation,
      supervisorId: profile.appRole === "SUPERVISOR" ? profile.personId : undefined,
    },
  });
  revalidatePath("/waste-disposal");
}

export async function createSafetyScheduleAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const viewDate = String(formData.get("viewDate") ?? "").match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ?? "";
  const semester = await prisma.semester.findFirstOrThrow({
    where: { status: SEMESTER_STATUSES.ACTIVE },
  });
  const date = optionalDateValue(formData, "date");
  if (!date) throw new Error("A schedule date is required.");
  const assignedPersonId = integerValue(formData, "assignedPersonId");
  await ensurePeopleHaveRoleTypes(
    [assignedPersonId],
    GENERAL_DUTY_ROLE_TYPES,
    "Only active duty-eligible members can be assigned to safety guide or patrol.",
  );
  const day = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(date);
  await prisma.safetySchedule.create({
    data: {
      semesterId: semester.id,
      date,
      day,
      type: allowedValue(formData, "type", ["SAFETY_GUIDE", "PATROL"]),
      topic: textValue(formData, "topic", 200) || null,
      status: SAFETY_STATUSES.SCHEDULED,
      notes: textValue(formData, "notes") || null,
      assignments: { create: [{ personId: assignedPersonId, position: 1 }] },
    },
  });
  revalidatePath("/safety");
  redirect(`/safety?created=1${viewDate ? `&date=${viewDate}` : ""}`);
}

export async function updateSafetyScheduleAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const scheduleId = integerValue(formData, "scheduleId");
  const status = allowedValue(formData, "status", Object.values(SAFETY_STATUSES));
  await prisma.safetySchedule.update({
    where: { id: scheduleId },
    data: { status, notes: formData.has("notes") ? textValue(formData, "notes") || null : undefined },
  });
  revalidatePath("/safety");
}

export async function updateSafetyPlanAction(formData: FormData) {
  await requireAppRole(["ADMIN", "MORNING_HOLDER"]);
  const scheduleId = integerValue(formData, "scheduleId");
  const viewDate = String(formData.get("viewDate") ?? "").match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ?? "";
  const returnView = formData.get("returnView") === "all" ? "&view=all" : "";
  const schedule = await prisma.safetySchedule.findUniqueOrThrow({
    where: { id: scheduleId },
    include: { semester: true },
  });
  if (schedule.semester.status !== SEMESTER_STATUSES.ACTIVE) {
    throw new Error("Only active-semester safety schedule entries can be edited.");
  }
  const date = optionalDateValue(formData, "date");
  if (!date) throw new Error("A schedule date is required.");
  const assignedPersonId = integerValue(formData, "assignedPersonId");
  await ensurePeopleHaveRoleTypes(
    [assignedPersonId],
    GENERAL_DUTY_ROLE_TYPES,
    "Only active duty-eligible members can be assigned to safety guide or patrol.",
  );
  const day = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(date);
  await prisma.$transaction([
    prisma.safetySchedule.update({
      where: { id: scheduleId },
      data: {
        date,
        day,
        type: allowedValue(formData, "type", ["SAFETY_GUIDE", "PATROL"]),
        topic: textValue(formData, "topic", 200) || null,
      },
    }),
    prisma.safetyAssignment.deleteMany({ where: { scheduleId } }),
    prisma.safetyAssignment.create({ data: { scheduleId, personId: assignedPersonId, position: 1 } }),
  ]);
  revalidatePath("/safety");
  revalidatePath("/morning-meeting");
  redirect(`/safety?planSaved=1${viewDate ? `&date=${viewDate}` : ""}${returnView}`);
}

export async function createInventoryColumnAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const inventoryType = allowedValue(formData, "inventoryType", ["ANALYTICAL", "PREPARATIVE"]);
  await prisma.inventoryColumn.create({
    data: {
      inventoryType,
      maker: textValue(formData, "maker", 150) || null,
      particleSize: textValue(formData, "particleSize", 80) || null,
      diameterLength: textValue(formData, "diameterLength", 80) || null,
      serialNumber: textValue(formData, "serialNumber", 100) || null,
      lotNumber: textValue(formData, "lotNumber", 100) || null,
      columnName: textValue(formData, "columnName", 250) || null,
      confirmationDate: optionalDateValue(formData, "confirmationDate"),
    },
  });
  revalidatePath("/inventory");
  redirect("/inventory?created=1");
}

export async function updateInventoryColumnAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const columnId = integerValue(formData, "columnId");
  await prisma.inventoryColumn.update({
    where: { id: columnId },
    data: {
      inventoryType: allowedValue(formData, "inventoryType", ["ANALYTICAL", "PREPARATIVE"]),
      maker: textValue(formData, "maker", 150) || null,
      particleSize: textValue(formData, "particleSize", 80) || null,
      diameterLength: textValue(formData, "diameterLength", 80) || null,
      serialNumber: textValue(formData, "serialNumber", 100) || null,
      lotNumber: textValue(formData, "lotNumber", 100) || null,
      columnName: textValue(formData, "columnName", 250) || null,
      confirmationDate: optionalDateValue(formData, "confirmationDate"),
    },
  });
  revalidatePath("/inventory");
  redirect(`/inventory?columnId=${columnId}&saved=1`);
}

export async function updateGuidanceLibraryItemAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const itemId = integerValue(formData, "itemId");
  const returnTo = safeReturnPath(formData);
  const uploadedLink = await saveGuidanceUpload(formData);
  await prisma.guidanceLibraryItem.update({
    where: { id: itemId },
    data: {
      title: textValue(formData, "title", 160) || undefined,
      category: textValue(formData, "category", 80) || undefined,
      link: uploadedLink ?? (textValue(formData, "link", 500) || null),
      notes: textValue(formData, "notes", 1000) || null,
    },
  });
  revalidatePath("/library");
  revalidatePath("/workbook-modules/checkout-procedures");
  redirect(`${returnTo}?saved=1`);
}

export async function createGuidanceLibraryItemAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const returnTo = safeReturnPath(formData);
  const title = textValue(formData, "title", 160);
  if (!title) {
    throw new Error("Please enter a resource name.");
  }
  const uploadedLink = await saveGuidanceUpload(formData);

  await prisma.guidanceLibraryItem.create({
    data: {
      title,
      category: textValue(formData, "category", 80) || "General guidance",
      link: uploadedLink ?? (textValue(formData, "link", 500) || null),
      notes: textValue(formData, "notes", 1000) || null,
    },
  });
  revalidatePath("/library");
  revalidatePath("/workbook-modules/checkout-procedures");
  redirect(`${returnTo}?created=1`);
}

export async function deleteGuidanceLibraryItemAction(formData: FormData) {
  await requireAppRole(["ADMIN"]);
  const itemId = integerValue(formData, "itemId");
  const returnTo = safeReturnPath(formData);
  await prisma.guidanceLibraryItem.delete({ where: { id: itemId } });
  revalidatePath("/library");
  revalidatePath("/workbook-modules/checkout-procedures");
  redirect(`${returnTo}?deleted=1`);
}

export async function createLocalBackupAction() {
  await requireAppRole(["ADMIN"]);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const fileName = `morning-meeting-${stamp}.db`;
  const backupFolder = path.join(process.cwd(), "backups");
  await mkdir(backupFolder, { recursive: true });
  const backupPath = path.join(backupFolder, fileName).replace(/'/g, "''");

  // VACUUM INTO creates a consistent SQLite snapshot while the app is open.
  await prisma.$executeRawUnsafe(`VACUUM INTO '${backupPath}'`);
  await prisma.backupLog.create({
    data: {
      fileName,
      backupType: "SQLITE_SNAPSHOT",
      notes: "Created from the admin page and stored locally only.",
    },
  });
  revalidatePath("/admin");
}

export async function clearActiveSemesterAssignmentsAction() {
  await requireAppRole(["ADMIN"]);
  const semester = await prisma.semester.findFirstOrThrow({
    where: { status: SEMESTER_STATUSES.ACTIVE },
    select: { id: true, name: true },
  });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const fileName = `pre-assignment-reset-${stamp}.db`;
  const backupFolder = path.join(process.cwd(), "backups");
  const backupPath = path.join(backupFolder, fileName).replace(/'/g, "''");
  await mkdir(backupFolder, { recursive: true });
  await prisma.$executeRawUnsafe(`VACUUM INTO '${backupPath}'`);
  await prisma.backupLog.create({
    data: {
      fileName,
      backupType: "PRE_ASSIGNMENT_RESET",
      notes: `Automatic backup before clearing assignment memory for ${semester.name}.`,
    },
  });

  await prisma.$transaction(async (transaction) => {
    await transaction.roleAssignment.deleteMany({ where: { semesterId: semester.id } });
    await transaction.dutyAssignment.deleteMany({ where: { occurrence: { semesterId: semester.id } } });
    await transaction.dutyCount.deleteMany({ where: { semesterId: semester.id } });
    await transaction.taskOccurrence.deleteMany({
      where: { semesterId: semester.id, template: { category: EXTRA_MODULE_CATEGORY } },
    });
    await transaction.taskOccurrence.updateMany({
      where: { semesterId: semester.id, template: { category: "DAILY_DUTY" } },
      data: { status: DAILY_DUTY_STATUSES.PENDING, checkedById: null, checkedDate: null, notes: null },
    });
    await transaction.taskOccurrence.updateMany({
      where: { semesterId: semester.id, template: { category: "SPECIALIST_INSTRUMENT" } },
      data: { status: CLEANING_STATUSES.NOT_CHECKED, checkedById: null, checkedDate: null, notes: null },
    });
    await transaction.equipmentCheckAssignment.deleteMany({ where: { occurrence: { semesterId: semester.id } } });
    await transaction.equipmentCheckOccurrence.updateMany({
      where: { semesterId: semester.id },
      data: { status: EQUIPMENT_STATUSES.NOT_CHECKED, checkedById: null, checkedAt: null, notes: null },
    });
    await transaction.pipetteCheckSchedule.updateMany({ data: { assignedPersonId: null } });
    await transaction.pipetteCheckOccurrence.updateMany({
      where: { semesterId: semester.id },
      data: {
        assignedPersonId: null,
        checkedById: null,
        checkedAt: null,
        notes: null,
        status: PIPETTE_STATUSES.IN_PROGRESS,
      },
    });
    await transaction.cleaningGroupMember.deleteMany({ where: { group: { semesterId: semester.id } } });
    await transaction.cleaningOccurrenceAssignment.deleteMany({ where: { occurrence: { semesterId: semester.id } } });
    await transaction.cleaningOccurrence.updateMany({
      where: { semesterId: semester.id },
      data: { status: CLEANING_STATUSES.NOT_CHECKED, notes: null },
    });
    await transaction.complianceModule.updateMany({ data: { personInChargeId: null } });
    await transaction.complianceRecord.updateMany({
      where: { semesterId: semester.id },
      data: { status: COMPLIANCE_STATUSES.NOT_STARTED, checkedById: null, checkedAt: null, notes: null },
    });
    await transaction.wasteDisposalAssignment.deleteMany({ where: { record: { semesterId: semester.id } } });
    await transaction.wasteDisposalRecord.updateMany({
      where: { semesterId: semester.id },
      data: {
        status: WASTE_STATUSES.NOT_SCHEDULED,
        supervisorConfirmationStatus: SUPERVISOR_CONFIRMATION_STATUSES.PENDING,
        supervisorId: null,
        notes: null,
      },
    });
    await transaction.safetyAssignment.deleteMany({ where: { schedule: { semesterId: semester.id } } });
    await transaction.safetySchedule.updateMany({
      where: { semesterId: semester.id },
      data: { status: SAFETY_STATUSES.SCHEDULED, notes: null },
    });
    await transaction.appSetting.deleteMany({
      where: {
        key: {
          in: [
            WORKBOOK_MODULE_SETTING_KEYS.NMR_REQUEST_DAYS,
            WORKBOOK_MODULE_SETTING_KEYS.NMR_SYSTEM_RESPONSIBLES,
            WORKBOOK_MODULE_SETTING_KEYS.NMR_REQUEST_ENTRIES,
            WORKBOOK_MODULE_SETTING_KEYS.NMR_SAMPLE_COUNTS,
            WORKBOOK_MODULE_SETTING_KEYS.HPLC_MACHINES,
            WORKBOOK_MODULE_SETTING_KEYS.ORDERING_AREAS,
          ],
        },
      },
    });
  });

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/readiness");
  revalidatePath("/roles");
  revalidatePath("/daily-duties");
  revalidatePath("/equipment-checks");
  revalidatePath("/pipettes");
  revalidatePath("/cleaning");
  revalidatePath("/compliance");
  revalidatePath("/waste-disposal");
  revalidatePath("/safety");
  revalidatePath("/instruments");
  revalidateWorkbookModulePages();
  redirect("/admin?assignmentReset=1");
}
