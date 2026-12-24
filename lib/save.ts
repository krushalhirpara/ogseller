"use server";
import { redirect } from "next/navigation";
import { account } from "./server";
import { fields, roles, channels } from "./workspace";
import { z } from "zod";
export async function joinTeam(f: FormData) {
  const { db, user } = await account(false, true);
  const full_name = String(f.get("full_name") || "").trim(),
    mobile = String(f.get("mobile") || "");
  if (
    f.get("terms") !== "on" ||
    !full_name ||
    full_name.length > 120 ||
    !/^([6-9]\d{9})$/.test(mobile)
  )
    redirect("/onboarding?failed=1");
  const { error } = await db
    .from("profiles")
    .upsert({ id: user.id, full_name, mobile }, { ignoreDuplicates: true });
  if (!error) {
    const result = await db
      .from("profiles")
      .update({ mobile, full_name })
      .eq("id", user.id)
      .is("mobile", null);
    if (result.error) redirect("/onboarding?failed=1");
  }
  redirect(error ? "/onboarding?failed=1" : "/onboarding?team=1");
}
export async function switchBusiness(id: string) {
  const { db, user } = await account(false);
  if (!z.uuid().safeParse(id).success) redirect("/dashboard");
  const { data } = await db
    .from("business_members")
    .select("role")
    .eq("user_id", user.id)
    .eq("business_id", id)
    .maybeSingle();
  if (data) {
    const prefs = db.from("user_preferences");
    const current = await prefs
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();
    const { error } = current.data
      ? await prefs.update({ business_id: id }).eq("user_id", user.id)
      : await prefs.insert({ business_id: id, user_id: user.id });
    if (error) redirect("/dashboard?switchError=1");
  }
  redirect("/dashboard?business=" + id);
}
export async function save(
  mode: string,
  id: string,
  _state: string,
  f: FormData,
): Promise<string> {
  const { db, user, legacy } = await account(false, mode === "onboarding");
  if (mode === "onboarding" && f.get("terms") !== "on")
    return "Accept the terms to finish setup.";
  const get = (n: string) => String(f.get(n) ?? "").trim();
  const info = Object.fromEntries(Object.keys(fields).map((n) => [n, get(n)]));
  if (legacy) delete info.brand;
  const markets = f.getAll("market").map(String);
  const cost = get("packaging"),
    expense = get("expense_mode");
  const failure =
    "Unable to save. Check the values, membership and permissions.";
  if (["business", "onboarding"].includes(mode)) {
    if (
      Object.entries(info).some(([k, v]) => k !== "gstin" && !v) ||
      !z.email().safeParse(info.email).success ||
      !/^\d{6}$/.test(info.pin) ||
      !/^([6-9]\d{9})$/.test(info.mobile)
    )
      return "Check all required business details.";
    info.gstin = info.gstin.toUpperCase();
    if (
      info.gstin &&
      !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(info.gstin)
    )
      return "Check your GSTIN format.";
  }
  if (
    ["marketplaces", "onboarding"].includes(mode) &&
    (!markets.length || markets.some((n) => !channels.includes(n)))
  )
    return "Select at least one marketplace.";
  if (
    ["preferences", "onboarding"].includes(mode) &&
    (!/^\d{1,10}(\.\d{1,2})?$/.test(cost) ||
      !["Manual", "Per order", "Monthly"].includes(expense))
  )
    return "Enter packaging cost in rupees with up to two decimal places.";
  if (mode === "onboarding") {
    // A Google profile can exist before the first workspace.
    const contact = await db
      .from("profiles")
      .update({ mobile: info.mobile })
      .eq("id", user.id)
      .is("mobile", null);
    if (contact.error) return failure;
    const { data: created, error } = await db.rpc(
      legacy ? "create_workspace" : "create_seller_workspace",
      {
        info,
        channels: markets,
        cost,
        mode: expense,
      },
    );
    if (error) return failure;
    redirect(
      legacy
        ? "/dashboard"
        : "/dashboard?connect=flipkart&business=" + encodeURIComponent(created),
    );
  }
  if (mode === "security") {
    const password = String(f.get("password"));
    if (
      password.length < 10 ||
      password.length > 128 ||
      password !== f.get("confirm")
    )
      return "Use matching passwords of 10–128 characters.";
    const { error } = await db.auth.updateUser({ password });
    return error
      ? "Unable to update password. Sign in again or use password recovery."
      : "Password updated.";
  }
  if (mode === "profile") {
    if (!get("full_name") || !/^([6-9]\d{9})$/.test(get("mobile")))
      return "Enter a name and ten-digit Indian mobile number.";
    const { error } = await db
      .from("profiles")
      .update({ full_name: get("full_name"), mobile: get("mobile") })
      .eq("id", user.id)
      .select("id")
      .single();
    if (error) return failure;
  } else {
    const { data: membership } = await db
      .from("business_members")
      .select("role")
      .eq("business_id", id)
      .eq("user_id", user.id)
      .maybeSingle();
    const { data: profile } = await db
      .from("profiles")
      .select("is_super_admin")
      .eq("id", user.id)
      .single();
    const admin = profile?.is_super_admin;
    if (!membership && !admin) return failure;
    const owner = admin || membership?.role === "owner",
      manager = owner || membership?.role === "manager";
    if (mode === "notifications") {
      const { error } = await db
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("business_id", id)
        .eq("user_id", user.id);
      if (error) return failure;
    } else if (mode === "business" && manager) {
      const { error } = await db
        .from("businesses")
        .update({ ...info, gstin: info.gstin || null })
        .eq("id", id)
        .select("id")
        .single();
      if (error) return failure;
    } else if (mode === "marketplaces" && manager) {
      const { error } = await db.rpc("set_markets", {
        b: id,
        channels: markets,
      });
      if (error) return failure;
    } else if (
      mode === "preferences" &&
      (manager || membership?.role === "accountant")
    ) {
      const { error } = await db
        .from("business_settings")
        .update({ packaging: cost, expense_mode: expense })
        .eq("business_id", id)
        .select("business_id")
        .single();
      if (error) return failure;
    } else if (mode === "team" && owner) {
      const target = get("member"),
        role = get("role");
      if (
        target === user.id ||
        !z.uuid().safeParse(target) ||
        !roles.includes(role)
      )
        return "Choose another registered member and a valid role.";
      const team = db.from("business_members");
      const op = get("operation");
      const query =
        op === "add"
          ? team.insert({ business_id: id, user_id: target, role })
          : (op === "remove" ? team.delete() : team.update({ role }))
              .eq("business_id", id)
              .eq("user_id", target);
      const { error } = await query.select("user_id").single();
      if (error) return failure;
    } else return failure;
  }
  redirect(
    "/dashboard" +
      (mode === "notifications" || mode === "marketplaces"
        ? ""
        : "/settings/" + mode) +
      "?business=" +
      id +
      "&saved=1",
  );
}
