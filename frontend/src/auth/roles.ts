import type { RoleCode, SessionUser } from "../api/types";

const PRIORITY: RoleCode[] = ["super_admin", "admin", "doctor", "nurse", "patient"];

const LABELS: Record<RoleCode, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  doctor: "Doctor",
  nurse: "Nurse",
  patient: "Patient",
};

/** The role the UI acts as: always taken from the authenticated backend session. */
export function primaryRole(user: SessionUser): RoleCode {
  const all = new Set<RoleCode>([...user.platform_roles, ...user.roles.map((r) => r.role)]);
  return PRIORITY.find((r) => all.has(r)) ?? "patient";
}

export function roleLabel(role: RoleCode): string {
  return LABELS[role];
}

export function onboardingPath(user: SessionUser): string | null {
  if (user.next_step === "professional_profile") return "/onboarding/professional";
  if (user.next_step === "patient_onboarding") return "/onboarding/patient";
  if (user.next_step === "clinic_onboarding") return "/admin/clinic-onboarding";
  if (user.next_step === "clinic_status") return "/admin/clinic-status";
  return null;
}

/** Where a signed-in user belongs right now (onboarding gates come before the dashboard). */
export function homePathFor(user: SessionUser): string {
  return onboardingPath(user) ?? "/dashboard";
}

export function fullName(user: SessionUser): string {
  return `${user.given_name} ${user.family_name}`.trim();
}

export function initials(user: SessionUser): string {
  return `${user.given_name[0] ?? ""}${user.family_name[0] ?? ""}`.toUpperCase() || "U";
}
