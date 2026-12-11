import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { ZodexSector, ZodexSuggestion } from "@/lib/zodexSector";

// New tables/RPCs are not in the generated types yet (migration 20261211230000), hence the casts.
const sb = supabase as any;

/** All active Zodex sectors (about 474 rows, cached for an hour). */
export function useZodexSectors(enabled = true) {
  return useQuery({
    queryKey: ["zodex-sectors"],
    enabled,
    staleTime: 60 * 60 * 1000,
    queryFn: async (): Promise<ZodexSector[]> => {
      const { data, error } = await sb.from("zodex_sectors")
        .select("sector_id, name, key_words, gov_id, gov_name, name_norm, kw_norm, is_active")
        .eq("is_active", true).order("name").limit(1000);
      if (error) throw error;
      return (data || []) as ZodexSector[];
    },
  });
}

/** Suggested sector for a customer's governorate / city / address (remembered mapping first, then name match). */
export function useZodexSuggestion(gov: string | null | undefined, city: string | null | undefined, address: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: ["zodex-suggestion", gov ?? "", city ?? "", address ?? ""],
    enabled: enabled && !!(city || gov || address),
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<ZodexSuggestion> => {
      const { data, error } = await sb.rpc("zodex_suggest_sector", { p_gov: gov ?? null, p_city: city ?? null, p_address: address ?? null });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      return (row ?? { sector_id: null, sector_name: null, gov_name: null, confidence: "none", reason: "no_match", candidates: 0 }) as ZodexSuggestion;
    },
  });
}

export async function setOrderZodexSector(orderId: string, sectorId: number | null, confirm: boolean) {
  const { data, error } = await sb.rpc("zodex_set_order_sector", { p_order_id: orderId, p_sector_id: sectorId, p_confirm: confirm });
  if (error) throw error;
  return data as { order_id: string; sector_id: number | null; confirmed: boolean };
}

export function zodexSectorErrorAr(e: any): string {
  const m = String(e?.message || e || "");
  if (m.includes("NOT_AUTHORIZED")) return "غير مسموح لك بتعديل القطاع";
  if (m.includes("ORDER_LOCKED")) return "الطلب مقفول (تم التوصيل أو الإلغاء)";
  if (m.includes("SECTOR_NOT_FOUND")) return "القطاع غير موجود في قائمة زودكس";
  return "تعذر حفظ القطاع";
}
