import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { dbConfigured } from "@/lib/db";
import { sendSignupApprovedEmail } from "@/lib/directory/mail";
import { getDirectoryUserById, setDirectoryUserStatus } from "@/lib/directory/repository";
import type { UserStatus } from "@/lib/directory/types";
import { absoluteUrl } from "@/lib/request-origin";

function redirectGet(request: Request, path: string) {
  return NextResponse.redirect(absoluteUrl(request, path), 303);
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return redirectGet(request, "/admin/login");
  }
  if (!dbConfigured()) {
    return redirectGet(request, "/admin/directory");
  }

  const form = await request.formData();
  const id = Number(String(form.get("id") || ""));
  const status = String(form.get("status") || "").trim() as UserStatus;
  if (!id || !["pending", "approved", "rejected", "deactivated"].includes(status)) {
    return redirectGet(request, "/admin/directory/users?mail=invalid");
  }

  const user = await getDirectoryUserById(id);
  if (!user) {
    return redirectGet(request, "/admin/directory/users?mail=failed&reason=user_not_found");
  }

  await setDirectoryUserStatus(id, status);
  revalidatePath("/admin/directory/users");
  revalidatePath("/admin/directory");

  if (status !== "approved") {
    return redirectGet(request, `/admin/directory/users?decided=${status}&mail=skipped`);
  }

  const email = String(user.email || "").trim();
  if (!email.includes("@")) {
    return redirectGet(
      request,
      `/admin/directory/users?decided=approved&mail=skipped&reason=${encodeURIComponent("No email on account")}`,
    );
  }

  try {
    await sendSignupApprovedEmail(email, user.username);
    console.info("[admin user-status] approval email sent", { id, email });
    return redirectGet(
      request,
      `/admin/directory/users?decided=approved&mail=sent&to=${encodeURIComponent(email)}`,
    );
  } catch (err) {
    const reason = err instanceof Error ? err.message : "SMTP send failed";
    console.error("[admin user-status] approval email failed", reason);
    return redirectGet(
      request,
      `/admin/directory/users?decided=approved&mail=failed&reason=${encodeURIComponent(reason)}&to=${encodeURIComponent(email)}`,
    );
  }
}
