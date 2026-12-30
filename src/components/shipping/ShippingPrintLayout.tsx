import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import companyLogo from "@/assets/company-logo.jpg";
import {
  SHIPPING_COMPANY_AR, SHIPPING_PRINT_COLORS, cairoPrintStamp, labelPageCss, sheetPageCss,
  type LabelSize,
} from "@/lib/shipping/print";

export function ShippingPrintLayout({
  title,
  children,
  page = "a4",
  labelSize = "100x150",
  autoPrint = false,
}: {
  title: string;
  children: ReactNode;
  page?: "label" | "a4" | "a4-landscape";
  labelSize?: LabelSize;
  autoPrint?: boolean;
}) {
  const { profile, user } = useAuth();
  const printedBy = profile?.full_name || user?.email || "—";
  const stamp = cairoPrintStamp();
  const pageCss = page === "label" ? labelPageCss(labelSize) : sheetPageCss(page === "a4-landscape");

  useEffect(() => {
    document.body.classList.add("shipping-print-mode");
    return () => document.body.classList.remove("shipping-print-mode");
  }, []);

  useEffect(() => {
    if (!autoPrint) return;
    const t = window.setTimeout(() => window.print(), 400);
    return () => window.clearTimeout(t);
  }, [autoPrint]);

  return (
    <div className={`shipping-print-root${page === "label" ? " is-label" : ""}`} dir="rtl" lang="ar" data-testid="shipping-print-root">
      <style>{`
        ${pageCss}
        .shipping-print-root {
          font-family: "Cairo", "Tajawal", "Noto Naskh Arabic", Tahoma, sans-serif;
          color: #1a1024;
          background: #fff;
          direction: rtl;
          text-align: right;
        }
        .shipping-print-toolbar { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
        .shipping-print-header {
          display: flex; justify-content: space-between; align-items: center; gap: 12px;
          border-bottom: 3px solid ${SHIPPING_PRINT_COLORS.violet};
          padding-bottom: 8px; margin-bottom: 10px;
        }
        .shipping-print-header img { height: 52px; width: 52px; object-fit: contain; }
        .shipping-print-header h1 { margin: 0; font-size: 18px; color: ${SHIPPING_PRINT_COLORS.violet}; }
        .shipping-print-header .sub { color: ${SHIPPING_PRINT_COLORS.magenta}; font-size: 12px; }
        .shipping-print-meta { font-size: 11px; color: #444; text-align: left; }
        .shipping-print-root table { width: 100%; border-collapse: collapse; font-size: 12px; }
        .shipping-print-root th {
          background: ${SHIPPING_PRINT_COLORS.violet}; color: #fff; padding: 6px; text-align: right;
        }
        .shipping-print-root td { border: 1px solid #e6d7ef; padding: 5px 6px; }
        .shipping-print-root tfoot td { font-weight: 700; background: #f7f0fb; }
        .shipping-print-sign {
          display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 18px;
        }
        .shipping-print-sign > div {
          border: 1px dashed ${SHIPPING_PRINT_COLORS.orange}; min-height: 72px; padding: 8px;
        }
        .shipping-print-footer {
          margin-top: 14px; padding-top: 6px; border-top: 2px solid ${SHIPPING_PRINT_COLORS.orange};
          font-size: 11px; color: #444; display: flex; justify-content: space-between; gap: 8px;
        }
        .shipping-label {
          width: 100%;
          box-sizing: border-box;
          min-height: auto;
          border: 2px solid ${SHIPPING_PRINT_COLORS.violet};
          padding: ${labelSize === "a4" ? "6mm" : "3.5mm"};
        }
        .shipping-print-root.is-label .shipping-print-header {
          gap: 6px; padding-bottom: 4px; margin-bottom: 6px; border-bottom-width: 2px;
        }
        .shipping-print-root.is-label .shipping-print-header img { height: 28px; width: 28px; }
        .shipping-print-root.is-label .shipping-print-header h1 { font-size: 13px; }
        .shipping-print-root.is-label .shipping-print-header .sub,
        .shipping-print-root.is-label .shipping-print-meta { font-size: 9px; }
        .shipping-print-root.is-label .shipping-print-footer {
          margin-top: 6px; padding-top: 3px; font-size: 9px;
        }
        @media print {
          .shipping-print-toolbar, .no-print, .print\\:hidden { display: none !important; }
          body.shipping-print-mode [data-print-chrome],
          body.shipping-print-mode aside,
          body.shipping-print-mode nav,
          body.shipping-print-mode .print-hide-chrome { display: none !important; }
          body.shipping-print-mode main { margin: 0 !important; padding: 0 !important; }
          .shipping-print-footer { position: static; }
          .shipping-print-root.is-label .shipping-print-footer { position: static; }
        }
      `}</style>
      <div className="shipping-print-toolbar no-print">
        <button type="button" onClick={() => window.print()} style={{ background: SHIPPING_PRINT_COLORS.violet, color: "#fff", border: 0, borderRadius: 6, padding: "6px 14px" }}>
          طباعة / حفظ PDF
        </button>
      </div>
      <header className="shipping-print-header">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <img src={companyLogo} alt="شعار شركة نعام العاصمة" />
          <div>
            <h1>{title}</h1>
            <div className="sub">{SHIPPING_COMPANY_AR} — CAPITAL Express</div>
          </div>
        </div>
        <div className="shipping-print-meta">
          <div>وقت الطباعة: {stamp}</div>
          <div>طبع بواسطة: {printedBy}</div>
        </div>
      </header>
      {children}
      <footer className="shipping-print-footer">
        <span>{SHIPPING_COMPANY_AR}</span>
        <span>{stamp}</span>
      </footer>
    </div>
  );
}
