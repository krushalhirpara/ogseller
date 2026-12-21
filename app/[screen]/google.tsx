"use client";
import { useActionState, useRef, useEffect } from "react";
import { LoaderCircle } from "lucide-react";
import { startGoogle } from "../../lib/auth";
export default function Google({
  register,
  requireEmail,
  configured,
}: {
  register: boolean;
  requireEmail: boolean;
  configured: boolean;
}) {
  const [message, action, pending] = useActionState(
    startGoogle.bind(null, register ? "register" : "login"),
    "",
  );
  const submitted = useRef(false);
  useEffect(() => {
    if (!pending) submitted.current = false;
  }, [pending]);
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (submitted.current || pending) event.preventDefault();
        else submitted.current = true;
      }}
    >
      {requireEmail && (
        <label>
          Google email for registration
          <input
            name="googleEmail"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
          />
        </label>
      )}
      <button
        className="googleAction"
        disabled={!configured || pending}
        aria-busy={pending}
      >
        {pending ? (
          <LoaderCircle className="animate-spin" />
        ) : (
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 18 18">
            <path
              fill="#4285F4"
              d="M17.64 9.205c0-.638-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.614Z"
            />
            <path
              fill="#34A853"
              d="M9 18c2.43 0 4.47-.806 5.956-2.181l-2.908-2.258c-.806.54-1.837.859-3.048.859-2.344 0-4.328-1.583-5.036-3.71H.957v2.331A9 9 0 0 0 9 18Z"
            />
            <path
              fill="#FBBC05"
              d="M3.964 10.71a5.41 5.41 0 0 1 0-3.42V4.959H.957a9 9 0 0 0 0 8.082Z"
            />
            <path
              fill="#EA4335"
              d="M9 3.58c1.321 0 2.508.454 3.44 1.346l2.58-2.581C13.463.892 11.426 0 9 0a9 9 0 0 0-8.043 4.959L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z"
            />
          </svg>
        )}
        {pending
          ? "Opening Google…"
          : register
            ? "Sign up with Google"
            : "Continue with Google"}
      </button>
      {message && (
        <p className="notice" role="alert">
          {message}
        </p>
      )}
      <div className="flex items-center gap-3 my-5 text-xs">
        <hr className="flex-1 opacity-20" />
        or use email
        <hr className="flex-1 opacity-20" />
      </div>
    </form>
  );
}
