import { account } from "../../../lib/server";
export async function GET(req: Request) {
  const { db, user } = await account();
  const id = new URL(req.url).searchParams.get("business");
  const { data } = await db
    .from("business_members")
    .select("role")
    .eq("business_id", id)
    .eq("user_id", user.id)
    .single();
  if (!data) return new Response(null, { status: 403 });
  async function read(table: string) {
    const result: unknown[] = [];
    for (let offset = 0; offset < 100000;) {
      let query = db
        .from(table)
        .select("*", { count: "exact" })
        .eq("business_id", id);
      query =
        table === "seller_entries"
          ? query.eq("reversed", false).order("batch_id").order("line")
          : query.order("created_at", { ascending: false }).order("id");
      const { data, error, count } = await query.range(offset, offset + 999);
      if (
        error ||
        count === null ||
        count > 100000 ||
        (!data.length && offset < count)
      )
        throw Error("Incomplete result");
      result.push(...data);
      offset += data.length;
      if (offset === count) return result;
    }
    throw Error("Limit reached");
  }
  try {
    const [entries, batches] = await Promise.all([
      read("seller_entries"),
      read("report_batches"),
    ]);
    return Response.json(
      { entries, batches },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return new Response(null, { status: 503 });
  }
}
