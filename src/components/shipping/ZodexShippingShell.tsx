import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import "./bootstrap3-rtl.scoped.css";
import "./shippingLayout.css";
import { useAuth } from "@/hooks/useAuth";
import { canSeeShippingAi } from "@/lib/shipping/aiAccess";
import { useIsMobile } from "@/hooks/use-mobile";
import { shippingCan } from "@/lib/shipping/permissions";
import { ZODEX_NAV, type ZodexNavItem } from "@/lib/shipping/zodexNav";

const SHEET_TITLES: Record<string, string> = {
  pickup: "شيتات البيك أب",
  returned: "شيتات المرتجعات",
  travel: "شيتات السفر",
  returned_travel: "شيتات سفر المرتجعات",
  courier: "شيتات المناديب",
};
import "./zodexShippingShell.css";

const ICONS: Record<string, string> = {
  الرئيسية: "icon-home",
  Dashboard: "icon-grid",
  الشحنات: "icon-rocket",
  الحسابات: "icon-wallet",
  الأعضاء: "icon-user",
  "شيتات الشحنات": "icon-grid",
  التاسكات: "icon-target",
  التقارير: "icon-docs",
  المحادثات: "icon-speech",
  الملاحظات: "icon-bell",
  "طلبات العملاء (الراسلين)": "icon-envelope",
  "الشكاوى و متابعتها": "icon-envelope",
  المناطق: "icon-directions",
  "صلاحيات الادارة": "icon-support",
  الفروع: "icon-support",
  "سيستم التخزين للتجار": "icon-support",
  "حملات الواتساب": "icon-envelope",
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
  "/shipping/accounts/cash-pl": "تقرير الكاش و الارباح و الخسائر",
  "/shipping/dashboard": "ملخص الأداء",
  "/shipping/tasks": "التاسكات",
  "/shipping/members": "الأعضاء",
  "/shipping/branches": "الفروع",
  "/shipping/reports": "التقارير",
  "/shipping/cash-sheets": "شيتات التوريد النقدي",
  "/shipping/add-ai": "اضافة شحنة بالذكاء الاصطناعي",
  "/shipping/no-area-ai": "شحنات بدون مناطق بالذكاء الاصطناعي",
  "/shipping/accounts": "كافة العمليات المالية",
};

