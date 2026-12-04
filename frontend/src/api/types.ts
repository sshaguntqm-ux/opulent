/** Shapes returned by the NestJS backend (see backend /auth/me and dashboard services). */

export type RoleCode = "super_admin" | "admin" | "doctor" | "nurse" | "patient";
export type ProfessionalStatus = "incomplete" | "pending_approval" | "approved" | "rejected";
export type NextStep =
  | "dashboard"
  | "professional_profile"
  | "patient_onboarding"
  | "clinic_onboarding"
  | "clinic_status";

/** An Admin's clinic registration state (null for other roles). */
export interface ClinicApproval {
  clinic_id: string;
  name: string;
  status: "profile_incomplete" | "pending_approval" | "approved" | "rejected" | "suspended";
}

export interface UserRole {
  role: RoleCode;
  clinic_id: string;
  clinic_name: string;
  organisation_id: string | null;
}

/** A Doctor/Nurse's clinical-access state (null for other roles). Access needs ALL of: verified, active, clinic approved. */
export interface ProfessionalAccess {
  verification_status: "incomplete" | "pending_verification" | "verified" | "rejected";
  account_status: string;
  clinic_name: string | null;
  clinic_status: string | null;
  rejection_reason: string | null;
  suspension_reason: string | null;
  can_access_clinical: boolean;
}

export interface SessionUser {
  id: string;
  email: string;
  given_name: string;
  family_name: string;
  phone: string | null;
  account_status: string;
  last_login_at: string | null;
  platform_roles: RoleCode[];
  roles: UserRole[];
  professional_status: ProfessionalStatus | null;
  onboarding_completed: boolean | null;
  clinic_approval: ClinicApproval | null;
  professional_access: ProfessionalAccess | null;
  access_restricted: boolean;
  next_step: NextStep;
}

export interface LoginResult {
  access_token: string;
  refresh_token: string;
  token_type: "Bearer";
  expires_in: number;
  user: SessionUser;
}
