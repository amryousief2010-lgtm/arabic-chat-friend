import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ZodexSectorPicker } from "@/components/orders/ZodexSectorPicker";
import { useZodexSectors, useZodexSuggestion } from "@/hooks/useZodexSectors";
import { sectorLabel, type ZodexSuggestion } from "@/lib/zodexSector";

interface Props {
  value: number | null;
  gov: string | null | undefined;
  city: string | null | undefined;
  address: string | null | undefined;
  /** Called only on an explicit user tap (dropdown pick or suggestion chip). Never auto-saved. */
  onPick: (sectorId: number) => void;
  disabled?: boolean;
  compact?: boolean;
}

/** Reusable searchable Zodex sector picker (Arabic-normalized search over the 474 active sectors) + 1-tap suggestion chip. */
export function ZodexSectorSelect({ value, gov, city, address, onPick, disabled, compact }: Props) {
  const sectorsQ = useZodexSectors();
  const sugQ = useZodexSuggestion(gov, city, address);
  const sug: ZodexSuggestion | undefined = sugQ.data;
  const sectors = sectorsQ.data || [];
  const sugSector = sug?.sector_id != null ? sectors.find((s) => s.sector_id === sug.sector_id) : undefined;
  const showChip = sug?.sector_id != null && sug.sector_id !== value;
  return (
    <div className="w-full min-w-0 space-y-1.5" dir="rtl" data-testid="zodex-sector-select">
      <ZodexSectorPicker sectors={sectors} value={value} suggestedId={sug?.sector_id ?? null} onChange={onPick}
        disabled={disabled || sectorsQ.isLoading} />
      {showChip && (
        <Button type="button" size="sm" variant="outline" disabled={disabled} data-testid="zodex-sector-suggestion-chip"
          className="h-auto max-w-full whitespace-normal border-[#F37346]/60 py-1 text-xs text-[#F37346] hover:bg-[#F37346]/10"
          onClick={() => onPick(sug!.sector_id!)}>
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">اقتراح: {sugSector ? sectorLabel(sugSector) : (sug!.sector_name || "")} — اضغط للاختيار</span>
        </Button>
      )}
      {!compact && sug && sug.sector_id == null && (
        <p className="text-xs text-muted-foreground">
          {sug.candidates > 1 ? "في " + sug.candidates + " قطاعات بنفس الاسم، اختار الصح بإيدك." : "مفيش اقتراح واضح، اختار القطاع بإيدك."}
        </p>
      )}
    </div>
  );
}
