-- Rollback for 20261230240000. Does not restore overwritten shipment values.
DROP INDEX IF EXISTS public.zodex_delivery_reviews_order_edit_uq;
DROP FUNCTION IF EXISTS public.shipping_queue_order_edit_review(public.orders, public.shipping_shipments, numeric, text, text, text, text, text[]);
DROP FUNCTION IF EXISTS public.shipping_order_product_text_rounded(uuid);
