import Link from "next/link";
import { SimplePage } from "@/components/SimplePage";
import { requireLocale } from "@/lib/locale-page";
import { completePasswordResetAction } from "../actions";

export default async function ResetPasswordPage({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/parishioners">["params"];
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await requireLocale(params);
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const error = typeof sp.error === "string" ? sp.error : "";

  const message =
    error === "token"
      ? "This reset link is invalid or has expired. Request a new one."
      : error === "password"
        ? "Password must be at least 8 characters and match confirmation."
        : error === "missing"
          ? "Fill every field."
          : token
            ? "Choose a new password for your account."
            : "Open the link from your email to continue.";

  return (
    <SimplePage
      locale={locale}
      title={{ en: "Set new password", ml: "പുതിയ പാസ്‌വേഡ്" }}
      body={{
        en: "This page is reached from the email reset link (valid for 6 hours).",
        ml: "ഇമെയിലിലെ റീസെറ്റ് ലിങ്ക് വഴി ഇവിടെ എത്തുക (6 മണിക്കൂർ സാധു).",
      }}
    >
      <p className="mt-4 rounded-2xl bg-ivory-deep/60 px-4 py-3 text-sm text-muted">{message}</p>
      {token ? (
        <form
          action={completePasswordResetAction}
          className="mt-6 max-w-md space-y-3 rounded-3xl bg-card p-6 shadow-[var(--shadow)]"
        >
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="token" value={token} />
          <label className="block text-sm">
            <span className="mb-1 block text-muted">New password</span>
            <input
              type="password"
              name="password"
              required
              minLength={8}
              className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-muted">Confirm password</span>
            <input
              type="password"
              name="confirm"
              required
              minLength={8}
              className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
            />
          </label>
          <button type="submit" className="rounded-full bg-maroon px-5 py-2.5 text-sm text-ivory">
            Update password
          </button>
        </form>
      ) : (
        <p className="mt-4 text-sm">
          <Link href={`/${locale}/parishioners/forgot-password`} className="text-maroon hover:underline">
            Request a new reset link
          </Link>
        </p>
      )}
    </SimplePage>
  );
}
