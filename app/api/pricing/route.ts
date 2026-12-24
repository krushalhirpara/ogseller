import { packs } from "../../../lib/recharge";
export function GET() {
  return Response.json(packs);
}
