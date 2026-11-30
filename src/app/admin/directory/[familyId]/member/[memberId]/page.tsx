import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MemberFields } from "@/components/admin/MemberFields";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { dbConfigured } from "@/lib/db";
import { getMember } from "@/lib/directory/repository";
import { saveMemberAction } from "../../../actions";

export default async function AdminMemberEditPage({
  params,
}: {
  params: Promise<{ familyId: string; memberId: string }>;
}) {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");
  if (!dbConfigured()) redirect("/admin/directory");

  const { familyId: familyRaw, memberId: memberRaw } = await params;
  const familyId = Number(familyRaw);
  const memberId = Number(memberRaw);
  const member = await getMember(memberId);
  if (!member || member.family_id !== familyId) notFound();

  return (
    <main>
      <p className="text-sm">
        <Link href={`/admin/directory/${familyId}`} className="text-maroon hover:underline">
          ← Family
        </Link>
      </p>
      <h2 className="mt-2 font-serif text-3xl text-maroon">Edit {member.name}</h2>
      <form action={saveMemberAction} className="mt-6 space-y-4 rounded-3xl bg-white p-5 shadow-sm">
        <input type="hidden" name="id" value={member.id} />
        <input type="hidden" name="family_id" value={familyId} />
        <MemberFields includeRelationship defaults={member} />
        <button type="submit" className="rounded-full bg-maroon px-5 py-2.5 text-sm text-ivory">
          Save member
        </button>
      </form>
    </main>
  );
}
