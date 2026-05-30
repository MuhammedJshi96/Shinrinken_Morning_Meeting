export const STUDENT_ROLE_TYPES = [
  "master_student",
  "phd_student",
  "research_student",
  "bachelor_student",
] as const;

export const PERSON_ROLE_TYPES = [
  ...STUDENT_ROLE_TYPES,
  "postdoc",
  "staff",
  "secretary",
  "supervisor",
  "admin",
] as const;

export const ADMIN_ACCESS_ROLE_TYPES = ["staff", "supervisor"] as const;

// Host mode is for day-to-day coordination. Postdocs are treated as operational
// lab members here, but they are not treated as students for daily duty rotation.
export const HOST_ACCESS_ROLE_TYPES = [
  ...STUDENT_ROLE_TYPES,
  "postdoc",
  "staff",
] as const;

export const DAILY_DUTY_ROLE_TYPES = STUDENT_ROLE_TYPES;

export const GENERAL_DUTY_ROLE_TYPES = [
  ...STUDENT_ROLE_TYPES,
  "postdoc",
  "staff",
] as const;

export const ROOM_CLEANING_ROLE_TYPES = [
  ...GENERAL_DUTY_ROLE_TYPES,
  "secretary",
] as const;

export const roleTypeLabels: Record<string, string> = {
  master_student: "Master",
  phd_student: "PhD",
  research_student: "Research",
  bachelor_student: "Bachelor 4th year",
  postdoc: "Postdoc",
  staff: "Staff",
  secretary: "Secretary",
  supervisor: "Supervisor",
  admin: "Local admin profile",
};

export function labelForRoleType(roleType: string) {
  return roleTypeLabels[roleType] ?? roleType.replaceAll("_", " ");
}

export function isStudentRoleType(roleType: string) {
  return (STUDENT_ROLE_TYPES as readonly string[]).includes(roleType);
}
