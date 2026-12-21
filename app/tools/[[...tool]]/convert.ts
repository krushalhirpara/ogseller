import { blobDownload } from "../../table";
import { cents, rupees } from "../../../lib/books";
import { parse, unparse } from "papaparse";
import { zipSync } from "fflate";
function ensure(
  value: unknown,
  msg = "Check page numbers, dimensions and file formats.",
): asserts value {
  if (!value) throw Error(msg);
}
function canvas(w: number, h: number) {
  ensure(
    w > 0 &&
      h > 0 &&
      w * h <= 25000000 &&
      Number.isInteger(w) &&
      Number.isInteger(h),
  );
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function saveImage(c: HTMLCanvasElement, format: string, q = 0.92) {
  return new Promise<void>((resolve, reject) =>
    c.toBlob(
      (b) => {
        if (!b) return reject(Error("Conversion failed"));
        blobDownload(b, "image." + format);
        resolve();
      },
      "image/" + format,
      q,
    ),
  );
}
export async function convert(
  i: number,
  files: File[],
  values: string[],
  format: string,
) {
  const file = files[0],
    v = values.map(Number);
  if (i === 11 || i >= 36) {
    let rows: string[][];
    if (i === 37) {
      const { readSheet } = await import("read-excel-file/browser");
      rows = (await readSheet(file)).map((row) =>
        row.map((x) => String(x ?? "")),
      );
    } else {
      const data = parse<string[]>(await file.text(), {
        skipEmptyLines: true,
        delimiter: ",",
      });
      ensure(!data.errors.length, "Check CSV delimiters and quoting.");
      rows = data.data;
    }
    ensure(
      rows.length && rows.length < 100001,
      "Select a non-empty sheet with up to 100,000 rows.",
    );
    const header = rows[0].map((x) => x.toLowerCase().trim());
    ensure(
      new Set(header).size === header.length && header.every(Boolean),
      "Unique headers required",
    );
    ensure(
      rows.every((r) => r.length === header.length),
      "Inconsistent row widths",
    );
    if (i === 36) {
      const write = (await import("write-excel-file/browser")).default;
      return write(
        rows.map((r) => r.map((value) => ({ value, type: String }))),
        { sheet: "OgSeller Data" },
      ).toFile("OgSeller-data.xlsx");
    }
    if (i === 11) {
      const a = header.indexOf("sale"),
        b = header.indexOf("cost");
      ensure(
        a >= 0 && b >= 0 && header.includes("sku"),
        "Use sku,sale,cost headers",
      );
      rows = rows.map((r, j) => [
        ...r,
        j ? rupees(cents(r[a]) - cents(r[b])) : "Profit",
      ]);
    }
    if (i === 38) {
      const col = header.indexOf(values[0].toLowerCase());
      ensure(col >= 0, "Column not found");
      const count = new Map<string, number>();
      for (const r of rows.slice(1)) {
        const k = r[col].toUpperCase().trim();
        if (k) count.set(k, (count.get(k) || 0) + 1);
      }
      rows = [
        ["SKU", "Count"],
        ...Array.from(count)
          .filter(([, n]) => n > 1)
          .map(([k, n]) => [k, String(n)]),
      ];
    }
    if (i === 39)
      rows = Array.from(
        new Map(
          rows
            .map((r) => r.map((x) => x.trim()))
            .filter((r) => r.some(Boolean))
            .map((r) => [JSON.stringify(r), r]),
        ).values(),
      );
    blobDownload(
      new Blob([unparse(rows, { escapeFormulae: /^\s*[=+@-]|^[\t\r]/ })], {
        type: "text/csv",
      }),
      "data.csv",
    );
    return;
  }
  if (i >= 24 && i <= 29) {
    ensure(["image/png", "image/jpeg"].includes(file.type));
    if (i === 28) ensure(file.type === "image/jpeg");
    if (i === 29) ensure(file.type === "image/png");
    const image = await createImageBitmap(file);
    const c = canvas(
        i === 25 ? v[0] : image.width,
        i === 25 ? v[1] : image.height,
      ),
      ctx = c.getContext("2d")!;
    const type =
      i === 26 ? format : i === 28 || i === 25 || i === 27 ? "png" : "jpeg";
    if (type === "jpeg") {
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(image, 0, 0, c.width, c.height);
    image.close();
    if (i === 27) {
      ctx.font =
        "bold " + Math.max(12, Math.round(c.width / 22)) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffffbb";
      ctx.shadowColor = "black";
      ctx.shadowBlur = 5;
      ctx.fillText(values[0], c.width / 2, c.height * 0.88, c.width * 0.9);
    }
    if (i === 24) ensure(v[0] >= 1 && v[0] <= 100);
    return saveImage(c, type, i === 24 ? v[0] / 100 : 0.92);
  }
  if (i === 35) {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
    const task = pdf.getDocument({ data: await file.arrayBuffer() });
    const doc = await task.promise;
    try {
      const page = await doc.getPage(v[0]),
        viewport = page.getViewport({ scale: 2 }),
        c = canvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
      await page.render({ canvas: c, viewport }).promise;
      return saveImage(c, "jpeg");
    } finally {
      await task.destroy();
    }
  }
  const { PDFDocument, degrees } = await import("pdf-lib");
  const result = await PDFDocument.create();
  result.setTitle("OgSeller document");
  result.setCreator("OgSeller");
  if (i === 34) {
    for (const f of files) {
      ensure(["image/png", "image/jpeg"].includes(f.type));
      const img =
        f.type === "image/png"
          ? await result.embedPng(await f.arrayBuffer())
          : await result.embedJpg(await f.arrayBuffer());
      result.addPage([img.width, img.height]).drawImage(img);
    }
  } else {
    for (const f of files) {
      const doc = await PDFDocument.load(await f.arrayBuffer(), {
        throwOnInvalidObject: true,
      });
      const all = doc.getPageIndices();
      ensure(all.length > 0 && all.length <= 200, "Use a PDF with 1–200 pages");
      if (i === 31) {
        const parts: Record<string, Uint8Array> = {};
        for (const j of all) {
          const part = await PDFDocument.create();
          part.addPage((await part.copyPages(doc, [j]))[0]);
          part.setCreator("OgSeller");
          part.setTitle("OgSeller page " + (j + 1));
          parts["page-" + (j + 1) + ".pdf"] = await part.save();
        }
        blobDownload(
          new Blob([new Uint8Array(zipSync(parts, { level: 0 }))]),
          "pages.zip",
        );
        return;
      }
      if (i === 23) {
        const labels = await result.embedPages(doc.getPages());
        labels.forEach((p, j) => {
          const page =
            j % 4 === 0
              ? result.addPage([595, 842])
              : result.getPages().at(-1)!;
          const scale = Math.min(277 / p.width, 401 / p.height);
          page.drawPage(p, {
            x: 10 + (j % 2) * 297,
            y: 10 + (1 - Math.floor((j % 4) / 2)) * 421,
            xScale: scale,
            yScale: scale,
          });
        });
        continue;
      }
      const pages =
        i === 19 || i === 32
          ? values[0].split(",").map((n) => Number(n) - 1)
          : all;
      ensure(pages.length <= all.length && pages.every((n) => all.includes(n)));
      if (i === 19)
        ensure(
          new Set(pages).size === all.length,
          "List every page once in the desired order.",
        );
      for (const p of await result.copyPages(doc, pages)) {
        if (i >= 18 && i <= 22 && i !== 19) {
          const [x, y, w, h] = v;
          ensure(
            x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 100 && y + h <= 100,
          );
          const box = p.getMediaBox();
          p.setCropBox(
            box.x + (box.width * x) / 100,
            box.y + (box.height * y) / 100,
            (box.width * w) / 100,
            (box.height * h) / 100,
          );
        }
        if (i === 33) {
          ensure(v[0] % 90 === 0);
          p.setRotation(degrees((p.getRotation().angle + v[0]) % 360));
        }
        result.addPage(p);
      }
    }
  }
  blobDownload(
    new Blob([new Uint8Array(await result.save())], {
      type: "application/pdf",
    }),
    "document.pdf",
  );
}
