import Link from "next/link";
import { SimplePage } from "@/components/SimplePage";
import { requireLocale } from "@/lib/locale-page";

export default async function ForgotPasswordPage({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/parishioners">["params"];
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await requireLocale(params);
  const sp = await searchParams;
  const sent = sp.sent === "1";
  const error = typeof sp.error === "string" ? sp.error : "";

  return (
    <SimplePage
      locale={locale}
      title={{ en: "Forgot password", ml: "പാസ്‌വേഡ് മറന്നോ" }}
      body={{
        en: "Enter the email registered for your directory account. If it matches, we will send a reset link valid for 6 hours.",
        ml: "രജിസ്റ്റർ ചെയ്ത ഇമെയിൽ നൽകുക. പൊരുത്തപ്പെട്ടാൽ 6 മണിക്കൂർ സാധുവായ റീസെറ്റ് ലിങ്ക് അയയ്ക്കും.",
      }}
    >
      {sent ? (
        <p className="mt-4 rounded-2xl bg-green-50 px-4 py-3 text-sm text-green-900">
          If that email is registered, a password reset link has been sent. Check your inbox (and spam).
        </p>
      ) : null}
      {error === "smtp" ? (
        <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Could not send email right now. Try again later or contact the parish office.
        </p>
      ) : null}
      <form
        method="post"
        action="/api/directory/forgot-password"
        className="mt-6 max-w-md space-y-3 rounded-3xl bg-card p-6 shadow-[var(--shadow)]"
      >
        <input type="hidden" name="locale" value={locale} />
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Registered email</span>
          <input type="email" name="email" required className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2" />
        </label>
        <button type="submit" className="rounded-full bg-maroon px-5 py-2.5 text-sm text-ivory">
          Send reset link
        </button>
      </form>
      <p className="mt-4 text-sm text-muted">
        <Link href={`/${locale}/parishioners/login`} className="text-maroon hover:underline">
          Back to sign in
        </Link>
      </p>
    </SimplePage>
  );
}
