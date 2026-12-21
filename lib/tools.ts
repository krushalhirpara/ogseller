import { cents, round, rupees } from "./books";
export const tools = [
  "Profit Margin Calculator",
  "GST Calculator",
  "Selling Price Calculator",
  "Break-even Calculator",
  "Return Loss Calculator",
  "RTO Loss Calculator",
  "Commission Calculator",
  "Discount Calculator",
  "Advertising ROI Calculator",
  "ROAS Calculator",
  "Marketplace Fee Calculator",
  "Bulk Profit Calculator",
  "SKU Generator",
  "Barcode Generator",
  "QR Code Generator",
  "GST Invoice Generator",
  "Purchase Invoice Generator",
  "Thank You Card Generator",
  "Meesho Label Cropper",
  "Meesho Label Sorter",
  "Amazon Label Cropper",
  "Flipkart Label Cropper",
  "Myntra Label Cropper",
  "Multi-label A4 Generator",
  "Image Compressor",
  "Image Resizer",
  "Image Converter",
  "Product Image Watermark",
  "JPG to PNG",
  "PNG to JPG",
  "PDF Merger",
  "PDF Splitter",
  "PDF Page Extractor",
  "PDF Rotator",
  "Image to PDF",
  "PDF to JPG",
  "CSV to Excel",
  "Excel to CSV",
  "Duplicate SKU Finder",
  "Bulk Data Cleaner",
];
export const slug = (s: string) => s.toLowerCase().replaceAll(" ", "-");
export const labels = [
  ["Selling price", "Total cost"],
  ["Amount", "GST %"],
  ["Cost", "Commission %", "Target margin %"],
  ["Cost", "Commission %"],
  ["Lost product cost", "Packaging", "Shipping", "Recovery"],
  ["Packaging", "Forward shipping", "Reverse logistics", "Recovery"],
  ["Gross sale", "Commission %"],
  ["List price", "Discount %"],
  ["Contribution before ads", "Ad spend"],
  ["Revenue", "Ad spend"],
  ["Sale", "Commission %", "Fixed fee", "Logistics"],
  [],
  ["Style", "Colour", "Size"],
  ["Code 128 value"],
  ["URL or text"],
  ...Array.from({ length: 2 }, () => [
    "Seller",
    "Buyer",
    "Invoice number",
    "Date",
    "GSTIN",
    "Item",
    "HSN",
    "Quantity",
    "Unit price",
    "GST %",
  ]),
  ["Store", "Message"],
  ["Left %", "Bottom %", "Width %", "Height %"],
  ["Page order"],
  ...Array.from({ length: 3 }, () => [
    "Left %",
    "Bottom %",
    "Width %",
    "Height %",
  ]),
  [],
  ["Quality %"],
  ["Width px", "Height px"],
  [],
  ["Watermark text"],
  [],
  [],
  [],
  [],
  ["Pages"],
  ["Degrees"],
  [],
  ["Page"],
  [],
  [],
  ["SKU column"],
  [],
];
export function calculate(i: number, values: string[]): Record<string, string> {
  const a = values.map((x) => cents(x));
  if (a.some((n, j) => n < 0n || (labels[i][j].includes("%") && n > 10000n)))
    throw Error("Check amounts and percentages.");
  const [x, y, z, w] = a;
  const fee = round(x * y, 10000n);
  const pct = (n: bigint, d: bigint) =>
    rupees(round(n * 10000n, d)).replace("₹", "") + "%";
  switch (i) {
    case 0:
      return { Profit: rupees(x - y), Margin: pct(x - y, x) };
    case 1:
      return {
        "Exclusive GST": rupees(fee),
        "Total with GST": rupees(x + fee),
        "Tax within inclusive price": rupees(x - round(x * 10000n, 10000n + y)),
      };
    case 2:
    case 3: {
      const d = 10000n - y - (z || 0n);
      if (d <= 0n) throw Error("Combined rates must be under 100%.");
      return { "Minimum price": rupees((x * 10000n + d - 1n) / d) };
    }
    case 4:
    case 5:
      return { "Loss after recovery": rupees(x + y + z - w) };
    case 6:
      return { Commission: rupees(fee), Remaining: rupees(x - fee) };
    case 7:
      return { Discount: rupees(fee), Price: rupees(x - fee) };
    case 8:
      return { ROI: pct(x - y, y) };
    case 9:
      return { ROAS: rupees(round(x * 100n, y)).slice(1) + "×" };
    default:
      return { Fees: rupees(fee + z + w), Remaining: rupees(x - fee - z - w) };
  }
}
export function instructions(i: number) {
  if (i <= 10)
    return "Enter amounts in INR and percentage rates as numbers. Use your own verified rates. Results round to the nearest paise, minimum prices round up.";
  if (i === 11)
    return "Choose a CSV with sku, sale and cost columns. Enter per-row totals in INR.";
  if (i <= 14)
    return "Enter your product details or code. Download your result for reuse.";
  if (i <= 17)
    return "Create a printable draft. Invoice amounts use tax-exclusive unit prices. Review all tax details with your accountant.";
  if (i <= 22)
    return "Manual PDF layout. Marketplace templates are unverified. Enter crop bounds as percentages from the bottom left or a comma-separated page order. Check every barcode before shipping.";
  if (i === 23)
    return "Choose a PDF of labels. Four pages are placed on each A4 sheet without rasterising the labels.";
  if (i <= 29)
    return "Select a local JPEG or PNG. Resizing uses exact pixel dimensions. Quality runs from 1 to 100.";
  if (i <= 35)
    return "Choose local files in output order. Enter page numbers starting at 1, separated by commas. Rotation uses multiples of 90 degrees.";
  return (
    "Select a local " +
    (i === 37
      ? "XLSX workbook. Converts the first sheet."
      : "UTF-8 CSV with unique column headers.") +
    " Duplicate search is case insensitive. Cleaning trims cells, removes empty rows and removes exact duplicates."
  );
}
