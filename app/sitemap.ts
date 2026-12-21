import { pages } from "../lib/pages";
import { tools, slug } from "../lib/tools";
export default function sitemap() {
  return [
    "",
    ...Object.keys(pages),
    "tools",
    ...tools.map((t) => "tools/" + slug(t)),
  ].map((p) => ({
    url: new URL("/" + p, process.env.SITE_URL || "http://localhost:3000").href,
  }));
}
