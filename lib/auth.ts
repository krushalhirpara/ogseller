"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { client, workspaceAccess, registration } from "./server";
import { configured, setup, google, url } from "./config";
import { cookies, headers } from "next/headers";
import { callbackUrl, trustedAuthorization } from "./oauth";

export async function startGoogle(
  intent: "login" | "register",
  _previous: string,
  form: FormData,
): Promise<string> {
  if (!configured) return setup;
  if (intent !== "login" && intent !== "register") return setup;
  if (!google) return "Google sign-in is disabled.";
  const callback = callbackUrl(process.env.SITE_URL);
  if (!callback)
    return "Set SITE_URL to localhost or your HTTPS application origin.";
  const origin = (await headers()).get("origin");
  if (origin !== callback.origin)
    return (
      "Open " +
      callback.origin +
      "/login in this browser to start Google sign-in."
    );
  let target: string;
  try {
    if (intent === "register" && process.env.GOOGLE_SIGNUP_HOOK === "true") {
      const address = String(form.get("googleEmail") || "").trim();
      if (!z.email().max(254).safeParse(address).success)
        return "Enter the Google email you will use.";
      const secret = process.env.SUPABASE_SECRET_KEY;
      if (!secret?.startsWith("sb_secret_") || !url.startsWith("https://"))
        return "Google registration needs server configuration.";
      const result = await fetch(
        new URL("/rest/v1/rpc/begin_google_signup", url),
        {
          method: "POST",
          headers: { apikey: secret, "Content-Type": "application/json" },
          body: JSON.stringify({ address }),
          cache: "no-store",
          redirect: "error",
        },
      );
      if (!result.ok)
        return "Google registration is unavailable. Please retry later.";
    }
    const db = await client();
    const { data, error } = await db.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: callback.href,
        queryParams: { prompt: "select_account" },
        skipBrowserRedirect: true,
      },
    });
    if (error || !trustedAuthorization(data.url, url, callback.href))
      return "Could not start Google sign-in. Check Google provider settings.";
    if (!data.flowId) return "Could not start secure sign-in.";
    const jar = await cookies();
    jar.set("og-oauth", intent + "." + data.flowId, {
      httpOnly: true,
      sameSite: "lax",
      secure: callback.protocol === "https:",
      path: "/",
      maxAge: 600,
    });
    target = data.url;
  } catch {
    return "Google sign-in is unavailable. Check Supabase configuration and retry.";
  }
  redirect(target);
}
export async function authenticate(
  mode: string,
  _previous: string,
  f: FormData,
): Promise<string> {
  if (!configured) return setup;
  const field = (n: string) => String(f.get(n) ?? "").trim();
  const email = field("email"),
    password = String(f.get("password") ?? ""),
    token = field("token");
  if (!z.email().safeParse(email).success)
    return "Enter a valid email address.";
  if (["register", "reset-password"].includes(mode)) {
    if (password.length < 10 || password.length > 128)
      return "Use 10 to 128 characters for your password.";
    if (password !== f.get("confirm")) return "Passwords must match.";
  }
  let dest = "/dashboard";
  try {
    const db = await client(mode === "login" && !!f.get("remember"));
    if (mode === "register") {
      if (
        !field("name") ||
        !field("business") ||
        !/^([6-9]\d{9})$/.test(field("mobile")) ||
        !f.get("terms")
      )
        return "Check your name, business, mobile and consent.";
      const { data, error } = await db.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: field("name"),
            business: field("business"),
            mobile: field("mobile"),
            terms_at: new Date().toISOString(),
            plan: field("plan"),
          },
        },
      });
      if (error)
        return error.status === 429
          ? "Please wait before requesting another code."
          : "Registration failed. Check your details or try signing in.";
      dest = data.session ? "/onboarding" : "/verify-email";
    } else if (mode === "login" || mode === "resume") {
      const { data, error } = await db.auth.signInWithPassword({
        email,
        password,
      });
      if (error)
        return error.code === "email_not_confirmed"
          ? "Verify your email before signing in."
          : "Could not sign in. Check your email and password.";
      const access = await workspaceAccess(db, data.user);
      if (access === "blocked" || access === "error") {
        await db.auth.signOut({ scope: "local" });
        return access === "blocked"
          ? "This account is suspended."
          : "Unable to verify account access. Try again later.";
      }
      const state = await registration(db, data.user.id);
      if (state === "error" || (state === "incomplete" && mode === "login")) {
        await db.auth.signOut({ scope: "local" });
        if (state === "error")
          return "Unable to check registration. Please retry.";
        dest = "/register?incomplete=1";
      } else if (state === "incomplete") dest = "/onboarding";
      else if (state === "admin") dest = "/admin";
    } else if (mode === "forgot-password") {
      const { error } = await db.auth.resetPasswordForEmail(email);
      if (error) return "Unable to request a code. Please try again later.";
      dest = "/reset-password";
    } else if (mode === "verify-email" || mode === "reset-password") {
      if (f.get("resend")) {
        const { error } = await db.auth.resend({ type: "signup", email });
        return error
          ? "Unable to resend. Try again later."
          : "Check your inbox for a new code.";
      }
      if (!/^\d{6,10}$/.test(token))
        return "Enter the numeric code from your email.";
      const { error } = await db.auth.verifyOtp({
        email,
        token,
        type: mode === "verify-email" ? "signup" : "recovery",
      });
      if (error)
        return "Incorrect or expired code. Request another code and try again.";
      if (mode === "reset-password") {
        const result = await db.auth.updateUser({ password });
        await db.auth.signOut();
        if (result.error)
          return "Password change failed. Request a new code and choose a different password.";
        dest = "/login?reset=1";
      }
    } else return "Unknown form.";
  } catch {
    return "Unable to reach Supabase. Check your connection and project configuration.";
  }
  redirect(dest);
}
export async function logout() {
  if (configured) {
    const db = await client(false);
    const { error } = await db.auth.signOut({ scope: "local" });
    if (error) redirect("/dashboard?logoutError=1");
  }
  redirect("/login");
}
