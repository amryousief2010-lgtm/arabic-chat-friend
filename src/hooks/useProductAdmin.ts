import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { DEFAULT_MIN_MARGIN_PERCENT } from "@/lib/productMaster";

/**
 * مسؤولو المنتجات (product_admins): الأربعة المعتمدون فقط —
 * عمرو يوسف، أحمد الجمل، م. آلاء حامد، محمد شعلة.
 * الداتابيز هي الحَكَم (is_product_admin)؛ الواجهة بتخفي الأزرار بس.
 */
export function useProductAdmin() {
  const { user } = useAuth();
  const uid = user?.id ?? null;
  const admin = useQuery({
    queryKey: ["is_product_admin", uid],
    enabled: !!uid,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("is_product_admin");
      if (error) return false;
      return data === true;
    },
  });
  const settings = useQuery({
    queryKey: ["product_master_settings"],
    enabled: !!uid,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("product_master_settings")
        .select("min_margin_percent")
        .maybeSingle();
      if (error || !data) return DEFAULT_MIN_MARGIN_PERCENT;
      const n = Number(data.min_margin_percent);
      return Number.isFinite(n) ? n : DEFAULT_MIN_MARGIN_PERCENT;
    },
  });
  return {
    isProductAdmin: admin.data === true,
    loading: admin.isLoading,
    minMarginPercent: settings.data ?? DEFAULT_MIN_MARGIN_PERCENT,
    refetchSettings: settings.refetch,
  };
}
