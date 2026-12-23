"use client";
import { useActionState, useState, useEffect, useRef } from "react";
import { Eye, EyeOff } from "lucide-react";
import { authenticate } from "../../lib/auth";
import { Button } from "../../components/ui/button";
export default function AuthForm({
  mode,
  initialEmail,
  remaining,
  digits,
  configured,
  plan,
}: {
  mode: string;
  initialEmail: string;
  remaining: number;
  digits: number;
  configured: boolean;
  plan: string;
}) {
  const [message, action, busy] = useActionState(
    authenticate.bind(null, mode),
    "",
  );
  const [show, toggle] = useState(false);
  const login = mode === "login" || mode === "resume",
    register = mode === "register",
    verify = mode === "verify-email",
    reset = mode === "reset-password";
  const [values, save] = useState<Record<string, string>>({
    email: initialEmail,
  });
  const [editing, edit] = useState(!initialEmail);
  const [seconds, setSeconds] = useState(remaining);
  const [code, setCode] = useState("");
  const tokenRef = useRef<HTMLInputElement>(null);
  const info = message.startsWith("info:");
  useEffect(() => {
    if (!verify && !reset) return;
    const until = Date.now() + remaining * 1000;
    const tick = () =>
      setSeconds(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    if (!remaining) return;
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [remaining, verify, reset, initialEmail]);
  useEffect(() => {
    if ((verify || reset) && !editing && !busy) tokenRef.current?.focus();
  }, [editing, verify, reset, busy]);
  useEffect(() => {
    if (initialEmail && info) {
      edit(false);
      setCode("");
    }
  }, [initialEmail, info]);
  function input(name: string, title: string, type = "text") {
    return (
      <label>
        {title}
        <input
          name={name}
          type={type}
          required
          value={values[name] || ""}
          onChange={(e) => save({ ...values, [name]: e.target.value })}
          autoComplete={
            name === "email"
              ? "email"
              : name === "mobile"
                ? "tel"
                : name === "business"
                  ? "organization"
                  : "name"
          }
          maxLength={name === "mobile" ? 10 : name === "email" ? 254 : 120}
          pattern={name === "mobile" ? "[6-9][0-9]{9}" : undefined}
        />
      </label>
    );
  }
  return (
    <form action={action} className="fields" aria-busy={busy}>
      {!configured && (
        <p className="notice">
          Account access requires your Supabase URL and a publishable key
          beginning with sb_publishable_ in .env.local.
        </p>
      )}
      {register && plan && (
        <p>
          Selected plan: {plan}. Registration is free.
          <input name="plan" type="hidden" value={plan} />
        </p>
      )}
      {register && (
        <>
          {input("name", "Full name")}
          {input("business", "Business name")}
          {input("mobile", "Mobile number (10 digits)", "tel")}
        </>
      )}
      {(verify || reset) && (
        <div className="authInfo">
          {initialEmail && !editing ? (
            <>
              <p>
                If eligible, look for the latest{" "}
                {reset ? "password reset" : "verification"} code at{" "}
                <strong>{initialEmail}</strong>. Check spam too.
              </p>
              <button
                type="button"
                className="underline mt-2"
                onClick={() => {
                  edit(true);
                  setCode("");
                }}
              >
                Change email
              </button>
              <input type="hidden" name="email" value={initialEmail} />
            </>
          ) : (
            <p>
              Enter the address you used to{" "}
              {reset ? "request a password reset" : "register"}. Use the latest
              code from your inbox.
            </p>
          )}
        </div>
      )}
      {(!(verify || reset) || editing) &&
        input("email", "Email address", "email")}
      {(verify || reset) && (
        <label>
          Email code{digits ? " (" + digits + " digits)" : ""}
          <input
            ref={tokenRef}
            className="otpCode"
            name="token"
            autoComplete="one-time-code"
            inputMode="numeric"
            value={code}
            placeholder={digits ? "?".repeat(digits) : "Enter code"}
            onChange={(e) =>
              setCode(e.target.value.replace(/\D/g, "").slice(0, digits || 10))
            }
            pattern={digits ? "[0-9]{" + digits + "}" : "[0-9]{6,10}"}
            required
          />
        </label>
      )}
      {(register || login || reset) && (
        <>
          <label>
            Password
            <div className="secret">
              <input
                name="password"
                type={show ? "text" : "password"}
                minLength={login ? 1 : 10}
                maxLength={128}
                autoComplete={login ? "current-password" : "new-password"}
                placeholder={login ? "" : "At least 10 characters"}
                required
              />
              <button
                type="button"
                aria-label="Show or hide password"
                onClick={() => toggle(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          {!login && (
            <label>
              Confirm password
              <input
                name="confirm"
                type={show ? "text" : "password"}
                required
                autoComplete="new-password"
              />
            </label>
          )}
        </>
      )}
      {login && (
        <div className="between">
          <label>
            <input name="remember" type="checkbox" /> Remember me
          </label>
          <a href="/forgot-password">Forgot password?</a>
        </div>
      )}
      {register && (
        <label>
          <input name="terms" type="checkbox" required /> I accept the{" "}
          <a href="/terms" target="_blank">
            Terms
          </a>{" "}
          and{" "}
          <a href="/privacy" target="_blank">
            Privacy Policy
          </a>
        </label>
      )}
      {message &&
        (info ? (
          <p role="status" className="authInfo">
            {message.slice(5)}
          </p>
        ) : (
          <p role="alert">{message}</p>
        ))}
      <Button disabled={busy || !configured}>
        {busy
          ? "Please wait…"
          : login
            ? mode === "resume"
              ? "Continue registration"
              : "Login"
            : register
              ? "Create account"
              : verify
                ? "Verify email"
                : reset
                  ? "Update password"
                  : "Send reset code"}
      </Button>
      {(verify || reset) && (
        <button
          name="resend"
          value="yes"
          formNoValidate
          className="resendCode"
          disabled={
            busy ||
            !configured ||
            (seconds > 0 && values.email === initialEmail)
          }
        >
          {seconds > 0 && values.email === initialEmail
            ? "Resend in " + seconds + "s"
            : "Resend code"}
        </button>
      )}
      {verify && editing && (
        <a href="/register">Register with a different email</a>
      )}
      {login ? (
        <div className="between">
          <a href="/register">Sign up first</a>
          <a href="/verify-email">Verify email</a>
        </div>
      ) : (
        <a href="/login">Back to login</a>
      )}
    </form>
  );
}
