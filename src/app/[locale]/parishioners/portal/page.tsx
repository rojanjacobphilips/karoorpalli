import Link from "next/link";
import { redirect } from "next/navigation";
import { LIVING_COUNTRIES } from "@/lib/directory/countries";
import { BLOOD_GROUPS } from "@/lib/directory/types";
import { getMember, searchDirectoryMembers } from "@/lib/directory/repository";
import { requireLocale } from "@/lib/locale-page";
import { getApprovedMemberUser } from "@/lib/member-auth";
import { changePasswordAction, memberLogoutAction, updateProfileAction } from "../actions";

export default async function ParishionersPortalPage({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/parishioners">["params"];
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await requireLocale(params);
  const user = await getApprovedMemberUser();
  if (!user) redirect(`/${locale}/parishioners/login`);

  const sp = await searchParams;
  const tab = sp.tab === "profile" ? "profile" : "directory";
  const q = typeof sp.q === "string" ? sp.q : "";
  const memberId = typeof sp.member === "string" ? Number(sp.member) : 0;
  const profile = await getMember(user.member_id);
  const results = tab === "directory" ? await searchDirectoryMembers(q) : [];
  const selectedFromSearch = memberId ? results.find((m) => m.id === memberId) : undefined;
  const selectedFallback = !selectedFromSearch && memberId ? await getMember(memberId) : null;
  const selected = selectedFromSearch || selectedFallback;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-maroon/70">Karoor Palli</p>
          <h1 className="font-serif text-4xl text-maroon">Parish directory</h1>
          <p className="mt-1 text-muted">Signed in as {user.username}</p>
        </div>
        <form action={memberLogoutAction}>
          <input type="hidden" name="locale" value={locale} />
          <button type="submit" className="rounded-full border border-maroon px-4 py-2 text-sm text-maroon">
            Sign out
          </button>
        </form>
      </div>

      <div className="mt-6 flex gap-2">
        <Link
          href={`/${locale}/parishioners/portal?tab=directory`}
          className={`rounded-full px-4 py-2 text-sm ${tab === "directory" ? "bg-maroon text-ivory" : "bg-maroon/5 text-maroon"}`}
        >
          Parish directory
        </Link>
        <Link
          href={`/${locale}/parishioners/portal?tab=profile`}
          className={`rounded-full px-4 py-2 text-sm ${tab === "profile" ? "bg-maroon text-ivory" : "bg-maroon/5 text-maroon"}`}
        >
          My profile
        </Link>
      </div>

      {tab === "directory" ? (
        <section className="mt-8">
          <form className="flex flex-wrap gap-2">
            <input type="hidden" name="tab" value="directory" />
            <input
              name="q"
              defaultValue={q}
              placeholder="Search name, address, phone, prayer group, code…"
              className="min-w-[16rem] flex-1 rounded-xl border border-maroon/20 bg-white px-3 py-2"
            />
            <button type="submit" className="rounded-full bg-maroon px-5 py-2 text-sm text-ivory">
              Search
            </button>
          </form>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
            <div className="space-y-2">
              <p className="text-sm text-muted">{results.length} members</p>
              {results.map((person) => (
                <Link
                  key={person.id}
                  href={`/${locale}/parishioners/portal?tab=directory&q=${encodeURIComponent(q)}&member=${person.id}`}
                  className={`block rounded-2xl px-4 py-3 ${selected?.id === person.id ? "bg-maroon text-ivory" : "bg-card shadow-sm"}`}
                >
                  <p className="font-medium">{person.name}</p>
                  <p className={`text-sm ${selected?.id === person.id ? "text-ivory/80" : "text-muted"}`}>
                    {[person.family_head_name && `Family: ${person.family_head_name}`, person.prayer_group, person.church_code || person.family_church_code]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </Link>
              ))}
            </div>

            <div className="rounded-3xl bg-card p-5 shadow-[var(--shadow)]">
              {selected ? (
                <dl className="grid gap-3 sm:grid-cols-2">
                  <h2 className="font-serif text-3xl text-maroon sm:col-span-2">{selected.name}</h2>
                  {(
                    [
                      ["Permanent address", selected.permanent_address],
                      ["Current address", selected.current_address],
                      ["Prayer group", selected.prayer_group],
                      ["Mobile", selected.mobile],
                      ["Home phone", selected.home_phone],
                      ["Alt. mobile", selected.alt_mobile],
                      ["Email", selected.email],
                      ["Profession", selected.profession],
                      [
                        "Church code",
                        selected.church_code ||
                          ("family_church_code" in selected
                            ? String((selected as { family_church_code?: string | null }).family_church_code || "")
                            : null),
                      ],
                      ["Membership status", selected.membership_status],
                      ["Membership started", selected.membership_started_on],
                      ["Blood group", selected.blood_group],
                      ["Location", selected.location],
                      ["Living country", selected.country],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
                      <dd className="mt-1 text-sm">{value || "—"}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-muted">Select a member to view details.</p>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section className="mt-8 grid gap-6 lg:grid-cols-2">
          {sp.saved === "1" ? (
            <p className="rounded-2xl bg-green-50 px-4 py-3 text-sm text-green-900 lg:col-span-2">Profile saved.</p>
          ) : null}
          {sp.password === "1" ? (
            <p className="rounded-2xl bg-green-50 px-4 py-3 text-sm text-green-900 lg:col-span-2">Password updated.</p>
          ) : null}
          {sp.error === "current" ? (
            <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 lg:col-span-2">Current password is incorrect.</p>
          ) : null}
          {sp.error === "password" ? (
            <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 lg:col-span-2">
              New password must be at least 8 characters and match confirmation.
            </p>
          ) : null}

          <form action={updateProfileAction} className="space-y-3 rounded-3xl bg-card p-5 shadow-[var(--shadow)]">
            <h2 className="font-serif text-2xl text-maroon">My details</h2>
            <input type="hidden" name="locale" value={locale} />
            {(
              [
                ["name", "Name", profile?.name],
                ["church_code", "Church code", profile?.church_code],
                ["prayer_group", "Prayer group", profile?.prayer_group],
                ["mobile", "Mobile", profile?.mobile],
                ["alt_mobile", "Alt. mobile", profile?.alt_mobile],
                ["home_phone", "Home phone", profile?.home_phone],
                ["email", "Email", profile?.email],
                ["profession", "Profession", profile?.profession],
                ["location", "Location", profile?.location],
              ] as const
            ).map(([name, label, value]) => (
              <label key={name} className="block text-sm">
                <span className="mb-1 block text-muted">{label}</span>
                <input
                  name={name}
                  defaultValue={value || ""}
                  required={name === "name"}
                  className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
                />
              </label>
            ))}
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Living country</span>
              <select
                name="country"
                defaultValue={profile?.country || ""}
                className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
              >
                <option value="">Select country…</option>
                {LIVING_COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Permanent address</span>
              <textarea
                name="permanent_address"
                rows={2}
                defaultValue={profile?.permanent_address || ""}
                className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Current address</span>
              <textarea
                name="current_address"
                rows={2}
                defaultValue={profile?.current_address || ""}
                className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Blood group</span>
              <select
                name="blood_group"
                defaultValue={profile?.blood_group || ""}
                className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
              >
                <option value="">—</option>
                {BLOOD_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Membership started from</span>
              <input
                type="date"
                name="membership_started_on"
                defaultValue={(profile?.membership_started_on || "").toString().slice(0, 10)}
                className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
              />
            </label>
            <button type="submit" className="rounded-full bg-maroon px-5 py-2.5 text-sm text-ivory">
              Save profile
            </button>
          </form>

          <form action={changePasswordAction} className="h-fit space-y-3 rounded-3xl bg-card p-5 shadow-[var(--shadow)]">
            <h2 className="font-serif text-2xl text-maroon">Change password</h2>
            <input type="hidden" name="locale" value={locale} />
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Current password</span>
              <input
                type="password"
                name="current_password"
                required
                className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-muted">New password</span>
              <input
                type="password"
                name="new_password"
                required
                minLength={8}
                className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-muted">Confirm new password</span>
              <input
                type="password"
                name="confirm_password"
                required
                minLength={8}
                className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
              />
            </label>
            <button type="submit" className="rounded-full border border-maroon px-5 py-2.5 text-sm text-maroon">
              Update password
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
