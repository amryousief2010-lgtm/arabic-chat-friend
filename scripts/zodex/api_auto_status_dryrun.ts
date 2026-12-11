// Dry-run harness for the Zodex API auto status updater (offline, no DB / network access).
// Input: a JSON snapshot of open linked orders (read-only SELECT) + a JSON of API answers (getCurrentStatus + statusHistory).
// Output: decision CSV + counts, using EXACTLY the rules the edge function uses (_shared/zodexApiAutoStatus.ts).
// Usage: deno run --allow-read --allow-write scripts/zodex/api_auto_status_dryrun.ts orders.json api.json out.csv
import { decideStatusAction, DEFAULT_SETTINGS } from "../../supabase/functions/_shared/zodexApiAutoStatus.ts";
import { mapStatusCode, parseCairoDate } from "../../supabase/functions/_shared/zodexApiStatus.ts";

const [ordersPath, apiPath, outPath] = Deno.args;
const orders = JSON.parse(await Deno.readTextFile(ordersPath));
const api = JSON.parse(await Deno.readTextFile(apiPath));
const nowIso = new Date().toISOString();
const ctx = { nowIso, stamp: "dry-run" };
const scenarios = {
  returns_only: { ...DEFAULT_SETTINGS, enabled: true, dry_run: false, apply_returns: true, apply_delivered: false },
  returns_and_delivered: { ...DEFAULT_SETTINGS, enabled: true, dry_run: false, apply_returns: true, apply_delivered: true },
};
/** Postgres text timestamps ("2026-12-04 15:25:07.86+00") → ISO UTC. */
const toUtc = (s: string | null) => {
  if (!s) return null;
  let t = s.trim().replace(" ", "T");
  if (/[+-]\d\d$/.test(t)) t += ":00"; else if (!/(Z|[+-]\d\d:?\d\d)$/.test(t)) t += "Z";
  const d = new Date(t);
  return isNaN(d.getTime()) ? null : d.toISOString();
};
const counts: Record<string, Record<string, number>> = { returns_only: {}, returns_and_delivered: {} };
const lines = ["bill_no,order_number,order_created_utc,coceg_status,api_status_ar,api_code,api_status_date_utc,in_closed_invoice,linked_at_utc,decision,allowed_returns_only,allowed_returns_and_delivered,skip_returns_only"];
for (const o of orders) {
  const cur = api.cur[o.bill];
  if (!cur) { for (const k of Object.keys(counts)) counts[k].not_returned = (counts[k].not_returned || 0) + 1; continue; }
  const code = mapStatusCode(cur.name_ar, cur.name_en);
  const hist = api.hist[o.bill] as any[] | undefined;
  const last = hist && hist.length ? [...hist].sort((a, b) => String(a.date_created).localeCompare(String(b.date_created))).pop() : null;
  const statusDate = last ? parseCairoDate(last.date_created) : null;
  const snap = {
    id: o.id, order_number: o.order_number, status: o.status, shipping_company: o.shipping_company,
    source_warehouse_id: o.source_warehouse_id, notes: o.has_notes ? "(existing note)" : null,
    delivered_at: o.delivered_at, in_closed_invoice: !!o.in_closed_invoice,
    linked_at: toUtc(o.linked_at) ?? toUtc(o.shipping_bill_manual_at),
  };
  const res: Record<string, any> = {};
  for (const [k, s] of Object.entries(scenarios)) {
    const d = decideStatusAction(snap, { code, status_ar: cur.name_ar, status_date: statusDate }, s, ctx);
    res[k] = d;
    const key = d.action === "none" ? "none:" + d.skip : d.action + (d.allowed ? ":APPLY" : ":held:" + d.skip);
    counts[k][key] = (counts[k][key] || 0) + 1;
  }
  const d1 = res.returns_only, d2 = res.returns_and_delivered;
  lines.push([o.bill, o.order_number, toUtc(o.created_at), o.status, cur.name_ar, code ?? "", statusDate ?? "", o.in_closed_invoice, snap.linked_at ?? "",
    d2.action === "none" ? "none" : d2.action, d1.allowed, d2.allowed, d1.skip ?? ""].join(","));
}
await Deno.writeTextFile(outPath, "\ufeff" + lines.join("\n") + "\n");
console.log(JSON.stringify({ orders: orders.length, counts }, null, 1));
