import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Trash2, Plus, Gift } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useOptionalAuth } from "@/hooks/useAuth";
import {
  DEPOSIT_METHOD_LABEL,
  canRecordDeposit,
  depositEditable,
  validateDeposit,
  type DepositMethod,
} from "@/lib/orders/deposit";

interface DepositOrder {
  id: string;
  status: string;
  created_by: string | null;
  total: number;
  deposit_amount: number;
  instapay_amount: number;
  vodafone_cash_amount: number;
  bank_transfer_amount: number;
  payment_status: string;
  collection_status: string;
  collection_method: string | null;
}

const depositToLatin = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[٫,]/g, ".");
const depositMoney = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " ج.م";

import { toast } from "sonner";
import { getSalesInventoryAvailability, sumAvailableByProduct } from "@/lib/inventoryReadApi";
import { fixedWeightOf, fixedWeightLabel, fixedWeightError, fixedPieces, isFixedWeightQtyValid, snapFixedWeightQty } from "@/lib/fixedWeight";
import { computeOrderTotals, isOfferShippingLine } from "@/lib/orderTotals";
import { deliveryFeeForItemEdit, liveOfferNames } from "@/lib/offerBoxOrder";
import { getOfferUnitPriceForReplacement, getOfferPriceGroup, type OfferPriceGroup } from "@/lib/offerPriceGroups";
import {
  AGOUZA_WAREHOUSE_ID,
  fetchOrderSourceWarehouseId,
  releaseAgouzaForOrder,
  reserveAgouzaForOrder,
} from "@/lib/agouzaReservations";


interface Product {
  id: string;
  name: string;
  price: number;
  unit: string;
  fixed_weight_kg?: number | string | null;
}

interface EditableItem {
  id?: string; // undefined = new item
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  offer_name?: string | null;
  is_half_kg?: boolean;
  is_gift?: boolean;
  _deleted?: boolean;
  _original?: { product_id: string | null; quantity: number; unit_price: number };
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orderId: string;
  initialItems: Array<{
    id: string;
    product_id?: string | null;
    product_name: string;
    quantity: number;
    unit_price: number;
    offer_name?: string | null;
    is_half_kg?: boolean;
    is_gift?: boolean;
  }>;
  initialDiscount?: number;
  initialDeliveryFee?: number;
  /** Stored orders.extra_charge (سعر إضافي). Kept in the total on save. */
  initialExtraCharge?: number;
  onSaved: () => void;
  /** Refresh the parent after a partial save, without closing this dialog. */
  onDepositSaved?: () => void;
}

