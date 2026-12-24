"use client";
import { useState, useActionState } from "react";
import { fields, channels, roles, type Workspace } from "../lib/workspace";
import { save } from "../lib/save";
import { Button } from "../components/ui/button";
export default function Editor({
  suggested = "",
  mode,
  w,
  legacy = w?.legacy,
  defaults = {},
}: {
  suggested?: string;
  mode: string;
  w?: Workspace;
  legacy?: boolean;
  defaults?: Record<string, string>;
}) {
  const wizard = mode === "onboarding";
  const [step, set] = useState(0);
  const [msg, action, pending] = useActionState(
    save.bind(null, mode, w?.business.id || ""),
    "",
  );
  const [values, change] = useState<Record<string, string>>({
    ...defaults,
    ...w?.business,
    full_name: w?.full_name || "",
    packaging: w?.packaging || "0.00",
    expense_mode: w?.expense_mode || "Manual",
    ...(mode === "profile" ? { mobile: w?.mobile || "" } : {}),
  });
  const [selected, pick] = useState(() => {
    const current = w?.markets || [];
    return mode === "marketplaces" &&
      channels.includes(suggested) &&
      !current.includes(suggested)
      ? [...current, suggested]
      : current;
  });
  const manager = ["owner", "manager", "super_admin"].includes(w?.role || "");
  const disabled =
    !!w &&
    !manager &&
    (["business", "marketplaces"].includes(mode) ||
      (mode === "preferences" && w.role !== "accountant"));
  const titles = [
    "Business information",
    "Select marketplaces",
    "Business preferences",
    "Finish setup",
  ];
  function field(k: string, label: string) {
    const attrs = {
      name: k,
      required: k !== "gstin",
      value: values[k] ?? "",
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        change({ ...values, [k]: e.target.value }),
    };
    return (
      <label key={k}>
        {label}
        {k === "expense_mode" ? (
          <select {...attrs}>
            {["Manual", "Per order", "Monthly"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        ) : (
          <input
            {...attrs}
            type={k === "email" ? "email" : k === "mobile" ? "tel" : "text"}
            pattern={
              k === "mobile"
                ? "[6-9][0-9]{9}"
                : k === "pin"
                  ? "[1-9][0-9]{5}"
                  : k === "packaging"
                    ? "[0-9]{1,10}([.][0-9]{1,2})?"
                    : undefined
            }
            maxLength={k === "address" ? 500 : k === "gstin" ? 15 : 100}
          />
        )}
      </label>
    );
  }
  return (
    <form
      className="fields panel"
      action={action}
      onSubmit={(e) => {
        if (wizard && step < 3) {
          e.preventDefault();
          if (step !== 1 || selected.length) set(step + 1);
        }
      }}
    >
      {wizard && (
        <>
          <progress max={4} value={step + 1} />
          <strong>
            {step + 1} of 4 · {titles[step]}
          </strong>
        </>
      )}
      <fieldset disabled={disabled} className="grid gap-4 min-w-0">
        {(wizard || mode === "business") && (
          <div hidden={wizard && step !== 0}>
            <div className="pair">
              {Object.entries(fields)
                .filter(([key]) => !legacy || key !== "brand")
                .map(([k, n]) => field(k, n))}
            </div>
          </div>
        )}
        {(wizard || mode === "marketplaces") && (
          <div hidden={wizard && step !== 1}>
            <p>
              Choose at least one marketplace for report uploads. You can add
              more from your dashboard.
            </p>
            <div className="pair">
              {channels.map((n) => (
                <label className="box" key={n}>
                  <input
                    type="checkbox"
                    name="market"
                    value={n}
                    checked={selected.includes(n)}
                    onChange={(e) =>
                      pick(
                        e.target.checked
                          ? [...selected, n]
                          : selected.filter((v) => v !== n),
                      )
                    }
                  />{" "}
                  {n}
                </label>
              ))}
            </div>
          </div>
        )}
        {(wizard || mode === "preferences") && (
          <div hidden={wizard && step !== 2}>
            <p className="notice">INR · Asia/Kolkata · April to March</p>
            {field("packaging", "Default packaging cost (₹)")}
            {field("expense_mode", "Default expense preference")}
          </div>
        )}
        {wizard && step === 3 && (
          <div>
            <h3>{values.name}</h3>
            <label>
              <input required type="checkbox" name="terms" /> I accept the{" "}
              <a href="/terms" target="_blank" rel="noopener">
                terms of service
              </a>
              .
            </label>
            <p>
              {values.owner_name} · {values.email}
            </p>
            <p>
              {values.city}, {values.state} {values.pin}
            </p>
            <p>{selected.join(", ")}</p>
            <p>
              ₹{values.packaging} packaging · {values.expense_mode} expenses
            </p>
          </div>
        )}
        {mode === "profile" && (
          <>
            <p>{w?.email}</p>
            {field("full_name", "Full name")}
            {field("mobile", "Mobile number")}
            <p>Your team ID · {w?.id}</p>
          </>
        )}
        {mode === "security" && (
          <>
            <label>
              New password
              <input type="password" name="password" minLength={10} required />
            </label>
            <label>
              Confirm password
              <input type="password" name="confirm" required />
            </label>
            <a href="/forgot-password">Recover by email</a>
          </>
        )}
        {mode === "team" && (
          <>
            <label>
              Registered user ID
              <input name="member" required />
            </label>
            <label>
              Role
              <select name="role">
                {roles.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <input type="hidden" name="operation" value="add" />
          </>
        )}
      </fieldset>
      {msg && <p role="alert">{msg}</p>}
      {disabled ? (
        <p>Your role allows read access here.</p>
      ) : (
        <div className="between">
          {wizard && step > 0 && (
            <button type="button" onClick={() => set(step - 1)}>
              Back
            </button>
          )}
          <Button
            disabled={pending || (wizard && step === 1 && !selected.length)}
          >
            {pending
              ? "Saving…"
              : wizard
                ? step === 3
                  ? "Finish setup"
                  : "Continue"
                : mode === "team"
                  ? "Add member"
                  : "Save changes"}
          </Button>
        </div>
      )}
    </form>
  );
}
export function TeamRow({
  w,
  id,
  role,
}: {
  w: Workspace;
  id: string;
  role: string;
}) {
  const [msg, action, pending] = useActionState(
    save.bind(null, "team", w.business.id),
    "",
  );
  return (
    <form className="fields" action={action}>
      <input type="hidden" value={id} name="member" />
      <select aria-label="Member role" defaultValue={role} name="role">
        {roles.map((r) => (
          <option key={r}>{r}</option>
        ))}
      </select>
      <div className="flex gap-3">
        <button disabled={pending}>Update</button>
        <button disabled={pending} name="operation" value="remove">
          Remove
        </button>
      </div>
      {msg}
    </form>
  );
}
