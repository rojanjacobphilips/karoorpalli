"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { dbConfigured } from "@/lib/db";
import { hashPassword } from "@/lib/directory/crypto";
import { decideChangeRequest } from "@/lib/directory/change-requests";
import { notifyOffice, sendSignupApprovedEmail, sendSignupReceivedEmail } from "@/lib/directory/mail";
import {
  createDirectoryUser,
  createFamilyWithHead,
  createMember,
  deleteDirectoryUser,
  deleteFamily,
  deleteMember,
  getDirectoryUserById,
  getDirectoryUserByMemberId,
  getMember,
  setDirectoryUserStatus,
  setFamilyActive,
  setMemberActive,
  updateDirectoryUserPassword,
  updateFamily,
  updateMember,
} from "@/lib/directory/repository";
import { toDateOnly } from "@/lib/directory/dates";
import type { MembershipStatus, UserStatus } from "@/lib/directory/types";

async function requireAdmin() {
  if (!(await isAdminAuthenticated())) throw new Error("Not signed in");
  if (!dbConfigured()) throw new Error("Directory database is not configured");
}

function str(form: FormData, key: string) {
  return String(form.get(key) || "").trim();
}

function bool(form: FormData, key: string) {
  return form.get(key) === "on" || form.get(key) === "1" || form.get(key) === "true";
}

function membershipStatus(form: FormData): MembershipStatus {
  const v = str(form, "membership_status");
  if (v === "inactive" || v === "pending") return v;
  return "active";
}

function revalidateDirectory() {
  revalidatePath("/admin/directory");
  revalidatePath("/en/parishioners");
  revalidatePath("/ml/parishioners");
}

export async function saveFamilyAction(formData: FormData) {
  await requireAdmin();
  const id = Number(str(formData, "id") || 0);
  const payload = {
    family_head_name: str(formData, "family_head_name") || str(formData, "name"),
    permanent_address: str(formData, "permanent_address"),
    current_address: str(formData, "current_address"),
    prayer_group: str(formData, "prayer_group"),
    mobile: str(formData, "mobile"),
    home_phone: str(formData, "home_phone"),
    alt_mobile: str(formData, "alt_mobile"),
    email: str(formData, "email"),
    profession: str(formData, "profession"),
    church_code: str(formData, "church_code"),
    membership_status: membershipStatus(formData),
    membership_started_on: toDateOnly(str(formData, "membership_started_on")),
    blood_group: str(formData, "blood_group"),
    location: str(formData, "location"),
    country: str(formData, "country"),
    is_active: !bool(formData, "deactivate"),
    notes: str(formData, "notes"),
    name: str(formData, "family_head_name") || str(formData, "name"),
  };
  if (!payload.family_head_name || !payload.church_code) {
    throw new Error("Family head name and church code are required");
  }

  if (id) {
    await updateFamily(id, payload);
    revalidateDirectory();
    redirect(`/admin/directory/${id}`);
  }

  const created = await createFamilyWithHead(payload);
  revalidateDirectory();
  redirect(`/admin/directory/${created.familyId}`);
}

export async function deactivateFamilyAction(formData: FormData) {
  await requireAdmin();
  const id = Number(str(formData, "id"));
  if (!id) return;
  await setFamilyActive(id, false);
  revalidateDirectory();
  redirect("/admin/directory");
}

export async function activateFamilyAction(formData: FormData) {
  await requireAdmin();
  const id = Number(str(formData, "id"));
  if (!id) return;
  await setFamilyActive(id, true);
  revalidateDirectory();
  redirect(`/admin/directory/${id}`);
}

export async function deleteFamilyAction(formData: FormData) {
  await requireAdmin();
  const id = Number(str(formData, "id"));
  if (!id) return;
  await deleteFamily(id);
  revalidateDirectory();
  redirect("/admin/directory");
}

export async function saveMemberAction(formData: FormData) {
  await requireAdmin();
  const id = Number(str(formData, "id") || 0);
  const familyId = Number(str(formData, "family_id"));
  const payload = {
    name: str(formData, "name"),
    relationship: str(formData, "relationship"),
    permanent_address: str(formData, "permanent_address"),
    current_address: str(formData, "current_address"),
    prayer_group: str(formData, "prayer_group"),
    mobile: str(formData, "mobile"),
    home_phone: str(formData, "home_phone"),
    alt_mobile: str(formData, "alt_mobile"),
    email: str(formData, "email"),
    profession: str(formData, "profession"),
    church_code: str(formData, "church_code"),
    membership_status: membershipStatus(formData),
    membership_started_on: toDateOnly(str(formData, "membership_started_on")),
    blood_group: str(formData, "blood_group"),
    location: str(formData, "location"),
    country: str(formData, "country"),
    is_active: !bool(formData, "deactivate"),
  };
  if (!payload.name || !familyId) throw new Error("Name and family are required");

  if (id) {
    await updateMember(id, payload);
  } else {
    await createMember(familyId, payload);
  }
  revalidateDirectory();
  redirect(`/admin/directory/${familyId}`);
}

