import { cookies } from "next/headers";
import { account } from "../../lib/server";
import { Logo, Theme } from "../shared";
import Editor from "../editor";
import { logout } from "../../lib/auth";
import { joinTeam } from "../../lib/save";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const { user, db, legacy } = await account(true, true);
  const q = await searchParams;
  const { data } = await db
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();
  const m = user.user_metadata;
  return (
    <main className="setup">
      <div className="between">
        <Logo />
        <Theme />
        <form action={logout}>
          <button>Logout</button>
        </form>
      </div>
      <h2>Set up your business</h2>
      {(await cookies()).get("og-verified")?.value === "yes" && (
        <p className="authSuccess" role="status">
          Email verified. Finish setting up your business.
        </p>
      )}
      {q.failed && (
        <p role="alert">
          Could not prepare your profile. Check the details and database setup.
        </p>
      )}
      {data && (
        <p className="notice break-all">
          Your team ID · {data.id} <a href="/dashboard">Open dashboard →</a>
        </p>
      )}
      <details className="mb-4">
        <summary>Joining an existing team?</summary>
        <p className="my-3">
          Create your profile, then share your team ID with the owner. Once
          added, open the dashboard.
        </p>
        <form action={joinTeam} className="fields">
          <label>
            Full name
            <input
              required
              maxLength={120}
              name="full_name"
              defaultValue={String(m.full_name || "")}
            />
          </label>
          <label>
            Mobile
            <input
              required
              name="mobile"
              pattern="[6-9][0-9]{9}"
              defaultValue={String(m.mobile || "")}
            />
          </label>
          <label>
            <input required type="checkbox" name="terms" /> I accept the{" "}
            <a href="/terms" target="_blank" rel="noopener">
              terms of service
            </a>
            .
          </label>
          <button className="notice">Prepare team profile</button>
          <a href="/dashboard">Open dashboard</a>
        </form>
      </details>
      <Editor
        mode="onboarding"
        legacy={legacy}
        defaults={{
          owner_name: String(m.full_name || ""),
          name: String(m.business || ""),
          mobile: String(m.mobile || ""),
          email: user.email || "",
        }}
      />
    </main>
  );
}
