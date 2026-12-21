"use server";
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
    const { error } = await db.rpc("post_report", {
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
        : error.message.includes("limit")
          ? "Your plan limit was reached."
          : "Import rejected. Check permissions, migration and file limits.";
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
