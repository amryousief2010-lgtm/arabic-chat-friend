-- Does not drop zodex_import_rows / zodex_import_flags if rehearsal already loaded them.
DROP FUNCTION IF EXISTS public.shipping_link_orders_by_waybill();
DROP FUNCTION IF EXISTS public.shipping_normalize_eg_phone(text);
DROP FUNCTION IF EXISTS public.shipping_sender_price(integer, uuid);
DROP TABLE IF EXISTS public.shipping_deleted_shipments;
DROP TABLE IF EXISTS public.shipping_sender_prices;
