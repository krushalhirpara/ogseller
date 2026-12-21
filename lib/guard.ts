export function originOK(req: Request) {
  return (
    req.headers.get("origin") ===
    new URL(process.env.SITE_URL || "http://localhost:3000").origin
  );
}
