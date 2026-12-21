"use server";
import { after } from "next/server";
import { account } from "./server";
import { normalize, checked, kinds, type Data, type Kind } from "./books";
import { createHash } from "node:crypto";
import { z } from "zod";
export async function report(
  b: string,
  channel: string,
  kind: Kind,
  source: string,
  hash: string,
  template: Data,
  rows: Data[],
) {
  const { db, user } = await account(false);
  if (
    !kinds.includes(kind) ||
    !z.uuid().safeParse(b).success ||
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > 10000
  )
    return "Invalid batch";
  const { data } = await db
    .from("business_members")
    .select("role")
    .eq("business_id", b)
    .eq("user_id", user.id)
    .single();
  if (!data || data.role === "viewer") return "Access denied";
  try {
    const records = rows.map((row) => normalize(kind, row));
    checked(
      records.map((details) => ({ kind, marketplace: channel, details })),
    );
    const digest = createHash("sha256")
      .update(hash || JSON.stringify(records))
      .digest("hex");
    const { error, data: job } = await db.rpc("queue_report", {
      b,
      channel,
      category: kind,
      digest,
      filename: source,
      template,
      records,
    });
    if (error)
      return error.code === "23505"
        ? "Duplicate file or reference. No changes saved."
        : error.message.includes("Queue full")
          ? "Resolve pending imports before submitting more."
          : error.message.includes("limit")
            ? "Your plan limit was reached."
            : "Import rejected. Check permissions, migration and file limits.";
    after(async () => {
      await db.rpc("process_report", { job, command: "run" });
    });
    return "";
  } catch (e) {
    return e instanceof Error ? e.message : "Invalid entries";
  }
}
export async function reverse(b: string, batch: string) {
  const { db } = await account(false);
  const { error } = await db.rpc("reverse_report", { b, batch });
  return error ? "Could not reverse. Check owner or manager permissions." : "";
}

export async function jobs(b: string) {
  const { db } = await account(false);
  const { data } = await db
    .from("import_jobs")
    .select("id,source,status,error_message,attempts")
    .eq("business_id", b)
    .in("status", ["Queued", "Failed"])
    .order("created_at");
  return data;
}
export async function processJob(job: string, cancel: boolean) {
  const { db } = await account(false);
  const { error } = await db.rpc("process_report", {
    job,
    command: cancel ? "cancel" : "retry",
  });
  return !error;
}

export async function recover(business: string) {
  if (!z.uuid().safeParse(business).success) return 0;
  const { db } = await account(false);
  const { data, error } = await db.rpc("resume_imports", { b: business });
  return error ? 0 : Number(data);
}