const EditOrderItemsDialog = ({ open, onOpenChange, orderId, initialItems, initialDiscount = 0, initialDeliveryFee = 0, initialExtraCharge = 0, onSaved, onDepositSaved }: Props) => {
  const auth = useOptionalAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [items, setItems] = useState<EditableItem[]>([]);
  const [discount, setDiscount] = useState<number>(0);
  const [originalDiscount, setOriginalDiscount] = useState<number>(0);
  const [deliveryFee, setDeliveryFee] = useState<number>(0);
  const [deliveryFeeTouched, setDeliveryFeeTouched] = useState(false);
  // سعر إضافي is read-only here; it must stay inside the saved total.
  const [extraCharge, setExtraCharge] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [depositOrder, setDepositOrder] = useState<DepositOrder | null>(null);
  const [depositAmount, setDepositAmount] = useState("");
  const [depositMethod, setDepositMethod] = useState<DepositMethod | "">("");
  const [depositNote, setDepositNote] = useState("");
  const [depositDirty, setDepositDirty] = useState(false);
  const [depositSaveError, setDepositSaveError] = useState<string | null>(null);
  const [depositLoadError, setDepositLoadError] = useState(false);
  const authUserId = auth?.user?.id ?? null;

  useEffect(() => {
    setDepositOrder(null);
    setDepositAmount("");
    setDepositMethod("");
    setDepositNote("");
    setDepositDirty(false);
    setDepositLoadError(false);
    setDepositSaveError(null);
    if (!open || !authUserId) return;
    let cancelled = false;
    void Promise.resolve(
      supabase
        .from("orders")
        .select("id, status, created_by, total, deposit_amount, instapay_amount, vodafone_cash_amount, bank_transfer_amount, payment_status, collection_status, collection_method")
        .eq("id", orderId)
        .maybeSingle()
    ).then(({ data, error }) => {
      if (cancelled) return;
      if (error || !data) {
        setDepositLoadError(true);
        return;
      }
      setDepositOrder(data as DepositOrder);
      setDepositAmount(Number(data.deposit_amount) ? String(data.deposit_amount) : "");
    }).catch(() => {
      if (!cancelled) setDepositLoadError(true);
    });
    return () => { cancelled = true; };
  }, [open, orderId, authUserId]);

  const currentDepositOrder = depositOrder && depositOrder.id === orderId ? depositOrder : null;
  const depositAllowed = !!auth && !!currentDepositOrder && canRecordDeposit({
    isGeneralManager: auth.isGeneralManager,
    isExecutiveManager: auth.isExecutiveManager,
    isSalesManager: auth.isSalesManager,
    isAccountant: auth.isAccountant,
    isWarehouseSupervisor: auth.isWarehouseSupervisor,
    isSalesModerator: auth.isSalesModerator,
    userId: auth.user?.id,
    createdBy: currentDepositOrder.created_by,
  });
  const depositCanEdit = depositAllowed && !!currentDepositOrder && depositEditable(currentDepositOrder);
  const storedDeposit = Number(currentDepositOrder?.deposit_amount || 0);
  const depositAmountUnchanged =
    (depositAmount.trim() === "" && storedDeposit === 0) ||
    (depositAmount.trim() !== "" && Number(depositAmount) === storedDeposit);
  const depositChanged = depositDirty && (!depositAmountUnchanged || depositMethod !== "" || depositNote.trim() !== "");

  const checkDeposit = (total: number, order: DepositOrder | null = currentDepositOrder): string | null => {
    if (!order || !depositEditable(order)) return "يمكن تعديل العربون قبل التسليم فقط، وقبل التحصيل أو توزيع التحصيل المختلط.";
    const error = validateDeposit({ amount: depositAmount, total, method: depositMethod, note: depositNote });
    if (error) return error;
    if (Math.round(Number(depositAmount) * 100) > Math.round(Number(total) * 100)) return "العربون أكبر من إجمالي الطلب";
    return null;
  };

  // product_id -> available stock (main + Agouza) from inv_get_sales_availability.
  // null = not loaded (no warning shown).
  const [availableByProduct, setAvailableByProduct] = useState<Record<string, number> | null>(null);
  // offer_name -> (group -> unit price) derived from offer_boxes
  const [offerGroupPrices, setOfferGroupPrices] = useState<
    Record<string, Partial<Record<OfferPriceGroup, number>>>
  >({});

  useEffect(() => {
    if (!open) return;
    setItems(
      initialItems.map((it) => ({
        id: it.id,
        product_id: it.product_id ?? null,
        product_name: it.product_name,
        quantity: it.quantity,
        unit_price: it.unit_price,
        offer_name: it.offer_name ?? null,
        is_half_kg: !!it.is_half_kg,
        is_gift: !!it.is_gift,
        _original: {
          product_id: it.product_id ?? null,
          quantity: it.quantity,
          unit_price: it.unit_price,
        },
      }))
    );
    setDiscount(Number(initialDiscount) || 0);
    setOriginalDiscount(Number(initialDiscount) || 0);
    const headerFee = Number(initialDeliveryFee);
    const safeHeader = Number.isFinite(headerFee) ? headerFee : 0;
    const lineShipping = initialItems.reduce((sum, it) => {
      if (!isOfferShippingLine(it)) return sum;
      return sum + Number(it.quantity || 0) * Number(it.unit_price || 0);
    }, 0);
    // Show the stored header fee. If it was never set, show a legacy shipping
    // line so the field matches what the customer is already charged.
    setDeliveryFee(safeHeader !== 0 ? safeHeader : lineShipping);
    setDeliveryFeeTouched(false);
    const propExtra = Number(initialExtraCharge);
    setExtraCharge(Number.isFinite(propExtra) ? propExtra : 0);
    // Always read the stored extra charge, so a caller that did not load
    // orders.extra_charge cannot make the save drop it from the total.
    void supabase
      .from("orders")
      .select("extra_charge")
      .eq("id", orderId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error || !data || (data as any).extra_charge === undefined) return;
        const stored = Number((data as any).extra_charge || 0);
        if (Number.isFinite(stored)) setExtraCharge(stored);
      });
    fetchProducts();
    fetchAvailability();
    fetchOfferGroupPrices(initialItems);
    // Only reset on dialog open transition — don't overwrite user edits
    // when parent re-renders due to tab switch / background refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const fetchProducts = async () => {
    const { data, error } = await supabase
      .from("products")
      .select("id, name, price, unit, fixed_weight_kg")
      .eq("is_active", true)
      .order("name")
      .returns<Product[]>();
    if (!error && data) setProducts(data);
  };

  // Secure read layer (no cost columns). v_product_stock_availability is
  // security_invoker and reads cost_price, so signed-in users cannot query it.
  const fetchAvailability = async () => {
    setAvailableByProduct(null);
    try {
      const { data: whs, error } = await supabase
        .from("warehouses")
        .select("id, name")
        .eq("is_active", true);
      if (error || !whs) return;
      const ids = whs
        .filter((w) => w.name?.includes("العجوزة") || w.name?.includes("الرئيسي") || w.name?.includes("المقر"))
        .map((w) => w.id);
      if (!ids.length) return;
      const rows = await getSalesInventoryAvailability({ warehouseIds: ids, activeOnly: false });
      // per-warehouse clamp so a negative balance in one warehouse doesn't hide stock in the other
      const map: Record<string, number> = {};
      for (const wid of ids) {
        const perWh = sumAvailableByProduct(rows, wid);
        for (const [pid, qty] of Object.entries(perWh)) map[pid] = (map[pid] ?? 0) + Math.max(0, qty);
      }
      setAvailableByProduct(map);
    } catch {
      // warning only — never block editing if availability can't be read
    }
  };

  // For every offer referenced by the order, fetch its box items and build a
  // map of price-group → unit price. Used as a fallback when the user swaps
  // a product into a DIFFERENT price group than the original.
  const fetchOfferGroupPrices = async (
    src: Props["initialItems"]
  ) => {
    const offerNames = Array.from(
      new Set((src || []).map((it) => it.offer_name).filter((x): x is string => !!x))
    );
    if (offerNames.length === 0) {
      setOfferGroupPrices({});
      return;
    }
    const { data, error } = await supabase
      .from("offer_boxes")
      .select("name, offer_box_items(custom_price, is_gift, products(name))")
      .in("name", offerNames);
    if (error || !data) return;
    const map: Record<string, Partial<Record<OfferPriceGroup, number>>> = {};
    for (const box of data as any[]) {
      const groupMap: Partial<Record<OfferPriceGroup, number>> = {};
      for (const it of box.offer_box_items || []) {
        if (it.is_gift) continue;
        const g = getOfferPriceGroup(it.products?.name);
        const price = Number(it.custom_price);
        if (g && price > 0 && groupMap[g] == null) groupMap[g] = price;
      }
      map[box.name] = groupMap;
    }
    setOfferGroupPrices(map);
  };

  const updateItem = (idx: number, patch: Partial<EditableItem>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const handleProductChange = (idx: number, productId: string) => {
    const p = products.find((x) => x.id === productId);
    if (!p) return;
    const oldItem = items[idx];
    // For offer items, swapping within the same offer price group must keep
    // the offer unit price. When swapping into a DIFFERENT group, use that
    // group's offer price (sibling line first, then offer-box fallback).
    // For normal items, use the catalog price as before.
    const siblings = items.filter(
      (it, i) => i !== idx && !it._deleted && !isOfferShippingLine(it)
    );
    const newGroup = getOfferPriceGroup(p.name);
    const offerName = oldItem.offer_name || "";
    const fallback =
      offerName && newGroup ? offerGroupPrices[offerName]?.[newGroup] ?? null : null;
    const newUnit = getOfferUnitPriceForReplacement(oldItem, p, siblings, fallback);
    updateItem(idx, {
      product_id: p.id,
      product_name: p.name,
      unit_price: oldItem.is_gift ? 0 : Number(newUnit),
      ...(fixedWeightOf(p) && !isFixedWeightQtyValid(Number(oldItem.quantity), fixedWeightOf(p)!)
        ? { quantity: snapFixedWeightQty(Number(oldItem.quantity), fixedWeightOf(p)!) }
        : {}),
    });
  };

  const handleDelete = (idx: number) => {
    const it = items[idx];
    if (!it.id) {
      // New item: just remove from list
      setItems((prev) => prev.filter((_, i) => i !== idx));
    } else {
      updateItem(idx, { _deleted: true });
    }
  };

  // أسماء العروض الموجودة أصلاً في الطلب — نحافظ على ظهورها حتى بعد التعديل.
  const orderOfferNames = Array.from(
    new Set(
      [...initialItems, ...items]
        .map((it) => it.offer_name)
        .filter((x): x is string => !!x)
    )
  );
  const defaultOfferName = orderOfferNames.length === 1 ? orderOfferNames[0] : null;

  const handleAdd = () => {
    // منتج فردي جديد خارج أي عرض، حتى لو الطلب فيه بوكس واحد فقط.
    setItems((prev) => [
      ...prev,
      { product_id: null, product_name: "", quantity: 1, unit_price: 0, offer_name: null },
    ]);
  };

  const handleAddGift = () => {
    setItems((prev) => [
      ...prev,
      {
        product_id: null,
        product_name: "",
        quantity: 1,
        unit_price: 0,
        is_gift: true,
        offer_name: defaultOfferName,
      },
    ]);
  };


  const handleSave = async () => {
    if (savingRef.current) return;
    // Validate (skip synthetic shipping lines — they have no product_id by design)
    for (const it of items) {
      if (it._deleted) continue;
      if (isOfferShippingLine(it)) continue;
      if (!it.product_id) {
        toast.error("اختر المنتج لكل صف");
        return;
      }
      if (!it.quantity || it.quantity <= 0) {
        toast.error("الكمية يجب أن تكون أكبر من صفر");
        return;
      }
      if (it.unit_price < 0) {
        toast.error("السعر غير صالح");
        return;
      }
      const fixedKg = fixedWeightOf(products.find((p) => p.id === it.product_id));
      if (fixedKg && (it.is_half_kg || !isFixedWeightQtyValid(Number(it.quantity), fixedKg))) {
        toast.error(fixedWeightError(it.product_name, Number(it.quantity), fixedKg));
        return;
      }
    }

    savingRef.current = true;
    setSaving(true);
    setDepositSaveError(null);
    try {
      // حماية من التكرار: لو الطلب على السيرفر فيه أصناف مش ظاهرة هنا
      // (حفظ سابق نجح لكن القائمة ماتحدّثتش)، مانحفظش النسخة القديمة
      // عشان مانضيفش نفس الصنف مرتين. نعرض آخر نسخة ونطلب المراجعة.
      const { data: serverRows, error: serverErr } = await supabase
        .from("order_items")
        .select("id, product_id, product_name, quantity, unit_price, offer_name, is_half_kg, is_gift")
        .eq("order_id", orderId);
      if (serverErr) throw new Error("تعذر التأكد من آخر نسخة من الطلب، حاول تاني بعد لحظات");
      const knownIds = new Set(items.map((it) => it.id).filter(Boolean) as string[]);
      const unseen = (serverRows || []).filter((r: any) => !knownIds.has(r.id));
      if (unseen.length > 0) {
        setItems(
          (serverRows || []).map((it: any) => ({
            id: it.id,
            product_id: it.product_id ?? null,
            product_name: it.product_name,
            quantity: Number(it.quantity),
            unit_price: Number(it.unit_price),
            offer_name: it.offer_name ?? null,
            is_half_kg: !!it.is_half_kg,
            is_gift: !!it.is_gift,
            _original: {
              product_id: it.product_id ?? null,
              quantity: Number(it.quantity),
              unit_price: Number(it.unit_price),
            },
          }))
        );
        toast.error(
          "التعديل اللي قبل كده اتحفظ فعلًا. عرضنا المنتجات الحالية للطلب — راجعها وزوّد اللي ناقص بس ثم احفظ"
        );
        return;
      }
      const lineShipping = items.reduce((sum, it) => {
        if (it._deleted || !isOfferShippingLine(it)) return sum;
        return sum + Number(it.quantity || 0) * Number(it.unit_price || 0);
      }, 0);
      const headerFee = Number(initialDeliveryFee);
      const safeHeader = Number.isFinite(headerFee) ? headerFee : 0;
      const previousNames = liveOfferNames(initialItems);
      const nextNames = liveOfferNames(items);
      let remainingBoxes: Array<{ name: string; quantity: number; shipping_cost: number | null }> = [];
      if (nextNames.length > 0) {
        const { data: inst, error: instErr } = await supabase
          .from("order_offer_instances")
          .select("offer_name, quantity")
          .eq("order_id", orderId);
        if (instErr) throw instErr;
        const remaining = (inst || []).filter(
          (row) => nextNames.includes(String(row.offer_name || "").trim()) && Number(row.quantity) > 0,
        );
        const shippingByName: Record<string, number | null> = {};
        if (remaining.length > 0) {
          const { data: boxRows, error: boxErr } = await supabase
            .from("offer_boxes")
            .select("name, shipping_cost")
            .in("name", remaining.map((row) => row.offer_name));
          if (boxErr) throw boxErr;
          for (const box of boxRows || []) shippingByName[box.name] = box.shipping_cost;
        }
        remainingBoxes = remaining.map((row) => ({
          name: row.offer_name,
          quantity: Number(row.quantity),
          shipping_cost: shippingByName[row.offer_name] ?? null,
        }));
      }
      const deliveryFeeToSave = deliveryFeeForItemEdit({
        shippingTouched: deliveryFeeTouched,
        typedFee: Number(deliveryFee) || 0,
        previousFee: safeHeader,
        legacyLineShipping: lineShipping,
        previousOfferNames: previousNames,
        nextOfferNames: nextNames,
        remainingBoxes,
      });

      // Once shipping lives on the header (or the employee cleared it), drop the
      // legacy line so a later box edit cannot double-count it or put it back.
      // The amount saved above is the header fee, not this line.
      const dropLegacyShippingLine = deliveryFeeTouched || deliveryFeeToSave !== 0;
      const itemsForWrite = dropLegacyShippingLine
        ? items
            .filter((it) => !(isOfferShippingLine(it) && !it.id))
            .map((it) =>
              isOfferShippingLine(it) && it.id ? { ...it, _deleted: true } : it
            )
        : items;

      // Re-read the stored extra charge right before saving so the total
      // written below always includes it, even if the dialog state is stale.
      let extraChargeToSave = extraCharge;
      {
        const { data: extraRow, error: extraErr } = await supabase
          .from("orders")
          .select("extra_charge")
          .eq("id", orderId)
          .maybeSingle();
        if (extraErr) throw extraErr;
        if (extraRow && (extraRow as any).extra_charge !== undefined) {
          const stored = Number((extraRow as any).extra_charge || 0);
          if (Number.isFinite(stored)) extraChargeToSave = stored;
        }
      }

      const finalTotals = computeOrderTotals(itemsForWrite, {
        discount,
        extraDeliveryFee: deliveryFeeToSave,
        shippingEdited: true,
        extraCharge: extraChargeToSave,
      });
      const payload = itemsForWrite.map((it) => ({
        id: it.id ?? null,
        product_id: it.product_id,
        product_name: it.product_name,
        quantity: Number(it.quantity || 0),
        unit_price: Number(it.unit_price || 0),
        offer_name: it.offer_name ?? null,
        is_half_kg: !!it.is_half_kg,
        is_gift: !!it.is_gift,
        _deleted: !!it._deleted,
      }));

      const shouldSaveDeposit = depositAllowed && !!currentDepositOrder && depositChanged;
      if (depositAllowed && currentDepositOrder && depositChanged) {
        const validationError = checkDeposit(finalTotals.total);
        if (validationError) {
          toast.error(validationError);
          return;
        }
      }

      const { error: saveError } = await supabase.rpc("save_order_items_edit", {
        p_order_id: orderId,
        p_items: payload,
        p_subtotal: finalTotals.subtotal,
        p_discount: Number(discount) || 0,
        p_total: finalTotals.total,
        p_delivery_fee: deliveryFeeToSave,
      });
      if (saveError) throw saveError;

      // روابط البوكسات تُحدَّث داخل save_order_items_edit في نفس المعاملة.

      let depositFailure: string | null = null;
      let savedDepositRemaining: number | null = null;
      if (shouldSaveDeposit && currentDepositOrder) {
        try {
          const amount = Number(depositAmount);
          const rpc = supabase.rpc as unknown as (fn: string, args: Record<string, unknown>) => Promise<{ data: { total?: number; deposit_amount?: number } | null; error: { message: string } | null }>;
          const { data, error } = await rpc.call(supabase, "order_set_prepaid_deposit", {
            p_order_id: orderId, p_amount: amount, p_method: depositMethod, p_note: depositNote.trim() || null,
          });
          if (error) throw error;
          const savedAmount = data?.deposit_amount != null ? Number(data.deposit_amount) : amount;
          const savedTotal = data?.total != null ? Number(data.total) : Number(finalTotals.total);
          savedDepositRemaining = Math.round((savedTotal - savedAmount) * 100) / 100;
          setDepositOrder({ ...currentDepositOrder, total: savedTotal, deposit_amount: savedAmount });
          setDepositAmount(savedAmount ? String(savedAmount) : "");
          setDepositMethod("");
          setDepositNote("");
          setDepositDirty(false);
        } catch (e: unknown) {
          const reason = (e as { message?: string } | null)?.message || "تعذّر تسجيل العربون";
          depositFailure = "تم حفظ المنتجات والخصم، لكن لم يتم حفظ العربون: " + reason + ". راجع العربون واضغط «حفظ التغييرات» مرة أخرى.";
          setDepositSaveError(depositFailure);
          setDepositOrder({ ...currentDepositOrder, total: Number(finalTotals.total) });
          // Use the saved line ids so retrying neither duplicates new lines nor resends deleted ones.
          try {
            const { data: savedRows, error: rowsError } = await supabase
              .from("order_items")
              .select("id, product_id, product_name, quantity, unit_price, offer_name, is_half_kg, is_gift")
              .eq("order_id", orderId);
            if (!rowsError && savedRows) {
              setItems(savedRows.map((it: any) => ({
                id: it.id,
                product_id: it.product_id ?? null,
                product_name: it.product_name,
                quantity: Number(it.quantity),
                unit_price: Number(it.unit_price),
                offer_name: it.offer_name ?? null,
                is_half_kg: !!it.is_half_kg,
                is_gift: !!it.is_gift,
                _original: {
                  product_id: it.product_id ?? null,
                  quantity: Number(it.quantity),
                  unit_price: Number(it.unit_price),
                },
              })));
            }
          } catch {
            // The existing pre-save check still detects unseen server lines on retry.
          }
          try { onDepositSaved?.(); } catch (refreshError) { console.error(refreshError); }
        }
      }

      // M4-B: re-reserve Agouza stock if this order is sourced from Agouza warehouse.
      // No effect on Main warehouse, Kimo, couriers, or any other source.
      try {
        const srcWh = await fetchOrderSourceWarehouseId(orderId);
        if (srcWh === AGOUZA_WAREHOUSE_ID) {
          await releaseAgouzaForOrder(orderId, "order_updated");
          await reserveAgouzaForOrder(orderId);
        }
      } catch (inventoryError: any) {
        if (!depositFailure) throw inventoryError;
        depositFailure += " وتعذّر تحديث حجز المخزون: " + (inventoryError?.message || "خطأ غير معروف");
        setDepositSaveError(depositFailure);
      }

      if (depositFailure) {
        toast.error(depositFailure);
        return;
      }

      toast.success(savedDepositRemaining !== null
        ? "تم حفظ التعديلات والعربون — المطلوب تحصيله " + depositMoney(savedDepositRemaining)
        : "تم تحديث منتجات الطلب وإعادة حساب المجموع");
      onOpenChange(false);
      onSaved();

    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "حدث خطأ أثناء الحفظ");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  // Hide the synthetic offer shipping line from the editable list —
  // it's preserved automatically and shown in the totals breakdown.
  const visibleItems = items.filter(
    (it) => !it._deleted && !isOfferShippingLine(it)
  );
  const previewTotals = computeOrderTotals(items, {
    discount,
    extraDeliveryFee: deliveryFee,
    shippingEdited: deliveryFeeTouched || Number(deliveryFee) !== 0,
    extraCharge,
  });
  const newSubtotal = previewTotals.subtotal;
  const hasOfferItems = previewTotals.hasOfferItems;
  const newTotalPreview = previewTotals.total;
  const depositError = depositChanged ? checkDeposit(newTotalPreview) : null;
  const depositEntered = Number(depositAmount || 0);
  const depositDisplayValid = !depositChanged ||
    (depositAmount.trim() !== "" && Number.isFinite(depositEntered) && depositEntered >= 0);
  const depositShown = depositChanged && depositDisplayValid ? depositEntered : storedDeposit;
  const depositRemaining = Math.round((Number(newTotalPreview) - depositShown) * 100) / 100;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>تعديل منتجات الطلب</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          {visibleItems.map((it) => {
            const realIdx = items.indexOf(it);
            const fixedKg = fixedWeightOf(products.find((p) => p.id === it.product_id));
            return (
              <div
                key={realIdx}
                className="grid grid-cols-12 gap-2 items-end p-3 rounded-lg border bg-muted/30"
              >
                <div className="col-span-12 md:col-span-5">
                  <label className="text-xs text-muted-foreground flex items-center gap-2">
                    <span>المنتج</span>
                    {it.is_half_kg && (
                      <span className="inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/30">
                        نصف كيلو (الكمية بالكجم)
                      </span>
                    )}
                    {it.is_gift && (
                      <span className="inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 border border-emerald-300">
                        🎁 هدية مجانية
                      </span>
                    )}
                    {it.product_id && availableByProduct && (availableByProduct[it.product_id] ?? 0) <= 0 && (
                      <span
                        className="inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded bg-destructive/10 text-destructive border border-destructive/40"
                        title="الرصيد المتاح صفر في المخزن الرئيسي والعجوزة — تحذير فقط"
                      >
                        رصيد صفر
                      </span>
                    )}
                  </label>
                  <Select
                    value={it.product_id || ""}
                    onValueChange={(v) => handleProductChange(realIdx, v)}
                  >
                    <SelectTrigger className="font-semibold text-primary border-primary/40 bg-primary/5">
                      <SelectValue placeholder="اختر منتج" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-4 md:col-span-2">
                  <label className="text-xs text-muted-foreground">
                    {it.is_half_kg ? "الكمية بالكجم" : "الكمية"}
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step={fixedKg ?? (it.is_half_kg ? 0.5 : "any")}
                    placeholder="0"
                    value={Number(it.quantity) === 0 ? "" : it.quantity}
                    onChange={(e) => {
                      const v = e.target.value;
                      updateItem(realIdx, { quantity: v === "" ? 0 : Number(v) });
                    }}
                    onBlur={() => {
                      if (fixedKg && Number(it.quantity) > 0 && !isFixedWeightQtyValid(Number(it.quantity), fixedKg)) {
                        updateItem(realIdx, { quantity: snapFixedWeightQty(Number(it.quantity), fixedKg) });
                        toast.info(`«${it.product_name}» قطعة كاملة ${fixedWeightLabel(fixedKg)}؛ تم ضبط الكمية`);
                      }
                    }}
                    data-testid="qty-input"
                  />
                  {fixedKg && (
                    <div className="text-[10px] text-amber-700 font-medium mt-1" data-testid="fixed-weight-note">
                      وزن ثابت {fixedWeightLabel(fixedKg)} للقطعة = {fixedPieces(Number(it.quantity), fixedKg)} قطعة (لا تقسيم ولا زيادة)
                    </div>
                  )}
                  {it.is_half_kg && (
                    <div className="text-[10px] text-primary font-medium mt-1">
                      = {(Number(it.quantity) * 2).toLocaleString()} عبوة نص كيلو
                    </div>
                  )}
                </div>
                <div className="col-span-4 md:col-span-2">
                  <label className="text-xs text-muted-foreground">سعر الوحدة</label>
                  <Input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={Number(it.unit_price) === 0 ? "" : it.unit_price}
                    disabled={it.is_gift}
                    onChange={(e) => {
                      const v = e.target.value;
                      updateItem(realIdx, { unit_price: v === "" ? 0 : Number(v) });
                    }}
                  />

                </div>
                <div className="col-span-3 md:col-span-2 text-sm font-semibold">
                  {(Number(it.quantity) * Number(it.unit_price)).toLocaleString()} ج.م
                </div>
                <div className="col-span-1 flex justify-end gap-1">
                  <Button
                    type="button"
                    variant={it.is_gift ? "default" : "ghost"}
                    size="icon"
                    title={it.is_gift ? "إلغاء الهدية المجانية" : "تحويل الصنف إلى هدية مجانية"}
                    className={it.is_gift ? "bg-emerald-600 hover:bg-emerald-700 text-white" : "text-emerald-700"}
                    onClick={() => {
                      const becomingGift = !it.is_gift;
                      const p = products.find((x) => x.id === it.product_id);
                      updateItem(realIdx, {
                        is_gift: becomingGift,
                        unit_price: becomingGift ? 0 : Number(p?.price || 0),
                      });
                    }}
                  >
                    <Gift className="w-4 h-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(realIdx)}
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </div>
                {orderOfferNames.length > 0 && (
                  <div className="col-span-12">
                    <label className="text-xs text-muted-foreground">العرض / البوكس</label>
                    <Select
                      value={it.offer_name || "__none__"}
                      onValueChange={(v) => {
                        const nextOffer = v === "__none__" ? null : v;
                        // سطر جديد لم يُحفظ: الرجوع إلى «بدون عرض» يستخدم سعر الكتالوج حسب product_id.
                        // الأسطر المحفوظة تحتفظ بسعر الوحدة المخزّن.
                        if (!it.id && nextOffer == null && !it.is_gift && it.product_id) {
                          const catalog = products.find((x) => x.id === it.product_id);
                          updateItem(realIdx, {
                            offer_name: null,
                            unit_price: catalog ? Number(catalog.price) : it.unit_price,
                          });
                          return;
                        }
                        updateItem(realIdx, { offer_name: nextOffer });
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">بدون عرض</SelectItem>
                        {orderOfferNames.map((n) => (
                          <SelectItem key={n} value={n}>
                            {n}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

            );
          })}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <Button type="button" variant="outline" onClick={handleAdd} className="w-full">
              <Plus className="w-4 h-4 ml-1" />
              إضافة منتج
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleAddGift}
              className="w-full border-emerald-300 text-emerald-700 hover:bg-emerald-50"
            >
              🎁 إضافة هدية مجانية
            </Button>
          </div>

          <div className="pt-2 border-t space-y-3">
            {hasOfferItems && (
              <div className="rounded-md border border-amber-300 bg-amber-50 text-amber-900 text-xs p-2">
                الشحن داخل سعر البوكس ويُحسب من البوكسات الموجودة. حذف بوكس يعيد حساب الشحن. تغيير الكمية داخل البوكس أو إضافة منتج «بدون عرض» لا يضيف شحنًا. يمكن تعديل قيمة الشحن طالما بقيت أكبر من صفر، ولا تُمسَح شحن البوكس.
              </div>
            )}

            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">المجموع الفرعي للأصناف</span>
              <span className="text-lg font-bold">
                {newSubtotal.toLocaleString()} ج.م
              </span>
            </div>

            <div className="flex justify-between items-center gap-3">
              <label className="text-muted-foreground whitespace-nowrap">
                الخصم (يُخصم من الإجمالي)
              </label>
              <Input
                type="number"
                min={0}
                value={Number(discount) === 0 ? "" : discount}
                onChange={(e) => setDiscount(e.target.value === "" ? 0 : Number(e.target.value))}
                className="max-w-[160px] text-end"
                placeholder="0"
              />
            </div>

            <div className="flex justify-between items-center gap-3">
              <label className="text-muted-foreground whitespace-nowrap">الشحن</label>
              <Input
                type="number"
                min={hasOfferItems && (Number(initialDeliveryFee) > 0 || Number(deliveryFee) > 0) ? 0.01 : 0}
                value={Number(deliveryFee) === 0 ? "" : deliveryFee}
                onChange={(e) => {
                  const raw = e.target.value;
                  const included = Number(initialDeliveryFee) > 0 ? Number(initialDeliveryFee) : 0;
                  if (raw === "" || !(Number(raw) > 0)) {
                    if (hasOfferItems && included > 0) {
                      setDeliveryFee(included);
                      return;
                    }
                    setDeliveryFeeTouched(true);
                    setDeliveryFee(0);
                    return;
                  }
                  setDeliveryFeeTouched(true);
                  setDeliveryFee(Number(raw));
                }}
                className="max-w-[160px] text-end"
                placeholder="0"
              />
            </div>

            {Number(extraCharge) > 0 && (
              <div className="flex justify-between text-sm text-amber-700 dark:text-amber-400" data-testid="edit-items-extra-charge">
                <span>سعر إضافي</span>
                <span>+ {Number(extraCharge).toLocaleString()} ج.م</span>
              </div>
            )}

            {Number(discount) > 0 && (
              <div className="flex justify-between text-sm text-green-600">
                <span>الخصم</span>
                <span>- {Number(discount).toLocaleString()} ج.م</span>
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t">
              <span className="font-semibold">الإجمالي بعد الخصم</span>
              <span className="text-xl font-bold text-primary">
                {newTotalPreview.toLocaleString()} ج.م
              </span>
            </div>

            {depositAllowed && currentDepositOrder && (
              <div dir="rtl" className="space-y-3" data-testid="edit-order-deposit" role="group" aria-label="العربون">
                {!depositCanEdit && (
                  <p className="text-sm text-muted-foreground" data-testid="edit-deposit-locked">
                    لا يمكن تعديل العربون بعد التسليم أو التحصيل، أو إذا كان على الطلب توزيع تحصيل مختلط.
                  </p>
                )}
                <fieldset disabled={!depositCanEdit || saving} className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="edit-deposit-amount">مبلغ العربون (ج.م)</Label>
                    <Input id="edit-deposit-amount" dir="ltr" inputMode="decimal" value={depositAmount}
                      onChange={(e) => { setDepositAmount(depositToLatin(e.target.value)); setDepositDirty(true); }}
                      placeholder="0" data-testid="edit-deposit-amount" />
                  </div>
                  <div>
                    <Label htmlFor="edit-deposit-method">طريقة دفع العربون</Label>
                    <select id="edit-deposit-method" className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                      value={depositMethod}
                      onChange={(e) => { setDepositMethod(e.target.value as DepositMethod | ""); setDepositDirty(true); }}
                      data-testid="edit-deposit-method">
                      <option value="">اختر طريقة الدفع</option>
                      {(Object.keys(DEPOSIT_METHOD_LABEL) as DepositMethod[]).map((k) => (
                        <option key={k} value={k}>{DEPOSIT_METHOD_LABEL[k]}</option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor="edit-deposit-note">ملاحظة / رقم مرجع التحويل {depositMethod === "other" ? "(إجباري)" : "(اختياري)"}</Label>
                    <Textarea id="edit-deposit-note" rows={2} className="min-h-0" value={depositNote}
                      onChange={(e) => { setDepositNote(e.target.value); setDepositDirty(true); }}
                      data-testid="edit-deposit-note" />
                  </div>
                </fieldset>
                <div className="flex justify-between items-center pt-2 border-t" data-testid="edit-deposit-summary">
                  <span className="font-semibold">المطلوب تحصيله</span>
                  <span className="text-lg font-bold" data-testid="edit-deposit-remaining">
                    {depositDisplayValid ? depositMoney(depositRemaining) : "—"}
                  </span>
                </div>
                {depositCanEdit && depositChanged && depositError && <p className="text-sm text-destructive" role="alert">{depositError}</p>}
                {depositSaveError && <p className="text-sm text-destructive" role="alert" data-testid="edit-deposit-save-error">{depositSaveError}</p>}
              </div>
            )}
            {depositLoadError && auth && (auth.isGeneralManager || auth.isExecutiveManager || auth.isSalesManager || auth.isAccountant || auth.isWarehouseSupervisor || auth.isSalesModerator) && (
              <p className="text-sm text-destructive" role="alert">تعذّر تحميل بيانات العربون. أغلق نافذة التعديل وافتحها مرة أخرى.</p>
            )}
          </div>
        </div>


        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            إلغاء
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "جاري الحفظ..." : "حفظ التغييرات"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EditOrderItemsDialog;