export async function deactivateMemberAction(formData: FormData) {
  await requireAdmin();
  const id = Number(str(formData, "id"));
  const familyId = Number(str(formData, "family_id"));
  if (!id) return;
  await setMemberActive(id, false);
  revalidateDirectory();
  redirect(familyId ? `/admin/directory/${familyId}` : "/admin/directory");
}

export async function deleteMemberAction(formData: FormData) {
  await requireAdmin();
  const id = Number(str(formData, "id"));
  const familyId = Number(str(formData, "family_id"));
  if (!id) return;
  await deleteMember(id);
  revalidateDirectory();
  redirect(familyId ? `/admin/directory/${familyId}` : "/admin/directory");
}

export async function createUserForMemberAction(formData: FormData) {
  await requireAdmin();
  const memberId = Number(str(formData, "member_id"));
  const username = str(formData, "username");
  const password = str(formData, "password");
  const email = str(formData, "email");
  const mobile = str(formData, "mobile");
  const approve = bool(formData, "approve");
  if (!memberId || !username || !password || !email) {
    throw new Error("Member, username, password and email are required");
  }
  const existing = await getDirectoryUserByMemberId(memberId);
  if (existing) throw new Error("This member already has a login account");
  const member = await getMember(memberId);
  if (!member) throw new Error("Member not found");

  const accountEmail = email || member.email || "";
  await createDirectoryUser({
    memberId,
    username,
    email: accountEmail,
    mobile: mobile || member.mobile || undefined,
    passwordHash: hashPassword(password),
    status: approve ? "approved" : "pending",
    emailVerified: true,
  });
  if (accountEmail) {
    try {
      if (approve) {
        await sendSignupApprovedEmail(accountEmail, username);
      } else {
        await sendSignupReceivedEmail(accountEmail, username);
        await notifyOffice(
          "Karoor Palli — new directory account (admin created)",
          `Pending approval.\nUsername: ${username}\nEmail: ${accountEmail}`,
        );
      }
    } catch (err) {
      console.error("[admin create user] email failed", err instanceof Error ? err.message : err);
    }
  }
  revalidateDirectory();
  redirect("/admin/directory/users");
}

export async function setUserStatusAction(formData: FormData) {
  await requireAdmin();
  const id = Number(str(formData, "id"));
  const status = str(formData, "status") as UserStatus;
  if (!id || !["pending", "approved", "rejected", "deactivated"].includes(status)) return;

  const user = await getDirectoryUserById(id);
  await setDirectoryUserStatus(id, status);

  let mail: "sent" | "failed" | "skipped" = "skipped";
  let mailedTo = "";
  let mailError = "";

  if (status === "approved") {
    const email = String(user?.email || "").trim();
    if (!email.includes("@")) {
      mail = "skipped";
      mailError = "No email on account";
    } else {
      try {
        await sendSignupApprovedEmail(email, user!.username);
        mail = "sent";
        mailedTo = email;
      } catch (err) {
        mail = "failed";
        mailError = err instanceof Error ? err.message : "SMTP send failed";
        console.error("[admin setUserStatus] approval email failed", mailError);
      }
    }
  }

  revalidateDirectory();
  const params = new URLSearchParams({ decided: status, mail });
  if (mailedTo) params.set("to", mailedTo);
  if (mailError) params.set("reason", mailError);
  redirect(`/admin/directory/users?${params.toString()}`);
}

export async function decideChangeRequestAction(formData: FormData) {
  await requireAdmin();
  const id = Number(str(formData, "id"));
  const decision = str(formData, "decision");
  if (!id || (decision !== "approved" && decision !== "rejected")) return;
  const result = await decideChangeRequest(id, decision);
  revalidateDirectory();
  revalidatePath("/admin/directory/requests");
  const params = new URLSearchParams({
    decided: decision,
    mail: result.mailStatus,
  });
  if (result.mailedTo) params.set("to", result.mailedTo);
  if (result.mailError) params.set("reason", result.mailError);
  redirect(`/admin/directory/requests?${params.toString()}`);
}

export async function resetUserPasswordAction(formData: FormData) {
  await requireAdmin();
  const id = Number(str(formData, "id"));
  const password = str(formData, "password");
  if (!id || !password) throw new Error("Password required");
  await updateDirectoryUserPassword(id, hashPassword(password));
  revalidateDirectory();
  redirect("/admin/directory/users");
}

export async function deleteUserAction(formData: FormData) {
  await requireAdmin();
  const id = Number(str(formData, "id"));
  if (!id) return;
  await deleteDirectoryUser(id);
  revalidateDirectory();
  redirect("/admin/directory/users");
}
