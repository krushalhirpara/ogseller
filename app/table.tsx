"use client";
import { useState } from "react";
import { unparse } from "papaparse";
export type Row = Record<string, string>;
export function blobDownload(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "OgSeller-" + name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function download(rows: Row[]) {
  blobDownload(
    new Blob(
      [
        "\ufeff",
        unparse(rows, {
          columns: Array.from(new Set(rows.flatMap((r) => Object.keys(r)))),
          escapeFormulae: /^\s*[=+@-]|^[\t\r\n]/,
        }),
      ],
      { type: "text/csv;charset=utf-8" },
    ),
    "report.csv",
  );
}
export function DataTable({ rows }: { rows: Row[] }) {
  const [q, search] = useState(""),
    [page, set] = useState(0),
    [sort, order] = useState("");
  if (!rows.length) return <p className="notice">No records in this view.</p>;
  const data = rows.filter((r) =>
    Object.values(r).join(" ").toLowerCase().includes(q.toLowerCase()),
  );
  if (sort)
    data.sort((a, b) =>
      (a[sort] || "").localeCompare(b[sort] || "", "en", { numeric: true }),
    );
  const start =
    Math.min(page, Math.max(0, Math.ceil(data.length / 25) - 1)) * 25;
  const keys = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  return (
    <div className="fields dataGrid">
      <strong className="hidden print:block">
        OgSeller · Your Sales. Your Profits. Your Control.
      </strong>
      <div className="between flex-wrap gap-3">
        <label>
          Filter records
          <input
            type="search"
            value={q}
            onChange={(e) => {
              search(e.target.value);
              set(0);
            }}
          />
        </label>
        <span>{data.length} records</span>
        <button
          type="button"
          disabled={!data.length}
          onClick={() => download(data)}
        >
          Export CSV
        </button>
        <button
          type="button"
          disabled={!data.length}
          onClick={async () => {
            const writer = (await import("write-excel-file/browser")).default;
            await writer(
              [keys, ...data.map((row) => keys.map((k) => row[k] ?? ""))].map(
                (row) =>
                  row.map((value) => ({ value: String(value), type: String })),
              ),
              { sheet: "OgSeller Report" },
            ).toFile("OgSeller-report.xlsx");
          }}
        >
          Export Excel
        </button>
        <button type="button" onClick={() => print()}>
          Print current page / PDF
        </button>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {keys.map((k) => (
                <th key={k}>
                  <button type="button" onClick={() => order(k)}>
                    {k} {sort === k ? "↑" : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.slice(start, start + 25).map((row, i) => (
              <tr key={i}>
                {keys.map((k) => (
                  <td key={k}>{row[k]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.length > 25 && (
        <div className="between">
          <button
            type="button"
            disabled={!start}
            onClick={() => set(start / 25 - 1)}
          >
            Previous
          </button>
          {start + 1}–{Math.min(data.length, start + 25)}
          <button
            type="button"
            disabled={start + 25 >= data.length}
            onClick={() => set(start / 25 + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
