import { useCallback, useEffect, useState } from "react";
import { MapPinned } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cocgoApi, type CocgoAreaPriceQueueRow, type CocgoAreaPriceHistoryRow } from "@/lib/cocgo/api";

const TITLE = "أسعار شحن المندوب الخاص — سجل التغييرات (للمعرفة فقط)";
const SOURCE_AR: Record<string, string> = { courier_screen: "شاشة أسعار الشحن", delivery_screen: "شاشة التسليم" };
const money = (n: number | null | undefined) => (n == null ? "—" : Number(n).toLocaleString("en-US") + " ج.م");

/**
 * لوحة في «الطلبات» (t755u): سجل تغييرات أسعار شحن المناطق اللي المندوب الخاص بيسجّلها/يعدّلها بنفسه من cocgo،
 * + الاقتراحات القديمة (لو فيه) للمعرفة فقط. مفيش اعتماد أو رفض من المبيعات. قراءة فقط.
 * `embedded`: بتتعرض جوه درج «المندوب الخاص» في صفحة الطلبات (من غير الإطار والعنوان العلوي).
 */
export function CocgoAreaPriceRequestsPanel({ embedded = false }: { embedded?: boolean } = {}) {
  const [rows, setRows] = useState<CocgoAreaPriceQueueRow[]>([]);
  const [history, setHistory] = useState<CocgoAreaPriceHistoryRow[]>([]);
  const [showAll, setShowAll] = useState(false);
  const load = useCallback(async () => {
    try { setRows((await cocgoApi.areaPriceQueue()) ?? []); } catch { setRows([]); }
    try { setHistory((await cocgoApi.areaPriceHistory(300)) ?? []); } catch { setHistory([]); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const ch = supabase
      .channel("cocgo-area-price-queue")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, (p) => {
        if (String((p.new as { type?: string })?.type ?? "").startsWith("cocgo")) void load();
      })
      .subscribe();
    const iv = window.setInterval(() => void load(), 60_000);
    return () => { void supabase.removeChannel(ch); window.clearInterval(iv); };
  }, [load]);

  if (rows.length === 0 && history.length === 0) return embedded ? <p className="text-sm text-muted-foreground" dir="rtl">مفيش تغييرات في أسعار الشحن لسه.</p> : null;
  const fmtAt = (t: string) => new Date(t).toLocaleString("en-GB", { timeZone: "Africa/Cairo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const shown = showAll ? history : history.slice(0, 10);
  return (
    <div className={embedded ? "" : "rounded-xl border-2 mb-4"} style={embedded ? undefined : { borderColor: "#662D8C", background: "#FAF5FC" }} dir="rtl">
      {!embedded && (
        <div className="flex items-center gap-2 p-3 font-bold" style={{ color: "#662D8C" }}>
          <MapPinned className="w-5 h-5" />
          {TITLE}
          <span className="rounded-full text-white text-xs px-2" style={{ background: "#A4288A" }}>{history.length}</span>
        </div>
      )}
      <div className={embedded ? "space-y-2" : "px-3 pb-3 space-y-2"}>
        {rows.map((r) => (
          <div key={r.proposal_id} className="rounded-lg bg-white border p-3 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-bold">{r.area}</span>
              <span className="text-muted-foreground">{r.governorate}</span>
              <span className="text-xs text-muted-foreground">المندوب: {r.courier_name}</span>
              {r.open_orders > 0 && <span className="text-xs rounded-full px-2 border" style={{ borderColor: "#F37346", color: "#B54A1F" }}>{r.open_orders} طلب مفتوح</span>}
            </div>
            <div className="grid grid-cols-3 gap-2 text-sm">
              <div><div className="text-xs text-muted-foreground">السعر الحالي</div><div className="font-bold">{money(r.current_price)}</div></div>
              <div><div className="text-xs text-muted-foreground">المعتمد حالياً</div><div className="font-bold">{money(r.approved_price)}</div></div>
              <div><div className="text-xs text-muted-foreground">المقترح</div><div className="font-bold" style={{ color: "#A4288A" }}>{money(r.proposed_price)}</div></div>
            </div>
            <div className="text-sm">ملاحظة المندوب: {r.note}</div>
            <div className="text-xs text-muted-foreground" data-testid="area-proposal-info">اقتراح قديم — للمعرفة فقط. المندوب دلوقتي بيسجّل ويعدّل أسعار الشحن بنفسه من غير موافقة.</div>
          </div>
        ))}
          <div className="rounded-lg bg-white border p-3" data-testid="area-price-history">
            <div className="font-bold text-sm mb-2" style={{ color: "#662D8C" }}>سجل تغييرات أسعار الشحن (المندوب بيسجّل ويعدّل بنفسه — للمعرفة فقط)</div>
            {history.length === 0 && <div className="text-sm text-muted-foreground">مفيش تغييرات لسه</div>}
            {history.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-muted-foreground border-b">
                      <th className="text-right p-1">التاريخ</th><th className="text-right p-1">المحافظة</th><th className="text-right p-1">المنطقة</th>
                      <th className="text-right p-1">السعر القديم</th><th className="text-right p-1">السعر الجديد</th><th className="text-right p-1">المندوب</th>
                      <th className="text-right p-1">المصدر</th><th className="text-right p-1">الطلب</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((h) => (
                      <tr key={h.id} className="border-b last:border-0">
                        <td className="p-1 whitespace-nowrap" dir="ltr">{fmtAt(h.changed_at)}</td>
                        <td className="p-1">{h.governorate || "—"}</td>
                        <td className="p-1 font-semibold">{h.area}</td>
                        <td className="p-1">{h.old_price == null ? "— (جديد)" : money(h.old_price)}</td>
                        <td className="p-1 font-bold" style={{ color: "#A4288A" }}>{money(h.new_price)}</td>
                        <td className="p-1">{h.courier_name ?? h.changed_by_name ?? "—"}</td>
                        <td className="p-1">{SOURCE_AR[h.source] ?? h.source}</td>
                        <td className="p-1" dir="ltr">{h.order_number ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {history.length > 10 && (
              <button type="button" className="text-xs underline mt-2" onClick={() => setShowAll((v) => !v)}>{showAll ? "عرض آخر 10" : "عرض الكل (" + history.length + ")"}</button>
            )}
          </div>
      </div>
    </div>
  );
}

export default CocgoAreaPriceRequestsPanel;
