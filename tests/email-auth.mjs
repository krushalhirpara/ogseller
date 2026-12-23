// Isolated local Supabase HTTP fixture. Never submit these forms to a real project.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { chromium, expect } from "@playwright/test";
import { setTimeout as sleep } from "node:timers/promises";
import { randomUUID } from "node:crypto";
const email = "owner@example.invalid",
  password = "Example-pass-123!",
  site = "http://127.0.0.1:3217";
const user = {
  id: randomUUID(),
  email,
  app_metadata: { provider: "email" },
  user_metadata: {},
  identities: [{ provider: "email" }],
};
const session = () => ({
  access_token: randomUUID(),
  refresh_token: randomUUID(),
  expires_in: 3600,
  token_type: "bearer",
  user: { ...user, email_confirmed_at: new Date().toISOString() },
});
const calls = [];
const mock = createServer(async (req, res) => {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const body = JSON.parse(raw || "{}");
  const path = req.url.split("?")[0];
  calls.push(path);
  function send(data, status = 200) {
    res.writeHead(status, {
      "content-type": "application/json",
      "X-Supabase-Api-Version": "2024-01-01",
    });
    res.end(JSON.stringify(data));
  }
  if (path === "/auth/v1/signup") {
    if (body.email === "auto@example.invalid") return send(session());
    if (body.email === "duplicate@example.invalid")
      return send({ ...user, identities: [] });
    if (body.email !== email)
      return send(
        { error_code: "over_email_send_rate_limit", msg: "Rate limited" },
        429,
      );
    user.user_metadata = body.data;
    return send(user);
  }
  if (path === "/auth/v1/resend" && body.email !== email)
    return send(
      { error_code: "over_email_send_rate_limit", msg: "Rate limited" },
      429,
    );
  if (
    (path === "/auth/v1/resend" && body.type === "signup") ||
    path === "/auth/v1/recover" ||
    path === "/auth/v1/logout"
  )
    return send({});
  if (path === "/auth/v1/verify") {
    if (
      body.token ===
      (body.type === "email"
        ? "12345678"
        : body.type === "recovery"
          ? "87654321"
          : "-")
    )
      return send(session());
    return send({ error_code: "otp_expired", msg: "Expired" }, 403);
  }
  if (path === "/auth/v1/token")
    return body.email === email && body.password === password
      ? send(session())
      : send({ error_code: "invalid_credentials", msg: "Invalid" }, 400);
  if (path === "/auth/v1/user") return send(session().user);
  if (path === "/rest/v1/rpc/access_enabled") return send(true);
  if (path === "/rest/v1/profiles") return send([]);
  send({}, 404);
});
await new Promise((resolve) => mock.listen(0, "127.0.0.1", resolve));
const port = mock.address().port;
const app = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", "3217"],
  {
    windowsHide: true,
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:" + port,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
      SITE_URL: site,
      AUTH_RESEND_SECONDS: "2",
      AUTH_OTP_LENGTH: "8",
      GOOGLE_LOGIN: "false",
      RAZORPAY_KEY_ID: "",
      RAZORPAY_KEY_SECRET: "",
      SUPABASE_SECRET_KEY: "",
    },
  },
);
let browser;
try {
  for (let i = 0; i < 60; i++) {
    if (app.exitCode !== null) throw Error("Fixture startup failed");
    if (
      await fetch(site + "/api/health")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await sleep(500);
  }
  browser = await chromium.launch({ channel: "msedge" });
  const p = await browser.newPage();
  p.setDefaultTimeout(12000);
  const input = (n) => p.locator("form.fields [name=" + n + "]");
  const submit = () => p.locator("form.fields button.inline-flex").click();
  const visit = async (path) => {
    await p.goto(site + path);
    await p.waitForLoadState("networkidle");
  };
  await visit("/register");
  for (const [n, v] of Object.entries({
    name: "Test Owner",
    business: "Fixture",
    mobile: "9876543210",
    email: "rate@example.invalid",
    password,
    confirm: password,
  }))
    await input(n).fill(v);
  await input("terms").check();
  await submit();
  await expect(
    p.getByRole("alert").filter({ hasText: "Too many" }),
  ).toBeVisible();
  const register = async (address) => {
    await input("email").fill(address);
    await input("password").fill(password);
    await input("confirm").fill(password);
    await input("terms").check();
    await submit();
  };
  await register("auto@example.invalid");
  await expect(p.locator("form [role=alert]")).toContainText(
    "verification is unavailable",
  );
  await register(email);
  await p.waitForURL(site + "/verify-email");
  expect(user.user_metadata.business).toBe("Fixture");
  await expect(p.locator(".authInfo strong")).toHaveText(email);
  await expect(input("token")).toBeFocused();
  await expect(input("resend")).toBeDisabled();
  await input("resend").click();
  await expect(p.locator(".authInfo[role=status]")).toBeVisible();
  expect(calls).toContain("/auth/v1/resend");
  await p.getByText("Change email").click();
  await input("email").fill("rate@example.invalid");
  await input("resend").click();
  await expect(p.locator("form [role=alert]")).toContainText("Too many");
  await expect(p.locator(".authInfo[role=status]")).toHaveCount(0);
  await input("email").fill(email);
  await input("token").fill("00000000");
  await submit();
  await expect(p.locator("form [role=alert]")).toContainText("expired");
  await input("token").fill("1234 5678");
  await submit();
  await p.waitForURL(site + "/onboarding");
  await expect(p.locator(".authSuccess")).toContainText("Email verified");
  await p.reload();
  await expect(p.getByText("Set up your business")).toBeVisible();
  await p.getByText("Logout").click();
  await p.waitForURL(site + "/login");
  await input("email").fill("missing@example.invalid");
  await input("password").fill(password);
  await submit();
  await expect(p.locator("form [role=alert]")).toContainText(
    "Could not sign in",
  );
  await input("email").fill(email);
  await input("password").fill(password);
  await input("remember").check();
  await submit();
  await p.waitForURL(site + "/onboarding");
  expect(
    (await p.context().cookies()).some(
      (c) => c.name.endsWith("-auth-token") && c.httpOnly && c.expires > 0,
    ),
  ).toBeTruthy();
  await p.getByText("Logout").click();
  await p.waitForURL(site + "/login");
  await visit("/forgot-password");
  await input("email").fill(email);
  await submit();
  await p.waitForURL(site + "/reset-password");
  await input("token").fill("87654321");
  await input("password").fill(password + "2");
  await input("confirm").fill(password + "2");
  await submit();
  await expect(p.locator(".authSuccess")).toContainText("Password updated");
  await visit("/dashboard");
  await p.waitForURL(site + "/login");
  await visit("/register");
  await input("name").fill("Duplicate");
  await input("business").fill("Fixture");
  await input("mobile").fill("9876543210");
  await register("duplicate@example.invalid");
  await p.waitForURL(site + "/verify-email");
  await expect(p.locator(".authInfo")).toContainText("If eligible");
  await visit("/dashboard");
  await p.waitForURL(site + "/login");
  console.log("Local email auth fixture passed");
} finally {
  await browser?.close();
  app.kill("SIGTERM");
  mock.close();
  mock.closeAllConnections();
}
