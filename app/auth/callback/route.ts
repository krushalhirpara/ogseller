import { googleProfile } from "../../../lib/oauth";
import { client } from "../../../lib/server";
import { configured, google } from "../../../lib/config";
function finish(location: string) {
  return new Response(null, {
    status: 303,
    headers: {
      Location: location,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const fail = (reason: string) => finish("/login?oauthError=" + reason);
  if (q.has("error") || q.has("error_code"))
    return fail(q.get("error") === "access_denied" ? "cancelled" : "provider");
  const code = q.get("code");
  if (!code || q.getAll("code").length !== 1) return fail("missing");
  if (!configured || !google) return fail("setup");
  try {
    const db = await client();
    const exchange = await db.auth.exchangeCodeForSession(code);
    if (exchange.error || !exchange.data.session) return fail("exchange");
    const {
      data: { user },
    } = await db.auth.getUser();
    if (
      !user?.email_confirmed_at ||
      !user.email ||
      user.id !== exchange.data.user.id ||
      !user.identities?.some((i) => i.provider === "google")
    ) {
      await db.auth.signOut({ scope: "local" });
      return fail("identity");
    }
    const { name } = googleProfile(user);
    // Only initialize missing profiles. Keep seller edits, phone and privileges intact.
    const profile = await db
      .from("profiles")
      .upsert(
        { id: user.id, full_name: name },
        { onConflict: "id", ignoreDuplicates: true },
      );
    if (profile.error) return fail("profile");
    const workspaces = await db
      .from("business_members")
      .select(
        "business_id,businesses!inner(id,business_settings!inner(business_id),marketplace_accounts!inner(marketplace))",
      )
      .eq("user_id", user.id)
      .limit(1);
    if (workspaces.error) return fail("profile");
    return finish(workspaces.data.length ? "/dashboard" : "/onboarding");
  } catch {
    return fail("connection");
  }
}
