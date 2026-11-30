import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/db";
import { getDirectoryUserByEmail } from "@/lib/directory/repository";
import { issuePasswordResetLink } from "@/lib/directory/password-reset";
import { absoluteUrl } from "@/lib/request-origin";

export async function POST(request: Request) {
  if (!dbConfigured()) {
    return NextResponse.redirect(absoluteUrl(request, "/en/parishioners/forgot-password?error=smtp"));
  }

  const form = await request.formData();
  const locale = String(form.get("locale") || "en").trim() || "en";
  const email = String(form.get("email") || "").trim().toLowerCase();
  const sentPath = `/${locale}/parishioners/forgot-password?sent=1`;
  const smtpPath = `/${locale}/parishioners/forgot-password?error=smtp`;

  // Always show success to avoid email enumeration; only send when matched.
  const user = email ? await getDirectoryUserByEmail(email) : null;
  if (user?.email) {
    try {
      const origin = absoluteUrl(request, "/").origin;
      await issuePasswordResetLink({
        userId: user.id,
        email: user.email,
        resetPath: `${origin}/${locale}/parishioners/reset-password`,
      });
    } catch (err) {
      console.error("[forgot-password] failed", err instanceof Error ? err.message : err);
      return NextResponse.redirect(absoluteUrl(request, smtpPath));
    }
  } else {
    console.info("[forgot-password] no matching directory user for email", email);
  }

  return NextResponse.redirect(absoluteUrl(request, sentPath));
}
