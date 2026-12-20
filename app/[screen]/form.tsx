"use client";
import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { authenticate } from "../../lib/auth";
import { Button } from "../../components/ui/button";
export default function AuthForm({
  mode,
  configured,
  google,
  plan,
}: {
  mode: string;
  configured: boolean;
  google: boolean;
  plan: string;
}) {
  const [message, action, busy] = useActionState(
    authenticate.bind(null, mode),
    "",
  );
  const [show, toggle] = useState(false);
  const login = mode === "login",
    register = mode === "register",
    verify = mode === "verify-email",
    reset = mode === "reset-password";
  const [values, save] = useState<Record<string, string>>({});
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
          maxLength={name === "mobile" ? 10 : 120}
          pattern={name === "mobile" ? "[6-9][0-9]{9}" : undefined}
        />
      </label>
    );
  }
  return (
    <form action={action} className="fields">
      {!configured && (
        <p className="notice">
          Supabase setup required. Account access is unavailable until the
          project URL and publishable key are configured.
        </p>
      )}
      {register && plan && (
        <p>
          Plan interest · {plan} · Billing inactive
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
        <p>
          Enter the code sent to your email. Check spam if it hasn’t arrived.
        </p>
      )}
      {input("email", "Email address", "email")}
      {(verify || reset) && (
        <label>
          Email code
          <input
            name="token"
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6,10}"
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
      {message && <p role="alert">{message}</p>}
      <Button disabled={busy || !configured}>
        {busy
          ? "Please wait…"
          : login
            ? "Login"
            : register
              ? "Create account"
              : verify
                ? "Verify email"
                : reset
                  ? "Update password"
                  : "Send reset code"}
      </Button>
      {verify && (
        <button
          name="resend"
          value="yes"
          formNoValidate
          disabled={busy || !configured}
        >
          Resend code
        </button>
      )}
      {login && google && configured && (
        <Button
          variant="outline"
          name="provider"
          value="google"
          formNoValidate
          disabled={busy}
        >
          Continue with Google
        </Button>
      )}
      {login ? (
        <div className="between">
          <a href="/register">Get Started Free</a>
          <a href="/verify-email">Verify email</a>
        </div>
      ) : (
        <a href="/login">Back to login</a>
      )}
      {reset && <a href="/forgot-password">Request another code</a>}
    </form>
  );
}
