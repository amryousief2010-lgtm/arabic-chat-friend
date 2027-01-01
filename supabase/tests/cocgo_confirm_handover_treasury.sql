-- cocgo handover confirm always posts a warehouse treasury txn.
-- Confirm with p_post_treasury=false still creates exactly one txn whose
-- amount equals received. A second confirm does not duplicate. Amount 0
-- is rejected and creates no txn. Inserts roll back.

BEGIN;
SET LOCAL session_replication_role = replica;

DO $$
DECLARE
  v_acct uuid := '00000000-0000-4000-8000-00000000c0a1';
  v_courier_user uuid := '00000000-0000-4000-8000-00000000c0a2';
  v_courier uuid := '00000000-0000-4000-8000-00000000c0a3';
  v_order uuid := '00000000-0000-4000-8000-00000000c0a4';
  v_order0 uuid := '00000000-0000-4000-8000-00000000c0a5';
  v_asg uuid := '00000000-0000-4000-8000-00000000c0a6';
  v_asg0 uuid := '00000000-0000-4000-8000-00000000c0a7';
  v_h uuid := '00000000-0000-4000-8000-00000000c0a8';
  v_h0 uuid := '00000000-0000-4000-8000-00000000c0a9';
  v_res jsonb;
  v_n int;
  v_amt numeric;
  v_ref text;
  v_txn uuid;
  v_err text;
  v_raised boolean;
