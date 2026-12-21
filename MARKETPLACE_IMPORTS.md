# Import workflow
Use /dashboard/upload. Pick the business and marketplace, then select a report type. Match columns manually. The last active mapping for that business, channel and type is suggested. Review each worksheet separately. The canonical fields are in lib/books.ts. No native marketplace format is verified.

Use UTF-8 CSV, XLS or XLSX, or one ZIP layer. Maximum 10 MiB per upload and 10,000 data rows per sheet. Use values only, unique headers and text identifiers. Leading zeros already lost in a spreadsheet cannot be recovered. Use ISO or DD/MM/YYYY dates. Download errors, correct the file and retry. Each accepted sheet commits as a transaction. Reverse incorrect batches in History before importing a replacement. Retain original reports privately.

The browser queue is temporary. Parsing runs in a bounded Python subprocess. Durable jobs, streaming exports and large-scale end-to-end testing are pending.
