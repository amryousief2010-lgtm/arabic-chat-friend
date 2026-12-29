-- Phase 2 roles must be committed before later migrations reference them in policies.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'shipping_courier';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'shipping_ops_manager';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'shipping_helpdesk';
