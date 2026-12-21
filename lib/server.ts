import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { redirect } from "next/navigation";
import { url, key, options, configured } from "./config";
export async function client(persist?: boolean, readonly = false) {
  const jar = await cookies();
  const remember = persist ?? jar.get("sh-persist")?.value === "yes";
  if (persist !== undefined)
    jar.set(
      "sh-persist",
      persist ? "yes" : "no",
      options({ maxAge: persist ? 31536000 : 0 }, true),
    );
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(items) {
        if (!readonly)
          for (const item of items)
            jar.set(item.name, item.value, options(item.options, remember));
      },
    },
  });
}
export async function account(readonly = true) {
  if (!configured) redirect("/login");
  const db = await client(undefined, readonly);
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");
  if (!user.email_confirmed_at) redirect("/verify-email");
  const enabled = await db.rpc("access_enabled");
  if (enabled.error) redirect("/login?schema=1");
  if (enabled.data === false) redirect("/login?suspended=1");
  return { db, user };
}
