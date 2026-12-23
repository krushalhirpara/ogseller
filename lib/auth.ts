"use server";
import { siteOrigin } from "./site";
import { pendingEmail, otpLength, requestError } from "./email-flow";
import { redirect } from "next/navigation";
import { z } from "zod";
import { client, workspaceAccess, registration } from "./server";
import { createClient } from "@supabase/supabase-js";
import { configured, setup, google, url, key } from "./config";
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
  const callback = callbackUrl(siteOrigin());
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
  const field = (n: string) => {
    const v = f.get(n);
    return typeof v === "string" ? v.trim() : "";
  };
  const email = field("email").toLowerCase(),
    password =
      typeof f.get("password") === "string" ? String(f.get("password")) : "",
    token = field("token");
  if (
    ![
      "register",
      "login",
      "resume",
      "verify-email",
      "forgot-password",
      "reset-password",
    ].includes(mode)
  )
    return "Unknown form.";
  if (!z.email().max(254).safeParse(email).success)
    return "Enter a valid email address.";
  const resend =
    !!f.get("resend") && ["verify-email", "reset-password"].includes(mode);
  if (!resend && ["register", "reset-password"].includes(mode)) {
    if (password.length < 10 || password.length > 128)
      return "Use 10 to 128 characters for your password.";
    if (password !== f.get("confirm")) return "Passwords must match.";
  }
  let dest = "/dashboard";
  try {
    // A recovery or unexpected auto-confirm session must never become a browser session.
    const isolated =
      resend ||
      ["forgot-password", "reset-password", "register"].includes(mode);
    const db = isolated
      ? createClient(url, key, {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
          },
        })
      : await client(mode === "login" && f.get("remember") === "on");
    if (mode === "register") {
      if (
        !field("name") ||
        field("name").length > 120 ||
        field("business").length > 120 ||
        !["", "Free", "Starter", "Growth", "Professional", "Annual"].includes(
          field("plan"),
        ) ||
        !field("business") ||
        !/^([6-9]\d{9})$/.test(field("mobile")) ||
        f.get("terms") !== "on"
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
      if (error) return requestError("signup", error);
      if (data.session) {
        await db.auth.signOut({ scope: "local" });
        return "Email verification is unavailable. Please contact support.";
      }
      if (!data.user?.id)
        return "Registration could not be confirmed. Please try again.";
      (await pendingEmail(false)).save(email);
      // Supabase can obscure an existing account using an empty identities list.
      // Both responses use the same neutral screen and grant no access.
      dest = "/verify-email";
    } else if (mode === "login" || mode === "resume") {
      const { data, error } = await db.auth.signInWithPassword({
        email,
        password,
      });
      if (error)
        return error.code === "email_not_confirmed"
          ? "Verify your email before signing in."
          : "Could not sign in. Check your email and password.";
      if (!data.session || !data.user?.email_confirmed_at) {
        await db.auth.signOut({ scope: "local" });
        return "Verify your email before signing in.";
      }
      const access = await workspaceAccess(db, data.user);
      if (access === "blocked" || access === "error") {
        await db.auth.signOut({ scope: "local" });
        return access === "blocked"
          ? "This account is suspended."
          : "Unable to verify account access. Try again later.";
      }
      const state = await registration(db, data.user.id);
      if (state === "error") {
        await db.auth.signOut({ scope: "local" });
        return "Unable to check registration. Please retry.";
      } else if (state === "new" || state === "incomplete")
        dest = "/onboarding";
      else if (state === "admin") dest = "/admin";
    } else if (
      ["forgot-password", "reset-password", "verify-email"].includes(mode)
    ) {
      const recovery = mode !== "verify-email";
      const pending = await pendingEmail(recovery);
      if (mode === "forgot-password" || resend) {
        if (pending.email === email && pending.remaining)
          return (
            "info:Please wait " +
            pending.remaining +
            " seconds before requesting another code."
          );
        const { error } = recovery
          ? await db.auth.resetPasswordForEmail(email)
          : await db.auth.resend({ type: "signup", email });
        if (error) return requestError(recovery ? "recovery" : "resend", error);
        pending.save(email);
        if (resend)
          return "info:If this address is eligible, check your inbox and spam folder for the latest code.";
        dest = "/reset-password";
      } else {
        if (
          !/^\d{6,10}$/.test(token) ||
          (otpLength && token.length !== otpLength)
        )
          return "Enter the complete numeric code from your email.";
        const { data, error } = await db.auth.verifyOtp({
          email,
          token,
          type: recovery ? "recovery" : "email",
        });
        if (error) {
          if (error.status === 429 || !error.status || error.status >= 500)
            return requestError("verification", error);
          return error.code === "otp_expired"
            ? "This code is invalid or expired. Request a new code."
            : "Incorrect code. Check the latest email and try again.";
        }
        if (
          !data.session ||
          !data.user?.email_confirmed_at ||
          data.user.email?.toLowerCase() !== email
        ) {
          await db.auth.signOut({ scope: "local" });
          return "Email verification could not be confirmed. Please try again.";
        }
        pending.clear();
        if (recovery) {
          try {
            const result = await db.auth.updateUser({ password });
            if (result.error || !result.data.user)
              return "Password change failed. Request a new code and choose a different password.";
          } finally {
            await db.auth.signOut({ scope: "local" });
          }
          (await cookies()).set("og-reset", "done", {
            httpOnly: true,
            sameSite: "lax",
            secure: siteOrigin()?.startsWith("https:"),
            maxAge: 60,
            path: "/login",
          });
          dest = "/login?reset=1";
        } else {
          const access = await workspaceAccess(db, data.user);
          const state =
            access === "blocked" || access === "error"
              ? "error"
              : await registration(db, data.user.id);
          if (state === "error") {
            await db.auth.signOut({ scope: "local" });
            return access === "blocked"
              ? "This account is suspended."
              : "Could not check access. Please sign in again.";
          }
          (await cookies()).set("og-verified", "yes", {
            httpOnly: true,
            sameSite: "lax",
            secure: siteOrigin().startsWith("https:"),
            maxAge: 45,
            path: "/onboarding",
          });
          dest =
            state === "admin"
              ? "/admin"
              : state === "new" || state === "incomplete"
                ? "/onboarding"
                : "/dashboard";
        }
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