function allowed(item: ZodexNavItem, roles: readonly string[] | null | undefined): boolean {
  const clerkOnly = !!roles?.includes("shipping_clerk") && !roles.some((role) => role === "general_manager" || role === "executive_manager" || role === "shipping_ops_manager");
  if (clerkOnly && item.clerkHidden) return false;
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
  const { roles, user, profile, loading: authLoading } = useAuth();
  const showAi = canSeeShippingAi(user?.email, profile?.full_name, user?.id);
  const location = useLocation();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [open, setOpen] = useState<string | null>("الشحنات");
  const [query, setQuery] = useState("");
  const sheetType = new URLSearchParams(location.search).get("type") || "pickup";
  const crumb = (location.pathname === "/shipping/sheets" ? SHEET_TITLES[sheetType] || SHEET_TITLES.pickup : null)
    || CRUMBS[location.pathname]
    || (location.pathname.startsWith("/shipping/reports/") ? "التقارير" : null)
    || (location.pathname.startsWith("/shipping/") && !/^\/shipping\/ZX/i.test(location.pathname) ? "الشحن" : null)
    || (location.pathname.startsWith("/shipping/") ? "تفاصيل الشحنة" : "الرئيسية");

  const items = useMemo(
    () => ZODEX_NAV.filter((item) => allowed(item, roles)).map((item) => ({
      ...item,
      children: item.children?.filter((child) => allowed(child, roles) && (showAi || (child.to !== "/shipping/add-ai" && child.to !== "/shipping/excel-ai" && child.to !== "/shipping/no-area-ai"))),
    })),
    [roles, showAi],
  );

  useEffect(() => {
    const active = groupForPath(location.pathname, items);
    if (active) setOpen(active);
    setDrawerOpen(false);
  }, [location.pathname, items]);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    document.querySelector("main")?.scrollTo({ top: 0 });
    document.querySelector(".zx-shell")?.scrollTo({ top: 0 });
  }, [location.pathname, location.search]);

  const search = () => {
    const q = query.trim();
    if (!q) return;
    if (/^ZX/i.test(q)) navigate(`/shipping/${q.toUpperCase()}`);
    else navigate(`/shipping?q=${encodeURIComponent(q)}`);
  };

  const menuClosed = !isMobile && collapsed;

  return (
    <div
      className={`zx-shell zx-embedded navigation-shell navigation-shell-rtl${menuClosed ? " page-sidebar-closed" : ""}${drawerOpen ? " zx-drawer-open" : ""}`}
      dir="rtl"
    >
      <div className="zx-ship-topbar">
        <button
          type="button"
          className="zx-ship-menu-btn"
          aria-label={isMobile ? "قائمة الشحن" : "طي قائمة الشحن"}
          aria-expanded={isMobile ? drawerOpen : !collapsed}
          onClick={() => {
            if (isMobile) setDrawerOpen((v) => !v);
            else setCollapsed((v) => !v);
          }}
        >
          <i className="fa-solid fa-bars" aria-hidden="true" />
        </button>
        <form className="modern-search-group" onSubmit={(e) => { e.preventDefault(); search(); }}>
          <input
            className="modern-search-input fixNumbers"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث برقم البوليصة او رقم الطلب او رقم الموبايل او كود المرسل اليه"
            aria-label="ابحث برقم البوليصة او رقم الطلب او رقم الموبايل او كود المرسل اليه"
          />
          <button type="submit" className="modern-search-btn" aria-label="بحث"><i className="fa-solid fa-magnifying-glass" /></button>
        </form>
      </div>
      <div className="page-container">
        {isMobile && drawerOpen && (
          <button type="button" className="zx-drawer-backdrop" aria-label="إغلاق قائمة الشحن" onClick={() => setDrawerOpen(false)} />
        )}
        <div className="page-sidebar-wrapper">
          <div className="page-sidebar navbar-collapse collapse" id="main-sidebar">
            <ul className={`page-sidebar-menu${collapsed ? " page-sidebar-menu-closed" : ""}`}>
              {(authLoading || roles.length === 0) && (
                <li data-testid="shipping-menu-skeleton" aria-busy="true" style={{ padding: 12 }}>
                  <div className="h-8 animate-pulse rounded bg-white/30" />
                  <div className="h-8 animate-pulse rounded bg-white/30" />
                  <div className="h-8 animate-pulse rounded bg-white/30" />
                </li>
              )}
              {items.map((item) => {
                const icon = ICONS[item.label] || "icon-grid";
                const childActive = item.children?.some((child) => child.to && location.pathname === child.to.split("?")[0]);
                const expanded = open === item.label;
                const active = item.to ? location.pathname === item.to : Boolean(childActive);
                if (!item.children) {
                  return (
                    <li key={item.label} className={active ? "start active" : ""}>
                      <NavLink to={item.to || "/shipping/home"} end={item.to === "/shipping"} onClick={(event) => { event.preventDefault(); navigate(item.to || "/shipping/home"); }}>
                        <i className={icon} aria-hidden="true" />
                        <span className="title">{item.label}</span>
                        {active && <span className="selected" />}
                      </NavLink>
                    </li>
                  );
                }
                return (
                  <li key={item.label} className={expanded ? "open" : ""} data-nav-group={item.label}>
                    <a href="#/" onClick={(e) => { e.preventDefault(); setOpen((current) => (current === item.label ? null : item.label)); }}>
                      <i className={icon} aria-hidden="true" />
                      <span className="title">{item.label}</span>
                      <span className="arrow" aria-hidden="true">
                        <i className={expanded ? "fa-solid fa-angle-down" : "fa-solid fa-angle-left"} />
                      </span>
                    </a>
                    {expanded && (
                      <ul className="sub-menu">
                        {item.children.map((child) => (
                          <li key={child.label + child.to}>
                            <NavLink to={child.to || "/shipping"} onClick={(event) => { event.preventDefault(); navigate(child.to || "/shipping"); }}>
                              <i className={child.icon || "icon-grid"} aria-hidden="true" />
                              {child.label}
                            </NavLink>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        <div className="page-content-wrapper">
          <div className="page-content">
            <div className="row">
              <div className="col-md-12">
                <div className="modern-breadcrumb">
                  <div className="modern-breadcrumb-actions">
                    <Link className="modern-action-btn" to="/shipping/new" title="اضافة شحنة"><i className="fa-solid fa-plus" /></Link>
                    {showAi && <Link className="modern-action-btn" to="/shipping/excel-ai" title="رفع شيت اكسيل"><i className="fa-solid fa-file-excel" /></Link>}
                  </div>
                  <ol className="modern-breadcrumb-list">
                    <li className="modern-breadcrumb-item">
                      <Link to="/shipping/home"><i className="icon-home" aria-hidden="true" /> الرئيسية</Link>
                    </li>
                    {crumb !== "الرئيسية" && (
                      <li className="modern-breadcrumb-item is-current"><span className="modern-breadcrumb-label">{crumb}</span></li>
                    )}
                  </ol>
                </div>
                <div className="modern-system-banner hidden-print">
                  <div className="modern-system-banner-inner">
                    <div className="modern-system-banner-text">
                      <p style={{ textAlign: "center" }}>
                        <span style={{ fontSize: 24, fontFamily: "georgia,serif", color: "#000" }}><strong>Welcome to </strong></span>
                        <span style={{ color: "#662D8C", fontSize: 36, fontFamily: "georgia,serif" }}><strong>COC Express</strong></span>
                        <span style={{ fontSize: 24, fontFamily: "georgia,serif", color: "#F37346" }}><strong> </strong></span>
                        <span style={{ fontSize: 24, fontFamily: "georgia,serif", color: "#000" }}><strong>Company</strong></span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            {children}
          </div>
        </div>
      </div>
      <div className="page-footer">
        <div className="page-footer-inner">COC</div>
      </div>
    </div>
  );
}
