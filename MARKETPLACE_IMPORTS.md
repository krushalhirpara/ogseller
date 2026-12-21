# Import workflow
Use /dashboard/upload. Pick the business and marketplace, then select a report type. Match columns manually. The last active mapping for that business, channel and type is suggested. Review each worksheet separately. The canonical fields are in lib/books.ts. No native marketplace format is verified.

Use UTF-8 CSV, XLS or XLSX, or one ZIP layer. Maximum 10 MiB per upload and 10,000 data rows per sheet. Use values only, unique headers and text identifiers. Leading zeros already lost in a spreadsheet cannot be recovered. Use ISO or DD/MM/YYYY dates. Download errors, correct the file and retry. Each accepted sheet commits as a transaction. Reverse incorrect batches in History before importing a replacement. Retain original reports privately.

Preview files remain in the browser queue until confirmation. Confirmed sheets are persisted in Postgres before the server schedules processing after its response. Import History shows pending and failed jobs. Use Resume after interruption, Retry after correcting a blocker, or Cancel to discard a failed payload before resubmitting. Refresh completed batches to see new data. Only twelve outstanding jobs are allowed per business. The post-response task depends on an active session and runtime availability. Autonomous recovery across server restarts remains pending.

Export Center can stream all active records. Treat reference columns as text in Excel. Avoid simultaneous imports during export.
