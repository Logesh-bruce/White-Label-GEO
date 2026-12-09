"use client";

import { useEffect, useRef } from "react";

/**
 * Invisible client beacon that tracks public pitch report opens, time spent, and CTA clicks.
 */
export function ReportTrackerBeacon({ slug }: { slug: string }) {
  const viewIdRef = useRef<string | null>(null);
  const startTimeRef = useRef<number>(0);

  useEffect(() => {
    let active = true;
    startTimeRef.current = Date.now();
    const endpoint = `/api/reports/${encodeURIComponent(slug)}/track`;

    const sendPayload = (payload: Record<string, unknown>) => {
      const body = JSON.stringify(payload);
      if (typeof navigator !== "undefined" && navigator.sendBeacon) {
        const blob = new Blob([body], { type: "application/json" });
        const queued = navigator.sendBeacon(endpoint, blob);
        if (queued) return;
      }
      void fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => {
        // Ignore beacon network errors on unload
      });
    };

    const getDurationSeconds = () =>
      Math.max(0, Math.round((Date.now() - startTimeRef.current) / 1000));

    async function recordOpen() {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event: "open" }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as { viewId?: string };
        if (active && json?.viewId) {
          viewIdRef.current = json.viewId;
        }
      } catch {
        // Ignore tracking failures
      }
    }

    void recordOpen();

    const sendHeartbeat = () => {
      if (!viewIdRef.current) return;
      sendPayload({
        event: "heartbeat",
        viewId: viewIdRef.current,
        durationSeconds: getDurationSeconds(),
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        sendHeartbeat();
      }
    };

    const handlePageHide = () => {
      sendHeartbeat();
    };

    const handleDocumentClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      const ctaEl = e.target.closest('[data-report-cta="true"]');
      if (!ctaEl) return;

      sendPayload({
        event: "cta_click",
        viewId: viewIdRef.current ?? undefined,
        durationSeconds: getDurationSeconds(),
      });
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("click", handleDocumentClick);

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("click", handleDocumentClick);
    };
  }, [slug]);

  return null;
}
