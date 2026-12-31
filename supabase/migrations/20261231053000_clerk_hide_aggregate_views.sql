-- Round 32: aggregate views return a zero row even when RLS hides every source row.
-- Hide those rows from a shipping clerk only. Other roles keep the same counts.
-- Apply on rehearsal only. No production apply.
-- Rollback: restore the previous view definitions without the clerk guard.

CREATE OR REPLACE VIEW public.v_feed_internal_balances
WITH (security_invoker = true) AS
SELECT * FROM (
 WITH supplied AS (
         SELECT
                CASE fs.destination_type
                    WHEN 'brooding_feed_store'::text THEN 'brooding'::text
                    WHEN 'slaughterhouse_feed_store'::text THEN 'slaughterhouse'::text
                    WHEN 'mother_farm_feed_store'::text THEN 'mother_farm'::text
                    ELSE NULL::text
                END AS department_type,
            sum(fsi.quantity * COALESCE(fsi.unit_price, 0::numeric)) AS total_supplied_value,
            count(DISTINCT fs.id) AS supply_invoices_count,
            max(fs.sale_date) AS last_supply_date
           FROM feed_sales fs
             JOIN feed_sale_items fsi ON fsi.sale_id = fs.id
          WHERE fs.destination_type = ANY (ARRAY['brooding_feed_store'::text, 'slaughterhouse_feed_store'::text, 'mother_farm_feed_store'::text])
          GROUP BY (
                CASE fs.destination_type
                    WHEN 'brooding_feed_store'::text THEN 'brooding'::text
                    WHEN 'slaughterhouse_feed_store'::text THEN 'slaughterhouse'::text
                    WHEN 'mother_farm_feed_store'::text THEN 'mother_farm'::text
                    ELSE NULL::text
                END)
        ), paid AS (
         SELECT feed_internal_payments.department_type,
            sum(feed_internal_payments.amount) FILTER (WHERE feed_internal_payments.status = 'approved'::text) AS total_paid,
            max(feed_internal_payments.payment_date) FILTER (WHERE feed_internal_payments.status = 'approved'::text) AS last_payment_date,
            count(*) FILTER (WHERE feed_internal_payments.status = 'pending'::text) AS pending_payments_count
           FROM feed_internal_payments
          GROUP BY feed_internal_payments.department_type
        )
 SELECT d.department_type,
        CASE d.department_type
            WHEN 'brooding'::text THEN 'حضانات التسمين'::text
            WHEN 'slaughterhouse'::text THEN 'مخزن علف المجزر'::text
            WHEN 'mother_farm'::text THEN 'مزرعة الأمهات'::text
            ELSE NULL::text
        END AS department_label,
    COALESCE(s.total_supplied_value, 0::numeric) AS total_supplied_value,
    COALESCE(p.total_paid, 0::numeric) AS total_paid,
    COALESCE(s.total_supplied_value, 0::numeric) - COALESCE(p.total_paid, 0::numeric) AS remaining_debt,
    s.last_supply_date,
    p.last_payment_date,
    COALESCE(s.supply_invoices_count, 0::bigint) AS supply_invoices_count,
    COALESCE(p.pending_payments_count, 0::bigint) AS pending_payments_count,
        CASE
            WHEN (COALESCE(s.total_supplied_value, 0::numeric) - COALESCE(p.total_paid, 0::numeric)) <= 0::numeric THEN 'no_debt'::text
            WHEN COALESCE(p.total_paid, 0::numeric) = 0::numeric THEN 'unpaid'::text
            ELSE 'partially_paid'::text
        END AS account_status
   FROM ( VALUES ('brooding'::text), ('slaughterhouse'::text), ('mother_farm'::text)) d(department_type)
     LEFT JOIN supplied s USING (department_type)
     LEFT JOIN paid p USING (department_type)
) clerk_guard
WHERE NOT public.shipping_clerk_only();

