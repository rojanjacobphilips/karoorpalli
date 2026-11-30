import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { dbConfigured } from "@/lib/db";
import { LIVING_COUNTRIES } from "@/lib/directory/countries";
import { searchAdminMembers } from "@/lib/directory/repository";

export default async function AdminDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");

  if (!dbConfigured()) {
    return (
      <main>
        <h2 className="font-serif text-3xl text-maroon">Parish directory</h2>
        <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Set <code>DB_HOST</code>, <code>DB_NAME</code>, <code>DB_USER</code> and <code>DB_PASSWORD</code> in the
          environment, then restart the app.
        </p>
      </main>
    );
  }

  const sp = await searchParams;
  const name = typeof sp.name === "string" ? sp.name : "";
  const mobile = typeof sp.mobile === "string" ? sp.mobile : "";
  const location = typeof sp.location === "string" ? sp.location : "";
  const country = typeof sp.country === "string" ? sp.country : "";

  const families = await searchAdminMembers({ name, mobile, location, country });

  return (
    <main>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-3xl text-maroon">Parish directory</h2>
          <p className="mt-2 text-muted">
            Family heads only. Filters also match family members. Click a head to open the family.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/directory/new" className="rounded-full bg-maroon px-4 py-2 text-sm text-ivory">
            Add family
          </Link>
          <Link href="/admin/directory/requests" className="rounded-full border border-maroon px-4 py-2 text-sm text-maroon">
            Change requests
          </Link>
          <Link href="/admin/directory/users" className="rounded-full border border-maroon px-4 py-2 text-sm text-maroon">
            Login users
          </Link>
        </div>
      </div>

      <form className="mt-6 grid gap-3 rounded-3xl bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Name</span>
          <input
            name="name"
            defaultValue={name}
            placeholder="Head or family member"
            className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Mobile number</span>
          <input
            name="mobile"
            defaultValue={mobile}
            placeholder="Mobile / alt / home"
            className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Location</span>
          <input
            name="location"
            defaultValue={location}
            placeholder="City / place"
            className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Living country</span>
          <select
            name="country"
            defaultValue={country}
            className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
          >
            <option value="">All countries</option>
            {LIVING_COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
          <button type="submit" className="rounded-full bg-maroon px-5 py-2.5 text-sm text-ivory">
            Filter
          </button>
          <Link href="/admin/directory" className="rounded-full border border-maroon/30 px-5 py-2.5 text-sm text-maroon">
            Clear
          </Link>
        </div>
      </form>

      <section className="mt-8 space-y-2">
        <h3 className="font-serif text-2xl text-maroon">Families ({families.length})</h3>
        {families.length === 0 ? (
          <p className="rounded-2xl bg-white p-4 text-sm text-muted">No families match these filters.</p>
        ) : null}
        {families.map((head) => (
          <Link
            key={head.family_id}
            href={`/admin/directory/${head.family_id}`}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm hover:bg-ivory"
          >
            <div>
              <p className="font-medium">{head.name}</p>
              <p className="text-sm text-muted">
                Code {head.church_code || head.family_church_code}
                {head.mobile ? ` · ${head.mobile}` : ""}
                {head.location || head.country
                  ? ` · ${[head.location, head.country].filter(Boolean).join(", ")}`
                  : ""}
                {!head.is_active || !head.family_is_active ? " · deactivated" : ""}
              </p>
            </div>
            <span className="text-sm font-semibold text-maroon">Open family →</span>
          </Link>
        ))}
      </section>
    </main>
  );
}
