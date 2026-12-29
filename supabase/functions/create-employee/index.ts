import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import {
  isAuthResponse,
  requireVerifiedUser,
  userHasAnyRole,
} from '../_shared/require-user.ts'

const CREATE_EMPLOYEE_ALLOWED_ROLES = [
  'general_manager',
  'executive_manager',
  'sales_manager',
] as const

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })

    const verified = await requireVerifiedUser(req, corsHeaders, admin)
    if (isAuthResponse(verified)) return verified

    const allowed = await userHasAnyRole(admin, verified.user.id, CREATE_EMPLOYEE_ALLOWED_ROLES)
    if (!allowed) {
      return json({ error: 'Not authorized to create employees' }, 403)
    }

    const { data: roles } = await admin.from('user_roles').select('role').eq('user_id', verified.user.id)
    const requesterRoles: string[] = (roles ?? []).map((r: any) => r.role)

    const { email, password, full_name, role, shipping_branch_id } = await req.json()
    if (!email || !password || !full_name) return json({ error: 'email, password, full_name required' }, 400)

    // Build allowlist of roles the requester may assign — prevents privilege escalation.
    const VALID_ROLES = [
      'general_manager', 'executive_manager', 'sales_manager',
      'warehouse_manager', 'warehouse_supervisor', 'accountant',
      'sales_moderator', 'private_delivery_rep', 'shipping_company',
      'agouza_warehouse_keeper',
      'shipping_clerk', 'shipping_courier', 'shipping_ops_manager', 'shipping_helpdesk',
    ]
    let assignable: string[] = []
    if (requesterRoles.includes('general_manager')) {
      assignable = VALID_ROLES
    } else if (requesterRoles.includes('executive_manager')) {
      assignable = VALID_ROLES.filter((r) => r !== 'general_manager')
    } else if (requesterRoles.includes('sales_manager')) {
      assignable = ['sales_moderator', 'private_delivery_rep', 'shipping_company']
    }

    const finalRole = role || 'sales_moderator'
    if (!assignable.includes(finalRole)) {
      return json({ error: 'You are not allowed to assign this role' }, 403)
    }

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name },
    })
    if (createErr || !created.user) return json({ error: createErr?.message || 'Failed to create user' }, 500)

    // handle_new_user trigger inserts profile + default sales_moderator role.
    // If a different role is requested, update it.
    if (finalRole !== 'sales_moderator') {
      await admin.from('user_roles').update({ role: finalRole }).eq('user_id', created.user.id)
    }

    const shippingRoles = ['shipping_clerk', 'shipping_courier', 'shipping_ops_manager', 'shipping_helpdesk']
    if (shippingRoles.includes(finalRole) && shipping_branch_id) {
      const { data: branch } = await admin
        .from('shipping_branches')
        .select('id, name, warehouse_id')
        .eq('id', shipping_branch_id)
        .maybeSingle()
      if (!branch) return json({ error: 'فرع الشحن غير موجود', user_id: created.user.id }, 400)
      const warehouseId = branch.warehouse_id
        || (branch.name === 'فرع المهندسين' ? 'a970d469-37df-40e1-b99f-a49195a3778e' : null)
      const { error: scopeErr } = await admin.from('shipping_user_scopes').upsert({
        user_id: created.user.id,
        branch_id: branch.id,
        warehouse_id: warehouseId,
        updated_by: verified.user.id,
        updated_at: new Date().toISOString(),
      })
      if (scopeErr) return json({ error: scopeErr.message, user_id: created.user.id }, 500)
    }

    return json({ success: true, user_id: created.user.id }, 200)
  } catch (e) {
    console.error(e)
    return json({ error: 'Internal error' }, 500)
  }
})

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}
