-- Rollback for rehearsal review fixes. Does not restore refreshed shipment text.
DROP TRIGGER IF EXISTS trg_shipping_refresh_order_items ON public.order_items;
DROP TRIGGER IF EXISTS trg_shipping_refresh_order_offers ON public.order_offer_instances;
DROP FUNCTION IF EXISTS public.shipping_refresh_order_item_shipment();
