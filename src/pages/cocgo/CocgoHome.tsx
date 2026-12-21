import { Package, Truck, Wallet, Route as RouteIcon } from "lucide-react";
import type { CocgoSummary } from "@/lib/cocgo/api";
import { COCGO_COLORS as C, GOLDEN as G, PHI, formatEGP } from "@/lib/cocgo/format";

export type CocgoView = "home" | "orders" | "road" | "cash" | "routes" | "me";

interface Tile { k: CocgoView; n: number; title: string; icon: typeof Package; count: number; hint: string; tone: string }

/** Home: the four stages in order. Tiles keep the golden ratio (width : height = 1.618 : 1). */
export function HomeView({ s, onOpen }: { s: CocgoSummary | null; onOpen: (v: CocgoView) => void }) {
  if (!s) return null;
  const tiles: Tile[] = [
    { k: "orders", n: 1, title: "طلباتي", icon: Package, count: s.assigned_count ?? 0, tone: C.magenta,
      hint: "مسندة إليك — اضغط «بدء التوصيل»" },
    { k: "road", n: 2, title: "في الطريق", icon: Truck, count: s.on_road_count ?? 0, tone: C.purple,
      hint: (s.postponed_count || s.return_pending_count)
        ? `مؤجل ${s.postponed_count ?? 0} · مرتجع بانتظار المبيعات ${s.return_pending_count ?? 0}`
        : "سجّل حالة كل طلب بعد الوصول" },
    { k: "cash", n: 3, title: "المبالغ المستحقة", icon: Wallet, count: s.cash_due_count ?? 0, tone: C.orange,
      hint: `الصافي ${formatEGP(s.cash_due_net ?? 0)}` },
    { k: "routes", n: 4, title: "أسعار الشحن", icon: RouteIcon, count: s.route_areas ?? 0, tone: C.magenta,
      hint: `${s.route_governorates ?? 0} محافظة${s.area_price_pending ? ` · ${s.area_price_pending} سعر بانتظار الموافقة` : ""}` },
  ];
  return (
    <section style={{ padding: G.md }}>
      <div style={{ marginBottom: G.md }}>
        <div className="font-extrabold" style={{ fontSize: G.lg - 4, color: C.purple }}>أهلاً، {(s.full_name || "").split(" ")[0]}</div>
        <div style={{ fontSize: 14, color: "#6b5b78" }}>اتبع المراحل بالترتيب: ① ثم ② ثم ③ — و④ للمناطق والأسعار</div>
      </div>
      <div className="grid grid-cols-2" style={{ gap: G.sm + 2, gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.k} onClick={() => onOpen(t.k)} aria-label={`${t.n}. ${t.title}: ${t.count}`}
              className="bg-white rounded-2xl shadow-sm text-start active:scale-[0.98] transition flex flex-col justify-between"
              style={{ aspectRatio: `${PHI} / 1`, minHeight: 118, width: "100%", minWidth: 0, padding: G.sm + 2, borderTop: `4px solid ${t.tone}` }}>
              <div className="flex items-center justify-between">
                <span className="rounded-full text-white font-extrabold text-center" dir="ltr"
                  style={{ background: t.tone, width: G.lg, height: G.lg, lineHeight: G.lg + "px", fontSize: 14 }}>{t.n}</span>
                <Icon size={G.lg} color={t.tone} />
              </div>
              <div>
                <div className="flex items-baseline justify-between">
                  <span className="font-bold" style={{ fontSize: G.md, color: C.purple }}>{t.title}</span>
                  <span className="font-extrabold" dir="ltr" style={{ fontSize: G.lg, color: t.tone, lineHeight: 1 }}>{t.count}</span>
                </div>
                <div style={{ fontSize: 11, color: "#6b5b78", lineHeight: 1.4 }}>{t.hint}</div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default HomeView;
