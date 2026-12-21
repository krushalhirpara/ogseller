import { authentic, verifyPayment } from "../../../../lib/cashfree";
import { z } from "zod";
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length")) > 262144)
    return new Response(null, { status: 413 });
  const raw = await req.text();
  if (
    !authentic(
      raw,
      req.headers.get("x-webhook-timestamp") || "",
      req.headers.get("x-webhook-signature") || "",
    )
  )
    return new Response(null, { status: 401 });
  try {
    const id = JSON.parse(raw)?.data?.order?.order_id;
    if (!z.uuid().safeParse(id).success)
      return new Response(null, { status: 400 });
    await verifyPayment(id);
    return Response.json({ received: true });
  } catch {
    return new Response(null, { status: 503 });
  }
}
