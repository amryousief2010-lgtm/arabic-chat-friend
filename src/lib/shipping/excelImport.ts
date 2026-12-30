/** Zodex shipment Excel template columns used by COC upload. */
export const ZODEX_EXCEL_COLUMNS = [
  "رقم البوليصة",
  "اسم المستلم",
  "موبايل 1",
  "موبايل 2",
  "العنوان",
  "المنطقة",
  "مبلغ التحصيل",
  "تكلفة الشحن",
  "اسم المنتج",
  "رقم الطلب",
  "الملاحظات",
  "الوزن",
  "العدد",
] as const;

export type ExcelShipmentRow = {
  waybill: string;
  recipient_name: string;
  phone1: string;
  phone2: string;
  address: string;
  area: string;
  cod: string;
  shipping_fee: string;
  product_text: string;
  order_number: string;
  notes: string;
  weight: string;
  quantity: string;
  errors: string[];
};

const ALIASES: Record<string, keyof Omit<ExcelShipmentRow, "errors">> = {
  "رقم البوليصة": "waybill",
  البوليصة: "waybill",
  waybill: "waybill",
  "اسم المستلم": "recipient_name",
  "المرسل اليه": "recipient_name",
  المستلم: "recipient_name",
  "موبايل 1": "phone1",
  الموبايل: "phone1",
  "موبايل 2": "phone2",
  العنوان: "address",
  المنطقة: "area",
  "مبلغ التحصيل": "cod",
  التحصيل: "cod",
  "تكلفة الشحن": "shipping_fee",
  "اسم المنتج": "product_text",
  المنتج: "product_text",
  "رقم الطلب": "order_number",
  الملاحظات: "notes",
  الوزن: "weight",
  العدد: "quantity",
};

function cell(value: unknown): string {
  if (value == null) return "";
  return String(value).trim();
}

export function mapExcelRows(rows: Record<string, unknown>[]): ExcelShipmentRow[] {
  return rows.map((raw) => {
    const mapped: ExcelShipmentRow = {
      waybill: "", recipient_name: "", phone1: "", phone2: "", address: "", area: "",
      cod: "", shipping_fee: "", product_text: "", order_number: "", notes: "",
      weight: "", quantity: "", errors: [],
    };
    for (const [key, value] of Object.entries(raw)) {
      const field = ALIASES[key.trim()];
      if (field) mapped[field] = cell(value);
    }
    mapped.waybill = mapped.waybill.toUpperCase();
    if (!/^ZX[0-9]+[PR]?$/.test(mapped.waybill)) mapped.errors.push("بوليصة غير صالحة");
    if (!mapped.recipient_name) mapped.errors.push("اسم المستلم مطلوب");
    if (!mapped.phone1) mapped.errors.push("موبايل 1 مطلوب");
    if (!mapped.address) mapped.errors.push("العنوان مطلوب");
    if (!mapped.cod || Number.isNaN(Number(mapped.cod))) mapped.errors.push("مبلغ التحصيل مطلوب");
    return mapped;
  }).filter((row) => row.waybill || row.recipient_name || row.phone1);
}

export function downloadZodexExcelTemplate() {
  const header = ZODEX_EXCEL_COLUMNS.join(",");
  const sample = ["ZX900099001", "عميل تجريبي", "01000000000", "", "عنوان تجريبي", "المهندسين", "100", "65", "منتج", "", "", "1", "1"].join(",");
  const blob = new Blob(["\ufeff" + header + "\n" + sample + "\n"], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "zodex-shipment-template.csv";
  a.click();
  URL.revokeObjectURL(url);
}
