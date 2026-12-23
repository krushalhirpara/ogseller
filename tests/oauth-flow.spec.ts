import { test, expect } from "@playwright/test";
import { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createHash, randomUUID } from "node:crypto";

// No real project keys, accounts or network. Exercise the installed SDK and the route together.
test("OAuth exchange, registration boundaries, refresh, logout and replay", async () => {
  const original = globalThis.fetch;
  const before = { ...process.env };
  const url = "https://fixture.supabase.co",
    key = "sb_publishable_fixture",
    site = "http://localhost:3000";
  Object.assign(process.env, {
    GOOGLE_LOGIN: "true",
    SITE_URL: site,
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
  });
  const user = {
    id: randomUUID(),
    email: "user@example.invalid",
    email_confirmed_at: new Date().toISOString(),
    identities: [
      { provider: "google", identity_data: { email_verified: true } },
    ],
    app_metadata: { provider: "google" },
    user_metadata: {},
  };
  let state = "registered",
    calls = 0,
    challenge = "",
    verified = false;
  globalThis.fetch = async (input, init) => {
    const path = new URL(String(input));
    if (path.origin !== url) throw Error("Unexpected outbound request");
    if (path.pathname === "/auth/v1/token") {
      calls++;
      const payload = JSON.parse(String(init?.body));
      verified =
        createHash("sha256")
          .update(payload.code_verifier)
          .digest("base64url") === challenge;
      if (!verified || state === "expired")
        return Response.json(
          { error_code: "flow_state_expired", msg: "Expired" },
          { status: 400, headers: { "X-Supabase-Api-Version": "2024-01-01" } },
        );
      return Response.json({
        access_token: randomUUID(),
        refresh_token: randomUUID(),
        expires_in: 3600,
        token_type: "bearer",
        user,
      });
    }
    if (path.pathname === "/auth/v1/user") return Response.json(user);
    if (path.pathname === "/auth/v1/logout")
      return new Response(null, { status: 204 });
    if (path.pathname === "/rest/v1/rpc/access_enabled")
      return state === "schema" || state.startsWith("legacy")
        ? Response.json(
            { code: "PGRST202", message: "Missing" },
            { status: 404 },
          )
        : Response.json(state !== "suspended");
    if (state.startsWith("legacy") && path.searchParams.get("limit") === "0") {
      if (
        path.searchParams.get("select") === "suspended" ||
        path.searchParams.get("select") === "brand"
      )
        return Response.json(
          { code: "42703", message: "Missing column" },
          { status: 400 },
        );
      return Response.json([]);
    }
    if (path.pathname === "/rest/v1/profiles" && init?.method === "POST")
      return new Response(null, { status: 201 });
    if (path.pathname === "/rest/v1/profiles" && init?.method === "GET")
      return Response.json(
        state === "unknown" || state === "legacy-new"
          ? []
          : [{ mobile: "9876543210", is_super_admin: false }],
      );
    if (path.pathname === "/rest/v1/business_members")
      return Response.json(
        state === "incomplete" ? [] : [{ business_id: randomUUID() }],
      );
    return new Response(null, { status: 403 });
  };
  try {
    const { GET } = await import("../app/auth/callback/route");
    for (const [scenario, intent, dest] of [
      ["registered", "login", "/dashboard"],
      ["unknown", "login", "/register?oauthError=registration"],
      ["unknown", "register", "/onboarding"],
      ["incomplete", "login", "/onboarding"],
      ["suspended", "login", "/login?suspended=1"],
      ["legacy-new", "login", "/register?oauthError=registration"],
      ["legacy-new", "register", "/onboarding"],
      ["legacy-active", "login", "/dashboard"],
      ["legacy-suspended", "login", "/login?suspended=1"],
      ["schema", "login", "/login?oauthError=profile"],
      ["expired", "login", "/login?oauthError=expired"],
      ["registered", "login", "/dashboard"],
    ]) {
      state = scenario;
      Object.assign(user.app_metadata, {
        suspended: scenario === "legacy-suspended",
      });
      const cookies = new Map<string, string>();
      const client = () =>
        createServerClient(url, key, {
          cookies: {
            getAll: () =>
              Array.from(cookies, ([name, value]) => ({ name, value })),
            setAll: (items) => {
              for (const c of items)
                if (c.value) cookies.set(c.name, c.value);
                else cookies.delete(c.name);
            },
          },
        });
      const start = await client().auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: site + "/auth/callback",
          skipBrowserRedirect: true,
        },
      });
      challenge = new URL(start.data.url!).searchParams.get("code_challenge")!;
      cookies.set("og-oauth", intent + "." + start.data.flowId);
      const address = site + "/auth/callback?code=" + randomUUID();
      const request = () =>
        new NextRequest(address, {
          headers: {
            host: "localhost:3000",
            cookie: Array.from(cookies, ([k, v]) => k + "=" + v).join("; "),
          },
        });
      const initial = calls;
      verified = false;
      const [r, duplicate] = await Promise.all([
        GET(request()),
        GET(request()),
      ]);
      expect(r.headers.get("location"), scenario).toBe(dest);
      expect(verified).toBe(true);
      expect(calls).toBe(initial + 1);
      expect(duplicate.headers.get("location")).toBe(
        "/login?oauthError=expired",
      );
      const issued = r.cookies
        .getAll()
        .filter((c) => c.value && c.name.endsWith("-auth-token"));
      if (dest.startsWith("/login") || dest.startsWith("/register")) {
        expect(issued.length).toBe(0);
        continue;
      }
      expect(issued.length).toBe(1);
      expect(
        issued.every(
          (c) => c.httpOnly && c.path === "/" && c.sameSite === "lax",
        ),
      ).toBe(true);
      for (const c of r.cookies.getAll())
        if (c.value) cookies.set(c.name, c.value);
        else cookies.delete(c.name);
      expect((await client().auth.getUser()).data.user?.id).toBe(user.id);
      expect(
        (await client().auth.signOut({ scope: "local" })).error === null,
      ).toBe(true);
      expect((await client().auth.getUser()).data.user === null).toBe(true);
    }
  } finally {
    globalThis.fetch = original;
    process.env = before;
  }
});
