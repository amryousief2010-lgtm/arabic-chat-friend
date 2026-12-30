import { useState, type ReactNode } from "react";

export function Portlet({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="accordion panel-group" style={{ marginTop: 12 }}>
      <div className="panel panel-default system-accordion-panel">
        <div className="panel-heading system-accordion-heading">
          <h4 className="panel-title system-accordion-title">
            <button type="button" className="accordion-toggle accordion-toggle-styled system-accordion-toggle" onClick={() => setOpen((v) => !v)}>
              {title}
            </button>
          </h4>
        </div>
        {open && <div className="panel-collapse in"><div className="panel-body" id="Filter_section">{children}</div></div>}
      </div>
    </div>
  );
}

export function IconTile({ icon, label, onClick, to }: { icon: string; label: string; onClick?: () => void; to?: string }) {
  const body = (
    <>
      <i className={icon} aria-hidden="true" />
      <span className="shipping-action__label">{label}</span>
    </>
  );
  if (to) return <a className="icons-actions hidden-print" href={to} title={label}>{body}</a>;
  return <button type="button" className="icons-actions hidden-print" onClick={onClick} title={label}>{body}</button>;
}

export function Pager({ page, pageSize, total, onPage, onPageSize }: {
  page: number; pageSize: number; total: number; onPage: (page: number) => void; onPageSize: (size: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);
  return (
    <div className="zx-pager">
      <span>عرض {from} إلى {to} من {total}</span>
      <label>
        عدد الصفوف
        <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))}>
          {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <div className="zx-actions">
        <button type="button" className="zx-btn light" disabled={page <= 0} onClick={() => onPage(page - 1)}>السابق</button>
        <span>{page + 1} / {pages}</span>
        <button type="button" className="zx-btn light" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>التالي</button>
      </div>
    </div>
  );
}
