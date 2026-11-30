import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/db";
import { issueEmailOtp } from "@/lib/directory/otp";
import {
  findMemberForRegistration,
  getDirectoryUserByMemberId,
} from "@/lib/directory/repository";
import { absoluteUrl } from "@/lib/request-origin";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = String(form.get("locale") || "en").trim() || "en";
  const churchCode = String(form.get("church_code") || "").trim();
  const email = String(form.get("email") || "").trim().toLowerCase();
  const mobile = String(form.get("mobile") || "").trim();

  const fail = (code: string) =>
    NextResponse.redirect(absoluteUrl(request, `/${locale}/parishioners/register?error=${code}`));

  if (!dbConfigured()) return fail("smtp");
  if (!churchCode || !email || !mobile) return fail("missing");

  const member = await findMemberForRegistration(churchCode, email, mobile);
  if (!member) return fail("nomatch");

  const existing = await getDirectoryUserByMemberId(member.id);
  if (existing?.status === "approved") {
    return NextResponse.redirect(absoluteUrl(request, `/${locale}/parishioners/login?error=exists`));
  }
  if (existing && existing.status !== "rejected") return fail("pending");

  try {
    await issueEmailOtp({
      email,
      purpose: "register",
      payload: { memberId: member.id, churchCode, mobile, email },
    });
  } catch (err) {
    console.error("[register-otp] failed", err instanceof Error ? err.message : err);
    return fail("smtp");
  }

  return NextResponse.redirect(
    absoluteUrl(request, `/${locale}/parishioners/register/verify?email=${encodeURIComponent(email)}`),
  );
}