CREATE OR REPLACE VIEW public.v_hatchery_dashboard_kpis
WITH (security_invoker = true) AS
SELECT * FROM (
 WITH s AS (
         SELECT hatchery_pricing_settings.id,
            hatchery_pricing_settings.infertile_egg_price,
            hatchery_pricing_settings.chick_price,
            hatchery_pricing_settings.completed_unhatched_price,
            hatchery_pricing_settings.daily_brooding_price,
            hatchery_pricing_settings.candling_day,
            hatchery_pricing_settings.transfer_to_hatcher_day,
            hatchery_pricing_settings.hatcher_duration_hours,
            hatchery_pricing_settings.version,
            hatchery_pricing_settings.updated_by,
            hatchery_pricing_settings.updated_at,
            hatchery_pricing_settings.created_at
           FROM hatchery_pricing_settings
          ORDER BY hatchery_pricing_settings.updated_at DESC
         LIMIT 1
        ), lots AS (
         SELECT l.id,
            l.batch_id,
            l.owner_type,
            l.client_id,
            l.client_name_snapshot,
            l.source,
            l.eggs_in,
            l.infertile_eggs,
            l.infertile_edible,
            l.infertile_inedible,
            l.fertile_eggs,
            l.candling_notes,
            l.candling_recorded_at,
            l.candling_by,
            l.hatcher_machine_no,
            l.transferred_to_hatcher_at,
            l.transferred_to_hatcher_by,
            l.transferred_count,
            l.chicks_hatched,
            l.completed_unhatched,
            l.hatcher_out_at,
            l.hatcher_out_by,
            l.brooding_in_at,
            l.brooding_out_at,
            l.brooding_days,
            l.invoice_id,
            l.cancelled,
            l.created_at,
            l.updated_at,
            b.status AS batch_status,
            b.entry_date
           FROM hatchery_batch_lots l
             JOIN hatchery_batches b ON b.id = l.batch_id
          WHERE NOT l.cancelled AND b.status <> 'cancelled'::text
        )
 SELECT ( SELECT COALESCE(sum(lots.eggs_in), 0::bigint) AS "coalesce"
           FROM lots
          WHERE lots.batch_status = ANY (ARRAY['incubating'::text, 'candled'::text])) AS eggs_in_incubators,
    ( SELECT COALESCE(sum(lots.eggs_in), 0::bigint) AS "coalesce"
           FROM lots
          WHERE lots.owner_type = 'capital_ostrich'::text AND (lots.batch_status = ANY (ARRAY['incubating'::text, 'candled'::text]))) AS internal_eggs,
    ( SELECT COALESCE(sum(lots.eggs_in), 0::bigint) AS "coalesce"
           FROM lots
          WHERE lots.owner_type = 'external_client'::text AND (lots.batch_status = ANY (ARRAY['incubating'::text, 'candled'::text]))) AS external_eggs,
    ( SELECT count(DISTINCT l.batch_id) AS count
           FROM lots l,
            s
          WHERE l.batch_status = 'incubating'::text AND l.candling_recorded_at IS NULL AND (l.entry_date + s.candling_day) <= CURRENT_DATE) AS batches_awaiting_candling,
    ( SELECT count(DISTINCT l.batch_id) AS count
           FROM lots l,
            s
          WHERE (l.batch_status = ANY (ARRAY['incubating'::text, 'candled'::text])) AND l.transferred_to_hatcher_at IS NULL AND (l.entry_date + s.transfer_to_hatcher_day) <= CURRENT_DATE) AS batches_awaiting_hatcher,
    ( SELECT COALESCE(sum(lots.transferred_count), 0::bigint) AS "coalesce"
           FROM lots
          WHERE lots.batch_status = 'in_hatcher'::text) AS in_hatcher,
    ( SELECT COALESCE(sum(lots.chicks_hatched), 0::bigint) AS "coalesce"
           FROM lots
          WHERE lots.brooding_in_at IS NOT NULL AND lots.brooding_out_at IS NULL) AS in_brooding,
    ( SELECT COALESCE(sum(lots.chicks_hatched), 0::bigint) AS "coalesce"
           FROM lots
          WHERE lots.hatcher_out_at >= date_trunc('month'::text, now())) AS chicks_this_month,
    ( SELECT
                CASE
                    WHEN sum(lots.fertile_eggs) > 0 THEN round(sum(lots.chicks_hatched)::numeric / sum(lots.fertile_eggs)::numeric * 100::numeric, 1)
                    ELSE 0::numeric
                END AS "case"
           FROM lots
          WHERE lots.fertile_eggs IS NOT NULL) AS hatch_rate_pct,
    ( SELECT COALESCE(sum(hatchery_client_invoices.total_amount), 0::numeric) AS "coalesce"
           FROM hatchery_client_invoices) AS invoices_total,
    ( SELECT COALESCE(sum(hatchery_client_invoices.paid_amount), 0::numeric) AS "coalesce"
           FROM hatchery_client_invoices) AS invoices_paid,
    ( SELECT COALESCE(sum(hatchery_client_invoices.discount_amount), 0::numeric) AS "coalesce"
           FROM hatchery_client_invoices) AS invoices_discount,
    ( SELECT COALESCE(sum(hatchery_client_invoices.remaining_amount), 0::numeric) AS "coalesce"
           FROM hatchery_client_invoices) AS invoices_remaining
) clerk_guard
WHERE NOT public.shipping_clerk_only();

