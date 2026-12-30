-- Idempotent live shipping mirror/pull. Run after migrations on a disposable DB.
BEGIN;

DO $$
DECLARE
  v_customer uuid;
  v_order uuid;
  v_wh uuid := 'a970d469-37df-40e1-b99f-a49195a3778e';
  v_res jsonb;
  v_count integer;
  v_status integer;
  v_source text;
  v_order_id uuid;
BEGIN
  INSERT INTO public.customers (name, phone, governorate, address)
  VALUES ('عميل تجريبي', '01012345678', 'الجيزة', 'المهندسين')
  RETURNING id INTO v_customer;

  INSERT INTO public.orders (
    order_number, customer_id, status, total, delivery_fee, deposit_amount,
    source_warehouse_id, fulfillment_type, moderator, delivery_address
  ) VALUES (
    'LIVE-SYNC-1', v_customer, 'confirmed', 300, 50, 50,
    v_wh, 'delivery', 'آلاء', 'المهندسين'
  ) RETURNING id INTO v_order;

  INSERT INTO public.order_items (order_id, product_name, quantity, unit_price, total_price)
  VALUES (v_order, 'كفتة', 1, 250, 250);

  v_res := public.shipping_upsert_from_order(v_order, 'ZX900001', 'coc_order', NULL, 'ك كفتة', 1);
  IF coalesce((v_res->>'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'first mirror failed: %', v_res;
  END IF;
  v_res := public.shipping_upsert_from_order(v_order, 'ZX900001', 'coc_order', NULL, 'ك كفتة', 1);
  SELECT count(*) INTO v_count FROM public.shipping_shipments WHERE waybill = 'ZX900001';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'duplicate waybill after repeated send: %', v_count;
  END IF;
  SELECT source, order_id, status_code INTO v_source, v_order_id, v_status
    FROM public.shipping_shipments WHERE waybill = 'ZX900001';
  IF v_source <> 'coc_order' OR v_order_id <> v_order OR v_status <> 1 THEN
    RAISE EXCEPTION 'mirrored row mismatch source=% order=% status=%', v_source, v_order_id, v_status;
  END IF;

  v_res := public.shipping_upsert_from_zodex(jsonb_build_object(
    'waybill', 'ZX900002', 'recipient_name', 'سارة', 'phone1', '01212345678',
    'status_code', 1, 'cod', 180, 'product_text', 'نص كبدة', 'moderator', 'نورا'
  ));
  IF coalesce((v_res->>'created')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'zodex-only pull did not create: %', v_res;
  END IF;
  v_res := public.shipping_upsert_from_zodex(jsonb_build_object(
    'waybill', 'ZX900002', 'recipient_name', 'سارة', 'status_code', 1
  ));
  SELECT count(*) INTO v_count FROM public.shipping_shipments WHERE waybill = 'ZX900002';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'duplicate waybill after repeated pull: %', v_count;
  END IF;
  SELECT source INTO v_source FROM public.shipping_shipments WHERE waybill = 'ZX900002';
  IF v_source <> 'zodex_sync' THEN
    RAISE EXCEPTION 'pulled source %', v_source;
  END IF;

  PERFORM public.shipping_apply_zodex_status('ZX900001', 4, now(), 'portal', 250);
  SELECT status_code INTO v_status FROM public.shipping_shipments WHERE waybill = 'ZX900001';
  IF v_status <> 4 THEN
    RAISE EXCEPTION 'status did not propagate: %', v_status;
  END IF;
  SELECT count(*) INTO v_count
    FROM public.shipping_status_history h
    JOIN public.shipping_shipments s ON s.id = h.shipment_id
   WHERE s.waybill = 'ZX900001' AND h.to_code = 4;
  IF v_count < 1 THEN
    RAISE EXCEPTION 'status history missing';
  END IF;

  UPDATE public.orders SET shipping_bill_no = 'ZX900003' WHERE id = v_order;
  SELECT count(*) INTO v_count FROM public.shipping_shipments WHERE waybill = 'ZX900003' AND order_id = v_order;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'manual/order waybill trigger did not mirror';
  END IF;
  UPDATE public.orders SET shipping_bill_no = 'ZX900003' WHERE id = v_order;
  SELECT count(*) INTO v_count FROM public.shipping_shipments WHERE waybill = 'ZX900003';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'trigger duplicated waybill';
  END IF;
END $$;

ROLLBACK;
