import { ArrowUpRight, Store } from "lucide-react";
import { channels, type Workspace } from "../../lib/workspace";
import type { Batch } from "../../lib/modules";

const portals: Record<string, [string, string]> = {
  Meesho: ["https://supplier.meesho.com/", "#ad1766"],
  Myntra: ["https://partners.myntrainfo.com/", "#c32e49"],
  Amazon: ["https://sellercentral.amazon.in/", "#24354a"],
  Flipkart: ["https://seller.flipkart.com/", "#1758ca"],
  AJIO: ["https://seller.ajio.com/ajiocommerce/", "#336462"],
};

export default function MarketplaceSetup({
  w,
  batches,
}: {
  w: Workspace;
  batches: Batch[];
}) {
  const active = batches.filter((x) => !x.rolled_back_at);
  const manage = ["owner", "manager", "super_admin"].includes(w.role);
  const business = encodeURIComponent(w.business.id);
  return (
    <details className="panel mb-5" open={!active.length}>
      <summary className="cursor-pointer text-lg font-semibold">
        Set up your marketplaces
      </summary>
      <p className="mt-2 mb-5">
        Manual import · Open your seller portal and download an orders report.
        Upload the CSV or Excel file here, match the columns and confirm. Repeat
        for new reports. Automatic sync is off.
      </p>
      <div
        className="grid gap-3"
        style={{
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%, 195px),1fr))",
        }}
      >
        {channels.map((name) => {
          const [url, color] = portals[name];
          const enabled = w.markets.includes(name);
          const last = active.find((x) => x.marketplace === name);
          const query =
            "?business=" + business + "&market=" + encodeURIComponent(name);
          return (
            <section
              key={name}
              className="rounded-2xl border border-slate-400/30 p-4 flex flex-col gap-3"
            >
              <strong className="flex items-center gap-2">
                <span
                  className="rounded-xl p-2 text-white"
                  style={{ backgroundColor: color }}
                >
                  <Store size={18} />
                </span>
                {name}
              </strong>
              <span className="text-sm opacity-80">
                {!enabled
                  ? "Not selected"
                  : last
                    ? "Last import · " + last.created_at.slice(0, 10)
                    : "Ready for first upload"}
              </span>
              <a
                className="inline-flex items-center gap-1 text-sm mt-auto"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Seller portal <ArrowUpRight size={15} />
              </a>
              {enabled || manage ? (
                <a
                  className="block rounded-lg text-center font-semibold py-2 text-sm"
                  style={{
                    backgroundColor: enabled ? "#215cd8" : "#e5edff",
                    color: enabled ? "white" : "#1648ac",
                  }}
                  href={
                    (enabled
                      ? "/dashboard/upload"
                      : "/dashboard/settings/marketplaces") + query
                  }
                >
                  {enabled ? "Upload report" : "Add " + name}
                </a>
              ) : (
                <span>Ask a manager to add this marketplace.</span>
              )}
            </section>
          );
        })}
      </div>
      {manage && (
        <a
          className="inline-block mt-4 underline"
          href={"/dashboard/settings/marketplaces?business=" + business}
        >
          Manage marketplaces
        </a>
      )}
    </details>
  );
}
