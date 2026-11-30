import { SimplePage } from "@/components/SimplePage";
import { requireLocale } from "@/lib/locale-page";
import { completeRegistrationAction } from "../../actions";

export default async function ParishionersVerifyPage({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/parishioners">["params"];
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await requireLocale(params);
  const sp = await searchParams;
  const email = typeof sp.email === "string" ? sp.email : "";
  const error = typeof sp.error === "string" ? sp.error : "";

  const message =
    error === "missing"
      ? "Fill every field."
      : error === "password"
        ? "Password must be at least 8 characters and match confirmation."
        : error === "otp"
          ? "OTP is invalid or expired."
          : error === "username"
            ? "That username is taken."
            : email
              ? `We sent a code to ${email}.`
              : "Start again from registration.";

  return (
    <SimplePage
      locale={locale}
      title={{ en: "Verify & set password", ml: "OTP സ്ഥിരീകരിച്ച് പാസ്‌വേഡ്" }}
      body={{
        en: "Email OTP verification is required. Then set username and password. Parish admin approval is still needed before you can open the directory.",
        ml: "ഇമെയിൽ OTP നിർബന്ധം. ശേഷം യൂസർനെയിം/പാസ്‌വേഡ് സജ്ജമാക്കുക. അംഗീകാരത്തിന് ശേഷം ഡയറക്ടറി തുറക്കാം.",
      }}
    >
      <p className="mt-4 rounded-2xl bg-ivory-deep/60 px-4 py-3 text-sm text-muted">{message}</p>
      <form
        action={completeRegistrationAction}
        className="mt-6 max-w-md space-y-3 rounded-3xl bg-card p-6 shadow-[var(--shadow)]"
      >
        <input type="hidden" name="locale" value={locale} />
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Email</span>
          <input
            type="email"
            name="email"
            required
            defaultValue={email}
            className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">OTP code</span>
          <input name="otp" required inputMode="numeric" className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Username</span>
          <input name="username" required minLength={3} className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2" />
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
          Complete registration
        </button>
      </form>
    </SimplePage>
  );
}
