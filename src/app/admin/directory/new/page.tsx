import Link from "next/link";
import { redirect } from "next/navigation";
import { MemberFields } from "@/components/admin/MemberFields";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { dbConfigured } from "@/lib/db";
import { saveFamilyAction } from "../actions";

export default async function AdminDirectoryNewFamilyPage() {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");
  if (!dbConfigured()) redirect("/admin/directory");

  return (
    <main>
      <p className="text-sm">
        <Link href="/admin/directory" className="text-maroon hover:underline">
          ← Directory
        </Link>
      </p>
      <h2 className="mt-2 font-serif text-3xl text-maroon">Add family</h2>
      <p className="mt-2 text-muted">Create the family head first, then add other members from the family page.</p>
      <form action={saveFamilyAction} className="mt-6 space-y-4 rounded-3xl bg-white p-5 shadow-sm">
        <MemberFields headMode includeNotes />
        <button type="submit" className="rounded-full bg-maroon px-5 py-2.5 text-sm text-ivory">
          Save family
        </button>
      </form>
    </main>
  );
}
