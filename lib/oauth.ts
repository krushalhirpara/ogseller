import { productionSite } from "./site";
import type { User } from "@supabase/supabase-js";
export function callbackUrl(site: string | undefined) {
  try {
    if (
      !site ||
      (process.env.VERCEL_ENV === "production" && site !== productionSite)
    )
      return null;
    const base = new URL(site);
    if (
      base.username ||
      base.password ||
      base.pathname !== "/" ||
      base.search ||
      base.hash
    )
      return null;
    if (base.protocol !== "https:" && base.origin !== "http://localhost:3000")
      return null;
    return new URL("/auth/callback", base);
  } catch {
    return null;
  }
}
export function trustedAuthorization(
  target: string,
  project: string,
  callback: string,
) {
  try {
    const dest = new URL(target),
      q = dest.searchParams;
    return (
      !dest.username &&
      !dest.password &&
      dest.origin === new URL(project).origin &&
      dest.pathname === "/auth/v1/authorize" &&
      q.get("provider") === "google" &&
      q.get("redirect_to") === callback &&
      q.get("code_challenge_method")?.toLowerCase() === "s256" &&
      !!q.get("code_challenge")
    );
  } catch {
    return false;
  }
}
export function googleProfile(user: User) {
  const identity = user.identities?.find(
    (i) => i.provider === "google",
  )?.identity_data;
  const name = [
    identity?.full_name,
    identity?.name,
    user.user_metadata.full_name,
    user.email?.split("@")[0],
    "Seller",
  ]
    .find((v): v is string => typeof v === "string" && !!v.trim())!
    .trim()
    .slice(0, 120);
  const picture = identity?.avatar_url || identity?.picture;
  const avatar =
    typeof picture === "string" &&
    /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//i.test(picture)
      ? picture
      : undefined;
  return { name, avatar };
}
export function oauthMessage(error: string) {
  switch (error) {
    case "cancelled":
      return "Google sign-in was cancelled. You can try again.";
    case "provider":
      return "Google could not authorize the request. Check the Supabase Google provider and redirect URLs.";
    case "missing":
      return "Missing sign-in code. Start again from this page.";
    case "setup":
      return "Google sign-in needs Supabase configuration.";
    case "registration":
      return "No completed OgSeller registration was found. Choose Sign up with Google on the registration page.";
    case "verifier":
      return "This browser has no matching sign-in request. Start Google sign-in again here.";
    case "expired":
      return "This sign-in request expired or was already used. Start again.";
    case "connection":
      return "The server could not reach Supabase. Please retry shortly.";
    case "exchange":
      return "Supabase could not complete Google sign-in. Start a new sign-in request.";
    case "profile":
      return "Google sign-in succeeded, but your workspace could not be loaded. Check the Supabase migration and access policies.";
    case "identity":
      return "A verified Google email is required. Choose another account.";
    default:
      return "Could not complete Google sign-in. Check your connection and retry.";
  }
}
