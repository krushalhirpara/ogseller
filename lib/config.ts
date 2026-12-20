import type { CookieOptions } from "@supabase/ssr";
export const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";
export const configured =
  !!key &&
  /^(https:\/\/[^/ ]+|http:\/\/(localhost|127\.0\.0\.1):\d+)\/?$/.test(url);
export const google = process.env.GOOGLE_LOGIN === "true";
export const setup =
  "Supabase is not configured. Add the project URL and publishable key to .env.local and restart the server.";
export function options(o: CookieOptions, remember: boolean) {
  const next = {
    ...o,
    httpOnly: true,
    secure: process.env.SITE_URL?.startsWith("https://") || false,
    sameSite: "lax" as const,
    path: "/",
  };
  if (!remember && o.maxAge !== 0) {
    delete next.maxAge;
    delete next.expires;
  }
  return next;
}
