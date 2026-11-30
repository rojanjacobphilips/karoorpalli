"use server";

import { redirect } from "next/navigation";
import { dbConfigured } from "@/lib/db";
import { createChangeRequest, snapshotMember } from "@/lib/directory/change-requests";
import { hashPassword, verifyPassword } from "@/lib/directory/crypto";
import { toDateOnly } from "@/lib/directory/dates";
import { notifyOffice, sendSignupReceivedEmail } from "@/lib/directory/mail";
import { issueEmailOtp, verifyEmailOtp } from "@/lib/directory/otp";
import { consumePasswordResetToken, issuePasswordResetLink } from "@/lib/directory/password-reset";
import {
  createDirectoryUser,
  deleteDirectoryUser,
  getDirectoryUserByEmail,
  getDirectoryUserByMemberId,
  getDirectoryUserByUsername,
  getMember,
  findMemberForRegistration,
  updateDirectoryUserPassword,
} from "@/lib/directory/repository";
import { clearMemberSession, getApprovedMemberUser, setMemberSession } from "@/lib/member-auth";

function str(form: FormData, key: string) {
  return String(form.get(key) || "").trim();
}

function localePath(locale: string, path: string) {
  return `/${locale}${path}`;
}

function siteOrigin() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

function memberPayloadFromForm(formData: FormData) {
  return {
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
    blood_group: str(formData, "blood_group"),
    location: str(formData, "location"),
    country: str(formData, "country"),
    membership_started_on: toDateOnly(str(formData, "membership_started_on")),
    membership_status: "active",
  };
}

export async function startRegistrationAction(formData: FormData) {
  if (!dbConfigured()) throw new Error("Directory is not available yet");
  const locale = str(formData, "locale") || "en";
  const churchCode = str(formData, "church_code");
  const email = str(formData, "email").toLowerCase();
  const mobile = str(formData, "mobile");

  if (!churchCode || !email || !mobile) {
    redirect(localePath(locale, "/parishioners/register?error=missing"));
  }

  const member = await findMemberForRegistration(churchCode, email, mobile);
  if (!member) {
    redirect(localePath(locale, "/parishioners/register?error=nomatch"));
  }

  const existing = await getDirectoryUserByMemberId(member.id);
  if (existing?.status === "approved") {
    redirect(localePath(locale, "/parishioners/login?error=exists"));
  }
  if (existing && existing.status !== "rejected") {
    redirect(localePath(locale, "/parishioners/register?error=pending"));
  }

  try {
    await issueEmailOtp({
      email,
      purpose: "register",
      payload: { memberId: member.id, churchCode, mobile, email },
    });
  } catch {
    redirect(localePath(locale, "/parishioners/register?error=smtp"));
  }

  redirect(
    localePath(locale, `/parishioners/register/verify?email=${encodeURIComponent(email)}`),
  );
}

export async function completeRegistrationAction(formData: FormData) {
  if (!dbConfigured()) throw new Error("Directory is not available yet");
  const locale = str(formData, "locale") || "en";
  const email = str(formData, "email").toLowerCase();
  const code = str(formData, "otp");
  const username = str(formData, "username");
  const password = str(formData, "password");
  const confirm = str(formData, "confirm");

  if (!email || !code || !username || !password) {
    redirect(localePath(locale, `/parishioners/register/verify?email=${encodeURIComponent(email)}&error=missing`));
  }
  if (password.length < 8 || password !== confirm) {
    redirect(localePath(locale, `/parishioners/register/verify?email=${encodeURIComponent(email)}&error=password`));
  }

  const verified = await verifyEmailOtp({ email, purpose: "register", code });
  if (!verified.ok) {
    redirect(
      localePath(locale, `/parishioners/register/verify?email=${encodeURIComponent(email)}&error=otp`),
    );
  }

  const memberId = Number(verified.payload?.memberId || 0);
  const member = memberId ? await getMember(memberId) : null;
  if (!member) {
    redirect(localePath(locale, "/parishioners/register?error=nomatch"));
  }

  const taken = await getDirectoryUserByUsername(username);
  if (taken) {
    redirect(localePath(locale, `/parishioners/register/verify?email=${encodeURIComponent(email)}&error=username`));
  }

  const existing = await getDirectoryUserByMemberId(member.id);
  if (existing && existing.status !== "rejected") {
    redirect(localePath(locale, "/parishioners/register?error=pending"));
  }
  if (existing?.status === "rejected") {
    await deleteDirectoryUser(existing.id);
  }

  await createDirectoryUser({
    memberId: member.id,
    username,
    email,
    mobile: String(verified.payload?.mobile || member.mobile || ""),
    passwordHash: hashPassword(password),
    status: "pending",
    emailVerified: true,
  });

  try {
    await sendSignupReceivedEmail(email, username);
    await notifyOffice(
      "Karoor Palli — new directory sign-up",
      `New sign-up awaiting approval.\nUsername: ${username}\nEmail: ${email}\nMember: ${member.name}\n\nReview: /admin/directory/users`,
    );
  } catch {
    // Account created even if mail fails
  }

  redirect(localePath(locale, "/parishioners/login?registered=1"));
}

