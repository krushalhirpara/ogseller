import Thread from "../thread";
import { account } from "../../lib/server";
import { razorEnabled } from "../../lib/razorpay";
import { enabled } from "../../lib/cashfree";
import { ticket, cancelPlan } from "../../lib/platform";
import Checkout from "./checkout";
import { DataTable } from "../table";
export default async function Services({
  business,
  tab,
  result,
  selectedPlan,
}: {
  business: string;
  tab: string;
  result: string;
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
            <input name="message" required maxLength={2000} />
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
  const [plans, subscription, orders] = await Promise.all([
    db.from("plans").select("*").order("rupees"),
    db
      .from("subscriptions")
      .select("*")
      .eq("business_id", business)
      .maybeSingle(),
    db
      .from(razorEnabled ? "razorpay_orders" : "sandbox_orders")
      .select("*")
      .eq("business_id", business)
      .order("created_at", { ascending: false }),
  ]);
  if (plans.error || subscription.error || orders.error)
    return (
      <p>Apply the platform migration to enable subscription management.</p>
    );
  const sub = subscription.data;
  return (
    <div className="panel fields">
      <h3>
        {sub && Date.parse(sub.expires_at) > Date.now()
          ? sub.plan + " through " + sub.expires_at.slice(0, 10)
          : "Free"}
      </h3>
      <p>
        {razorEnabled
          ? "One-time payments via Razorpay. No automatic renewal."
          : "Live checkout unavailable."}{" "}
        Import quotas count all batches including reversals.
      </p>
      <DataTable
        rows={plans.data.map((p) => ({
          plan: p.name,
          price: "₹" + p.rupees,
          days: String(p.days),
          imports: String(p.imports ?? "Unlimited"),
        }))}
      />
      {(razorEnabled || enabled) && member.role === "owner" ? (
        <Checkout
          razor={razorEnabled}
          initial={selectedPlan || String(user.user_metadata?.plan || "")}
          business={business}
          plans={plans.data.filter((p) => p.rupees > 0).map((p) => p.name)}
          ids={orders.data.filter((p) => !p.paid_at).map((p) => p.id)}
        />
      ) : (
        <p>Checkout requires an owner account and payment configuration.</p>
      )}
      {sub &&
        Date.parse(sub.expires_at) > Date.now() &&
        member.role === "owner" && (
          <form action={cancelPlan.bind(null, business)}>
            <label>
              <input type="checkbox" name="confirm" required /> Return to Free
              immediately
            </label>
            <button className="notice">
              End {sub.trial ? "trial" : "plan"}
            </button>
          </form>
        )}
      <h3>{razorEnabled ? "Razorpay" : "Sandbox"} payment history</h3>
      <DataTable rows={orders.data} />
    </div>
  );
}
