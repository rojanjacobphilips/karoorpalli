"use server";

import { redirect } from "next/navigation";
import { dbConfigured } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/directory/crypto";
import { issueEmailOtp, verifyEmailOtp } from "@/lib/directory/otp";
import {
  createDirectoryUser,
  deleteDirectoryUser,
  getDirectoryUserByMemberId,
  getDirectoryUserByUsername,
  getMember,
  findMemberForRegistration,
  updateDirectoryUserPassword,
  updateMember,
} from "@/lib/directory/repository";
import { clearMemberSession, getApprovedMemberUser, setMemberSession } from "@/lib/member-auth";

function str(form: FormData, key: string) {
  return String(form.get(key) || "").trim();
}

function localePath(locale: string, path: string) {
  return `/${locale}${path}`;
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
    localePath(
      locale,
      `/parishioners/register/verify?email=${encodeURIComponent(email)}`,
    ),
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
      localePath(
        locale,
        `/parishioners/register/verify?email=${encodeURIComponent(email)}&error=otp`,
      ),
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

  await setMemberSession(user.id, user.username);
  redirect(localePath(locale, "/parishioners/portal"));
}

export async function memberLogoutAction(formData: FormData) {
  const locale = str(formData, "locale") || "en";
  await clearMemberSession();
  redirect(localePath(locale, "/parishioners"));
}

export async function updateProfileAction(formData: FormData) {
  const locale = str(formData, "locale") || "en";
  const user = await getApprovedMemberUser();
  if (!user) redirect(localePath(locale, "/parishioners/login"));

  await updateMember(user.member_id, {
    name: str(formData, "name"),
    permanent_address: str(formData, "permanent_address"),
    current_address: str(formData, "current_address"),
    prayer_group: str(formData, "prayer_group"),
    mobile: str(formData, "mobile"),
    home_phone: str(formData, "home_phone"),
    alt_mobile: str(formData, "alt_mobile"),
    email: str(formData, "email"),
    profession: str(formData, "profession"),
    blood_group: str(formData, "blood_group"),
    location: str(formData, "location"),
    country: str(formData, "country"),
    church_code: str(formData, "church_code"),
    membership_status: "active",
    membership_started_on: str(formData, "membership_started_on") || null,
    is_active: true,
  });

  redirect(localePath(locale, "/parishioners/portal?tab=profile&saved=1"));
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
