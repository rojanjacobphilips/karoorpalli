import Link from "next/link";
import { ParishForm } from "@/components/ParishForm";
import { SimplePage } from "@/components/SimplePage";
import { dbConfigured } from "@/lib/db";
import { requireLocale } from "@/lib/locale-page";
import { getApprovedMemberUser } from "@/lib/member-auth";

export default async function Page({ params }: PageProps<"/[locale]/parishioners">) {
  const locale = await requireLocale(params);
  const member = dbConfigured() ? await getApprovedMemberUser() : null;

  return (
    <SimplePage
      locale={locale}
      title={{ en: "Parishioners corner", ml: "ഇടവകാംഗങ്ങളുടെ ഇടം" }}
      body={{
        en: "Registered parish families can sign in to the private directory. Ask the parish office if you need your church membership code added first.",
        ml: "രജിസ്റ്റർ ചെയ്ത കുടുംബങ്ങൾക്ക് ഡയറക്ടറി ലോഗിൻ ചെയ്യാം. ആദ്യം ചർച്ച് കോഡ് ഓഫീസിൽ ചേർക്കുക.",
      }}
    >
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {member ? (
          <Link
            href={`/${locale}/parishioners/portal`}
            className="rounded-3xl bg-maroon px-5 py-6 text-ivory shadow-[var(--shadow)]"
          >
            <h2 className="font-serif text-2xl">Open directory</h2>
            <p className="mt-2 text-sm text-ivory/85">Signed in as {member.username}</p>
          </Link>
        ) : (
          <>
            <Link
              href={`/${locale}/parishioners/login`}
              className="rounded-3xl bg-maroon px-5 py-6 text-ivory shadow-[var(--shadow)]"
            >
              <h2 className="font-serif text-2xl">{locale === "ml" ? "ലോഗിൻ" : "Sign in"}</h2>
              <p className="mt-2 text-sm text-ivory/85">
                {locale === "ml" ? "അംഗീകരിച്ച അക്കൗണ്ടുകൾക്ക്" : "For approved directory accounts"}
              </p>
            </Link>
            <Link
              href={`/${locale}/parishioners/register`}
              className="rounded-3xl bg-card px-5 py-6 shadow-[var(--shadow)]"
            >
              <h2 className="font-serif text-2xl text-maroon">{locale === "ml" ? "രജിസ്റ്റർ" : "Register"}</h2>
              <p className="mt-2 text-sm text-muted">
                {locale === "ml"
                  ? "ചർച്ച് കോഡ്, മൊബൈൽ, ഇമെയിൽ — OTP വഴി"
                  : "Church code, mobile and email — verify with email OTP"}
              </p>
            </Link>
          </>
        )}
      </div>

      <div className="mt-10 max-w-xl rounded-3xl bg-card p-6 shadow-[var(--shadow)]">
        <h2 className="mb-4 font-serif text-2xl text-maroon">
          {locale === "ml" ? "വിദേശത്തുള്ള കുടുംബം രജിസ്റ്റർ ചെയ്യുക" : "Register an NRI household"}
        </h2>
        <ParishForm
          locale={locale}
          type="nri-register"
          fields={[
            { name: "name", label: locale === "ml" ? "പേര്" : "Name", required: true },
            { name: "email", label: "Email", type: "email", required: true },
            {
              name: "message",
              label: locale === "ml" ? "രാജ്യം, വീട്ടുപേര്, ബന്ധം" : "Country, house name, family link in Karoor",
              textarea: true,
              required: true,
            },
          ]}
        />
      </div>
    </SimplePage>
  );
}
