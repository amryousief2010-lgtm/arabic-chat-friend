-- Order edits after send open a review and do not overwrite courier values.
-- The one-time refresh skips zodex_import. Final shipments do not open reviews.
BEGIN;

DO $$
DECLARE
  v_customer uuid;
  v_order uuid;
  v_wh uuid := 'a970d469-37df-40e1-b99f-a49195a3778e';
  v_res jsonb;
  v_cod numeric;
  v_text text;
  v_name text;
  v_reviews integer;
  v_import_cod numeric;
  v_before_import numeric;
  v_source text;
  v_refresh jsonb;
BEGIN
  SELECT coalesce(sum(cod), 0) INTO v_before_import FROM public.shipping_shipments WHERE source = 'zodex_import';

  INSERT INTO public.customers (name, phone, governorate, address)
  VALUES ('عميل مراجعة', '01012345678', 'الجيزة', 'المهندسين')
  RETURNING id INTO v_customer;

  INSERT INTO public.orders (
    order_number, customer_id, status, total, delivery_fee, deposit_amount,
    source_warehouse_id, fulfillment_type, moderator, delivery_address, shipping_bill_no
  ) VALUES (
    'ORDER-EDIT-1', v_customer, 'confirmed', 300, 50, 0,
    v_wh, 'delivery', 'آلاء', 'المهندسين', 'ZX900101'
  ) RETURNING id INTO v_order;

  INSERT INTO public.order_items (order_id, product_name, quantity, unit_price, total_price)
  VALUES (v_order, 'كفتة', 0.5, 250, 125);

  v_res := public.shipping_upsert_from_order(v_order, 'ZX900101', 'coc_order', NULL, NULL, 1);
  IF coalesce((v_res->>'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'initial mirror failed: %', v_res;
  END IF;

  UPDATE public.shipping_shipments s
     SET cod = o.total - public.shipping_order_prepaid(o),
         product_text = '1 كفتة'
    FROM public.orders o
   WHERE s.waybill = 'ZX900101' AND o.id = v_order;
  DELETE FROM public.zodex_delivery_reviews WHERE bill_no = 'ZX900101';

  v_res := public.shipping_upsert_from_order(v_order, 'ZX900101', 'coc_order_edit', NULL, NULL, NULL);
  SELECT product_text, cod INTO v_text, v_cod FROM public.shipping_shipments WHERE waybill = 'ZX900101';
  IF v_text IS DISTINCT FROM '0.5 كفتة' THEN
    RAISE EXCEPTION 'formatting refresh failed text=% cod=% result=%', v_text, v_cod, v_res;
  END IF;
  v_import_cod := v_cod;

  UPDATE public.orders SET total = v_cod + 150 WHERE id = v_order;
  SELECT cod, recipient_name INTO v_cod, v_name FROM public.shipping_shipments WHERE waybill = 'ZX900101';
  IF v_cod <> v_import_cod OR v_name <> 'عميل مراجعة' THEN
    RAISE EXCEPTION 'order edit overwrote shipment cod=% name=%', v_cod, v_name;
  END IF;
  SELECT count(*) INTO v_reviews
    FROM public.zodex_delivery_reviews
   WHERE kind = 'order_edit' AND status = 'pending' AND bill_no = 'ZX900101';
  IF v_reviews <> 1 THEN
    RAISE EXCEPTION 'expected one open review, got %', v_reviews;
  END IF;

  UPDATE public.orders SET total = 480 WHERE id = v_order;
  SELECT count(*) INTO v_reviews
    FROM public.zodex_delivery_reviews
   WHERE kind = 'order_edit' AND status = 'pending' AND bill_no = 'ZX900101';
  IF v_reviews <> 1 THEN
    RAISE EXCEPTION 'review upsert duplicated rows: %', v_reviews;
  END IF;
  SELECT cod INTO v_cod FROM public.shipping_shipments WHERE waybill = 'ZX900101';
  IF v_cod <> v_import_cod THEN
    RAISE EXCEPTION 'second edit overwrote cod %', v_cod;
  END IF;

  -- Delivered shipments stay closed: a later order edit does not open a review.
  DELETE FROM public.zodex_delivery_reviews WHERE bill_no = 'ZX900101';
  UPDATE public.shipping_shipments SET status_code = 5 WHERE waybill = 'ZX900101';
  UPDATE public.orders SET total = 900 WHERE id = v_order;
  v_res := public.shipping_upsert_from_order(v_order, 'ZX900101', 'coc_order_edit', NULL, NULL, NULL);
  SELECT count(*) INTO v_reviews
    FROM public.zodex_delivery_reviews
   WHERE kind = 'order_edit' AND status = 'pending' AND bill_no = 'ZX900101';
  IF v_reviews <> 0 OR coalesce((v_res->>'review')::boolean, false) THEN
    RAISE EXCEPTION 'final shipment opened a review: % %', v_reviews, v_res;
  END IF;
  SELECT cod INTO v_cod FROM public.shipping_shipments WHERE waybill = 'ZX900101';
  IF v_cod <> v_import_cod THEN
    RAISE EXCEPTION 'final shipment cod changed %', v_cod;
  END IF;

  INSERT INTO public.shipping_shipments (
    waybill, order_id, recipient_name, phone1, address, status_code, cod, product_text, source
  ) VALUES (
    'ZX900102', v_order, 'اسم زودكس', '01000000000', 'عنوان زودكس', 1, 199, 'نص كفتة', 'zodex_import'
  );
  UPDATE public.orders SET shipping_bill_no = 'ZX900102', total = 900 WHERE id = v_order;
  SELECT cod, recipient_name, product_text, source
    INTO v_cod, v_name, v_text, v_source
    FROM public.shipping_shipments WHERE waybill = 'ZX900102';
  IF v_cod <> 199 OR v_name <> 'اسم زودكس' OR v_text <> 'نص كفتة' OR v_source <> 'zodex_import' THEN
    RAISE EXCEPTION 'import row changed cod=% name=% text=% source=%', v_cod, v_name, v_text, v_source;
  END IF;

  DELETE FROM public.zodex_delivery_reviews WHERE bill_no = 'ZX900102';
  v_refresh := public.shipping_refresh_linked_shipments();
  SELECT count(*) INTO v_reviews
    FROM public.zodex_delivery_reviews
   WHERE kind = 'order_edit' AND status = 'pending' AND bill_no = 'ZX900102';
  IF v_reviews <> 0 THEN
    RAISE EXCEPTION 'one-time refresh opened an import review: % result=%', v_reviews, v_refresh;
  END IF;
  SELECT cod, recipient_name, product_text, source
    INTO v_cod, v_name, v_text, v_source
    FROM public.shipping_shipments WHERE waybill = 'ZX900102';
  IF v_cod <> 199 OR v_name <> 'اسم زودكس' OR v_text <> 'نص كفتة' OR v_source <> 'zodex_import' THEN
    RAISE EXCEPTION 'one-time refresh changed import row';
  END IF;

  IF (SELECT coalesce(sum(cod), 0) FROM public.shipping_shipments WHERE source = 'zodex_import') <> v_before_import + 199 THEN
    RAISE EXCEPTION 'zodex_import COD total changed';
  END IF;

  IF public.shipping_shipment_is_final(5, NULL) IS NOT TRUE
     OR public.shipping_shipment_is_final(18, NULL) IS NOT TRUE
     OR public.shipping_shipment_is_final(14, NULL) IS NOT TRUE
     OR public.shipping_shipment_is_final(1, NULL) IS NOT FALSE
     OR public.shipping_shipment_is_final(4, 2) IS NOT TRUE THEN
    RAISE EXCEPTION 'final status classification is wrong';
  END IF;
END $$;

ROLLBACK;
