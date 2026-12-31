import { supabase } from "@/integrations/supabase/client";

const PAGE = 1000;

export async function fetchAllShipmentRows(build: (query: any) => any, columns: string) {
  const rows: any[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = (supabase as any).from("shipping_shipments").select(columns).order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, from + PAGE - 1);
    query = build(query);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    const chunk = data || [];
    rows.push(...chunk);
    if (chunk.length < PAGE) break;
  }
  return rows;
}

export function downloadShipmentCsv(name: string, rows: any[], cols: string[]) {
  const lines = [cols.join(","), ...rows.map((row) => cols.map((col) => `"${String(row[col] ?? "").replace(/"/g, '""')}"`).join(","))];
  const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
