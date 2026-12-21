import { useEffect } from "react";
import { BadgeCheck, MapPinned, Sparkles } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ZodexSectorPicker } from "@/components/orders/ZodexSectorPicker";
import { useZodexSectors, useZodexSuggestion } from "@/hooks/useZodexSectors";
import { CONFIDENCE_LABEL_AR } from "@/lib/zodexSector";

export interface ZodexSectorChoice { id: number | null; confirmed: boolean }

interface Props {
  gov: string | null | undefined; city: string | null | undefined; address: string | null | undefined;
  resetKey: string;                       // changes when another customer is selected
  value: ZodexSectorChoice; onChange: (v: ZodexSectorChoice) => void;
}

/** New-order form field: pre-fills the suggested Zodex sector (unconfirmed). Picking a sector or pressing «تأكيد» confirms it. */
export function ZodexSectorField({ gov, city, address, resetKey, value, onChange }: Props) {
  const sectorsQ = useZodexSectors();
  const sugQ = useZodexSuggestion(gov, city, address);
  const sug = sugQ.data;

  useEffect(() => { onChange({ id: null, confirmed: false }); }, [resetKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (value.id == null && sug?.sector_id != null) onChange({ id: sug.sector_id, confirmed: false });
  }, [sug?.sector_id, value.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-2" dir="rtl" data-testid="zodex-sector-field">
      <Label className="flex items-center gap-1.5 font-cairo"><MapPinned className="h-4 w-4 text-[#662D8C]" />قطاع زودكس</Label>
      <ZodexSectorPicker sectors={sectorsQ.data || []} value={value.id} suggestedId={sug?.sector_id ?? null}
        onChange={(id) => onChange({ id, confirmed: true })} disabled={sectorsQ.isLoading} />
      <div className="flex items-center justify-between gap-2 text-xs">
        {sug?.sector_id != null ? (
          <span className="flex items-center gap-1.5 text-muted-foreground"><Sparkles className="h-3.5 w-3.5 text-[#F37346]" />{CONFIDENCE_LABEL_AR[sug.confidence]}: <b className="text-foreground">{sug.sector_name}</b></span>
        ) : (
          <span className="text-muted-foreground">{sug && sug.candidates > 1 ? "في " + sug.candidates + " قطاعات بنفس الاسم، اختار الصح." : "اختار القطاع بإيدك."}</span>
        )}
        {value.id != null && (value.confirmed ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#662D8C]/10 px-2 py-0.5 font-semibold text-[#662D8C]"><BadgeCheck className="h-3.5 w-3.5" />مؤكد</span>
        ) : (
          <Button type="button" size="sm" variant="outline" className="h-7 border-[#F37346] text-[#F37346] hover:bg-[#F37346]/10" onClick={() => onChange({ id: value.id, confirmed: true })} data-testid="zodex-sector-field-confirm">تأكيد</Button>
        ))}
      </div>
    </div>
  );
}
