import { account } from "../../../lib/server";
import { z } from "zod";
import { originOK } from "../../../lib/guard";
async function target(req: Request) {
  const id = new URL(req.url).searchParams.get("ticket");
  if (!z.uuid().safeParse(id).success) return;
  const { db } = await account();
  const { data } = await db
    .from("tickets")
    .select("business_id")
    .eq("id", id)
    .single();
  if (!data) return;
  return {
    store: db.storage.from("ogseller-support"),
    path: data.business_id + "/" + id + "/evidence",
    business: data.business_id,
  };
}
export async function GET(req: Request) {
  const file = await target(req);
  if (!file) return new Response(null, { status: 404 });
  const { data } = await file.store.createSignedUrl(file.path, 60, {
    download: "evidence",
  });
  if (!data) return new Response("No attachment found.", { status: 404 });
  return new Response(null, {
    status: 303,
    headers: {
      location: data.signedUrl,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
export async function POST(req: Request) {
  if (!originOK(req)) return new Response(null, { status: 403 });
  const length = Number(req.headers.get("content-length"));
  if (!length || length > 5250000)
    return new Response("Maximum 5 MB", { status: 413 });
  const dest = await target(req);
  if (!dest) return new Response(null, { status: 403 });
  const file = (await req.formData()).get("file");
  if (!(file instanceof File) || file.size > 5242880)
    return new Response("Invalid file", { status: 400 });
  const buf = Buffer.from(await file.arrayBuffer());
  const mime =
    buf.subarray(0, 5).toString() === "%PDF-"
      ? "application/pdf"
      : buf.subarray(0, 3).toString("hex") === "ffd8ff"
        ? "image/jpeg"
        : buf.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
          ? "image/png"
          : "";
  if (!mime) return new Response("Choose a PNG, JPEG or PDF.", { status: 400 });
  const { error } = await dest.store.upload(dest.path, buf, {
    contentType: mime,
    upsert: false,
  });
  if (error)
    return new Response(
      "Could not attach file. Only one file per ticket is supported.",
      { status: 409 },
    );
  return new Response(null, {
    status: 303,
    headers: { location: "/dashboard/support?business=" + dest.business },
  });
}
