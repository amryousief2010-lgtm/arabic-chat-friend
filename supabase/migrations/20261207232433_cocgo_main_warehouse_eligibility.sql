-- cocgo eligibility = orders that go out from the MAIN warehouse for delivery (م. عمرو t711u),
-- NOT orders.shipping_company. Agouza (العجوزة / Zodex) and pickups never go to cocgo.

ALTER TABLE public.cocgo_settings ADD COLUMN IF NOT EXISTS main_warehouse_id uuid REFERENCES public.warehouses(id);
UPDATE public.cocgo_settings s SET main_warehouse_id = w.id
  FROM public.warehouses w WHERE w.name = 'المخزن الرئيسي - المقر' AND s.main_warehouse_id IS NULL;

CREATE OR REPLACE FUNCTION public.cocgo_is_courier_order(p_source_warehouse_id uuid, p_fulfillment_type text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT p_source_warehouse_id IS NOT NULL
     AND p_source_warehouse_id = (SELECT main_warehouse_id FROM public.cocgo_settings WHERE id)
     AND coalesce(p_fulfillment_type, 'delivery') = 'delivery';
$f$;
REVOKE ALL ON FUNCTION public.cocgo_is_courier_order(uuid, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.cocgo_orders_autoassign() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v_set public.cocgo_settings; v_n int; v_c record; v_id uuid; v_a record;
        v_new_ok boolean; v_old_ok boolean;
BEGIN
  BEGIN
    v_new_ok := public.cocgo_is_courier_order(NEW.source_warehouse_id, NEW.fulfillment_type);

    -- the order left the main-warehouse delivery path (moved to Agouza / became pickup) or was cancelled:
    -- release an assignment the courier has not started
    IF TG_OP = 'UPDATE' THEN
      v_old_ok := public.cocgo_is_courier_order(OLD.source_warehouse_id, OLD.fulfillment_type);
      IF (v_old_ok AND NOT v_new_ok) OR (NEW.status = 'cancelled' AND OLD.status IS DISTINCT FROM 'cancelled' AND v_old_ok) THEN
        FOR v_a IN SELECT id, courier_id FROM public.cocgo_assignments
                    WHERE order_id = NEW.id AND status IN ('assigned','postponed') FOR UPDATE LOOP
          UPDATE public.cocgo_assignments SET status = 'unassigned', closed_at = now(), updated_at = now(),
                 reason = CASE WHEN NEW.status = 'cancelled' THEN 'أُلغي الطلب من المبيعات' ELSE 'الطلب لم يعد توصيلاً من المخزن الرئيسي' END
           WHERE id = v_a.id;
          PERFORM public._cocgo_log(v_a.id, NEW.id, v_a.courier_id, 'unassigned', jsonb_build_object('auto', true));
        END LOOP;
        RETURN NULL;
      END IF;
    END IF;

    IF NOT v_new_ok OR NEW.status IS DISTINCT FROM 'pending' THEN RETURN NULL; END IF;
    SELECT * INTO v_set FROM public.cocgo_settings WHERE id;
    IF NOT coalesce(v_set.auto_assign,false) OR NEW.created_at < v_set.auto_assign_from THEN RETURN NULL; END IF;
    IF EXISTS (SELECT 1 FROM public.cocgo_assignments WHERE order_id = NEW.id
                AND status IN ('assigned','out_for_delivery','postponed','delivered')) THEN RETURN NULL; END IF;

    SELECT count(*) INTO v_n FROM public.cocgo_couriers WHERE active;
    IF v_n = 1 THEN
      SELECT id, user_id INTO v_c FROM public.cocgo_couriers WHERE active;
      INSERT INTO public.cocgo_assignments(order_id, courier_id, expected_amount, assigned_by, reason, auto_assigned, fee_status)
      VALUES (NEW.id, v_c.id, 0, NULL, 'إسناد تلقائي (مندوب واحد نشط)', true, 'pending_courier') RETURNING id INTO v_id;
      PERFORM public._cocgo_log(v_id, NEW.id, v_c.id, 'auto_assigned', jsonb_build_object('order_number', NEW.order_number));
      INSERT INTO public.notifications(title, description, type, order_id, target_user_id)
      VALUES ('🛵 طلب جديد للتوصيل', 'الطلب ' || coalesce(NEW.order_number,'') || ' — أكّد مبلغ التوصيل', 'cocgo_new_delivery', NEW.id, v_c.user_id);
    ELSIF v_n > 1 THEN
      INSERT INTO public.notifications(title, description, type, order_id)
      VALUES ('🛵 طلب توصيل من المخزن الرئيسي بحاجة لإسناد', 'الطلب ' || coalesce(NEW.order_number,'') || ' — يوجد أكثر من مندوب نشط، اختر المندوب',
              'cocgo_needs_assignment', NEW.id);
    END IF;
  EXCEPTION WHEN others THEN
    RAISE WARNING 'cocgo auto-assign skipped for %: %', NEW.id, SQLERRM;
  END;
  RETURN NULL;
END $f$;

DROP TRIGGER IF EXISTS trg_cocgo_autoassign ON public.orders;
CREATE TRIGGER trg_cocgo_autoassign AFTER INSERT OR UPDATE OF source_warehouse_id, fulfillment_type, status ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.cocgo_orders_autoassign();

-- manual assignment only for main-warehouse delivery orders
CREATE OR REPLACE FUNCTION public.cocgo_assign_order(p_order_id uuid, p_courier_id uuid, p_expected_amount numeric DEFAULT NULL::numeric, p_note text DEFAULT NULL::text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_o record; v_id uuid; v_old record;
BEGIN
  IF NOT public.cocgo_is_dispatcher(auth.uid()) AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'صلاحية غير كافية لإسناد الطلبات' USING ERRCODE = '42501';
  END IF;
  SELECT id, status, source_warehouse_id, fulfillment_type INTO v_o FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'الطلب غير موجود'; END IF;
  IF v_o.status IN ('delivered','cancelled') THEN RAISE EXCEPTION 'لا يمكن إسناد طلب حالته %', v_o.status; END IF;
  IF NOT public.cocgo_is_courier_order(v_o.source_warehouse_id, v_o.fulfillment_type) THEN
    RAISE EXCEPTION 'cocgo للمندوب الخاص الذي يوصّل طلبات المخزن الرئيسي فقط (الطلب ليس توصيلاً من المخزن الرئيسي)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.cocgo_couriers WHERE id = p_courier_id AND active) THEN
    RAISE EXCEPTION 'المندوب غير موجود أو غير نشط';
  END IF;
  FOR v_old IN SELECT id, courier_id FROM public.cocgo_assignments
                WHERE order_id = p_order_id AND status IN ('assigned','out_for_delivery','postponed') FOR UPDATE LOOP
    UPDATE public.cocgo_assignments SET status = 'unassigned', closed_at = now(), updated_at = now(),
           reason = coalesce(p_note, 'أعيد الإسناد') WHERE id = v_old.id;
    PERFORM public._cocgo_log(v_old.id, p_order_id, v_old.courier_id, 'unassigned', '{}'::jsonb);
  END LOOP;
  INSERT INTO public.cocgo_assignments(order_id, courier_id, expected_amount, assigned_by, reason, fee_status)
  VALUES (p_order_id, p_courier_id, coalesce(p_expected_amount, public.cocgo_expected_amount(p_order_id), 0), auth.uid(), p_note, 'pending_courier')
  RETURNING id INTO v_id;
  PERFORM public._cocgo_log(v_id, p_order_id, p_courier_id, 'assigned', jsonb_build_object('note', p_note));
  RETURN v_id;
END $function$;
