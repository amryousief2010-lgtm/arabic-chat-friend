import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import "simple-line-icons/css/simple-line-icons.css";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./zodex-layout.scoped.css";
import { useAuth } from "@/hooks/useAuth";
import { shippingCan } from "@/lib/shipping/permissions";
import { ZODEX_NAV, type ZodexNavItem } from "@/lib/shipping/zodexNav";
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

  return (
    <div
      className={`zx-shell page-header-fixed page-quick-sidebar-over-content navigation-shell navigation-shell-rtl${collapsed ? " page-sidebar-closed" : ""}`}
      dir="rtl"
    >
      <div className="page-header navbar navbar-fixed-top" id="nav-top">
        <div className="page-header-inner">
          <div className="page-logo">
            <Link to="/shipping/home">
              <img alt="COC Express" className="company-logo" src="/coc-logo.png" />
            </Link>
            <button type="button" className="menu-toggler sidebar-toggler" aria-label="طي القائمة الجانبية" onClick={() => setCollapsed((v) => !v)}>
              <i className="fa-solid fa-bars" aria-hidden="true" />
            </button>
          </div>
          <div className="topbar-workspace">
            <div className="topbar-searches">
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
            <div className="topbar-ai-center">
              <span className="ai-bot-toggle-btn" id="ai-bot-toggle-btn">
                <span className="ai-bot-toggle-inner">
                  <span className="ai-bot-label">مساعد COC</span>
                </span>
              </span>
            </div>
            <div className="top-menu">
              <ul className="nav navbar-nav pull-right" id="notificationToAppend">
                <li className="dropdown dropdown-extended dropdown-inbox">
                  <button type="button" className="dropdown-toggle" aria-label="الإشعارات"><i className="fa-regular fa-bell" /></button>
                </li>
                <li className="dropdown dropdown-extended dropdown-inbox">
                  <Link to="/shipping/chats" className="dropdown-toggle" aria-label="المحادثات"><i className="fa-regular fa-comments" /></Link>
                </li>
                <li className="change-lang" aria-label="تغيير اللغة"><span>AR</span></li>
                <li className="dropdown dropdown-user">
                  <span className="dropdown-toggle">
                    <span className="username username-hide-on-mobile">{name}</span>
                    <i className="fa-solid fa-angle-down" />
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
      <div className="clearfix" />
      <div className="page-container">
        <div className="page-sidebar-wrapper">
          <div className="page-sidebar navbar-collapse collapse" id="main-sidebar">
            <ul className={`page-sidebar-menu${collapsed ? " page-sidebar-menu-closed" : ""}`}>
              {items.map((item) => {
                const icon = ICONS[item.label] || "icon-grid";
                const childActive = item.children?.some((child) => child.to && location.pathname === child.to.split("?")[0]);
                const expanded = open === item.label || Boolean(childActive);
                const active = item.to ? location.pathname === item.to : Boolean(childActive);
                if (!item.children) {
                  return (
                    <li key={item.label} className={active ? "start active" : ""}>
                      <NavLink to={item.to || "/shipping/home"} end={item.to === "/shipping"}>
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
                      <span className="arrow" />
                    </a>
                    {expanded && (
                      <ul className="sub-menu">
                        {item.children.map((child) => (
                          <li key={child.label + child.to}>
                            <NavLink to={child.to || "/shipping"}>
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
                    <Link className="modern-action-btn" to="/shipping/excel-ai" title="رفع شيت اكسيل"><i className="fa-solid fa-file-excel" /></Link>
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
