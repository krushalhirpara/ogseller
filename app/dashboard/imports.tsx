"use client";
import { useState, useMemo } from "react";
import {
  choices,
  columns,
  kinds,
  normalize,
  type Kind,
  type Data,
} from "../../lib/books";
import { report } from "../../lib/report-actions";
import type { Batch } from "../../lib/modules";
import { Button } from "../../components/ui/button";
import { DataTable, download } from "../table";
type Sheet = {
  headers: string[];
  rows: string[][];
  hash: string;
  name: string;
};
export default function Imports({
  business,
  markets,
  batches,
  preferred,
  initial,
}: {
  business: string;
  markets: string[];
  batches: Batch[];
  preferred?: string;
  initial: Kind;
}) {
  const [market, channel] = useState(
      preferred && markets.includes(preferred) ? preferred : markets[0],
    ),
    [kind, category] = useState(initial),
    [sheets, set] = useState<Sheet[]>([]),
    [manual, toggle] = useState(initial !== "Order"),
    [mapping, map] = useState<Data>({}),
    [busy, work] = useState(false),
    [message, say] = useState(""),
    [progress, done] = useState(0);
  const sheet = sheets[0],
    fields = columns(kind);
  const template = batches.find(
    (x) =>
      x.marketplace === market &&
      x.kind === kind &&
      !x.rolled_back_at &&
      Object.keys(x.mapping).length,
  )?.mapping;
  const auto = (k: string) =>
    sheet?.headers.find((h) => h === template?.[k]) ??
    sheet?.headers.find(
      (h) => h.toLowerCase().replace(/[ _-]/g, "") === k.toLowerCase(),
    ) ??
    "";
  const mapped = Object.fromEntries(
    fields.map((v) => {
      const k = v.replace("!", "");
      return [k, mapping[k] ?? auto(k)];
    }),
  );
  const signature = JSON.stringify(mapped);
  const result = useMemo(() => {
    const records: Data[] = [],
      errors: Data[] = [],
      seen = new Set<string>();
    if (sheet && !manual) {
      const indices = Object.entries(JSON.parse(signature) as Data)
        .filter(([, h]) => h)
        .map(([k, h]) => [k, sheet.headers.indexOf(h)] as const);
      if (new Set(indices.map(([, i]) => i)).size !== indices.length)
        errors.push({
          row: "1",
          error: "Do not map the same source column twice",
        });
      sheet.rows.forEach((row, i) => {
        try {
          if (row.length > sheet.headers.length) throw Error("Extra columns");
          const d = normalize(
            kind,
            Object.fromEntries(indices.map(([k, j]) => [k, row[j] || ""])),
          );
          if (seen.has(d.reference)) throw Error("Duplicate reference");
          seen.add(d.reference);
          records.push(d);
        } catch (e) {
          errors.push({
            row: String(i + 2),
            error: e instanceof Error ? e.message : "Invalid row",
          });
        }
      });
    }
    return { records, errors };
  }, [sheet, kind, signature, manual]);
  async function load(files: FileList | File[] | null) {
    if (!files?.length || busy) return;
    if (
      files.length > 8 ||
      Array.from(files).reduce((n, f) => n + f.size, 0) > 20 * 1024 ** 2
    ) {
      say("Select up to eight files totalling 20 MB.");
      return;
    }
    say("");
    work(true);
    done(0);
    const failures: string[] = [];
    for (const [i, file] of Array.from(files).entries()) {
      try {
        const ext = file.name.split(".").pop()?.toLowerCase();
        const res = await fetch(
          "/api/parse?business=" + business + "&ext=" + ext,
          { method: "POST", body: file },
        );
        const parsed = await res.json();
        if (parsed.error) throw Error(parsed.error);
        set((prev) => [
          ...prev,
          ...parsed.sheets.map((s: Sheet, index: number) => ({
            ...s,
            hash: parsed.hash + "#" + index,
            name: file.name + " · " + s.name,
          })),
        ]);
      } catch (e) {
        failures.push(
          file.name + " — " + (e instanceof Error ? e.message : "Parse failed"),
        );
      }
      done(Math.round((100 * (i + 1)) / files.length));
    }
    say(failures.join(" / "));
    work(false);
  }
  async function save(f: FormData) {
    work(true);
    say("");
    try {
      const msg = await report(
        business,
        market,
        kind,
        manual ? "Manual entry" : sheet.name,
        manual ? "" : sheet.hash,
        manual ? {} : mapped,
        manual ? [Object.fromEntries(f) as Data] : result.records,
      );
      if (msg) say(msg);
      else if (!manual && sheets.length > 1) {
        set(sheets.slice(1));
        map({});
        say("Sheet queued. Review the next sheet.");
      } else
        location.assign(
          "/dashboard/history?business=" + business + "&queued=1",
        );
    } catch {
      say("Unable to submit. Check the file size or retry.");
    } finally {
      work(false);
    }
  }
  return (
    <div className="panel fields">
      <p>
        Choose the business above. All four adapters use manual mapping v1.
        Native formats await sample verification.
      </p>
      <div className="pair">
        <label>
          Marketplace
          <select
            value={market}
            onChange={(e) => {
              channel(e.target.value);
              map({});
            }}
          >
            {markets.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label>
          Report type
          <select
            value={kind}
            onChange={(e) => {
              category(e.target.value as Kind);
              map({});
            }}
          >
            {kinds.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <button
        className="notice"
        disabled={busy}
        onClick={() => toggle(!manual)}
      >
        {manual ? "Switch to file upload" : "Enter a record manually"}
      </button>
      <p>
        Enter INR amounts. Use unique references and YYYY-MM-DD dates. Asterisks
        indicate required fields. <a href="/help">Mapping guide</a>
      </p>
      {!manual && (
        <>
          <label
            className="dropzone"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void load(e.dataTransfer.files);
            }}
          >
            Drop CSV, XLS, XLSX or ZIP here · 10 MB per file
            <input
              type="file"
              multiple
              disabled={busy}
              accept=".csv,.xlsx,.xls,.zip"
              onChange={(e) => {
                void load(e.target.files ? Array.from(e.target.files) : null);
                e.target.value = "";
              }}
            />
          </label>
          {busy && <progress value={progress} max="100" />}
          {sheet && (
            <>
              <strong>
                {sheets.length} queued · {sheet.name}
              </strong>
              <button
                onClick={() => {
                  set(sheets.slice(1));
                  map({});
                }}
              >
                Remove current sheet
              </button>
              <DataTable
                rows={sheet.rows
                  .slice(0, 5)
                  .map((row) =>
                    Object.fromEntries(
                      sheet.headers.map((h, i) => [h, row[i]]),
                    ),
                  )}
              />
            </>
          )}
        </>
      )}
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      {(manual || sheet) && (
        <form
          key={kind + String(manual)}
          className="fields"
          onSubmit={(e) => {
            e.preventDefault();
            void save(new FormData(e.currentTarget));
          }}
        >
          <div className="pair">
            {fields.map((v) => {
              const k = v.replace("!", ""),
                required = k !== v,
                list = choices[kind + "." + k];
              return (
                <label key={k}>
                  {k}
                  {required ? " *" : ""}
                  {!manual ? (
                    <select
                      value={mapped[k]}
                      required={required}
                      onChange={(e) => map({ ...mapping, [k]: e.target.value })}
                    >
                      <option value="">Unmapped</option>
                      {sheet.headers.map((h) => (
                        <option key={h}>{h}</option>
                      ))}
                    </select>
                  ) : list ? (
                    <select name={k}>
                      {list.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      name={k}
                      required={required}
                      type={["date", "due"].includes(k) ? "date" : "text"}
                    />
                  )}
                </label>
              );
            })}
          </div>
          {!manual && (
            <>
              <p>
                {result.records.length} valid · {result.errors.length} errors.
                Only the current sheet will be saved.
              </p>
              {result.errors.length > 0 && (
                <>
                  <button type="button" onClick={() => download(result.errors)}>
                    Download errors
                  </button>
                  <DataTable rows={result.errors} />
                </>
              )}
            </>
          )}
          <Button className="h-11" disabled={busy || !!result.errors.length}>
            {busy ? "Processing…" : manual ? "Save record" : "Confirm import"}
          </Button>
        </form>
      )}
    </div>
  );
}
