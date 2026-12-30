import { useMemo, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Bell, ChevronDown, Grid2x2, Home, Menu, MessageCircle, Rocket, Search, Users, Wallet, FileText, Target, MapPinned, LifeBuoy,
} from "lucide-react";
import "simple-line-icons/css/simple-line-icons.css";
import "@fortawesome/fontawesome-free/css/all.min.css";
import { useAuth } from "@/hooks/useAuth";
import { shippingCan } from "@/lib/shipping/permissions";
import { ZODEX_NAV, type ZodexNavItem } from "@/lib/shipping/zodexNav";
import "./zodexShippingShell.css";

const ICONS: Record<string, typeof Home> = {
  الرئيسية: Home,
  Dashboard: Grid2x2,
  الشحنات: Rocket,
  الحسابات: Wallet,
  الأعضاء: Users,
  "شيتات الشحنات": Grid2x2,
  التاسكات: Target,
  التقارير: FileText,
  المحادثات: MessageCircle,
  الملاحظات: Bell,
  "طلبات العملاء (الراسلين)": MessageCircle,
  "الشكاوى و متابعتها": MessageCircle,
  المناطق: MapPinned,
  "صلاحيات الادارة": LifeBuoy,
  الفروع: LifeBuoy,
  "سيستم التخزين للتجار": LifeBuoy,
  "حملات الواتساب": MessageCircle,
};

const CRUMBS: Record<string, string> = {
  "/shipping/home": "الرئيسية",
  "/shipping": "كافة الشحنات",
  "/shipping/new": "اضافة شحنة",
  "/shipping/pickup": "طلبات البيك أب",
  "/shipping/scan": "قراءة الباركود",
  "/shipping/check": "فحص الشحنات",
  "/shipping/returns": "متابعة المرتجعات",
  "/shipping/postponed": "المؤجلات",
  "/shipping/courier-shipments": "شحنات المناديب",
  "/shipping/sheets": "شيتات بيك أب",
  "/shipping/sheets/new": "اضافة شيت بيك أب",
  "/shipping/inventory": "جرد المخزن",
  "/shipping/accounts/cash": "تقرير كاش ارصدة أعضاء الإدارة",
};

function allowed(item: ZodexNavItem, roles: readonly string[] | null | undefined): boolean {
  if (item.perm && !shippingCan(roles, item.perm)) return false;
  if (item.children) return item.children.some((child) => allowed(child, roles));
  return true;
}

export function ZodexShippingShell({ children }: { children: ReactNode }) {
  const { roles, profile, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState<string | null>("الشحنات");
  const [query, setQuery] = useState("");
  const name = profile?.full_name || user?.email || "المستخدم";
  const crumb = CRUMBS[location.pathname] || (location.pathname.startsWith("/shipping/") ? "تفاصيل الشحنة" : "الرئيسية");

  const items = useMemo(
    () => ZODEX_NAV.filter((item) => allowed(item, roles)).map((item) => ({
      ...item,
      children: item.children?.filter((child) => allowed(child, roles)),
    })),
    [roles],
  );

  const search = () => {
    const q = query.trim();
    if (!q) return;
    if (/^ZX/i.test(q)) navigate(`/shipping/${q.toUpperCase()}`);
    else navigate(`/shipping?q=${encodeURIComponent(q)}`);
  };

  return (
    <div className={`zx-shell${collapsed ? " is-collapsed" : ""}`} dir="rtl">
      <header className="zx-header">
        <div className="zx-brand">
          <Link to="/shipping/home" className="zx-logo">
            <img src="/coc-logo.png" alt="COC" />
            <span>COC Express</span>
          </Link>
          <button type="button" className="zx-toggle" aria-label="طي القائمة الجانبية" onClick={() => setCollapsed((v) => !v)}>
            <Menu size={18} />
          </button>
        </div>
        <form className="zx-search" onSubmit={(e) => { e.preventDefault(); search(); }}>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث برقم البوليصة او رقم الطلب او رقم الموبايل او كود المرسل اليه"
          />
          <button type="submit" aria-label="بحث"><Search size={16} /></button>
        </form>
        <span className="zx-ai"><i className="fa-solid fa-robot" aria-hidden="true" /> MEGA AI AGENT</span>
        <div className="zx-header-actions">
          <button type="button" aria-label="الإشعارات"><Bell size={18} /></button>
          <Link to="/shipping/chats" aria-label="المحادثات"><MessageCircle size={18} /></Link>
          <span className="zx-lang">AR</span>
          <span className="zx-user">{name} <ChevronDown size={14} /></span>
        </div>
      </header>
      <aside className="zx-sidebar">
        <nav>
          {items.map((item) => {
            const Icon = ICONS[item.label] || Grid2x2;
            const childActive = item.children?.some((child) => child.to && location.pathname === child.to.split("?")[0]);
            const expanded = open === item.label || childActive;
            if (!item.children) {
              return (
                <NavLink key={item.label} to={item.to || "/shipping/home"} end={item.to === "/shipping"} className={({ isActive }) => `zx-item${isActive ? " is-active" : ""}`}>
                  <Icon size={16} />
                  <span>{item.label}</span>
                </NavLink>
              );
            }
            return (
              <div key={item.label} className={`zx-group${expanded ? " is-open" : ""}`}>
                <button type="button" className="zx-item" onClick={() => setOpen(expanded && open === item.label ? null : item.label)}>
                  <Icon size={16} />
                  <span>{item.label}</span>
                  <ChevronDown size={14} className="zx-chevron" />
                </button>
                {expanded && (
                  <div className="zx-sub">
                    {item.children.map((child) => (
                      <NavLink key={child.label + child.to} to={child.to || "/shipping"} className={({ isActive }) => `zx-subitem${isActive ? " is-active" : ""}`}>
                        <i className={child.icon || "icon-grid"} aria-hidden="true" />
                        {child.label}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
        <a className="zx-footer" href="https://mega-technology.info" target="_blank" rel="noreferrer">Developed by Mega Technology</a>
      </aside>
      <main className="zx-main">
        <nav className="zx-crumb" aria-label="مسار الصفحة">
          <div className="zx-crumb-actions">
            <Link className="zx-crumb-btn" to="/shipping/new" title="اضافة شحنة"><i className="fa-solid fa-plus" /></Link>
            <Link className="zx-crumb-btn" to="/shipping/excel-ai" title="رفع شيت اكسيل"><i className="fa-solid fa-file-excel" /></Link>
          </div>
          <ol className="zx-crumb-list">
            <li><Link to="/shipping/home">الرئيسية</Link></li>
            {crumb !== "الرئيسية" && <li className="is-current"><Link to={location.pathname}>{crumb}</Link></li>}
          </ol>
        </nav>
        <div className="zx-welcome">
          Welcome to <span className="brand">COC Express</span> <span className="company">Company</span>
        </div>
        {children}
      </main>
    </div>
  );
}
