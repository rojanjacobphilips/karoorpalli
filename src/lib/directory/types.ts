export type MembershipStatus = "active" | "inactive" | "pending";
export type UserStatus = "pending" | "approved" | "rejected" | "deactivated";

export type FamilyRecord = {
  id: number;
  family_head_name: string;
  permanent_address: string | null;
  current_address: string | null;
  prayer_group: string | null;
  mobile: string | null;
  home_phone: string | null;
  alt_mobile: string | null;
  email: string | null;
  profession: string | null;
  church_code: string;
  membership_status: MembershipStatus;
  membership_started_on: string | null;
  blood_group: string | null;
  location: string | null;
  country: string | null;
  is_active: number;
  notes: string | null;
  created_at?: string;
  updated_at?: string;
};

export type MemberRecord = {
  id: number;
  family_id: number;
  is_family_head: number;
  name: string;
  relationship: string | null;
  permanent_address: string | null;
  current_address: string | null;
  prayer_group: string | null;
  mobile: string | null;
  home_phone: string | null;
  alt_mobile: string | null;
  email: string | null;
  profession: string | null;
  church_code: string | null;
  membership_status: MembershipStatus;
  membership_started_on: string | null;
  blood_group: string | null;
  location: string | null;
  country: string | null;
  is_active: number;
  created_at?: string;
  updated_at?: string;
};

export type DirectoryUserRecord = {
  id: number;
  member_id: number;
  username: string;
  password_hash: string | null;
  email: string;
  mobile: string | null;
  status: UserStatus;
  email_verified_at: string | null;
  created_at?: string;
  updated_at?: string;
};

export type MemberProfileInput = {
  name: string;
  relationship?: string;
  permanent_address?: string;
  current_address?: string;
  prayer_group?: string;
  mobile?: string;
  home_phone?: string;
  alt_mobile?: string;
  email?: string;
  profession?: string;
  church_code?: string;
  membership_status?: MembershipStatus;
  membership_started_on?: string | null;
  blood_group?: string;
  location?: string;
  country?: string;
  is_active?: boolean;
};

export type FamilyInput = MemberProfileInput & {
  family_head_name: string;
  notes?: string;
  church_code: string;
};

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Unknown"] as const;

export const PROFILE_FIELDS = [
  "name",
  "permanent_address",
  "current_address",
  "prayer_group",
  "mobile",
  "home_phone",
  "alt_mobile",
  "email",
  "profession",
  "church_code",
  "membership_status",
  "membership_started_on",
  "blood_group",
  "location",
  "country",
] as const;
