"use client";
import { useState } from "react";
import { calculate, labels, tools } from "../../../lib/tools";
import { cents, rupees, round } from "../../../lib/books";
import { Button } from "../../../components/ui/button";
import { blobDownload } from "../../table";
import { convert } from "./convert";
export default function Tool({ index: i }: { index: number }) {
  const [out, set] = useState<Record<string, string>>({}),
    [error, warn] = useState(""),
    [busy, work] = useState(false);
  const upload = i === 11 || i >= 18;
  const accept =
    i === 37
      ? ".xlsx"
      : i === 11 || i >= 36
        ? ".csv"
        : i === 34 || (i >= 24 && i <= 29)
          ? "image/png,image/jpeg"
          : ".pdf";
  async function run(f: FormData) {
    work(true);
    set({});
    warn("");
    try {
      const v = labels[i].map((_, j) => String(f.get(String(j))).trim());
      if (v.some((x) => !x)) throw Error("Fill in all values");
      if (i < 11) {
        set(calculate(i, v) as Record<string, string>);
        return;
      }
      if (i === 12) {
        const sku = v
          .map((s) => s.toUpperCase().replace(/[^A-Z0-9]+/g, ""))
          .join("-");
        if (sku.split("-").some((x) => !x))
          throw Error("Use letters or digits in each field");
        set({ SKU: sku });
        return;
      }
      if (i === 13 || i === 14) {
        const canvas = document.createElement("canvas");
        if (i === 13)
          (await import("jsbarcode")).default(canvas, v[0], {
            format: "CODE128",
            width: 3,
          });
        else
          await (await import("qrcode")).toCanvas(canvas, v[0], { width: 650 });
        canvas.toBlob((blob) => {
          if (blob) blobDownload(blob, "code.png");
        });
        set({ Result: "Code generated" });
        return;
      }
      if (i === 17) {
        set({ Store: v[0], Message: v[1] });
        return;
      }
      if (i === 15 || i === 16) {
        if (!/^[1-9]\d{0,6}$/.test(v[7])) throw Error("Enter whole units");
        const base = cents(v[8]) * BigInt(v[7]),
          rate = cents(v[9]);
        if (base < 0n || rate < 0n || rate > 10000n)
          throw Error("Check the rate and price");
        const tax = round(base * rate, 10000n);
        set({
          ...Object.fromEntries(labels[i].map((n, j) => [n, v[j]])),
          Subtotal: rupees(base),
          GST: rupees(tax),
          Total: rupees(base + tax),
        });
        return;
      }
      const files = f.getAll("files") as File[];
      if (
        !files.length ||
        files.length > 30 ||
        files.reduce((n, file) => n + file.size, 0) > 20000000
      )
        throw Error("Choose 1–30 files up to 20 MB total.");
      await convert(i, files, v, String(f.get("format")));
      set({ Result: "Download prepared" });
    } catch (e) {
      warn(e instanceof Error ? e.message : "Check file format and inputs.");
    } finally {
      work(false);
    }
  }
  return (
    <div className="fields">
      <form
        className="panel fields"
        onSubmit={(e) => {
          e.preventDefault();
          void run(new FormData(e.currentTarget));
        }}
      >
        {upload && (
          <label>
            Source files
            <input
              type="file"
              required
              name="files"
              accept={accept}
              multiple={i === 30 || i === 34}
            />
          </label>
        )}
        {labels[i].map((n, j) => (
          <label key={n}>
            {n}
            <input
              type={n === "Date" ? "date" : "text"}
              required
              maxLength={250}
              name={String(j)}
              defaultValue={
                n === "Quality %"
                  ? "80"
                  : n === "Degrees"
                    ? "90"
                    : n === "Page"
                      ? "1"
                      : n === "SKU column"
                        ? "sku"
                        : undefined
              }
            />
          </label>
        ))}
        {i === 26 && (
          <label>
            Format
            <select name="format">
              <option>png</option>
              <option>jpeg</option>
              <option>webp</option>
            </select>
          </label>
        )}
        <Button className="h-12" disabled={busy}>
          {busy
            ? "Processing…"
            : upload || i === 13 || i === 14
              ? "Process & download"
              : "Generate result"}
        </Button>
      </form>
      {error && <p role="alert">{error}</p>}
      {Object.keys(out).length > 0 && (
        <article className="panel fields printout" role="status">
          {(i === 15 || i === 16) && (
            <img src="/bag.svg" width="36" height="36" alt="" />
          )}
          <strong>OgSeller · {tools[i].replace(" Generator", "")}</strong>
          {Object.entries(out).map(([k, v]) => (
            <div key={k} className="between gap-4">
              <span>{k}</span>
              <b>{v}</b>
            </div>
          ))}
          {(i === 15 || i === 16) && (
            <p>Your Sales. Your Profits. Your Control.</p>
          )}
          <button className="notice" onClick={() => window.print()}>
            Print / Save PDF
          </button>
        </article>
      )}
    </div>
  );
}
