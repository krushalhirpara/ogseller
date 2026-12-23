import { siteOrigin } from "../../../lib/site";
import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { configured, google, key, options, url } from "../../../lib/config";
import { callbackUrl, googleProfile } from "../../../lib/oauth";
import { registration, workspaceAccess } from "../../../lib/server";

const used = new Map<string, number>();
function reserve(code: string) {
  const now = Date.now();
  for (const [digest, expiry] of used) if (expiry <= now) used.delete(digest);
  const digest = createHash("sha256").update(code).digest("hex");
  if (used.has(digest) || used.size >= 4096) return false;
  used.set(digest, now + 300000);
  return true;
}

function log(stage: string, error?: { code?: string; status?: number } | null) {
  const code = error?.code;
  if (process.env.NODE_ENV === "development")
    console.warn("Google OAuth", {
      stage,
      code:
        code && /^[a-z_]{2,60}$|^PGRST[0-9]{3}$|^[0-9]{5}$/.test(code)
          ? code
          : "unknown",
      status: Number.isInteger(error?.status) ? error?.status : null,
    });
}
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const response = (path: string) =>
    new NextResponse(null, {
      status: 303,
      headers: {
        Location: path,
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  const fail = (reason: string) => response("/login?oauthError=" + reason);
  if (q.has("error") || q.has("error_code"))
    return fail(q.get("error") === "access_denied" ? "cancelled" : "provider");
  const code = q.get("code");
  if (!code || code.length > 2048 || q.getAll("code").length !== 1)
    return fail("missing");
  const site = callbackUrl(siteOrigin());
  if (!configured || !google || !site || req.headers.get("host") !== site.host)
    return fail("setup");
  const flow = /^(login|register)\.([a-f0-9]{32})$/i.exec(
    req.cookies.get("og-oauth")?.value ?? "",
  );
  if (!flow) {
    log("flow", { code: "missing_flow_cookie" });
    return fail("verifier");
  }
  const [, intent, flowId] = flow;
  if (
    !req.cookies
      .getAll()
      .some(
        (c) => c.name.endsWith("-flow-" + flowId + "-code-verifier") && c.value,
      )
  ) {
    log("flow", { code: "pkce_code_verifier_not_found" });
    return fail("verifier");
  }
  if (!reserve(code)) return fail("expired");
  // Stage all SSR writes. Only release the session after identity and registration checks.
  const success = response("/onboarding");
  const jar = new Map(req.cookies.getAll().map((c) => [c.name, c.value]));
  const db = createServerClient(url, key, {
    cookies: {
      getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
      setAll(items, headers) {
        for (const { name, value, options: o } of items) {
          if (o.maxAge === 0) jar.delete(name);
          else jar.set(name, value);
          success.cookies.set(name, value, options(o, true));
        }
        for (const [name, value] of Object.entries(headers))
          success.headers.set(name, value);
      },
    },
  });
  try {
    const exchange = await db.auth.exchangeCodeForSession(code, { flowId });
    if (exchange.error || !exchange.data.session) {
      const e = exchange.error;
      log("exchange", e);
      if (
        e?.code === "pkce_code_verifier_not_found" ||
        e?.code === "bad_code_verifier"
      )
        return fail("verifier");
      if (
        [
          "flow_state_expired",
          "flow_state_not_found",
          "invalid_grant",
        ].includes(e?.code || "")
      )
        return fail("expired");
      return fail(e?.status === 0 ? "connection" : "exchange");
    }
    async function deny(result: NextResponse) {
      await db.auth.signOut({ scope: "local" }).catch(() => {});
      return result;
    }
    const {
      data: { user },
      error,
    } = await db.auth.getUser();
    if (
      error ||
      !user?.email_confirmed_at ||
      !user.email ||
      user.id !== exchange.data.user.id ||
      !user.identities?.some(
        (i) =>
          i.provider === "google" &&
          i.identity_data?.email_verified === true &&
          (!i.identity_data.email ||
            String(i.identity_data.email).toLowerCase() ===
              user.email?.toLowerCase()),
      )
    ) {
      log("identity", error);
      return deny(fail("identity"));
    }
    const access = await workspaceAccess(db, user);
    if (access === "error") return deny(fail("profile"));
    if (access === "blocked") return deny(response("/login?suspended=1"));
    const state = await registration(db, user.id);
    if (state === "error") {
      log("profile");
      return deny(fail("profile"));
    }
    if (state === "new" && intent === "login")
      return deny(response("/register?oauthError=registration"));
    if (state === "new") {
      const { error } = await db
        .from("profiles")
        .upsert(
          { id: user.id, full_name: googleProfile(user).name },
          { ignoreDuplicates: true },
        );
      if (error) return deny(fail("profile"));
    }
    success.headers.set(
      "Location",
      state === "admin"
        ? "/admin"
        : state === "registered"
          ? "/dashboard"
          : "/onboarding",
    );
    success.cookies.set(
      "sh-persist",
      "yes",
      options({ maxAge: 31536000 }, true),
    );
    success.cookies.set("og-oauth", "", options({ maxAge: 0 }, true));
    return success;
  } catch {
    log("connection");
    return fail("connection");
  }
}
