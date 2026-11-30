import Link from "next/link";
import { SimplePage } from "@/components/SimplePage";
import { requireLocale } from "@/lib/locale-page";
import { memberLoginAction } from "../actions";

export default async function ParishionersLoginPage({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/parishioners">["params"];
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await requireLocale(params);
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : "";
  const registered = sp.registered === "1";
  const resetDone = sp.reset === "1";

  const message =
    error === "1"
      ? locale === "ml"
        ? "ഉപയോക്തൃനാമം അല്ലെങ്കിൽ പാസ്‌വേഡ് തെറ്റാണ്."
        : "Incorrect username or password."
      : error === "pending"
        ? locale === "ml"
          ? "അക്കൗണ്ട് അംഗീകാരത്തിനായി കാത്തിരിക്കുന്നു."
          : "Your account is waiting for parish approval."
        : error === "inactive"
          ? locale === "ml"
            ? "അക്കൗണ്ട് നിർജ്ജീവമാണ്."
            : "This account is inactive."
          : error === "exists"
            ? locale === "ml"
              ? "അക്കൗണ്ട് നിലവിലുണ്ട് — ലോഗിൻ ചെയ്യുക."
              : "Account already exists — please sign in."
            : registered
              ? locale === "ml"
                ? "രജിസ്ട്രേഷൻ ലഭിച്ചു. ഇമെയിൽ സ്ഥിരീകരിച്ചു. അംഗീകാരത്തിന് ശേഷം ലോഗിൻ ചെയ്യാം."
                : "Sign-up received and email verified. You can sign in after parish approval."
              : resetDone
                ? locale === "ml"
                  ? "പാസ്‌വേഡ് അപ്‌ഡേറ്റ് ചെയ്തു. ഇപ്പോൾ ലോഗിൻ ചെയ്യുക."
                  : "Password updated. You can sign in now."
                : null;

  return (
    <SimplePage
      locale={locale}
      title={{ en: "Directory sign in", ml: "ഡയറക്ടറി ലോഗിൻ" }}
      body={{
        en: "Use the username and password set after email verification.",
        ml: "ഇമെയിൽ സ്ഥിരീകരണത്തിന് ശേഷം സജ്ജമാക്കിയ യൂസർനെയിം/പാസ്‌വേഡ് ഉപയോഗിക്കുക.",
      }}
    >
      {message ? (
        <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{message}</p>
      ) : null}
      <form action={memberLoginAction} className="mt-6 max-w-md space-y-3 rounded-3xl bg-card p-6 shadow-[var(--shadow)]">
        <input type="hidden" name="locale" value={locale} />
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
            className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
          />
        </label>
        <button type="submit" className="rounded-full bg-maroon px-5 py-2.5 text-sm text-ivory">
          Sign in
        </button>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm">
          <Link href={`/${locale}/parishioners/register`} className="font-semibold text-maroon hover:underline">
            Sign up
          </Link>
          <Link href={`/${locale}/parishioners/forgot-password`} className="text-muted hover:text-maroon hover:underline">
            Forgot password?
          </Link>
        </div>
      </form>
    </SimplePage>
  );
}
