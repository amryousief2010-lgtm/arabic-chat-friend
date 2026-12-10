-- Rollback for 20261210130000_order_audit_log.sql (سجل الطلب)
-- يحذف الـ triggers والدالة. الجدول يبقى افتراضياً للاحتفاظ بالسجل؛ فك التعليق عن السطر الأخير لحذفه نهائياً.
DROP TRIGGER IF EXISTS trg_zz_order_audit_log ON public.orders;
DROP TRIGGER IF EXISTS trg_zz_order_items_audit_log ON public.order_items;
DROP FUNCTION IF EXISTS public.order_audit_log_capture();
-- DROP TABLE IF EXISTS public.order_audit_log;
