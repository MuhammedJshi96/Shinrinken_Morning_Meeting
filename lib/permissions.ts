import { getCurrentProfile } from "@/lib/local-session";

export type AppRole = "ADMIN" | "MORNING_HOLDER" | "SUPERVISOR" | "MEMBER";

export async function requireAppRole(roles: AppRole[]) {
  const profile = await getCurrentProfile();
  if (!profile || !roles.includes(profile.appRole as AppRole)) {
    throw new Error("Your current local access role is not allowed to perform that action.");
  }
  return profile;
}

export function isEditor(role?: string | null) {
  return role === "ADMIN" || role === "MORNING_HOLDER";
}
