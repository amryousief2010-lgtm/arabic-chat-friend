# Zodex sector layer + addBulkShipments dry-run builder

Branch feat/zodex-sector-and-payload. Phases 1-2 of the study /workspace/capital/zodex-api/addBulkShipments_study.md. **Nothing here sends anything to Zodex.**

## Phase 1: sector layer
- Migration 20261211230000_zodex_sector_layer.sql (rollback in supabase/rollback/): zodex_norm(), zodex_sectors (474 rows), zodex_sector_city_map (remembered city -> sector, taught by confirmations), orders.zodex_sector_id / zodex_sector_confirmed / _confirmed_by / _confirmed_at / _basis, RPCs zodex_suggest_sector, zodex_set_order_sector, zodex_prefill_order_sectors (GM/executive only, report or apply UNCONFIRMED suggestions).
- Edge function sync-zodex-sectors: getAllSectors only (one call), allow-listed read action, <= 8 calls/min limiter, auth = cron secret or general/executive manager JWT.
- UI: searchable sector dropdown on the new-order form (delivery from Agouza, Zodex carrier) and an order-details card. The suggestion is pre-filled and unconfirmed; the moderator confirms; each confirmation teaches the mapping. Order history shows «قطاع زودكس».
- Suggestion order: remembered mapping (high) -> unique exact name/keyword (medium) -> unique fuzzy / address hit (low) -> none. Generic cities («الجيزة», «القاهرة») are never remembered.

## Phase 2: dry-run payload builder
- supabase/functions/zodex-build-payload (verify_jwt) + _shared/zodexPayload.ts. Input {order_ids:[...]}, output {dry_run:true, body:{shipments:[...]}, results:[{ok, errors[], warnings[]}]}.
- Fields follow the real Zodex docs (sector_id, phone_1, phone_2, client_name, price, product_name, product_desc, service_type=1, weight "x kg", address, notes, order_id=order_number). Credentials are never part of the body.
- Errors: not Zodex carrier, pickup (excluded until Amr decides), final status, existing waybill, sector missing/unconfirmed/unknown, bad phone, name/address missing, COD not a positive whole number or not equal to subtotal-discount+delivery_fee+extra_charge, prepaid amounts present, weight unknown. Warnings: partial weight, dropped phone_2, city changed after confirmation, duplicate in batch.
- delivery_fee, totals and offer-box prices are only read.

## Prod checklist (needs Amr's «انشر»)
1. Apply the migration on prod, then run sync-zodex-sectors once (needs ZODEX_API_USERNAME/PASSWORD + ZODEX_CRON_SECRET on prod; the read-only API user works).
2. Deploy sync-zodex-sectors and zodex-build-payload, merge the PR so the UI ships.
3. Optionally run zodex_prefill_order_sectors(5000,false) to see the report, then (true) to pre-fill open orders (unconfirmed).
4. Announce in the programming group before and after, and verify coceg.net/chat-management/ad-spend.
