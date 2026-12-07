import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cocgoApi, type CocgoFeeBadge } from "@/lib/cocgo/api";

const REFRESH_MS = 60_000;

/**
 * cocgo state per order for the coceg orders list / details (fee confirmation + courier progress + cash).
 * Refreshes on coceg notifications of type cocgo_* (realtime) and every minute, so courier actions
 * made in /go show up in coceg without any manual step.
 */
export function useCocgoOrderBadges(orderIds: string[]) {
  const key = useMemo(() => [...new Set(orderIds)].sort().join(","), [orderIds]);
  const [map, setMap] = useState<Record<string, CocgoFeeBadge>>({});
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ids = key ? key.split(",") : [];
    if (ids.length === 0) { setMap({}); return; }
    let alive = true;
    const load = async () => {
      try {
        const rows = await cocgoApi.feeBadges(ids);
        if (!alive) return;
        const m: Record<string, CocgoFeeBadge> = {};
        (rows ?? []).forEach((r) => { m[r.order_id] = r; });
        setMap(m);
      } catch { if (alive) setMap({}); }
    };
    void load();
    return () => { alive = false; };
  }, [key, tick]);

  useEffect(() => {
    const ch = supabase
      .channel("cocgo-order-badges")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, (p) => {
        if (String((p.new as { type?: string })?.type ?? "").startsWith("cocgo")) setTick((t) => t + 1);
      })
      .subscribe();
    const iv = window.setInterval(() => setTick((t) => t + 1), REFRESH_MS);
    return () => { void supabase.removeChannel(ch); window.clearInterval(iv); };
  }, []);

  return map;
}
