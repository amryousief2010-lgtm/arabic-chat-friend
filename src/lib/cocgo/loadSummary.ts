import type { CocgoItem, CocgoOrder } from "./api";
import { normText } from "./ordersView";
import { prepaidSummary } from "./prepaid";

/**
 * «تجميعة التحميل» (t825u) — إجمالي المنتجات اللي المندوب هيخرج بيها لخط/منطقة.
 *
 * DATA RULES
 *  - المصدر الوحيد: items اللي cocgo_my_orders بترجعها (order_items). العروض/البوكسات متفككة فيها أصلاً
 *    لمكوّناتها (كل مكوّن سطر وعليه it.offer = اسم العرض) — فبنجمع المكوّنات، والعروض نفسها بتظهر كمعلومة بس.
 *  - الوزن = it.kg (السيرفر بيحسبه: الكمية لو الوحدة كيلو، أو الكمية × pack_weight_kg). لو null → «غير محدد».
 *    ممنوع اختراع أوزان: مفيش أي تقدير أو افتراض هنا.
 *  - سطر «فرق توصيل مندوب خاص» (is_diff) مش منتج → مستبعد.
 */
export interface LoadLine {
  key: string;
  name: string;
  unit: string | null;
  /** إجمالي الكمية (بالوحدة المسجّلة) */
  qty: number;
  /** مجموع الأوزان المعروفة (كجم) — null لو مفيش ولا سطر وزنه معروف */
  kg: number | null;
  /** كمية من الصنف ده وزنها غير محدد (0 = كل الكمية وزنها معروف) */
  qtyNoKg: number;
  /** منها هدايا */
  giftQty: number;
  /** عدد الطلبات اللي فيها الصنف */
  orders: number;
}
export interface LoadSummary {
  orderCount: number;
  lines: LoadLine[];
  /** مجموع الأوزان المعروفة فقط */
  knownKg: number;
  /** أسماء الأصناف اللي فيها كمية وزنها غير محدد */
  missingWeight: string[];
  /** العروض/البوكسات (معلومة — مكوّناتها محسوبة في lines) */
  offers: { name: string; qty: number }[];
  /** إجمالي «المطلوب تحصيله» للطلبات */
  toCollect: number;
}

const num = (v: unknown) => { const x = Number(v ?? 0); return Number.isFinite(x) ? x : 0; };
const round3 = (x: number) => Math.round(x * 1000) / 1000;
const isKgUnit = (u: string | null | undefined) => /^(كيلو|كجم|كيلوجرام|kg)$/i.test(String(u ?? "").trim());

export function isProductLine(it: CocgoItem): boolean {
  return !it.is_diff && num(it.qty) > 0;
}

export function aggregateLoad(orders: CocgoOrder[]): LoadSummary {
  const map = new Map<string, LoadLine & { _orders: Set<string> }>();
  const offers = new Map<string, { name: string; qty: number }>();
  let toCollect = 0;
  for (const o of orders) {
    toCollect += prepaidSummary(o).remaining;
    for (const f of o.offers ?? []) {
      const k = normText(f.name); if (!k) continue;
      const cur = offers.get(k) ?? { name: f.name.trim(), qty: 0 };
      cur.qty += num(f.qty) || 1; offers.set(k, cur);
    }
    for (const it of o.items ?? []) {
      if (!isProductLine(it)) continue;
      const unit = (it.unit ?? "").trim() || null;
      const key = normText(it.name) + "|" + normText(unit);
      let l = map.get(key);
      if (!l) { l = { key, name: String(it.name ?? "صنف").trim(), unit, qty: 0, kg: null, qtyNoKg: 0, giftQty: 0, orders: 0, _orders: new Set() }; map.set(key, l); }
      const q = num(it.qty);
      l.qty = round3(l.qty + q);
      if (it.kg != null && Number.isFinite(Number(it.kg))) l.kg = round3((l.kg ?? 0) + num(it.kg));
      else l.qtyNoKg = round3(l.qtyNoKg + q);
      if (it.is_gift) l.giftQty = round3(l.giftQty + q);
      l._orders.add(o.assignment_id || o.order_number);
    }
  }
  const lines: LoadLine[] = [...map.values()].map(({ _orders, ...l }) => ({ ...l, orders: _orders.size }))
    .sort((a, b) => (b.kg ?? -1) - (a.kg ?? -1) || b.qty - a.qty || a.name.localeCompare(b.name, "ar"));
  return {
    orderCount: orders.length,
    lines,
    knownKg: round3(lines.reduce((s, l) => s + (l.kg ?? 0), 0)),
    missingWeight: lines.filter((l) => l.qtyNoKg > 0).map((l) => l.name),
    offers: [...offers.values()].sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name, "ar")),
    toCollect: round3(toCollect),
  };
}

const fmt = (x: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format(x);
const money = (x: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(x) + " ج.م";

/** «6 كجم» / «3 علبة — 1.5 كجم» / «2 كرتونة — الوزن غير محدد» / «4 علبة — 2 كجم + 1 علبة وزنها غير محدد». */
export function lineQuantityText(l: LoadLine): string {
  const unit = l.unit ? " " + l.unit : "";
  const qtyTxt = fmt(l.qty) + unit;
  if (l.qtyNoKg === 0 && l.kg != null) return isKgUnit(l.unit) && Math.abs(l.kg - l.qty) < 0.001 ? fmt(l.kg) + " كجم" : qtyTxt + " — " + fmt(l.kg) + " كجم";
  if (l.kg == null) return qtyTxt + " — الوزن غير محدد";
  return qtyTxt + " — " + fmt(l.kg) + " كجم + " + fmt(l.qtyNoKg) + unit + " وزنها غير محدد";
}

/** نص عادي للنسخ/المشاركة/الطباعة (أرقام لاتيني). */
export function loadSummaryText(title: string, s: LoadSummary): string {
  const out: string[] = [];
  out.push("تجميعة التحميل — " + title);
  out.push(fmt(s.orderCount) + " " + (s.orderCount === 1 ? "طلب" : "طلبات"));
  out.push("");
  for (const l of s.lines) out.push("• " + l.name + ": " + lineQuantityText(l) + (l.giftQty > 0 ? " (منها " + fmt(l.giftQty) + " هدية)" : ""));
  if (!s.lines.length) out.push("لا توجد أصناف");
  out.push("");
  out.push("إجمالي الوزن المعروف: " + fmt(s.knownKg) + " كجم" + (s.missingWeight.length ? " (+ أصناف وزنها غير محدد)" : ""));
  if (s.offers.length) out.push("العروض: " + s.offers.map((f) => f.name + (f.qty > 1 ? " × " + fmt(f.qty) : "")).join("، ") + " (مكوّناتها محسوبة فوق)");
  out.push("المطلوب تحصيله: " + money(s.toCollect));
  return out.join("\n");
}
