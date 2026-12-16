import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * «قارئ إدارة المحادثات فقط»: مستخدم بعينه في cm_readonly_viewer_allowlist (محمد سيد، طلب م. عمرو 2026-12-16).
 * الواجهة تخفي/تعطّل له أي زر بيغيّر حالة؛ المنع الحقيقي في قاعدة البيانات. أي خطأ أو دالة غير موجودة ⇒ false.
 */
let cached: boolean | null = null;
export const resetCmReadonlyViewerCache = () => { cached = null; };

export function useCmReadonlyViewer(): boolean {
  const [v, setV] = useState<boolean>(cached ?? false);
  useEffect(() => {
    if (cached !== null) { setV(cached); return; }
    let alive = true;
    (async () => {
      try {
        const { data, error } = await (supabase as any).rpc("cm_readonly_viewer_allows");
        cached = !error && data === true;
      } catch {
        cached = false;
      }
      if (alive) setV(cached);
    })();
    return () => { alive = false; };
  }, []);
  return v;
}