export async function memberLoginAction(formData: FormData) {
  if (!dbConfigured()) throw new Error("Directory is not available yet");
  const locale = str(formData, "locale") || "en";
  const username = str(formData, "username");
  const password = str(formData, "password");

  const user = await getDirectoryUserByUsername(username);
  if (!user?.password_hash || !verifyPassword(password, user.password_hash)) {
    redirect(localePath(locale, "/parishioners/login?error=1"));
  }
  if (user.status === "pending") {
    redirect(localePath(locale, "/parishioners/login?error=pending"));
  }
  if (user.status !== "approved") {
    redirect(localePath(locale, "/parishioners/login?error=inactive"));
  }
  if (!user.email_verified_at) {
    redirect(localePath(locale, "/parishioners/login?error=pending"));
  }

  await setMemberSession(user.id, user.username);
  redirect(localePath(locale, "/parishioners/portal"));
}

export async function memberLogoutAction(formData: FormData) {
  const locale = str(formData, "locale") || "en";
  await clearMemberSession();
  redirect(localePath(locale, "/parishioners"));
}

export async function requestPasswordResetAction(formData: FormData) {
  if (!dbConfigured()) throw new Error("Directory is not available yet");
  const locale = str(formData, "locale") || "en";
  const email = str(formData, "email").toLowerCase();

  // Always redirect to sent=1 to avoid email enumeration, but only send when matched.
  const user = email ? await getDirectoryUserByEmail(email) : null;
  if (user?.email) {
    try {
      await issuePasswordResetLink({
        userId: user.id,
        email: user.email,
        resetPath: `${siteOrigin()}/${locale}/parishioners/reset-password`,
      });
    } catch {
      redirect(localePath(locale, "/parishioners/forgot-password?error=smtp"));
    }
  }

  redirect(localePath(locale, "/parishioners/forgot-password?sent=1"));
}

export async function completePasswordResetAction(formData: FormData) {
  if (!dbConfigured()) throw new Error("Directory is not available yet");
  const locale = str(formData, "locale") || "en";
  const token = str(formData, "token");
  const password = str(formData, "password");
  const confirm = str(formData, "confirm");

  if (!token || !password) {
    redirect(localePath(locale, `/parishioners/reset-password?token=${encodeURIComponent(token)}&error=missing`));
  }
  if (password.length < 8 || password !== confirm) {
    redirect(localePath(locale, `/parishioners/reset-password?token=${encodeURIComponent(token)}&error=password`));
  }

  const consumed = await consumePasswordResetToken(token);
  if (!consumed.ok) {
    redirect(localePath(locale, `/parishioners/reset-password?error=token`));
  }

  await updateDirectoryUserPassword(consumed.userId, hashPassword(password));
  redirect(localePath(locale, "/parishioners/login?reset=1"));
}

/** Profile / family edits go to admin approval — not applied immediately. */
export async function updateProfileAction(formData: FormData) {
  const locale = str(formData, "locale") || "en";
  const user = await getApprovedMemberUser();
  if (!user) redirect(localePath(locale, "/parishioners/login"));

  const member = await getMember(user.member_id);
  if (!member) redirect(localePath(locale, "/parishioners/portal?tab=profile&error=member"));

  const payload = memberPayloadFromForm(formData);
  if (!payload.name) {
    redirect(localePath(locale, "/parishioners/portal?tab=profile&error=missing"));
  }
  // Keep login / member email if the form left email blank
  if (!payload.email) {
    payload.email = member.email || user.email || "";
  }

  await createChangeRequest({
    userId: user.id,
    memberId: user.member_id,
    familyId: member.family_id,
    action: "update_member",
    targetMemberId: user.member_id,
    payload,
    before: snapshotMember(member),
    summary: `Update own profile: ${payload.name}`,
    notifyEmail: user.email,
  });

  redirect(localePath(locale, "/parishioners/portal?tab=profile&pending=1"));
}

