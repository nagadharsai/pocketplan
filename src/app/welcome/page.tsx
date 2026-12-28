import { redirect } from "next/navigation";
import { MoneyProvider } from "@/components/Money";
import { Onboarding, type Step } from "@/components/Onboarding";
import { COUNTRIES, countryOf } from "@/lib/countries";
import { getUser, userTz } from "@/lib/data";
import { fmtFor } from "@/lib/format";
import { addChoices } from "@/lib/providers";
import { currentEnv } from "@/lib/setup";

// First run: the app layout sends new users here until onboarding is done (profile.onboarding, Onboarding.tsx).
// No country yet starts at the country picker; otherwise it resumes at the saved step.
export default async function WelcomePage() {
  const [{ user, supabase }, tz] = await Promise.all([getUser(), userTz()]);
  if (!user) redirect("/login");
  const profile = user.user_metadata?.profile ?? {};
  if (profile.country && (!profile.onboarding || profile.onboarding === "done")) redirect("/");
  // Show only this user's manual accounts, even when partner sharing is enabled.
  const { data: manual } = await supabase.from("accounts").select("id, name, custom_name, mask").eq("manual", true).eq("user_id", user.id);
  const accounts = (manual ?? []).map((a) => ({ id: a.id, label: `${a.custom_name || a.name}${a.mask ? ` ··${a.mask}` : ""}` }));
  const step = (profile.country ? profile.onboarding : "country") as Step;
  // Setup step 3 already asked where they live. Onboarding uses that instead of asking again. "Somewhere else" still asks, for the currency.
  const setupCountry = COUNTRIES.some((c) => c.code === currentEnv().BROKE_COUNTRY) ? currentEnv().BROKE_COUNTRY : undefined;
  return (
    <MoneyProvider fmt={{ ...fmtFor(profile), tz }}>
      <main className="min-h-screen bg-canvas px-4 py-10 md:py-16 flex justify-center">
        <Onboarding accounts={accounts} profile={profile} start={step} setupCountry={setupCountry} choices={addChoices(countryOf(profile.country ?? setupCountry).code)} />
      </main>
    </MoneyProvider>
  );
}
