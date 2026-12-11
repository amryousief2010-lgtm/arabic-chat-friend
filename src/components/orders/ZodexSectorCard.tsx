import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, MapPinned, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ZodexSectorPicker } from "@/components/orders/ZodexSectorPicker";
import { setOrderZodexSector, useZodexSectors, useZodexSuggestion, zodexSectorErrorAr } from "@/hooks/useZodexSectors";
import { CONFIDENCE_LABEL_AR } from "@/lib/zodexSector";

interface Props { orderId: string; canEdit: boolean }

/** Order details card: Zodex sector (pre-filled suggestion, moderator confirms; every confirmation teaches the city → sector memory). */
export function ZodexSectorCard({ orderId, canEdit }: Props) {
  const qc = useQueryClient();
  const sectorsQ = useZodexSectors();
  const orderQ = useQuery({
    queryKey: ["order-zodex-sector", orderId],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("orders")
        .select("id, status, shipping_company, fulfillment_type, shipping_bill_no, delivery_address, zodex_sector_id, zodex_sector_confirmed, customers(governorate, city)")
        .eq("id", orderId).maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });
  const o = orderQ.data;
  const zodexBound = !!o && !o.shipping_company && o.fulfillment_type === "delivery";
  const sugQ = useZodexSuggestion(o?.customers?.governorate, o?.customers?.city, o?.delivery_address, zodexBound);
  const sug = sugQ.data;
  const [pick, setPick] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!o) return;
    setPick(o.zodex_sector_id ?? (sug?.sector_id ?? null));
  }, [o?.zodex_sector_id, sug?.sector_id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!zodexBound) return null;
  const confirmed = !!o.zodex_sector_confirmed && o.zodex_sector_id != null;
  const dirty = pick !== o.zodex_sector_id;
  const locked = !!o.shipping_bill_no || !canEdit;

  const save = async () => {
    if (pick == null) return;
    setSaving(true);
    try {
      await setOrderZodexSector(orderId, pick, true);
      toast.success("تم تأكيد قطاع زودكس");
      await qc.invalidateQueries({ queryKey: ["order-zodex-sector", orderId] });
      await qc.invalidateQueries({ queryKey: ["zodex-suggestion"] });
      await qc.invalidateQueries({ queryKey: ["order-history"] });
    } catch (e) { toast.error(zodexSectorErrorAr(e)); } finally { setSaving(false); }
  };

  return (
    <Card className="glass-card font-cairo" dir="rtl" data-testid="zodex-sector-card">
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2 text-base">
          <span className="flex items-center gap-2"><MapPinned className="w-5 h-5 text-[#662D8C]" />قطاع زودكس</span>
          {confirmed && !dirty ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#662D8C]/10 px-2.5 py-0.5 text-xs font-semibold text-[#662D8C]"><BadgeCheck className="h-3.5 w-3.5" />مؤكد</span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F37346]/15 px-2.5 py-0.5 text-xs font-semibold text-[#F37346]">محتاج تأكيد</span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <ZodexSectorPicker sectors={sectorsQ.data || []} value={pick} suggestedId={sug?.sector_id ?? null} onChange={setPick} disabled={locked || sectorsQ.isLoading} />
        {sug && sug.sector_id != null && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-[#F37346]" />
            {CONFIDENCE_LABEL_AR[sug.confidence]}: <span className="font-semibold text-foreground">{sug.sector_name}{sug.gov_name ? " — " + sug.gov_name : ""}</span>
          </p>
        )}
        {sug && sug.sector_id == null && (
          <p className="text-xs text-muted-foreground">
            {sug.candidates > 1 ? "في " + sug.candidates + " قطاعات بنفس الاسم، اختار الصح بإيدك." : "مفيش اقتراح لمدينة العميل، اختار القطاع بإيدك."}
          </p>
        )}
        {o.shipping_bill_no && <p className="text-xs text-muted-foreground">الطلب عليه بوليصة، القطاع مقفول.</p>}
        {!locked && (
          <Button type="button" size="sm" onClick={save} disabled={saving || pick == null || (confirmed && !dirty)}
            className="w-full bg-[#662D8C] text-white hover:bg-[#A4288A]" data-testid="zodex-sector-confirm">
            {saving ? "جاري الحفظ..." : confirmed && !dirty ? "القطاع مؤكد" : "تأكيد القطاع"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
