import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { url, key, options, configured } from "./lib/config";
export async function proxy(req: NextRequest) {
  let response = NextResponse.next({ request: req });
  if (configured) {
    const db = createServerClient(url, key, {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll(items, headers) {
          for (const { name, value } of items) req.cookies.set(name, value);
          response = NextResponse.next({ request: req });
          for (const { name, value, options: o } of items)
            response.cookies.set(
              name,
              value,
              options(o, req.cookies.get("sh-persist")?.value === "yes"),
            );
          for (const [k, v] of Object.entries(headers))
            response.headers.set(k, v);
        },
      },
    });
    await db.auth.getClaims();
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/onboarding",
    "/admin/:path*",
    "/api/books",
    "/api/export",
    "/api/parse",
    "/api/evidence",
  ],
};
