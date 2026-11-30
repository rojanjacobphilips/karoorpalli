import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { dbConfigured } from "@/lib/db";
import { decideChangeRequest } from "@/lib/directory/change-requests";
import { absoluteUrl } from "@/lib/request-origin";

function redirectGet(request: Request, path: string) {
  // 303 so the browser follows with GET (default 307 would re-POST and drop query flash).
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
  const decision = String(form.get("decision") || "").trim();
  if (!id || (decision !== "approved" && decision !== "rejected")) {
    return redirectGet(request, "/admin/directory/requests?mail=invalid");
  }

  try {
    const result = await decideChangeRequest(id, decision);
    revalidatePath("/admin/directory/requests");
    revalidatePath("/admin/directory");
    const params = new URLSearchParams({
      decided: decision,
      mail: result.mailStatus,
    });
    if (result.mailedTo) params.set("to", result.mailedTo);
    if (result.mailError) params.set("reason", result.mailError);
    return redirectGet(request, `/admin/directory/requests?${params.toString()}`);
  } catch (err) {
    console.error("[admin decide] failed", err instanceof Error ? err.message : err);
    return redirectGet(request, "/admin/directory/requests?mail=failed&reason=decision_error");
  }
}
