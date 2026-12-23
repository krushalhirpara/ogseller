import { razorEnabled } from "../../../lib/razorpay";
import Thread from "../../thread";
import { notFound } from "next/navigation";
import { account } from "../../../lib/server";
import { adminUpdate } from "../../../lib/platform";
import { Logo, Theme } from "../../shared";
import { DataTable } from "../../table";
const pages = [
  "users",
  "businesses",
  "subscriptions",
  "payments",
  "plans",
  "coupons",
  "imports",
  "support",
  "settings",
  "audit-logs",
];
export default async function Admin({
  params,
  searchParams,
}: {
  params: Promise<{ area?: string[] }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const { db } = await account();
  const { data: allowed } = await db.rpc("platform_admin");
  if (allowed !== true) notFound();
  const tab = (await params).area?.join("/") || "";
  if (tab && !pages.includes(tab)) notFound();
  const result = (await searchParams).result;
  const sources: Record<string, string> = {
    payments: razorEnabled ? "razorpay_orders" : "sandbox_orders",
    support: "tickets",
    "audit-logs": "audit_logs",
  };
  const query =
    tab === "users"
      ? db.rpc("admin_directory")
      : tab === "imports"
        ? db.rpc("admin_imports")
        : db
            .from(sources[tab] || tab || "plans")
            .select(tab === "businesses" ? "id,name,created_at" : "*");
  const data = tab && tab !== "settings" ? await query.limit(500) : null;
  const rows: Record<string, string>[] = (data?.data ?? []).map((r: object) =>
    Object.fromEntries(Object.entries(r).map(([k, v]) => [k, String(v ?? "")])),
  );
  const counts = !tab
    ? await Promise.all(
        [
          "businesses",
          "subscriptions",
          "tickets",
          razorEnabled ? "razorpay_orders" : "sandbox_orders",
        ].map(async (t) => ({
          name: t,
          count: (await db.from(t).select("*", { head: true, count: "exact" }))
            .count,
        })),
      )
    : [];
  return (
    <main className="wrap py-8">
      <div className="between">
        <Logo />
        <Theme />
        <a href="/dashboard">Workspace</a>
      </div>
      <h2 className="my-6 capitalize">Platform · {tab || "Overview"}</h2>
      <div className="flex gap-3 flex-wrap mb-6">
        {["", ...pages].map((p) => (
          <a className="notice capitalize" key={p} href={"/admin/" + p}>
            {p || "Overview"}
          </a>
        ))}
      </div>
      {result && (
        <p role="status">
          {result === "saved"
            ? "Saved"
            : "Unable to save. Check values and permissions."}
        </p>
      )}
      <div className="metrics">
        {counts.map((c) => (
          <div className="panel" key={c.name}>
            {c.name}
            <strong>{c.count ?? "Unavailable"}</strong>
          </div>
        ))}
      </div>
      {tab === "settings" ? (
        <div className="panel">
          Contact and provider configuration are managed through the deployment
          environment.
        </div>
      ) : (
        tab && (
          <div className="panel">
            {data?.error ? (
              "Data unavailable"
            ) : (
              <>
                <p>Up to 500 records</p>
                <DataTable rows={rows} />
              </>
            )}
          </div>
        )
      )}
      {tab === "support" &&
        rows.map((t) => (
          <Thread key={t.id} business={t.business_id} id={t.id} admin />
        ))}
      {tab === "users" && (
        <form className="panel fields" action={adminUpdate}>
          <input type="hidden" name="action" value="users" />
          <label>
            Profile ID
            <input name="target" required />
          </label>
          <label>
            Access
            <select name="blocked">
              <option value="no">Restore</option>
              <option value="yes">Suspend</option>
            </select>
          </label>
          <button className="notice">Update access</button>
        </form>
      )}
      {tab === "subscriptions" && (
        <form className="panel fields" action={adminUpdate}>
          <input type="hidden" name="action" value="subscriptions" />
          <label>
            Business ID
            <input required name="business" />
          </label>
          <label>
            Plan
            <select name="plan">
              {["Free", "Starter", "Growth", "Professional", "Annual"].map(
                (n) => (
                  <option key={n}>{n}</option>
                ),
              )}
            </select>
          </label>
          <label>
            Days from today (replaces current expiry)
            <input name="days" required type="number" min={1} max={730} />
          </label>
          <label>
            <input type="checkbox" name="trial" /> Trial
          </label>
          <button className="notice">Assign plan</button>
        </form>
      )}
      {tab === "coupons" && (
        <form action={adminUpdate} className="panel fields mt-4">
          <input type="hidden" name="action" value={tab} />
          <label>
            New code
            <input required name="code" pattern="[A-Z0-9]{3,20}" />
          </label>
          <label>
            Percent off
            <input required name="discount" type="number" min={1} max={90} />
          </label>
          <label>
            Expiry
            <input name="expires" required type="date" />
          </label>
          <button className="notice">Create coupon</button>
        </form>
      )}
      {["plans", "support"].includes(tab) &&
        rows.map((r) => (
          <form
            action={adminUpdate}
            key={r.id || r.name}
            className="panel fields mt-4"
          >
            <input type="hidden" name="action" value={tab} />
            {tab === "plans" ? (
              <>
                <strong>{r.name}</strong>
                <input type="hidden" name="name" value={r.name} />
                <label>
                  INR
                  <input
                    type="number"
                    name="rupees"
                    required
                    min={0}
                    readOnly={r.name === "Free"}
                    defaultValue={r.rupees}
                  />
                </label>
                <label>
                  Monthly import limit (blank for unlimited)
                  <input
                    type="number"
                    min={1}
                    name="imports"
                    defaultValue={r.imports}
                  />
                </label>
              </>
            ) : (
              <>
                <p>{r.message}</p>
                <input type="hidden" name="id" value={r.id} />
                <label>
                  Reply
                  <input name="reply" required defaultValue={r.reply} />
                </label>
                <select
                  aria-label="Status"
                  name="status"
                  defaultValue={r.status}
                >
                  <option>Open</option>
                  <option>Review</option>
                  <option>Resolved</option>
                </select>
              </>
            )}
            <button className="notice">Save</button>
          </form>
        ))}
    </main>
  );
}
