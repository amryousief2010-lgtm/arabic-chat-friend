import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { filterSectors, sectorLabel, type ZodexSector } from "@/lib/zodexSector";

interface Props {
  sectors: ZodexSector[];
  value: number | null;
  suggestedId?: number | null;
  onChange: (sectorId: number) => void;
  disabled?: boolean;
  invalid?: boolean;
}

/** Searchable Zodex sector dropdown (RTL, Cairo). The suggested sector is pinned first and tagged «مقترح». */
export function ZodexSectorPicker({ sectors, value, suggestedId, onChange, disabled, invalid }: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const selected = useMemo(() => sectors.find((s) => s.sector_id === value) || null, [sectors, value]);
  const list = useMemo(() => filterSectors(sectors, q, suggestedId), [sectors, q, suggestedId]);
  return (
    <Popover open={open} onOpenChange={(v) => { setOpen(v); if (!v) setQ(""); }}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-expanded={open} disabled={disabled} data-testid="zodex-sector-trigger"
          className={cn("w-full justify-between font-cairo font-normal h-10 hover:bg-muted hover:text-foreground aria-expanded:bg-background aria-expanded:border-[#662D8C]", invalid && "border-destructive", !selected && "text-muted-foreground")} dir="rtl">
          <span className="truncate">{selected ? sectorLabel(selected) : "اختر قطاع زودكس"}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[280px] p-0" align="start" dir="rtl">
        <Command shouldFilter={false} className="font-cairo">
          <CommandInput placeholder="ابحث باسم المنطقة أو المحافظة..." value={q} onValueChange={setQ} data-testid="zodex-sector-search" />
          <CommandList>
            <CommandEmpty>مفيش قطاع بالاسم ده</CommandEmpty>
            <CommandGroup>
              {list.map((s) => (
                <CommandItem key={s.sector_id} value={String(s.sector_id)} onSelect={() => { onChange(s.sector_id); setOpen(false); setQ(""); }} className="gap-2 data-[selected=true]:bg-[#662D8C]/10 data-[selected=true]:text-foreground">
                  <Check className={cn("h-4 w-4 text-[#662D8C]", value === s.sector_id ? "opacity-100" : "opacity-0")} />
                  <span className="flex-1 truncate">{sectorLabel(s)}</span>
                  {suggestedId === s.sector_id && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F37346]/15 px-2 py-0.5 text-xs text-[#F37346]"><Sparkles className="h-3 w-3" />مقترح</span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
