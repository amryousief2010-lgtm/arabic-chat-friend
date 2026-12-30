import { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";

export function ShippingBarcode({ value, height = 48 }: { value: string; height?: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const code = String(value || "").trim().toUpperCase();
  useEffect(() => {
    if (!ref.current || !code) return;
    try {
      JsBarcode(ref.current, code, {
        format: "CODE128",
        displayValue: true,
        fontSize: 14,
        height,
        margin: 0,
        background: "#ffffff",
        lineColor: "#111111",
        width: 1.6,
      });
    } catch {
      ref.current.replaceChildren();
    }
  }, [code, height]);
  if (!code) return null;
  return (
    <svg
      ref={ref}
      data-barcode={code}
      data-barcode-format="CODE128"
      role="img"
      aria-label={`باركود ${code}`}
    />
  );
}
