import { siteOrigin } from "../lib/site";
export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/dashboard",
        "/admin",
        "/api",
        "/auth",
        "/onboarding",
        "/reset-password",
        "/verify-email",
      ],
    },
    sitemap: siteOrigin() + "/sitemap.xml",
  };
}