export async function requestAddFamilyMemberAction(formData: FormData) {
  const locale = str(formData, "locale") || "en";
  const user = await getApprovedMemberUser();
  if (!user) redirect(localePath(locale, "/parishioners/login"));
  const member = await getMember(user.member_id);
  if (!member) redirect(localePath(locale, "/parishioners/portal?tab=family&error=member"));

  const payload = memberPayloadFromForm(formData);
  if (!payload.name) {
    redirect(localePath(locale, "/parishioners/portal?tab=family&error=missing"));
  }

  await createChangeRequest({
    userId: user.id,
    memberId: user.member_id,
    familyId: member.family_id,
    action: "add_member",
    payload,
    before: null,
    summary: `Add family member: ${payload.name}`,
    notifyEmail: user.email,
  });

  redirect(localePath(locale, "/parishioners/portal?tab=family&pending=1"));
}

export async function requestEditFamilyMemberAction(formData: FormData) {
  const locale = str(formData, "locale") || "en";
  const user = await getApprovedMemberUser();
  if (!user) redirect(localePath(locale, "/parishioners/login"));
  const self = await getMember(user.member_id);
  if (!self) redirect(localePath(locale, "/parishioners/portal?tab=family&error=member"));

  const targetId = Number(str(formData, "target_member_id"));
  const target = await getMember(targetId);
  if (!target || target.family_id !== self.family_id) {
    redirect(localePath(locale, "/parishioners/portal?tab=family&error=member"));
  }

  const payload = memberPayloadFromForm(formData);
  if (!payload.name) {
    redirect(localePath(locale, "/parishioners/portal?tab=family&error=missing"));
  }
  if (!payload.email) payload.email = target.email || "";

  await createChangeRequest({
    userId: user.id,
    memberId: user.member_id,
    familyId: self.family_id,
    action: "update_member",
    targetMemberId: targetId,
    payload,
    before: snapshotMember(target),
    summary: `Edit family member: ${payload.name}`,
    notifyEmail: user.email,
  });

  redirect(localePath(locale, "/parishioners/portal?tab=family&pending=1"));
}

export async function requestDeleteFamilyMemberAction(formData: FormData) {
  const locale = str(formData, "locale") || "en";
  const user = await getApprovedMemberUser();
  if (!user) redirect(localePath(locale, "/parishioners/login"));
  const self = await getMember(user.member_id);
  if (!self) redirect(localePath(locale, "/parishioners/portal?tab=family&error=member"));

  const targetId = Number(str(formData, "target_member_id"));
  const target = await getMember(targetId);
  if (!target || target.family_id !== self.family_id) {
    redirect(localePath(locale, "/parishioners/portal?tab=family&error=member"));
  }

  await createChangeRequest({
    userId: user.id,
    memberId: user.member_id,
    familyId: self.family_id,
    action: "delete_member",
    targetMemberId: targetId,
    payload: { name: target.name },
    before: snapshotMember(target),
    summary: `Delete / deactivate family member: ${target.name}`,
    notifyEmail: user.email,
  });

  redirect(localePath(locale, "/parishioners/portal?tab=family&pending=1"));
}

export async function changePasswordAction(formData: FormData) {
  const locale = str(formData, "locale") || "en";
  const user = await getApprovedMemberUser();
  if (!user) redirect(localePath(locale, "/parishioners/login"));

  const current = str(formData, "current_password");
  const next = str(formData, "new_password");
  const confirm = str(formData, "confirm_password");

  if (!user.password_hash || !verifyPassword(current, user.password_hash)) {
    redirect(localePath(locale, "/parishioners/portal?tab=profile&error=current"));
  }
  if (next.length < 8 || next !== confirm) {
    redirect(localePath(locale, "/parishioners/portal?tab=profile&error=password"));
  }

  await updateDirectoryUserPassword(user.id, hashPassword(next));
  redirect(localePath(locale, "/parishioners/portal?tab=profile&password=1"));
}
