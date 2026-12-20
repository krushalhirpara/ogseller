import { notFound } from "next/navigation";
import { Logo, Theme } from "../shared";
import { configured, google } from "../../lib/config";
import AuthForm from "./form";
import Google from "./google";
import { oauthMessage } from "../../lib/oauth";
const titles: Record<string, string> = {
  login: "Welcome back",
  register: "Create your account",
  "forgot-password": "Find your account",
  "reset-password": "Set a new password",
  "verify-email": "Verify your email",
};
const info: Record<string, string> = {
  privacy:
    "OgSeller stores your contact details, business preferences and team memberships in Supabase. Business members can see shared business details and team identifiers. We use session cookies for access and local storage for your theme.",
  terms:
    "Use the preview only with business information you are authorised to manage. Demo figures are synthetic. No payments or report imports are available.",
  refunds:
    "Billing is inactive. No purchases or refunds are processed in this preview.",
};
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ screen: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const { screen } = await params;
  if (Object.hasOwn(info, screen))
    return (
      <section>
        <Logo />
        <h2 className="capitalize">{screen}</h2>
        <p>{info[screen]}</p>
      </section>
    );
  if (!Object.hasOwn(titles, screen)) notFound();
  const q = await searchParams;
  return (
    <main className="entry">
      <div className="pitch">
        <Logo />
        <div>
          <small>Seller workspace</small>
          <h2>
            Your Sales.
            <br />
            Your Profits.
            <br />
            <span>Your Control.</span>
          </h2>
          <p>
            Bring your marketplaces together and manage your business in one
            place.
          </p>
        </div>
        <a href="/demo">Explore the interactive demo →</a>
      </div>
      <div className="entryRight">
        <div className="between">
          <Logo />
          <Theme />
        </div>
        <h2>{titles[screen]}</h2>
        {q.oauthError && (
          <p className="notice mb-4" role="alert">
            {oauthMessage(q.oauthError)}
          </p>
        )}
        {google && (screen === "login" || screen === "register") && (
          <Google register={screen === "register"} configured={configured} />
        )}
        {q.reset && <p>Password updated. Sign in again.</p>}
        <AuthForm
          mode={screen}
          configured={configured}
          plan={
            ["Free", "Starter", "Growth", "Professional", "Annual"].includes(
              q.plan,
            )
              ? q.plan
              : ""
          }
        />
      </div>
    </main>
  );
}
