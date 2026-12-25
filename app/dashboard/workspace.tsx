"use client";
import { Presets } from "./trends";
import Recovery from "./recovery";
import MarketplaceSetup from "./marketplace-setup";
import Operations from "./operations";
import { modules } from "../../lib/modules";
import { useState, useActionState } from "react";
import {
  Bell,
  PanelLeft,
  Search,
  UploadCloud,
  Building2,
  LayoutDashboard,
  UserRound,
  Settings,
  Store,
  Shield,
  Users,
  X,
} from "lucide-react";
import { Logo, Theme } from "../shared";
import Editor, { TeamRow } from "../editor";
import { settings, type Workspace } from "../../lib/workspace";
import { logout } from "../../lib/auth";
import { save, switchBusiness } from "../../lib/save";
export default function WorkspaceView({
  connect,
  connectionFailed,
  uploadMarket,
  services,
  w,
  tab,
  saved,
  logoutError,
}: {
  connect: string;
  connectionFailed: boolean;
  uploadMarket: string;
  services: React.ReactNode;
  w: Workspace;
  tab: string;
  saved: boolean;
  logoutError: boolean;
}) {
  const [menu, toggle] = useState(false),
    [panel, open] = useState(""),
    [query, search] = useState(""),
    [market, filter] = useState("All marketplaces"),
    [start, from] = useState(""),
    [end, to] = useState("");
  const id = w.business.id,
    owner = ["owner", "super_admin"].includes(w.role);
  const [msg, read] = useActionState(save.bind(null, "notifications", id), "");
  const path = (n: string) =>
    "/dashboard" +
    (n === "dashboard"
      ? ""
      : (Object.hasOwn(modules, n) ? "/" : "/settings/") + n) +
    "?business=" +
    id;
  const links = ["dashboard", ...Object.keys(modules), ...settings];
  const team = w.team.filter((t) =>
    (t.role + t.user_id).includes(query.toLowerCase()),
  );
  function show(n: string) {
    open(panel === n ? "" : n);
    search("");
  }
  if (
    tab === "dashboard" &&
    connect &&
    !w.legacy &&
    ["owner", "manager"].includes(w.role)
  )
    return (
      <div style={{ background: "var(--bg)", minHeight: "100vh" }}>
        <div
          className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-400/20"
          style={{ background: "var(--card)" }}
        >
          <Logo />
          <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold order-last md:order-none w-full md:w-auto">
            <span className="rounded-full bg-green-600 text-white size-6 grid place-items-center">
              &#10003;
            </span>
            Sign up
            <span className="w-3 sm:w-12 h-0.5 bg-green-500" />
            <span className="rounded-full bg-slate-800 text-white size-6 grid place-items-center">
              2
            </span>
            Connect channel
            <span className="w-3 sm:w-12 h-0.5 bg-slate-200" />
            <a className="flex items-center gap-2" href={path("subscription")}>
              <span className="rounded-full bg-slate-400 text-white size-6 grid place-items-center">
                3
              </span>
              Recharge
            </a>
          </div>
          <div className="flex gap-5">
            <a href={path("support")}>Support</a>
            <form action={logout}>
              <button>Log out</button>
            </form>
          </div>
        </div>
        <div className="max-w-4xl mx-auto px-4 py-10">
          <h1 style={{ fontSize: 28, fontWeight: 700 }}>
            Connect your seller account
          </h1>
          <p className="mb-6">
            Select a marketplace to link a store to {w.business.name}.
          </p>
          {connectionFailed && (
            <p role="alert" className="notice">
              Authorization failed. Check your account label and permissions,
              then retry.
            </p>
          )}
          <MarketplaceSetup w={w} initial={connect} key={id} />
          <div className="flex justify-between">
            <a href={path("dashboard")}>Go to dashboard</a>
            <a href={path("subscription")}>Recharge &rarr;</a>
          </div>
        </div>
      </div>
    );
  return (
    <div className={"shell real " + (menu ? "toggled" : "")}>
      {!w.legacy && w.role !== "viewer" && <Recovery business={id} />}
      <aside>
        <div className="between">
          <Logo />
          <button
            className="mobile"
            onClick={() => toggle(false)}
            aria-label="Close menu"
          >
            <X />
          </button>
        </div>
        {links.map((n, i) => {
          const Icon =
            n === "profile"
              ? UserRound
              : n === "business"
                ? Building2
                : n === "security"
                  ? Shield
                  : n === "team"
                    ? Users
                    : n === "upload"
                      ? UploadCloud
                      : n === "dashboard"
                        ? LayoutDashboard
                        : modules[n]
                          ? Store
                          : Settings;
          return (
            <div key={n}>
              {i === 0 && <small>Overview</small>}
              {n === "upload" && <small>Import center</small>}
              {n === "orders" && <small>Orders and finance</small>}
              {n === "inventory" && <small>Inventory</small>}
              {n === "reports" && <small>Reports and account</small>}
              {n === "profile" && <small>Settings</small>}
              <button
                className={"capitalize " + (n === tab ? "active" : "")}
                onClick={() => location.assign(path(n))}
              >
                <Icon />
                {modules[n] || n}
              </button>
            </div>
          );
        })}
        <small>Workspace</small>
        <button onClick={() => location.assign("/tools")}>Seller tools</button>
        <button onClick={() => location.assign("/onboarding")}>
          + Add business
        </button>
        <form action={logout}>
          <button>Logout</button>
        </form>
      </aside>
      <div className="work">
        <div className="bar between">
          <div className="flex gap-3 items-center">
            <button aria-label="Toggle sidebar" onClick={() => toggle(!menu)}>
              <PanelLeft />
            </button>
            <select
              aria-label="Business"
              value={id}
              onChange={(e) => void switchBusiness(e.target.value)}
            >
              {w.companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <label>
              <Search />
              <input
                placeholder="Search your workspace"
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  open("");
                }}
              />
            </label>
          </div>
          <div className="flex items-center gap-4">
            <Theme />
            <button aria-label="Notifications" onClick={() => show("notes")}>
              <Bell />
              {w.notes.filter((n) => !n.read_at).length || ""}
            </button>
            <button aria-label="Profile menu" onClick={() => show("profile")}>
              {w.avatar ? (
                <img
                  src={w.avatar}
                  alt={w.full_name}
                  width={34}
                  height={34}
                  className="rounded-full"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <UserRound />
              )}
            </button>
          </div>
          {(panel || query) && (
            <div className="popover panel">
              <button
                className="float-right"
                onClick={() => show("")}
                aria-label="Close"
              >
                <X />
              </button>
              {query ? (
                <>
                  <strong>Search results</strong>
                  {[
                    ...links,
                    ...w.markets,
                    ...w.companies.map((c) => c.name),
                  ].some((n) =>
                    n.toLowerCase().includes(query.toLowerCase()),
                  ) ? null : (
                    <p>No matches</p>
                  )}
                  {links
                    .filter((n) => n.includes(query.toLowerCase()))
                    .map((n) => (
                      <a key={n} href={path(n)}>
                        {n}
                      </a>
                    ))}
                  {w.markets
                    .filter((n) =>
                      n.toLowerCase().includes(query.toLowerCase()),
                    )
                    .map((n) => (
                      <a key={n} href={path("marketplaces")}>
                        {n}
                      </a>
                    ))}
                  {w.companies
                    .filter((c) =>
                      c.name.toLowerCase().includes(query.toLowerCase()),
                    )
                    .map((c) => (
                      <a key={c.id} href={"/dashboard?business=" + c.id}>
                        {c.name}
                      </a>
                    ))}
                </>
              ) : panel === "notes" ? (
                <>
                  <strong>Notifications</strong>
                  {w.notes.length ? (
                    w.notes.map((n, i) => (
                      <p key={i}>
                        {n.read_at ? "" : "• "}
                        {n.message}
                      </p>
                    ))
                  ) : (
                    <p>No notifications</p>
                  )}
                  <form action={read}>
                    <button>Mark all read</button>
                    {msg}
                  </form>
                </>
              ) : (
                <>
                  <strong>{w.full_name}</strong>
                  <p>{w.email}</p>
                  <a href={path("profile")}>Edit profile</a>
                  <form action={logout}>
                    <button>Logout</button>
                  </form>
                </>
              )}
            </div>
          )}
        </div>
        <div className="content">
          {connectionFailed && (
            <p role="alert">
              Could not connect your seller account. Restart authorization from
              this dashboard.
            </p>
          )}
          {saved && (
            <p role="status" className="notice">
              Changes saved
            </p>
          )}
          {logoutError && (
            <p role="alert">Sign out failed. Please try again.</p>
          )}
          {tab === "dashboard" || Object.hasOwn(modules, tab) ? (
            <>
              <div className="between heading">
                <div>
                  <small>Welcome, {w.full_name}</small>
                  <h2>{modules[tab] || w.business.name}</h2>
                  <p>
                    {w.role.replace("_", " ")} · {w.markets.length} report
                    channels
                  </p>
                </div>
                {tab !== "dashboard" && (
                  <button
                    className="upload"
                    onClick={() => location.assign(path("upload"))}
                  >
                    <UploadCloud />
                    Upload Reports
                  </button>
                )}
              </div>
              {tab === "dashboard" && !w.legacy && <MarketplaceSetup w={w} />}
              <div className="heading flex gap-2 flex-wrap">
                <Presets
                  set={(a, b) => {
                    from(a);
                    to(b);
                  }}
                />
                <select
                  aria-label="Marketplace"
                  value={market}
                  onChange={(e) => filter(e.target.value)}
                >
                  {["All marketplaces", ...w.markets].map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
                <label>
                  From
                  <input
                    type="date"
                    max={end}
                    value={start}
                    onChange={(e) => from(e.target.value)}
                  />
                </label>
                <label>
                  To
                  <input
                    type="date"
                    min={start}
                    value={end}
                    onChange={(e) => to(e.target.value)}
                  />
                </label>
              </div>
              {services ?? (
                <Operations
                  key={tab + id + uploadMarket}
                  uploadMarket={uploadMarket}
                  tab={tab}
                  w={w}
                  market={market}
                  start={start}
                  end={end}
                />
              )}
            </>
          ) : (
            <div className="max-w-3xl">
              <h2 className="capitalize pb-5">{tab} settings</h2>
              {tab === "team" && (
                <div className="panel scroll mb-4">
                  <table>
                    <thead>
                      <tr>
                        <th>Team ID</th>
                        <th>Role</th>
                      </tr>
                    </thead>
                    <tbody>
                      {team.map((t) => (
                        <tr key={t.user_id}>
                          <td>{t.user_id === w.id ? "You" : t.user_id}</td>
                          <td>
                            {owner &&
                            t.role !== "owner" &&
                            t.user_id !== w.id ? (
                              <TeamRow w={w} id={t.user_id} role={t.role} />
                            ) : (
                              t.role
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {(tab !== "team" || owner) && (
                <Editor
                  key={id + tab + uploadMarket}
                  mode={tab}
                  w={w}
                  suggested={uploadMarket}
                />
              )}
            </div>
          )}
        </div>
      </div>
      <div className="bottom">
        {["dashboard", "business", "team", "profile"].map((n) => (
          <a key={n} href={path(n)}>
            {n}
          </a>
        ))}
      </div>
    </div>
  );
}
