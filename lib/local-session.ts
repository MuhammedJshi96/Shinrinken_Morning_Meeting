import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { ADMIN_ACCESS_ROLE_TYPES, HOST_ACCESS_ROLE_TYPES, STUDENT_ROLE_TYPES } from "@/lib/person-rules";

const PROFILE_COOKIE = "morning_meeting_profile";

function profileIsStillAllowed(profile: {
  appRole: string;
  person: { active: boolean; roleType: string } | null;
}) {
  if (!profile.person?.active) return false;
  if (profile.appRole === "ADMIN") {
    return (ADMIN_ACCESS_ROLE_TYPES as readonly string[]).includes(profile.person.roleType);
  }
  if (profile.appRole === "MORNING_HOLDER") {
    return (HOST_ACCESS_ROLE_TYPES as readonly string[]).includes(profile.person.roleType);
  }
  if (profile.appRole === "MEMBER") {
    return (STUDENT_ROLE_TYPES as readonly string[]).includes(profile.person.roleType);
  }
  if (profile.appRole === "SUPERVISOR") {
    return profile.person.roleType === "supervisor";
  }
  return false;
}

export async function getCurrentProfile() {
  const store = await cookies();
  const selected = Number(store.get(PROFILE_COOKIE)?.value);
  if (Number.isInteger(selected) && selected > 0) {
    const profile = await prisma.localAccessProfile.findUnique({
      where: { id: selected },
      include: { person: true },
    });
    if (profile && profileIsStillAllowed(profile)) {
      return profile;
    }
  }

  return null;
}

export async function setProfileCookie(profileId: number) {
  const store = await cookies();
  store.set(PROFILE_COOKIE, String(profileId), {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 180,
    path: "/",
  });
}

export async function clearProfileCookie() {
  const store = await cookies();
  store.delete(PROFILE_COOKIE);
}
