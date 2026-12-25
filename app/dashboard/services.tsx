import { channels } from "../../lib/workspace";
import Thread from "../thread";
import { account } from "../../lib/server";
import { rechargeEnabled } from "../../lib/razorpay";
import { PackPicker } from "../packs";
import { ticket } from "../../lib/platform";
import Checkout from "./checkout";
import { DataTable } from "../table";
export default async function Services({
  business,
  tab,
  result,
  storeName,
  channel,
  selectedPlan,
}: {
  business: string;
  tab: string;
  result: string;
  storeName?: string;
  channel?: string;
  selectedPlan?: string;
}) {
  const { db, user } = await account();
  const { data: member } = await db
    .from("business_members")
    .select("role")
    .eq("business_id", business)
    .eq("user_id", user.id)
    .single();
  if (!member) return <p>Membership required.</p>;
  if (tab === "support") {
    const { data, error } = await db
      .from("tickets")
      .select("id,category,message,priority,status,reply,created_at")
      .eq("business_id", business)
      .order("created_at", { ascending: false });
    return (
      <div className="fields">
        <form className="panel fields" action={ticket.bind(null, business)}>
          <strong>Ask for help</strong>
          <label>
            Category
            <select name="category">
              <option>Account</option>
              <option>Import</option>
              <option>Billing</option>
              <option>Other</option>
            </select>
          </label>
          <label>
            Priority
            <select name="priority">
              <option>Normal</option>
              <option>Urgent</option>
            </select>
          </label>
          <label>
            Message · Leave out credentials
            <input
              name="message"
              defaultValue={
                channel && channels.includes(channel)
                  ? "Please help me connect my " +
                    channel +
                    " seller account. Store name: " +
                    (storeName || "")
                  : ""
              }
              required
              maxLength={2000}
            />
          </label>
          <button className="notice">Send ticket</button>
          {result && (
            <p>
              {result === "saved"
                ? "Ticket saved"
                : "Ticket could not be saved"}
            </p>
          )}
        </form>
        {error ? "Support unavailable" : <DataTable rows={data} />}
        {data?.map((t) => (
          <Thread key={t.id} business={business} id={t.id} />
        ))}
      </div>
    );
  }

  const [wallet, orders] = await Promise.all([
    db
      .from("credit_wallets")
      .select("balance")
      .eq("business_id", business)
      .maybeSingle(),
    db
      .from("credit_recharges")
      .select("id,base,credits,rupees,paid_at,created_at")
      .eq("business_id", business)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  const owner = member.role === "owner";
  const available = owner && rechargeEnabled && !wallet.error && !orders.error;
  return (
    <div className="panel fields">
      <h3>
        {wallet.error
          ? "Balance unavailable"
          : Number(wallet.data?.balance || 0).toLocaleString("en-IN") +
            " credits available"}
      </h3>
      <p>
        Prepaid credits never expire. Your first recharge replaces the monthly
        import limit with per-order billing.
      </p>
      {available ? (
        <Checkout
          key={business}
          business={business}
          initial={selectedPlan || ""}
          ids={orders.data?.filter((o) => !o.paid_at).map((o) => o.id) || []}
        />
      ) : (
        <>
          <PackPicker preview />
          <p role="status">
            {!owner
              ? "Only the business owner can recharge."
              : "Checkout unavailable. Check billing migration and server configuration."}
          </p>
        </>
      )}
      {owner && orders.data && (
        <>
          <h3>Razorpay recharge history</h3>
          <DataTable
            rows={orders.data.map((o) => ({
              order: o.id,
              credits: o.credits,
              totalINR: o.rupees,
              status: o.paid_at ? "Paid" : "Pending",
              date: o.created_at.slice(0, 10),
            }))}
          />
        </>
      )}
    </div>
  );
}
