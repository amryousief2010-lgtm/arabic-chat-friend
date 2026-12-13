import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Gift, Plus, Edit, Trash2, Package, X, Clock, AlertTriangle, Bell, CalendarDays, Truck, FileSpreadsheet, FileText } from 'lucide-react';
import * as XLSX from 'xlsx';
import { openPrintWindow, escapeHtml, fmtNum, fmtDate } from '@/lib/printPdf';
import { format, isPast, isFuture, parseISO, differenceInHours } from 'date-fns';
import { ar } from 'date-fns/locale';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { formatValidityDate, offerBoxIsSelectable, parseValidityInput, toDatetimeLocal, validityModeOf, validityState, type ValidityMode } from "@/lib/offerValidity";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface OfferBox {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  starts_at: string | null;
  expires_at: string | null;
  offer_price: number | null;
  shipping_cost: number | null;
}

interface OfferBoxItem {
  id: string;
  offer_box_id: string;
  product_id: string;
  custom_price: number;
  original_price: number | null;
  quantity: number;
  is_gift: boolean;
  product?: {
    id: string;
    name: string;
    price: number;
    image_url: string | null;
  };
}

interface Product {
  id: string;
  name: string;
  price: number;
  image_url: string | null;
}

// Inline editor for an offer-box item's unit price (managers only).
// Shows total = unit × qty as a hint; commits on Enter / blur / save button.
const InlineItemPriceEditor = ({
  initialPrice,
  quantity,
  onSave,
  disabled,
}: {
  initialPrice: number;
  quantity: number;
  onSave: (newPrice: number) => void;
  disabled?: boolean;
}) => {
  const [val, setVal] = useState<string>(String(initialPrice));
  const numeric = Number(val);
  const dirty = !isNaN(numeric) && numeric !== initialPrice && numeric >= 0;
  const commit = () => {
    if (dirty) onSave(numeric);
  };
  return (
    <div className="flex items-center gap-2">
      <Input
        type="number"
        min={0}
        step="0.01"
        value={val}
        disabled={disabled}
        onChange={(e) => setVal(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          }
        }}
        className="h-8 w-24 text-center"
      />
      <span className="text-xs text-muted-foreground whitespace-nowrap">
        × {quantity} = {(numeric * quantity).toLocaleString()} ج.م
      </span>
      {dirty && (
        <Badge variant="outline" className="text-[10px] border-amber-400 text-amber-700">
          غير محفوظ
        </Badge>
      )}
    </div>
  );
};

