"use client";
import { useEffect, useState } from "react";
import { jobs, processJob } from "../../lib/report-actions";
type Job = {
  id: string;
  source: string;
  status: string;
  error_message: string | null;
  attempts: number;
};
export default function Jobs({ business }: { business: string }) {
  const [list, set] = useState<Job[]>([]),
    [error, say] = useState(""),
    [busy, working] = useState(false);
  useEffect(() => {
    let closed = false,
      timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const rows = await jobs(business);
        if (closed) return;
        if (!rows) {
          say("Queue unavailable. Check migration 006.");
          return;
        }
        set(rows);
        if (rows.some((r) => r.status === "Queued"))
          timer = setTimeout(refresh, 4000);
      } catch {
        if (!closed) say("Unable to load jobs. Reload to retry.");
      }
    }
    void refresh();
    return () => {
      closed = true;
      clearTimeout(timer);
    };
  }, [business]);
  async function run(id: string, cancel: boolean) {
    if (cancel && !confirm("Discard this pending batch?")) return;
    working(true);
    try {
      const ok = await processJob(id, cancel);
      if (ok) location.reload();
      else say("Unable to process this job. Check access.");
    } finally {
      working(false);
    }
  }
  return (
    <div className="fields mb-5">
      {error && <p role="alert">{error}</p>}
      {list.map((j) => (
        <div className="notice" key={j.id}>
          <strong>{j.source}</strong> · {j.status} · {j.attempts} attempts
          <p>{j.error_message}</p>
          <div className="flex gap-4">
            <button disabled={busy} onClick={() => run(j.id, false)}>
              {j.status === "Queued" ? "Resume" : "Retry"}
            </button>
            <button disabled={busy} onClick={() => run(j.id, true)}>
              Cancel job
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
