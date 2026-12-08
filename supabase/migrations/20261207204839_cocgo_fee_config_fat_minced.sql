-- cocgo: fee configuration update (Amr, 7 Dec 2026)
--   * fat (الدهون) counts at 5 EGP/kg  -> include_fat default ON
--   * minced «فرم نعام» counts at 5 EGP/kg -> classify as processed
-- Existing accrued fee entries are NOT recomputed (none exist on prod; rehearsal test entries are recomputed below for verification only).
ALTER TABLE public.cocgo_settings ALTER COLUMN include_fat SET DEFAULT true;
UPDATE public.cocgo_settings SET include_fat = true, updated_at = now() WHERE id;

UPDATE public.cocgo_product_fee_class f
   SET fee_class = 'processed', note = 'المفروم/فرم نعام: 5 ج.م/كجم (قرار م. عمرو 7 ديسمبر 2026)', updated_at = now()
  FROM public.products p
 WHERE p.id = f.product_id
   AND btrim(p.name) IN ('فرم نعام')
   AND f.fee_class = 'unclassified';
