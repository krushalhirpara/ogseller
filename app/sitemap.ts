import { siteOrigin } from "../lib/site";
import { pages } from "../lib/pages";
import { tools, slug } from "../lib/tools";
export default function sitemap() {
  return [
    "",
    ...Object.keys(pages),
    "tools",
    ...tools.map((t) => "tools/" + slug(t)),
  ].map((p) => ({
    url: new URL("/" + p, siteOrigin()).href,
  }));
}
