"use client";
import { useEffect } from "react";
import { recover } from "../../lib/report-actions";
export default function Recovery({ business }: { business: string }) {
  useEffect(() => {
    let active = true,
      running = false;
    async function tick() {
      if (running || document.hidden || !active) return;
      running = true;
      try {
        const processed = await recover(business);
        if (active && processed)
          window.dispatchEvent(new Event("ogseller:import"));
      } catch {
        /* Leave interrupted work queued for the next authenticated tick. */
      } finally {
        running = false;
      }
    }
    void tick();
    const timer = window.setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [business]);
  return null;
}
