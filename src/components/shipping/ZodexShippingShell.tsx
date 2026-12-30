import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import "simple-line-icons/css/simple-line-icons.css";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./bootstrap3-rtl.scoped.css";
import { useAuth } from "@/hooks/useAuth";
import { shippingCan } from "@/lib/shipping/permissions";
import { ZODEX_NAV, type ZodexNavItem } from "@/lib/shipping/zodexNav";
import "./zodexShippingShell.css";

const ICONS: Record<string, string> = {
  الرئيسية: "icon-home",
  Dashboard: "icon-grid",
  الشحنات: "icon-rocket",
  الحسابات: "icon-wallet",
  الأعضاء: "icon-users",
  "شيتات الشحنات": "icon-docs",
  التاسكات: "icon-target",
  التقارير: "icon-docs",
  المحادثات: "icon-bubbles",
  الملاحظات: "icon-bell",
  "طلبات العملاء (الراسلين)": "icon-bubbles",
  "الشكاوى و متابعتها": "icon-bubbles",
  المناطق: "icon-map",
  "صلاحيات الادارة": "icon-lock",
  الفروع: "icon-home",
  "سيستم التخزين للتجار": "icon-drawer",
  "حملات الواتساب": "icon-bubbles",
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

function groupForPath(pathname: string, items: ZodexNavItem[]): string | null {
  for (const item of items) {
    if (item.children?.some((child) => child.to && pathname === child.to.split("?")[0])) return item.label;
  }
  return null;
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

  useEffect(() => {
    const active = groupForPath(location.pathname, items);
    if (active) setOpen(active);
  }, [location.pathname, items]);

  const search = () => {
    const q = query.trim();
    if (!q) return;
    if (/^ZX/i.test(q)) navigate(`/shipping/${q.toUpperCase()}`);
    else navigate(`/shipping?q=${encodeURIComponent(q)}`);
  };

  const toggleGroup = (label: string) => {
    setOpen((current) => (current === label ? null : label));
  };

  return (
    <div className={`zx-shell page-header-fixed${collapsed ? " is-collapsed" : ""}`} dir="rtl">
      <header className="zx-header page-header navbar">
        <div className="zx-brand page-logo">
          <Link to="/shipping/home" className="zx-logo">
            <img src="/coc-logo.png" alt="COC" />
            <span>COC Express</span>
          </Link>
          <button type="button" className="zx-toggle" aria-label="طي القائمة الجانبية" onClick={() => setCollapsed((v) => !v)}>
            <i className="fa-solid fa-bars" aria-hidden="true" />
          </button>
        </div>
        <form className="zx-search" onSubmit={(e) => { e.preventDefault(); search(); }}>
          <input
            className="form-control"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث برقم البوليصة او رقم الطلب او رقم الموبايل او كود المرسل اليه"
          />
          <button type="submit" className="btn blue" aria-label="بحث"><i className="fa-solid fa-magnifying-glass" /></button>
        </form>
        <span className="zx-ai"><i className="fa-solid fa-robot" aria-hidden="true" /> مساعد COC</span>
        <div className="zx-header-actions">
          <button type="button" aria-label="الإشعارات"><i className="fa-regular fa-bell" /></button>
          <Link to="/shipping/chats" aria-label="المحادثات"><i className="fa-regular fa-comments" /></Link>
          <span className="zx-lang">AR</span>
          <span className="zx-user">{name} <i className="fa-solid fa-angle-down" /></span>
        </div>
      </header>
      <aside className="zx-sidebar page-sidebar">
        <nav>
          {items.map((item) => {
            const icon = ICONS[item.label] || "icon-grid";
            const childActive = item.children?.some((child) => child.to && location.pathname === child.to.split("?")[0]);
            const expanded = open === item.label || Boolean(childActive);
            if (!item.children) {
              return (
                <NavLink key={item.label} to={item.to || "/shipping/home"} end={item.to === "/shipping"} className={({ isActive }) => `zx-item${isActive ? " is-active" : ""}`}>
                  <i className={icon} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            }
            return (
              <div key={item.label} className={`zx-group${expanded ? " is-open" : ""}`} data-nav-group={item.label}>
                <button
                  type="button"
                  className="zx-item"
                  aria-expanded={expanded}
                  onClick={() => toggleGroup(item.label)}
                >
                  <i className={icon} aria-hidden="true" />
                  <span>{item.label}</span>
                  <i className={`fa-solid ${expanded ? "fa-angle-down" : "fa-angle-left"} zx-chevron`} aria-hidden="true" />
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
        <div className="zx-footer">COC Express</div>
      </aside>
      <main className="zx-main page-content">
        <nav className="zx-crumb page-bar" aria-label="مسار الصفحة">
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
