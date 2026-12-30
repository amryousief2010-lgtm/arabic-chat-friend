ALTER TABLE public._bak_20261006_fn_receive_slaughter_output ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public._bak_20261006_fn_receive_slaughter_output FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public._bak_20261006_fn_receive_slaughter_output TO service_role;
ALTER TABLE public.backup_store_friday_inventory_items_20261002 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.backup_store_friday_inventory_items_20261002 FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.backup_store_friday_inventory_items_20261002 TO service_role;
ALTER TABLE public.bak_mfg_transfer_20261007_0001_invoices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.bak_mfg_transfer_20261007_0001_invoices FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.bak_mfg_transfer_20261007_0001_invoices TO service_role;