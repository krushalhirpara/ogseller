import { account } from "../../../lib/server";
import { columns, kinds } from "../../../lib/books";
import { z } from "zod";
import { unparse } from "papaparse";
export async function GET(req: Request) {
  const b = new URL(req.url).searchParams.get("business");
  if (!z.uuid().safeParse(b).success)
    return new Response(null, { status: 400 });
  const { user, db } = await account();
  const { data } = await db
    .from("business_members")
    .select("role")
    .eq("user_id", user.id)
    .eq("business_id", b)
    .single();
  if (!data) return new Response(null, { status: 403 });
  const manifest = await db.rpc("export_manifest", { b });
  if (manifest.error)
    return new Response("Export manifest unavailable", { status: 503 });
  const batches = z
    .array(z.object({ id: z.uuid(), rows: z.number().int().positive() }))
    .parse(manifest.data);
  let offset = 0,
    remaining = 0;
  const fields = Array.from(
    new Set(kinds.flatMap((k) => columns(k).map((c) => c.replace("!", "")))),
  );
  const header = ["marketplace", "kind", "batch", "line", ...fields];
  const encode = new TextEncoder();
  let batch = "",
    line = 0;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(encode.encode("\ufeff" + header.join(",") + "\r\n"));
    },
    async pull(controller) {
      if (offset >= batches.length) {
        controller.close();
        return;
      }
      const group = batches.slice(offset, offset + 50);
      if (!batch) remaining = group.reduce((sum, x) => sum + x.rows, 0);
      let query = db
        .from("seller_entries")
        .select("marketplace,kind,batch_id,line,details")
        .eq("business_id", b)
        .in(
          "batch_id",
          group.map((x) => x.id),
        );
      if (batch)
        query = query.or(
          "batch_id.gt." +
            batch +
            ",and(batch_id.eq." +
            batch +
            ",line.gt." +
            line +
            ")",
        );
      const { data, error } = await query
        .order("batch_id")
        .order("line")
        .limit(500);
      if (error) throw Error("Export interrupted");
      if (!data.length || data.length > remaining)
        throw Error("Export interrupted: incomplete snapshot");
      remaining -= data.length;
      const page = data.map((r) => [
        r.marketplace,
        r.kind,
        r.batch_id,
        r.line,
        ...fields.map((k) => r.details[k] ?? ""),
      ]);
      controller.enqueue(
        encode.encode(
          unparse(page, { escapeFormulae: /^\s*[=+@-]|^[\t\r\n]/ }) + "\r\n",
        ),
      );
      batch = data[data.length - 1].batch_id;
      line = data[data.length - 1].line;
      if (!remaining) {
        offset += group.length;
        line = 0;
        batch = "";
      }
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="OgSeller-active-entries.csv"',
      "Cache-Control": "private, no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
