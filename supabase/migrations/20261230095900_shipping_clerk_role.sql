-- shipping_clerk must be committed before later migrations reference it in policies.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'shipping_clerk';
