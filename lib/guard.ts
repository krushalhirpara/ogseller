import { siteOrigin } from "./site";
import { callbackUrl } from "./oauth";
export function originOK(req: Request) {
  const site = callbackUrl(siteOrigin());
  return !!site && req.headers.get("origin") === site.origin;
}