CREATE OR REPLACE VIEW public.v_lab_external_summary
WITH (security_invoker = true) AS
SELECT * FROM (
 SELECT COALESCE(sum(amount - deposited_amount), 0::numeric) AS total_outstanding,
    COALESCE(sum(amount), 0::numeric) AS total_collected,
    COALESCE(sum(deposited_amount), 0::numeric) AS total_deposited,
    count(*) FILTER (WHERE status <> 'fully_deposited'::lab_external_status) AS open_count
   FROM lab_treasury_external_collections
) clerk_guard
WHERE NOT public.shipping_clerk_only();

CREATE OR REPLACE VIEW public.v_lab_treasury_balances
WITH (security_invoker = true) AS
SELECT * FROM (
 WITH pm AS (
         SELECT unnest(ARRAY['cash'::text, 'vodafone_cash'::text, 'instapay'::text, 'bank_transfer'::text])::lab_treasury_payment_method AS payment_method
        ), opens AS (
         SELECT 'cash'::lab_treasury_payment_method AS payment_method,
            COALESCE(sum(lab_treasury_opening_balances.cash_amount), 0::numeric) AS opening_balance
           FROM lab_treasury_opening_balances
          WHERE lab_treasury_opening_balances.status = 'approved'::lab_treasury_status
        UNION ALL
         SELECT 'vodafone_cash'::lab_treasury_payment_method AS lab_treasury_payment_method,
            COALESCE(sum(lab_treasury_opening_balances.vodafone_cash_amount), 0::numeric) AS "coalesce"
           FROM lab_treasury_opening_balances
          WHERE lab_treasury_opening_balances.status = 'approved'::lab_treasury_status
        UNION ALL
         SELECT 'instapay'::lab_treasury_payment_method AS lab_treasury_payment_method,
            COALESCE(sum(lab_treasury_opening_balances.instapay_amount), 0::numeric) AS "coalesce"
           FROM lab_treasury_opening_balances
          WHERE lab_treasury_opening_balances.status = 'approved'::lab_treasury_status
        UNION ALL
         SELECT 'bank_transfer'::lab_treasury_payment_method AS lab_treasury_payment_method,
            COALESCE(sum(lab_treasury_opening_balances.bank_transfer_amount), 0::numeric) AS "coalesce"
           FROM lab_treasury_opening_balances
          WHERE lab_treasury_opening_balances.status = 'approved'::lab_treasury_status
        ), mvs AS (
         SELECT lab_treasury_movements.payment_method,
            COALESCE(sum(
                CASE
                    WHEN lab_treasury_movements.movement_type = 'income'::lab_treasury_movement_type AND lab_treasury_movements.status = 'approved'::lab_treasury_status THEN lab_treasury_movements.amount
                    WHEN lab_treasury_movements.movement_type = 'expense'::lab_treasury_movement_type AND lab_treasury_movements.status = 'approved'::lab_treasury_status THEN - lab_treasury_movements.amount
                    ELSE 0::numeric
                END), 0::numeric) AS net_movements,
            COALESCE(sum(
                CASE
                    WHEN lab_treasury_movements.movement_type = 'income'::lab_treasury_movement_type AND (lab_treasury_movements.status = ANY (ARRAY['approved'::lab_treasury_status, 'pending'::lab_treasury_status])) THEN lab_treasury_movements.amount
                    WHEN lab_treasury_movements.movement_type = 'expense'::lab_treasury_movement_type AND (lab_treasury_movements.status = ANY (ARRAY['approved'::lab_treasury_status, 'pending'::lab_treasury_status])) THEN - lab_treasury_movements.amount
                    ELSE 0::numeric
                END), 0::numeric) AS net_movements_estimated
           FROM lab_treasury_movements
          GROUP BY lab_treasury_movements.payment_method
        )
 SELECT pm.payment_method,
    COALESCE(max(opens.opening_balance), 0::numeric) AS opening_balance,
    COALESCE(max(mvs.net_movements), 0::numeric) AS net_movements,
    COALESCE(max(opens.opening_balance), 0::numeric) + COALESCE(max(mvs.net_movements), 0::numeric) AS official_balance,
    COALESCE(max(opens.opening_balance), 0::numeric) + COALESCE(max(mvs.net_movements), 0::numeric) AS balance_approved,
    COALESCE(max(opens.opening_balance), 0::numeric) + COALESCE(max(mvs.net_movements_estimated), 0::numeric) AS balance_estimated
   FROM pm
     LEFT JOIN opens ON opens.payment_method = pm.payment_method
     LEFT JOIN mvs ON mvs.payment_method = pm.payment_method
  GROUP BY pm.payment_method
) clerk_guard
WHERE NOT public.shipping_clerk_only();

