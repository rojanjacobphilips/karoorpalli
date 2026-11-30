import Link from "next/link";
import { SimplePage } from "@/components/SimplePage";
import { requireLocale } from "@/lib/locale-page";
import { startRegistrationAction } from "../actions";

export default async function ParishionersRegisterPage({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/parishioners">["params"];
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await requireLocale(params);
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : "";

  const message =
    error === "missing"
      ? "All fields are required."
      : error === "nomatch"
        ? "No matching membership found. Ask the office to add your church code, email and mobile first."
        : error === "pending"
          ? "A registration for this member is already pending approval."
          : error === "smtp"
            ? "Could not send the email OTP. Try again later or contact the office."
            : null;

  return (
    <SimplePage
      locale={locale}
      title={{ en: "Register for directory", ml: "ഡയറക്ടറി രജിസ്റ്റർ" }}
      body={{
        en: "Enter the church membership code, mobile and email already recorded by the parish. We will email a one-time code.",
        ml: "ഓഫീസിൽ രേഖപ്പെടുത്തിയ ചർച്ച് കോഡ്, മൊബൈൽ, ഇമെയിൽ നൽകുക. OTP ഇമെയിലിലേക്ക് അയയ്ക്കും.",
      }}
    >
      {message ? (
        <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{message}</p>
      ) : null}
      <form
        action={startRegistrationAction}
        className="mt-6 max-w-md space-y-3 rounded-3xl bg-card p-6 shadow-[var(--shadow)]"
      >
        <input type="hidden" name="locale" value={locale} />
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Church membership code</span>
          <input name="church_code" required className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Mobile number</span>
          <input name="mobile" required className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Email</span>
          <input type="email" name="email" required className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2" />
        </label>
        <button type="submit" className="rounded-full bg-maroon px-5 py-2.5 text-sm text-ivory">
          Send email OTP
        </button>
      </form>
      <p className="mt-4 text-sm text-muted">
        <Link href={`/${locale}/parishioners/login`} className="text-maroon hover:underline">
          Already registered? Sign in
        </Link>
      </p>
    </SimplePage>
  );
}
