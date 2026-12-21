import { createClient } from "@supabase/supabase-js";
import { configured, url, key } from "../../../lib/config";
export async function GET() {
  if (!configured) return Response.json([]);
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data } = await db.from("plans").select("name,rupees,imports");
  return Response.json(data || [], {
    headers: { "Cache-Control": "public,max-age=60" },
  });
}
