import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

const storageKey = (id: string) => `coceg.hotline.section.${id}`;
const readStored = (id: string): boolean => {
  try { return localStorage.getItem(storageKey(id)) === "open"; } catch { return false; }
};

/**
 * قسم قابل للطي بسهم جانبي: العنوان ظاهر دائماً، والتفاصيل مخفية افتراضياً.
 * الحالة (مفتوح/مغلق) تُحفظ في localStorage لكل جهاز. المحتوى يبقى محمَّلاً عند الطي حتى لا تضيع معاينة ملف مختار.
 */
export function CollapsibleSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(() => readStored(id));
  const onOpenChange = (v: boolean) => {
    setOpen(v);
    try { localStorage.setItem(storageKey(id), v ? "open" : "closed"); } catch { /* التخزين غير متاح: الحالة للجلسة فقط */ }
  };
  return (
    <Collapsible open={open} onOpenChange={onOpenChange} className="rounded-lg border bg-card text-card-foreground shadow-sm" data-testid={`section-${id}`}>
      <CollapsibleTrigger
        className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-right transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A4288A]"
        aria-label={`${open ? "إخفاء" : "إظهار"} ${title}`}>
        {open
          ? <ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-[#A4288A]" data-testid={`chevron-${id}-open`} />
          : <ChevronLeft aria-hidden className="h-5 w-5 shrink-0 text-[#662D8C]" data-testid={`chevron-${id}-closed`} />}
        <span className="text-lg font-semibold leading-none tracking-tight text-[#662D8C]">{title}</span>
        <span className="ms-auto text-xs text-muted-foreground">{open ? "إخفاء" : "إظهار"}</span>
      </CollapsibleTrigger>
      <CollapsibleContent forceMount className="border-t data-[state=closed]:hidden [&>*]:rounded-none [&>*]:border-0 [&>*]:shadow-none">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
