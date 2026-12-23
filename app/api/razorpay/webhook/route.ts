import { confirmOrder, signed } from "../../../../lib/razorpay";
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length")) > 262144)
    return new Response(null, { status: 413 });
  const raw = await req.text();
  if (!signed(raw, req.headers.get("x-razorpay-signature") || "", true))
    return new Response(null, { status: 401 });
  try {
    const event = JSON.parse(raw);
    if (
      event.event === "order.paid" &&
      !(await confirmOrder(event.payload.order.entity.id))
    )
      return new Response(null, { status: 503 });
    return Response.json({ received: true });
  } catch {
    return new Response(null, { status: 503 });
  }
}
