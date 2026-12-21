import { notFound } from "next/navigation";
import { tools, slug, instructions } from "../../../lib/tools";
import { Logo, Theme } from "../../shared";
import Tool from "./tool";
type Props = { params: Promise<{ tool?: string[] }> };
export async function generateMetadata({ params }: Props) {
  const tag = (await params).tool?.join("/") || "",
    i = tools.findIndex((t) => slug(t) === tag);
  return {
    title: (tools[i] || "Free seller tools") + " | OgSeller",
    description:
      i < 0
        ? "Explore 40 seller tools for Indian marketplaces."
        : instructions(i),
    alternates: { canonical: "/tools/" + tag },
  };
}
export default async function Page({ params }: Props) {
  const tag = (await params).tool?.join("/") || "",
    i = tools.findIndex((t) => slug(t) === tag);
  if (tag && i < 0) notFound();
  return (
    <main className="wrap py-8">
      <div className="between">
        <Logo />
        <Theme />
      </div>
      <p className="mt-10">
        <a href="/">Home</a> / <a href="/tools">Seller tools</a>
      </p>
      <h2 className="mt-3">{tools[i] || "Free seller tools"}</h2>
      {i < 0 ? (
        <div className="toolCards">
          {tools.map((t, j) => (
            <a key={t} href={"/tools/" + slug(t)} className="box">
              <small>
                {j < 12
                  ? "Finance"
                  : j < 18
                    ? "Productivity"
                    : j < 24
                      ? "Labels"
                      : j < 30
                        ? "Images"
                        : "Documents"}
              </small>
              <h3>{t} →</h3>
            </a>
          ))}
        </div>
      ) : (
        <div className="max-w-3xl mx-auto">
          <p className="notice mb-5">{instructions(i)}</p>
          <Tool index={i} />
          <details>
            <summary>Where do my files go?</summary>This utility processes
            selected files in your browser. Downloads stay on your device.
          </details>
        </div>
      )}
    </main>
  );
}
