import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { redirect } from "next/navigation";
import { url, key, options, configured } from "./config";
export async function client(persist?: boolean, readonly = false) {
  const jar = await cookies();
  const remember = persist ?? jar.get("sh-persist")?.value === "yes";
  if (persist !== undefined)
    jar.set(
      "sh-persist",
      persist ? "yes" : "no",
      options({ maxAge: persist ? 31536000 : 0 }, true),
    );
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(items) {
        if (!readonly)
          for (const item of items)
            jar.set(item.name, item.value, options(item.options, remember));
      },
    },
  });
}
export async function account(readonly = true, onboarding = false) {
  if (!configured) redirect("/login");
  const db = await client(undefined, readonly);
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");
  if (!user.email_confirmed_at) redirect("/verify-email");
  const access = await workspaceAccess(db, user);
  if (access === "error") redirect("/login?schema=1");
  if (access === "blocked") redirect("/login?suspended=1");
  if (!onboarding) {
    const state = await registration(db, user.id);
    if (state === "error") redirect("/login?schema=1");
    if (state === "new" || state === "incomplete") redirect("/onboarding");
  }
  return { db, user, legacy: access === "workspace-v1" };
}

export async function registration(
  db: Awaited<ReturnType<typeof client>>,
  id: string,
) {
  const profile = await db
    .from("profiles")
    .select("mobile,is_super_admin")
    .eq("id", id)
    .maybeSingle();
  if (profile.error) {
    reportDatabaseFailure(profile.error, profile.status);
    return "error";
  }
  if (profile.data?.is_super_admin) return "admin";
  if (!profile.data) return "new";
  if (!profile.data.mobile) return "incomplete";
  const memberships = await db
    .from("business_members")
    .select(
      "business_id,businesses!inner(id,business_settings!inner(business_id),marketplace_accounts!inner(marketplace))",
    )
    .eq("user_id", id)
    .limit(1);
  if (memberships.error) {
    reportDatabaseFailure(memberships.error, memberships.status);
    return "error";
  }
  return memberships.data.length ? "registered" : "incomplete";
}

function reportDatabaseFailure(error: { code: string }, status: number) {
  if (process.env.NODE_ENV === "development")
    console.warn("Registration check", {
      code: /^(PGRST[0-9]{3}|[0-9A-Z]{5})$/.test(error.code)
        ? error.code
        : "unknown",
      status,
    });
}

// Only support the original workspace schema when both later columns are
// demonstrably absent. An RPC denial or connectivity error never qualifies.
export async function workspaceAccess(
  db: Awaited<ReturnType<typeof client>>,
  user: User,
) {
  if (
    !user.email_confirmed_at ||
    user.app_metadata?.suspended === true ||
    (user.banned_until && Date.parse(user.banned_until) > Date.now())
  )
    return "blocked";
  const enabled = await db.rpc("access_enabled");
  if (!enabled.error) return enabled.data === true ? "current" : "blocked";
  if (
    enabled.error.code === "PGRST202" &&
    enabled.status === 404 &&
    process.env.VERCEL_ENV !== "production" &&
    process.env.SITE_URL === "http://localhost:3000"
  ) {
    const [suspension, brand, base] = await Promise.all([
      db.from("profiles").select("suspended").limit(0),
      db.from("businesses").select("brand").limit(0),
      db.from("profiles").select("id,mobile,is_super_admin").limit(0),
    ]);
    if (
      suspension.error?.code === "42703" &&
      brand.error?.code === "42703" &&
      !base.error
    )
      return "workspace-v1";
  }
  reportDatabaseFailure(enabled.error, enabled.status);
  return "error";
}
