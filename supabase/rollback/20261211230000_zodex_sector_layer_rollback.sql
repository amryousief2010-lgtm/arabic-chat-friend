-- Rollback for 20261211230000_zodex_sector_layer.sql (rehearsal/prod). Drops only objects created there.
DROP FUNCTION IF EXISTS public.zodex_prefill_order_sectors(integer, boolean);
DROP FUNCTION IF EXISTS public.zodex_set_order_sector(uuid, integer, boolean);
DROP FUNCTION IF EXISTS public.zodex_suggest_sector(text, text, text);
DROP INDEX IF EXISTS public.orders_zodex_sector_idx;
ALTER TABLE public.orders
  DROP COLUMN IF EXISTS zodex_sector_basis,
  DROP COLUMN IF EXISTS zodex_sector_confirmed_at,
  DROP COLUMN IF EXISTS zodex_sector_confirmed_by,
  DROP COLUMN IF EXISTS zodex_sector_confirmed,
  DROP COLUMN IF EXISTS zodex_sector_id;
DROP TABLE IF EXISTS public.zodex_sector_city_map;
DROP TABLE IF EXISTS public.zodex_sectors;
DROP FUNCTION IF EXISTS public.zodex_sectors_fill_norm();
DROP FUNCTION IF EXISTS public.zodex_norm(text);