BEGIN
  IF has_function_privilege('anon', 'public.cocgo_confirm_handover(uuid,numeric,text,boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon can execute cocgo_confirm_handover';
  END IF;
  IF has_function_privilege('public', 'public.cocgo_confirm_handover(uuid,numeric,text,boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'PUBLIC can execute cocgo_confirm_handover';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.cocgo_confirm_handover(uuid,numeric,text,boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated cannot execute cocgo_confirm_handover';
  END IF;

  INSERT INTO auth.users (id, email) VALUES
    (v_acct, 'cocgo-handover-acct@example.com'),
    (v_courier_user, 'cocgo-handover-courier@example.com');

  INSERT INTO public.user_roles (user_id, role) VALUES
    (v_acct, 'accountant'),
    (v_courier_user, 'cocgo_courier');

  INSERT INTO public.cocgo_couriers (id, user_id, full_name, phone, active)
  VALUES (v_courier, v_courier_user, 'مندوب خزنة', '01000000001', true);

  INSERT INTO public.orders (id, order_number, status, total)
  VALUES
    (v_order, 'COCGO-HO-1', 'delivered', 150),
    (v_order0, 'COCGO-HO-0', 'delivered', 0);

  INSERT INTO public.cocgo_assignments (id, order_id, courier_id, status, expected_amount, amount_collected, payment_method)
  VALUES
    (v_asg, v_order, v_courier, 'delivered', 150, 150, 'cash'),
    (v_asg0, v_order0, v_courier, 'delivered', 0, 0, 'cash');

  INSERT INTO public.cocgo_handovers (id, courier_id, status, cash_collected, shipping_kept, expected_cash, declared_amount)
  VALUES
    (v_h, v_courier, 'pending', 150, 0, 150, 150);

  INSERT INTO public.cocgo_handover_lines (handover_id, assignment_id, order_id, payment_method, amount_collected, shipping_kept)
  VALUES (v_h, v_asg, v_order, 'cash', 150, 0);

  UPDATE public.cocgo_assignments SET handover_id = v_h WHERE id = v_asg;

  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', v_acct::text, true);

  v_res := public.cocgo_confirm_handover(v_h, 150, NULL, false);
  IF coalesce((v_res->>'ok')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'confirm with p_post_treasury=false failed: %', v_res;
  END IF;
  v_txn := (v_res->>'treasury_txn_id')::uuid;
  IF v_txn IS NULL THEN
    RAISE EXCEPTION 'confirm did not return treasury_txn_id: %', v_res;
  END IF;

  SELECT count(*), min(amount), min(reference)
    INTO v_n, v_amt, v_ref
    FROM public.main_warehouse_treasury_txns
   WHERE reference = 'cocgo:' || v_h::text;
  IF v_n <> 1 THEN RAISE EXCEPTION 'expected exactly one treasury txn, got %', v_n; END IF;
  IF v_amt <> 150 THEN RAISE EXCEPTION 'treasury amount % <> received 150', v_amt; END IF;
  IF v_ref IS DISTINCT FROM 'cocgo:' || v_h::text THEN
    RAISE EXCEPTION 'treasury reference %', v_ref;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.main_warehouse_treasury_txns
     WHERE id = v_txn AND direction = 'in' AND category = 'courier_deposit' AND status = 'posted' AND amount = 150
  ) THEN
    RAISE EXCEPTION 'treasury txn % is not a posted courier_deposit in', v_txn;
  END IF;
  IF (SELECT treasury_txn_id FROM public.cocgo_handovers WHERE id = v_h) IS DISTINCT FROM v_txn THEN
    RAISE EXCEPTION 'handover treasury_txn_id was not stored';
  END IF;
  IF (SELECT status FROM public.cocgo_handovers WHERE id = v_h) IS DISTINCT FROM 'confirmed' THEN
    RAISE EXCEPTION 'handover was not confirmed';
  END IF;

  v_res := public.cocgo_confirm_handover(v_h, 150, NULL, false);
  IF coalesce((v_res->>'idempotent')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'second confirm was not idempotent: %', v_res;
  END IF;
  SELECT count(*) INTO v_n FROM public.main_warehouse_treasury_txns WHERE reference = 'cocgo:' || v_h::text;
  IF v_n <> 1 THEN RAISE EXCEPTION 'double confirm duplicated treasury txn, count=%', v_n; END IF;

  -- Zero received amount: confirm is rejected and posts nothing.
  UPDATE public.cocgo_handovers SET status = 'confirmed' WHERE id = v_h; -- keep unique pending slot free
  INSERT INTO public.cocgo_handovers (id, courier_id, status, cash_collected, shipping_kept, expected_cash, declared_amount)
  VALUES (v_h0, v_courier, 'pending', 0, 0, 0, 0);
  INSERT INTO public.cocgo_handover_lines (handover_id, assignment_id, order_id, payment_method, amount_collected, shipping_kept)
  VALUES (v_h0, v_asg0, v_order0, 'cash', 0, 0);
  UPDATE public.cocgo_assignments SET handover_id = v_h0 WHERE id = v_asg0;

  v_raised := false;
  BEGIN
    v_res := public.cocgo_confirm_handover(v_h0, 0, NULL, false);
  EXCEPTION WHEN OTHERS THEN
    v_raised := true;
    GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT;
  END;
  IF NOT v_raised THEN
    RAISE EXCEPTION 'zero-amount confirm succeeded: %', v_res;
  END IF;
  IF v_err IS DISTINCT FROM 'لا يمكن تأكيد توريد بمبلغ صفر — ارفض التوريد أو اكتب المبلغ المستلم فعلاً' THEN
    RAISE EXCEPTION 'zero-amount confirm raised unexpected error: %', v_err;
  END IF;
  IF (SELECT status FROM public.cocgo_handovers WHERE id = v_h0) IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'zero-amount confirm changed handover status';
  END IF;
  SELECT count(*) INTO v_n FROM public.main_warehouse_treasury_txns WHERE reference = 'cocgo:' || v_h0::text;
  IF v_n <> 0 THEN RAISE EXCEPTION 'amount 0 created % treasury txn(s)', v_n; END IF;
  IF (SELECT treasury_txn_id FROM public.cocgo_handovers WHERE id = v_h0) IS NOT NULL THEN
    RAISE EXCEPTION 'zero-amount handover stored a treasury_txn_id';
  END IF;

  v_raised := false;
  BEGIN
    v_res := public.cocgo_confirm_handover(v_h0, -1, 'سالب', false);
  EXCEPTION WHEN OTHERS THEN
    v_raised := true;
    GET STACKED DIAGNOSTICS v_err = MESSAGE_TEXT;
  END;
  IF NOT v_raised THEN
    RAISE EXCEPTION 'negative-amount confirm succeeded: %', v_res;
  END IF;
  IF v_err IS DISTINCT FROM 'لا يمكن تأكيد توريد بمبلغ صفر — ارفض التوريد أو اكتب المبلغ المستلم فعلاً' THEN
    RAISE EXCEPTION 'negative-amount confirm raised unexpected error: %', v_err;
  END IF;

  RAISE NOTICE 'COCGO_CONFIRM_HANDOVER_TREASURY_OK';
END $$;

ROLLBACK;
