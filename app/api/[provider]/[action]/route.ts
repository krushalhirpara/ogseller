import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { siteOrigin } from "../../../../lib/site";
import { account } from "../../../../lib/server";
import { url } from "../../../../lib/config";
import {
  config,
  consent,
  confirmAmazon,
  tokens,
  records,
  seal,
  unseal,
} from "../../../../lib/seller-api";

type Context = { params: Promise<{ provider: string; action: string }> };
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
};
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers });
const go = (dest: URL) => NextResponse.redirect(dest, { status: 303, headers });
async function handle(req: NextRequest, ctx: Context) {
  const { provider: p, action } = await ctx.params;
  const post = req.method === "POST";
  if (
    (p !== "amazon" && p !== "flipkart") ||
    !(
      post ? ["list", "start", "disconnect", "refresh"] : ["login", "callback"]
    ).includes(action)
  )
    return json({}, 404);
  const site = siteOrigin();
  if (post && req.headers.get("origin") !== site) return json({}, 403);
  const { user, db } = await account(false);
  const c = config(p),
    secret = process.env.SUPABASE_SECRET_KEY;
  const name = "og-connect-" + p;
  const home = new URL("/dashboard?connect=" + p, site);
  function back(result: string) {
    home.searchParams.set("connection", result);
    const res = go(home);
    res.cookies.delete(name);
    return res;
  }
  const fail = () =>
    post && action !== "start"
      ? json({ status: "unavailable" })
      : back("failed");
  if (!c || !secret?.startsWith("sb_secret_"))
    return action === "list" ? json({ status: "setup" }) : fail();
  try {
    const q = req.nextUrl.searchParams;
    const scope = "flow:" + user.id + ":" + p;
    const flow = post
      ? null
      : JSON.parse(unseal(c.key, scope, req.cookies.get(name)?.value || ""));
    if (!post && (!flow || flow.expires < Date.now())) return fail();
    const b = z.uuid().parse(post ? q.get("business") : flow.business);
    const { data } = await db
      .from("business_members")
      .select("role")
      .eq("business_id", b)
      .eq("user_id", user.id)
      .single();
    if (!data || !["manager", "owner"].includes(data.role)) return fail();
    home.searchParams.set("business", b);
    const table = createClient(url, secret, {
      auth: { persistSession: false, autoRefreshToken: false },
    }).from("seller_connections");
    const filter = { business_id: b, provider: p };
    if (action === "list") {
      const accounts = await table
        .select("id,label")
        .match(filter)
        .order("label");
      if (accounts.error) return fail();
      return json({ status: "ready", accounts: accounts.data });
    }
    const existing = action === "disconnect" || action === "refresh";
    const id = existing
      ? z.uuid().parse(q.get("id"))
      : flow?.id || randomUUID();
    const label = existing
      ? undefined
      : z
          .string()
          .trim()
          .min(1)
          .max(50)
          .parse(post ? (await req.formData()).get("label") : flow.label);
    const match = { ...filter, id };
    const scopeKey = "account:" + p + ":" + b + ":" + id;
    const { data: row, error } = await table
      .select("credential")
      .match(match)
      .maybeSingle();
    if (error) return fail();
    if (action === "disconnect") {
      const result = await table.delete().match(match);
      return result.error ? fail() : json({ status: "ready" });
    }
    if (action === "refresh") {
      if (!row) return fail();
      try {
        const saved = JSON.parse(unseal(c.key, scopeKey, row.credential));
        if (saved.expires < Date.now() + 60000) {
          const t = await tokens(c, saved.refresh);
          saved.refresh = t.refresh_token || saved.refresh;
          saved.access = t.access_token;
          saved.expires = Date.now() + 1000 * t.expires_in;
          const updated = await table
            .update({
              credential: seal(c.key, scopeKey, JSON.stringify(saved)),
            })
            .match(match)
            .eq("credential", row.credential)
            .select("provider")
            .single();
          if (updated.error) throw Error();
        }
        return json({
          status: "connected",
          rows: await records(p, saved.access),
        });
      } catch {
        return json({ status: "retry" });
      }
    }
    if (row) return fail();
    if (action === "start" || action === "login") {
      const state = randomUUID();
      if (
        action === "login" &&
        (p !== "amazon" || flow.confirmed || !q.get("selling_partner_id"))
      )
        return fail();
      const res = go(
        action === "start" ? consent(c, state) : confirmAmazon(c, q, state),
      );
      res.cookies.set(
        name,
        seal(
          c.key,
          scope,
          JSON.stringify({
            business: b,
            id,
            label,
            state,
            expires: flow?.expires || Date.now() + 600000,
            confirmed: action === "login",
            seller: q.get("selling_partner_id") || undefined,
          }),
        ),
        {
          httpOnly: true,
          secure: site.startsWith("https:"),
          sameSite: "lax",
          path: "/",
          maxAge: 600,
        },
      );
      return res;
    }
    if (
      !flow.state ||
      flow.state !== q.get("state") ||
      q.has("error") ||
      (p === "amazon" &&
        (!q.get("selling_partner_id") ||
          (flow.seller && flow.seller !== q.get("selling_partner_id"))))
    )
      return fail();
    const code = q.get(p === "amazon" ? "spapi_oauth_code" : "code");
    if (!code) return fail();
    const t = await tokens(c, code, flow.state);
    if (!t.refresh_token) return fail();
    const credential = seal(
      c.key,
      scopeKey,
      JSON.stringify({
        refresh: t.refresh_token,
        access: t.access_token,
        expires: Date.now() + 1000 * t.expires_in,
      }),
    );
    const added = await table.insert({ ...match, label, credential });
    return back(added.error ? "failed" : "success");
  } catch {
    return fail();
  }
}
export const POST = handle;
export const GET = handle;
