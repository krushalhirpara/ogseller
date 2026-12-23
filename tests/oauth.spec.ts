import { siteOrigin } from "../lib/site";
import { test, expect } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { callbackUrl, trustedAuthorization } from "../lib/oauth";
test.use({ channel: "msedge", baseURL: "http://localhost:3000" });
test("SSR produces a Google PKCE challenge and saves a verifier without starting a session", async () => {
  const project = "https://example.supabase.co",
    callback = "http://localhost:3000/auth/callback";
  const names: string[] = [];
  const db = createServerClient(project, "offline-test-only", {
    cookies: {
      getAll: () => [],
      setAll: (items) => {
        names.push(...items.map((i) => i.name));
      },
    },
  });
  const result = await db.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: callback,
      queryParams: { prompt: "select_account" },
      skipBrowserRedirect: true,
    },
  });
  expect(result.error).toBeNull();
  const target = result.data.url!;
  expect(trustedAuthorization(target, project, callback)).toBe(true);
  expect(names.some((n) => n.endsWith("code-verifier"))).toBe(true);
  expect(new URL(target).searchParams.get("prompt")).toBe("select_account");
  expect(
    trustedAuthorization(
      target.replace("example.supabase.co", "other.example"),
      project,
      callback,
    ),
  ).toBe(false);
  expect(callbackUrl("http://localhost:3000/")?.href).toBe(callback);
  for (const bad of [
    "//example.org",
    "http://example.org",
    "https://user@example.org",
    "https://example.org/other",
  ])
    expect(callbackUrl(bad)).toBeNull();
});
test("cancellation and missing code return only to login", async ({ page }) => {
  for (const [query, reason] of [
    ["error=access_denied", "cancelled"],
    ["", "missing"],
    ["code=one&code=two", "missing"],
  ]) {
    await page.goto("/auth/callback?" + query + "&next=https://example.org");
    await expect(page).toHaveURL(
      "http://localhost:3000/login?oauthError=" + reason,
    );
    await expect(
      page.getByRole("alert").filter({
        hasText: reason === "cancelled" ? "cancelled" : "Missing sign-in code",
      }),
    ).toBeVisible();
  }
});

test("double submission starts one Google flow with a matching HTTP-only cookie", async ({
  page,
}) => {
  await page.route("https://**/*", (r) =>
    r.fulfill({ status: 200, body: "offline" }),
  );
  await page.goto("/login");
  const button = page.locator(".googleAction");
  test.skip(
    !(await button.count()) || (await button.isDisabled()),
    "Google disabled locally",
  );
  let posts = 0,
    provider = 0;
  page.on("request", (r) => {
    if (r.method() === "POST" && new URL(r.url()).pathname === "/login")
      posts++;
    if (new URL(r.url()).pathname === "/auth/v1/authorize") provider++;
  });
  await page.waitForLoadState("load");
  await button.evaluate((b) => {
    const form = b.closest("form")!;
    form.requestSubmit();
    form.requestSubmit();
  });
  await expect.poll(() => provider, { timeout: 12000 }).toBe(1);
  expect(posts).toBe(1);
  const jar = await page
    .context()
    .cookies("http://localhost:3000/auth/callback");
  const flow = jar.find((c) => c.name === "og-oauth")?.value.split(".")[1];
  expect(
    !!flow &&
      jar.some(
        (c) =>
          c.name.endsWith("-flow-" + flow + "-code-verifier") &&
          c.httpOnly &&
          c.sameSite === "Lax" &&
          c.path === "/" &&
          !c.secure,
      ),
  ).toBe(true);
});

test("Production callback ignores stale site aliases and localhost", () => {
  const previous = process.env;
  try {
    process.env = {
      ...previous,
      VERCEL_ENV: "production",
      SITE_URL: "https://ogseller.vercel.app",
    };
    expect(callbackUrl(siteOrigin())?.href).toBe(
      "https://ogseller-6vdd.vercel.app/auth/callback",
    );
    expect(callbackUrl("http://localhost:3000")).toBeNull();
  } finally {
    process.env = previous;
  }
});