const OfferBoxes = () => {
  const { toast } = useToast();
  const { role, user } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isItemsDialogOpen, setIsItemsDialogOpen] = useState(false);
  const [shippingBox, setShippingBox] = useState<OfferBox | null>(null);
  const [shippingValue, setShippingValue] = useState('');
  const [editingBox, setEditingBox] = useState<OfferBox | null>(null);
  const [selectedBox, setSelectedBox] = useState<OfferBox | null>(null);
  const [formData, setFormData] = useState({ name: '', description: '', validity_mode: 'open' as ValidityMode, starts_at: '', expires_at: '', offer_price: '' });
  const [newItem, setNewItem] = useState({ product_id: '', custom_price: '', quantity: '1', is_gift: false });

  // Check and deactivate expired offers on load
  const isExpired = (expiresAt: string | null, startsAt: string | null = null) =>
    validityState({ starts_at: startsAt, expires_at: expiresAt }) === 'expired';

  const isScheduled = (startsAt: string | null, expiresAt: string | null = null) =>
    validityState({ starts_at: startsAt, expires_at: expiresAt }) === 'scheduled';

  // Helper to check if offer expires within 24 hours
  const isExpiringSoon = (expiresAt: string | null) => {
    if (!expiresAt) return false;
    const expiryDate = parseISO(expiresAt);
    if (isPast(expiryDate)) return false;
    const hoursUntilExpiry = differenceInHours(expiryDate, new Date());
    return hoursUntilExpiry <= 24 && hoursUntilExpiry > 0;
  };

  const isManager = role === 'general_manager' || role === 'executive_manager' || role === 'sales_manager';

  // Fetch offer boxes
  const { data: offerBoxes = [], isLoading } = useQuery({
    queryKey: ['offer-boxes'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('offer_boxes')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as OfferBox[];
    },
  });

  // Get offers expiring soon
  const expiringOffers = offerBoxes.filter(box => box.is_active && isExpiringSoon(box.expires_at));

  const { data: products = [] } = useQuery({
    queryKey: ['products-for-offers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('products')
        .select('id, name, price, image_url')
        .eq('is_active', true)
        .order('name', { ascending: true });
      if (error) throw error;
      return data as Product[];
    },
  });

  // Fetch item counts for all boxes
  const { data: boxItemCounts = {} } = useQuery({
    queryKey: ['offer-box-item-counts', offerBoxes.map(b => b.id).join(',')],
    queryFn: async () => {
      if (offerBoxes.length === 0) return {} as Record<string, number>;
      const { data, error } = await supabase
        .from('offer_box_items')
        .select('offer_box_id')
        .in('offer_box_id', offerBoxes.map(b => b.id));
      if (error) throw error;
      const counts: Record<string, number> = {};
      (data || []).forEach((row: any) => {
        counts[row.offer_box_id] = (counts[row.offer_box_id] || 0) + 1;
      });
      return counts;
    },
    enabled: offerBoxes.length > 0,
  });

  // Fetch items for selected box
  const { data: boxItems = [] } = useQuery({
    queryKey: ['offer-box-items', selectedBox?.id],
    queryFn: async () => {
      if (!selectedBox) return [];
      const { data, error } = await supabase
        .from('offer_box_items')
        .select('*')
        .eq('offer_box_id', selectedBox.id);
      if (error) throw error;
      
      // Fetch product details
      const productIds = data.map(item => item.product_id);
      const { data: productData } = await supabase
        .from('products')
        .select('id, name, price, image_url')
        .in('id', productIds);
      
      return data.map(item => ({
        ...item,
        product: productData?.find(p => p.id === item.product_id),
      })) as OfferBoxItem[];
    },
    enabled: !!selectedBox,
  });

  // Create box
  const createBoxMutation = useMutation({
    mutationFn: async (data: { name: string; description: string; starts_at: string; expires_at: string; offer_price: string }) => {
      const { error } = await supabase.from('offer_boxes').insert({
        name: data.name,
        description: data.description || null,
        starts_at: data.starts_at || null,
        expires_at: data.expires_at || null,
        offer_price: data.offer_price ? Number(data.offer_price) : null,
        created_by: user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offer-boxes'] });
      toast({ title: 'تم إنشاء صندوق العرض بنجاح' });
      setIsDialogOpen(false);
      setFormData({ name: '', description: '', validity_mode: 'open' as ValidityMode, starts_at: '', expires_at: '', offer_price: '' });
    },
    onError: () => {
      toast({ title: 'حدث خطأ', variant: 'destructive' });
    },
  });

  // Update box
  const updateBoxMutation = useMutation({
    mutationFn: async (data: { id: string; name: string; description: string; is_active: boolean; starts_at: string | null; expires_at: string | null; offer_price: string | null }) => {
      const { error } = await supabase
        .from('offer_boxes')
        .update({ 
          name: data.name, 
          description: data.description, 
          is_active: data.is_active,
          starts_at: data.starts_at || null,
          expires_at: data.expires_at || null,
          offer_price: data.offer_price ? Number(data.offer_price) : null,
        })
        .eq('id', data.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offer-boxes'] });
      toast({ title: 'تم تحديث صندوق العرض' });
      setIsDialogOpen(false);
      setEditingBox(null);
      setFormData({ name: '', description: '', validity_mode: 'open' as ValidityMode, starts_at: '', expires_at: '', offer_price: '' });
    },
  });

  // Delete box
  const deleteBoxMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('offer_boxes').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offer-boxes'] });
      toast({ title: 'تم حذف صندوق العرض' });
    },
    onError: (err: any) => {
      toast({ title: 'تعذّر حذف العرض', description: err?.message || 'تحقق من الصلاحيات', variant: 'destructive' });
    },
  });

  // Toggle active status
  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from('offer_boxes').update({ is_active }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      queryClient.invalidateQueries({ queryKey: ['offer-boxes'] });
      toast({ title: vars.is_active ? 'تم تفعيل العرض' : 'تم إيقاف العرض' });
    },
    onError: (err: any) => {
      toast({ title: 'تعذّر تحديث الحالة', description: err?.message, variant: 'destructive' });
    },
  });

  // Update shipping cost
  const updateShippingMutation = useMutation({
    mutationFn: async ({ id, shipping_cost }: { id: string; shipping_cost: number | null }) => {
      const { error } = await supabase
        .from('offer_boxes')
        .update({ shipping_cost })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offer-boxes'] });
      toast({ title: 'تم تحديث تكلفة الشحن' });
      setShippingBox(null);
      setShippingValue('');
    },
    onError: (e: any) => {
      toast({ title: 'فشل تحديث الشحن', description: e?.message, variant: 'destructive' });
    },
  });

  // Add item to box
  const addItemMutation = useMutation({
    mutationFn: async (data: { offer_box_id: string; product_id: string; custom_price: number; quantity: number; is_gift: boolean; original_price: number }) => {
      const { error } = await supabase.from('offer_box_items').insert(data);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offer-box-items'] });
      queryClient.invalidateQueries({ queryKey: ['offer-box-item-counts'] });
      toast({ title: 'تم إضافة المنتج' });
      setNewItem({ product_id: '', custom_price: '', quantity: '1', is_gift: false });
    },
    onError: (e: any) => {
      toast({ title: 'فشل إضافة المنتج', description: e?.message || 'خطأ غير معروف', variant: 'destructive' });
    },
  });

  // Remove item
  const removeItemMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('offer_box_items').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offer-box-items'] });
      queryClient.invalidateQueries({ queryKey: ['offer-box-item-counts'] });
      toast({ title: 'تم حذف المنتج' });
    },
    onError: (e: any) => {
      toast({ title: 'فشل الحذف', description: e?.message || 'خطأ غير معروف', variant: 'destructive' });
    },
  });

  // Update item unit price (managers only — sales_manager / general / executive)
  const updateItemPriceMutation = useMutation({
    mutationFn: async ({ id, custom_price }: { id: string; custom_price: number }) => {
      const { error } = await supabase
        .from('offer_box_items')
        .update({ custom_price })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offer-box-items'] });
      toast({ title: 'تم تحديث سعر المنتج داخل العرض' });
    },
    onError: (e: any) => {
      toast({ title: 'فشل تحديث السعر', description: e?.message || 'خطأ غير معروف', variant: 'destructive' });
    },
  });

  const handleOpenDialog = (box?: OfferBox) => {
    if (box) {
      setEditingBox(box);
      setFormData({ 
        name: box.name, 
        description: box.description || '',
        validity_mode: validityModeOf(box),
        starts_at: toDatetimeLocal(box.starts_at),
        expires_at: toDatetimeLocal(box.expires_at),
        offer_price: box.offer_price != null ? String(box.offer_price) : '',
      });
    } else {
      setEditingBox(null);
      setFormData({ name: '', description: '', validity_mode: 'open' as ValidityMode, starts_at: '', expires_at: '', offer_price: '' });
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.name) {
      toast({ title: 'يرجى إدخال اسم العرض', variant: 'destructive' });
      return;
    }
    const parsed = parseValidityInput(formData.validity_mode, formData.starts_at, formData.expires_at);
    if ("error" in parsed) {
      toast({
        title: parsed.error === 'dates_required' ? 'حدّدي تاريخ بداية ونهاية لمدة العرض' : 'تاريخ البداية يجب أن يسبق تاريخ الانتهاء',
        variant: 'destructive',
      });
      return;
    }
    if (editingBox) {
      updateBoxMutation.mutate({
        id: editingBox.id,
        name: formData.name,
        description: formData.description,
        is_active: editingBox.is_active,
        starts_at: parsed.starts_at,
        expires_at: parsed.expires_at,
        offer_price: formData.offer_price,
      });
    } else {
      createBoxMutation.mutate({
        name: formData.name,
        description: formData.description,
        starts_at: parsed.starts_at ?? '',
        expires_at: parsed.expires_at ?? '',
        offer_price: formData.offer_price,
      });
    }
  };

  const handleAddItem = () => {
    if (!newItem.product_id || !selectedBox) return;
    if (!newItem.is_gift && !newItem.custom_price) return;
    const product = products.find(p => p.id === newItem.product_id);
    addItemMutation.mutate({
      offer_box_id: selectedBox.id,
      product_id: newItem.product_id,
      custom_price: newItem.is_gift ? 0 : Number(newItem.custom_price),
      quantity: Number(newItem.quantity),
      is_gift: newItem.is_gift,
      original_price: Number(product?.price || 0),
    });
  };

  const selectedProduct = products.find(p => p.id === newItem.product_id);
  const totalBoxPrice = boxItems.reduce((sum, item) => sum + (item.is_gift ? 0 : item.custom_price * item.quantity), 0);
  const originalPrice = boxItems.reduce((sum, item) => sum + (item.is_gift ? 0 : (item.original_price ?? item.product?.price ?? 0) * item.quantity), 0);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Expiring Soon Alert */}
        {isManager && expiringOffers.length > 0 && (
          <Alert variant="destructive" className="border-orange-500 bg-orange-50 dark:bg-orange-950/20">
            <Bell className="h-4 w-4 text-orange-600" />
            <AlertTitle className="text-orange-700 dark:text-orange-400">تنبيه: عروض تنتهي قريباً</AlertTitle>
            <AlertDescription className="text-orange-600 dark:text-orange-300">
              {expiringOffers.length === 1 ? (
                <span>
                  العرض "{expiringOffers[0].name}" سينتهي خلال 24 ساعة 
                  ({format(parseISO(expiringOffers[0].expires_at!), 'dd MMM - hh:mm a', { locale: ar })})
                </span>
              ) : (
                <span>
                  {expiringOffers.length} عروض ستنتهي خلال 24 ساعة: {expiringOffers.map(o => o.name).join('، ')}
                </span>
              )}
            </AlertDescription>
          </Alert>
        )}

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Gift className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">صناديق العروض</h1>
              <p className="text-muted-foreground">إنشاء وإدارة عروض المنتجات المجمعة</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={() => {
              const rows = offerBoxes.map(b => ({
                'اسم العرض': b.name,
                'الوصف': b.description || '',
                'سعر العرض (ج.م)': b.offer_price ?? '',
                'الشحن (ج.م)': b.shipping_cost ?? '',
                'عدد المنتجات': boxItemCounts[b.id] || 0,
                'الحالة': !b.is_active ? 'موقوف' : ({ open: 'مفتوح بدون مدة', scheduled: 'مجدول', active: 'ساري المدة', expired: 'منتهي' } as const)[validityState(b)],
                'تاريخ البداية': b.starts_at ? formatValidityDate(b.starts_at) : '',
                'تاريخ الانتهاء': b.expires_at ? formatValidityDate(b.expires_at) : '',
                'تاريخ الإنشاء': new Date(b.created_at).toLocaleString('ar-EG'),
              }));
              const ws = XLSX.utils.json_to_sheet(rows);
              const wb = XLSX.utils.book_new();
              XLSX.utils.book_append_sheet(wb, ws, 'صناديق العروض');
              XLSX.writeFile(wb, `offer-boxes-${new Date().toISOString().slice(0,10)}.xlsx`);
            }}>
              <FileSpreadsheet className="h-4 w-4 ml-1" />
              تصدير Excel
            </Button>
            <Button variant="outline" size="sm" onClick={async () => {
              const statusLabel = (b: OfferBox) =>
                !b.is_active ? 'موقوف' : ({ open: 'مفتوح بدون مدة', scheduled: 'مجدول', active: 'ساري المدة', expired: 'منتهي' } as const)[validityState(b)];
              const totalActive = offerBoxes.filter(b => offerBoxIsSelectable(b)).length;

              // Fetch all items for all boxes
              const boxIds = offerBoxes.map(b => b.id);
              const itemsByBox: Record<string, OfferBoxItem[]> = {};
              if (boxIds.length) {
                const { data: allItems } = await supabase
                  .from('offer_box_items')
                  .select('*')
                  .in('offer_box_id', boxIds);
                const pids = Array.from(new Set((allItems || []).map((i: any) => i.product_id)));
                const { data: prods } = pids.length
                  ? await supabase.from('products').select('id, name, price, image_url').in('id', pids)
                  : { data: [] as any[] };
                const pmap = new Map((prods || []).map((p: any) => [p.id, p]));
                (allItems || []).forEach((it: any) => {
                  const enriched = { ...it, product: pmap.get(it.product_id) } as OfferBoxItem;
                  (itemsByBox[it.offer_box_id] ||= []).push(enriched);
                });
              }

              const boxSections = offerBoxes.map((b, i) => {
                const items = itemsByBox[b.id] || [];
                const itemsHtml = items.length
                  ? `<table>
                      <thead><tr>
                        <th>#</th><th>المنتج</th><th>الكمية</th><th>السعر داخل العرض</th><th>الإجمالي</th><th>هدية</th>
                      </tr></thead>
                      <tbody>
                        ${items.map((it, k) => `
                          <tr>
                            <td>${k+1}</td>
                            <td>${escapeHtml(it.product?.name || '—')}</td>
                            <td class="num">${fmtNum(it.quantity)}</td>
                            <td class="num">${it.is_gift ? 'هدية' : fmtNum(it.custom_price) + ' ج.م'}</td>
                            <td class="num">${it.is_gift ? '—' : fmtNum(it.custom_price * it.quantity) + ' ج.م'}</td>
                            <td>${it.is_gift ? '🎁 نعم' : '—'}</td>
                          </tr>
                        `).join('')}
                      </tbody>
                    </table>`
                  : `<p style="color:#888;font-size:11px;margin:4px 0 10px">— لا توجد منتجات داخل هذا العرض —</p>`;
                return `
                  <div class="box-section">
                    <h2>${i+1}. ${escapeHtml(b.name)}
                      <span style="font-size:11px;color:#666;font-weight:normal">
                        • ${statusLabel(b)}
                        ${b.offer_price != null ? ` • سعر العرض: ${fmtNum(b.offer_price)} ج.م` : ''}
                        ${b.shipping_cost != null ? ` • الشحن: ${fmtNum(b.shipping_cost)} ج.م` : ''}
                        • عدد المنتجات: ${items.length}
                      </span>
                    </h2>
                    ${b.description ? `<p style="font-size:11px;color:#555;margin:2px 0 6px">${escapeHtml(b.description)}</p>` : ''}
                    ${itemsHtml}
                  </div>
                `;
              }).join('');

              const body = `
                <header>
                  <div><h1>صناديق العروض</h1><div class="en">Offer Boxes Report</div></div>
                  <div class="meta">${escapeHtml(new Date().toLocaleString('ar-EG'))}</div>
                </header>
                <div class="stats">
                  <div class="stat"><div class="k">إجمالي العروض</div><div class="v">${fmtNum(offerBoxes.length)}</div></div>
                  <div class="stat"><div class="k">عروض نشطة</div><div class="v">${fmtNum(totalActive)}</div></div>
                </div>
                ${boxSections}`;
              openPrintWindow('صناديق العروض', body, `.box-section{page-break-inside:avoid;margin-bottom:14px}`);
            }}>
              <FileText className="h-4 w-4 ml-1" />
              تصدير PDF
            </Button>
            {isManager && (
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={() => handleOpenDialog()}>
                  <Plus className="h-4 w-4 ml-2" />
                  إنشاء عرض جديد
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{editingBox ? 'تعديل العرض' : 'إنشاء عرض جديد'}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label>اسم العرض</Label>
                    <Input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="عرض الصيف المميز"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>الوصف (اختياري)</Label>
                    <Input
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="وصف العرض"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>سعر العرض الإجمالي (اختياري)</Label>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.offer_price}
                      onChange={(e) => setFormData({ ...formData, offer_price: e.target.value })}
                      placeholder="مثال: 500"
                    />
                    <p className="text-xs text-muted-foreground">سعر إجمالي ثابت للعرض. اتركه فارغًا لاحتساب السعر تلقائيًا من المنتجات.</p>
                  </div>
                  <div className="space-y-2">
                    <Label>صلاحية العرض</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        className={`rounded-xl border px-3 py-2 text-sm ${formData.validity_mode === 'open' ? 'border-[#662D8C] bg-[#662D8C]/10 font-medium' : 'border-border'}`}
                        onClick={() => setFormData({ ...formData, validity_mode: 'open', starts_at: '', expires_at: '' })}
                      >
                        مفتوح بدون مدة
                      </button>
                      <button
                        type="button"
                        className={`rounded-xl border px-3 py-2 text-sm ${formData.validity_mode === 'window' ? 'border-[#662D8C] bg-[#662D8C]/10 font-medium' : 'border-border'}`}
                        onClick={() => setFormData({ ...formData, validity_mode: 'window' })}
                      >
                        له مدة
                      </button>
                    </div>
                    {formData.validity_mode === 'window' && (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div className="space-y-2">
                          <Label>تاريخ البداية</Label>
                          <Input
                            type="datetime-local"
                            dir="ltr"
                            value={formData.starts_at}
                            onChange={(e) => setFormData({ ...formData, starts_at: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>تاريخ النهاية</Label>
                          <Input
                            type="datetime-local"
                            dir="ltr"
                            value={formData.expires_at}
                            onChange={(e) => setFormData({ ...formData, expires_at: e.target.value })}
                          />
                        </div>
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground">
                      الافتراضي «مفتوح بدون مدة». خارج المدة لا يُختار العرض لطلبات جديدة (الطلبات القائمة لا تتأثر)، ويُخفى على الموقع تلقائيًا. يمكن تمديد المدة أو تقصيرها في أي وقت. السعر والشحن والمكوّنات لا تتغير من هنا.
                    </p>
                  </div>
                  <Button className="w-full" onClick={handleSubmit}>
                    {editingBox ? 'حفظ التعديلات' : 'إنشاء العرض'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
            )}
          </div>
        </div>

        {/* Offer Boxes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {isLoading ? (
            <div className="col-span-full text-center py-8 text-muted-foreground">جاري التحميل...</div>
          ) : offerBoxes.length === 0 ? (
            <div className="col-span-full text-center py-12 text-muted-foreground">
              <Gift className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>لا توجد عروض حالياً</p>
            </div>
          ) : (
            offerBoxes.map((box) => {
              const expired = isExpired(box.expires_at, box.starts_at);
              const scheduled = isScheduled(box.starts_at, box.expires_at);
              const openEnded = !box.starts_at && !box.expires_at;
              return (
              <Card key={box.id} className={`${!box.is_active || expired ? 'opacity-60' : ''}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Gift className="h-5 w-5 text-primary" />
                      {box.name}
                    </CardTitle>
                    <div className="flex items-center gap-1">
                      {expired && (
                        <Badge variant="destructive" className="gap-1">
                          <AlertTriangle className="h-3 w-3" />
                          منتهي
                        </Badge>
                      )}
                      {scheduled && !expired && (
                        <Badge variant="outline" className="gap-1">
                          <CalendarDays className="h-3 w-3" />
                          مجدول
                        </Badge>
                      )}
                      {openEnded && !expired && (
                        <Badge variant="secondary" className="gap-1">
                          مفتوح بدون مدة
                        </Badge>
                      )}
                      <div className="flex items-center gap-2 rounded-full border px-2 py-1 bg-card">
                        <Switch
                          checked={box.is_active && !expired}
                          disabled={expired || toggleActiveMutation.isPending}
                          onCheckedChange={(checked) => toggleActiveMutation.mutate({ id: box.id, is_active: checked })}
                        />
                        <span className={`text-xs font-semibold ${box.is_active && !expired ? 'text-primary' : 'text-muted-foreground'}`}>
                          {box.is_active && !expired ? 'نشط' : 'غير نشط'}
                        </span>
                      </div>
                    </div>
                  </div>
                  {box.description && (
                    <p className="text-sm text-muted-foreground">{box.description}</p>
                  )}
                  {box.starts_at && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                      <CalendarDays className="h-3 w-3" />
                      <span>
                        {scheduled ? 'يبدأ في: ' : 'بدأ في: '}
                        {formatValidityDate(box.starts_at)}
                      </span>
                    </div>
                  )}
                  {box.expires_at && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                      <Clock className="h-3 w-3" />
                      <span>
                        {expired ? 'انتهى في: ' : 'ينتهي في: '}
                        {formatValidityDate(box.expires_at)}
                      </span>
                    </div>
                  )}
                  {box.offer_price != null && (
                    <div className="mt-2 flex items-center gap-2">
                      <Badge variant="secondary" className="text-sm font-bold">
                        سعر العرض: {Math.round(Number(box.offer_price)).toLocaleString('en-GB')} ج.م
                      </Badge>
                    </div>
                  )}
                  {box.shipping_cost != null && (
                    <div className="mt-2 flex items-center gap-2">
                      <Badge variant="outline" className="text-xs gap-1">
                        <Truck className="h-3 w-3" />
                        الشحن: {Math.round(Number(box.shipping_cost)).toLocaleString('en-GB')} ج.م
                      </Badge>
                    </div>
                  )}
                </CardHeader>
                <CardContent>
                  {(() => {
                    const itemCount = boxItemCounts[box.id] || 0;
                    return itemCount === 0 ? (
                      <div className="mb-3 p-2 rounded-md bg-destructive/10 border border-destructive/30 text-xs text-destructive flex items-center gap-2">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>هذا العرض لا يحتوي على منتجات بعد. اضغط "إدارة المنتجات" لإضافتها.</span>
                      </div>
                    ) : (
                      <div className="mb-3 text-xs text-muted-foreground">
                        عدد المنتجات داخل العرض: <span className="font-bold text-foreground">{itemCount}</span>
                      </div>
                    );
                  })()}
                  <div className="flex items-center gap-2">
                    <Button
                      variant={(boxItemCounts[box.id] || 0) === 0 ? 'default' : 'outline'}
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        setSelectedBox(box);
                        setIsItemsDialogOpen(true);
                      }}
                    >
                      <Package className="h-4 w-4 ml-1" />
                      إدارة المنتجات
                    </Button>
                    {isManager && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setShippingBox(box);
                            setShippingValue(box.shipping_cost != null ? String(box.shipping_cost) : '');
                          }}
                          title="تكلفة الشحن"
                        >
                          <Truck className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(box)} title="تعديل">
                          <Edit className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive hover:bg-destructive/10"
                              title="حذف العرض"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>حذف العرض "{box.name}"؟</AlertDialogTitle>
                              <AlertDialogDescription>
                                سيتم حذف العرض وجميع المنتجات المرتبطة به نهائياً. لا يمكن التراجع عن هذا الإجراء.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>إلغاء</AlertDialogCancel>
                              <AlertDialogAction
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                onClick={() => deleteBoxMutation.mutate(box.id)}
                              >
                                حذف
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );})
          )}
        </div>

        {/* Shipping Cost Dialog */}
        <Dialog open={!!shippingBox} onOpenChange={(o) => { if (!o) { setShippingBox(null); setShippingValue(''); } }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Truck className="h-5 w-5" />
                تكلفة الشحن داخل العرض: {shippingBox?.name}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label>قيمة الشحن (ج.م)</Label>
                <Input
                  type="number"
                  min="0"
                  value={shippingValue}
                  onChange={(e) => setShippingValue(e.target.value)}
                  placeholder="مثال: 50"
                />
                <p className="text-xs text-muted-foreground">
                  اتركها فارغة لإزالة قيمة الشحن من العرض.
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  className="flex-1"
                  onClick={() => shippingBox && updateShippingMutation.mutate({
                    id: shippingBox.id,
                    shipping_cost: shippingValue === '' ? null : Number(shippingValue),
                  })}
                  disabled={updateShippingMutation.isPending}
                >
                  حفظ
                </Button>
                <Button
                  variant="outline"
                  onClick={() => { setShippingBox(null); setShippingValue(''); }}
                >
                  إلغاء
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Items Dialog */}
        <Dialog open={isItemsDialogOpen} onOpenChange={setIsItemsDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Gift className="h-5 w-5" />
                منتجات العرض: {selectedBox?.name}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {/* Shipping Cost inside offer */}
              {isManager && selectedBox && (
                <div className="p-4 bg-muted/50 rounded-lg space-y-2">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Truck className="h-4 w-4" />
                    تكلفة الشحن داخل العرض (تُضاف إلى سعر العرض)
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      min="0"
                      placeholder="مثال: 50"
                      value={shippingBox?.id === selectedBox.id
                        ? shippingValue
                        : (selectedBox.shipping_cost != null ? String(selectedBox.shipping_cost) : '')}
                      onChange={(e) => {
                        setShippingBox(selectedBox);
                        setShippingValue(e.target.value);
                      }}
                    />
                    <Button
                      onClick={() => updateShippingMutation.mutate({
                        id: selectedBox.id,
                        shipping_cost: shippingValue === '' ? null : Number(shippingValue),
                      })}
                      disabled={updateShippingMutation.isPending || shippingBox?.id !== selectedBox.id}
                    >
                      حفظ
                    </Button>
                  </div>
                </div>
              )}
              {isManager && (
                <div className="p-4 bg-muted/50 rounded-lg space-y-3">
                  <Label className="text-sm font-medium">إضافة منتج</Label>
                  <div className="grid grid-cols-4 gap-2">
                    <Select
                      value={newItem.product_id}
                      onValueChange={(v) => {
                        const product = products.find(p => p.id === v);
                        setNewItem({
                          ...newItem,
                          product_id: v,
                          custom_price: newItem.is_gift ? '0' : (product?.price.toString() || '')
                        });
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="اختر منتج" />
                      </SelectTrigger>
                      <SelectContent>
                        {products.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name} - {p.price} ج.م
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      placeholder="السعر المخفض"
                      value={newItem.is_gift ? '0' : newItem.custom_price}
                      disabled={newItem.is_gift}
                      onChange={(e) => setNewItem({ ...newItem, custom_price: e.target.value })}
                    />
                    <Input
                      type="number"
                      placeholder="الكمية"
                      value={newItem.quantity}
                      onChange={(e) => setNewItem({ ...newItem, quantity: e.target.value })}
                    />
                    <Button onClick={handleAddItem} disabled={!newItem.product_id || (!newItem.is_gift && !newItem.custom_price)}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-primary"
                      checked={newItem.is_gift}
                      onChange={(e) => setNewItem({
                        ...newItem,
                        is_gift: e.target.checked,
                        custom_price: e.target.checked ? '0' : newItem.custom_price,
                      })}
                    />
                    <Gift className="h-4 w-4 text-primary" />
                    <span>إضافة هذا المنتج كهدية مجانية (لن يُحسب سعره ضمن العرض)</span>
                  </label>
                  {selectedProduct && !newItem.is_gift && (
                    <p className="text-xs text-muted-foreground">
                      السعر الأصلي: {selectedProduct.price} ج.م
                      {newItem.custom_price && (
                        <span className="text-green-600 mr-2">
                          (توفير {((selectedProduct.price - Number(newItem.custom_price)) / selectedProduct.price * 100).toFixed(0)}%)
                        </span>
                      )}
                    </p>
                  )}
                </div>
              )}

              {/* Items List */}
              {boxItems.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Package className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>لا توجد منتجات في هذا العرض</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>المنتج</TableHead>
                      <TableHead>السعر الأصلي</TableHead>
                      <TableHead>سعر العرض</TableHead>
                      <TableHead>الكمية</TableHead>
                      <TableHead>التوفير</TableHead>
                      {isManager && <TableHead></TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {boxItems.map((item) => {
                      const originalItemPrice = item.original_price ?? item.product?.price ?? 0;
                      const lineOriginal = originalItemPrice * item.quantity;
                      const lineCustom = item.custom_price * item.quantity;
                      const savings = originalItemPrice > 0
                        ? ((originalItemPrice - item.custom_price) / originalItemPrice) * 100
                        : 0;
                      return (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-2">
                              {item.product?.name}
                              {item.is_gift && (
                                <Badge className="bg-primary/10 text-primary gap-1 border border-primary/30">
                                  <Gift className="h-3 w-3" /> هدية
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="line-through text-muted-foreground">
                            {lineOriginal.toLocaleString()} ج.م
                          </TableCell>
                          <TableCell className={item.is_gift ? 'text-primary font-semibold' : 'text-green-600 font-semibold'}>
                            {item.is_gift ? (
                              'مجاني'
                            ) : isManager ? (
                              <InlineItemPriceEditor
                                key={`${item.id}-${item.custom_price}`}
                                initialPrice={Number(item.custom_price)}
                                quantity={Number(item.quantity)}
                                onSave={(newPrice) =>
                                  updateItemPriceMutation.mutate({ id: item.id, custom_price: newPrice })
                                }
                                disabled={updateItemPriceMutation.isPending}
                              />
                            ) : (
                              `${lineCustom.toLocaleString()} ج.م`
                            )}
                          </TableCell>
                          <TableCell>{item.quantity}</TableCell>
                          <TableCell>
                            <Badge variant="secondary" className={item.is_gift ? 'bg-primary/10 text-primary' : 'bg-green-100 text-green-700'}>
                              {item.is_gift ? '100%' : `${savings.toFixed(0)}%`}
                            </Badge>
                          </TableCell>
                          {isManager && (
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive"
                                onClick={() => removeItemMutation.mutate(item.id)}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}

              {/* Summary */}
              {boxItems.length > 0 && (() => {
                const shipping = Number(selectedBox?.shipping_cost || 0);
                const totalWithShipping = totalBoxPrice + shipping;
                return (
                  <div className="p-4 bg-primary/5 rounded-lg space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">السعر الأصلي</span>
                      <span className="line-through">{originalPrice.toLocaleString()} ج.م</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">إجمالي المنتجات</span>
                      <span>{totalBoxPrice.toLocaleString()} ج.م</span>
                    </div>
                    {shipping > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <Truck className="h-3 w-3" /> الشحن
                        </span>
                        <span>{shipping.toLocaleString()} ج.م</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center pt-2 border-t">
                      <span className="text-sm text-muted-foreground">سعر العرض شامل الشحن</span>
                      <span className="text-2xl font-bold text-primary">{totalWithShipping.toLocaleString()} ج.م</span>
                    </div>
                    {originalPrice > 0 && (
                      <div className="flex justify-end">
                        <Badge className="bg-green-500 text-white text-sm px-3 py-1">
                          توفير {((originalPrice - totalWithShipping) / originalPrice * 100).toFixed(0)}%
                        </Badge>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default OfferBoxes;
