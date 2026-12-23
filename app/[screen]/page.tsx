import { cookies } from "next/headers";
import { pendingEmail, otpLength } from "../../lib/email-flow";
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
import { pages } from "../../lib/pages";
import { Footer } from "../marketing";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ screen: string }>;
}) {
  const { screen } = await params;
  if (Object.hasOwn(pages, screen))
    return {
      title: pages[screen][0] + " | OgSeller",
      description: pages[screen][1],
      alternates: { canonical: "/" + screen },
    };
  return {
    title: (titles[screen] || "Account") + " | OgSeller",
    robots: { index: false },
  };
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ screen: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const { screen } = await params;
  if (Object.hasOwn(pages, screen)) {
    const [heading, intro, body] = pages[screen];
    return (
      <>
        <main className="wrap py-8">
          <div className="between">
            <Logo />
            <Theme />
          </div>
          <article className="max-w-3xl mx-auto py-12 fields">
            <a href="/">Home / {heading}</a>
            <h2>{heading}</h2>
            <p className="text-lg">{intro}</p>
            <p>{body}</p>
            {screen === "privacy" && (
              <a href="/razorpay-privacy">Razorpay Privacy Policy</a>
            )}
            {screen === "terms" && (
              <a href="/razorpay-terms">Razorpay Terms of Service</a>
            )}
            {["privacy", "terms", "refunds", "cookies", "disclaimer"].includes(
              screen,
            ) && (
              <p className="notice">Draft for legal review before launch.</p>
            )}
            {(screen === "marketplaces" ||
              screen.endsWith("-reconciliation")) && (
              <div className="flex flex-wrap gap-4">
                {["Meesho", "Myntra", "Amazon", "Flipkart"].map((m) => (
                  <a key={m} href={"/" + m.toLowerCase() + "-reconciliation"}>
                    {m}
                  </a>
                ))}
              </div>
            )}
            <div className="flex gap-4 flex-wrap">
              <a href="/demo">Explore demo</a>
              <a href="/tools">Seller tools</a>
              <a href="/dashboard/support">Support</a>
              <a href="/#Pricing">Compare plans</a>
            </div>
          </article>
        </main>
        <Footer />
      </>
    );
  }
  if (!Object.hasOwn(titles, screen)) notFound();
  const q = await searchParams;
  const pending =
    screen === "verify-email" || screen === "reset-password"
      ? await pendingEmail(screen === "reset-password")
      : null;
  const resetDone =
    screen === "login" &&
    q.reset === "1" &&
    (await cookies()).get("og-reset")?.value === "done";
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
        {q.schema && (
          <p role="alert">
            Workspace unavailable. Check connectivity and pending database
            migrations.
          </p>
        )}
        {q.suspended && (
          <p role="alert">This account is suspended. Contact support.</p>
        )}
        {q.oauthError && (
          <p className="notice mb-4" role="alert">
            {oauthMessage(q.oauthError)}{" "}
            {screen !== "register" && q.oauthError === "registration" && (
              <a href="/register">Register</a>
            )}
          </p>
        )}
        {google && (screen === "login" || screen === "register") && (
          <Google
            requireEmail={
              screen === "register" && process.env.GOOGLE_SIGNUP_HOOK === "true"
            }
            register={screen === "register"}
            configured={configured}
          />
        )}
        {screen === "register" && q.incomplete && (
          <p role="alert">
            Complete your registration to access your dashboard. Use your
            existing email and password to resume.
          </p>
        )}
        {resetDone && (
          <p className="authSuccess" role="status">
            Password updated. Sign in again.
          </p>
        )}
        <AuthForm
          initialEmail={pending?.email || ""}
          remaining={pending?.remaining || 0}
          digits={otpLength}
          mode={screen === "register" && q.incomplete ? "resume" : screen}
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
