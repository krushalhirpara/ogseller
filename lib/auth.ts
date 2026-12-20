"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { client } from "./server";
import { configured, setup, google } from "./config";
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
  const oauth = f.get("provider") === "google";
  if (!oauth && !z.email().safeParse(email).success)
    return "Enter a valid email address.";
  if (["register", "reset-password"].includes(mode)) {
    if (password.length < 10 || password.length > 128)
      return "Use 10 to 128 characters for your password.";
    if (password !== f.get("confirm")) return "Passwords must match.";
  }
  let dest = "/dashboard";
  try {
    const db = await client(mode === "login" && !!f.get("remember"));
    if (oauth) {
      if (!google || mode !== "login") return "Google login is unavailable.";
      const { data, error } = await db.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo:
            (process.env.SITE_URL || "http://localhost:3000") +
            "/auth/callback",
        },
      });
      if (error) return "Could not start Google login.";
      dest = data.url;
    } else if (mode === "register") {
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
    } else if (mode === "login") {
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error)
        return error.code === "email_not_confirmed"
          ? "Verify your email before signing in."
          : "Could not sign in. Check your email and password.";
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
