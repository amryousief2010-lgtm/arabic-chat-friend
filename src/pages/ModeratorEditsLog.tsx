import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/layout/DashboardLayout";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { History, Search } from "lucide-react";
import { AUDIT_BRAND, OrderAuditLogRow, auditRowToEntry, formatAuditDateTime } from "@/lib/orderAudit";

const db = supabase as any;
const MAX_ROWS = 2000;

const toDateInput = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
};

const ModeratorEditsLog = () => {
  const today = new Date();
  const weekAgo = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000);
  const [from, setFrom] = useState(toDateInput(weekAgo));
  const [to, setTo] = useState(toDateInput(today));
  const [actor, setActor] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [onlyEdits, setOnlyEdits] = useState(true);

  const { data: rows = [], isLoading, isError } = useQuery({
    queryKey: ["moderator-edits-log", from, to, showAll],
    queryFn: async () => {
      const start = new Date(from + "T00:00:00");
      const end = new Date(to + "T00:00:00");
      end.setDate(end.getDate() + 1);
      let q = db
        .from("order_audit_log")
        .select("*")
        .gte("at", start.toISOString())
        .lt("at", end.toISOString())
        .order("at", { ascending: false })
        .limit(MAX_ROWS);
      if (!showAll) q = q.eq("actor_kind", "user");
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as OrderAuditLogRow[];
    },
  });

  const actors = useMemo(() => {
    const m = new Map<string, string>();
    rows.forEach((r) => {
      const key = r.actor_kind === "system" ? "system" : r.actor_id ?? "unknown";
      m.set(key, r.actor_kind === "system" ? "النظام" : r.actor_name || "مستخدم غير معروف");
    });
    return Array.from(m.entries()).sort((a, b) => a[1].localeCompare(b[1], "ar"));
  }, [rows]);

  const entries = useMemo(() => {
    const s = search.trim().toLowerCase();
    return rows
      .filter((r) => {
        const key = r.actor_kind === "system" ? "system" : r.actor_id ?? "unknown";
        if (actor !== "all" && key !== actor) return false;
        if (onlyEdits && r.entity === "order" && r.action === "insert") return false;
        if (s && !(r.order_number ?? "").toLowerCase().includes(s)) return false;
        return true;
      })
      .map(auditRowToEntry);
  }, [rows, actor, search, onlyEdits]);

  return (
    <DashboardLayout>
      <div dir="rtl" className="font-cairo">
        <Header title="تعديلات المودريتورز" subtitle="مين عدّل في الطلبات، إمتى، وعدّل إيه" />

        <Card className="glass-card">
          <CardHeader className="space-y-3">
            <CardTitle className="flex items-center gap-2 text-base" style={{ color: AUDIT_BRAND.purple }}>
              <History className="w-5 h-5" style={{ color: AUDIT_BRAND.magenta }} />
              السجل (<span dir="ltr">{entries.length}</span>)
              {rows.length >= MAX_ROWS && <span className="text-xs text-muted-foreground">— أول {MAX_ROWS} فقط، ضيّق الفترة</span>}
            </CardTitle>
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <Label className="text-xs">من</Label>
                <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" dir="ltr" />
              </div>
              <div>
                <Label className="text-xs">إلى</Label>
                <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" dir="ltr" />
              </div>
              <div>
                <Label className="text-xs">المودريتور</Label>
                <Select value={actor} onValueChange={setActor}>
                  <SelectTrigger className="w-52">
                    <SelectValue placeholder="الكل" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">الكل</SelectItem>
                    {actors.map(([k, name]) => (
                      <SelectItem key={k} value={k}>{name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="relative w-56">
                <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input placeholder="رقم الطلب..." value={search} onChange={(e) => setSearch(e.target.value)} className="pr-9" />
              </div>
              <div className="flex items-center gap-2">
                <Switch id="me-only-edits" checked={onlyEdits} onCheckedChange={setOnlyEdits} />
                <Label htmlFor="me-only-edits" className="text-sm">التعديلات فقط (بدون إنشاء)</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="me-show-all" checked={showAll} onCheckedChange={setShowAll} />
                <Label htmlFor="me-show-all" className="text-sm">عرض الكل (النظام والمزامنة)</Label>
              </div>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">جارٍ التحميل...</div>
            ) : isError ? (
              <div className="text-center py-8 text-destructive">تعذّر تحميل السجل</div>
            ) : entries.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">لا توجد تعديلات في الفترة المختارة</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">التاريخ والوقت</TableHead>
                    <TableHead className="text-right">بواسطة</TableHead>
                    <TableHead className="text-right">رقم الطلب</TableHead>
                    <TableHead className="text-right">العملية</TableHead>
                    <TableHead className="text-right">التغييرات (القديم ← الجديد)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.map((e) => (
                    <TableRow key={e.key}>
                      <TableCell className="text-sm whitespace-nowrap" dir="ltr">{formatAuditDateTime(e.at)}</TableCell>
                      <TableCell className={e.actorKind === "system" ? "text-muted-foreground" : "font-semibold"}>{e.actorName}</TableCell>
                      <TableCell className="font-mono">
                        {e.orderId ? (
                          <Link to={"/orders/" + e.orderId} className="hover:underline" style={{ color: AUDIT_BRAND.magenta }}>
                            {e.orderNumber || "—"}
                          </Link>
                        ) : (
                          e.orderNumber || "—"
                        )}
                      </TableCell>
                      <TableCell style={{ color: e.kind.startsWith("item") ? AUDIT_BRAND.orange : AUDIT_BRAND.purple }} className="whitespace-nowrap">
                        {e.title}
                      </TableCell>
                      <TableCell className="text-sm">
                        <ul className="space-y-0.5">
                          {e.changes.map((c) => (
                            <li key={c.field}>
                              <span className="font-semibold">{c.label}: </span>
                              {e.kind === "create" || e.kind === "item_add" ? (
                                c.newValue
                              ) : e.kind === "delete" || e.kind === "item_remove" ? (
                                <span className="line-through text-muted-foreground">{c.oldValue}</span>
                              ) : (
                                <>
                                  <span className="text-muted-foreground line-through">{c.oldValue}</span>
                                  <span className="mx-1" style={{ color: AUDIT_BRAND.orange }}>←</span>
                                  {c.newValue}
                                </>
                              )}
                            </li>
                          ))}
                        </ul>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default ModeratorEditsLog;