CREATE OR REPLACE VIEW public.v_lab_treasury_dashboard
WITH (security_invoker = true) AS
SELECT * FROM (
 WITH today_range AS (
         SELECT (now() AT TIME ZONE 'Africa/Cairo'::text)::date AS d
        ), month_range AS (
         SELECT date_trunc('month'::text, (now() AT TIME ZONE 'Africa/Cairo'::text)::date::timestamp with time zone)::date AS m_start
        )
 SELECT COALESCE(sum(
        CASE
            WHEN movement_date = (( SELECT today_range.d
               FROM today_range)) AND movement_type = 'income'::lab_treasury_movement_type AND status = 'approved'::lab_treasury_status THEN amount
            ELSE NULL::numeric
        END), 0::numeric) AS income_today,
    COALESCE(sum(
        CASE
            WHEN movement_date = (( SELECT today_range.d
               FROM today_range)) AND movement_type = 'expense'::lab_treasury_movement_type AND status = 'approved'::lab_treasury_status THEN amount
            ELSE NULL::numeric
        END), 0::numeric) AS expense_today,
    COALESCE(sum(
        CASE
            WHEN movement_date >= (( SELECT month_range.m_start
               FROM month_range)) AND movement_type = 'income'::lab_treasury_movement_type AND status = 'approved'::lab_treasury_status THEN amount
            ELSE NULL::numeric
        END), 0::numeric) AS income_month,
    COALESCE(sum(
        CASE
            WHEN movement_date >= (( SELECT month_range.m_start
               FROM month_range)) AND movement_type = 'expense'::lab_treasury_movement_type AND status = 'approved'::lab_treasury_status THEN amount
            ELSE NULL::numeric
        END), 0::numeric) AS expense_month,
    COALESCE(sum(
        CASE
            WHEN income_category = 'hatching'::lab_treasury_income_category AND status = 'approved'::lab_treasury_status THEN amount
            ELSE NULL::numeric
        END), 0::numeric) AS total_hatching_income,
    COALESCE(sum(
        CASE
            WHEN income_category = 'chick_sales'::lab_treasury_income_category AND status = 'approved'::lab_treasury_status THEN amount
            ELSE NULL::numeric
        END), 0::numeric) AS total_chick_sales_income,
    COALESCE(sum(
        CASE
            WHEN movement_type = 'income'::lab_treasury_movement_type AND status = 'approved'::lab_treasury_status THEN amount
            WHEN movement_type = 'expense'::lab_treasury_movement_type AND status = 'approved'::lab_treasury_status THEN - amount
            ELSE NULL::numeric
        END), 0::numeric) AS total_balance
   FROM lab_treasury_movements m
) clerk_guard
WHERE NOT public.shipping_clerk_only();

