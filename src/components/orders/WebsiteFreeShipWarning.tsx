import { AlertTriangle } from "lucide-react";
import { WEBSITE_FREE_SHIP_WARNING } from "@/lib/websiteFreeShipWarning";

/** تنبيه عرض فقط لطلبات الموقع اللي فيها بوكس شحن مجاني وبرّه القاهرة والجيزة. */
export default function WebsiteFreeShipWarning({ show, className = "" }: { show: boolean; className?: string }) {
  if (!show) return null;
  return (
    <div
      role="alert"
      dir="rtl"
      data-testid="website-free-ship-warning"
      className={"flex items-start gap-2 rounded-md border-2 px-3 py-2 text-sm font-bold " + className}
      style={{
        borderColor: "#F37346",
        color: "#662D8C",
        background: "color-mix(in srgb, #F37346 10%, white)",
        fontFamily: "'Cairo', sans-serif",
      }}
    >
      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "#F37346" }} />
      <span>{WEBSITE_FREE_SHIP_WARNING}</span>
    </div>
  );
}
