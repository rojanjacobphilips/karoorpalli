import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { dbConfigured } from "@/lib/db";
import {
  CHANGE_FIELD_LABELS,
  diffMemberFields,
  getBeforeFromPayload,
  getProposedFromPayload,
  listPendingChangeRequests,
} from "@/lib/directory/change-requests";

export default async function AdminDirectoryRequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");
  if (!dbConfigured()) redirect("/admin/directory");

  const sp = await searchParams;
  const decided = typeof sp.decided === "string" ? sp.decided : "";
  const mail = typeof sp.mail === "string" ? sp.mail : "";
  const mailedTo = typeof sp.to === "string" ? sp.to : "";
  const reason = typeof sp.reason === "string" ? sp.reason : "";

  const requests = await listPendingChangeRequests();

  return (
    <main>
      <p className="text-sm">
        <Link href="/admin/directory" className="text-maroon hover:underline">
          ← Directory
        </Link>
      </p>
      <h2 className="mt-2 font-serif text-3xl text-maroon">Pending member changes</h2>
      <p className="mt-2 text-muted">
        Review the exact fields submitted by the member, then approve or reject. They are emailed on your decision.
      </p>

      {mail === "sent" ? (
        <p className="mt-4 rounded-2xl bg-green-50 px-4 py-3 text-sm text-green-900">
          Request {decided || "updated"}. Mail server accepted a notification to{" "}
          <strong>{mailedTo || "member"}</strong> (and a parish copy to the admin mailbox).
          {" "}If Gmail does not show it, search All Mail for “Karoor Palli”, check{" "}
          <strong>prayers@</strong> for the parish copy / bounces. External Gmail often needs <code>RESEND_API_KEY</code>.
        </p>
      ) : null}
      {mail === "failed" ? (
        <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800">
          Request {decided || "updated"}, but the notification email failed
          {reason ? `: ${reason}` : "."} Check SMTP settings / spam and try again from a new change request.
        </p>
      ) : null}
      {mail === "skipped" ? (
        <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Request {decided || "updated"}, but no member email was found to notify
          {reason ? ` (${reason})` : ""}.
        </p>
      ) : null}

      <section className="mt-8 space-y-4">
        {requests.length === 0 ? (
          <p className="rounded-2xl bg-white p-4 text-sm text-muted">No pending requests.</p>
        ) : null}
        {requests.map((req) => {
          const proposed = getProposedFromPayload(req.payload_json);
          const before = getBeforeFromPayload(req.payload_json);
          const changes = diffMemberFields(before, proposed);
          const actionLabel = req.action.replaceAll("_", " ");

          return (
            <article key={req.id} className="rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium capitalize">
                    {actionLabel} · {req.member_name} ({req.username})
                  </p>
                  <p className="mt-1 text-sm text-muted">{req.summary}</p>
                  <p className="mt-1 text-xs text-muted">
                    Notify: {req.email || "no login email"} · family #{req.family_id} · {String(req.created_at)}
                  </p>
                </div>
              </div>

              {req.action === "update_member" ? (
                <div className="mt-4 overflow-x-auto rounded-xl border border-maroon/10">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-ivory-deep/70 text-xs uppercase tracking-wide text-muted">
                      <tr>
                        <th className="px-3 py-2">Field</th>
                        <th className="px-3 py-2">Current</th>
                        <th className="px-3 py-2">Requested</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(changes.length
                        ? changes
                        : Object.keys(CHANGE_FIELD_LABELS).map((key) => ({
                            key,
                            label: CHANGE_FIELD_LABELS[key],
                            from: String(before?.[key] ?? "—") || "—",
                            to: String(proposed[key] ?? "—") || "—",
                          }))
                      ).map((row) => (
                        <tr key={row.key} className="border-t border-maroon/10 align-top">
                          <td className="px-3 py-2 font-medium text-maroon">{row.label}</td>
                          <td className="whitespace-pre-wrap px-3 py-2 text-muted">{row.from}</td>
                          <td className="whitespace-pre-wrap px-3 py-2">{row.to}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {changes.length === 0 ? (
                    <p className="border-t border-maroon/10 px-3 py-2 text-xs text-muted">
                      No differences detected versus the stored record (showing full requested values).
                    </p>
                  ) : (
                    <p className="border-t border-maroon/10 px-3 py-2 text-xs text-muted">
                      Showing {changes.length} changed field{changes.length === 1 ? "" : "s"}.
                    </p>
                  )}
                </div>
              ) : null}

              {req.action === "add_member" ? (
                <dl className="mt-4 grid gap-2 rounded-xl border border-maroon/10 p-3 sm:grid-cols-2">
                  {Object.entries(CHANGE_FIELD_LABELS).map(([key, label]) => {
                    const value = String(proposed[key] ?? "").trim();
                    if (!value) return null;
                    return (
                      <div key={key}>
                        <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
                        <dd className="mt-1 whitespace-pre-wrap text-sm">{value}</dd>
                      </div>
                    );
                  })}
                </dl>
              ) : null}

              {req.action === "delete_member" ? (
                <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
                  Request to delete / deactivate: <strong>{String(proposed.name || "member")}</strong>
                  {req.target_member_id ? ` (member #${req.target_member_id})` : ""}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-2">
                <form method="post" action="/api/admin/directory/decide">
                  <input type="hidden" name="id" value={req.id} />
                  <input type="hidden" name="decision" value="approved" />
                  <button type="submit" className="rounded-full bg-maroon px-4 py-2 text-sm text-ivory">
                    Approve &amp; email
                  </button>
                </form>
                <form method="post" action="/api/admin/directory/decide">
                  <input type="hidden" name="id" value={req.id} />
                  <input type="hidden" name="decision" value="rejected" />
                  <button type="submit" className="rounded-full border border-red-700 px-4 py-2 text-sm text-red-700">
                    Reject &amp; email
                  </button>
                </form>
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}
