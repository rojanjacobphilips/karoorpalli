import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { dbConfigured } from "@/lib/db";
import { listDirectoryUsers, listFamilies, listMembersByFamily } from "@/lib/directory/repository";
import {
  createUserForMemberAction,
  deleteUserAction,
  resetUserPasswordAction,
  setUserStatusAction,
} from "../actions";

export default async function AdminDirectoryUsersPage() {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");
  if (!dbConfigured()) redirect("/admin/directory");

  const users = await listDirectoryUsers();
  const families = await listFamilies();
  const memberOptions: { id: number; label: string }[] = [];
  for (const family of families) {
    const members = await listMembersByFamily(family.id);
    for (const member of members) {
      memberOptions.push({
        id: member.id,
        label: `${member.name} · ${family.church_code}${member.email ? ` · ${member.email}` : ""}`,
      });
    }
  }

  return (
    <main>
      <p className="text-sm">
        <Link href="/admin/directory" className="text-maroon hover:underline">
          ← Directory
        </Link>
      </p>
      <h2 className="mt-2 font-serif text-3xl text-maroon">Directory login users</h2>
      <p className="mt-2 text-muted">Approve registrations and manage member accounts.</p>

      <section className="mt-8 rounded-3xl bg-white p-5 shadow-sm">
        <h3 className="font-serif text-2xl text-maroon">Create login for a member</h3>
        <form action={createUserForMemberAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm sm:col-span-2">
            <span className="mb-1 block text-muted">Member</span>
            <select name="member_id" required className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2">
              <option value="">Select…</option>
              {memberOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-muted">Username</span>
            <input name="username" required className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-muted">Password</span>
            <input
              type="password"
              name="password"
              required
              minLength={8}
              className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-muted">Email</span>
            <input type="email" name="email" required className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-muted">Mobile</span>
            <input name="mobile" className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2" />
          </label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="approve" defaultChecked />
            Approve immediately
          </label>
          <button type="submit" className="rounded-full bg-maroon px-5 py-2.5 text-sm text-ivory sm:col-span-2 sm:w-fit">
            Create user
          </button>
        </form>
      </section>

      <section className="mt-10 space-y-3">
        <h3 className="font-serif text-2xl text-maroon">Accounts ({users.length})</h3>
        {users.length === 0 ? <p className="text-sm text-muted">No login accounts yet.</p> : null}
        {users.map((user) => (
          <article key={user.id} className="space-y-3 rounded-2xl bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-medium">
                  {user.username} · {user.member_name}
                </p>
                <p className="text-sm text-muted">
                  {user.email}
                  {user.mobile ? ` · ${user.mobile}` : ""} · status {user.status} · code{" "}
                  {user.church_code || user.family_church_code}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {user.status !== "approved" ? (
                  <form action={setUserStatusAction}>
                    <input type="hidden" name="id" value={user.id} />
                    <input type="hidden" name="status" value="approved" />
                    <button type="submit" className="text-sm text-green-800">
                      Approve
                    </button>
                  </form>
                ) : null}
                {user.status !== "rejected" ? (
                  <form action={setUserStatusAction}>
                    <input type="hidden" name="id" value={user.id} />
                    <input type="hidden" name="status" value="rejected" />
                    <button type="submit" className="text-sm text-amber-800">
                      Reject
                    </button>
                  </form>
                ) : null}
                {user.status !== "deactivated" ? (
                  <form action={setUserStatusAction}>
                    <input type="hidden" name="id" value={user.id} />
                    <input type="hidden" name="status" value="deactivated" />
                    <button type="submit" className="text-sm text-amber-800">
                      Deactivate
                    </button>
                  </form>
                ) : (
                  <form action={setUserStatusAction}>
                    <input type="hidden" name="id" value={user.id} />
                    <input type="hidden" name="status" value="approved" />
                    <button type="submit" className="text-sm text-green-800">
                      Reactivate
                    </button>
                  </form>
                )}
                <form action={deleteUserAction}>
                  <input type="hidden" name="id" value={user.id} />
                  <button type="submit" className="text-sm text-red-700">
                    Delete
                  </button>
                </form>
              </div>
            </div>
            <form action={resetUserPasswordAction} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={user.id} />
              <label className="block text-sm">
                <span className="mb-1 block text-muted">Reset password</span>
                <input
                  type="password"
                  name="password"
                  minLength={8}
                  required
                  className="rounded-xl border border-maroon/20 bg-white px-3 py-2"
                />
              </label>
              <button type="submit" className="rounded-full border border-maroon px-3 py-2 text-sm text-maroon">
                Update password
              </button>
            </form>
          </article>
        ))}
      </section>
    </main>
  );
}
