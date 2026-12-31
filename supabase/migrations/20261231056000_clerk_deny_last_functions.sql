-- Round 32: deny shipping clerks on the last non-shipping functions that still answered.
-- Apply on rehearsal only. No production apply.

CREATE OR REPLACE FUNCTION public.product_meat_factory_items(p_product_id uuid)
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
SELECT CASE WHEN public.deny_shipping_clerk() THEN (SELECT COALESCE(array_agg(DISTINCT fi.name ORDER BY fi.name), ARRAY[]::text[])
  FROM public.inventory_items fi
  JOIN public.warehouses fw ON fw.id = fi.warehouse_id
  JOIN public.inventory_items d
    ON d.id = public.resolve_inventory_transfer_destination(
                fi.id, '5ec781b5-685b-4806-b59a-83a79ea5662c'::uuid)
  WHERE fw.name ILIKE '%مصنع اللحوم%'
    AND fi.is_active = true
    AND d.product_id = p_product_id) END
$function$;

CREATE OR REPLACE FUNCTION public.slaughter_daily_summary(p_date date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE result jsonb;
BEGIN
  PERFORM public.deny_shipping_clerk();
  SELECT jsonb_build_object(
    'date', p_date,
    'receipts', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', r.id, 'receipt_number', r.receipt_number,
        'bird_count', r.bird_count, 'total_weight_kg', r.total_weight_kg,
        'total_cost', r.total_cost,
        'birds', COALESCE((SELECT jsonb_agg(jsonb_build_object(
          'bird_index', b.bird_index, 'live_weight_kg', b.live_weight_kg,
          'slaughter_weight_kg', b.slaughter_weight_kg,
          'purchase_cost', b.purchase_cost, 'purchase_time', b.purchase_time,
          'feed_cost', b.feed_cost) ORDER BY b.bird_index)
          FROM public.slaughter_live_birds b WHERE b.receipt_id = r.id), '[]'::jsonb)
      )) FROM public.slaughter_live_receipts r WHERE r.receipt_date = p_date), '[]'::jsonb),
    'batches', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', bt.id, 'batch_number', bt.batch_number,
        'total_live_weight_kg', bt.total_live_weight_kg,
        'total_meat_kg', bt.total_meat_kg,
        'actual_yield_pct', bt.actual_yield_pct,
        'cost_per_kg_meat', bt.cost_per_kg_meat,
        'outputs', COALESCE((SELECT jsonb_agg(jsonb_build_object(
          'cut_name_ar', o.cut_name_ar, 'actual_weight_kg', o.actual_weight_kg,
          'unit_price', o.unit_price, 'branch_id', o.branch_id))
          FROM public.slaughter_batch_outputs o WHERE o.batch_id = bt.id), '[]'::jsonb)
      )) FROM public.slaughter_batches bt WHERE bt.slaughter_date = p_date), '[]'::jsonb)
  ) INTO result;
  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.validate_feed_bom(p_recipe_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE issues jsonb := '[]'::jsonb; v_rec public.feed_recipes%ROWTYPE; v_count int; v_inv text;
BEGIN
  PERFORM public.deny_shipping_clerk();
  SELECT * INTO v_rec FROM public.feed_recipes WHERE id = p_recipe_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok',false,'issues', jsonb_build_array(jsonb_build_object('code','NOT_FOUND','msg','الوصفة غير موجودة')));
  END IF;

  SELECT COUNT(*) INTO v_count FROM public.feed_recipe_items WHERE recipe_id = p_recipe_id;
  IF v_count = 0 THEN
    issues := issues || jsonb_build_array(jsonb_build_object('code','NO_LINES','msg','لا توجد بنود فى الوصفة'));
  END IF;
  IF EXISTS (SELECT 1 FROM public.feed_recipe_items WHERE recipe_id=p_recipe_id AND (quantity IS NULL OR quantity<=0 OR unit IS NULL)) THEN
    issues := issues || jsonb_build_array(jsonb_build_object('code','INVALID_LINE','msg','بنود بكميات أو وحدات غير صالحة'));
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.feed_recipe_items i
    JOIN public.feed_raw_materials m ON m.id = i.raw_material_id
    WHERE i.recipe_id=p_recipe_id AND m.stock < 0
  ) THEN
    issues := issues || jsonb_build_array(jsonb_build_object('code','NEGATIVE_STOCK','msg','خامة فى الوصفة برصيد سالب غير مسوى'));
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.feed_recipe_items i
    JOIN public.feed_raw_materials m ON m.id = i.raw_material_id
    WHERE i.recipe_id=p_recipe_id AND m.unit_cost = 0 AND m.stock > 0
  ) THEN
    issues := issues || jsonb_build_array(jsonb_build_object('code','ZERO_COST','msg','خامة بتكلفة صفر مع رصيد موجب'));
  END IF;

  -- If recipe is linked to invoice 164 (still needs_review), block activation
  v_inv := v_rec.source_invoice;
  IF v_inv = '164' OR v_inv ILIKE '%164%' THEN
    IF EXISTS (SELECT 1 FROM public.feed_invoice_batches WHERE invoice_no='164' AND status='needs_review') THEN
      issues := issues || jsonb_build_array(jsonb_build_object('code','INVOICE_164_PENDING','msg','فاتورة 164 لا تزال needs_review'));
    END IF;
  END IF;

  RETURN jsonb_build_object('ok', jsonb_array_length(issues)=0, 'issues', issues);
