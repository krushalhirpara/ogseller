import { cookies } from "next/headers";
import { options } from "./config";
import { z } from "zod";

const length = Number(process.env.AUTH_OTP_LENGTH);
export const otpLength =
  Number.isInteger(length) && length >= 6 && length <= 10 ? length : 0;
const delay = Number(process.env.AUTH_RESEND_SECONDS);
export const resendSeconds =
  Number.isInteger(delay) && delay >= 1 && delay <= 3600 ? delay : 60;

export async function pendingEmail(recovery: boolean) {
  const jar = await cookies();
  const name = recovery ? "og-recovery" : "og-signup";
  const [time, ...parts] = (jar.get(name)?.value || "").split(":");
  const email = parts.join(":");
  const valid = z.email().max(254).safeParse(email).success;
  return {
    email: valid ? email : "",
    remaining: valid
      ? Math.max(
          0,
          Math.min(
            resendSeconds,
            Math.ceil((Number(time) - Date.now()) / 1000) || 0,
          ),
        )
      : 0,
    save(address: string) {
      jar.set(
        name,
        String(Date.now() + 1000 * resendSeconds) + ":" + address,
        options({ maxAge: 3600 }, true),
      );
    },
    clear() {
      jar.delete(name);
    },
  };
}

export function requestError(
  stage: string,
  error: { status?: number; code?: string },
) {
  console.warn(
    "Auth request failed",
    stage,
    error.status,
    /^[a-z_]{2,60}$/.test(error.code || "") ? error.code : "unknown",
  );
  if (error.status === 429 || error.code === "over_email_send_rate_limit")
    return "Too many requests. Wait a few minutes before trying again.";
  if (error.code === "weak_password")
    return "Choose a stronger password with a mix of letters, numbers and symbols.";
  if (
    error.code === "signup_disabled" ||
    error.code === "email_provider_disabled"
  )
    return "Email registration is currently unavailable.";
  if (error.code === "user_already_exists" || error.code === "email_exists")
    return "info:If you already registered, sign in or reset your password. Otherwise check your email for a code.";
  return "We couldn’t request a code. Please try again later or contact support.";
}
