export const productionSite = "https://ogseller-6vdd.vercel.app";
// Do not derive OAuth destinations from incoming proxy headers.
export function siteOrigin() {
  if (process.env.VERCEL_ENV === "production") return productionSite;
  return (
    process.env.SITE_URL ||
    (process.env.NODE_ENV === "production"
      ? productionSite
      : "http://localhost:3000")
  );
}
