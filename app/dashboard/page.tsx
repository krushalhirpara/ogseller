import Services from "./services";
import { modules } from "../../lib/modules";
import { account } from "../../lib/server";
import { settings, type Business } from "../../lib/workspace";
import { notFound, redirect } from "next/navigation";
import WorkspaceView from "./workspace";
import { googleProfile } from "../../lib/oauth";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ tab?: string; module?: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const { user, db, legacy } = await account();
  const tab = (await params).tab || (await params).module || "dashboard";
  if (
    tab !== "dashboard" &&
    !settings.includes(tab) &&
    !Object.hasOwn(modules, tab)
  )
    notFound();
  const q = await searchParams;
  if (q.switchError)
    return (
      <main className="setup">
        Could not save your business selection.{" "}
        <a href="/dashboard">Return to dashboard</a>
      </main>
    );
  const error = (
    <main className="setup">
      <h2>Workspace unavailable</h2>Check the database migration and your access
      permissions. <a href="/dashboard">Retry</a>
    </main>
  );
  const [companies, prefs, profile] = await Promise.all([
    db
      .from("businesses")
      .select("*,business_members!inner(user_id)")
      .eq("business_members.user_id", user.id)
      .order("name"),
    db
      .from("user_preferences")
      .select("business_id")
      .eq("user_id", user.id)
      .maybeSingle(),
    db.from("profiles").select("*").eq("id", user.id).maybeSingle(),
  ]);
  if (companies.error || prefs.error || profile.error) return error;
  if (!companies.data.length)
    redirect(profile.data?.is_super_admin ? "/admin" : "/onboarding");
  const business =
    companies.data.find(
      (c: Business) => c.id === (q.business || prefs.data?.business_id),
    ) || companies.data[0];
  const id = business.id;
  const [team, markets, config, notes] = await Promise.all([
    db.from("business_members").select("user_id,role").eq("business_id", id),
    db.from("marketplace_accounts").select("marketplace").eq("business_id", id),
    db.from("business_settings").select("*").eq("business_id", id).single(),
    db
      .from("notifications")
      .select("message,read_at")
      .eq("business_id", id)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  if (
    team.error ||
    markets.error ||
    config.error ||
    notes.error ||
    !profile.data
  )
    return error;
  const role = profile.data.is_super_admin
    ? "super_admin"
    : team.data.find((t) => t.user_id === user.id)?.role;
  if (!role) return error;
  return (
    <WorkspaceView
      uploadMarket={typeof q.market === "string" ? q.market : ""}
      services={
        legacy ? (
          <section className="panel">
            <h2>{business.name}</h2>
            <p>{markets.data.map((m) => m.marketplace).join(", ")}</p>
            <p>
              Business setup is complete. Sales reports and accounting tools
              require the database upgrade.
            </p>
            <a href="/dashboard/settings/business">Business settings</a>
          </section>
        ) : ["subscription", "support"].includes(tab) ? (
          <Services
            selectedPlan={q.plan}
            channel={q.channel}
            storeName={typeof q.label === "string" ? q.label.slice(0, 50) : ""}
            business={id}
            tab={tab}
            result={q.result}
          />
        ) : null
      }
      tab={tab}
      connect={typeof q.connect === "string" ? q.connect : ""}
      connectionFailed={q.connection === "failed"}
      saved={q.saved === "1"}
      logoutError={!!q.logoutError}
      w={{
        legacy,
        id: user.id,
        avatar: googleProfile(user).avatar,
        email: user.email || "",
        full_name: profile.data.full_name,
        mobile: profile.data.mobile ?? "",
        role,
        business,
        companies: companies.data,
        markets: markets.data.map((m) => m.marketplace),
        packaging: String(config.data.packaging),
        expense_mode: config.data.expense_mode,
        team: team.data,
        notes: notes.data,
      }}
    />
  );
}
