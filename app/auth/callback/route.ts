import { redirect } from "next/navigation";
import { client } from "../../../lib/server";
import { configured, google } from "../../../lib/config";
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code");
  if (configured && google && code) {
    const db = await client();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) redirect("/dashboard");
  }
  redirect("/login?oauthError=1");
}
