import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MemberFields } from "@/components/admin/MemberFields";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { dbConfigured } from "@/lib/db";
import { getFamily, listMembersByFamily } from "@/lib/directory/repository";
import {
  activateFamilyAction,
  deactivateFamilyAction,
  deleteFamilyAction,
  deleteMemberAction,
  deactivateMemberAction,
  saveFamilyAction,
  saveMemberAction,
} from "../actions";

export default async function AdminFamilyPage({
  params,
}: {
  params: Promise<{ familyId: string }>;
}) {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");
  if (!dbConfigured()) redirect("/admin/directory");

  const { familyId: raw } = await params;
  const familyId = Number(raw);
  if (!familyId) notFound();

  const family = await getFamily(familyId);
  if (!family) notFound();
  const members = await listMembersByFamily(familyId);

  return (
    <main>
      <p className="text-sm">
        <Link href="/admin/directory" className="text-maroon hover:underline">
          ← Directory
        </Link>
      </p>
      <h2 className="mt-2 font-serif text-3xl text-maroon">{family.family_head_name}</h2>
      <p className="mt-1 text-muted">Church code {family.church_code}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {family.is_active ? (
          <form action={deactivateFamilyAction}>
            <input type="hidden" name="id" value={family.id} />
            <button type="submit" className="rounded-full border border-amber-700 px-3 py-1.5 text-sm text-amber-800">
              Deactivate family
            </button>
          </form>
        ) : (
          <form action={activateFamilyAction}>
            <input type="hidden" name="id" value={family.id} />
            <button type="submit" className="rounded-full border border-green-700 px-3 py-1.5 text-sm text-green-800">
              Reactivate family
            </button>
          </form>
        )}
        <form action={deleteFamilyAction}>
          <input type="hidden" name="id" value={family.id} />
          <button type="submit" className="rounded-full border border-red-700 px-3 py-1.5 text-sm text-red-700">
            Delete family
          </button>
        </form>
      </div>

      <section className="mt-8 rounded-3xl bg-white p-5 shadow-sm">
        <h3 className="font-serif text-2xl text-maroon">Edit family head</h3>
        <form action={saveFamilyAction} className="mt-4 space-y-4">
          <input type="hidden" name="id" value={family.id} />
          <MemberFields headMode includeNotes defaults={family} />
          <button type="submit" className="rounded-full bg-maroon px-5 py-2.5 text-sm text-ivory">
            Save changes
          </button>
        </form>
      </section>

      <section className="mt-10 space-y-3">
        <h3 className="font-serif text-2xl text-maroon">Family members</h3>
        {members.map((member) => (
          <article key={member.id} className="rounded-2xl bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-medium">
                  {member.name}
                  {member.is_family_head ? " (head)" : ""}
                </p>
                <p className="text-sm text-muted">
                  {[
                    member.relationship,
                    member.mobile,
                    member.email,
                    [member.location, member.country].filter(Boolean).join(", ") || null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No contact yet"}
                  {member.is_active ? "" : " · deactivated"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/admin/directory/${familyId}/member/${member.id}`}
                  className="text-sm font-semibold text-maroon hover:underline"
                >
                  Edit
                </Link>
                {!member.is_family_head ? (
                  <>
                    <form action={deactivateMemberAction}>
                      <input type="hidden" name="id" value={member.id} />
                      <input type="hidden" name="family_id" value={familyId} />
                      <button type="submit" className="text-sm text-amber-800">
                        Deactivate
                      </button>
                    </form>
                    <form action={deleteMemberAction}>
                      <input type="hidden" name="id" value={member.id} />
                      <input type="hidden" name="family_id" value={familyId} />
                      <button type="submit" className="text-sm text-red-700">
                        Delete
                      </button>
                    </form>
                  </>
                ) : null}
              </div>
            </div>
          </article>
        ))}
      </section>

      <section className="mt-8 rounded-3xl bg-white p-5 shadow-sm">
        <h3 className="font-serif text-2xl text-maroon">Add family member</h3>
        <form action={saveMemberAction} className="mt-4 space-y-4">
          <input type="hidden" name="family_id" value={familyId} />
          <MemberFields
            includeRelationship
            defaults={{
              church_code: family.church_code,
              prayer_group: family.prayer_group,
              permanent_address: family.permanent_address,
              current_address: family.current_address,
              home_phone: family.home_phone,
            }}
          />
          <button type="submit" className="rounded-full bg-maroon px-5 py-2.5 text-sm text-ivory">
            Add member
          </button>
        </form>
      </section>
    </main>
  );
}