END $function$;

CREATE OR REPLACE FUNCTION public.validate_meat_bom(p_product_code text, p_version integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE issues jsonb := '[]'::jsonb; v_count int;
BEGIN
  PERFORM public.deny_shipping_clerk();
  -- product must have a barcode & be active
  IF NOT EXISTS (
    SELECT 1 FROM public.meat_factory_products
    WHERE product_code = p_product_code AND is_active = true
      AND barcode IS NOT NULL AND length(trim(barcode)) > 0
  ) THEN
    issues := issues || jsonb_build_array(jsonb_build_object('code','MISSING_BARCODE','msg','المنتج بدون باركود أو غير مفعل'));
  END IF;

  -- recipe lines must exist with material_code & unit
  SELECT COUNT(*) INTO v_count FROM public.meat_factory_recipes
    WHERE product_code=p_product_code AND version=p_version;
  IF v_count = 0 THEN
    issues := issues || jsonb_build_array(jsonb_build_object('code','NO_LINES','msg','لا توجد بنود فى هذه النسخة'));
  END IF;
  IF EXISTS (SELECT 1 FROM public.meat_factory_recipes
             WHERE product_code=p_product_code AND version=p_version
               AND line_type='Input'
               AND (material_code IS NULL OR length(trim(material_code))=0 OR unit IS NULL)) THEN
    issues := issues || jsonb_build_array(jsonb_build_object('code','INVALID_LINE','msg','بنود بدون material_code أو وحدة'));
  END IF;

  -- materials must not have negative stock or zero cost with stock
  IF EXISTS (
    SELECT 1 FROM public.meat_factory_recipes r
    JOIN public.meat_factory_raw_materials m ON m.material_code = r.material_code
    WHERE r.product_code=p_product_code AND r.version=p_version AND r.line_type='Input'
      AND m.stock < 0
  ) THEN
    issues := issues || jsonb_build_array(jsonb_build_object('code','NEGATIVE_STOCK','msg','خامة فى الوصفة برصيد سالب غير مسوى'));
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.meat_factory_recipes r
    JOIN public.meat_factory_raw_materials m ON m.material_code = r.material_code
    WHERE r.product_code=p_product_code AND r.version=p_version AND r.line_type='Input'
      AND m.avg_unit_cost = 0 AND m.stock > 0
  ) THEN
    issues := issues || jsonb_build_array(jsonb_build_object('code','ZERO_COST','msg','خامة بتكلفة صفر مع رصيد موجب'));
  END IF;

  RETURN jsonb_build_object('ok', jsonb_array_length(issues)=0, 'issues', issues);
END $function$;