CREATE OR REPLACE VIEW public.v_mother_farm_feed_balance
WITH (security_invoker = true) AS
SELECT * FROM (
 SELECT COALESCE(sum(
        CASE
            WHEN movement_type = ANY (ARRAY['in'::text, 'adjust_up'::text]) THEN weight_kg
            WHEN movement_type = ANY (ARRAY['daily_consumption'::text, 'adjust_down'::text]) THEN - weight_kg
            ELSE 0::numeric
        END), 0::numeric) AS balance_kg,
    ( SELECT mother_farm_feed_movements_1.created_at
           FROM mother_farm_feed_movements mother_farm_feed_movements_1
          WHERE mother_farm_feed_movements_1.movement_type = 'in'::text
          ORDER BY mother_farm_feed_movements_1.created_at DESC
         LIMIT 1) AS last_supply_at,
    ( SELECT mother_farm_feed_movements_1.weight_kg
           FROM mother_farm_feed_movements mother_farm_feed_movements_1
          WHERE mother_farm_feed_movements_1.movement_type = 'in'::text
          ORDER BY mother_farm_feed_movements_1.created_at DESC
         LIMIT 1) AS last_supply_kg,
    ( SELECT mother_farm_feed_movements_1.consumption_day
           FROM mother_farm_feed_movements mother_farm_feed_movements_1
          WHERE mother_farm_feed_movements_1.movement_type = 'daily_consumption'::text
          ORDER BY mother_farm_feed_movements_1.consumption_day DESC
         LIMIT 1) AS last_consumption_day,
    ( SELECT mother_farm_feed_movements_1.weight_kg
           FROM mother_farm_feed_movements mother_farm_feed_movements_1
          WHERE mother_farm_feed_movements_1.movement_type = 'daily_consumption'::text
          ORDER BY mother_farm_feed_movements_1.consumption_day DESC
         LIMIT 1) AS last_consumption_kg
   FROM mother_farm_feed_movements
) clerk_guard
WHERE NOT public.shipping_clerk_only();

CREATE OR REPLACE VIEW public.v_slaughter_custody_balance
WITH (security_invoker = true) AS
SELECT * FROM (
 SELECT COALESCE(( SELECT sum(slaughter_custody_opening_balances.total_amount) AS sum
           FROM slaughter_custody_opening_balances
          WHERE slaughter_custody_opening_balances.status = 'approved'::slaughter_custody_status), 0::numeric) - COALESCE(( SELECT sum(slaughter_custody_expenses.amount) AS sum
           FROM slaughter_custody_expenses
          WHERE slaughter_custody_expenses.status = 'approved'::slaughter_custody_status), 0::numeric) AS current_balance,
    COALESCE(( SELECT sum(slaughter_custody_opening_balances.total_amount) AS sum
           FROM slaughter_custody_opening_balances
          WHERE slaughter_custody_opening_balances.status = 'approved'::slaughter_custody_status), 0::numeric) AS total_opening,
    COALESCE(( SELECT sum(slaughter_custody_expenses.amount) AS sum
           FROM slaughter_custody_expenses
          WHERE slaughter_custody_expenses.status = 'approved'::slaughter_custody_status), 0::numeric) AS total_approved_expenses
) clerk_guard
WHERE NOT public.shipping_clerk_only();

CREATE OR REPLACE VIEW public.v_slaughter_custody_week_usage
WITH (security_invoker = true) AS
SELECT * FROM (
 WITH cur AS (
         SELECT date_trunc('week'::text, CURRENT_DATE::timestamp with time zone)::date AS ws,
            (date_trunc('week'::text, CURRENT_DATE::timestamp with time zone) + '6 days'::interval)::date AS we
        )
 SELECT ws AS week_start_date,
    we AS week_end_date,
    COALESCE(( SELECT slaughter_custody_weekly_limits.limit_amount
           FROM slaughter_custody_weekly_limits
          WHERE slaughter_custody_weekly_limits.week_start_date = cur.ws), 0::numeric) AS limit_amount,
    COALESCE(( SELECT sum(slaughter_custody_expenses.amount) AS sum
           FROM slaughter_custody_expenses
          WHERE slaughter_custody_expenses.week_start_date = cur.ws AND slaughter_custody_expenses.status = 'approved'::slaughter_custody_status), 0::numeric) AS approved_total,
    COALESCE(( SELECT sum(slaughter_custody_expenses.amount) AS sum
           FROM slaughter_custody_expenses
          WHERE slaughter_custody_expenses.week_start_date = cur.ws AND (slaughter_custody_expenses.status = ANY (ARRAY['pending_review'::slaughter_custody_status, 'clarification_needed'::slaughter_custody_status, 'over_limit_pending'::slaughter_custody_status]))), 0::numeric) AS pending_total
   FROM cur
) clerk_guard
WHERE NOT public.shipping_clerk_only();
