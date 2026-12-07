-- cocgo: dedicated role for external couriers (NOT private_delivery_rep).
-- Must run in its own migration (enum values cannot be used in the same transaction they are added).
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'cocgo_courier';
