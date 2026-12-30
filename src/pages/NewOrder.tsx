import GovernorateSelect from "@/components/shared/GovernorateSelect";
import { fixedWeightOf, fixedWeightLabel, fixedWeightError, fixedPieces, isFixedWeightQtyValid, snapFixedWeightQty, firstFixedWeightViolation } from "@/lib/fixedWeight";
import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { findModeratorBySlug, findModeratorByName } from '@/constants/moderators';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { mergeOrderItemRows } from '@/lib/mergeOrderItemRows';
import { buildOfferInstanceRows, persistedNewOrderDeliveryFee } from '@/lib/offerBoxOrder';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { 
  ShoppingCart, 
  Plus, 
  Minus, 
  Trash2, 
  CreditCard, 
  Banknote,
  UserPlus,
  Search,
  Package,
  Gift,
  Pencil,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

import { normalizePhone } from '@/lib/normalizePhone';
import { phoneInputProps } from '@/lib/phoneInputDirection';
import { CustomerSearchField } from '@/components/orders/CustomerSearchField';
import {
  classifyDuplicateCheck,
  OWN_REPEAT_CANCEL_LABEL,
  OWN_REPEAT_CONFIRM_LABEL,
  OWN_REPEAT_TITLE,
  ownRepeatDescription,
  type OwnRepeatCandidate,
} from '@/lib/duplicateOrderWarning';
import { Skeleton } from '@/components/ui/skeleton';
import { AGOUZA_WAREHOUSE_ID, reserveAgouzaForOrder } from '@/lib/agouzaReservations';
import { getSalesInventoryAvailability, sumAvailableByProduct } from '@/lib/inventoryReadApi';
import { offerBoxIsSelectable } from "@/lib/offerValidity";
import { ZodexSectorField, type ZodexSectorChoice } from "@/components/orders/ZodexSectorField";
import { setOrderZodexSector } from "@/hooks/useZodexSectors";


interface Product {
  id: string;
  name: string;
  price: number;
  unit: string;
  stock: number;
  category: string | null;
  fixed_weight_kg?: number | string | null;
}

interface Customer {
  id: string;
  name: string;
  phone: string;
  phone2?: string | null;
  address: string | null;
  city: string | null;
  governorate?: string | null;
  source?: string | null;
  shipping_company?: string | null;
  total_orders?: number | null;
  total_spent?: number | null;
}

type CustomerSearchRow = Pick<
  Customer,
  'id' | 'name' | 'phone' | 'phone2' | 'address' | 'city' | 'governorate' | 'source' | 'shipping_company' | 'total_orders' | 'total_spent'
>;

interface OfferBox {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  starts_at?: string | null;
  expires_at: string | null;
  shipping_cost?: number | null;
}

interface OfferBoxItem {
  id: string;
  product_id: string;
  custom_price: number;
  quantity: number;
  product: Product | null;
}

interface CartItem {
  cartItemId: string; // unique line id
  product: Product;
  quantity: number;
  customPrice?: number; // For offer box items
  isOfferItem?: boolean;
  isHalfKg?: boolean; // نصف كيلو: السعر = price/2 ، الكمية 2 = 1 كيلو
  isGift?: boolean; // هدية مجانية (سعر 0)
  offerBoxId?: string;
  offerBoxName?: string;
}

export interface OfferPreviewItem {
  id: string;
  product_id: string;
  product: Product | null;
  custom_price: number;
  quantity: number;
  is_gift?: boolean;
  // Set only when the dialog was opened from lines already in the cart.
  seedProductId?: string;
  seedQuantity?: number;
  seedPrice?: number;
  seedIsGift?: boolean;
}

// True when she reopened a box and did not change the lines the dialog showed.
export const offerPreviewMatchesSeed = (items: OfferPreviewItem[], seedItemCount?: number) =>
  !!seedItemCount &&
  items.length === seedItemCount &&
  items.every((it) =>
    it.seedProductId != null &&
    it.product_id === it.seedProductId &&
    Number(it.quantity) === Number(it.seedQuantity) &&
    Number(it.custom_price) === Number(it.seedPrice) &&
    !!it.is_gift === !!it.seedIsGift,
  );

export const summarizeOfferCartLines = (
  lines: Array<{
    isOfferItem?: boolean;
    offerBoxId?: string;
    quantity: number;
    product?: { name?: string } | null;
  }>,
): Record<string, string[]> => {
  const acc: Record<string, string[]> = {};
  for (const item of lines) {
    if (!item.isOfferItem || !item.offerBoxId) continue;
    const qty = Number(item.quantity || 0);
    if (!(qty > 0) || !item.product?.name) continue;
    const line = `${qty.toLocaleString()} × ${item.product.name}`;
    acc[item.offerBoxId] = [...(acc[item.offerBoxId] || []), line];
  }
  return acc;
};

// One more box of a selection the cart already merged. With a single box the
// quantity on screen is the copy. With more than one, the cart total is split
// back into one box — this is not a weight limit.
export const quantityForAnotherCopy = (seedQuantity: number, boxesAlready: number) => {
  const count = Math.max(1, Number(boxesAlready) || 1);
  const raw = count <= 1 ? Number(seedQuantity) : Number(seedQuantity) / count;
  return Math.round(raw * 10000) / 10000;
};

interface DuplicateCandidate {
  matched_order_id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  moderator_name: string;
  created_at: string;
  status: string;
  delivery_address: string | null;
  shipping_company: string | null;
  fulfillment_type: string | null;
  products_summary: string;
  similarity_score: number;
  matched_on_phone: boolean;
  matched_on_same_day: boolean;
  matched_on_items: boolean;
  matched_on_address: boolean;
  matched_on_shipping: boolean;
  matched_on_name: boolean;
}

interface DuplicateCheckResponse {
  is_duplicate: boolean;
  attempt_id: string | null;
  candidates: DuplicateCandidate[];
  existing_request?: {
    id: string;
    status: 'pending' | 'approved' | 'rejected';
    reason: string | null;
    created_at: string;
    decided_at: string | null;
    matched_order_id: string | null;
    duplicate_score: number | null;
  } | null;
}

interface OwnRepeatDialogState {
  open: boolean;
  attemptId?: string;
  candidates: OwnRepeatCandidate[];
}

interface DuplicateApprovalDialogState {
  open: boolean;
  status: 'idle' | 'pending' | 'rejected';
  reason?: string;
  attemptId?: string;
  requestId?: string;
  candidates: DuplicateCandidate[];
}

const buildDuplicateItemsPayload = (cart: CartItem[]) =>
  cart.map((item) => ({
    product_id: item.product.id,
    product_name: item.product.name,
    quantity: item.isHalfKg ? item.quantity * 0.5 : item.quantity,
    unit_price: Number(item.customPrice ?? item.product.price),
    is_half_kg: !!item.isHalfKg,
    offer_name: item.isOfferItem ? (item.offerBoxName || 'عرض') : null,
  }));


const summarizeDuplicateItems = (items: Array<{ product_name?: string; quantity?: number; offer_name?: string | null }>) =>
  items
    .map((item) => {
      const label = item.offer_name || item.product_name || '—';
      const qty = Number(item.quantity || 0);
      return `${label}${qty > 0 ? ` × ${qty}` : ''}`;
    })
    .join('، ');

const isKgUnit = (unit: string) => {
  const u = (unit || '').trim().toLowerCase().replace(/\s+/g, '');
  return /^(كجم|كيلو|كيلوجرام|كيلوغرام|كغم|كغ|kg|kgs|kilogram|kilogramme|kilo)$/i.test(u);
};

const QUERY_TIMEOUT_MS = 12000;

const getErrorMessage = (error: unknown, timeoutFallback: string) => {
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (message.startsWith('TIMEOUT:')) return timeoutFallback;
  return message || timeoutFallback;
};

const withTimedQuery = async <T,>(
  label: string,
  query: () => T | PromiseLike<T>,
  timeoutMs = QUERY_TIMEOUT_MS,
): Promise<T> => {
  console.time(label);
  let timeoutId: number | undefined;

  try {
    return await Promise.race([
      Promise.resolve(query()),
      new Promise<T>((_, reject) => {
        timeoutId = window.setTimeout(() => reject(new Error(`TIMEOUT:${label}`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    console.timeEnd(label);
  }
};

const NewOrder = () => {
  const navigate = useNavigate();
  const { user, isSalesModerator } = useAuth();
  const [approvalDialog, setApprovalDialog] = useState<DuplicateApprovalDialogState>({
    open: false,
    status: 'idle',
    candidates: [],
  });
  const [ownRepeatDialog, setOwnRepeatDialog] = useState<OwnRepeatDialogState>({
    open: false,
    candidates: [],
  });
  const [searchParams] = useSearchParams();

  // Determine the moderator name to attribute this new order to.
  // Priority: ?moderator=<slug> query param → fallback to detecting from
  // the logged-in user's profile full_name.
  const [moderatorName, setModeratorName] = useState<string | null>(null);
  useEffect(() => {
    const slug = searchParams.get('moderator');
    if (slug) {
      const m = findModeratorBySlug(slug);
      if (m) { setModeratorName(m.canonicalModerator); return; }
    }
    (async () => {
      if (!user) return;
      try {
        const profileRes: any = await withTimedQuery(
          '[NewOrder] moderator profile query',
          () => supabase.from('profile_directory').select('full_name').eq('id', user.id).maybeSingle(),
        );
        const fullName = (profileRes?.data?.full_name || '').trim();
        const m = findModeratorByName(fullName);
        if (m) setModeratorName(m.canonicalModerator);
        else if (isSalesModerator && fullName) setModeratorName(fullName);
      } catch (error) {
        console.error('Moderator profile query failed:', error);
      }
    })();
  }, [user, searchParams, isSalesModerator]);

  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [offerBoxes, setOfferBoxes] = useState<OfferBox[]>([]);
  const [offerContentsById, setOfferContentsById] = useState<Record<string, string[]>>({});
  const [pageShellLoading, setPageShellLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [offersLoading, setOffersLoading] = useState(true);
  const [warehousesLoading, setWarehousesLoading] = useState(true);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [offerContentsLoading, setOfferContentsLoading] = useState(false);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [offersError, setOffersError] = useState<string | null>(null);
  const [warehousesError, setWarehousesError] = useState<string | null>(null);
  const [inventoryError, setInventoryError] = useState<string | null>(null);
  const [offerContentsError, setOfferContentsError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  
  // Cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  // Tracks how many times each offer box was added (for shipping = N × 110).
  const [offerInstanceCounts, setOfferInstanceCounts] = useState<Record<string, number>>({});
  const [expandedOfferBoxes, setExpandedOfferBoxes] = useState<Record<string, boolean>>({});
  const [showIndividualProducts, setShowIndividualProducts] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'online'>('cash');
  // Regular orders start with no shipping (0) until the employee types it.
  // Offer orders get the boxes' bundled shipping from the effect below.
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [deliveryFeeTouched, setDeliveryFeeTouched] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [extraCharge, setExtraCharge] = useState(0);
  const [extraChargeReason, setExtraChargeReason] = useState('');
  const [notes, setNotes] = useState('');
  
  const [depositReceiptFile, setDepositReceiptFile] = useState<File | null>(null);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [source, setSource] = useState<string>('');
  const [sourceCustom, setSourceCustom] = useState('');
  const [shippingCompany, setShippingCompany] = useState<string>('');
  const [shippingCustom, setShippingCustom] = useState('');
  // Fulfillment source — مصدر تنفيذ الطلب
  const [fulfillmentKey, setFulfillmentKey] = useState<'pickup_agouza'|'delivery_agouza'|'pickup_main'|'delivery_main'|''>('');
  // قطاع زودكس: المقترح يتملّى تلقائي، والمودريتور يأكده (التأكيد بيعلّم الذاكرة)
  const [zodexSector, setZodexSector] = useState<ZodexSectorChoice>({ id: null, confirmed: false });
  const isZodexBound = (fulfillmentKey === 'delivery_agouza' || fulfillmentKey === 'pickup_agouza') && !((shippingCompany === 'أخرى' ? shippingCustom.trim() : shippingCompany) || '');
  // أخطاء التحقق لنموذج العميل الجديد (كل الحقول إجبارية عدا رقم هاتف آخر)
  const emptyCustomerErrors = { name: false, phone: false, address: false, city: false, governorate: false, source: false, fulfillment: false };
  const [customerErrors, setCustomerErrors] = useState(emptyCustomerErrors);
  const errCls = (bad: boolean) => (bad ? 'border-destructive ring-1 ring-destructive' : '');

  const [warehousesList, setWarehousesList] = useState<Array<{id:string;name:string}>>([]);
  const agouzaWh = useMemo(() => warehousesList.find(w => w.name?.includes('العجوزة')), [warehousesList]);
  const mainWh = useMemo(() => warehousesList.find(w => w.name?.includes('الرئيسي') || w.name?.includes('المقر')), [warehousesList]);
  // Available stock per product per warehouse (stock - reserved - blocked)
  const [agouzaStock, setAgouzaStock] = useState<Record<string, number>>({});
  const [mainStock, setMainStock] = useState<Record<string, number>>({});
  // «رصيد صفر»: تحذير فقط (لا يمنع الأوردر). يعتمد على مصدر التنفيذ لو متحدد،
  // وإلا يحذّر لما الرصيد المتاح صفر في العجوزة والرئيسي معًا.
  const isZeroStock = (productId: string): boolean => {
    const ag = agouzaStock[productId] ?? 0;
    const mn = mainStock[productId] ?? 0;
    if (fulfillmentKey === 'pickup_agouza' || fulfillmentKey === 'delivery_agouza') return ag <= 0;
    if (fulfillmentKey === 'pickup_main' || fulfillmentKey === 'delivery_main') return mn <= 0;
    return ag <= 0 && mn <= 0;
  };

  // عند اختيار "توصيل من المخزن الرئيسى" → الأوردر يتسجل تلقائياً على المندوب الخاص (كيمو)
  useEffect(() => {
    if (fulfillmentKey === 'delivery_main') {
      setShippingCompany('مندوب خاص');
      setShippingCustom('');
    }
  }, [fulfillmentKey]);
  
  
  // Search
  const [productSearch, setProductSearch] = useState('');
  const [customQty, setCustomQty] = useState<Record<string, string>>({});
  const [customerSearch, setCustomerSearch] = useState('');
  const [searchingCustomers, setSearchingCustomers] = useState(false);
  
  // New/Edit customer dialog
  const [isNewCustomerOpen, setIsNewCustomerOpen] = useState(true);
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerPhone2, setNewCustomerPhone2] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [newCustomerCity, setNewCustomerCity] = useState('');
  const [newCustomerGovernorate, setNewCustomerGovernorate] = useState('');
  const [newCustomerSource, setNewCustomerSource] = useState('');
  const [newCustomerSourceCustom, setNewCustomerSourceCustom] = useState('');
  const [newCustomerShipping, setNewCustomerShipping] = useState('');
  const [newCustomerShippingCustom, setNewCustomerShippingCustom] = useState('');

  useEffect(() => {
    console.time('[NewOrder] page shell visible');
    const firstFrame = window.requestAnimationFrame(() => {
      const secondFrame = window.requestAnimationFrame(() => {
        setPageShellLoading(false);
        console.timeEnd('[NewOrder] page shell visible');
      });

      return () => window.cancelAnimationFrame(secondFrame);
    });

    fetchData();

    return () => window.cancelAnimationFrame(firstFrame);
  }, []);

  const fetchData = () => {
    setCustomers([]);
    setProductsLoading(true);
    setOffersLoading(true);
    setWarehousesLoading(true);
    setInventoryLoading(false);
    setOfferContentsLoading(false);
    setProductsError(null);
    setOffersError(null);
    setWarehousesError(null);
    setInventoryError(null);
    setOfferContentsError(null);
    setOfferContentsById({});

    const loadProducts = async () => {
      try {
        const productsRes: any = await withTimedQuery(
          '[NewOrder] products query',
          () => supabase.from('products').select('id, name, price, unit, category, fixed_weight_kg').eq('is_active', true),
        );
        if (productsRes.error) throw productsRes.error;
        setProducts(productsRes.data || []);
      } catch (error) {
        console.error('Products fetch failed:', error);
        setProductsError(getErrorMessage(error, 'استغرق تحميل المنتجات وقتًا أطول من المتوقع.'));
      } finally {
        setProductsLoading(false);
      }
    };

    const loadOffers = async () => {
      try {
        const offersRes: any = await withTimedQuery(
          '[NewOrder] offers query',
          () => supabase.from('offer_boxes').select('id, name, description, is_active, starts_at, expires_at, shipping_cost').eq('is_active', true),
        );
        if (offersRes.error) throw offersRes.error;

        const now = new Date();
        const activeOffers = (offersRes.data || []).filter((offer: any) => {
          if (!offerBoxIsSelectable(offer, now)) return false;
          return true;
        });

        setOfferBoxes(activeOffers);
        return activeOffers as OfferBox[];
      } catch (error) {
        console.error('Offers fetch failed:', error);
        setOffersError(getErrorMessage(error, 'استغرق تحميل العروض وقتًا أطول من المتوقع.'));
        return [] as OfferBox[];
      } finally {
        setOffersLoading(false);
      }
    };

    const loadWarehouses = async () => {
      try {
        const whRes: any = await withTimedQuery(
          '[NewOrder] warehouses query',
          () => supabase.from('warehouses').select('id, name').eq('is_active', true),
        );
        if (whRes.error) throw whRes.error;
        const whs = whRes.data || [];
        setWarehousesList(whs);
        return whs as Array<{ id: string; name: string }>;
      } catch (error) {
        console.error('Warehouses fetch failed:', error);
        setWarehousesError(getErrorMessage(error, 'استغرق تحميل المخازن وقتًا أطول من المتوقع.'));
        return [] as Array<{ id: string; name: string }>;
      } finally {
        setWarehousesLoading(false);
      }
    };

    void loadProducts();

    void loadWarehouses().then(async (whs) => {
      const agouza = whs.find((w) => w.name?.includes('العجوزة'));
      const main = whs.find((w) => w.name?.includes('الرئيسي') || w.name?.includes('المقر'));
      const whIds = [agouza?.id, main?.id].filter(Boolean) as string[];

      if (whIds.length === 0) {
        setAgouzaStock({});
        setMainStock({});
        return;
      }

      setInventoryLoading(true);
      try {
        const invRows = await withTimedQuery(
          '[NewOrder] inventory availability rpc',
          () => getSalesInventoryAvailability({ warehouseIds: whIds, activeOnly: false }),
        );

        setAgouzaStock(sumAvailableByProduct(invRows, agouza?.id));
        setMainStock(sumAvailableByProduct(invRows, main?.id));
      } catch (error) {
        console.error('Inventory fetch failed:', error);
        setInventoryError(getErrorMessage(error, 'استغرق تحميل المخزون وقتًا أطول من المتوقع.'));
      } finally {
        setInventoryLoading(false);
      }
    });

    void loadOffers().then(async (activeOffers) => {
      if (activeOffers.length === 0) {
        setOfferContentsById({});
        return;
      }

      setOfferContentsLoading(true);
      try {
        const offerItemsResponse: any = await withTimedQuery(
          '[NewOrder] offer_box_items query',
          () => supabase
            .from('offer_box_items')
            .select('offer_box_id, product_id, quantity')
            .in('offer_box_id', activeOffers.map((offer) => offer.id)),
        );
        const offerItemsRes = offerItemsResponse?.data || [];
        if (offerItemsResponse?.error) throw offerItemsResponse.error;

        const productIds: string[] = Array.from(
          new Set(
            (offerItemsRes || [])
              .map((item: any) => item.product_id)
              .filter((id: unknown): id is string => typeof id === 'string' && id.length > 0)
          )
        ) as string[];
        const offerProductsRes: any = productIds.length === 0
          ? { data: [], error: null }
          : await withTimedQuery(
              '[NewOrder] offer content products query',
              () => supabase.from('products').select('id, name').in('id', productIds),
            );
        if (offerProductsRes.error) throw offerProductsRes.error;

        const productNameById = new Map((offerProductsRes.data || []).map((product: any) => [product.id, product.name]));
        const nextContents = (offerItemsRes || []).reduce((acc, item: any) => {
          const productName = productNameById.get(item.product_id);
          if (!productName) return acc;
          const line = `${Number(item.quantity || 0).toLocaleString()} × ${productName}`;
          acc[item.offer_box_id] = [...(acc[item.offer_box_id] || []), line];
          return acc;
        }, {} as Record<string, string[]>);

        setOfferContentsById(nextContents);
      } catch (error) {
        console.error('Offer contents fetch failed:', error);
        setOfferContentsError(getErrorMessage(error, 'استغرق تحميل محتويات البوكسات وقتًا أطول من المتوقع.'));
      } finally {
        setOfferContentsLoading(false);
      }
    });
  };

  useEffect(() => {
    const query = customerSearch.trim();
    const normalized = normalizePhone(query);

    if (!query) {
      setCustomers([]);
      setSearchingCustomers(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      setSearchingCustomers(true);
      try {
        const CUSTOMER_COLS = 'id,name,phone,phone2,address,city,governorate,source,shipping_company,total_orders,total_spent';
        const terms = Array.from(new Set([query, normalized].filter(Boolean)));
        const collected = new Map<string, CustomerSearchRow>();

        const requests = terms.slice(0, 2).map((term) =>
          supabase
            .from('customers')
            .select(CUSTOMER_COLS)
            .or(`name.ilike.%${term}%,phone.ilike.%${term}%,phone2.ilike.%${term}%`)
            .order('name')
            .limit(25)
        );

        const results = await Promise.all(requests);
        for (const res of results) {
          if (res.error) throw res.error;
          (res.data || []).forEach((customer: any) => collected.set(customer.id, customer));
        }

        setCustomers(Array.from(collected.values()));
      } catch (error) {
        console.error('Error searching customers:', error);
      } finally {
        setSearchingCustomers(false);
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [customerSearch]);

  const genCartId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const addToCart = (product: Product, customPrice?: number, isOfferItem?: boolean, isHalfKg?: boolean, offerBoxId?: string, offerBoxName?: string) => {
    // For non-offer items, merge identical lines
    if (!isOfferItem) {
      const existingItem = cart.find(item =>
        !item.isOfferItem &&
        item.product.id === product.id &&
        item.customPrice === customPrice &&
        item.isHalfKg === isHalfKg
      );
      if (existingItem) {
        setCart(cart.map(item =>
          item.cartItemId === existingItem.cartItemId
            ? { ...item, quantity: item.quantity + (fixedWeightOf(product) ?? 1) }
            : item
        ));
        return;
      }
    }
    setCart(prev => [...prev, {
      cartItemId: genCartId(),
      product,
      quantity: fixedWeightOf(product) ?? 1,
      customPrice,
      isOfferItem,
      isHalfKg,
      offerBoxId,
      offerBoxName,
    }]);
  };

  const addCustomKgToCart = (product: Product, qty: number) => {
    if (!qty || qty <= 0 || !isFinite(qty)) return;
    const fixedKg = fixedWeightOf(product);
    if (fixedKg && !isFixedWeightQtyValid(qty, fixedKg)) {
      qty = snapFixedWeightQty(qty, fixedKg);
      toast.info(`«${product.name}» قطعة كاملة ${fixedWeightLabel(fixedKg)}؛ تم ضبط الكمية على ${qty} كجم`);
    }
    const existing = cart.find(
      i => !i.isOfferItem && i.product.id === product.id && !i.isHalfKg && i.customPrice === undefined
    );
    if (existing) {
      setCart(cart.map(i => i.cartItemId === existing.cartItemId ? { ...i, quantity: i.quantity + qty } : i));
    } else {
      setCart(prev => [...prev, { cartItemId: genCartId(), product, quantity: qty }]);
    }
    setCustomQty(s => ({ ...s, [product.id]: '' }));
  };

  // إضافة صنف كهدية مجانية (سعر 0)
  const addGiftToCart = (product: Product, isHalfKg?: boolean) => {
    const existing = cart.find(
      i => !i.isOfferItem && i.isGift && i.product.id === product.id && !!i.isHalfKg === !!isHalfKg
    );
    if (existing) {
      setCart(cart.map(i => i.cartItemId === existing.cartItemId ? { ...i, quantity: i.quantity + 1 } : i));
    } else {
      setCart(prev => [...prev, {
        cartItemId: genCartId(),
        product,
        quantity: 1,
        customPrice: 0,
        isHalfKg,
        isGift: true,
      }]);
    }
    toast.success(`تمت إضافة ${product.name} كهدية مجانية`);
  };


  // Offer preview dialog state
  const [offerPreview, setOfferPreview] = useState<{
    box: OfferBox;
    items: OfferPreviewItem[];
    fromCart?: boolean;
    seedItemCount?: number;
  } | null>(null);

  const openOfferPreview = async (offerBox: OfferBox) => {
    // Defaults load only the first time. The offer card and the cart plus
    // both land here; a box already in the cart opens her current lines.
    const existing = cart.filter(
      (item) => item.isOfferItem && item.offerBoxId === offerBox.id && Number(item.quantity) > 0,
    );
    if (existing.length > 0) {
      const items: OfferPreviewItem[] = existing.map((line) => {
        const price = line.isGift ? 0 : Number(line.customPrice ?? line.product.price);
        const quantity = Number(line.quantity);
        return {
          id: line.cartItemId,
          product_id: line.product.id,
          product: line.product,
          custom_price: price,
          quantity,
          is_gift: !!line.isGift,
          seedProductId: line.product.id,
          seedQuantity: quantity,
          seedPrice: price,
          seedIsGift: !!line.isGift,
        };
      });
      setOfferPreview({ box: offerBox, items, fromCart: true, seedItemCount: items.length });
      return;
    }

    try {
      const { data: items, error } = await supabase
        .from('offer_box_items')
        .select('id, product_id, custom_price, quantity, is_gift')
        .eq('offer_box_id', offerBox.id);
      if (error) throw error;
      if (!items || items.length === 0) {
        toast.error('هذا العرض لا يحتوي على منتجات');
        return;
      }
      const productIds = items.map(i => i.product_id);
      const { data: productData } = await supabase
        .from('products')
        .select('id, name, price, unit, category, fixed_weight_kg')
        .in('id', productIds)
        .returns<Product[]>();

      const previewItems: OfferPreviewItem[] = items.map(it => ({
        id: it.id,
        product_id: it.product_id,
        product: (productData?.find(p => p.id === it.product_id) as Product) || null,
        custom_price: (it as any).is_gift ? 0 : Number(it.custom_price),
        quantity: Number(it.quantity),
        is_gift: !!(it as any).is_gift,
      }));
      setOfferPreview({ box: offerBox, items: previewItems, fromCart: false });
    } catch (e) {
      console.error(e);
      toast.error('حدث خطأ أثناء جلب تفاصيل العرض');
    }
  };

  const updateOfferPreviewItem = (id: string, patch: Partial<OfferPreviewItem>) => {
    if (!offerPreview) return;
    setOfferPreview({
      ...offerPreview,
      items: offerPreview.items.map(it => it.id === id ? { ...it, ...patch } : it),
    });
  };

  const swapOfferPreviewProduct = (id: string, newProductId: string) => {
    const newProduct = products.find(p => p.id === newProductId);
    if (!newProduct) return;
    const cur = offerPreview?.items.find(i => i.id === id);
    const patch: Partial<OfferPreviewItem> = { product_id: newProductId, product: newProduct };
    // Auto-fill price from the newly selected product (skip if it's a gift)
    if (!cur?.is_gift) patch.custom_price = Number(newProduct.price) || 0;
    updateOfferPreviewItem(id, patch);
  };

  const removeOfferPreviewItem = (id: string) => {
    if (!offerPreview) return;
    setOfferPreview({
      ...offerPreview,
      items: offerPreview.items.filter(it => it.id !== id),
    });
  };

  const addOfferPreviewItem = (asGift: boolean = false) => {
    if (!offerPreview) return;
    const firstProduct = products[0];
    if (!firstProduct) {
      toast.error('لا توجد منتجات متاحة للإضافة');
      return;
    }
    const newItem: OfferPreviewItem = {
      id: `new-${genCartId()}`,
      product_id: firstProduct.id,
      product: firstProduct,
      custom_price: asGift ? 0 : (Number(firstProduct.price) || 0),
      quantity: 1,
      is_gift: asGift,
    };
    setOfferPreview({
      ...offerPreview,
      items: [...offerPreview.items, newItem],
    });
  };

  const toggleOfferPreviewGift = (id: string) => {
    if (!offerPreview) return;
    setOfferPreview({
      ...offerPreview,
      items: offerPreview.items.map(it => {
        if (it.id !== id) return it;
        const becomingGift = !it.is_gift;
        return {
          ...it,
          is_gift: becomingGift,
          custom_price: becomingGift ? 0 : (Number(it.product?.price) || it.custom_price || 0),
        };
      }),
    });
  };

  const confirmAddOfferToCart = () => {
    if (!offerPreview) return;
    const boxId = offerPreview.box.id;
    const boxName = offerPreview.box.name;

    // Already in the cart: confirming replaces this box's lines and keeps
    // the count. Another copy is the separate «إضافة نسخة تانية» action.
    if (offerPreview.fromCart) {
      const positive = offerPreview.items.filter((it) => it.product && Number(it.quantity) > 0);
      setCart((prev) => {
        const others = prev.filter((c) => !(c.isOfferItem && c.offerBoxId === boxId));
        const kept: CartItem[] = [];
        for (const it of positive) {
          const price = it.custom_price;
          const idx = kept.findIndex(
            (c) => c.product.id === it.product!.id && (c.customPrice ?? c.product.price) === price,
          );
          if (idx >= 0) {
            kept[idx] = { ...kept[idx], quantity: kept[idx].quantity + Number(it.quantity) };
            continue;
          }
          const previous = prev.find((c) => c.cartItemId === it.id);
          const cartItemId =
            previous && !kept.some((c) => c.cartItemId === previous.cartItemId)
              ? previous.cartItemId
              : genCartId();
          kept.push({
            cartItemId,
            product: it.product!,
            quantity: Number(it.quantity),
            customPrice: price,
            isOfferItem: true,
            ...(previous?.isGift ? { isGift: true } : {}),
            ...(previous?.isHalfKg ? { isHalfKg: true } : {}),
            offerBoxId: boxId,
            offerBoxName: boxName,
          });
        }
        return [...others, ...kept];
      });
      if (positive.length === 0) {
        setOfferInstanceCounts((prev) => {
          if (!(boxId in prev)) return prev;
          const next = { ...prev };
          delete next[boxId];
          return next;
        });
      }
      toast.success(`تم تحديث عرض "${boxName}"`);
      setOfferPreview(null);
      return;
    }

    const boxesAlready = offerPreview.fromCart
      ? Math.max(1, Number(offerInstanceCounts[boxId] || 1))
      : 1;
    let added = 0;
    setCart(prev => {
      const next = [...prev];
      for (const it of offerPreview.items) {
        if (!it.product) continue;
        const quantity = offerPreview.fromCart
          ? quantityForAnotherCopy(Number(it.seedQuantity), boxesAlready)
          : Number(it.quantity);
        if (!(quantity > 0)) continue;
        // Merge with an existing offer line for the SAME offer box + product + price
        // so two of the same offer combine quantities (e.g., نص كيلو + نص كيلو = كيلو).
        const idx = next.findIndex(c =>
          c.isOfferItem &&
          c.offerBoxId === boxId &&
          c.product.id === it.product!.id &&
          (c.customPrice ?? c.product.price) === it.custom_price
        );
        if (idx >= 0) {
          next[idx] = { ...next[idx], quantity: next[idx].quantity + quantity };
        } else {
          next.push({
            cartItemId: genCartId(),
            product: it.product!,
            quantity,
            customPrice: it.custom_price,
            isOfferItem: true,
            offerBoxId: boxId,
            offerBoxName: boxName,
          });
        }
        added++;
      }
      return next;
    });
    if (added > 0) {
      setOfferInstanceCounts(prev => ({ ...prev, [boxId]: (prev[boxId] || 0) + 1 }));
      toast.success(`تم إضافة عرض "${boxName}" للسلة`);
    }
    setOfferPreview(null);
  };

  const addAnotherCopyFromCart = (boxId: string) => {
    const boxesAlready = Math.max(1, Number(offerInstanceCounts[boxId] || 1));
    const hasLines = cart.some(
      (line) => line.isOfferItem && line.offerBoxId === boxId && Number(line.quantity) > 0,
    );
    if (!hasLines) return;
    const boxName =
      offerBoxes.find((box) => box.id === boxId)?.name ||
      cart.find((line) => line.offerBoxId === boxId)?.offerBoxName ||
      "عرض";
    setCart(
      cart.map((line) => {
        if (!(line.isOfferItem && line.offerBoxId === boxId)) return line;
        const extra = quantityForAnotherCopy(Number(line.quantity), boxesAlready);
        if (!(extra > 0)) return line;
        return { ...line, quantity: Number(line.quantity) + extra };
      }),
    );
    setOfferInstanceCounts((prev) => ({ ...prev, [boxId]: boxesAlready + 1 }));
    toast.success(`تم إضافة نسخة تانية من "${boxName}"`);
    setOfferPreview(null);
  };

  const updateQuantityById = (cartItemId: string, delta: number) => {
    setCart(cart.map(item => {
      if (item.cartItemId === cartItemId) {
        const newQuantity = item.quantity + delta * (fixedWeightOf(item.product) ?? 1);
        if (newQuantity <= 0) return item;
        return { ...item, quantity: newQuantity };
      }
      return item;
    }));
  };

  const removeFromCartById = (cartItemId: string) => {
    const removed = cart.find(i => i.cartItemId === cartItemId);
    setCart(cart.filter(item => item.cartItemId !== cartItemId));
    // If we removed the last line of an offer box, clear its instance counter too.
    if (removed?.isOfferItem && removed.offerBoxId) {
      const boxId = removed.offerBoxId;
      const stillHas = cart.some(i => i.cartItemId !== cartItemId && i.isOfferItem && i.offerBoxId === boxId);
      if (!stillHas) {
        setOfferInstanceCounts(prev => {
          const next = { ...prev };
          delete next[boxId];
          return next;
        });
      }
    }
  };

  const decrementOfferInstance = (boxId: string) => {
    setOfferInstanceCounts(prev => {
      const cur = prev[boxId] || 0;
      const next = { ...prev };
      if (cur <= 1) {
        delete next[boxId];
        // Remove all cart lines tied to this offer box.
        setCart(c => c.filter(i => !(i.isOfferItem && i.offerBoxId === boxId)));
      } else {
        next[boxId] = cur - 1;
        // Subtract one instance worth of quantities from merged cart lines.
        const box = offerBoxes.find(b => b.id === boxId);
        // Reload offer item template quantities to subtract correctly.
        (async () => {
          const { data: items } = await supabase
            .from('offer_box_items')
            .select('product_id, quantity, custom_price, is_gift')
            .eq('offer_box_id', boxId);
          if (!items) return;
          setCart(c => {
            const out: CartItem[] = [];
            for (const line of c) {
              if (!(line.isOfferItem && line.offerBoxId === boxId)) { out.push(line); continue; }
              const match = items.find((bi: any) =>
                bi.product_id === line.product.id &&
                Number(bi.is_gift ? 0 : bi.custom_price) === (line.customPrice ?? line.product.price)
              );
              if (!match) { out.push(line); continue; }
              const newQty = line.quantity - Number(match.quantity || 0);
              if (newQty > 0) out.push({ ...line, quantity: newQty });
            }
            return out;
          });
        })();
      }
      return next;
    });
  };

  const updateCartItem = (cartItemId: string, patch: Partial<CartItem>) => {
    setCart(cart.map(item => item.cartItemId === cartItemId ? { ...item, ...patch } : item));
  };

  const swapCartProduct = (cartItemId: string, newProductId: string) => {
    const newProduct = products.find(p => p.id === newProductId);
    if (!newProduct) return;
    const fixedKg = fixedWeightOf(newProduct);
    const current = cart.find((i) => i.cartItemId === cartItemId);
    if (fixedKg && current && !isFixedWeightQtyValid(current.quantity, fixedKg)) {
      updateCartItem(cartItemId, { product: newProduct, quantity: snapFixedWeightQty(current.quantity, fixedKg) });
      return;
    }
    updateCartItem(cartItemId, { product: newProduct });
  };

  // هدية مجانية على الأصناف الفردية (لحوم/مصنعات) بدون بوكس
  const toggleCartGift = (cartItemId: string) => {
    setCart(prev => prev.map(item => {
      if (item.cartItemId !== cartItemId) return item;
      const becomingGift = !item.isGift;
      return {
        ...item,
        isGift: becomingGift,
        customPrice: becomingGift ? 0 : undefined,
      };
    }));
  };

  const subtotal = cart.reduce((sum, item) => {
    if (item.isGift) return sum;
    const fullKgPrice = item.customPrice ?? item.product.price;
    // For half-kg lines, item.quantity = عدد عبوات النصف كيلو، السعر بالكيلو
    const lineTotal = item.isHalfKg
      ? fullKgPrice * item.quantity * 0.5
      : fullKgPrice * item.quantity;
    return sum + lineTotal;
  }, 0);
  const totalKg = cart.reduce((sum, item) => {
    if (!isKgUnit(item.product.unit)) return sum;
    const kg = item.isHalfKg ? item.quantity * 0.5 : item.quantity;
    return sum + kg;
  }, 0);
  const hasOfferInCart = cart.some(item => item.isOfferItem);

  // Collapsed box text and the note under expanded lines follow the cart,
  // not the definition loaded into offerContentsById for the offer cards.
  const offerCartSummaryById = useMemo(() => summarizeOfferCartLines(cart), [cart]);

  // Shipping is inside the box price: one box's shipping_cost per copy.
  // Two بوكس 1500 boxes => fee 240 inside a 3000 total, not 240 on top of 3000.
  const offerShippingTotal = useMemo(() => {
    return Object.entries(offerInstanceCounts).reduce((sum, [boxId, count]) => {
      const box = offerBoxes.find(b => b.id === boxId);
      return sum + Number(box?.shipping_cost || 0) * Number(count || 0);
    }, 0);
  }, [offerInstanceCounts, offerBoxes]);

  // الاقتراح التلقائي لقيمة الشحن يعمل فقط ما دامت الموظفة لم تكتب قيمة بنفسها.
  // بعد أي تعديل يدوي تبقى القيمة كما هي ولا تُصفَّر عند تغيير مكان الاستلام
  // أو شركة الشحن أو أي اختيار آخر.
  useEffect(() => {
    if (hasOfferInCart && offerShippingTotal > 0 && !(Number(deliveryFee) > 0)) {
      setDeliveryFee(offerShippingTotal);
      return;
    }
    if (hasOfferInCart && !deliveryFeeTouched) {
      setDeliveryFee(offerShippingTotal);
    }
  }, [hasOfferInCart, offerShippingTotal, deliveryFeeTouched, deliveryFee]);

  // When the last box/offer leaves the cart, drop the offer's bundled shipping
  // so it is not silently charged as regular-order shipping.
  const hadOfferInCartRef = useRef(false);
  useEffect(() => {
    if (hadOfferInCartRef.current && !hasOfferInCart) {
      setDeliveryFee(0);
      setDeliveryFeeTouched(false);
    }
    hadOfferInCartRef.current = hasOfferInCart;
  }, [hasOfferInCart]);

  // For offer orders, the offer's bundled shipping stays inside the total.
  // A zero fee is never kept when the boxes still include shipping (including pickup).
  // For regular orders, the shipping typed in «الشحن» is stored and added to the total.
  const offerDeliveryFee = persistedNewOrderDeliveryFee(
    hasOfferInCart,
    Number(deliveryFee || 0),
    offerShippingTotal,
  );
  const total = subtotal - discount + Number(extraCharge || 0) + offerDeliveryFee;

  const handleAddCustomer = async () => {
    const normalizedPhone = normalizePhone(newCustomerPhone);
    const normalizedPhone2 = normalizePhone(newCustomerPhone2);
    const finalSourceRaw = newCustomerSource === 'أخرى' ? newCustomerSourceCustom.trim() : newCustomerSource;
    const errs = {
      name: !newCustomerName.trim(),
      phone: !normalizedPhone,
      address: !newCustomerAddress.trim(),
      city: !newCustomerCity.trim(),
      governorate: !newCustomerGovernorate.trim(),
      source: !finalSourceRaw,
      fulfillment: !fulfillmentKey,
    };
    setCustomerErrors(errs);
    if (Object.values(errs).some(Boolean)) {
      toast.error('يرجى استكمال جميع الخانات المطلوبة بالأحمر');
      return;
    }


    try {
      const finalSource = (newCustomerSource === 'أخرى' ? newCustomerSourceCustom.trim() : newCustomerSource) || null;
      const finalShipping = (newCustomerShipping === 'أخرى' ? newCustomerShippingCustom.trim() : newCustomerShipping) || null;
      const payload = {
        name: newCustomerName.trim(),
        phone: normalizedPhone,
        phone2: normalizedPhone2 || null,
        address: newCustomerAddress.trim() || null,
        city: newCustomerCity.trim() || null,
        governorate: newCustomerGovernorate.trim() || null,
        source: finalSource,
        shipping_company: finalShipping,
      };

      let data: Customer;
      if (editingCustomerId) {
        const res = await supabase
          .from('customers')
          .update(payload)
          .eq('id', editingCustomerId)
          .select()
          .single();
        if (res.error) throw res.error;
        data = res.data as Customer;
        setCustomers(customers.map(c => c.id === data.id ? data : c));
      } else {
        const res = await supabase
          .from('customers')
          .insert(payload)
          .select()
          .single();
        if (res.error) throw res.error;
        data = res.data as Customer;
        setCustomers([...customers, data]);
      }

      setSelectedCustomer(data);
      setDeliveryAddress(data.address || '');
      if (finalSource) setSource(finalSource === newCustomerSourceCustom.trim() ? 'أخرى' : finalSource);
      if (newCustomerSource === 'أخرى') setSourceCustom(newCustomerSourceCustom);
      if (finalShipping) setShippingCompany(finalShipping === newCustomerShippingCustom.trim() ? 'أخرى' : finalShipping);
      if (newCustomerShipping === 'أخرى') setShippingCustom(newCustomerShippingCustom);
      setIsNewCustomerOpen(false);
      resetCustomerForm();
      toast.success(editingCustomerId ? 'تم تحديث بيانات العميل' : 'تم إضافة العميل بنجاح');
    } catch (error) {
      console.error('Error saving customer:', error);
      toast.error(editingCustomerId ? 'حدث خطأ أثناء تحديث بيانات العميل' : 'حدث خطأ أثناء إضافة العميل');
    }
  };

  const openEditCustomer = (c: Customer) => {
    setEditingCustomerId(c.id);
    setNewCustomerName(c.name || '');
    setNewCustomerPhone(c.phone || '');
    setNewCustomerPhone2((c as any).phone2 || '');
    setNewCustomerAddress((c as any).address || '');
    setNewCustomerCity((c as any).city || '');
    setNewCustomerGovernorate((c as any).governorate || '');
    const knownSources = ['فيسبوك','حملات فيسبوك','انستجرام','تيك توك','واتساب','حملات واتساب','تلجرام','ويب سايت','إعلان','تسويق','مكالمة','شركة الشحن','استلام من المقر'];
    const src = (c as any).source || '';
    if (src && !knownSources.includes(src)) {
      setNewCustomerSource('أخرى');
      setNewCustomerSourceCustom(src);
    } else {
      setNewCustomerSource(src);
      setNewCustomerSourceCustom('');
    }
    const knownShip = ['مندوب من المزرعة','استلام من المزرعة','العاصمة','مندوب خاص'];
    const ship = (c as any).shipping_company || '';
    if (ship && !knownShip.includes(ship)) {
      setNewCustomerShipping('أخرى');
      setNewCustomerShippingCustom(ship);
    } else {
      setNewCustomerShipping(ship);
      setNewCustomerShippingCustom('');
    }
    setIsNewCustomerOpen(true);
  };

  const resetCustomerForm = () => {
    setEditingCustomerId(null);
    setNewCustomerName('');
    setNewCustomerPhone('');
    setNewCustomerPhone2('');
    setNewCustomerAddress('');
    setNewCustomerCity('');
    setNewCustomerGovernorate('');
    setNewCustomerSource('');
    setNewCustomerSourceCustom('');
    setNewCustomerShipping('');
    setNewCustomerShippingCustom('');
    setCustomerErrors(emptyCustomerErrors);
  };


  // Products that require a deposit (عربون) transfer receipt before submission
  const requiresDepositReceipt = useMemo(() => {
    return cart.some(item => {
      const n = (item.product?.name || '').replace(/\s+/g, ' ').trim();
      const hasBone = n.includes('عظم') || n.includes('عضم');
      if (n.includes('دبوس') && hasBone) return true;
      if ((n.includes('فخدة') || n.includes('فخده')) && hasBone) return true;
      if ((n.includes('نعامة') || n.includes('نعامه')) && n.includes('صندوق')) return true;
      return false;
    });
  }, [cart]);

  const handleSubmitOrder = async (
    opts: { ownRepeatConfirmed?: boolean; ownRepeatAttemptId?: string } = {},
  ) => {
    if (cart.length === 0) {
      toast.error('يرجى إضافة منتجات للطلب');
      return;
    }

    const fixedBad = firstFixedWeightViolation(cart.filter((i) => !i.isHalfKg).map((i) => ({ quantity: i.quantity, product: i.product })));
    const fixedHalf = cart.find((i) => i.isHalfKg && fixedWeightOf(i.product));
    if (fixedBad || fixedHalf) {
      const fp = fixedBad ?? { name: fixedHalf!.product.name, qty: fixedHalf!.quantity * 0.5, fixedKg: fixedWeightOf(fixedHalf!.product)! };
      toast.error(fixedWeightError(fp.name, fp.qty, fp.fixedKg));
      return;
    }

    // Deposit receipt is now optional — requirement removed per user request.

    if (!selectedCustomer) {
      toast.error('يرجى اختيار العميل');
      return;
    }

    if (!fulfillmentKey) {
      toast.error('يرجى اختيار مصدر تنفيذ الطلب');
      return;
    }

    const fulfillmentType = fulfillmentKey.startsWith('pickup') ? 'pickup' : 'delivery';
    const effectiveShippingCompany = fulfillmentKey === 'delivery_main'
      ? 'مندوب خاص'
      : ((shippingCompany === 'أخرى' ? shippingCustom.trim() : shippingCompany) || null);
    const duplicateItemsPayload = buildDuplicateItemsPayload(cart);
    let approvedDuplicateRequestId: string | null = null;
    let duplicateApprovalMeta: { decided_by?: string | null; decided_at?: string | null; reason?: string | null } | null = null;

    setSubmitting(true);

    // Duplicate-order pre-check: if this attempt matches an existing order,
    // either (a) auto-use an already-approved dual-approval request, or
    // (b) surface a friendly dialog and BLOCK insertion until both approvers agree.
    try {
      const { data: dupData, error: dupErr } = await supabase.rpc('check_duplicate_order_attempt', {
        p_customer_id: selectedCustomer.id,
        p_customer_name: selectedCustomer.name,
        p_customer_phone: selectedCustomer.phone,
        p_delivery_address: deliveryAddress.trim() || selectedCustomer.address || undefined,
        p_fulfillment_type: fulfillmentType,
        p_items: duplicateItemsPayload as any,
        p_note: notes.trim() || undefined,
        p_shipping_company: effectiveShippingCompany || undefined,
        p_own_repeat_confirmed: !!opts.ownRepeatConfirmed,
      });
      if (!dupErr && dupData) {
        const d = dupData as unknown as (DuplicateCheckResponse & {
          is_double_submit?: boolean;
          is_own_repeat?: boolean;
          own_candidates?: OwnRepeatCandidate[];
        });
        const outcome = classifyDuplicateCheck(d, { ownRepeatConfirmed: opts.ownRepeatConfirmed });
        if (outcome === 'own_repeat') {
          // Same moderator already has an order for this phone this month / last 24h.
          // Confirm-only: she must accept before we save (no approval, no block).
          setOwnRepeatDialog({
            open: true,
            attemptId: d.attempt_id || undefined,
            candidates: d.own_candidates || [],
          });
          setSubmitting(false);
          return;
        }
        if (d.is_double_submit) {
          toast.error('لقد سجلتِ نفس الأوردر لهذا العميل خلال آخر دقيقتين. تم منع التسجيل المكرر بالخطأ.');
          setSubmitting(false);
          return;
        }

        if (d.is_duplicate) {
          const existing = d.existing_request;
          if (existing?.status === 'approved') {
            approvedDuplicateRequestId = existing.id;
            duplicateApprovalMeta = {
              decided_by: null,
              decided_at: existing.decided_at,
              reason: existing.reason,
            };
            toast.success('تم اعتماد هذا الطلب من التسويق والتنفيذي، جاري تسجيله الآن.');
          } else {
            setApprovalDialog({
              open: true,
              status: existing?.status === 'pending' ? 'pending'
                    : existing?.status === 'rejected' ? 'rejected' : 'idle',
              reason: existing?.reason || undefined,
              attemptId: d.attempt_id || undefined,
              requestId: existing?.id,
              candidates: d.candidates || [],
            });
            if (existing?.status === 'pending') {
              toast.message('هذا الطلب مكرر — طلب الاعتماد مرسل بالفعل وبانتظار موافقة م. آلاء حامد.');
            } else if (existing?.status === 'rejected') {
              toast.error('هذا الطلب مكرر وتم رفضه من الإدارة، لا يمكن تسجيله.');
            } else {
              toast.message('هذا الطلب مكرر ولن يتم تسجيله إلا بعد موافقة م. آلاء حامد.');
            }
            setSubmitting(false);
            return;
          }
        }
      }
    } catch (e) {
      // Non-fatal: fall back to server-side trigger enforcement below.
      console.warn('duplicate pre-check failed', e);
    }




    try {
      // Generate order number
      const { data: orderNumberData, error: orderNumberError } = await supabase
        .rpc('generate_order_number');

      if (orderNumberError) throw orderNumberError;

      // Resolve fulfillment source warehouse
      const isAgouza = fulfillmentKey.endsWith('_agouza');
      const sourceWh = isAgouza ? agouzaWh : mainWh;
      if (!sourceWh) {
        toast.error('تعذر تحديد المخزن المختار');
        setSubmitting(false);
        return;
      }

      // Upload deposit receipt (if required/provided) BEFORE inserting the order
      let depositReceiptPath: string | null = null;
      let depositReceiptName: string | null = null;
      if (depositReceiptFile && user?.id) {
        const ext = depositReceiptFile.name.split('.').pop() ?? 'bin';
        const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('order-deposit-receipts')
          .upload(path, depositReceiptFile, { contentType: depositReceiptFile.type, upsert: false });
        if (upErr) {
          toast.error('تعذّر رفع إيصال العربون', { description: upErr.message });
          setSubmitting(false);
          return;
        }
        depositReceiptPath = path;
        depositReceiptName = depositReceiptFile.name;
      }

      // Create order
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert({
          order_number: orderNumberData,
          customer_id: selectedCustomer.id,
          payment_method: paymentMethod,
          subtotal,
          discount,
          delivery_fee: offerDeliveryFee,
          total,
          notes: notes.trim() || null,
          delivery_address: deliveryAddress.trim() || selectedCustomer.address,
          created_by: user?.id,
          moderator: moderatorName,
          source: (source === 'أخرى' ? sourceCustom.trim() : source) || null,
          shipping_company: effectiveShippingCompany,
          shipping_bill_no: null,
          extra_charge: Number(extraCharge) || 0,
          extra_charge_reason: extraChargeReason.trim() || null,
          fulfillment_type: fulfillmentType,
          source_warehouse_id: sourceWh.id,
          deposit_receipt_url: depositReceiptPath,
          deposit_receipt_name: depositReceiptName,
          duplicate_approval_id: approvedDuplicateRequestId,
          is_duplicate_approved: !!approvedDuplicateRequestId,
          duplicate_approved_by: duplicateApprovalMeta?.decided_by || null,
          duplicate_approved_at: duplicateApprovalMeta?.decided_at || null,
          duplicate_approval_reason: duplicateApprovalMeta?.reason || null,
        })
        .select()
        .single();

      if (orderError) throw orderError;

      // Build raw rows. For "نصف كيلو" items we store quantity in actual kilograms
      // (e.g. 1 packet of نصف كيلو => quantity = 0.5) and unit_price = full-kg price,
      // so total_price = quantity × unit_price always reflects the real total.
      //
      // الدمج عند الحفظ لا يجمع منتجًا واحدًا من عرضين مختلفين. كل بوكس يحتفظ
      // باسمه وسعره. نص + نص من نفس المنتج وبنفس السعر وداخل نفس العرض (أو
      // بدون عرض) يظل سطرًا واحدًا بالكيلو.
      const rawRows = cart.map(item => {
        const isGift = !!item.isGift;
        const fullKgPrice = isGift ? 0 : (item.customPrice ?? item.product.price);
        const isHalf = !!item.isHalfKg;
        // item.quantity for half-kg lines = عدد عبوات نصف الكيلو
        const quantity = isHalf ? item.quantity * 0.5 : item.quantity;
        const unitPrice = fullKgPrice;
        return {
          order_id: order.id,
          product_id: item.product.id,
          product_name: item.product.name,
          quantity,
          unit_price: unitPrice,
          total_price: Math.round(unitPrice * quantity * 100) / 100,
          is_half_kg: isHalf,
          is_gift: isGift,
          offer_name: item.isOfferItem ? (item.offerBoxName || 'عرض') : null,
          offer_box_id: item.isOfferItem ? (item.offerBoxId || null) : null,
        };
      });

      const orderItems = mergeOrderItemRows(rawRows);

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(orderItems);

      if (itemsError) throw itemsError;

      // Persist box identity/count independently from product lines, which may
      // be merged or edited later.
      // العدد المحفوظ يؤخذ حصريًا من كمية البوكس التي اختارتها الموظفة، ولا
      // يُشتق أبدًا من مكونات البوكس أو الهدايا أو كميات المنتجات.
      const boxIdsInCart = Array.from(
        new Set(cart.filter(i => i.isOfferItem && i.offerBoxId).map(i => i.offerBoxId as string))
      );
      const offerInstanceRows = buildOfferInstanceRows(
        boxIdsInCart.map((offerBoxId) => {
          const cartName = cart.find((item) => item.isOfferItem && item.offerBoxId === offerBoxId)?.offerBoxName;
          return {
            offerBoxId,
            offerName: cartName || offerBoxes.find((box) => box.id === offerBoxId)?.name || 'عرض',
            quantity: Math.max(1, Number(offerInstanceCounts[offerBoxId] || 1)),
          };
        }),
      );

      if (offerInstanceRows.length > 0) {
        const { error: offersError } = await supabase.rpc('set_order_offer_instances', {
          p_order_id: order.id,
          p_instances: offerInstanceRows,
        });
        if (offersError) throw offersError;
      }

      // M4-B: Agouza-only reservation (no stock mutation here).
      // Affects ONLY orders whose source warehouse is Agouza. Other warehouses untouched.
      if (sourceWh.id === AGOUZA_WAREHOUSE_ID) {
        await reserveAgouzaForOrder(order.id);
      }

      // قطاع زودكس (غير حرج): فشله ما بيوقفش إنشاء الطلب
      if (zodexSector.id != null && (fulfillmentType === 'delivery' || fulfillmentType === 'pickup') && !effectiveShippingCompany) {
        try {
          await setOrderZodexSector(order.id, zodexSector.id, zodexSector.confirmed);
        } catch (e) {
          console.warn('zodex sector save failed', e);
        }
      }



      if (opts.ownRepeatAttemptId) {
        // Audit: moderator confirmed this is an intentional new order (non-fatal).
        try {
          await supabase.rpc('confirm_own_repeat_order_attempt', {
            p_attempt_id: opts.ownRepeatAttemptId,
            p_order_id: order.id,
          });
        } catch (e) {
          console.warn('own repeat confirm log failed', e);
        }
      }

      if (approvedDuplicateRequestId) {
        await supabase.rpc('mark_duplicate_order_approval_used', {
          p_id: approvedDuplicateRequestId,
          p_order_id: order.id,
        });
      }

      // Update customer stats
      await supabase
        .from('customers')
        .update({
          total_orders: (selectedCustomer as any).total_orders + 1,
          total_spent: (selectedCustomer as any).total_spent + total,
        })
        .eq('id', selectedCustomer.id);

      // Auto-create production/slaughter dispatch orders for any shortages
      try {
        const { data: short } = await supabase.rpc('request_production_for_order_shortages', { p_order_id: order.id });
        const shortLines = (short as any)?.shortage_lines || 0;
        if (shortLines > 0) {
          toast.success(`تم إنشاء الطلب ${orderNumberData} • تم تحويل ${shortLines} صنف ناقص لأمر إنتاج/ذبح تلقائياً`);
        } else {
          toast.success(`تم إنشاء الطلب رقم ${orderNumberData} بنجاح`);
        }
      } catch (e) {
        toast.success(`تم إنشاء الطلب رقم ${orderNumberData} بنجاح`);
      }
      navigate('/orders');
    } catch (error: any) {
      console.error('Error creating order:', error);
      const msg = String(error?.message || '');
      if (msg.includes('DUPLICATE_ORDER_REQUIRES_APPROVAL')) {
        // Fallback path — server trigger caught a duplicate we missed in pre-check.
        // Fetch candidates so the user sees a clean, friendly dialog (never DB error text).
        try {
          const { data: cData } = await supabase.rpc('find_duplicate_order_candidates', {
            p_customer_id: selectedCustomer.id,
            p_customer_name: selectedCustomer.name,
            p_customer_phone: selectedCustomer.phone,
            p_delivery_address: (deliveryAddress.trim() || selectedCustomer.address || null) as any,
            p_shipping_company: effectiveShippingCompany as any,
            p_fulfillment_type: fulfillmentType,
            p_items: duplicateItemsPayload as any,
          } as any);
          setApprovalDialog((prev) => ({
            ...prev,
            open: true,
            status: prev.status === 'pending' ? 'pending' : 'idle',
            candidates: (Array.isArray(cData) ? (cData as any as DuplicateCandidate[]) : []),
          }));
        } catch {
          setApprovalDialog((prev) => ({ ...prev, open: true, status: prev.status === 'pending' ? 'pending' : 'idle' }));
        }
        toast.message('هذا الطلب مكرر ولن يتم تسجيله إلا بعد موافقة م. آلاء حامد.');
      } else if (msg.includes('fulfillment_source_required')) {
        setCustomerErrors((p) => ({ ...p, fulfillment: true }));
        toast.error('مصدر تنفيذ الطلب مطلوب — حدّد استلام/توصيل والمنفذ قبل الحفظ');
      } else {
        toast.error('حدث خطأ أثناء إنشاء الطلب');
      }

    } finally {
      setSubmitting(false);
    }
  };

  // Custom display order grouped by category (exact DB names)
  const PRODUCT_ORDER = [
    // أولاً: اللحوم
    "لحم قطع", "موزة", "استيك", "قطعية الدبوس", "رول", "فراشة", "تربيانكو", "اسكالوب", "قطع كباب",
    // ثانياً: المصنعات
    "كفتة", "برجر", "سجق", "مفروم", "برجر جبنة", "حواوشي", "شاورما", "شيش", "كفتة الرز", "طرب", "ممبار",
    // ثالثاً: القطع الجانبية
    "كبدة", "رقاب", "قلب", "قوانص", "نخاع", "دهن",
    // رابعاً: اللحوم بالعظم
    "دبوس بالعظم 6 كيلو", "فخدة  بالعظم", "نعامة صندوق بالعظم",
  ];
  const HIDDEN_PRODUCTS = ["فرم نعام", "شغت نعام", "طرب تصنيع"];
  const normalizeName = (s: string) => (s || "").replace(/\s+/g, " ").trim();
  const orderIndexOf = (name: string) => {
    const n = normalizeName(name);
    const idx = PRODUCT_ORDER.findIndex((p) => normalizeName(p) === n);
    return idx === -1 ? 999 : idx;
  };

  const filteredProducts = products
    .filter(p => !HIDDEN_PRODUCTS.includes(normalizeName(p.name)))
    .filter(p => p.name.toLowerCase().includes(productSearch.toLowerCase()))
    .sort((a, b) => {
      const ai = orderIndexOf(a.name);
      const bi = orderIndexOf(b.name);
      if (ai !== bi) return ai - bi;
      return a.name.localeCompare(b.name, "ar");
    });

  const normalizedSearch = normalizePhone(customerSearch);
  const filteredCustomers = customers.filter(c =>
    c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
    (normalizedSearch && (c.phone.includes(normalizedSearch) || ((c as any).phone2 || '').includes(normalizedSearch))) ||
    c.phone.includes(customerSearch) ||
    ((c as any).phone2 || '').includes(customerSearch)
  );

  // كشف عميل موجود بنفس رقم الهاتف داخل فورم "عميل جديد"
  const existingCustomerMatch = useMemo(() => {
    const p1 = normalizePhone(newCustomerPhone);
    const p2 = normalizePhone(newCustomerPhone2);
    if (!p1 && !p2) return null;
    const match = customers.find(c => {
      if (editingCustomerId && c.id === editingCustomerId) return false;
      const cp1 = normalizePhone(c.phone || '');
      const cp2 = normalizePhone((c as any).phone2 || '');
      return (p1 && (cp1 === p1 || cp2 === p1)) || (p2 && (cp1 === p2 || cp2 === p2));
    });
    return match || null;
  }, [newCustomerPhone, newCustomerPhone2, customers, editingCustomerId]);

  const useExistingCustomer = () => {
    if (!existingCustomerMatch) return;
    setSelectedCustomer(existingCustomerMatch);
    setDeliveryAddress(existingCustomerMatch.address || '');
    setIsNewCustomerOpen(false);
    resetCustomerForm();
    toast.success(`تم اختيار العميل: ${existingCustomerMatch.name}`);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="max-w-5xl mx-auto w-full">
          <h1 className="text-3xl font-bold text-foreground text-right">إنشاء طلب جديد</h1>
        </div>

        <div className="max-w-5xl mx-auto space-y-4 pb-40">
          {/* Products Section */}
          <div className="space-y-4">
            {/* Customer Selection */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">1</span>
                  بيانات العميل
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-start gap-3">
                  <CustomerSearchField
                    value={customerSearch}
                    onChange={setCustomerSearch}
                    customers={customerSearch.trim() && !selectedCustomer ? filteredCustomers : []}
                    searching={searchingCustomers && !selectedCustomer}
                    onSelect={(customer) => {
                      setSelectedCustomer(customer);
                      setDeliveryAddress(customer.address || '');
                      setCustomerSearch('');
                    }}
                  />
                  <Button
                    variant={isNewCustomerOpen ? 'secondary' : 'outline'}
                    className="gap-2"
                    onClick={() => {
                      if (isNewCustomerOpen) {
                        setIsNewCustomerOpen(false);
                        resetCustomerForm();
                      } else {
                        resetCustomerForm();
                        setIsNewCustomerOpen(true);
                      }
                    }}
                  >
                    <Plus className="w-4 h-4" />
                    {isNewCustomerOpen ? 'إخفاء النموذج' : 'عميل جديد'}
                  </Button>
                </div>

                {isNewCustomerOpen && (
                  <div className="mt-4 rounded-lg border bg-muted/30 p-4 space-y-4 animate-in fade-in slide-in-from-top-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold">
                        {editingCustomerId ? 'تعديل بيانات العميل' : 'إضافة عميل جديد'}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {editingCustomerId ? 'قم بتحديث أي من بيانات العميل' : 'أدخل بيانات العميل ثم اضغط إضافة'}
                      </p>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2 md:col-span-2">
                        <Label>الاسم <span className="text-destructive">*</span></Label>
                        <Input
                          placeholder="اسم العميل"
                          value={newCustomerName}
                          onChange={(e) => { setNewCustomerName(e.target.value); setCustomerErrors(p => ({ ...p, name: false })); }}
                          className={errCls(customerErrors.name)}
                        />
                        {customerErrors.name && <p className="text-xs text-destructive">اسم العميل مطلوب</p>}
                      </div>
                      <div className="space-y-2">
                        <Label>رقم الهاتف <span className="text-destructive">*</span></Label>
                        <Input
                          placeholder="01xxxxxxxxx"
                          value={newCustomerPhone}
                          onChange={(e) => { setNewCustomerPhone(e.target.value); setCustomerErrors(p => ({ ...p, phone: false })); }}
                          {...phoneInputProps()}
                          className={`${phoneInputProps().className} ${errCls(customerErrors.phone)}`}
                        />
                        {customerErrors.phone && <p className="text-xs text-destructive">رقم الهاتف مطلوب</p>}
                      </div>

                      <div className="space-y-2">
                        <Label>رقم هاتف آخر (اختياري)</Label>
                        <Input
                          placeholder="01xxxxxxxxx"
                          value={newCustomerPhone2}
                          onChange={(e) => setNewCustomerPhone2(e.target.value)}
                          {...phoneInputProps()}
                        />
                      </div>
                      {existingCustomerMatch && (
                        <div className="md:col-span-2 rounded-lg border-2 border-amber-400 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-2 animate-in fade-in slide-in-from-top-2">
                          <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div className="space-y-1">
                              <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                                ⚠️ هذا الرقم مسجّل مسبقًا لعميل آخر
                              </p>
                              <p className="text-sm font-semibold">{existingCustomerMatch.name}</p>
                              <p className="text-xs text-muted-foreground" dir="ltr">
                                {existingCustomerMatch.phone}
                                {(existingCustomerMatch as any).phone2 ? ` / ${(existingCustomerMatch as any).phone2}` : ''}
                              </p>
                              {(existingCustomerMatch as any).address && (
                                <p className="text-xs text-muted-foreground">
                                  📍 {(existingCustomerMatch as any).address}
                                  {(existingCustomerMatch as any).city ? ` - ${(existingCustomerMatch as any).city}` : ''}
                                  {(existingCustomerMatch as any).governorate ? ` - ${(existingCustomerMatch as any).governorate}` : ''}
                                </p>
                              )}
                              {(existingCustomerMatch as any).source && (
                                <p className="text-xs text-muted-foreground">
                                  المصدر: {(existingCustomerMatch as any).source}
                                </p>
                              )}
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              variant="default"
                              onClick={useExistingCustomer}
                            >
                              استخدام هذا العميل
                            </Button>
                          </div>
                        </div>
                      )}

                      <div className="space-y-2 md:col-span-2">
                        <Label>العنوان <span className="text-destructive">*</span></Label>
                        <Input
                          placeholder="عنوان التوصيل"
                          value={newCustomerAddress}
                          onChange={(e) => { setNewCustomerAddress(e.target.value); setCustomerErrors(p => ({ ...p, address: false })); }}
                          className={errCls(customerErrors.address)}
                        />
                        {customerErrors.address && <p className="text-xs text-destructive">العنوان مطلوب</p>}
                      </div>
                      <div className="space-y-2">
                        <Label>المدينة <span className="text-destructive">*</span></Label>
                        <Input
                          placeholder="المدينة"
                          value={newCustomerCity}
                          onChange={(e) => { setNewCustomerCity(e.target.value); setCustomerErrors(p => ({ ...p, city: false })); }}
                          className={errCls(customerErrors.city)}
                        />
                        {customerErrors.city && <p className="text-xs text-destructive">المدينة مطلوبة</p>}
                      </div>
                      <div className="space-y-2">
                        <Label>المحافظة <span className="text-destructive">*</span></Label>
                        <GovernorateSelect
                          value={newCustomerGovernorate}
                          onChange={(v) => { setNewCustomerGovernorate(v); setCustomerErrors(p => ({ ...p, governorate: false })); }}
                          className={errCls(customerErrors.governorate)}
                        />
                        {customerErrors.governorate && <p className="text-xs text-destructive">المحافظة مطلوبة</p>}
                      </div>
                      <div className="space-y-2">
                        <Label>مصدر العميل <span className="text-destructive">*</span></Label>
                        <Select value={newCustomerSource} onValueChange={(v) => { setNewCustomerSource(v); setCustomerErrors(p => ({ ...p, source: false })); }}>
                          <SelectTrigger className={errCls(customerErrors.source)}><SelectValue placeholder="اختر المصدر" /></SelectTrigger>
                          <SelectContent>
                            {['فيسبوك','حملات فيسبوك','انستجرام','تيك توك','واتساب','حملات واتساب','تلجرام','ويب سايت','إعلان','تسويق','مكالمة','شركة الشحن','استلام من المقر','أخرى'].map(s => (
                              <SelectItem key={s} value={s}>{s}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {newCustomerSource === 'أخرى' && (
                          <Input placeholder="أدخل المصدر" value={newCustomerSourceCustom} onChange={(e) => { setNewCustomerSourceCustom(e.target.value); setCustomerErrors(p => ({ ...p, source: false })); }} className={errCls(customerErrors.source)} />
                        )}
                        {customerErrors.source && <p className="text-xs text-destructive">مصدر العميل مطلوب</p>}
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <Label>مصدر تنفيذ الطلب <span className="text-destructive">*</span></Label>
                        <Select value={fulfillmentKey} onValueChange={(v) => { setFulfillmentKey(v as any); setCustomerErrors(p => ({ ...p, fulfillment: false })); }}>
                          <SelectTrigger className={errCls(customerErrors.fulfillment)}><SelectValue placeholder="اختر من أين يستلم العميل" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pickup_agouza">استلام من مخزن العجوزة</SelectItem>
                            <SelectItem value="delivery_agouza">توصيل من منفذ العجوزة</SelectItem>
                            <SelectItem value="pickup_main">استلام من المخزن الرئيسى</SelectItem>
                            <SelectItem value="delivery_main">توصيل من المخزن الرئيسى</SelectItem>
                          </SelectContent>
                        </Select>
                        {customerErrors.fulfillment && <p className="text-xs text-destructive">مصدر تنفيذ الطلب مطلوب</p>}

                        <p className="text-xs text-muted-foreground">
                          سيتم خصم المخزون من المخزن المختار. لو الكمية غير كافية يدخل تلقائياً فى أمر إنتاج/ذبح.
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2 border-t">
                      <Button variant="outline" size="sm" onClick={() => { setIsNewCustomerOpen(false); resetCustomerForm(); }}>
                        إلغاء
                      </Button>
                      <Button size="sm" onClick={handleAddCustomer}>
                        {editingCustomerId ? 'حفظ التعديلات' : 'إضافة العميل'}
                      </Button>
                    </div>
                  </div>
                )}

                {selectedCustomer && (
                  <div className="mt-3 p-3 bg-muted/50 rounded-lg flex items-center justify-between gap-2 flex-wrap">
                    <div className="min-w-0">
                      <p className="font-medium">{selectedCustomer.name}</p>
                      <p className="text-sm text-muted-foreground" dir="ltr" style={{ unicodeBidi: "isolate" }}>
                        {selectedCustomer.phone}
                        {(selectedCustomer as any).phone2 ? ` / ${(selectedCustomer as any).phone2}` : ''}
                      </p>
                      {((selectedCustomer as any).address || (selectedCustomer as any).governorate) && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {[(selectedCustomer as any).governorate, (selectedCustomer as any).city, (selectedCustomer as any).address].filter(Boolean).join(' - ')}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1"
                        onClick={() => openEditCustomer(selectedCustomer)}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        تعديل
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedCustomer(null)}
                      >
                        تغيير
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Products & Offers */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">2</span>
                  العروض والمنتجات
                </CardTitle>
              </CardHeader>
              <CardContent>
                {pageShellLoading && (
                  <div className="space-y-3 mb-4">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-24 w-full" />
                  </div>
                )}
                {(productsError || offersError || warehousesError || inventoryError || offerContentsError) && (
                  <div className="mb-4 space-y-1 rounded-lg border border-amber-200 bg-amber-50/70 dark:bg-amber-950/20 p-3 text-xs text-amber-800 dark:text-amber-300">
                    {productsError && <p>المنتجات: {productsError}</p>}
                    {offersError && <p>العروض: {offersError}</p>}
                    {warehousesError && <p>المخازن: {warehousesError}</p>}
                    {inventoryError && <p>المخزون: {inventoryError}</p>}
                    {offerContentsError && <p>محتويات البوكسات: {offerContentsError}</p>}
                  </div>
                )}
                {/* Offers block (always visible) */}
                <div className="mb-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <Badge variant="outline">العروض: {offersLoading ? 'جاري التحميل' : `${offerBoxes.length} عرض`}</Badge>
                  <Badge variant="outline">محتويات البوكسات: {offerContentsLoading ? 'جاري التحميل' : 'محمّلة'}</Badge>
                </div>
                {offersLoading && offerBoxes.length === 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {Array.from({ length: 3 }).map((_, index) => (
                      <Skeleton key={index} className="h-32 w-full" />
                    ))}
                  </div>
                ) : offerBoxes.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Gift className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>لا توجد عروض متاحة حالياً</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {offerBoxes.map((offer) => (
                      <div
                        key={offer.id}
                        className="p-4 border rounded-xl text-right hover:border-primary hover:shadow-md transition-all bg-card flex flex-col"
                      >
                        <div className="flex items-start gap-3 mb-2">
                          <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 shrink-0">
                            <Gift className="w-5 h-5 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-base truncate">{offer.name}</p>
                            {offer.description && (
                              <p className="text-xs text-muted-foreground line-clamp-1">{offer.description}</p>
                            )}
                          </div>
                        </div>
                        {offerContentsById[offer.id]?.length ? (
                          <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
                            {offerContentsById[offer.id].join(' + ')}
                          </p>
                        ) : null}
                        <Button
                          size="sm"
                          className="w-full mt-auto gap-1"
                          onClick={() => openOfferPreview(offer)}
                        >
                          <Plus className="w-4 h-4" />
                          إضافة
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Individual products (collapsible) */}
                <Collapsible open={showIndividualProducts} onOpenChange={setShowIndividualProducts} className="mt-4">
                  <CollapsibleTrigger asChild>
                    <Button variant="outline" className="w-full gap-2">
                      <Package className="w-4 h-4" />
                      {showIndividualProducts ? 'إخفاء المنتجات الفردية' : 'إضافة منتج فردي'}
                      {showIndividualProducts ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="mt-4">

                    <div className="mb-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <Badge variant="outline">المنتجات: {productsLoading ? 'جاري التحميل' : `${products.length} عنصر`}</Badge>
                      <Badge variant="outline">المخازن: {warehousesLoading ? 'جاري التحميل' : `${warehousesList.length} مخزن`}</Badge>
                      <Badge variant="outline">المخزون: {inventoryLoading ? 'جاري التحميل' : 'محمّل'}</Badge>
                    </div>
                    <div className="relative mb-4">
                      <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        placeholder="بحث عن منتج..."
                        className="pr-10"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        disabled={productsLoading && products.length === 0}
                      />
                    </div>

                    {productsLoading && products.length === 0 ? (
                      <div className="space-y-3">
                        {Array.from({ length: 6 }).map((_, index) => (
                          <Skeleton key={index} className="h-16 w-full" />
                        ))}
                      </div>
                    ) : (
                      <>
                    {/* Desktop/tablet table view */}
                    <div className="hidden md:block border rounded-lg overflow-x-auto">
                      <table className="w-full min-w-[640px] text-right text-sm">
                        <thead className="bg-muted/60 text-xs">
                          <tr>
                            <th className="p-2 font-semibold">المنتج</th>
                            <th className="p-2 font-semibold whitespace-nowrap">السعر</th>
                            <th className="p-2 font-semibold whitespace-nowrap">المتاح</th>
                            <th className="p-2 font-semibold w-[180px]">إضافة</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredProducts.map((product) => {
                            const fixedKg = fixedWeightOf(product);
                        const kg = isKgUnit(product.unit) && !fixedKg;
                            return (
                              <tr key={product.id} className="border-t hover:bg-muted/30 transition-colors">
                                <td className="p-2 align-middle">
                                  <span
                                    className="font-bold text-base text-green-600 dark:text-green-400 break-words"
                                    title={product.name}
                                  >
                                    {product.name}
                                  </span>
                                </td>
                                <td className="p-2 align-middle whitespace-nowrap text-primary font-bold">
                                  {product.price.toLocaleString()} ج.م / {product.unit}
                                </td>
                                <td className="p-2 align-middle">
                                  <div className="flex flex-col gap-1">
                                    <Badge variant={(agouzaStock[product.id] ?? 0) <= 0 ? 'destructive' : 'outline'} className="text-[10px] whitespace-nowrap">
                                      العجوزة: {agouzaStock[product.id] ?? 0}
                                    </Badge>
                                    <Badge variant={(mainStock[product.id] ?? 0) <= 0 ? 'destructive' : 'outline'} className="text-[10px] whitespace-nowrap">
                                      الرئيسي: {mainStock[product.id] ?? 0}
                                    </Badge>
                                  </div>
                                </td>
                                <td className="p-2 align-middle">
                                  {fixedKg ? (
                                <div className="flex flex-col gap-1.5" data-testid="fixed-weight-add">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-9 text-xs"
                                    onClick={() => addToCart(product)}
                                    title="قطعة كاملة بوزن ثابت لا تُجزَّأ ولا تُزاد"
                                  >
                                    <Plus className="w-3 h-3 ml-1" />
                                    قطعة كاملة {fixedWeightLabel(fixedKg)}
                                  </Button>
                                  <span className="text-[10px] text-muted-foreground">وزن ثابت — لا تقسيم ولا زيادة</span>
                                </div>
                              ) : kg ? (
                                    <div className="flex flex-col gap-1.5">
                                      <div className="grid grid-cols-2 gap-1.5">
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="h-8 text-xs"
                                          onClick={() => addToCart(product)}
                                        >
                                          <Plus className="w-3 h-3 ml-1" />
                                          كيلو
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="secondary"
                                          className="h-8 text-xs"
                                          onClick={() => addToCart(product, undefined, false, true)}
                                          title="2 = 1 كيلو"
                                        >
                                          <Plus className="w-3 h-3 ml-1" />
                                          ½ كيلو
                                        </Button>
                                      </div>
                                      <div className="flex gap-1.5">
                                        <Input
                                          type="number"
                                          min="0"
                                          step="0.5"
                                          inputMode="decimal"
                                          placeholder="عدد الكيلو"
                                          className="h-8 text-xs flex-1"
                                          value={customQty[product.id] ?? ''}
                                          onChange={(e) => setCustomQty(s => ({ ...s, [product.id]: e.target.value }))}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              e.preventDefault();
                                              addCustomKgToCart(product, parseFloat(customQty[product.id] || '0'));
                                            }
                                          }}
                                        />
                                        <Button
                                          size="sm"
                                          variant="default"
                                          className="h-8 text-xs px-2"
                                          onClick={() => addCustomKgToCart(product, parseFloat(customQty[product.id] || '0'))}
                                          title="إضافة كمية مخصصة"
                                        >
                                          <Plus className="w-3 h-3" />
                                        </Button>
                                      </div>
                                      <div className="grid grid-cols-2 gap-1.5">
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="h-8 text-xs border-emerald-500 text-emerald-700 hover:bg-emerald-50"
                                          onClick={() => addGiftToCart(product)}
                                          title="إضافة كيلو كهدية مجانية"
                                        >
                                          <Gift className="w-3 h-3 ml-1" />
                                          هدية كيلو
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="h-8 text-xs border-emerald-500 text-emerald-700 hover:bg-emerald-50"
                                          onClick={() => addGiftToCart(product, true)}
                                          title="إضافة نصف كيلو كهدية مجانية"
                                        >
                                          <Gift className="w-3 h-3 ml-1" />
                                          هدية ½
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="flex flex-col gap-1.5">
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-8 text-xs w-full"
                                        onClick={() => addToCart(product)}
                                      >
                                        <Plus className="w-3 h-3 ml-1" />
                                        إضافة
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-8 text-xs w-full border-emerald-500 text-emerald-700 hover:bg-emerald-50"
                                        onClick={() => addGiftToCart(product)}
                                        title="إضافة كهدية مجانية"
                                      >
                                        <Gift className="w-3 h-3 ml-1" />
                                        هدية
                                      </Button>
                                    </div>
                                  )}

                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile card view */}
                    <div className="md:hidden space-y-2">
                      {filteredProducts.map((product) => {
                        const fixedKg = fixedWeightOf(product);
                        const kg = isKgUnit(product.unit) && !fixedKg;
                        return (
                          <div
                            key={product.id}
                            className="border rounded-lg p-3 bg-card hover:bg-muted/30 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <span className="font-bold text-base text-green-600 dark:text-green-400 break-words flex-1">
                                {product.name}
                              </span>
                              <div className="flex flex-col items-end gap-1 shrink-0">
                                <Badge variant={(agouzaStock[product.id] ?? 0) <= 0 ? 'destructive' : 'outline'} className="text-[10px] whitespace-nowrap">
                                  العجوزة: {agouzaStock[product.id] ?? 0}
                                </Badge>
                                <Badge variant={(mainStock[product.id] ?? 0) <= 0 ? 'destructive' : 'outline'} className="text-[10px] whitespace-nowrap">
                                  الرئيسي: {mainStock[product.id] ?? 0}
                                </Badge>
                              </div>
                            </div>
                            <div className="text-primary font-bold text-sm mb-2">
                              {product.price.toLocaleString()} ج.م / {product.unit}
                            </div>
                            {fixedKg ? (
                                <div className="flex flex-col gap-1.5" data-testid="fixed-weight-add">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-9 text-xs"
                                    onClick={() => addToCart(product)}
                                    title="قطعة كاملة بوزن ثابت لا تُجزَّأ ولا تُزاد"
                                  >
                                    <Plus className="w-3 h-3 ml-1" />
                                    قطعة كاملة {fixedWeightLabel(fixedKg)}
                                  </Button>
                                  <span className="text-[10px] text-muted-foreground">وزن ثابت — لا تقسيم ولا زيادة</span>
                                </div>
                              ) : kg ? (
                              <div className="flex flex-col gap-1.5">
                                <div className="grid grid-cols-2 gap-1.5">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-9 text-xs"
                                    onClick={() => addToCart(product)}
                                  >
                                    <Plus className="w-3 h-3 ml-1" />
                                    كيلو
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    className="h-9 text-xs"
                                    onClick={() => addToCart(product, undefined, false, true)}
                                    title="2 = 1 كيلو"
                                  >
                                    <Plus className="w-3 h-3 ml-1" />
                                    ½ كيلو
                                  </Button>
                                </div>
                                <div className="flex gap-1.5">
                                  <Input
                                    type="number"
                                    min="0"
                                    step="0.5"
                                    inputMode="decimal"
                                    placeholder="عدد الكيلو"
                                    className="h-9 text-xs flex-1"
                                    value={customQty[product.id] ?? ''}
                                    onChange={(e) => setCustomQty(s => ({ ...s, [product.id]: e.target.value }))}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        addCustomKgToCart(product, parseFloat(customQty[product.id] || '0'));
                                      }
                                    }}
                                  />
                                  <Button
                                    size="sm"
                                    variant="default"
                                    className="h-9 text-xs px-3"
                                    onClick={() => addCustomKgToCart(product, parseFloat(customQty[product.id] || '0'))}
                                  >
                                    <Plus className="w-3 h-3" />
                                  </Button>
                                </div>
                                <div className="grid grid-cols-2 gap-1.5">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-9 text-xs border-emerald-500 text-emerald-700 hover:bg-emerald-50"
                                    onClick={() => addGiftToCart(product)}
                                    title="إضافة كيلو كهدية مجانية"
                                  >
                                    <Gift className="w-3 h-3 ml-1" />
                                    هدية كيلو
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-9 text-xs border-emerald-500 text-emerald-700 hover:bg-emerald-50"
                                    onClick={() => addGiftToCart(product, true)}
                                    title="إضافة نصف كيلو كهدية مجانية"
                                  >
                                    <Gift className="w-3 h-3 ml-1" />
                                    هدية ½
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-9 text-xs w-full"
                                  onClick={() => addToCart(product)}
                                >
                                  <Plus className="w-3 h-3 ml-1" />
                                  إضافة
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-9 text-xs w-full border-emerald-500 text-emerald-700 hover:bg-emerald-50"
                                  onClick={() => addGiftToCart(product)}
                                  title="إضافة كهدية مجانية"
                                >
                                  <Gift className="w-3 h-3 ml-1" />
                                  هدية
                                </Button>
                              </div>
                            )}

                          </div>
                        );
                      })}
                    </div>
                      </>
                    )}
                  </CollapsibleContent>
                </Collapsible>

              </CardContent>
            </Card>
          </div>

          {/* Cart Section */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">3</span>
                  سلة الطلب
                  {cart.length > 0 && (
                    <Badge>{cart.length}</Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {cart.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">
                    السلة فارغة
                  </p>
                ) : (
                  <>
                    {Object.keys(offerInstanceCounts).length > 0 && (
                      <div className="rounded-lg border border-green-200 bg-green-50/60 dark:bg-green-950/20 p-2 space-y-2">
                        <p className="text-xs font-medium text-green-800 dark:text-green-300">العروض المختارة (الشحن داخل سعر البوكس)</p>
                        {Object.entries(offerInstanceCounts).map(([boxId, count]) => {
                          const box = offerBoxes.find(b => b.id === boxId);
                          const isExpanded = !!expandedOfferBoxes[boxId];
                          return (
                            <div key={boxId} className="rounded-md bg-background/60 border border-green-200/60 p-2">
                              <div className="flex items-center justify-between gap-2 text-sm">
                                <span className="truncate font-medium">{box?.name || 'عرض'}</span>
                                <div className="flex items-center gap-1">
                                  <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs"
                                    onClick={() => setExpandedOfferBoxes(s => ({ ...s, [boxId]: !s[boxId] }))}>
                                    {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                    {isExpanded ? 'إخفاء' : 'عرض المحتويات'}
                                  </Button>
                                  <Button variant="outline" size="icon" className="h-7 w-7"
                                    onClick={() => decrementOfferInstance(boxId)}>
                                    <Minus className="w-3 h-3" />
                                  </Button>
                                  <span className="w-8 text-center font-medium">×{count}</span>
                                  <Button variant="outline" size="icon" className="h-7 w-7"
                                    title="إضافة نسخة تانية"
                                    onClick={() => addAnotherCopyFromCart(boxId)}>
                                    <Plus className="w-3 h-3" />
                                  </Button>
                                </div>
                              </div>
                              {!isExpanded && offerCartSummaryById[boxId]?.length ? (
                                <p className="mt-1 text-[11px] text-muted-foreground truncate">
                                  {offerCartSummaryById[boxId].join(' + ')}
                                </p>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <div className="space-y-3 max-h-96 overflow-auto">
                      {cart.filter((item) => !item.isOfferItem || !item.offerBoxId || expandedOfferBoxes[item.offerBoxId]).map((item) => {
                        const fullKgPrice = item.isGift ? 0 : (item.customPrice ?? item.product.price);
                        const halfPacketPrice = fullKgPrice * 0.5; // سعر العبوة (نص كيلو)
                        const kgEquivalent = item.isHalfKg
                          ? item.quantity * 0.5
                          : (isKgUnit(item.product.unit) ? item.quantity : null);
                        const lineTotal = item.isHalfKg
                          ? halfPacketPrice * item.quantity
                          : fullKgPrice * item.quantity;
                        return (
                        <div
                          key={item.cartItemId}
                          className={`p-3 rounded-lg ${
                            item.isGift
                              ? 'bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-300'
                              : item.isOfferItem ? 'bg-green-50 dark:bg-green-950/20 border border-green-200' : 'bg-muted/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-medium text-sm truncate text-primary">{item.product.name}</p>
                                {!inventoryLoading && !inventoryError && isZeroStock(item.product.id) && (
                                  <Badge variant="destructive" className="text-xs" title="الرصيد المتاح صفر — الأوردر هيتسجل لكن البضاعة مش موجودة في المخزن">
                                    رصيد صفر
                                  </Badge>
                                )}
                                {item.isGift && (
                                  <Badge variant="secondary" className="text-xs bg-emerald-100 text-emerald-700">
                                    <Gift className="w-3 h-3 ml-1" /> هدية مجانية
                                  </Badge>
                                )}
                                {item.isOfferItem && (
                                  <Badge variant="secondary" className="text-xs bg-green-100 text-green-700">
                                    {item.offerBoxName ? `عرض: ${item.offerBoxName}` : 'عرض'}
                                  </Badge>
                                )}
                                {item.isHalfKg && (
                                  <Badge variant="secondary" className="text-xs">نصف كيلو</Badge>
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground">
                                {item.isGift ? (
                                  <span className="font-semibold text-emerald-700">
                                    مجاني — {item.quantity} {item.isHalfKg ? '× نص كيلو' : ''}
                                  </span>
                                ) : item.isHalfKg ? (
                                  <>
                                    <span className="text-primary font-medium">{kgEquivalent} كجم</span>
                                    <span className="mr-2">({item.quantity} × نص كيلو)</span>
                                    <span className="mr-2">— {halfPacketPrice.toLocaleString()} ج.م / عبوة</span>
                                    <span className="mr-2 font-semibold">= {lineTotal.toLocaleString()} ج.م</span>
                                  </>
                                ) : (
                                  <>
                                    {fullKgPrice.toLocaleString()} × {item.quantity}
                                    {kgEquivalent !== null && (
                                      <span className="mr-2 text-primary">= {kgEquivalent} كجم</span>
                                    )}
                                  </>
                                )}
                              </p>
                              {fixedWeightOf(item.product) ? (
                                <p className="mt-0.5 text-xs text-amber-700" data-testid="fixed-weight-note">
                                  قطعة كاملة وزنها ثابت {fixedWeightLabel(fixedWeightOf(item.product)!)} — {fixedPieces(item.quantity, fixedWeightOf(item.product)!)} قطعة (لا تقسيم ولا زيادة)
                                </p>
                              ) : null}
                              {item.isOfferItem && item.offerBoxId && offerCartSummaryById[item.offerBoxId]?.length ? (
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {offerCartSummaryById[item.offerBoxId].join(' + ')}
                                </p>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-1">
                              {!item.isOfferItem && (
                                <Button
                                  variant={item.isGift ? 'default' : 'ghost'}
                                  size="icon"
                                  className={`h-7 w-7 ${item.isGift ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'text-emerald-700'}`}
                                  title={item.isGift ? 'إلغاء الهدية المجانية' : 'تحويل الصنف إلى هدية مجانية'}
                                  onClick={() => toggleCartGift(item.cartItemId)}
                                >
                                  <Gift className="w-3 h-3" />
                                </Button>
                              )}
                              <Button variant="outline" size="icon" className="h-7 w-7"
                                onClick={() => updateQuantityById(item.cartItemId, -1)}>
                                <Minus className="w-3 h-3" />
                              </Button>
                              <span className="min-w-8 text-center font-medium">{item.quantity}</span>
                              <Button variant="outline" size="icon" className="h-7 w-7"
                                onClick={() => updateQuantityById(item.cartItemId, 1)}>
                                <Plus className="w-3 h-3" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                                onClick={() => removeFromCartById(item.cartItemId)}>
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            </div>
                          </div>
                          {item.isOfferItem && (
                            <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-green-200">
                              <div>
                                <Label className="text-xs">السعر</Label>
                                <Input
                                  type="number"
                                  className="h-8 text-sm"
                                  placeholder="0"
                                  value={(() => { const v = item.customPrice ?? item.product.price; return Number(v) === 0 ? "" : v; })()}
                                  onChange={(e) => updateCartItem(item.cartItemId, { customPrice: e.target.value === "" ? 0 : Number(e.target.value) })}
                                />

                              </div>
                              <div>
                                <Label className="text-xs">تبديل المنتج</Label>
                                <Select value={item.product.id} onValueChange={(v) => swapCartProduct(item.cartItemId, v)}>
                                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    {products.map(p => (
                                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                          )}
                        </div>
                        );
                      })}
                    </div>

                    {isSalesModerator && requiresDepositReceipt && (
                      <div className="space-y-2 rounded-lg border-2 border-orange-400 dark:border-orange-700 bg-orange-50/60 dark:bg-orange-950/30 p-3">
                        <Label className="flex items-center gap-1 font-semibold text-orange-900 dark:text-orange-200">
                          إيصال تحويل العربون <span className="text-xs text-muted-foreground">(اختياري)</span>
                        </Label>
                        <p className="text-xs text-orange-800 dark:text-orange-300">
                          يمكنك رفع صورة إيصال تحويل العربون إن وُجد (غير إلزامي).
                        </p>
                        <Input
                          type="file"
                          accept="image/*,application/pdf"
                          onChange={(e) => {
                            const f = e.target.files?.[0] ?? null;
                            if (f && f.size > 10 * 1024 * 1024) {
                              toast.error('حجم الملف يجب ألا يتجاوز 10 ميجابايت');
                              return;
                            }
                            setDepositReceiptFile(f);
                          }}
                        />
                        {depositReceiptFile && (
                          <div className="flex items-center justify-between p-2 rounded-md bg-background/60 text-xs">
                            <span className="truncate">{depositReceiptFile.name} ({(depositReceiptFile.size / 1024).toFixed(0)} KB)</span>
                            <Button type="button" variant="ghost" size="sm" onClick={() => setDepositReceiptFile(null)}>
                              إزالة
                            </Button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Delivery Address */}
                    <div className="space-y-2">
                      <Label>عنوان التوصيل</Label>
                      <Textarea
                        placeholder="عنوان التوصيل..."
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        rows={2}
                      />
                    </div>

                    {/* Payment & Shipping */}
                    <div className="pt-2 border-t">
                      <h3 className="text-lg font-semibold flex items-center gap-2 mb-3">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">4</span>
                        الدفع والشحن
                      </h3>
                    </div>
                    <div className="space-y-2">
                      <Label>طريقة الدفع</Label>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant={paymentMethod === 'cash' ? 'default' : 'outline'}
                          className="gap-2"
                          onClick={() => setPaymentMethod('cash')}
                        >
                          <Banknote className="w-4 h-4" />
                          نقدي
                        </Button>
                        <Button
                          type="button"
                          variant={paymentMethod === 'online' ? 'default' : 'outline'}
                          className="gap-2"
                          onClick={() => setPaymentMethod('online')}
                        >
                          <CreditCard className="w-4 h-4" />
                          إلكتروني
                        </Button>
                      </div>
                    </div>

                    {/* Fees */}
                    <div className="grid gap-3 grid-cols-2">
                      {!hasOfferInCart && (
                        <div className="space-y-2">
                          <Label>الشحن</Label>
                          <Input
                            type="number"
                            min={0}
                            step="0.01"
                            placeholder="0"
                            value={Number(deliveryFee) === 0 ? "" : deliveryFee}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setDeliveryFeeTouched(true);
                              setDeliveryFee(raw === "" ? 0 : Math.max(0, Number(raw) || 0));
                            }}
                          />
                          <p className="text-xs text-muted-foreground">
                            يُضاف على إجمالي الطلب. اتركه فارغًا (0) إذا كان الشحن مجانيًا أو الطلب استلام.
                          </p>
                        </div>
                      )}
                      {hasOfferInCart && (
                        <div className="space-y-2">
                          <Label>الشحن المضمّن في سعر البوكس</Label>
                          <div className="flex gap-2">
                            <Input
                              type="number"
                              placeholder={offerShippingTotal > 0 ? String(offerShippingTotal) : "0"}
                              min={offerShippingTotal > 0 ? 0.01 : 0}
                              value={Number(deliveryFee) === 0 ? "" : deliveryFee}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === "" || !(Number(raw) > 0)) {
                                  if (offerShippingTotal > 0) {
                                    setDeliveryFee(offerShippingTotal);
                                    return;
                                  }
                                  setDeliveryFeeTouched(true);
                                  setDeliveryFee(0);
                                  return;
                                }
                                setDeliveryFeeTouched(true);
                                setDeliveryFee(Number(raw));
                              }}
                            />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            العرض يشمل رسوم الشحن، ولا تُمسَح حتى لو كان الطلب استلامًا. يمكن تعديل القيمة طالما بقيت أكبر من صفر.
                          </p>
                        </div>
                      )}
                      <div className="space-y-2">
                        <Label>الخصم</Label>
                        <Input
                          type="number"
                          placeholder="0"
                          value={Number(discount) === 0 ? "" : discount}
                          onChange={(e) => setDiscount(e.target.value === "" ? 0 : Number(e.target.value))}
                        />
                    </div>

                    {/* Extra charge */}
                    <div className="space-y-2 rounded-lg border border-dashed border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 p-3">
                      <div className="space-y-3">
                        <div className="space-y-2">
                          <Label>سعر إضافي</Label>
                          <Input
                            type="number"
                            min={0}
                            step="0.01"
                            placeholder="0"
                            value={Number(extraCharge) === 0 ? "" : extraCharge}
                            onChange={(e) => setExtraCharge(e.target.value === "" ? 0 : Number(e.target.value))}
                            className="w-full text-base h-11"
                          />

                        </div>
                        <div className="space-y-2">
                          <Label>سبب السعر الإضافي</Label>
                          <Textarea
                            placeholder="مثال: تشفيه الدبوس"
                            value={extraChargeReason}
                            onChange={(e) => setExtraChargeReason(e.target.value)}
                            rows={3}
                            className="w-full text-base"
                          />
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        يُضاف هذا المبلغ إلى إجمالي الطلب مع توضيح السبب.
                      </p>
                    </div>
                    </div>

                    {/* Source */}
                    <div className="space-y-2">
                      <Label>مصدر العميل</Label>
                      <Select value={source} onValueChange={setSource}>
                        <SelectTrigger><SelectValue placeholder="اختر المصدر" /></SelectTrigger>
                        <SelectContent>
                          {['فيسبوك','حملات فيسبوك','انستجرام','تيك توك','واتساب','حملات واتساب','تلجرام','ويب سايت','إعلان','تسويق','مكالمة','شركة الشحن','استلام من المقر','أخرى'].map(s => (
                            <SelectItem key={s} value={s}>{s}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {source === 'أخرى' && (
                        <Input placeholder="أدخل المصدر" value={sourceCustom} onChange={(e) => setSourceCustom(e.target.value)} />
                      )}
                    </div>

                    {/* Fulfillment Source — مصدر تنفيذ الطلب */}
                    <div className="space-y-2">
                      <Label>مصدر تنفيذ الطلب <span className="text-destructive">*</span></Label>
                      <Select value={fulfillmentKey} onValueChange={(v) => setFulfillmentKey(v as any)}>
                        <SelectTrigger><SelectValue placeholder="اختر من أين يستلم العميل" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pickup_agouza">استلام من مخزن العجوزة</SelectItem>
                          <SelectItem value="delivery_agouza">توصيل من منفذ العجوزة</SelectItem>
                          <SelectItem value="pickup_main">استلام من المخزن الرئيسى</SelectItem>
                          <SelectItem value="delivery_main">توصيل من المخزن الرئيسى</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        سيتم خصم المخزون من المخزن المختار. لو الكمية غير كافية يدخل تلقائياً فى أمر إنتاج/ذبح.
                      </p>
                    </div>

                    {isZodexBound && selectedCustomer && (
                      <ZodexSectorField
                        gov={(selectedCustomer as any).governorate}
                        city={(selectedCustomer as any).city}
                        address={deliveryAddress.trim() || (selectedCustomer as any).address}
                        resetKey={selectedCustomer.id}
                        value={zodexSector}
                        onChange={setZodexSector}
                      />
                    )}

                    {/* Notes */}
                    <div className="space-y-2">
                      <Label>ملاحظات</Label>
                      <Textarea
                        placeholder="ملاحظات إضافية..."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        rows={2}
                      />
                    </div>


                    {/* Totals */}
                    <div className="border-t pt-4 space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">المجموع الفرعي</span>
                        <span>{subtotal.toLocaleString()} ج.م</span>
                      </div>
                      {(hasOfferInCart || offerDeliveryFee > 0) && (
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">{hasOfferInCart ? "الشحن المضمّن" : "الشحن"}</span>
                          <span>{deliveryFee.toLocaleString()} ج.م</span>
                        </div>
                      )}
                      {totalKg > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">إجمالي الوزن</span>
                          <span className="font-medium text-primary">{totalKg.toLocaleString()} كجم</span>
                        </div>
                      )}
                      {discount > 0 && (
                        <div className="flex justify-between text-sm text-green-600">
                          <span>الخصم</span>
                          <span>- {discount.toLocaleString()} ج.م</span>
                        </div>
                      )}
                      {Number(extraCharge) > 0 && (
                        <div className="flex justify-between text-sm text-amber-700 dark:text-amber-400">
                          <span>سعر إضافي{extraChargeReason ? ` (${extraChargeReason})` : ''}</span>
                          <span>+ {Number(extraCharge).toLocaleString()} ج.م</span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-lg border-t pt-2">
                        <span>الإجمالي</span>
                        <span className="text-primary">{total.toLocaleString()} ج.م</span>
                      </div>
                    </div>


                    {!selectedCustomer && (
                      <p className="text-sm text-amber-600 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-md p-2 text-center">
                        يرجى اختيار العميل أولاً لتفعيل زر تأكيد الطلب
                      </p>
                    )}
                    <Button
                      className="w-full gap-2"
                      size="lg"
                      onClick={() => handleSubmitOrder()}
                      disabled={submitting || !selectedCustomer}
                    >
                      {submitting ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-primary-foreground"></div>
                      ) : (
                        <>
                          <ShoppingCart className="w-4 h-4" />
                          تأكيد الطلب
                        </>
                      )}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Sticky bottom summary bar */}
      {cart.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-40 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 shadow-[0_-4px_20px_-4px_rgba(0,0,0,0.15)]" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <div className="max-w-5xl mx-auto p-3 flex items-center gap-3 flex-wrap justify-between">
            <div className="flex items-center gap-4 flex-wrap text-sm">
              <div className="flex flex-col">
                <span className="text-xs text-muted-foreground">المنتجات</span>
                <span className="font-medium">{subtotal.toLocaleString()} ج.م</span>
              </div>
              {(hasOfferInCart || offerDeliveryFee > 0) && (
                <div className="flex flex-col">
                  <span className="text-xs text-muted-foreground">الشحن</span>
                  <span className="font-medium">{deliveryFee.toLocaleString()}</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex flex-col">
                  <span className="text-xs text-muted-foreground">خصم</span>
                  <span className="font-medium text-green-600">- {discount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex flex-col">
                <span className="text-xs text-muted-foreground">الإجمالي</span>
                <span className="font-bold text-lg text-primary">{total.toLocaleString()} ج.م</span>
              </div>
            </div>
            <Button
              size="lg"
              className="gap-2 min-w-[180px]"
              onClick={() => handleSubmitOrder()}
              disabled={submitting || !selectedCustomer}
            >
              {submitting ? (
                <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-primary-foreground"></div>
              ) : (
                <>
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary-foreground/20 text-primary-foreground text-[10px] font-bold">5</span>
                  {!selectedCustomer ? 'اختر عميلاً أولاً' : 'إنشاء الطلب'}
                </>
              )}
            </Button>
          </div>
        </div>
      )}


      {/* Offer Preview Dialog */}
      <Dialog open={!!offerPreview} onOpenChange={(o) => !o && setOfferPreview(null)}>
        <DialogContent dir="rtl" className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gift className="w-5 h-5 text-primary" />
              تفاصيل العرض: {offerPreview?.box.name}
            </DialogTitle>
            {offerPreview?.box.description && (
              <DialogDescription>{offerPreview.box.description}</DialogDescription>
            )}
          </DialogHeader>
          {offerPreview && (
            <div className="space-y-3 max-h-[60vh] overflow-auto">
              <p className="text-sm text-muted-foreground">
                يمكنك تعديل المنتج أو السعر أو الكمية قبل إضافة العرض للسلة.
              </p>
              {offerPreview.items.map(it => {
                const lineTotal = it.is_gift ? 0 : it.custom_price * it.quantity;
                return (
                <div key={it.id} className={`grid grid-cols-12 gap-2 items-end p-3 border rounded-lg ${it.is_gift ? 'bg-primary/5 border-primary/30' : 'bg-muted/30'}`}>
                  <div className="col-span-4">
                    <Label className="text-xs flex items-center gap-1 flex-wrap">
                      المنتج
                      {it.is_gift && (
                        <span className="inline-flex items-center gap-1 text-primary text-[10px] px-1.5 py-0.5 rounded bg-primary/10 border border-primary/30">
                          <Gift className="w-3 h-3" /> هدية مجانية
                        </span>
                      )}
                    </Label>
                    <Select value={it.product_id} onValueChange={(v) => swapOfferPreviewProduct(it.id, v)}>
                      <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {products.map(p => (
                          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-3">
                    <Label className="text-xs">السعر</Label>
                    <Input type="number" className="h-9" placeholder="0"
                      value={it.is_gift || Number(it.custom_price) === 0 ? "" : it.custom_price}
                      disabled={it.is_gift}
                      onChange={(e) => updateOfferPreviewItem(it.id, { custom_price: e.target.value === "" ? 0 : Number(e.target.value) })} />
                  </div>
                  <div className="col-span-2">
                    <Label className="text-xs">الكمية</Label>
                    <Input
                      type="number"
                      min={0.25}
                      step={0.25}
                      className="h-9"
                      placeholder="0"
                      value={Number(it.quantity) === 0 ? "" : it.quantity}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === "") return updateOfferPreviewItem(it.id, { quantity: 0 });
                        const v = Number(raw);
                        updateOfferPreviewItem(it.id, { quantity: isNaN(v) || v < 0 ? 0 : v });
                      }}
                    />

                  </div>
                  <div className="col-span-2 text-xs text-muted-foreground text-center pb-2">
                    {it.is_gift ? 'مجاني' : lineTotal.toLocaleString()}
                  </div>
                  <div className="col-span-1 flex flex-col items-center gap-1 pb-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={() => removeOfferPreviewItem(it.id)}
                      title="حذف المنتج من العرض"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                );
              })}
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="gap-2 border-dashed"
                  onClick={() => addOfferPreviewItem(false)}
                >
                  <Plus className="w-4 h-4" />
                  إضافة منتج للعرض
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="gap-2 border-dashed text-primary border-primary/40 hover:bg-primary/5"
                  onClick={() => addOfferPreviewItem(true)}
                >
                  <Gift className="w-4 h-4" />
                  إضافة هدية مجانية
                </Button>
              </div>
              {(() => {
                const itemsTotal = offerPreview.items.reduce((s, i) => s + (i.is_gift ? 0 : i.custom_price * i.quantity), 0);
                const shipping = Number(offerPreview.box.shipping_cost || 0);
                const grand = itemsTotal + shipping;
                return (
                  <div className="p-3 bg-primary/10 rounded-lg space-y-1 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">إجمالي المنتجات</span>
                      <span>{itemsTotal.toLocaleString()} ج.م</span>
                    </div>
                    {shipping > 0 && (
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">الشحن (مضمّن في العرض)</span>
                        <span>{shipping.toLocaleString()} ج.م</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-2 border-t font-semibold text-base">
                      <span>إجمالي العرض</span>
                      <span>{grand.toLocaleString()} ج.م</span>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
          {offerPreview?.fromCart && (
            <p className="text-xs text-muted-foreground">
              تعديل الكمية يغيّر محتويات هذا البوكس. «إضافة نسخة تانية» تضيف بوكسًا آخر بنفس المحتويات.
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOfferPreview(null)}>إلغاء</Button>
            {offerPreview?.fromCart && (
              <Button variant="secondary" onClick={() => addAnotherCopyFromCart(offerPreview.box.id)}>
                إضافة نسخة تانية
              </Button>
            )}
            <Button onClick={confirmAddOfferToCart}>
              <Plus className="w-4 h-4 ml-1" />
              {offerPreview?.fromCart ? "تحديث العرض" : "إضافة العرض للسلة"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Same-moderator repeat order: confirm before saving */}
      <Dialog
        open={ownRepeatDialog.open}
        onOpenChange={(o) => { if (!o) setOwnRepeatDialog({ open: false, candidates: [] }); }}
      >
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{OWN_REPEAT_TITLE}</DialogTitle>
            <DialogDescription>{ownRepeatDescription(ownRepeatDialog.candidates.length)}</DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {ownRepeatDialog.candidates.map((candidate, index) => (
              <div key={`${candidate.matched_order_id}-${index}`} className="rounded-lg border p-3 space-y-2">
                <div className="font-semibold">الأوردر السابق #{candidate.order_number}</div>
                <div className="grid gap-2 sm:grid-cols-2 text-sm text-muted-foreground">
                  <div>العميل: <span className="text-foreground font-medium">{candidate.customer_name || '—'}</span></div>
                  <div>الهاتف: <span className="text-foreground font-medium">{candidate.customer_phone || '—'}</span></div>
                  <div>الوقت: <span className="text-foreground font-medium">{new Date(candidate.created_at).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'short', timeStyle: 'short' })}</span></div>
                  <div>الحالة: <span className="text-foreground font-medium">{candidate.status || '—'}</span></div>
                  <div className="sm:col-span-2">المنتجات: <span className="text-foreground font-medium">{candidate.products_summary || '—'}</span></div>
                </div>
              </div>
            ))}
            <div className="rounded-lg border bg-muted/30 p-3 text-sm">
              <span className="font-semibold">الأوردر الجديد: </span>
              {summarizeDuplicateItems(buildDuplicateItemsPayload(cart)) || '—'}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setOwnRepeatDialog({ open: false, candidates: [] })}
            >
              {OWN_REPEAT_CANCEL_LABEL}
            </Button>
            <Button
              disabled={submitting}
              onClick={() => {
                const attemptId = ownRepeatDialog.attemptId;
                setOwnRepeatDialog({ open: false, candidates: [] });
                void handleSubmitOrder({ ownRepeatConfirmed: true, ownRepeatAttemptId: attemptId });
              }}
            >
              {OWN_REPEAT_CONFIRM_LABEL}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Duplicate order approval dialog */}
      <Dialog open={approvalDialog.open} onOpenChange={(o) => setApprovalDialog((s) => ({ ...s, open: o }))}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>يلزم موافقة م. آلاء حامد</DialogTitle>
            <DialogDescription>
              هذا العميل (بنفس رقم الهاتف) لديه طلب مسجل خلال الشهر الحالي مع مسوقة أخرى. لا يمكن تسجيل الطلب إلا بعد موافقة مديرة التسويق (م. آلاء حامد).
            </DialogDescription>
          </DialogHeader>

          {approvalDialog.candidates.length > 0 && (
            <div className="space-y-3">
              <div className="rounded-lg border bg-muted/30 p-3 space-y-2 text-sm">
                <div className="font-semibold">الطلب الجديد المقترح</div>
                <div className="grid gap-2 md:grid-cols-2 text-muted-foreground">
                  <div>العميل: <span className="text-foreground font-medium">{selectedCustomer?.name || '—'}</span></div>
                  <div>الهاتف: <span className="text-foreground font-medium">{selectedCustomer?.phone || '—'}</span></div>
                  <div>العنوان: <span className="text-foreground font-medium">{deliveryAddress.trim() || selectedCustomer?.address || '—'}</span></div>
                  <div>طريقة التسليم: <span className="text-foreground font-medium">{fulfillmentKey.startsWith('pickup') ? 'استلام' : 'توصيل'}</span></div>
                  <div className="md:col-span-2">المنتجات: <span className="text-foreground font-medium">{summarizeDuplicateItems(buildDuplicateItemsPayload(cart)) || '—'}</span></div>
                </div>
              </div>

              {approvalDialog.candidates.map((candidate, index) => (
                <div key={`${candidate.matched_order_id}-${index}`} className="rounded-lg border p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="font-semibold">الطلب المشابه #{candidate.order_number}</div>
                    <Badge variant="outline">نسبة التشابه {Number(candidate.similarity_score || 0).toFixed(0)}%</Badge>
                  </div>
                  <div className="grid gap-2 md:grid-cols-2 text-sm text-muted-foreground">
                    <div>العميل: <span className="text-foreground font-medium">{candidate.customer_name || '—'}</span></div>
                    <div>الهاتف: <span className="text-foreground font-medium">{candidate.customer_phone || '—'}</span></div>
                    <div>المودريتور: <span className="text-foreground font-medium">{candidate.moderator_name || '—'}</span></div>
                    <div>الوقت: <span className="text-foreground font-medium">{new Date(candidate.created_at).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'short', timeStyle: 'short' })}</span></div>
                    <div>الحالة: <span className="text-foreground font-medium">{candidate.status || '—'}</span></div>
                    <div>التوصيل: <span className="text-foreground font-medium">{candidate.shipping_company || candidate.fulfillment_type || '—'}</span></div>
                    <div className="md:col-span-2">المنتجات: <span className="text-foreground font-medium">{candidate.products_summary || '—'}</span></div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {approvalDialog.status === 'pending' && (
            <div className="rounded-md border bg-amber-50 dark:bg-amber-950/30 p-3 text-sm text-amber-800 dark:text-amber-200">
              طلب الموافقة اتبعت بالفعل ومستنى موافقة مديرة التسويق والمدير التنفيذي. هترجعى تسجلى الطلب أول ما الاتنين يوافقوا.
            </div>
          )}
          {approvalDialog.status === 'rejected' && (
            <div className="rounded-md border bg-destructive/10 p-3 text-sm">
              <div className="font-semibold text-destructive mb-1">تم رفض الطلب السابق</div>
              {approvalDialog.reason && <div className="text-muted-foreground">{approvalDialog.reason}</div>}
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setApprovalDialog((s) => ({ ...s, open: false, status: 'idle' }))}>
              إغلاق
            </Button>
            {approvalDialog.status !== 'pending' && (
              <Button
                onClick={async () => {
                  if (!selectedCustomer?.id) return;
                  const topCandidate = approvalDialog.candidates[0];
                  const { error } = await supabase.rpc('request_duplicate_order_approval', {
                    p_customer_id: selectedCustomer.id,
                    p_note: notes.trim() || null,
                    p_matched_order_id: topCandidate?.matched_order_id || null,
                    p_duplicate_score: topCandidate?.similarity_score || null,
                    p_proposed_order: {
                      customer_name: selectedCustomer.name,
                      customer_phone: selectedCustomer.phone,
                      delivery_address: deliveryAddress.trim() || selectedCustomer.address || null,
                      shipping_company: fulfillmentKey === 'delivery_main' ? 'مندوب خاص' : ((shippingCompany === 'أخرى' ? shippingCustom.trim() : shippingCompany) || null),
                      fulfillment_type: fulfillmentKey.startsWith('pickup') ? 'pickup' : 'delivery',
                      payment_method: paymentMethod,
                      source: (source === 'أخرى' ? sourceCustom.trim() : source) || null,
                      moderator: moderatorName,
                      note: notes.trim() || null,
                      discount: Number(discount) || 0,
                      delivery_fee: offerDeliveryFee,
                      extra_charge: Number(extraCharge) || 0,
                      extra_charge_reason: extraChargeReason.trim() || null,
                      source_warehouse_id: (fulfillmentKey.endsWith('_agouza') ? agouzaWh?.id : mainWh?.id) || null,
                    },

                    p_proposed_items: buildDuplicateItemsPayload(cart),
                    p_attempt_audit_id: approvalDialog.attemptId || null,
                  });
                  if (error) {
                    toast.error('تعذر إرسال طلب الموافقة');
                  } else {
                    toast.success('تم إرسال طلب الموافقة لمديرة التسويق والمدير التنفيذي');
                    setApprovalDialog((s) => ({ ...s, open: false, status: 'pending' }));
                  }
                }}
              >
                اطلب الموافقة
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default NewOrder;
