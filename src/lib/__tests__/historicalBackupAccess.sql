-- Live read-only regression check: each backup must remain inaccessible to
-- ordinary app users, with row protections and trusted recovery access intact.
-- A failed rule raises division by zero rather than silently passing.
SELECT targets.table_name,
       1 / COALESCE((
         c.relrowsecurity
         AND NOT has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE')
         AND NOT has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')
         AND has_table_privilege('service_role', c.oid, 'SELECT')
         AND has_table_privilege('service_role', c.oid, 'INSERT')
         AND has_table_privilege('service_role', c.oid, 'UPDATE')
         AND has_table_privilege('service_role', c.oid, 'DELETE')
       )::integer, 0) AS passed
FROM (VALUES
  ('_bak_20261006_fn_receive_slaughter_output'),
  ('backup_store_friday_inventory_items_20261002'),
  ('bak_mfg_transfer_20261007_0001_invoices')
) AS targets(table_name)
LEFT JOIN pg_class c ON c.oid = to_regclass('public.' || targets.table_name);
