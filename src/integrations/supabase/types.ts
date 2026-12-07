export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      _bak_20261006_fn_receive_slaughter_output: {
        Row: {
          def: string | null
          saved_at: string | null
        }
        Insert: {
          def?: string | null
          saved_at?: string | null
        }
        Update: {
          def?: string | null
          saved_at?: string | null
        }
        Relationships: []
      }
      _bak_20261006_inv_items_main: {
        Row: {
          blocked_qty: number | null
          category: string | null
          created_at: string | null
          expiry_date: string | null
          id: string | null
          is_active: boolean | null
          item_code: string | null
          last_movement_date: string | null
          low_stock_threshold: number | null
          module: string | null
          name: string | null
          notes: string | null
          pack_weight_kg: number | null
          product_id: string | null
          reserved_qty: number | null
          sku: string | null
          stock: number | null
          unit: string | null
          unit_cost: number | null
          updated_at: string | null
          warehouse_id: string | null
        }
        Insert: {
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Update: {
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      _bak_20261006_inv_movements: {
        Row: {
          approval_status: string | null
          approved_at: string | null
          approved_by: string | null
          batch_id: string | null
          created_at: string | null
          destination_warehouse_id: string | null
          effect_mode: string | null
          id: string | null
          item_id: string | null
          module: string | null
          movement_no: string | null
          movement_type: string | null
          notes: string | null
          order_item_id: string | null
          package_count: number | null
          package_weight_kg: number | null
          party: string | null
          performed_at: string | null
          performed_by: string | null
          period_lock_override_reason: string | null
          product_id: string | null
          quantity: number | null
          quantity_kg: number | null
          reason: string | null
          reference: string | null
          reference_id: string | null
          reference_type: string | null
          reverses_movement_id: string | null
          source_id: string | null
          source_line_id: string | null
          source_type: string | null
          source_warehouse_id: string | null
          stock_after: number | null
          stock_before: number | null
          total_cost: number | null
          unit_cost: number | null
          warehouse_id: string | null
        }
        Insert: {
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          created_at?: string | null
          destination_warehouse_id?: string | null
          effect_mode?: string | null
          id?: string | null
          item_id?: string | null
          module?: string | null
          movement_no?: string | null
          movement_type?: string | null
          notes?: string | null
          order_item_id?: string | null
          package_count?: number | null
          package_weight_kg?: number | null
          party?: string | null
          performed_at?: string | null
          performed_by?: string | null
          period_lock_override_reason?: string | null
          product_id?: string | null
          quantity?: number | null
          quantity_kg?: number | null
          reason?: string | null
          reference?: string | null
          reference_id?: string | null
          reference_type?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_line_id?: string | null
          source_type?: string | null
          source_warehouse_id?: string | null
          stock_after?: number | null
          stock_before?: number | null
          total_cost?: number | null
          unit_cost?: number | null
          warehouse_id?: string | null
        }
        Update: {
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          created_at?: string | null
          destination_warehouse_id?: string | null
          effect_mode?: string | null
          id?: string | null
          item_id?: string | null
          module?: string | null
          movement_no?: string | null
          movement_type?: string | null
          notes?: string | null
          order_item_id?: string | null
          package_count?: number | null
          package_weight_kg?: number | null
          party?: string | null
          performed_at?: string | null
          performed_by?: string | null
          period_lock_override_reason?: string | null
          product_id?: string | null
          quantity?: number | null
          quantity_kg?: number | null
          reason?: string | null
          reference?: string | null
          reference_id?: string | null
          reference_type?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_line_id?: string | null
          source_type?: string | null
          source_warehouse_id?: string | null
          stock_after?: number | null
          stock_before?: number | null
          total_cost?: number | null
          unit_cost?: number | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      _bak_20261006_slaughter_outputs: {
        Row: {
          actual_weight_kg: number | null
          auto_cost_per_kg: number | null
          barcode: string | null
          batch_id: string | null
          branch_id: string | null
          created_at: string | null
          cut_name_ar: string | null
          damaged_weight_kg: number | null
          destination: string | null
          expiry_date: string | null
          id: string | null
          manual_cost_per_kg: number | null
          manual_sale_price_per_kg: number | null
          notes: string | null
          package_count: number | null
          price_edit_reason: string | null
          price_updated_at: string | null
          price_updated_by: string | null
          product_id: string | null
          quality_status: string | null
          quarantined_weight_kg: number | null
          received_at: string | null
          received_by: string | null
          received_inventory_item_id: string | null
          received_status: string | null
          received_warehouse_id: string | null
          reverse_movement_id: string | null
          reversed_at: string | null
          reversed_by: string | null
          standard_weight_kg: number | null
          suggested_sale_price_per_kg: number | null
          total_cost: number | null
          unit_cost: number | null
          unit_price: number | null
          variance_kg: number | null
          variance_pct: number | null
          yield_standard_id: string | null
        }
        Insert: {
          actual_weight_kg?: number | null
          auto_cost_per_kg?: number | null
          barcode?: string | null
          batch_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          cut_name_ar?: string | null
          damaged_weight_kg?: number | null
          destination?: string | null
          expiry_date?: string | null
          id?: string | null
          manual_cost_per_kg?: number | null
          manual_sale_price_per_kg?: number | null
          notes?: string | null
          package_count?: number | null
          price_edit_reason?: string | null
          price_updated_at?: string | null
          price_updated_by?: string | null
          product_id?: string | null
          quality_status?: string | null
          quarantined_weight_kg?: number | null
          received_at?: string | null
          received_by?: string | null
          received_inventory_item_id?: string | null
          received_status?: string | null
          received_warehouse_id?: string | null
          reverse_movement_id?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          standard_weight_kg?: number | null
          suggested_sale_price_per_kg?: number | null
          total_cost?: number | null
          unit_cost?: number | null
          unit_price?: number | null
          variance_kg?: number | null
          variance_pct?: number | null
          yield_standard_id?: string | null
        }
        Update: {
          actual_weight_kg?: number | null
          auto_cost_per_kg?: number | null
          barcode?: string | null
          batch_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          cut_name_ar?: string | null
          damaged_weight_kg?: number | null
          destination?: string | null
          expiry_date?: string | null
          id?: string | null
          manual_cost_per_kg?: number | null
          manual_sale_price_per_kg?: number | null
          notes?: string | null
          package_count?: number | null
          price_edit_reason?: string | null
          price_updated_at?: string | null
          price_updated_by?: string | null
          product_id?: string | null
          quality_status?: string | null
          quarantined_weight_kg?: number | null
          received_at?: string | null
          received_by?: string | null
          received_inventory_item_id?: string | null
          received_status?: string | null
          received_warehouse_id?: string | null
          reverse_movement_id?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          standard_weight_kg?: number | null
          suggested_sale_price_per_kg?: number | null
          total_cost?: number | null
          unit_cost?: number | null
          unit_price?: number | null
          variance_kg?: number | null
          variance_pct?: number | null
          yield_standard_id?: string | null
        }
        Relationships: []
      }
      _migration_backup_farm_to_hatchery_shipments_20261002: {
        Row: {
          created_at: string | null
          damaged_count: number | null
          egg_count: number | null
          family_id: string | null
          family_number: string | null
          farm_transfer_id: string | null
          hatch_batch_id: string | null
          id: string | null
          is_test: boolean | null
          production_date: string | null
          production_id: string | null
          receipt_notes: string | null
          received_at: string | null
          received_by: string | null
          received_egg_count: number | null
          rejection_reason: string | null
          status: string | null
          suggested_batch_id: string | null
          transfer_batch_id: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          damaged_count?: number | null
          egg_count?: number | null
          family_id?: string | null
          family_number?: string | null
          farm_transfer_id?: string | null
          hatch_batch_id?: string | null
          id?: string | null
          is_test?: boolean | null
          production_date?: string | null
          production_id?: string | null
          receipt_notes?: string | null
          received_at?: string | null
          received_by?: string | null
          received_egg_count?: number | null
          rejection_reason?: string | null
          status?: string | null
          suggested_batch_id?: string | null
          transfer_batch_id?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          damaged_count?: number | null
          egg_count?: number | null
          family_id?: string | null
          family_number?: string | null
          farm_transfer_id?: string | null
          hatch_batch_id?: string | null
          id?: string | null
          is_test?: boolean | null
          production_date?: string | null
          production_id?: string | null
          receipt_notes?: string | null
          received_at?: string | null
          received_by?: string | null
          received_egg_count?: number | null
          rejection_reason?: string | null
          status?: string | null
          suggested_batch_id?: string | null
          transfer_batch_id?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      _migration_backup_sales_kg_price_settings_20260929: {
        Row: {
          bone_meat_price: number | null
          created_at: string | null
          id: string | null
          meat_price: number | null
          processed_price: number | null
          singleton: boolean | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          bone_meat_price?: number | null
          created_at?: string | null
          id?: string | null
          meat_price?: number | null
          processed_price?: number | null
          singleton?: boolean | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          bone_meat_price?: number | null
          created_at?: string | null
          id?: string | null
          meat_price?: number | null
          processed_price?: number | null
          singleton?: boolean | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: []
      }
      _migration_backup_sales_kg_price_settings_20261001: {
        Row: {
          bone_meat_price: number | null
          created_at: string | null
          id: string | null
          meat_price: number | null
          processed_price: number | null
          singleton: boolean | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          bone_meat_price?: number | null
          created_at?: string | null
          id?: string | null
          meat_price?: number | null
          processed_price?: number | null
          singleton?: boolean | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          bone_meat_price?: number | null
          created_at?: string | null
          id?: string | null
          meat_price?: number | null
          processed_price?: number | null
          singleton?: boolean | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: []
      }
      _migration_backup_sales_kg_price_versions_20261001: {
        Row: {
          bone_meat_price: number | null
          created_at: string | null
          effective_from: string | null
          id: string | null
          meat_price: number | null
          processed_price: number | null
          updated_at: string | null
        }
        Insert: {
          bone_meat_price?: number | null
          created_at?: string | null
          effective_from?: string | null
          id?: string | null
          meat_price?: number | null
          processed_price?: number | null
          updated_at?: string | null
        }
        Update: {
          bone_meat_price?: number | null
          created_at?: string | null
          effective_from?: string | null
          id?: string | null
          meat_price?: number | null
          processed_price?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      _stk_live_post_20261003: {
        Row: {
          item_id: string
          notes: string | null
          performed_at: string | null
          product_id: string | null
          qty: number
          reason: string | null
          ref: string
          unit_cost: number | null
          warehouse_id: string | null
        }
        Insert: {
          item_id: string
          notes?: string | null
          performed_at?: string | null
          product_id?: string | null
          qty: number
          reason?: string | null
          ref: string
          unit_cost?: number | null
          warehouse_id?: string | null
        }
        Update: {
          item_id?: string
          notes?: string | null
          performed_at?: string | null
          product_id?: string | null
          qty?: number
          reason?: string | null
          ref?: string
          unit_cost?: number | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      agouza_daily_closures: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          closing_treasury: number
          closure_date: string
          created_at: string
          expected_treasury: number
          id: string
          notes: string | null
          opening_treasury: number
          reopen_reason: string | null
          reopened_at: string | null
          reopened_by: string | null
          status: string
          total_cash_in: number
          total_cash_out: number
          total_expenses: number
          total_handover: number
          total_sales: number
          updated_at: string
          variance: number
        }
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          closing_treasury?: number
          closure_date: string
          created_at?: string
          expected_treasury?: number
          id?: string
          notes?: string | null
          opening_treasury?: number
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          status?: string
          total_cash_in?: number
          total_cash_out?: number
          total_expenses?: number
          total_handover?: number
          total_sales?: number
          updated_at?: string
          variance?: number
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          closing_treasury?: number
          closure_date?: string
          created_at?: string
          expected_treasury?: number
          id?: string
          notes?: string | null
          opening_treasury?: number
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          status?: string
          total_cash_in?: number
          total_cash_out?: number
          total_expenses?: number
          total_handover?: number
          total_sales?: number
          updated_at?: string
          variance?: number
        }
        Relationships: []
      }
      agouza_override_audit_log: {
        Row: {
          acted_at: string
          acted_by: string
          closure_date: string
          id: string
          new_values: Json | null
          old_values: Json | null
          operation: string
          reason: string | null
          record_id: string | null
          table_name: string
        }
        Insert: {
          acted_at?: string
          acted_by?: string
          closure_date: string
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          operation: string
          reason?: string | null
          record_id?: string | null
          table_name: string
        }
        Update: {
          acted_at?: string
          acted_by?: string
          closure_date?: string
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          operation?: string
          reason?: string | null
          record_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      agouza_reservation_audit_log: {
        Row: {
          acted_at: string
          acted_by: string | null
          action: string
          details: Json | null
          id: string
          inventory_item_id: string | null
          order_id: string
          product_id: string | null
          quantity: number | null
          reason: string | null
          status_after: string | null
          status_before: string | null
          success: boolean
        }
        Insert: {
          acted_at?: string
          acted_by?: string | null
          action: string
          details?: Json | null
          id?: string
          inventory_item_id?: string | null
          order_id: string
          product_id?: string | null
          quantity?: number | null
          reason?: string | null
          status_after?: string | null
          status_before?: string | null
          success?: boolean
        }
        Update: {
          acted_at?: string
          acted_by?: string | null
          action?: string
          details?: Json | null
          id?: string
          inventory_item_id?: string | null
          order_id?: string
          product_id?: string | null
          quantity?: number | null
          reason?: string | null
          status_after?: string | null
          status_before?: string | null
          success?: boolean
        }
        Relationships: []
      }
      agouza_stock_reservations: {
        Row: {
          committed_at: string | null
          committed_by: string | null
          committed_movement_id: string | null
          created_at: string
          id: string
          inventory_item_id: string
          notes: string | null
          order_id: string
          product_id: string | null
          quantity: number
          release_reason: string | null
          released_at: string | null
          released_by: string | null
          reserved_at: string
          reserved_by: string | null
          status: string
          updated_at: string
        }
        Insert: {
          committed_at?: string | null
          committed_by?: string | null
          committed_movement_id?: string | null
          created_at?: string
          id?: string
          inventory_item_id: string
          notes?: string | null
          order_id: string
          product_id?: string | null
          quantity: number
          release_reason?: string | null
          released_at?: string | null
          released_by?: string | null
          reserved_at?: string
          reserved_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          committed_at?: string | null
          committed_by?: string | null
          committed_movement_id?: string | null
          created_at?: string
          id?: string
          inventory_item_id?: string
          notes?: string | null
          order_id?: string
          product_id?: string | null
          quantity?: number
          release_reason?: string | null
          released_at?: string | null
          released_by?: string | null
          reserved_at?: string
          reserved_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      agouza_warehouse_reconciliations: {
        Row: {
          actual_balance: number | null
          approved_at: string | null
          approved_by: string | null
          created_at: string
          id: string
          notes: string | null
          recon_date: string
          recon_kind: string
          recon_no: string | null
          rejected_reason: string | null
          status: string
          stock_lines: Json | null
          submitted_at: string | null
          submitted_by: string | null
          system_balance: number | null
          updated_at: string
          variance: number | null
        }
        Insert: {
          actual_balance?: number | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          recon_date?: string
          recon_kind: string
          recon_no?: string | null
          rejected_reason?: string | null
          status?: string
          stock_lines?: Json | null
          submitted_at?: string | null
          submitted_by?: string | null
          system_balance?: number | null
          updated_at?: string
          variance?: number | null
        }
        Update: {
          actual_balance?: number | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          recon_date?: string
          recon_kind?: string
          recon_no?: string | null
          rejected_reason?: string | null
          status?: string
          stock_lines?: Json | null
          submitted_at?: string | null
          submitted_by?: string | null
          system_balance?: number | null
          updated_at?: string
          variance?: number | null
        }
        Relationships: []
      }
      agouza_warehouse_treasury_txns: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          balance_after: number | null
          closure_id: string | null
          created_at: string
          created_by: string | null
          customer_name: string | null
          customer_phone: string | null
          direction: string
          id: string
          inventory_item_id: string | null
          main_treasury_txn_id: string | null
          notes: string | null
          product_id: string | null
          quantity: number | null
          reference: string | null
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          related_handover_id: string | null
          status: string
          txn_date: string
          txn_no: string | null
          txn_type: string
          unit_price: number | null
          updated_at: string
        }
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          balance_after?: number | null
          closure_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          direction: string
          id?: string
          inventory_item_id?: string | null
          main_treasury_txn_id?: string | null
          notes?: string | null
          product_id?: string | null
          quantity?: number | null
          reference?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          related_handover_id?: string | null
          status?: string
          txn_date?: string
          txn_no?: string | null
          txn_type: string
          unit_price?: number | null
          updated_at?: string
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          balance_after?: number | null
          closure_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          direction?: string
          id?: string
          inventory_item_id?: string | null
          main_treasury_txn_id?: string | null
          notes?: string | null
          product_id?: string | null
          quantity?: number | null
          reference?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          related_handover_id?: string | null
          status?: string
          txn_date?: string
          txn_no?: string | null
          txn_type?: string
          unit_price?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      ai_assistant_query_log: {
        Row: {
          created_at: string
          date_from: string | null
          date_to: string | null
          id: string
          module: string | null
          question: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date_from?: string | null
          date_to?: string | null
          id?: string
          module?: string | null
          question: string
          user_id: string
        }
        Update: {
          created_at?: string
          date_from?: string | null
          date_to?: string | null
          id?: string
          module?: string | null
          question?: string
          user_id?: string
        }
        Relationships: []
      }
      backup_20261027_mod_hr: {
        Row: {
          base_salary: number | null
          code: string | null
          created_at: string | null
          created_by: string | null
          current_location_id: string | null
          daily_rate: number | null
          department: string | null
          employment_type:
            | Database["public"]["Enums"]["hr_employment_type"]
            | null
          full_name: string | null
          id: string | null
          is_suspended: boolean | null
          job_title: string | null
          national_id: string | null
          notes: string | null
          pay_day: number | null
          phone: string | null
          photo_url: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["hr_employee_status"] | null
          suspended_at: string | null
          suspended_by: string | null
          suspension_date: string | null
          suspension_net_amount: number | null
          suspension_notes: string | null
          suspension_reason: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          base_salary?: number | null
          code?: string | null
          created_at?: string | null
          created_by?: string | null
          current_location_id?: string | null
          daily_rate?: number | null
          department?: string | null
          employment_type?:
            | Database["public"]["Enums"]["hr_employment_type"]
            | null
          full_name?: string | null
          id?: string | null
          is_suspended?: boolean | null
          job_title?: string | null
          national_id?: string | null
          notes?: string | null
          pay_day?: number | null
          phone?: string | null
          photo_url?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["hr_employee_status"] | null
          suspended_at?: string | null
          suspended_by?: string | null
          suspension_date?: string | null
          suspension_net_amount?: number | null
          suspension_notes?: string | null
          suspension_reason?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          base_salary?: number | null
          code?: string | null
          created_at?: string | null
          created_by?: string | null
          current_location_id?: string | null
          daily_rate?: number | null
          department?: string | null
          employment_type?:
            | Database["public"]["Enums"]["hr_employment_type"]
            | null
          full_name?: string | null
          id?: string | null
          is_suspended?: boolean | null
          job_title?: string | null
          national_id?: string | null
          notes?: string | null
          pay_day?: number | null
          phone?: string | null
          photo_url?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["hr_employee_status"] | null
          suspended_at?: string | null
          suspended_by?: string | null
          suspension_date?: string | null
          suspension_net_amount?: number | null
          suspension_notes?: string | null
          suspension_reason?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      backup_20261027_soha_targets: {
        Row: {
          achieved_amount: number | null
          created_at: string | null
          id: string | null
          month: number | null
          target_amount: number | null
          updated_at: string | null
          user_id: string | null
          year: number | null
        }
        Insert: {
          achieved_amount?: number | null
          created_at?: string | null
          id?: string | null
          month?: number | null
          target_amount?: number | null
          updated_at?: string | null
          user_id?: string | null
          year?: number | null
        }
        Update: {
          achieved_amount?: number | null
          created_at?: string | null
          id?: string | null
          month?: number | null
          target_amount?: number | null
          updated_at?: string | null
          user_id?: string | null
          year?: number | null
        }
        Relationships: []
      }
      backup_20261028_hajar_hr: {
        Row: {
          base_salary: number | null
          code: string | null
          created_at: string | null
          created_by: string | null
          current_location_id: string | null
          daily_rate: number | null
          department: string | null
          employment_type:
            | Database["public"]["Enums"]["hr_employment_type"]
            | null
          full_name: string | null
          id: string | null
          is_suspended: boolean | null
          job_title: string | null
          national_id: string | null
          notes: string | null
          pay_day: number | null
          phone: string | null
          photo_url: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["hr_employee_status"] | null
          suspended_at: string | null
          suspended_by: string | null
          suspension_date: string | null
          suspension_net_amount: number | null
          suspension_notes: string | null
          suspension_reason: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          base_salary?: number | null
          code?: string | null
          created_at?: string | null
          created_by?: string | null
          current_location_id?: string | null
          daily_rate?: number | null
          department?: string | null
          employment_type?:
            | Database["public"]["Enums"]["hr_employment_type"]
            | null
          full_name?: string | null
          id?: string | null
          is_suspended?: boolean | null
          job_title?: string | null
          national_id?: string | null
          notes?: string | null
          pay_day?: number | null
          phone?: string | null
          photo_url?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["hr_employee_status"] | null
          suspended_at?: string | null
          suspended_by?: string | null
          suspension_date?: string | null
          suspension_net_amount?: number | null
          suspension_notes?: string | null
          suspension_reason?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          base_salary?: number | null
          code?: string | null
          created_at?: string | null
          created_by?: string | null
          current_location_id?: string | null
          daily_rate?: number | null
          department?: string | null
          employment_type?:
            | Database["public"]["Enums"]["hr_employment_type"]
            | null
          full_name?: string | null
          id?: string | null
          is_suspended?: boolean | null
          job_title?: string | null
          national_id?: string | null
          notes?: string | null
          pay_day?: number | null
          phone?: string | null
          photo_url?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["hr_employee_status"] | null
          suspended_at?: string | null
          suspended_by?: string | null
          suspension_date?: string | null
          suspension_net_amount?: number | null
          suspension_notes?: string | null
          suspension_reason?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      backup_inv_20261004_deliver_nodecut: {
        Row: {
          backup_at: string | null
          blocked_qty: number | null
          category: string | null
          created_at: string | null
          expiry_date: string | null
          id: string | null
          is_active: boolean | null
          item_code: string | null
          last_movement_date: string | null
          low_stock_threshold: number | null
          module: string | null
          name: string | null
          notes: string | null
          pack_weight_kg: number | null
          product_id: string | null
          reserved_qty: number | null
          sku: string | null
          stock: number | null
          unit: string | null
          unit_cost: number | null
          updated_at: string | null
          warehouse_id: string | null
        }
        Insert: {
          backup_at?: string | null
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Update: {
          backup_at?: string | null
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      backup_orders_20261004_deliver_nodecut: {
        Row: {
          backup_at: string | null
          bank_transfer_amount: number | null
          collected_at: string | null
          collected_by: string | null
          collection_batch_id: string | null
          collection_method: string | null
          collection_note: string | null
          collection_status: string | null
          collection_updated_at: string | null
          collection_updated_by: string | null
          courier_cash_due: number | null
          created_at: string | null
          created_by: string | null
          customer_id: string | null
          delivered_at: string | null
          delivered_by: string | null
          delivery_address: string | null
          delivery_fee: number | null
          deposit_amount: number | null
          deposit_receipt_name: string | null
          deposit_receipt_url: string | null
          discount: number | null
          duplicate_approval_id: string | null
          duplicate_approval_reason: string | null
          duplicate_approved_at: string | null
          duplicate_approved_by: string | null
          extra_charge: number | null
          extra_charge_reason: string | null
          free_amount: number | null
          fulfillment_type: string | null
          id: string | null
          instapay_amount: number | null
          is_duplicate_approved: boolean | null
          moderator: string | null
          notes: string | null
          order_number: string | null
          other_amount: number | null
          payment_method: string | null
          payment_status: string | null
          route_id: string | null
          shipping_bill_manual_at: string | null
          shipping_bill_manual_by: string | null
          shipping_bill_no: string | null
          shipping_bill_source: string | null
          shipping_company: string | null
          source: string | null
          source_warehouse_id: string | null
          status: string | null
          stock_router_log: Json | null
          stock_status: string | null
          subtotal: number | null
          total: number | null
          total_at_delivery: number | null
          transfer_reference: string | null
          update_status_marker: string | null
          update_status_updated_at: string | null
          update_status_updated_by: string | null
          updated_at: string | null
          vodafone_cash_amount: number | null
          zodex_return_amount: number | null
          zodex_synced_at: string | null
        }
        Insert: {
          backup_at?: string | null
          bank_transfer_amount?: number | null
          collected_at?: string | null
          collected_by?: string | null
          collection_batch_id?: string | null
          collection_method?: string | null
          collection_note?: string | null
          collection_status?: string | null
          collection_updated_at?: string | null
          collection_updated_by?: string | null
          courier_cash_due?: number | null
          created_at?: string | null
          created_by?: string | null
          customer_id?: string | null
          delivered_at?: string | null
          delivered_by?: string | null
          delivery_address?: string | null
          delivery_fee?: number | null
          deposit_amount?: number | null
          deposit_receipt_name?: string | null
          deposit_receipt_url?: string | null
          discount?: number | null
          duplicate_approval_id?: string | null
          duplicate_approval_reason?: string | null
          duplicate_approved_at?: string | null
          duplicate_approved_by?: string | null
          extra_charge?: number | null
          extra_charge_reason?: string | null
          free_amount?: number | null
          fulfillment_type?: string | null
          id?: string | null
          instapay_amount?: number | null
          is_duplicate_approved?: boolean | null
          moderator?: string | null
          notes?: string | null
          order_number?: string | null
          other_amount?: number | null
          payment_method?: string | null
          payment_status?: string | null
          route_id?: string | null
          shipping_bill_manual_at?: string | null
          shipping_bill_manual_by?: string | null
          shipping_bill_no?: string | null
          shipping_bill_source?: string | null
          shipping_company?: string | null
          source?: string | null
          source_warehouse_id?: string | null
          status?: string | null
          stock_router_log?: Json | null
          stock_status?: string | null
          subtotal?: number | null
          total?: number | null
          total_at_delivery?: number | null
          transfer_reference?: string | null
          update_status_marker?: string | null
          update_status_updated_at?: string | null
          update_status_updated_by?: string | null
          updated_at?: string | null
          vodafone_cash_amount?: number | null
          zodex_return_amount?: number | null
          zodex_synced_at?: string | null
        }
        Update: {
          backup_at?: string | null
          bank_transfer_amount?: number | null
          collected_at?: string | null
          collected_by?: string | null
          collection_batch_id?: string | null
          collection_method?: string | null
          collection_note?: string | null
          collection_status?: string | null
          collection_updated_at?: string | null
          collection_updated_by?: string | null
          courier_cash_due?: number | null
          created_at?: string | null
          created_by?: string | null
          customer_id?: string | null
          delivered_at?: string | null
          delivered_by?: string | null
          delivery_address?: string | null
          delivery_fee?: number | null
          deposit_amount?: number | null
          deposit_receipt_name?: string | null
          deposit_receipt_url?: string | null
          discount?: number | null
          duplicate_approval_id?: string | null
          duplicate_approval_reason?: string | null
          duplicate_approved_at?: string | null
          duplicate_approved_by?: string | null
          extra_charge?: number | null
          extra_charge_reason?: string | null
          free_amount?: number | null
          fulfillment_type?: string | null
          id?: string | null
          instapay_amount?: number | null
          is_duplicate_approved?: boolean | null
          moderator?: string | null
          notes?: string | null
          order_number?: string | null
          other_amount?: number | null
          payment_method?: string | null
          payment_status?: string | null
          route_id?: string | null
          shipping_bill_manual_at?: string | null
          shipping_bill_manual_by?: string | null
          shipping_bill_no?: string | null
          shipping_bill_source?: string | null
          shipping_company?: string | null
          source?: string | null
          source_warehouse_id?: string | null
          status?: string | null
          stock_router_log?: Json | null
          stock_status?: string | null
          subtotal?: number | null
          total?: number | null
          total_at_delivery?: number | null
          transfer_reference?: string | null
          update_status_marker?: string | null
          update_status_updated_at?: string | null
          update_status_updated_by?: string | null
          updated_at?: string | null
          vodafone_cash_amount?: number | null
          zodex_return_amount?: number | null
          zodex_synced_at?: string | null
        }
        Relationships: []
      }
      backup_store_friday_balances_snap_20261002: {
        Row: {
          id: string | null
          name: string | null
          product_id: string | null
          snap_at: string | null
          stock: number | null
          unit_cost: number | null
          warehouse_id: string | null
          warehouse_name: string | null
        }
        Insert: {
          id?: string | null
          name?: string | null
          product_id?: string | null
          snap_at?: string | null
          stock?: number | null
          unit_cost?: number | null
          warehouse_id?: string | null
          warehouse_name?: string | null
        }
        Update: {
          id?: string | null
          name?: string | null
          product_id?: string | null
          snap_at?: string | null
          stock?: number | null
          unit_cost?: number | null
          warehouse_id?: string | null
          warehouse_name?: string | null
        }
        Relationships: []
      }
      backup_store_friday_inventory_items_20261002: {
        Row: {
          backup_at: string | null
          blocked_qty: number | null
          category: string | null
          created_at: string | null
          expiry_date: string | null
          id: string | null
          is_active: boolean | null
          item_code: string | null
          last_movement_date: string | null
          low_stock_threshold: number | null
          module: string | null
          name: string | null
          notes: string | null
          pack_weight_kg: number | null
          product_id: string | null
          reserved_qty: number | null
          sku: string | null
          stock: number | null
          unit: string | null
          unit_cost: number | null
          updated_at: string | null
          warehouse_id: string | null
        }
        Insert: {
          backup_at?: string | null
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Update: {
          backup_at?: string | null
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      backup_store_saturday_inventory_items_20261003: {
        Row: {
          backed_up_at: string | null
          blocked_qty: number | null
          category: string | null
          created_at: string | null
          expiry_date: string | null
          id: string | null
          is_active: boolean | null
          item_code: string | null
          last_movement_date: string | null
          low_stock_threshold: number | null
          module: string | null
          name: string | null
          notes: string | null
          pack_weight_kg: number | null
          product_id: string | null
          reserved_qty: number | null
          sku: string | null
          stock: number | null
          unit: string | null
          unit_cost: number | null
          updated_at: string | null
          warehouse_id: string | null
        }
        Insert: {
          backed_up_at?: string | null
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Update: {
          backed_up_at?: string | null
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      bak_agouza_xfer_20261007_0001_agouza_stock: {
        Row: {
          blocked_qty: number | null
          category: string | null
          created_at: string | null
          expiry_date: string | null
          id: string | null
          is_active: boolean | null
          item_code: string | null
          last_movement_date: string | null
          low_stock_threshold: number | null
          module: string | null
          name: string | null
          notes: string | null
          pack_weight_kg: number | null
          product_id: string | null
          reserved_qty: number | null
          sku: string | null
          stock: number | null
          unit: string | null
          unit_cost: number | null
          updated_at: string | null
          warehouse_id: string | null
        }
        Insert: {
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Update: {
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      bak_agouza_xfer_20261007_0001_main_stock: {
        Row: {
          blocked_qty: number | null
          category: string | null
          created_at: string | null
          expiry_date: string | null
          id: string | null
          is_active: boolean | null
          item_code: string | null
          last_movement_date: string | null
          low_stock_threshold: number | null
          module: string | null
          name: string | null
          notes: string | null
          pack_weight_kg: number | null
          product_id: string | null
          reserved_qty: number | null
          sku: string | null
          stock: number | null
          unit: string | null
          unit_cost: number | null
          updated_at: string | null
          warehouse_id: string | null
        }
        Insert: {
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Update: {
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      bak_agouza_xfer_20261007_0001_movements: {
        Row: {
          approval_status: string | null
          approved_at: string | null
          approved_by: string | null
          batch_id: string | null
          created_at: string | null
          destination_warehouse_id: string | null
          effect_mode: string | null
          id: string | null
          item_id: string | null
          module: string | null
          movement_no: string | null
          movement_type: string | null
          notes: string | null
          order_item_id: string | null
          package_count: number | null
          package_weight_kg: number | null
          party: string | null
          performed_at: string | null
          performed_by: string | null
          period_lock_override_reason: string | null
          product_id: string | null
          quantity: number | null
          quantity_kg: number | null
          reason: string | null
          reference: string | null
          reference_id: string | null
          reference_type: string | null
          reverses_movement_id: string | null
          source_id: string | null
          source_line_id: string | null
          source_type: string | null
          source_warehouse_id: string | null
          stock_after: number | null
          stock_before: number | null
          total_cost: number | null
          unit_cost: number | null
          warehouse_id: string | null
        }
        Insert: {
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          created_at?: string | null
          destination_warehouse_id?: string | null
          effect_mode?: string | null
          id?: string | null
          item_id?: string | null
          module?: string | null
          movement_no?: string | null
          movement_type?: string | null
          notes?: string | null
          order_item_id?: string | null
          package_count?: number | null
          package_weight_kg?: number | null
          party?: string | null
          performed_at?: string | null
          performed_by?: string | null
          period_lock_override_reason?: string | null
          product_id?: string | null
          quantity?: number | null
          quantity_kg?: number | null
          reason?: string | null
          reference?: string | null
          reference_id?: string | null
          reference_type?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_line_id?: string | null
          source_type?: string | null
          source_warehouse_id?: string | null
          stock_after?: number | null
          stock_before?: number | null
          total_cost?: number | null
          unit_cost?: number | null
          warehouse_id?: string | null
        }
        Update: {
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          created_at?: string | null
          destination_warehouse_id?: string | null
          effect_mode?: string | null
          id?: string | null
          item_id?: string | null
          module?: string | null
          movement_no?: string | null
          movement_type?: string | null
          notes?: string | null
          order_item_id?: string | null
          package_count?: number | null
          package_weight_kg?: number | null
          party?: string | null
          performed_at?: string | null
          performed_by?: string | null
          period_lock_override_reason?: string | null
          product_id?: string | null
          quantity?: number | null
          quantity_kg?: number | null
          reason?: string | null
          reference?: string | null
          reference_id?: string | null
          reference_type?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_line_id?: string | null
          source_type?: string | null
          source_warehouse_id?: string | null
          stock_after?: number | null
          stock_before?: number | null
          total_cost?: number | null
          unit_cost?: number | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      bak_mfg_transfer_20261007_0001_factory_stock: {
        Row: {
          blocked_qty: number | null
          category: string | null
          created_at: string | null
          expiry_date: string | null
          id: string | null
          is_active: boolean | null
          item_code: string | null
          last_movement_date: string | null
          low_stock_threshold: number | null
          module: string | null
          name: string | null
          notes: string | null
          pack_weight_kg: number | null
          product_id: string | null
          reserved_qty: number | null
          sku: string | null
          stock: number | null
          unit: string | null
          unit_cost: number | null
          updated_at: string | null
          warehouse_id: string | null
        }
        Insert: {
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Update: {
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      bak_mfg_transfer_20261007_0001_inv_items: {
        Row: {
          blocked_qty: number | null
          category: string | null
          created_at: string | null
          expiry_date: string | null
          id: string | null
          is_active: boolean | null
          item_code: string | null
          last_movement_date: string | null
          low_stock_threshold: number | null
          module: string | null
          name: string | null
          notes: string | null
          pack_weight_kg: number | null
          product_id: string | null
          reserved_qty: number | null
          sku: string | null
          stock: number | null
          unit: string | null
          unit_cost: number | null
          updated_at: string | null
          warehouse_id: string | null
        }
        Insert: {
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Update: {
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      bak_mfg_transfer_20261007_0001_invoices: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          closed_at: string | null
          closed_by: string | null
          closed_reason: string | null
          created_at: string | null
          created_by: string | null
          destination_kind: string | null
          extra_cost: number | null
          factory_warehouse_id: string | null
          finished_item_id: string | null
          finished_qty: number | null
          id: string | null
          invoice_no: string | null
          legacy_transferred: boolean | null
          manufacturing_invoice_uuid: string | null
          materials_total_cost: number | null
          notes: string | null
          packaging_cost: number | null
          product_name: string | null
          raw_cost: number | null
          spice_cost: number | null
          status: string | null
          total_manufacturing_cost: number | null
          transfer_id: string | null
          transfer_no: string | null
          transferred_at: string | null
          transferred_by: string | null
          unit: string | null
          unit_cost: number | null
          updated_at: string | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          closed_at?: string | null
          closed_by?: string | null
          closed_reason?: string | null
          created_at?: string | null
          created_by?: string | null
          destination_kind?: string | null
          extra_cost?: number | null
          factory_warehouse_id?: string | null
          finished_item_id?: string | null
          finished_qty?: number | null
          id?: string | null
          invoice_no?: string | null
          legacy_transferred?: boolean | null
          manufacturing_invoice_uuid?: string | null
          materials_total_cost?: number | null
          notes?: string | null
          packaging_cost?: number | null
          product_name?: string | null
          raw_cost?: number | null
          spice_cost?: number | null
          status?: string | null
          total_manufacturing_cost?: number | null
          transfer_id?: string | null
          transfer_no?: string | null
          transferred_at?: string | null
          transferred_by?: string | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          closed_at?: string | null
          closed_by?: string | null
          closed_reason?: string | null
          created_at?: string | null
          created_by?: string | null
          destination_kind?: string | null
          extra_cost?: number | null
          factory_warehouse_id?: string | null
          finished_item_id?: string | null
          finished_qty?: number | null
          id?: string | null
          invoice_no?: string | null
          legacy_transferred?: boolean | null
          manufacturing_invoice_uuid?: string | null
          materials_total_cost?: number | null
          notes?: string | null
          packaging_cost?: number | null
          product_name?: string | null
          raw_cost?: number | null
          spice_cost?: number | null
          status?: string | null
          total_manufacturing_cost?: number | null
          transfer_id?: string | null
          transfer_no?: string | null
          transferred_at?: string | null
          transferred_by?: string | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      bak_mfg_transfer_20261007_0001_main_stock: {
        Row: {
          blocked_qty: number | null
          category: string | null
          created_at: string | null
          expiry_date: string | null
          id: string | null
          is_active: boolean | null
          item_code: string | null
          last_movement_date: string | null
          low_stock_threshold: number | null
          module: string | null
          name: string | null
          notes: string | null
          pack_weight_kg: number | null
          product_id: string | null
          reserved_qty: number | null
          sku: string | null
          stock: number | null
          unit: string | null
          unit_cost: number | null
          updated_at: string | null
          warehouse_id: string | null
        }
        Insert: {
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Update: {
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: number | null
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      bak_mfg_transfer_20261007_0001_movements: {
        Row: {
          approval_status: string | null
          approved_at: string | null
          approved_by: string | null
          batch_id: string | null
          created_at: string | null
          destination_warehouse_id: string | null
          effect_mode: string | null
          id: string | null
          item_id: string | null
          module: string | null
          movement_no: string | null
          movement_type: string | null
          notes: string | null
          order_item_id: string | null
          package_count: number | null
          package_weight_kg: number | null
          party: string | null
          performed_at: string | null
          performed_by: string | null
          period_lock_override_reason: string | null
          product_id: string | null
          quantity: number | null
          quantity_kg: number | null
          reason: string | null
          reference: string | null
          reference_id: string | null
          reference_type: string | null
          reverses_movement_id: string | null
          source_id: string | null
          source_line_id: string | null
          source_type: string | null
          source_warehouse_id: string | null
          stock_after: number | null
          stock_before: number | null
          total_cost: number | null
          unit_cost: number | null
          warehouse_id: string | null
        }
        Insert: {
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          created_at?: string | null
          destination_warehouse_id?: string | null
          effect_mode?: string | null
          id?: string | null
          item_id?: string | null
          module?: string | null
          movement_no?: string | null
          movement_type?: string | null
          notes?: string | null
          order_item_id?: string | null
          package_count?: number | null
          package_weight_kg?: number | null
          party?: string | null
          performed_at?: string | null
          performed_by?: string | null
          period_lock_override_reason?: string | null
          product_id?: string | null
          quantity?: number | null
          quantity_kg?: number | null
          reason?: string | null
          reference?: string | null
          reference_id?: string | null
          reference_type?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_line_id?: string | null
          source_type?: string | null
          source_warehouse_id?: string | null
          stock_after?: number | null
          stock_before?: number | null
          total_cost?: number | null
          unit_cost?: number | null
          warehouse_id?: string | null
        }
        Update: {
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          created_at?: string | null
          destination_warehouse_id?: string | null
          effect_mode?: string | null
          id?: string | null
          item_id?: string | null
          module?: string | null
          movement_no?: string | null
          movement_type?: string | null
          notes?: string | null
          order_item_id?: string | null
          package_count?: number | null
          package_weight_kg?: number | null
          party?: string | null
          performed_at?: string | null
          performed_by?: string | null
          period_lock_override_reason?: string | null
          product_id?: string | null
          quantity?: number | null
          quantity_kg?: number | null
          reason?: string | null
          reference?: string | null
          reference_id?: string | null
          reference_type?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_line_id?: string | null
          source_type?: string | null
          source_warehouse_id?: string | null
          stock_after?: number | null
          stock_before?: number | null
          total_cost?: number | null
          unit_cost?: number | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      bak_pr65_20261012_fn: {
        Row: {
          args: string | null
          def: string | null
          proname: unknown
          taken_at: string | null
        }
        Insert: {
          args?: string | null
          def?: string | null
          proname?: unknown
          taken_at?: string | null
        }
        Update: {
          args?: string | null
          def?: string | null
          proname?: unknown
          taken_at?: string | null
        }
        Relationships: []
      }
      bak_slaughter_mis_approve_20261012_batches: {
        Row: {
          actual_yield_pct: number | null
          approval_status: string | null
          approved_at: string | null
          approved_by: string | null
          batch_number: string | null
          birds_slaughtered: number | null
          butcher_1_id: string | null
          butcher_2_id: string | null
          butcher_3_id: string | null
          cost_allocation_done: boolean | null
          cost_allocation_ref: string | null
          cost_locked_at: string | null
          cost_locked_by: string | null
          cost_per_bird_snapshot: number | null
          cost_per_kg_meat: number | null
          created_at: string | null
          created_by: string | null
          direct_slaughter_expenses: number | null
          end_time: string | null
          evaluation_approval_note: string | null
          evaluation_approved_at: string | null
          evaluation_approved_by: string | null
          evaluation_saved_at: string | null
          evaluation_saved_by: string | null
          evaluation_snapshot: Json | null
          evaluation_status: string | null
          id: string | null
          live_receipt_id: string | null
          low_yield_approval_at: string | null
          low_yield_approval_by: string | null
          low_yield_approval_note: string | null
          low_yield_requested_at: string | null
          low_yield_requested_by: string | null
          notes: string | null
          pre_slaughter_dead: number | null
          rejected_at: string | null
          rejected_birds: number | null
          rejected_by: string | null
          rejection_reason: string | null
          shift: string | null
          slaughter_date: string | null
          start_time: string | null
          status: string | null
          total_allocatable_cost: number | null
          total_birds_cost: number | null
          total_live_weight_kg: number | null
          total_meat_kg: number | null
          total_waste_kg: number | null
          transfer_status: string | null
          updated_at: string | null
        }
        Insert: {
          actual_yield_pct?: number | null
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          batch_number?: string | null
          birds_slaughtered?: number | null
          butcher_1_id?: string | null
          butcher_2_id?: string | null
          butcher_3_id?: string | null
          cost_allocation_done?: boolean | null
          cost_allocation_ref?: string | null
          cost_locked_at?: string | null
          cost_locked_by?: string | null
          cost_per_bird_snapshot?: number | null
          cost_per_kg_meat?: number | null
          created_at?: string | null
          created_by?: string | null
          direct_slaughter_expenses?: number | null
          end_time?: string | null
          evaluation_approval_note?: string | null
          evaluation_approved_at?: string | null
          evaluation_approved_by?: string | null
          evaluation_saved_at?: string | null
          evaluation_saved_by?: string | null
          evaluation_snapshot?: Json | null
          evaluation_status?: string | null
          id?: string | null
          live_receipt_id?: string | null
          low_yield_approval_at?: string | null
          low_yield_approval_by?: string | null
          low_yield_approval_note?: string | null
          low_yield_requested_at?: string | null
          low_yield_requested_by?: string | null
          notes?: string | null
          pre_slaughter_dead?: number | null
          rejected_at?: string | null
          rejected_birds?: number | null
          rejected_by?: string | null
          rejection_reason?: string | null
          shift?: string | null
          slaughter_date?: string | null
          start_time?: string | null
          status?: string | null
          total_allocatable_cost?: number | null
          total_birds_cost?: number | null
          total_live_weight_kg?: number | null
          total_meat_kg?: number | null
          total_waste_kg?: number | null
          transfer_status?: string | null
          updated_at?: string | null
        }
        Update: {
          actual_yield_pct?: number | null
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          batch_number?: string | null
          birds_slaughtered?: number | null
          butcher_1_id?: string | null
          butcher_2_id?: string | null
          butcher_3_id?: string | null
          cost_allocation_done?: boolean | null
          cost_allocation_ref?: string | null
          cost_locked_at?: string | null
          cost_locked_by?: string | null
          cost_per_bird_snapshot?: number | null
          cost_per_kg_meat?: number | null
          created_at?: string | null
          created_by?: string | null
          direct_slaughter_expenses?: number | null
          end_time?: string | null
          evaluation_approval_note?: string | null
          evaluation_approved_at?: string | null
          evaluation_approved_by?: string | null
          evaluation_saved_at?: string | null
          evaluation_saved_by?: string | null
          evaluation_snapshot?: Json | null
          evaluation_status?: string | null
          id?: string | null
          live_receipt_id?: string | null
          low_yield_approval_at?: string | null
          low_yield_approval_by?: string | null
          low_yield_approval_note?: string | null
          low_yield_requested_at?: string | null
          low_yield_requested_by?: string | null
          notes?: string | null
          pre_slaughter_dead?: number | null
          rejected_at?: string | null
          rejected_birds?: number | null
          rejected_by?: string | null
          rejection_reason?: string | null
          shift?: string | null
          slaughter_date?: string | null
          start_time?: string | null
          status?: string | null
          total_allocatable_cost?: number | null
          total_birds_cost?: number | null
          total_live_weight_kg?: number | null
          total_meat_kg?: number | null
          total_waste_kg?: number | null
          transfer_status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      bak_slaughter_mis_approve_20261012_movements: {
        Row: {
          approval_status: string | null
          approved_at: string | null
          approved_by: string | null
          batch_id: string | null
          created_at: string | null
          destination_warehouse_id: string | null
          effect_mode: string | null
          id: string | null
          item_id: string | null
          module: string | null
          movement_no: string | null
          movement_type: string | null
          notes: string | null
          order_item_id: string | null
          package_count: number | null
          package_weight_kg: number | null
          party: string | null
          performed_at: string | null
          performed_by: string | null
          period_lock_override_reason: string | null
          product_id: string | null
          quantity: number | null
          quantity_kg: number | null
          reason: string | null
          reference: string | null
          reference_id: string | null
          reference_type: string | null
          reverses_movement_id: string | null
          source_id: string | null
          source_line_id: string | null
          source_type: string | null
          source_warehouse_id: string | null
          stock_after: number | null
          stock_before: number | null
          total_cost: number | null
          unit_cost: number | null
          warehouse_id: string | null
        }
        Insert: {
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          created_at?: string | null
          destination_warehouse_id?: string | null
          effect_mode?: string | null
          id?: string | null
          item_id?: string | null
          module?: string | null
          movement_no?: string | null
          movement_type?: string | null
          notes?: string | null
          order_item_id?: string | null
          package_count?: number | null
          package_weight_kg?: number | null
          party?: string | null
          performed_at?: string | null
          performed_by?: string | null
          period_lock_override_reason?: string | null
          product_id?: string | null
          quantity?: number | null
          quantity_kg?: number | null
          reason?: string | null
          reference?: string | null
          reference_id?: string | null
          reference_type?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_line_id?: string | null
          source_type?: string | null
          source_warehouse_id?: string | null
          stock_after?: number | null
          stock_before?: number | null
          total_cost?: number | null
          unit_cost?: number | null
          warehouse_id?: string | null
        }
        Update: {
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          created_at?: string | null
          destination_warehouse_id?: string | null
          effect_mode?: string | null
          id?: string | null
          item_id?: string | null
          module?: string | null
          movement_no?: string | null
          movement_type?: string | null
          notes?: string | null
          order_item_id?: string | null
          package_count?: number | null
          package_weight_kg?: number | null
          party?: string | null
          performed_at?: string | null
          performed_by?: string | null
          period_lock_override_reason?: string | null
          product_id?: string | null
          quantity?: number | null
          quantity_kg?: number | null
          reason?: string | null
          reference?: string | null
          reference_id?: string | null
          reference_type?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_line_id?: string | null
          source_type?: string | null
          source_warehouse_id?: string | null
          stock_after?: number | null
          stock_before?: number | null
          total_cost?: number | null
          unit_cost?: number | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      bak_slaughter_mis_approve_20261012_outputs: {
        Row: {
          actual_weight_kg: number | null
          auto_cost_per_kg: number | null
          barcode: string | null
          batch_id: string | null
          branch_id: string | null
          created_at: string | null
          cut_name_ar: string | null
          damaged_weight_kg: number | null
          destination: string | null
          expiry_date: string | null
          id: string | null
          manual_cost_per_kg: number | null
          manual_sale_price_per_kg: number | null
          notes: string | null
          package_count: number | null
          price_edit_reason: string | null
          price_updated_at: string | null
          price_updated_by: string | null
          product_id: string | null
          quality_status: string | null
          quarantined_weight_kg: number | null
          received_at: string | null
          received_by: string | null
          received_inventory_item_id: string | null
          received_status: string | null
          received_warehouse_id: string | null
          reverse_movement_id: string | null
          reversed_at: string | null
          reversed_by: string | null
          standard_weight_kg: number | null
          suggested_sale_price_per_kg: number | null
          total_cost: number | null
          unit_cost: number | null
          unit_price: number | null
          variance_kg: number | null
          variance_pct: number | null
          yield_standard_id: string | null
        }
        Insert: {
          actual_weight_kg?: number | null
          auto_cost_per_kg?: number | null
          barcode?: string | null
          batch_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          cut_name_ar?: string | null
          damaged_weight_kg?: number | null
          destination?: string | null
          expiry_date?: string | null
          id?: string | null
          manual_cost_per_kg?: number | null
          manual_sale_price_per_kg?: number | null
          notes?: string | null
          package_count?: number | null
          price_edit_reason?: string | null
          price_updated_at?: string | null
          price_updated_by?: string | null
          product_id?: string | null
          quality_status?: string | null
          quarantined_weight_kg?: number | null
          received_at?: string | null
          received_by?: string | null
          received_inventory_item_id?: string | null
          received_status?: string | null
          received_warehouse_id?: string | null
          reverse_movement_id?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          standard_weight_kg?: number | null
          suggested_sale_price_per_kg?: number | null
          total_cost?: number | null
          unit_cost?: number | null
          unit_price?: number | null
          variance_kg?: number | null
          variance_pct?: number | null
          yield_standard_id?: string | null
        }
        Update: {
          actual_weight_kg?: number | null
          auto_cost_per_kg?: number | null
          barcode?: string | null
          batch_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          cut_name_ar?: string | null
          damaged_weight_kg?: number | null
          destination?: string | null
          expiry_date?: string | null
          id?: string | null
          manual_cost_per_kg?: number | null
          manual_sale_price_per_kg?: number | null
          notes?: string | null
          package_count?: number | null
          price_edit_reason?: string | null
          price_updated_at?: string | null
          price_updated_by?: string | null
          product_id?: string | null
          quality_status?: string | null
          quarantined_weight_kg?: number | null
          received_at?: string | null
          received_by?: string | null
          received_inventory_item_id?: string | null
          received_status?: string | null
          received_warehouse_id?: string | null
          reverse_movement_id?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          standard_weight_kg?: number | null
          suggested_sale_price_per_kg?: number | null
          total_cost?: number | null
          unit_cost?: number | null
          unit_price?: number | null
          variance_kg?: number | null
          variance_pct?: number | null
          yield_standard_id?: string | null
        }
        Relationships: []
      }
      bom_approval_audit: {
        Row: {
          action: string
          id: string
          module: string
          notes: string | null
          performed_at: string
          performed_by: string | null
          product_code: string | null
          recipe_id: string | null
          result: Json | null
          version: number | null
        }
        Insert: {
          action: string
          id?: string
          module: string
          notes?: string | null
          performed_at?: string
          performed_by?: string | null
          product_code?: string | null
          recipe_id?: string | null
          result?: Json | null
          version?: number | null
        }
        Update: {
          action?: string
          id?: string
          module?: string
          notes?: string | null
          performed_at?: string
          performed_by?: string | null
          product_code?: string | null
          recipe_id?: string | null
          result?: Json | null
          version?: number | null
        }
        Relationships: []
      }
      bostta_delivery_uploads: {
        Row: {
          created_at: string
          filename: string
          id: string
          product_diffs_count: number
          shipments_total: number
          summary: Json | null
          unmatched_count: number
          updated_count: number
          uploaded_at: string
          uploaded_by: string | null
          warnings_count: number
        }
        Insert: {
          created_at?: string
          filename: string
          id?: string
          product_diffs_count?: number
          shipments_total?: number
          summary?: Json | null
          unmatched_count?: number
          updated_count?: number
          uploaded_at?: string
          uploaded_by?: string | null
          warnings_count?: number
        }
        Update: {
          created_at?: string
          filename?: string
          id?: string
          product_diffs_count?: number
          shipments_total?: number
          summary?: Json | null
          unmatched_count?: number
          updated_count?: number
          uploaded_at?: string
          uploaded_by?: string | null
          warnings_count?: number
        }
        Relationships: []
      }
      branches: {
        Row: {
          address: string | null
          code: string
          created_at: string
          id: string
          is_active: boolean
          manager_id: string | null
          name_ar: string
          phone: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          manager_id?: string | null
          name_ar: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          manager_id?: string | null
          name_ar?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      brooding_batch_movements: {
        Row: {
          batch_id: string
          cost_delta: number
          count_delta: number
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          movement_date: string
          movement_type: Database["public"]["Enums"]["brooding_movement_type"]
          reference_id: string | null
        }
        Insert: {
          batch_id: string
          cost_delta?: number
          count_delta?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          movement_date?: string
          movement_type: Database["public"]["Enums"]["brooding_movement_type"]
          reference_id?: string | null
        }
        Update: {
          batch_id?: string
          cost_delta?: number
          count_delta?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          movement_date?: string
          movement_type?: Database["public"]["Enums"]["brooding_movement_type"]
          reference_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brooding_batch_movements_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "brooding_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      brooding_batches: {
        Row: {
          age_at_receipt_days: number
          batch_number: string
          cost_per_bird: number
          created_at: string
          created_by: string | null
          current_count: number
          id: string
          mortality_count: number
          notes: string | null
          original_count: number
          rearing_location: string
          received_date: string
          sold_count: number
          source: string
          source_chick_trading_batch_id: string | null
          source_hatchery_batch_id: string | null
          status: Database["public"]["Enums"]["brooding_batch_status"]
          total_cost: number
          transferred_count: number
          updated_at: string
        }
        Insert: {
          age_at_receipt_days?: number
          batch_number: string
          cost_per_bird?: number
          created_at?: string
          created_by?: string | null
          current_count: number
          id?: string
          mortality_count?: number
          notes?: string | null
          original_count: number
          rearing_location?: string
          received_date: string
          sold_count?: number
          source?: string
          source_chick_trading_batch_id?: string | null
          source_hatchery_batch_id?: string | null
          status?: Database["public"]["Enums"]["brooding_batch_status"]
          total_cost?: number
          transferred_count?: number
          updated_at?: string
        }
        Update: {
          age_at_receipt_days?: number
          batch_number?: string
          cost_per_bird?: number
          created_at?: string
          created_by?: string | null
          current_count?: number
          id?: string
          mortality_count?: number
          notes?: string | null
          original_count?: number
          rearing_location?: string
          received_date?: string
          sold_count?: number
          source?: string
          source_chick_trading_batch_id?: string | null
          source_hatchery_batch_id?: string | null
          status?: Database["public"]["Enums"]["brooding_batch_status"]
          total_cost?: number
          transferred_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "brooding_batches_source_chick_trading_batch_id_fkey"
            columns: ["source_chick_trading_batch_id"]
            isOneToOne: false
            referencedRelation: "chick_trading_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      brooding_chick_sales: {
        Row: {
          age_at_sale_days: number | null
          age_label_snapshot: string | null
          batch_id: string
          cost_at_sale: number
          count: number
          created_at: string
          created_by: string | null
          customer_name: string
          expected_sale_value: number | null
          id: string
          live_price_per_kg: number | null
          live_weight_kg: number | null
          market_price_at_sale: number | null
          notes: string | null
          payment_method: string | null
          profit: number
          sale_date: string
          sale_method: string | null
          total_amount: number
          treasury: string | null
          unit_price: number
        }
        Insert: {
          age_at_sale_days?: number | null
          age_label_snapshot?: string | null
          batch_id: string
          cost_at_sale?: number
          count: number
          created_at?: string
          created_by?: string | null
          customer_name: string
          expected_sale_value?: number | null
          id?: string
          live_price_per_kg?: number | null
          live_weight_kg?: number | null
          market_price_at_sale?: number | null
          notes?: string | null
          payment_method?: string | null
          profit?: number
          sale_date?: string
          sale_method?: string | null
          total_amount: number
          treasury?: string | null
          unit_price: number
        }
        Update: {
          age_at_sale_days?: number | null
          age_label_snapshot?: string | null
          batch_id?: string
          cost_at_sale?: number
          count?: number
          created_at?: string
          created_by?: string | null
          customer_name?: string
          expected_sale_value?: number | null
          id?: string
          live_price_per_kg?: number | null
          live_weight_kg?: number | null
          market_price_at_sale?: number | null
          notes?: string | null
          payment_method?: string | null
          profit?: number
          sale_date?: string
          sale_method?: string | null
          total_amount?: number
          treasury?: string | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "brooding_chick_sales_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "brooding_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      brooding_cost_snapshots: {
        Row: {
          batch_id: string
          cost_per_bird: number
          created_at: string
          current_count: number
          id: string
          notes: string | null
          snapshot_date: string
          total_cost: number
        }
        Insert: {
          batch_id: string
          cost_per_bird: number
          created_at?: string
          current_count: number
          id?: string
          notes?: string | null
          snapshot_date?: string
          total_cost: number
        }
        Update: {
          batch_id?: string
          cost_per_bird?: number
          created_at?: string
          current_count?: number
          id?: string
          notes?: string | null
          snapshot_date?: string
          total_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "brooding_cost_snapshots_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "brooding_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      brooding_expenses: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string | null
          expense_date: string
          expense_type: Database["public"]["Enums"]["brooding_expense_type"]
          id: string
          item_name: string | null
          notes: string | null
          payment_source: string | null
          quantity: number | null
          total_amount: number
          treasury: string | null
          unit_price: number | null
        }
        Insert: {
          batch_id: string
          created_at?: string
          created_by?: string | null
          expense_date?: string
          expense_type: Database["public"]["Enums"]["brooding_expense_type"]
          id?: string
          item_name?: string | null
          notes?: string | null
          payment_source?: string | null
          quantity?: number | null
          total_amount: number
          treasury?: string | null
          unit_price?: number | null
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string | null
          expense_date?: string
          expense_type?: Database["public"]["Enums"]["brooding_expense_type"]
          id?: string
          item_name?: string | null
          notes?: string | null
          payment_source?: string | null
          quantity?: number | null
          total_amount?: number
          treasury?: string | null
          unit_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "brooding_expenses_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "brooding_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      brooding_feed_inventory: {
        Row: {
          created_at: string
          current_kg: number
          feed_name: string
          id: string
          last_unit_cost: number
          notes: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          current_kg?: number
          feed_name: string
          id?: string
          last_unit_cost?: number
          notes?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_kg?: number
          feed_name?: string
          id?: string
          last_unit_cost?: number
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      brooding_feed_issuance: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string | null
          feed_id: string | null
          feed_name: string
          feed_warehouse_product_id: string | null
          id: string
          issue_date: string
          notes: string | null
          quantity_kg: number
          reference_id: string
          stock_after: number | null
          stock_before: number | null
          total_cost: number
          unit_cost: number
        }
        Insert: {
          batch_id: string
          created_at?: string
          created_by?: string | null
          feed_id?: string | null
          feed_name: string
          feed_warehouse_product_id?: string | null
          id?: string
          issue_date?: string
          notes?: string | null
          quantity_kg: number
          reference_id?: string
          stock_after?: number | null
          stock_before?: number | null
          total_cost?: number
          unit_cost?: number
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string | null
          feed_id?: string | null
          feed_name?: string
          feed_warehouse_product_id?: string | null
          id?: string
          issue_date?: string
          notes?: string | null
          quantity_kg?: number
          reference_id?: string
          stock_after?: number | null
          stock_before?: number | null
          total_cost?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "brooding_feed_issuance_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "brooding_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brooding_feed_issuance_feed_id_fkey"
            columns: ["feed_id"]
            isOneToOne: false
            referencedRelation: "brooding_feed_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      brooding_feed_stock_movements: {
        Row: {
          batch_id: string | null
          created_at: string
          created_by: string | null
          feed_id: string
          id: string
          invoice_no: string | null
          movement_type: string
          notes: string | null
          quantity_kg: number
          source_id: string | null
          source_type: string
          total_cost: number
          unit_cost: number
        }
        Insert: {
          batch_id?: string | null
          created_at?: string
          created_by?: string | null
          feed_id: string
          id?: string
          invoice_no?: string | null
          movement_type: string
          notes?: string | null
          quantity_kg: number
          source_id?: string | null
          source_type?: string
          total_cost?: number
          unit_cost?: number
        }
        Update: {
          batch_id?: string | null
          created_at?: string
          created_by?: string | null
          feed_id?: string
          id?: string
          invoice_no?: string | null
          movement_type?: string
          notes?: string | null
          quantity_kg?: number
          source_id?: string | null
          source_type?: string
          total_cost?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "brooding_feed_stock_movements_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "brooding_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brooding_feed_stock_movements_feed_id_fkey"
            columns: ["feed_id"]
            isOneToOne: false
            referencedRelation: "brooding_feed_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      brooding_market_prices: {
        Row: {
          active: boolean
          age_from_days: number
          age_label: string
          age_to_days: number | null
          created_at: string
          id: string
          live_weight_price_per_kg: number | null
          market_price_per_bird: number | null
          sale_method: string
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          active?: boolean
          age_from_days: number
          age_label: string
          age_to_days?: number | null
          created_at?: string
          id?: string
          live_weight_price_per_kg?: number | null
          market_price_per_bird?: number | null
          sale_method?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          age_from_days?: number
          age_label?: string
          age_to_days?: number | null
          created_at?: string
          id?: string
          live_weight_price_per_kg?: number | null
          market_price_per_bird?: number | null
          sale_method?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      brooding_medicine_issuance: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string | null
          id: string
          issue_date: string
          medicine_name: string
          notes: string | null
          quantity: number
          total_cost: number
          unit: string | null
          unit_cost: number
        }
        Insert: {
          batch_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          issue_date?: string
          medicine_name: string
          notes?: string | null
          quantity: number
          total_cost?: number
          unit?: string | null
          unit_cost?: number
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          issue_date?: string
          medicine_name?: string
          notes?: string | null
          quantity?: number
          total_cost?: number
          unit?: string | null
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "brooding_medicine_issuance_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "brooding_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      brooding_mortality: {
        Row: {
          batch_id: string
          count: number
          created_at: string
          created_by: string | null
          id: string
          mortality_date: string
          notes: string | null
          reason: string
        }
        Insert: {
          batch_id: string
          count: number
          created_at?: string
          created_by?: string | null
          id?: string
          mortality_date?: string
          notes?: string | null
          reason: string
        }
        Update: {
          batch_id?: string
          count?: number
          created_at?: string
          created_by?: string | null
          id?: string
          mortality_date?: string
          notes?: string | null
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "brooding_mortality_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "brooding_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      brooding_movements: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          batch_id: string | null
          created_at: string
          created_by: string | null
          direction: string
          from_party: string | null
          id: string
          item_name: string | null
          linked_movement_id: string | null
          metadata: Json | null
          movement_no: string
          movement_type: string
          notes: string | null
          quantity: number | null
          reference_no: string | null
          reverses_movement_id: string | null
          source_id: string | null
          source_table: string | null
          status: string
          to_party: string | null
          total_cost: number | null
          unit: string | null
          unit_cost: number | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          created_at?: string
          created_by?: string | null
          direction?: string
          from_party?: string | null
          id?: string
          item_name?: string | null
          linked_movement_id?: string | null
          metadata?: Json | null
          movement_no: string
          movement_type: string
          notes?: string | null
          quantity?: number | null
          reference_no?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_table?: string | null
          status?: string
          to_party?: string | null
          total_cost?: number | null
          unit?: string | null
          unit_cost?: number | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          created_at?: string
          created_by?: string | null
          direction?: string
          from_party?: string | null
          id?: string
          item_name?: string | null
          linked_movement_id?: string | null
          metadata?: Json | null
          movement_no?: string
          movement_type?: string
          notes?: string | null
          quantity?: number | null
          reference_no?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_table?: string | null
          status?: string
          to_party?: string | null
          total_cost?: number | null
          unit?: string | null
          unit_cost?: number | null
        }
        Relationships: []
      }
      brooding_settings: {
        Row: {
          company_name: string
          default_chick_price: number
          default_live_weight_price_per_kg: number
          feed_cost_per_kg_phase1: number
          feed_cost_per_kg_phase2: number
          id: boolean
          low_feed_alert_kg: number
          mortality_alert_pct: number
          phase_split_months: number
          print_accent_color: string
          print_header_color: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          company_name?: string
          default_chick_price?: number
          default_live_weight_price_per_kg?: number
          feed_cost_per_kg_phase1?: number
          feed_cost_per_kg_phase2?: number
          id?: boolean
          low_feed_alert_kg?: number
          mortality_alert_pct?: number
          phase_split_months?: number
          print_accent_color?: string
          print_header_color?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_name?: string
          default_chick_price?: number
          default_live_weight_price_per_kg?: number
          feed_cost_per_kg_phase1?: number
          feed_cost_per_kg_phase2?: number
          id?: boolean
          low_feed_alert_kg?: number
          mortality_alert_pct?: number
          phase_split_months?: number
          print_accent_color?: string
          print_header_color?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      brooding_to_slaughter_transfers: {
        Row: {
          avg_weight_kg: number | null
          batch_id: string
          count: number
          created_at: string
          created_by: string | null
          expected_profit_loss: number
          id: string
          live_price_per_kg: number
          notes: string | null
          slaughter_reference: string | null
          total_weight_kg: number | null
          transfer_date: string
          transferred_cost: number
          valuation_amount: number
        }
        Insert: {
          avg_weight_kg?: number | null
          batch_id: string
          count: number
          created_at?: string
          created_by?: string | null
          expected_profit_loss?: number
          id?: string
          live_price_per_kg?: number
          notes?: string | null
          slaughter_reference?: string | null
          total_weight_kg?: number | null
          transfer_date?: string
          transferred_cost?: number
          valuation_amount?: number
        }
        Update: {
          avg_weight_kg?: number | null
          batch_id?: string
          count?: number
          created_at?: string
          created_by?: string | null
          expected_profit_loss?: number
          id?: string
          live_price_per_kg?: number
          notes?: string | null
          slaughter_reference?: string | null
          total_weight_kg?: number | null
          transfer_date?: string
          transferred_cost?: number
          valuation_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "brooding_to_slaughter_transfers_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "brooding_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      catering_customers: {
        Row: {
          address: string | null
          city: string | null
          created_at: string
          created_by: string | null
          customer_type: string
          email: string | null
          id: string
          name: string
          notes: string | null
          payment_terms: string | null
          phone: string
          phone2: string | null
          tax_number: string | null
          total_orders: number
          total_spent: number
          updated_at: string
        }
        Insert: {
          address?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          customer_type?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          payment_terms?: string | null
          phone: string
          phone2?: string | null
          tax_number?: string | null
          total_orders?: number
          total_spent?: number
          updated_at?: string
        }
        Update: {
          address?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          customer_type?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          payment_terms?: string | null
          phone?: string
          phone2?: string | null
          tax_number?: string | null
          total_orders?: number
          total_spent?: number
          updated_at?: string
        }
        Relationships: []
      }
      catering_inventory_movements: {
        Row: {
          created_at: string
          id: string
          movement_type: string
          notes: string | null
          performed_by: string | null
          quantity: number
          raw_material_id: string
          reference: string | null
          related_order_id: string | null
          related_po_id: string | null
          unit_cost: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          movement_type: string
          notes?: string | null
          performed_by?: string | null
          quantity: number
          raw_material_id: string
          reference?: string | null
          related_order_id?: string | null
          related_po_id?: string | null
          unit_cost?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          movement_type?: string
          notes?: string | null
          performed_by?: string | null
          quantity?: number
          raw_material_id?: string
          reference?: string | null
          related_order_id?: string | null
          related_po_id?: string | null
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "catering_inventory_movements_raw_material_id_fkey"
            columns: ["raw_material_id"]
            isOneToOne: false
            referencedRelation: "catering_raw_materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catering_inventory_movements_related_order_id_fkey"
            columns: ["related_order_id"]
            isOneToOne: false
            referencedRelation: "catering_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catering_inventory_movements_related_po_id_fkey"
            columns: ["related_po_id"]
            isOneToOne: false
            referencedRelation: "catering_purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      catering_manufacturing_invoices: {
        Row: {
          batch_quantity: number
          created_at: string
          created_by: string | null
          id: string
          invoice_number: string
          labor_cost: number
          materials_cost: number
          notes: string | null
          overhead_cost: number
          product_id: string
          total_cost: number
          unit_cost: number
        }
        Insert: {
          batch_quantity?: number
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_number: string
          labor_cost?: number
          materials_cost?: number
          notes?: string | null
          overhead_cost?: number
          product_id: string
          total_cost?: number
          unit_cost?: number
        }
        Update: {
          batch_quantity?: number
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_number?: string
          labor_cost?: number
          materials_cost?: number
          notes?: string | null
          overhead_cost?: number
          product_id?: string
          total_cost?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "catering_manufacturing_invoices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "catering_products"
            referencedColumns: ["id"]
          },
        ]
      }
      catering_order_items: {
        Row: {
          created_at: string
          id: string
          kitchen_section: string
          notes: string | null
          order_id: string
          prep_status: string
          product_id: string | null
          product_image: string | null
          product_name: string
          quantity: number
          total_price: number
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          kitchen_section?: string
          notes?: string | null
          order_id: string
          prep_status?: string
          product_id?: string | null
          product_image?: string | null
          product_name: string
          quantity?: number
          total_price?: number
          unit_price?: number
        }
        Update: {
          created_at?: string
          id?: string
          kitchen_section?: string
          notes?: string | null
          order_id?: string
          prep_status?: string
          product_id?: string | null
          product_image?: string | null
          product_name?: string
          quantity?: number
          total_price?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "catering_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "catering_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catering_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "catering_products"
            referencedColumns: ["id"]
          },
        ]
      }
      catering_orders: {
        Row: {
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_name_snapshot: string
          customer_notes: string | null
          delivery_address: string | null
          delivery_date: string | null
          delivery_fee: number
          delivery_time: string | null
          discount: number
          id: string
          internal_notes: string | null
          kitchen_out_time: string | null
          order_number: string
          payment_method: string
          payment_status: string
          sales_team: string
          serving_time: string | null
          status: string
          subtotal: number
          tax: number
          total: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_name_snapshot: string
          customer_notes?: string | null
          delivery_address?: string | null
          delivery_date?: string | null
          delivery_fee?: number
          delivery_time?: string | null
          discount?: number
          id?: string
          internal_notes?: string | null
          kitchen_out_time?: string | null
          order_number: string
          payment_method?: string
          payment_status?: string
          sales_team?: string
          serving_time?: string | null
          status?: string
          subtotal?: number
          tax?: number
          total?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_name_snapshot?: string
          customer_notes?: string | null
          delivery_address?: string | null
          delivery_date?: string | null
          delivery_fee?: number
          delivery_time?: string | null
          discount?: number
          id?: string
          internal_notes?: string | null
          kitchen_out_time?: string | null
          order_number?: string
          payment_method?: string
          payment_status?: string
          sales_team?: string
          serving_time?: string | null
          status?: string
          subtotal?: number
          tax?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catering_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "catering_customers"
            referencedColumns: ["id"]
          },
        ]
      }
      catering_product_recipe_items: {
        Row: {
          created_at: string
          id: string
          product_id: string
          quantity: number
          raw_material_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          quantity?: number
          raw_material_id: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          raw_material_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "catering_product_recipe_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "catering_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catering_product_recipe_items_raw_material_id_fkey"
            columns: ["raw_material_id"]
            isOneToOne: false
            referencedRelation: "catering_raw_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      catering_products: {
        Row: {
          ai_reasoning: string | null
          ai_suggested_price: number | null
          category: string | null
          computed_cost: number
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_active: boolean
          kitchen_section: string
          market_price_avg: number | null
          market_price_high: number | null
          market_price_low: number | null
          name: string
          sale_price: number
          unit: string
          updated_at: string
        }
        Insert: {
          ai_reasoning?: string | null
          ai_suggested_price?: number | null
          category?: string | null
          computed_cost?: number
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          kitchen_section?: string
          market_price_avg?: number | null
          market_price_high?: number | null
          market_price_low?: number | null
          name: string
          sale_price?: number
          unit?: string
          updated_at?: string
        }
        Update: {
          ai_reasoning?: string | null
          ai_suggested_price?: number | null
          category?: string | null
          computed_cost?: number
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          kitchen_section?: string
          market_price_avg?: number | null
          market_price_high?: number | null
          market_price_low?: number | null
          name?: string
          sale_price?: number
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      catering_purchase_order_items: {
        Row: {
          created_at: string
          id: string
          po_id: string
          quantity: number
          raw_material_id: string
          received_qty: number
          total_cost: number
          unit_cost: number
        }
        Insert: {
          created_at?: string
          id?: string
          po_id: string
          quantity?: number
          raw_material_id: string
          received_qty?: number
          total_cost?: number
          unit_cost?: number
        }
        Update: {
          created_at?: string
          id?: string
          po_id?: string
          quantity?: number
          raw_material_id?: string
          received_qty?: number
          total_cost?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "catering_purchase_order_items_po_id_fkey"
            columns: ["po_id"]
            isOneToOne: false
            referencedRelation: "catering_purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catering_purchase_order_items_raw_material_id_fkey"
            columns: ["raw_material_id"]
            isOneToOne: false
            referencedRelation: "catering_raw_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      catering_purchase_orders: {
        Row: {
          created_at: string
          created_by: string | null
          delivery_to: string
          id: string
          notes: string | null
          po_number: string
          related_order_id: string | null
          status: string
          supplier_id: string | null
          total: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          delivery_to?: string
          id?: string
          notes?: string | null
          po_number: string
          related_order_id?: string | null
          status?: string
          supplier_id?: string | null
          total?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          delivery_to?: string
          id?: string
          notes?: string | null
          po_number?: string
          related_order_id?: string | null
          status?: string
          supplier_id?: string | null
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catering_purchase_orders_related_order_id_fkey"
            columns: ["related_order_id"]
            isOneToOne: false
            referencedRelation: "catering_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catering_purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "catering_suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      catering_raw_materials: {
        Row: {
          category: string | null
          created_at: string
          id: string
          is_active: boolean
          low_stock_threshold: number
          name: string
          notes: string | null
          stock: number
          supplier_id: string | null
          unit: string
          unit_cost: number
          updated_at: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          low_stock_threshold?: number
          name: string
          notes?: string | null
          stock?: number
          supplier_id?: string | null
          unit?: string
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          low_stock_threshold?: number
          name?: string
          notes?: string | null
          stock?: number
          supplier_id?: string | null
          unit?: string
          unit_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catering_raw_materials_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "catering_suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      catering_sales_invoices: {
        Row: {
          created_at: string
          customer_id: string | null
          due_date: string | null
          id: string
          invoice_number: string
          order_id: string
          paid_amount: number
          payment_method: string
          payment_status: string
          total: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          customer_id?: string | null
          due_date?: string | null
          id?: string
          invoice_number: string
          order_id: string
          paid_amount?: number
          payment_method?: string
          payment_status?: string
          total?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          due_date?: string | null
          id?: string
          invoice_number?: string
          order_id?: string
          paid_amount?: number
          payment_method?: string
          payment_status?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catering_sales_invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "catering_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catering_sales_invoices_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "catering_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      catering_suppliers: {
        Row: {
          address: string | null
          contact_person: string | null
          created_at: string
          email: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          payment_terms: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          payment_terms?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          payment_terms?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      chick_movements: {
        Row: {
          age_days: number | null
          created_at: string
          dead: number
          id: string
          incoming: number
          is_test: boolean
          movement_date: string
          notes: string | null
          outgoing: number
          sold: number
          source: string
          source_batch_id: string | null
          unit_price: number
        }
        Insert: {
          age_days?: number | null
          created_at?: string
          dead?: number
          id?: string
          incoming?: number
          is_test?: boolean
          movement_date: string
          notes?: string | null
          outgoing?: number
          sold?: number
          source: string
          source_batch_id?: string | null
          unit_price?: number
        }
        Update: {
          age_days?: number | null
          created_at?: string
          dead?: number
          id?: string
          incoming?: number
          is_test?: boolean
          movement_date?: string
          notes?: string | null
          outgoing?: number
          sold?: number
          source?: string
          source_batch_id?: string | null
          unit_price?: number
        }
        Relationships: []
      }
      chick_orders: {
        Row: {
          chick_age: string
          chick_count: number
          chick_price: number
          city: string
          created_at: string
          created_by: string
          customer_name: string
          governorate: string
          id: string
          notes: string | null
          phone_primary: string
          phone_secondary: string | null
          status: Database["public"]["Enums"]["chick_order_status"]
          total_amount: number | null
          updated_at: string
        }
        Insert: {
          chick_age: string
          chick_count: number
          chick_price: number
          city: string
          created_at?: string
          created_by?: string
          customer_name: string
          governorate: string
          id?: string
          notes?: string | null
          phone_primary: string
          phone_secondary?: string | null
          status?: Database["public"]["Enums"]["chick_order_status"]
          total_amount?: number | null
          updated_at?: string
        }
        Update: {
          chick_age?: string
          chick_count?: number
          chick_price?: number
          city?: string
          created_at?: string
          created_by?: string
          customer_name?: string
          governorate?: string
          id?: string
          notes?: string | null
          phone_primary?: string
          phone_secondary?: string | null
          status?: Database["public"]["Enums"]["chick_order_status"]
          total_amount?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      chick_trading_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json | null
          entity_id: string | null
          entity_type: string
          id: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string
          id?: string
        }
        Relationships: []
      }
      chick_trading_batches: {
        Row: {
          age_at_purchase: number
          attachment_url: string | null
          batch_no: string
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string | null
          current_count: number
          dead_count: number
          deferred_paid_at: string | null
          deferred_payment_treasury: string | null
          diff_amount: number
          diff_treasury_source: string | null
          disinfection_cost: number
          id: string
          linked_brooding_batch_id: string | null
          main_account_id: string | null
          notes: string | null
          original_count: number
          other_costs: number
          paid_amount: number
          payment_status: string
          purchase_date: string
          purchase_total: number
          settlement_id: string | null
          sold_count: number
          status: string
          supplier_name: string
          transport_cost: number
          treasury_source: string
          unit_purchase_price: number
          updated_at: string
        }
        Insert: {
          age_at_purchase?: number
          attachment_url?: string | null
          batch_no: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          current_count: number
          dead_count?: number
          deferred_paid_at?: string | null
          deferred_payment_treasury?: string | null
          diff_amount?: number
          diff_treasury_source?: string | null
          disinfection_cost?: number
          id?: string
          linked_brooding_batch_id?: string | null
          main_account_id?: string | null
          notes?: string | null
          original_count: number
          other_costs?: number
          paid_amount?: number
          payment_status?: string
          purchase_date?: string
          purchase_total?: number
          settlement_id?: string | null
          sold_count?: number
          status?: string
          supplier_name: string
          transport_cost?: number
          treasury_source: string
          unit_purchase_price?: number
          updated_at?: string
        }
        Update: {
          age_at_purchase?: number
          attachment_url?: string | null
          batch_no?: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          current_count?: number
          dead_count?: number
          deferred_paid_at?: string | null
          deferred_payment_treasury?: string | null
          diff_amount?: number
          diff_treasury_source?: string | null
          disinfection_cost?: number
          id?: string
          linked_brooding_batch_id?: string | null
          main_account_id?: string | null
          notes?: string | null
          original_count?: number
          other_costs?: number
          paid_amount?: number
          payment_status?: string
          purchase_date?: string
          purchase_total?: number
          settlement_id?: string | null
          sold_count?: number
          status?: string
          supplier_name?: string
          transport_cost?: number
          treasury_source?: string
          unit_purchase_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chick_trading_batches_linked_brooding_batch_id_fkey"
            columns: ["linked_brooding_batch_id"]
            isOneToOne: false
            referencedRelation: "brooding_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      chick_trading_debt_settlements: {
        Row: {
          balance_after: number
          balance_before: number
          created_at: string
          created_by: string | null
          customer_name: string
          diff_amount: number
          diff_treasury_source: string | null
          id: string
          notes: string | null
          purchase_batch_id: string
          settlement_amount: number
          settlement_no: string
          updated_at: string
        }
        Insert: {
          balance_after: number
          balance_before: number
          created_at?: string
          created_by?: string | null
          customer_name: string
          diff_amount?: number
          diff_treasury_source?: string | null
          id?: string
          notes?: string | null
          purchase_batch_id: string
          settlement_amount: number
          settlement_no: string
          updated_at?: string
        }
        Update: {
          balance_after?: number
          balance_before?: number
          created_at?: string
          created_by?: string | null
          customer_name?: string
          diff_amount?: number
          diff_treasury_source?: string | null
          id?: string
          notes?: string | null
          purchase_batch_id?: string
          settlement_amount?: number
          settlement_no?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chick_trading_debt_settlements_purchase_batch_id_fkey"
            columns: ["purchase_batch_id"]
            isOneToOne: false
            referencedRelation: "chick_trading_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      chick_trading_expenses: {
        Row: {
          amount: number
          batch_id: string
          created_at: string
          created_by: string | null
          expense_date: string
          expense_type: string
          id: string
          main_account_id: string | null
          notes: string | null
          quantity: number | null
          treasury_source: string
          unit: string | null
        }
        Insert: {
          amount: number
          batch_id: string
          created_at?: string
          created_by?: string | null
          expense_date?: string
          expense_type: string
          id?: string
          main_account_id?: string | null
          notes?: string | null
          quantity?: number | null
          treasury_source?: string
          unit?: string | null
        }
        Update: {
          amount?: number
          batch_id?: string
          created_at?: string
          created_by?: string | null
          expense_date?: string
          expense_type?: string
          id?: string
          main_account_id?: string | null
          notes?: string | null
          quantity?: number | null
          treasury_source?: string
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chick_trading_expenses_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "chick_trading_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      chick_trading_mortality: {
        Row: {
          batch_id: string
          count: number
          created_at: string
          created_by: string | null
          id: string
          mortality_date: string
          reason: string | null
        }
        Insert: {
          batch_id: string
          count: number
          created_at?: string
          created_by?: string | null
          id?: string
          mortality_date?: string
          reason?: string | null
        }
        Update: {
          batch_id?: string
          count?: number
          created_at?: string
          created_by?: string | null
          id?: string
          mortality_date?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chick_trading_mortality_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "chick_trading_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      chick_trading_sales: {
        Row: {
          address: string | null
          batch_id: string
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          collected: boolean
          collected_at: string | null
          collected_by: string | null
          collection_main_account_id: string | null
          collection_treasury: string | null
          cost_per_chick_snapshot: number
          created_at: string
          created_by: string | null
          customer_name: string
          id: string
          main_account_id: string | null
          notes: string | null
          payment_method: string
          phone: string | null
          profit_snapshot: number
          quantity: number
          sale_date: string
          sale_no: string
          status: string
          total: number
          total_cost_snapshot: number
          treasury_destination: string | null
          unit_price: number
          updated_at: string
        }
        Insert: {
          address?: string | null
          batch_id: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          collected?: boolean
          collected_at?: string | null
          collected_by?: string | null
          collection_main_account_id?: string | null
          collection_treasury?: string | null
          cost_per_chick_snapshot?: number
          created_at?: string
          created_by?: string | null
          customer_name: string
          id?: string
          main_account_id?: string | null
          notes?: string | null
          payment_method: string
          phone?: string | null
          profit_snapshot?: number
          quantity: number
          sale_date?: string
          sale_no: string
          status?: string
          total: number
          total_cost_snapshot?: number
          treasury_destination?: string | null
          unit_price: number
          updated_at?: string
        }
        Update: {
          address?: string | null
          batch_id?: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          collected?: boolean
          collected_at?: string | null
          collected_by?: string | null
          collection_main_account_id?: string | null
          collection_treasury?: string | null
          cost_per_chick_snapshot?: number
          created_at?: string
          created_by?: string | null
          customer_name?: string
          id?: string
          main_account_id?: string | null
          notes?: string | null
          payment_method?: string
          phone?: string | null
          profit_snapshot?: number
          quantity?: number
          sale_date?: string
          sale_no?: string
          status?: string
          total?: number
          total_cost_snapshot?: number
          treasury_destination?: string | null
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chick_trading_sales_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "chick_trading_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      cm_ad_attributions: {
        Row: {
          ad_id: string | null
          campaign_id: string | null
          captured_at: string
          conversation_id: string
          created_at: string
          ctwa_clid: string | null
          id: string
          manual_value: string | null
          method: string
          referral_headline: string | null
          referral_source_id: string | null
          referral_source_type: string | null
          set_by: string | null
          updated_at: string
        }
        Insert: {
          ad_id?: string | null
          campaign_id?: string | null
          captured_at?: string
          conversation_id: string
          created_at?: string
          ctwa_clid?: string | null
          id?: string
          manual_value?: string | null
          method: string
          referral_headline?: string | null
          referral_source_id?: string | null
          referral_source_type?: string | null
          set_by?: string | null
          updated_at?: string
        }
        Update: {
          ad_id?: string | null
          campaign_id?: string | null
          captured_at?: string
          conversation_id?: string
          created_at?: string
          ctwa_clid?: string | null
          id?: string
          manual_value?: string | null
          method?: string
          referral_headline?: string | null
          referral_source_id?: string | null
          referral_source_type?: string | null
          set_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      cm_ad_spend_daily: {
        Row: {
          ad_account_id: string | null
          campaign_id: string
          clicks: number | null
          created_at: string
          currency: string
          entered_by: string | null
          id: string
          impressions: number | null
          source: string
          spend: number
          spend_date: string
          updated_at: string
        }
        Insert: {
          ad_account_id?: string | null
          campaign_id: string
          clicks?: number | null
          created_at?: string
          currency?: string
          entered_by?: string | null
          id?: string
          impressions?: number | null
          source?: string
          spend: number
          spend_date: string
          updated_at?: string
        }
        Update: {
          ad_account_id?: string | null
          campaign_id?: string
          clicks?: number | null
          created_at?: string
          currency?: string
          entered_by?: string | null
          id?: string
          impressions?: number | null
          source?: string
          spend?: number
          spend_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      cm_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          at: string
          before: Json | null
          entity: string
          entity_id: string | null
          id: number
        }
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          at?: string
          before?: Json | null
          entity: string
          entity_id?: string | null
          id?: number
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          at?: string
          before?: Json | null
          entity?: string
          entity_id?: string | null
          id?: number
        }
        Relationships: []
      }
      cm_calls: {
        Row: {
          call_result: string | null
          contact_id: string | null
          created_at: string
          customer_id: string | null
          direction: string
          duration_sec: number
          ended_at: string | null
          external_call_id: string
          followed_up_at: string | null
          followed_up_by: string | null
          has_vendor_recording: boolean
          hotline_username: string | null
          id: string
          imported_by: string | null
          line_id: string | null
          line_number: string | null
          moderator_id: string | null
          phone_norm: string | null
          phone_raw: string | null
          recording_path: string | null
          source: string
          started_at: string
          status: string
          switch_attempts: Json
          updated_at: string
        }
        Insert: {
          call_result?: string | null
          contact_id?: string | null
          created_at?: string
          customer_id?: string | null
          direction: string
          duration_sec?: number
          ended_at?: string | null
          external_call_id: string
          followed_up_at?: string | null
          followed_up_by?: string | null
          has_vendor_recording?: boolean
          hotline_username?: string | null
          id?: string
          imported_by?: string | null
          line_id?: string | null
          line_number?: string | null
          moderator_id?: string | null
          phone_norm?: string | null
          phone_raw?: string | null
          recording_path?: string | null
          source?: string
          started_at: string
          status: string
          switch_attempts?: Json
          updated_at?: string
        }
        Update: {
          call_result?: string | null
          contact_id?: string | null
          created_at?: string
          customer_id?: string | null
          direction?: string
          duration_sec?: number
          ended_at?: string | null
          external_call_id?: string
          followed_up_at?: string | null
          followed_up_by?: string | null
          has_vendor_recording?: boolean
          hotline_username?: string | null
          id?: string
          imported_by?: string | null
          line_id?: string | null
          line_number?: string | null
          moderator_id?: string | null
          phone_norm?: string | null
          phone_raw?: string | null
          recording_path?: string | null
          source?: string
          started_at?: string
          status?: string
          switch_attempts?: Json
          updated_at?: string
        }
        Relationships: []
      }
      cm_campaign_ads: {
        Row: {
          campaign_id: string
          created_at: string
          id: string
          meta_ad_id: string
          name: string | null
          updated_at: string
        }
        Insert: {
          campaign_id: string
          created_at?: string
          id?: string
          meta_ad_id: string
          name?: string | null
          updated_at?: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          id?: string
          meta_ad_id?: string
          name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      cm_campaign_line_map: {
        Row: {
          campaign_id: string
          created_at: string
          id: string
          line_id: string
          updated_at: string
          valid_from: string
          valid_to: string | null
        }
        Insert: {
          campaign_id: string
          created_at?: string
          id?: string
          line_id: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Update: {
          campaign_id?: string
          created_at?: string
          id?: string
          line_id?: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: []
      }
      cm_campaigns: {
        Row: {
          created_at: string
          id: string
          is_default: boolean
          meta_campaign_id: string | null
          name: string
          objective: string | null
          product_tag: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_default?: boolean
          meta_campaign_id?: string | null
          name: string
          objective?: string | null
          product_tag?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_default?: boolean
          meta_campaign_id?: string | null
          name?: string
          objective?: string | null
          product_tag?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      cm_channels: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          kind: string
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          kind: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          kind?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      cm_contact_phones: {
        Row: {
          contact_id: string | null
          created_at: string
          customer_id: string | null
          id: string
          invalid_reason: string | null
          is_valid: boolean
          phone_norm: string | null
          phone_raw: string
          source: string
          updated_at: string
        }
        Insert: {
          contact_id?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          invalid_reason?: string | null
          is_valid?: boolean
          phone_norm?: string | null
          phone_raw: string
          source: string
          updated_at?: string
        }
        Update: {
          contact_id?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          invalid_reason?: string | null
          is_valid?: boolean
          phone_norm?: string | null
          phone_raw?: string
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      cm_contacts: {
        Row: {
          created_at: string
          customer_id: string | null
          id: string
          phone_norm: string | null
          phone_raw: string | null
          profile_name: string | null
          updated_at: string
          wa_id: string | null
        }
        Insert: {
          created_at?: string
          customer_id?: string | null
          id?: string
          phone_norm?: string | null
          phone_raw?: string | null
          profile_name?: string | null
          updated_at?: string
          wa_id?: string | null
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          id?: string
          phone_norm?: string | null
          phone_raw?: string | null
          profile_name?: string | null
          updated_at?: string
          wa_id?: string | null
        }
        Relationships: []
      }
      cm_conversation_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          conversation_id: string
          created_at: string
          ended_at: string | null
          id: string
          kind: string
          method: string
          moderator_id: string
          reason: string | null
          updated_at: string
        }
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          conversation_id: string
          created_at?: string
          ended_at?: string | null
          id?: string
          kind?: string
          method: string
          moderator_id: string
          reason?: string | null
          updated_at?: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          conversation_id?: string
          created_at?: string
          ended_at?: string | null
          id?: string
          kind?: string
          method?: string
          moderator_id?: string
          reason?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      cm_conversation_orders: {
        Row: {
          conversation_id: string
          created_at: string
          id: string
          linked_by: string | null
          method: string
          order_id: string
          phone_norm: string | null
        }
        Insert: {
          conversation_id: string
          created_at?: string
          id?: string
          linked_by?: string | null
          method: string
          order_id: string
          phone_norm?: string | null
        }
        Update: {
          conversation_id?: string
          created_at?: string
          id?: string
          linked_by?: string | null
          method?: string
          order_id?: string
          phone_norm?: string | null
        }
        Relationships: []
      }
      cm_conversations: {
        Row: {
          assigned_moderator_id: string | null
          awaiting_reply_since: string | null
          campaign_id: string | null
          channel: string
          clock_started_at: string | null
          closed_at: string | null
          contact_id: string | null
          created_at: string
          customer_id: string | null
          external_thread_id: string | null
          first_inbound_at: string | null
          first_reply_at: string | null
          first_reply_moderator_id: string | null
          first_reply_was_cover: boolean | null
          id: string
          ig_user_id: string | null
          last_inbound_at: string | null
          last_outbound_at: string | null
          line_id: string | null
          opened_at: string
          owner_moderator_id: string | null
          page_id: string | null
          phone_norm: string | null
          status: string
          updated_at: string
        }
        Insert: {
          assigned_moderator_id?: string | null
          awaiting_reply_since?: string | null
          campaign_id?: string | null
          channel?: string
          clock_started_at?: string | null
          closed_at?: string | null
          contact_id?: string | null
          created_at?: string
          customer_id?: string | null
          external_thread_id?: string | null
          first_inbound_at?: string | null
          first_reply_at?: string | null
          first_reply_moderator_id?: string | null
          first_reply_was_cover?: boolean | null
          id?: string
          ig_user_id?: string | null
          last_inbound_at?: string | null
          last_outbound_at?: string | null
          line_id?: string | null
          opened_at?: string
          owner_moderator_id?: string | null
          page_id?: string | null
          phone_norm?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          assigned_moderator_id?: string | null
          awaiting_reply_since?: string | null
          campaign_id?: string | null
          channel?: string
          clock_started_at?: string | null
          closed_at?: string | null
          contact_id?: string | null
          created_at?: string
          customer_id?: string | null
          external_thread_id?: string | null
          first_inbound_at?: string | null
          first_reply_at?: string | null
          first_reply_moderator_id?: string | null
          first_reply_was_cover?: boolean | null
          id?: string
          ig_user_id?: string | null
          last_inbound_at?: string | null
          last_outbound_at?: string | null
          line_id?: string | null
          opened_at?: string
          owner_moderator_id?: string | null
          page_id?: string | null
          phone_norm?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      cm_customer_merges: {
        Row: {
          approved_by: string
          created_at: string
          id: string
          merged_at: string
          merged_customer_id: string
          reason: string | null
          review_id: string | null
          snapshot: Json
          survivor_customer_id: string
          undone_at: string | null
          undone_by: string | null
          updated_at: string
        }
        Insert: {
          approved_by: string
          created_at?: string
          id?: string
          merged_at?: string
          merged_customer_id: string
          reason?: string | null
          review_id?: string | null
          snapshot: Json
          survivor_customer_id: string
          undone_at?: string | null
          undone_by?: string | null
          updated_at?: string
        }
        Update: {
          approved_by?: string
          created_at?: string
          id?: string
          merged_at?: string
          merged_customer_id?: string
          reason?: string | null
          review_id?: string | null
          snapshot?: Json
          survivor_customer_id?: string
          undone_at?: string | null
          undone_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      cm_distribution_settings: {
        Row: {
          fallback_method: string
          id: number
          last_assigned_moderator_id: string | null
          method: string
          rotation_offset: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          fallback_method?: string
          id?: number
          last_assigned_moderator_id?: string | null
          method?: string
          rotation_offset?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          fallback_method?: string
          id?: number
          last_assigned_moderator_id?: string | null
          method?: string
          rotation_offset?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      cm_feature_gate: {
        Row: {
          access_mode: string
          id: boolean
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          access_mode?: string
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          access_mode?: string
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      cm_governance_settings: {
        Row: {
          automatic_deduction: boolean
          bonus_approver_role: string
          bonus_proposer_role: string
          campaign_stop_approver_role: string
          campaign_stop_proposer_role: string
          id: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          automatic_deduction?: boolean
          bonus_approver_role?: string
          bonus_proposer_role?: string
          campaign_stop_approver_role?: string
          campaign_stop_proposer_role?: string
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          automatic_deduction?: boolean
          bonus_approver_role?: string
          bonus_proposer_role?: string
          campaign_stop_approver_role?: string
          campaign_stop_proposer_role?: string
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      cm_hotline_usernames: {
        Row: {
          created_at: string
          moderator_id: string
          notes: string | null
          updated_at: string
          updated_by: string | null
          username: string
        }
        Insert: {
          created_at?: string
          moderator_id: string
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
          username: string
        }
        Update: {
          created_at?: string
          moderator_id?: string
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
          username?: string
        }
        Relationships: []
      }
      cm_kpi_settings: {
        Row: {
          abandoned_minutes: number
          conversion_window_days: number
          first_reply_target_off_shift_min: number
          first_reply_target_on_shift_min: number
          id: number
          missed_call_followup_min: number
          service_window_end: string
          service_window_start: string
          timezone: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          abandoned_minutes?: number
          conversion_window_days?: number
          first_reply_target_off_shift_min?: number
          first_reply_target_on_shift_min?: number
          id?: number
          missed_call_followup_min?: number
          service_window_end?: string
          service_window_start?: string
          timezone?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          abandoned_minutes?: number
          conversion_window_days?: number
          first_reply_target_off_shift_min?: number
          first_reply_target_on_shift_min?: number
          id?: number
          missed_call_followup_min?: number
          service_window_end?: string
          service_window_start?: string
          timezone?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      cm_line_moderator_map: {
        Row: {
          created_at: string
          id: string
          line_id: string
          moderator_id: string
          updated_at: string
          valid_from: string
          valid_to: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          line_id: string
          moderator_id: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          line_id?: string
          moderator_id?: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: []
      }
      cm_lines: {
        Row: {
          channel_id: string
          connection_status: string
          created_at: string
          external_id: string | null
          id: string
          is_api_line: boolean
          label: string
          meta_registered: boolean
          mode: string
          owner_moderator_id: string | null
          phone_norm: string | null
          phone_raw: string | null
          updated_at: string
        }
        Insert: {
          channel_id: string
          connection_status?: string
          created_at?: string
          external_id?: string | null
          id?: string
          is_api_line?: boolean
          label: string
          meta_registered?: boolean
          mode?: string
          owner_moderator_id?: string | null
          phone_norm?: string | null
          phone_raw?: string | null
          updated_at?: string
        }
        Update: {
          channel_id?: string
          connection_status?: string
          created_at?: string
          external_id?: string | null
          id?: string
          is_api_line?: boolean
          label?: string
          meta_registered?: boolean
          mode?: string
          owner_moderator_id?: string | null
          phone_norm?: string | null
          phone_raw?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      cm_messages: {
        Row: {
          body: string | null
          conversation_id: string
          created_at: string
          delivered_at: string | null
          delivery_status: string
          direction: string
          failed_reason: string | null
          id: string
          media_mime: string | null
          media_path: string | null
          provider: string
          provider_message_id: string | null
          raw: Json | null
          read_at: string | null
          sender_moderator_id: string | null
          sent_at: string
          sent_via: string | null
          type: string
        }
        Insert: {
          body?: string | null
          conversation_id: string
          created_at?: string
          delivered_at?: string | null
          delivery_status?: string
          direction: string
          failed_reason?: string | null
          id?: string
          media_mime?: string | null
          media_path?: string | null
          provider?: string
          provider_message_id?: string | null
          raw?: Json | null
          read_at?: string | null
          sender_moderator_id?: string | null
          sent_at?: string
          sent_via?: string | null
          type?: string
        }
        Update: {
          body?: string | null
          conversation_id?: string
          created_at?: string
          delivered_at?: string | null
          delivery_status?: string
          direction?: string
          failed_reason?: string | null
          id?: string
          media_mime?: string | null
          media_path?: string | null
          provider?: string
          provider_message_id?: string | null
          raw?: Json | null
          read_at?: string | null
          sender_moderator_id?: string | null
          sent_at?: string
          sent_via?: string | null
          type?: string
        }
        Relationships: []
      }
      cm_moderator_aliases: {
        Row: {
          alias: string
          alias_norm: string | null
          created_at: string
          id: string
          moderator_id: string
          updated_at: string
          valid_from: string | null
          valid_to: string | null
        }
        Insert: {
          alias: string
          alias_norm?: never
          created_at?: string
          id?: string
          moderator_id: string
          updated_at?: string
          valid_from?: string | null
          valid_to?: string | null
        }
        Update: {
          alias?: string
          alias_norm?: never
          created_at?: string
          id?: string
          moderator_id?: string
          updated_at?: string
          valid_from?: string | null
          valid_to?: string | null
        }
        Relationships: []
      }
      cm_moderators: {
        Row: {
          canonical_name: string
          chat_active: boolean
          created_at: string
          display_name: string
          end_date: string | null
          id: string
          is_active: boolean
          max_open_conversations: number
          payroll_key: string
          slug: string
          sort_order: number
          start_date: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          canonical_name: string
          chat_active?: boolean
          created_at?: string
          display_name: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          max_open_conversations?: number
          payroll_key: string
          slug: string
          sort_order?: number
          start_date?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          canonical_name?: string
          chat_active?: boolean
          created_at?: string
          display_name?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          max_open_conversations?: number
          payroll_key?: string
          slug?: string
          sort_order?: number
          start_date?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      cm_peer_review: {
        Row: {
          created_at: string
          id: string
          reviewee_moderator_id: string
          reviewer_moderator_id: string
          source_policy: string | null
          updated_at: string
          valid_from: string
          valid_to: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          reviewee_moderator_id: string
          reviewer_moderator_id: string
          source_policy?: string | null
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          reviewee_moderator_id?: string
          reviewer_moderator_id?: string
          source_policy?: string | null
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: []
      }
      cm_phone_review_queue: {
        Row: {
          created_at: string
          customer_id: string | null
          id: string
          issue: string
          phone_norm: string | null
          phone_raw: string | null
          related_customer_ids: string[]
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          customer_id?: string | null
          id?: string
          issue: string
          phone_norm?: string | null
          phone_raw?: string | null
          related_customer_ids?: string[]
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          id?: string
          issue?: string
          phone_norm?: string | null
          phone_raw?: string | null
          related_customer_ids?: string[]
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      cm_recording_access_log: {
        Row: {
          accessed_at: string
          call_id: string
          id: string
          storage_path: string
          user_id: string
        }
        Insert: {
          accessed_at?: string
          call_id: string
          id?: string
          storage_path: string
          user_id: string
        }
        Update: {
          accessed_at?: string
          call_id?: string
          id?: string
          storage_path?: string
          user_id?: string
        }
        Relationships: []
      }
      cm_recording_uploads: {
        Row: {
          call_id: string
          completed_at: string | null
          created_at: string
          id: string
          mime: string
          original_name: string | null
          size_bytes: number
          source: string
          status: string
          storage_path: string
          uploaded_by: string | null
        }
        Insert: {
          call_id: string
          completed_at?: string | null
          created_at?: string
          id?: string
          mime: string
          original_name?: string | null
          size_bytes: number
          source?: string
          status?: string
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          call_id?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          mime?: string
          original_name?: string | null
          size_bytes?: number
          source?: string
          status?: string
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      cm_retention_settings: {
        Row: {
          id: number
          log_every_listen: boolean
          media_days: number
          message_text_days: number
          recording_days: number
          recording_listener_roles: string[]
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          id?: number
          log_every_listen?: boolean
          media_days?: number
          message_text_days?: number
          recording_days?: number
          recording_listener_roles?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: number
          log_every_listen?: boolean
          media_days?: number
          message_text_days?: number
          recording_days?: number
          recording_listener_roles?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      cm_roster_days: {
        Row: {
          created_at: string
          day_pattern: string
          generated_at: string | null
          generated_by: string | null
          notes: string | null
          updated_at: string
          work_date: string
        }
        Insert: {
          created_at?: string
          day_pattern: string
          generated_at?: string | null
          generated_by?: string | null
          notes?: string | null
          updated_at?: string
          work_date: string
        }
        Update: {
          created_at?: string
          day_pattern?: string
          generated_at?: string | null
          generated_by?: string | null
          notes?: string | null
          updated_at?: string
          work_date?: string
        }
        Relationships: []
      }
      cm_shift_assignments: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          label: string
          moderator_id: string | null
          slot_no: number
          source: string
          starts_at: string
          updated_at: string
          work_date: string
        }
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          label: string
          moderator_id?: string | null
          slot_no: number
          source?: string
          starts_at: string
          updated_at?: string
          work_date: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          label?: string
          moderator_id?: string | null
          slot_no?: number
          source?: string
          starts_at?: string
          updated_at?: string
          work_date?: string
        }
        Relationships: []
      }
      cm_shift_templates: {
        Row: {
          created_at: string
          day_pattern: string
          ends_at: string
          id: string
          is_active: boolean
          label: string
          slot_no: number
          starts_at: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          day_pattern: string
          ends_at: string
          id?: string
          is_active?: boolean
          label: string
          slot_no: number
          starts_at: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_pattern?: string
          ends_at?: string
          id?: string
          is_active?: boolean
          label?: string
          slot_no?: number
          starts_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      cm_weekday_patterns: {
        Row: {
          day_pattern: string
          dow: number
          updated_at: string
        }
        Insert: {
          day_pattern: string
          dow: number
          updated_at?: string
        }
        Update: {
          day_pattern?: string
          dow?: number
          updated_at?: string
        }
        Relationships: []
      }
      cm_weekly_days_off: {
        Row: {
          created_at: string
          dow: number
          id: string
          moderator_id: string
          updated_at: string
          valid_from: string
          valid_to: string | null
        }
        Insert: {
          created_at?: string
          dow: number
          id?: string
          moderator_id: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Update: {
          created_at?: string
          dow?: number
          id?: string
          moderator_id?: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: []
      }
      correction_request_audit: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          new_status: string | null
          note: string | null
          old_status: string | null
          request_id: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          new_status?: string | null
          note?: string | null
          old_status?: string | null
          request_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          new_status?: string | null
          note?: string | null
          old_status?: string | null
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "correction_request_audit_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "correction_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      correction_requests: {
        Row: {
          attachment_name: string | null
          attachment_type: string | null
          attachment_url: string | null
          created_at: string
          id: string
          note: string
          priority: string
          requested_by: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          target_id: string | null
          target_module: string
          target_reference: string | null
          target_type: string
          updated_at: string
        }
        Insert: {
          attachment_name?: string | null
          attachment_type?: string | null
          attachment_url?: string | null
          created_at?: string
          id?: string
          note: string
          priority?: string
          requested_by?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_id?: string | null
          target_module: string
          target_reference?: string | null
          target_type: string
          updated_at?: string
        }
        Update: {
          attachment_name?: string | null
          attachment_type?: string | null
          attachment_url?: string | null
          created_at?: string
          id?: string
          note?: string
          priority?: string
          requested_by?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_id?: string | null
          target_module?: string
          target_reference?: string | null
          target_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      courier_assignment_corrections: {
        Row: {
          action: string
          after_snapshot: Json | null
          assignment_id: string
          before_snapshot: Json | null
          courier_name: string | null
          id: string
          order_id: string
          performed_at: string
          performed_by: string | null
          reason: string
        }
        Insert: {
          action: string
          after_snapshot?: Json | null
          assignment_id: string
          before_snapshot?: Json | null
          courier_name?: string | null
          id?: string
          order_id: string
          performed_at?: string
          performed_by?: string | null
          reason: string
        }
        Update: {
          action?: string
          after_snapshot?: Json | null
          assignment_id?: string
          before_snapshot?: Json | null
          courier_name?: string | null
          id?: string
          order_id?: string
          performed_at?: string
          performed_by?: string | null
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "courier_assignment_corrections_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "courier_order_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_commission_payouts: {
        Row: {
          amount: number
          courier_name: string
          created_at: string
          id: string
          notes: string | null
          paid_at: string
          performed_by: string | null
          treasury_txn_id: string | null
          warehouse_id: string | null
        }
        Insert: {
          amount: number
          courier_name: string
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          performed_by?: string | null
          treasury_txn_id?: string | null
          warehouse_id?: string | null
        }
        Update: {
          amount?: number
          courier_name?: string
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          performed_by?: string | null
          treasury_txn_id?: string | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      courier_custody_settings: {
        Row: {
          auto_approve_discount_pct: number
          id: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          auto_approve_discount_pct?: number
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          auto_approve_discount_pct?: number
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      courier_daily_cash_deposit_lines: {
        Row: {
          bank_transfer_amount: number
          collection_method: string | null
          courier_cash_due: number
          created_at: string
          customer_name: string | null
          deposit_amount: number
          deposit_id: string
          free_amount: number
          id: string
          instapay_amount: number
          order_id: string
          order_number: string
          order_total: number
          other_amount: number
          status: string | null
          update_status_marker: string | null
          vodafone_cash_amount: number
          warehouse_id: string | null
        }
        Insert: {
          bank_transfer_amount?: number
          collection_method?: string | null
          courier_cash_due?: number
          created_at?: string
          customer_name?: string | null
          deposit_amount?: number
          deposit_id: string
          free_amount?: number
          id?: string
          instapay_amount?: number
          order_id: string
          order_number: string
          order_total?: number
          other_amount?: number
          status?: string | null
          update_status_marker?: string | null
          vodafone_cash_amount?: number
          warehouse_id?: string | null
        }
        Update: {
          bank_transfer_amount?: number
          collection_method?: string | null
          courier_cash_due?: number
          created_at?: string
          customer_name?: string | null
          deposit_amount?: number
          deposit_id?: string
          free_amount?: number
          id?: string
          instapay_amount?: number
          order_id?: string
          order_number?: string
          order_total?: number
          other_amount?: number
          status?: string | null
          update_status_marker?: string | null
          vodafone_cash_amount?: number
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courier_daily_cash_deposit_lines_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "courier_daily_cash_deposits"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_daily_cash_deposits: {
        Row: {
          amount: number
          courier_name: string
          created_at: string
          custody_id: string
          deposit_date: string
          id: string
          notes: string | null
          order_ids: string[]
          order_numbers: string[]
          orders_count: number
          performed_by: string | null
          performed_by_name: string | null
          transferred_txn_id: string | null
          treasury_txn_id: string | null
          updated_at: string
          warehouse_id: string | null
        }
        Insert: {
          amount: number
          courier_name: string
          created_at?: string
          custody_id: string
          deposit_date: string
          id?: string
          notes?: string | null
          order_ids?: string[]
          order_numbers?: string[]
          orders_count?: number
          performed_by?: string | null
          performed_by_name?: string | null
          transferred_txn_id?: string | null
          treasury_txn_id?: string | null
          updated_at?: string
          warehouse_id?: string | null
        }
        Update: {
          amount?: number
          courier_name?: string
          created_at?: string
          custody_id?: string
          deposit_date?: string
          id?: string
          notes?: string | null
          order_ids?: string[]
          order_numbers?: string[]
          orders_count?: number
          performed_by?: string | null
          performed_by_name?: string | null
          transferred_txn_id?: string | null
          treasury_txn_id?: string | null
          updated_at?: string
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courier_daily_cash_deposits_custody_id_fkey"
            columns: ["custody_id"]
            isOneToOne: false
            referencedRelation: "courier_goods_custodies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courier_daily_cash_deposits_transferred_txn_id_fkey"
            columns: ["transferred_txn_id"]
            isOneToOne: false
            referencedRelation: "main_warehouse_treasury_txns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courier_daily_cash_deposits_treasury_txn_id_fkey"
            columns: ["treasury_txn_id"]
            isOneToOne: false
            referencedRelation: "main_warehouse_treasury_txns"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_daily_closures: {
        Row: {
          cash_collected: number
          closed_at: string
          closed_by: string | null
          closure_date: string
          created_at: string
          custody_id: string
          deficit_or_surplus: number
          discounts_value: number
          goods_out: number
          goods_returned: number
          id: string
          remaining_cash: number
          remaining_goods: number
          reopen_reason: string | null
          reopened_at: string | null
          reopened_by: string | null
          sales_value: number
          status: string
          warehouse_id: string | null
        }
        Insert: {
          cash_collected?: number
          closed_at?: string
          closed_by?: string | null
          closure_date: string
          created_at?: string
          custody_id: string
          deficit_or_surplus?: number
          discounts_value?: number
          goods_out?: number
          goods_returned?: number
          id?: string
          remaining_cash?: number
          remaining_goods?: number
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          sales_value?: number
          status?: string
          warehouse_id?: string | null
        }
        Update: {
          cash_collected?: number
          closed_at?: string
          closed_by?: string | null
          closure_date?: string
          created_at?: string
          custody_id?: string
          deficit_or_surplus?: number
          discounts_value?: number
          goods_out?: number
          goods_returned?: number
          id?: string
          remaining_cash?: number
          remaining_goods?: number
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          sales_value?: number
          status?: string
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courier_daily_closures_custody_id_fkey"
            columns: ["custody_id"]
            isOneToOne: false
            referencedRelation: "courier_goods_custodies"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_goods_custodies: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          courier_name: string
          created_at: string
          id: string
          notes: string | null
          opened_at: string
          opened_by: string | null
          status: string
          updated_at: string
          warehouse_id: string | null
        }
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          courier_name: string
          created_at?: string
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string | null
          status?: string
          updated_at?: string
          warehouse_id?: string | null
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          courier_name?: string
          created_at?: string
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string | null
          status?: string
          updated_at?: string
          warehouse_id?: string | null
        }
        Relationships: []
      }
      courier_goods_custody_lines: {
        Row: {
          bonus_approved_at: string | null
          bonus_approved_by: string | null
          bonus_reason: string | null
          bonus_status: string | null
          cash_collected: number | null
          created_at: string
          credit_override_at: string | null
          credit_override_by: string | null
          credit_override_status: string | null
          custody_id: string
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          discount_amount: number | null
          discount_approved_at: string | null
          discount_approved_by: string | null
          discount_pct: number | null
          discount_reason: string | null
          discount_status: string | null
          id: string
          inventory_item_id: string | null
          inventory_movement_id: string | null
          ledger_keyed: boolean
          line_type: string
          notes: string | null
          order_id: string | null
          original_price: number | null
          performed_at: string
          performed_by: string | null
          product_name: string | null
          quantity: number | null
          total_value: number | null
          unit: string | null
          unit_price: number | null
        }
        Insert: {
          bonus_approved_at?: string | null
          bonus_approved_by?: string | null
          bonus_reason?: string | null
          bonus_status?: string | null
          cash_collected?: number | null
          created_at?: string
          credit_override_at?: string | null
          credit_override_by?: string | null
          credit_override_status?: string | null
          custody_id: string
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          discount_amount?: number | null
          discount_approved_at?: string | null
          discount_approved_by?: string | null
          discount_pct?: number | null
          discount_reason?: string | null
          discount_status?: string | null
          id?: string
          inventory_item_id?: string | null
          inventory_movement_id?: string | null
          ledger_keyed?: boolean
          line_type: string
          notes?: string | null
          order_id?: string | null
          original_price?: number | null
          performed_at?: string
          performed_by?: string | null
          product_name?: string | null
          quantity?: number | null
          total_value?: number | null
          unit?: string | null
          unit_price?: number | null
        }
        Update: {
          bonus_approved_at?: string | null
          bonus_approved_by?: string | null
          bonus_reason?: string | null
          bonus_status?: string | null
          cash_collected?: number | null
          created_at?: string
          credit_override_at?: string | null
          credit_override_by?: string | null
          credit_override_status?: string | null
          custody_id?: string
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          discount_amount?: number | null
          discount_approved_at?: string | null
          discount_approved_by?: string | null
          discount_pct?: number | null
          discount_reason?: string | null
          discount_status?: string | null
          id?: string
          inventory_item_id?: string | null
          inventory_movement_id?: string | null
          ledger_keyed?: boolean
          line_type?: string
          notes?: string | null
          order_id?: string | null
          original_price?: number | null
          performed_at?: string
          performed_by?: string | null
          product_name?: string | null
          quantity?: number | null
          total_value?: number | null
          unit?: string | null
          unit_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "courier_goods_custody_lines_custody_id_fkey"
            columns: ["custody_id"]
            isOneToOne: false
            referencedRelation: "courier_goods_custodies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courier_goods_custody_lines_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courier_goods_custody_lines_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_order_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          collected_at: string | null
          courier_name: string
          created_at: string
          custody_id: string
          delivered_at: string | null
          id: string
          notes: string | null
          order_id: string
          returned_at: string | null
          status: string
          updated_at: string
          warehouse_id: string | null
        }
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          collected_at?: string | null
          courier_name: string
          created_at?: string
          custody_id: string
          delivered_at?: string | null
          id?: string
          notes?: string | null
          order_id: string
          returned_at?: string | null
          status?: string
          updated_at?: string
          warehouse_id?: string | null
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          collected_at?: string | null
          courier_name?: string
          created_at?: string
          custody_id?: string
          delivered_at?: string | null
          id?: string
          notes?: string | null
          order_id?: string
          returned_at?: string | null
          status?: string
          updated_at?: string
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courier_order_assignments_custody_id_fkey"
            columns: ["custody_id"]
            isOneToOne: false
            referencedRelation: "courier_goods_custodies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courier_order_assignments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_profiles: {
        Row: {
          commission_type: string
          commission_value: number | null
          courier_name: string
          created_at: string
          credit_limit: number | null
          id: string
          notes: string | null
          updated_at: string
          updated_by: string | null
          warehouse_id: string | null
        }
        Insert: {
          commission_type?: string
          commission_value?: number | null
          courier_name: string
          created_at?: string
          credit_limit?: number | null
          id?: string
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
          warehouse_id?: string | null
        }
        Update: {
          commission_type?: string
          commission_value?: number | null
          courier_name?: string
          created_at?: string
          credit_limit?: number | null
          id?: string
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      customers: {
        Row: {
          address: string | null
          area: string | null
          campaign_name: string | null
          city: string | null
          communication_channel: string | null
          created_at: string
          email: string | null
          governorate: string | null
          id: string
          name: string
          notes: string | null
          phone: string
          phone2: string | null
          shipping_company: string | null
          source: string | null
          total_orders: number
          total_spent: number
          updated_at: string
        }
        Insert: {
          address?: string | null
          area?: string | null
          campaign_name?: string | null
          city?: string | null
          communication_channel?: string | null
          created_at?: string
          email?: string | null
          governorate?: string | null
          id?: string
          name: string
          notes?: string | null
          phone: string
          phone2?: string | null
          shipping_company?: string | null
          source?: string | null
          total_orders?: number
          total_spent?: number
          updated_at?: string
        }
        Update: {
          address?: string | null
          area?: string | null
          campaign_name?: string | null
          city?: string | null
          communication_channel?: string | null
          created_at?: string
          email?: string | null
          governorate?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string
          phone2?: string | null
          shipping_company?: string | null
          source?: string | null
          total_orders?: number
          total_spent?: number
          updated_at?: string
        }
        Relationships: []
      }
      data_quality_tasks: {
        Row: {
          assigned_to: string | null
          created_at: string
          current_value: Json | null
          description: string | null
          id: string
          module: string
          reference_id: string | null
          reference_table: string | null
          resolution_notes: string | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          status: string
          suggested_action: string | null
          task_type: string
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          current_value?: Json | null
          description?: string | null
          id?: string
          module: string
          reference_id?: string | null
          reference_table?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          status?: string
          suggested_action?: string | null
          task_type: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          current_value?: Json | null
          description?: string | null
          id?: string
          module?: string
          reference_id?: string | null
          reference_table?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          status?: string
          suggested_action?: string | null
          task_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      delivery_collection_batch_orders: {
        Row: {
          batch_id: string
          created_at: string
          id: string
          order_id: string
          order_total: number
        }
        Insert: {
          batch_id: string
          created_at?: string
          id?: string
          order_id: string
          order_total?: number
        }
        Update: {
          batch_id?: string
          created_at?: string
          id?: string
          order_id?: string
          order_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "delivery_collection_batch_orders_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "delivery_collection_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_collection_batches: {
        Row: {
          actual_total: number
          cash_amount: number
          collected_at: string
          collector_id: string
          created_at: string
          expected_total: number
          id: string
          instapay_amount: number
          notes: string | null
          rep_name: string
          rep_user_id: string | null
          variance_amount: number | null
          variance_reason: string | null
          vodafone_cash_amount: number
          warehouse_id: string | null
        }
        Insert: {
          actual_total?: number
          cash_amount?: number
          collected_at?: string
          collector_id: string
          created_at?: string
          expected_total?: number
          id?: string
          instapay_amount?: number
          notes?: string | null
          rep_name: string
          rep_user_id?: string | null
          variance_amount?: number | null
          variance_reason?: string | null
          vodafone_cash_amount?: number
          warehouse_id?: string | null
        }
        Update: {
          actual_total?: number
          cash_amount?: number
          collected_at?: string
          collector_id?: string
          created_at?: string
          expected_total?: number
          id?: string
          instapay_amount?: number
          notes?: string | null
          rep_name?: string
          rep_user_id?: string | null
          variance_amount?: number | null
          variance_reason?: string | null
          vodafone_cash_amount?: number
          warehouse_id?: string | null
        }
        Relationships: []
      }
      delivery_routes: {
        Row: {
          color: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          notes: string | null
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      duplicate_order_approvals: {
        Row: {
          created_at: string
          customer_id: string
          decided_at: string | null
          decided_by: string | null
          duplicate_score: number | null
          executive_decided_at: string | null
          executive_decided_by: string | null
          executive_decision: string
          executive_reason: string | null
          expires_at: string
          id: string
          marketing_decided_at: string | null
          marketing_decided_by: string | null
          marketing_decision: string
          marketing_reason: string | null
          matched_order_id: string | null
          note: string | null
          proposed_items: Json
          proposed_order: Json
          reason: string | null
          requested_by: string
          resolved_order_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          decided_at?: string | null
          decided_by?: string | null
          duplicate_score?: number | null
          executive_decided_at?: string | null
          executive_decided_by?: string | null
          executive_decision?: string
          executive_reason?: string | null
          expires_at?: string
          id?: string
          marketing_decided_at?: string | null
          marketing_decided_by?: string | null
          marketing_decision?: string
          marketing_reason?: string | null
          matched_order_id?: string | null
          note?: string | null
          proposed_items?: Json
          proposed_order?: Json
          reason?: string | null
          requested_by: string
          resolved_order_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          decided_at?: string | null
          decided_by?: string | null
          duplicate_score?: number | null
          executive_decided_at?: string | null
          executive_decided_by?: string | null
          executive_decision?: string
          executive_reason?: string | null
          expires_at?: string
          id?: string
          marketing_decided_at?: string | null
          marketing_decided_by?: string | null
          marketing_decision?: string
          marketing_reason?: string | null
          matched_order_id?: string | null
          note?: string | null
          proposed_items?: Json
          proposed_order?: Json
          reason?: string | null
          requested_by?: string
          resolved_order_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "duplicate_order_approvals_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duplicate_order_approvals_matched_order_id_fkey"
            columns: ["matched_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duplicate_order_approvals_resolved_order_id_fkey"
            columns: ["resolved_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      duplicate_order_attempt_audit: {
        Row: {
          approval_id: string | null
          attempted_by: string
          created_at: string
          customer_id: string | null
          customer_phone: string | null
          decided_at: string | null
          decision_by: string | null
          decision_reason: string | null
          id: string
          matched_order_id: string | null
          matched_order_snapshot: Json
          proposed_items: Json
          proposed_order: Json
          similarity_score: number | null
          status: string
          updated_at: string
        }
        Insert: {
          approval_id?: string | null
          attempted_by: string
          created_at?: string
          customer_id?: string | null
          customer_phone?: string | null
          decided_at?: string | null
          decision_by?: string | null
          decision_reason?: string | null
          id?: string
          matched_order_id?: string | null
          matched_order_snapshot?: Json
          proposed_items?: Json
          proposed_order?: Json
          similarity_score?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          approval_id?: string | null
          attempted_by?: string
          created_at?: string
          customer_id?: string | null
          customer_phone?: string | null
          decided_at?: string | null
          decision_by?: string | null
          decision_reason?: string | null
          id?: string
          matched_order_id?: string | null
          matched_order_snapshot?: Json
          proposed_items?: Json
          proposed_order?: Json
          similarity_score?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "duplicate_order_attempt_audit_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "duplicate_order_approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duplicate_order_attempt_audit_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duplicate_order_attempt_audit_matched_order_id_fkey"
            columns: ["matched_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      excel_snapshots: {
        Row: {
          cancelled_count: number | null
          delivered_count: number | null
          delivered_value: number | null
          filename: string | null
          id: string
          pending_count: number | null
          per_day: Json | null
          per_moderator: Json | null
          period: string
          raw_rows: Json | null
          total_rows: number | null
          total_value: number | null
          uploaded_at: string
          uploaded_by: string | null
        }
        Insert: {
          cancelled_count?: number | null
          delivered_count?: number | null
          delivered_value?: number | null
          filename?: string | null
          id?: string
          pending_count?: number | null
          per_day?: Json | null
          per_moderator?: Json | null
          period: string
          raw_rows?: Json | null
          total_rows?: number | null
          total_value?: number | null
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          cancelled_count?: number | null
          delivered_count?: number | null
          delivered_value?: number | null
          filename?: string | null
          id?: string
          pending_count?: number | null
          per_day?: Json | null
          per_moderator?: Json | null
          period?: string
          raw_rows?: Json | null
          total_rows?: number | null
          total_value?: number | null
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      farm_egg_production: {
        Row: {
          created_at: string
          created_by: string | null
          egg_count: number
          family_id: string | null
          id: string
          notes: string | null
          production_date: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          egg_count?: number
          family_id?: string | null
          id?: string
          notes?: string | null
          production_date: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          egg_count?: number
          family_id?: string | null
          id?: string
          notes?: string | null
          production_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "farm_egg_production_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "farm_families"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_egg_waste: {
        Row: {
          created_at: string
          created_by: string | null
          egg_count: number
          family_id: string | null
          id: string
          notes: string | null
          reason: string | null
          waste_date: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          egg_count: number
          family_id?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
          waste_date: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          egg_count?: number
          family_id?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
          waste_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "farm_egg_waste_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "farm_families"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_families: {
        Row: {
          created_at: string
          family_number: string
          female_count: number
          id: string
          male_count: number
          notes: string | null
          pen: string | null
          start_date: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          family_number: string
          female_count?: number
          id?: string
          male_count?: number
          notes?: string | null
          pen?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          family_number?: string
          female_count?: number
          id?: string
          male_count?: number
          notes?: string | null
          pen?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      farm_feed_log: {
        Row: {
          created_at: string
          feed_type: string
          id: string
          log_date: string
          notes: string | null
          quantity: number
          unit: string
        }
        Insert: {
          created_at?: string
          feed_type: string
          id?: string
          log_date: string
          notes?: string | null
          quantity?: number
          unit?: string
        }
        Update: {
          created_at?: string
          feed_type?: string
          id?: string
          log_date?: string
          notes?: string | null
          quantity?: number
          unit?: string
        }
        Relationships: []
      }
      farm_medications: {
        Row: {
          created_at: string
          dose: string | null
          family_id: string | null
          id: string
          med_date: string
          name: string
          notes: string | null
        }
        Insert: {
          created_at?: string
          dose?: string | null
          family_id?: string | null
          id?: string
          med_date: string
          name: string
          notes?: string | null
        }
        Update: {
          created_at?: string
          dose?: string | null
          family_id?: string | null
          id?: string
          med_date?: string
          name?: string
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "farm_medications_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "farm_families"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_settings: {
        Row: {
          created_at: string
          id: boolean
          idle_days_threshold: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: boolean
          idle_days_threshold?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: boolean
          idle_days_threshold?: number
          updated_at?: string
        }
        Relationships: []
      }
      farm_to_hatchery_shipments: {
        Row: {
          created_at: string
          damaged_count: number | null
          egg_count: number
          family_id: string | null
          family_number: string | null
          farm_transfer_id: string | null
          hatch_batch_id: string | null
          id: string
          is_test: boolean
          production_date: string
          production_id: string | null
          receipt_notes: string | null
          received_at: string | null
          received_by: string | null
          received_egg_count: number | null
          rejection_reason: string | null
          status: string
          suggested_batch_id: string | null
          transfer_batch_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          damaged_count?: number | null
          egg_count?: number
          family_id?: string | null
          family_number?: string | null
          farm_transfer_id?: string | null
          hatch_batch_id?: string | null
          id?: string
          is_test?: boolean
          production_date: string
          production_id?: string | null
          receipt_notes?: string | null
          received_at?: string | null
          received_by?: string | null
          received_egg_count?: number | null
          rejection_reason?: string | null
          status?: string
          suggested_batch_id?: string | null
          transfer_batch_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          damaged_count?: number | null
          egg_count?: number
          family_id?: string | null
          family_number?: string | null
          farm_transfer_id?: string | null
          hatch_batch_id?: string | null
          id?: string
          is_test?: boolean
          production_date?: string
          production_id?: string | null
          receipt_notes?: string | null
          received_at?: string | null
          received_by?: string | null
          received_egg_count?: number | null
          rejection_reason?: string | null
          status?: string
          suggested_batch_id?: string | null
          transfer_batch_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "farm_to_hatchery_shipments_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "farm_families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_to_hatchery_shipments_farm_transfer_id_fkey"
            columns: ["farm_transfer_id"]
            isOneToOne: false
            referencedRelation: "farm_transfers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_to_hatchery_shipments_hatch_batch_id_fkey"
            columns: ["hatch_batch_id"]
            isOneToOne: false
            referencedRelation: "hatch_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_to_hatchery_shipments_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "farm_egg_production"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_to_hatchery_shipments_suggested_batch_id_fkey"
            columns: ["suggested_batch_id"]
            isOneToOne: false
            referencedRelation: "hatch_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_transfers: {
        Row: {
          created_at: string
          created_by: string | null
          damaged: number
          family_id: string | null
          id: string
          notes: string | null
          quantity: number
          transfer_batch_id: string | null
          transfer_date: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          damaged?: number
          family_id?: string | null
          id?: string
          notes?: string | null
          quantity?: number
          transfer_batch_id?: string | null
          transfer_date: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          damaged?: number
          family_id?: string | null
          id?: string
          notes?: string | null
          quantity?: number
          transfer_batch_id?: string | null
          transfer_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "farm_transfers_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "farm_families"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_audit_log: {
        Row: {
          action: string
          created_at: string
          id: string
          new_value: Json | null
          notes: string | null
          old_value: Json | null
          performed_by: string | null
          row_id: string | null
          table_name: string
        }
        Insert: {
          action: string
          created_at?: string
          id?: string
          new_value?: Json | null
          notes?: string | null
          old_value?: Json | null
          performed_by?: string | null
          row_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          new_value?: Json | null
          notes?: string | null
          old_value?: Json | null
          performed_by?: string | null
          row_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      feed_batch_consumption: {
        Row: {
          actual_qty: number | null
          batch_id: string
          created_at: string
          created_by: string | null
          id: string
          inventory_item_id: string | null
          line_type: string
          material_name: string | null
          posted_movement_id: string | null
          quantity: number
          raw_material_id: string
          source: string | null
          total_cost: number
          unit: string | null
          unit_cost: number
          updated_at: string
          updated_by: string | null
          warehouse_id: string | null
        }
        Insert: {
          actual_qty?: number | null
          batch_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          inventory_item_id?: string | null
          line_type?: string
          material_name?: string | null
          posted_movement_id?: string | null
          quantity: number
          raw_material_id: string
          source?: string | null
          total_cost?: number
          unit?: string | null
          unit_cost?: number
          updated_at?: string
          updated_by?: string | null
          warehouse_id?: string | null
        }
        Update: {
          actual_qty?: number | null
          batch_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          inventory_item_id?: string | null
          line_type?: string
          material_name?: string | null
          posted_movement_id?: string | null
          quantity?: number
          raw_material_id?: string
          source?: string | null
          total_cost?: number
          unit?: string | null
          unit_cost?: number
          updated_at?: string
          updated_by?: string | null
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feed_batch_consumption_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "feed_production_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_batch_consumption_raw_material_id_fkey"
            columns: ["raw_material_id"]
            isOneToOne: false
            referencedRelation: "feed_raw_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_batch_events: {
        Row: {
          batch_id: string
          created_at: string
          details: Json | null
          event_type: string
          from_status: string | null
          id: string
          performed_by: string | null
          to_status: string | null
        }
        Insert: {
          batch_id: string
          created_at?: string
          details?: Json | null
          event_type: string
          from_status?: string | null
          id?: string
          performed_by?: string | null
          to_status?: string | null
        }
        Update: {
          batch_id?: string
          created_at?: string
          details?: Json | null
          event_type?: string
          from_status?: string | null
          id?: string
          performed_by?: string | null
          to_status?: string | null
        }
        Relationships: []
      }
      feed_cost_reviews: {
        Row: {
          batch_id: string
          decision: string
          id: string
          notes: string | null
          reviewed_at: string
          reviewed_by: string | null
        }
        Insert: {
          batch_id: string
          decision: string
          id?: string
          notes?: string | null
          reviewed_at?: string
          reviewed_by?: string | null
        }
        Update: {
          batch_id?: string
          decision?: string
          id?: string
          notes?: string | null
          reviewed_at?: string
          reviewed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feed_cost_reviews_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "feed_invoice_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_factory_movements: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          direction: string
          from_party: string | null
          id: string
          item_name: string | null
          linked_movement_id: string | null
          metadata: Json | null
          movement_no: string
          movement_type: string
          notes: string | null
          quantity: number | null
          reference_no: string | null
          reverses_movement_id: string | null
          source_id: string | null
          source_table: string | null
          status: string
          to_party: string | null
          total_cost: number | null
          unit: string | null
          unit_cost: number | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          direction?: string
          from_party?: string | null
          id?: string
          item_name?: string | null
          linked_movement_id?: string | null
          metadata?: Json | null
          movement_no: string
          movement_type: string
          notes?: string | null
          quantity?: number | null
          reference_no?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_table?: string | null
          status?: string
          to_party?: string | null
          total_cost?: number | null
          unit?: string | null
          unit_cost?: number | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          direction?: string
          from_party?: string | null
          id?: string
          item_name?: string | null
          linked_movement_id?: string | null
          metadata?: Json | null
          movement_no?: string
          movement_type?: string
          notes?: string | null
          quantity?: number | null
          reference_no?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_table?: string | null
          status?: string
          to_party?: string | null
          total_cost?: number | null
          unit?: string | null
          unit_cost?: number | null
        }
        Relationships: []
      }
      feed_factory_treasury_txns: {
        Row: {
          amount: number
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string | null
          direction: string
          id: string
          kind: string
          note: string | null
          party: string | null
          ref_id: string | null
          ref_table: string | null
          status: string
          txn_date: string
          txn_no: string
        }
        Insert: {
          amount: number
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          direction: string
          id?: string
          kind: string
          note?: string | null
          party?: string | null
          ref_id?: string | null
          ref_table?: string | null
          status?: string
          txn_date?: string
          txn_no: string
        }
        Update: {
          amount?: number
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          direction?: string
          id?: string
          kind?: string
          note?: string | null
          party?: string | null
          ref_id?: string | null
          ref_table?: string | null
          status?: string
          txn_date?: string
          txn_no?: string
        }
        Relationships: []
      }
      feed_finished_goods_moves: {
        Row: {
          batch_id: string
          created_at: string
          destination: string | null
          feed_product_id: string
          id: string
          movement_type: string
          notes: string | null
          performed_by: string | null
          qty_kg: number
        }
        Insert: {
          batch_id: string
          created_at?: string
          destination?: string | null
          feed_product_id: string
          id?: string
          movement_type: string
          notes?: string | null
          performed_by?: string | null
          qty_kg: number
        }
        Update: {
          batch_id?: string
          created_at?: string
          destination?: string | null
          feed_product_id?: string
          id?: string
          movement_type?: string
          notes?: string | null
          performed_by?: string | null
          qty_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "feed_finished_goods_moves_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "feed_invoice_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_finished_goods_moves_feed_product_id_fkey"
            columns: ["feed_product_id"]
            isOneToOne: false
            referencedRelation: "feed_products"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_historical_reference: {
        Row: {
          affects_avg_cost: boolean
          affects_debt: boolean
          affects_inventory: boolean
          affects_treasury: boolean
          amount: number
          counterparty: string | null
          created_at: string
          currency: string | null
          description: string | null
          destination: string | null
          document_no: string | null
          feed_type: string | null
          id: string
          imported_at: string
          imported_by: string | null
          is_historical_reference: boolean
          notes: string | null
          record_type: string
          reference_id: string
          sale_type: string | null
          source_file: string | null
          source_system: string | null
          updated_at: string
          voucher_date: string | null
          voucher_no: string | null
          voucher_type: string | null
        }
        Insert: {
          affects_avg_cost?: boolean
          affects_debt?: boolean
          affects_inventory?: boolean
          affects_treasury?: boolean
          amount?: number
          counterparty?: string | null
          created_at?: string
          currency?: string | null
          description?: string | null
          destination?: string | null
          document_no?: string | null
          feed_type?: string | null
          id?: string
          imported_at?: string
          imported_by?: string | null
          is_historical_reference?: boolean
          notes?: string | null
          record_type: string
          reference_id: string
          sale_type?: string | null
          source_file?: string | null
          source_system?: string | null
          updated_at?: string
          voucher_date?: string | null
          voucher_no?: string | null
          voucher_type?: string | null
        }
        Update: {
          affects_avg_cost?: boolean
          affects_debt?: boolean
          affects_inventory?: boolean
          affects_treasury?: boolean
          amount?: number
          counterparty?: string | null
          created_at?: string
          currency?: string | null
          description?: string | null
          destination?: string | null
          document_no?: string | null
          feed_type?: string | null
          id?: string
          imported_at?: string
          imported_by?: string | null
          is_historical_reference?: boolean
          notes?: string | null
          record_type?: string
          reference_id?: string
          sale_type?: string | null
          source_file?: string | null
          source_system?: string | null
          updated_at?: string
          voucher_date?: string | null
          voucher_no?: string | null
          voucher_type?: string | null
        }
        Relationships: []
      }
      feed_internal_payments: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          department_type: string
          id: string
          notes: string | null
          payment_date: string
          payment_method: string
          payment_no: string
          receipt_url: string | null
          reference_no: string | null
          rejected_reason: string | null
          status: string
          treasury_txn_id: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          department_type: string
          id?: string
          notes?: string | null
          payment_date?: string
          payment_method: string
          payment_no?: string
          receipt_url?: string | null
          reference_no?: string | null
          rejected_reason?: string | null
          status?: string
          treasury_txn_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          department_type?: string
          id?: string
          notes?: string | null
          payment_date?: string
          payment_method?: string
          payment_no?: string
          receipt_url?: string | null
          reference_no?: string | null
          rejected_reason?: string | null
          status?: string
          treasury_txn_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      feed_internal_payments_audit: {
        Row: {
          action: string
          amount: number | null
          department_type: string | null
          id: string
          new_status: string | null
          old_status: string | null
          payment_id: string
          payment_method: string | null
          performed_at: string
          performed_by: string | null
          reason: string | null
        }
        Insert: {
          action: string
          amount?: number | null
          department_type?: string | null
          id?: string
          new_status?: string | null
          old_status?: string | null
          payment_id: string
          payment_method?: string | null
          performed_at?: string
          performed_by?: string | null
          reason?: string | null
        }
        Update: {
          action?: string
          amount?: number | null
          department_type?: string | null
          id?: string
          new_status?: string | null
          old_status?: string | null
          payment_id?: string
          payment_method?: string | null
          performed_at?: string
          performed_by?: string | null
          reason?: string | null
        }
        Relationships: []
      }
      feed_internal_prices: {
        Row: {
          created_at: string
          created_by: string | null
          effective_from: string
          feed_code: string | null
          feed_name: string
          id: string
          is_active: boolean
          notes: string | null
          price_per_kg: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          effective_from?: string
          feed_code?: string | null
          feed_name: string
          id?: string
          is_active?: boolean
          notes?: string | null
          price_per_kg: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          effective_from?: string
          feed_code?: string | null
          feed_name?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          price_per_kg?: number
          updated_at?: string
        }
        Relationships: []
      }
      feed_invoice_batches: {
        Row: {
          approved_output_qty: number | null
          batch_no: string
          byproduct_value: number
          cost_approved_at: string | null
          cost_approved_by: string | null
          cost_diff: number | null
          created_at: string
          destination_warehouse: string | null
          feed_product_id: string
          final_unit_cost: number | null
          id: string
          import_run_id: string | null
          input_cost: number
          input_qty_invoice: number | null
          input_qty_weight_kg: number | null
          invoice_date: string | null
          invoice_no: string | null
          invoice_output_total: number | null
          needs_review: boolean
          notes: string | null
          operating_cost: number
          order_id: string | null
          other_expenses: number
          output_qty_kg: number
          packaging_cost: number
          posted_at: string | null
          posted_to_inventory: boolean
          qty_variance_kg: number | null
          qty_variance_pct: number | null
          review_reason: string | null
          source_file: string | null
          status: Database["public"]["Enums"]["feed_order_status"]
          unit_cost_calc: number | null
          updated_at: string
          warehouse_name: string | null
        }
        Insert: {
          approved_output_qty?: number | null
          batch_no: string
          byproduct_value?: number
          cost_approved_at?: string | null
          cost_approved_by?: string | null
          cost_diff?: number | null
          created_at?: string
          destination_warehouse?: string | null
          feed_product_id: string
          final_unit_cost?: number | null
          id?: string
          import_run_id?: string | null
          input_cost?: number
          input_qty_invoice?: number | null
          input_qty_weight_kg?: number | null
          invoice_date?: string | null
          invoice_no?: string | null
          invoice_output_total?: number | null
          needs_review?: boolean
          notes?: string | null
          operating_cost?: number
          order_id?: string | null
          other_expenses?: number
          output_qty_kg?: number
          packaging_cost?: number
          posted_at?: string | null
          posted_to_inventory?: boolean
          qty_variance_kg?: number | null
          qty_variance_pct?: number | null
          review_reason?: string | null
          source_file?: string | null
          status?: Database["public"]["Enums"]["feed_order_status"]
          unit_cost_calc?: number | null
          updated_at?: string
          warehouse_name?: string | null
        }
        Update: {
          approved_output_qty?: number | null
          batch_no?: string
          byproduct_value?: number
          cost_approved_at?: string | null
          cost_approved_by?: string | null
          cost_diff?: number | null
          created_at?: string
          destination_warehouse?: string | null
          feed_product_id?: string
          final_unit_cost?: number | null
          id?: string
          import_run_id?: string | null
          input_cost?: number
          input_qty_invoice?: number | null
          input_qty_weight_kg?: number | null
          invoice_date?: string | null
          invoice_no?: string | null
          invoice_output_total?: number | null
          needs_review?: boolean
          notes?: string | null
          operating_cost?: number
          order_id?: string | null
          other_expenses?: number
          output_qty_kg?: number
          packaging_cost?: number
          posted_at?: string | null
          posted_to_inventory?: boolean
          qty_variance_kg?: number | null
          qty_variance_pct?: number | null
          review_reason?: string | null
          source_file?: string | null
          status?: Database["public"]["Enums"]["feed_order_status"]
          unit_cost_calc?: number | null
          updated_at?: string
          warehouse_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feed_invoice_batches_feed_product_id_fkey"
            columns: ["feed_product_id"]
            isOneToOne: false
            referencedRelation: "feed_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_invoice_batches_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "feed_production_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_material_issues: {
        Row: {
          id: string
          issued_at: string
          issued_by: string | null
          order_id: string
          qty: number
          raw_material_id: string
          total_cost: number | null
          unit: string
          unit_cost: number
        }
        Insert: {
          id?: string
          issued_at?: string
          issued_by?: string | null
          order_id: string
          qty: number
          raw_material_id: string
          total_cost?: number | null
          unit?: string
          unit_cost?: number
        }
        Update: {
          id?: string
          issued_at?: string
          issued_by?: string | null
          order_id?: string
          qty?: number
          raw_material_id?: string
          total_cost?: number | null
          unit?: string
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "feed_material_issues_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "feed_production_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_material_issues_raw_material_id_fkey"
            columns: ["raw_material_id"]
            isOneToOne: false
            referencedRelation: "feed_raw_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_opening_balances: {
        Row: {
          applied_movement_id: string | null
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          effective_date: string
          feed_name: string
          feed_product_id: string | null
          id: string
          is_override: boolean
          override_reason: string | null
          quantity_kg: number
          reason: string
          status: string
          total_value: number | null
          unit_cost: number
          updated_at: string
          warehouse_type: string
        }
        Insert: {
          applied_movement_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          effective_date?: string
          feed_name: string
          feed_product_id?: string | null
          id?: string
          is_override?: boolean
          override_reason?: string | null
          quantity_kg: number
          reason: string
          status?: string
          total_value?: number | null
          unit_cost?: number
          updated_at?: string
          warehouse_type: string
        }
        Update: {
          applied_movement_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          effective_date?: string
          feed_name?: string
          feed_product_id?: string | null
          id?: string
          is_override?: boolean
          override_reason?: string | null
          quantity_kg?: number
          reason?: string
          status?: string
          total_value?: number | null
          unit_cost?: number
          updated_at?: string
          warehouse_type?: string
        }
        Relationships: []
      }
      feed_production_batches: {
        Row: {
          actual_quantity: number | null
          approved_at: string | null
          approved_by: string | null
          batch_number: string
          bom_version: number | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          closed_at: string | null
          closed_by: string | null
          completed_at: string | null
          cost_per_kg: number | null
          created_at: string
          created_by: string | null
          feed_product_id: string | null
          finished_inventory_item_id: string | null
          id: string
          labor_cost: number
          notes: string | null
          other_cost: number
          override_negative: boolean
          override_reason: string | null
          planned_total_cost: number | null
          posted_to_inventory: boolean
          production_date: string
          recipe_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          service_cost: number
          started_at: string | null
          status: string
          target_quantity: number
          target_warehouse_id: string | null
          total_cost: number
          unit_cost: number | null
          updated_at: string
          waste_cost: number
          waste_qty: number
        }
        Insert: {
          actual_quantity?: number | null
          approved_at?: string | null
          approved_by?: string | null
          batch_number: string
          bom_version?: number | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          closed_at?: string | null
          closed_by?: string | null
          completed_at?: string | null
          cost_per_kg?: number | null
          created_at?: string
          created_by?: string | null
          feed_product_id?: string | null
          finished_inventory_item_id?: string | null
          id?: string
          labor_cost?: number
          notes?: string | null
          other_cost?: number
          override_negative?: boolean
          override_reason?: string | null
          planned_total_cost?: number | null
          posted_to_inventory?: boolean
          production_date?: string
          recipe_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          service_cost?: number
          started_at?: string | null
          status?: string
          target_quantity: number
          target_warehouse_id?: string | null
          total_cost?: number
          unit_cost?: number | null
          updated_at?: string
          waste_cost?: number
          waste_qty?: number
        }
        Update: {
          actual_quantity?: number | null
          approved_at?: string | null
          approved_by?: string | null
          batch_number?: string
          bom_version?: number | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          closed_at?: string | null
          closed_by?: string | null
          completed_at?: string | null
          cost_per_kg?: number | null
          created_at?: string
          created_by?: string | null
          feed_product_id?: string | null
          finished_inventory_item_id?: string | null
          id?: string
          labor_cost?: number
          notes?: string | null
          other_cost?: number
          override_negative?: boolean
          override_reason?: string | null
          planned_total_cost?: number | null
          posted_to_inventory?: boolean
          production_date?: string
          recipe_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          service_cost?: number
          started_at?: string | null
          status?: string
          target_quantity?: number
          target_warehouse_id?: string | null
          total_cost?: number
          unit_cost?: number | null
          updated_at?: string
          waste_cost?: number
          waste_qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "feed_production_batches_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "feed_recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_production_invoice_expenses: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          description: string | null
          expense_date: string
          expense_type: string
          id: string
          invoice_id: string
          notes: string | null
          paid_from_treasury: boolean
          payment_method: string | null
          receipt_url: string | null
          reference_id: string
          reverse_reason: string | null
          reverse_treasury_txn_id: string | null
          reversed_at: string | null
          reversed_by: string | null
          status: string
          treasury_kind: string | null
          treasury_txn_id: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          expense_date?: string
          expense_type: string
          id?: string
          invoice_id: string
          notes?: string | null
          paid_from_treasury?: boolean
          payment_method?: string | null
          receipt_url?: string | null
          reference_id: string
          reverse_reason?: string | null
          reverse_treasury_txn_id?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          status?: string
          treasury_kind?: string | null
          treasury_txn_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          expense_date?: string
          expense_type?: string
          id?: string
          invoice_id?: string
          notes?: string | null
          paid_from_treasury?: boolean
          payment_method?: string | null
          receipt_url?: string | null
          reference_id?: string
          reverse_reason?: string | null
          reverse_treasury_txn_id?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          status?: string
          treasury_kind?: string | null
          treasury_txn_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_production_invoice_expenses_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "feed_production_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_production_invoice_expenses_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_feed_production_orphan_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_production_invoice_expenses_reverse_treasury_txn_id_fkey"
            columns: ["reverse_treasury_txn_id"]
            isOneToOne: false
            referencedRelation: "feed_factory_treasury_txns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_production_invoice_expenses_treasury_txn_id_fkey"
            columns: ["treasury_txn_id"]
            isOneToOne: false
            referencedRelation: "feed_factory_treasury_txns"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_production_invoice_items: {
        Row: {
          id: string
          invoice_id: string
          line_cost: number
          quantity: number
          raw_material_id: string
          unit_cost: number
        }
        Insert: {
          id?: string
          invoice_id: string
          line_cost?: number
          quantity: number
          raw_material_id: string
          unit_cost?: number
        }
        Update: {
          id?: string
          invoice_id?: string
          line_cost?: number
          quantity?: number
          raw_material_id?: string
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "feed_production_invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "feed_production_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_production_invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "v_feed_production_orphan_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_production_invoice_items_raw_material_id_fkey"
            columns: ["raw_material_id"]
            isOneToOne: false
            referencedRelation: "feed_raw_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_production_invoices: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          bags: number
          client_request_id: string | null
          created_at: string
          created_by: string | null
          edit_reason: string | null
          edited_after_approval_at: string | null
          edited_after_approval_by: string | null
          flag_reasons: Json | null
          id: string
          labor_cost: number
          notes: string | null
          prod_date: string
          prod_no: string
          product_id: string
          qty_produced: number
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          review_note: string | null
          status: string
          stock_applied_at: string | null
          total_cost: number
          unit_cost: number
          updated_at: string
          was_flagged_for_review: boolean
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          bags?: number
          client_request_id?: string | null
          created_at?: string
          created_by?: string | null
          edit_reason?: string | null
          edited_after_approval_at?: string | null
          edited_after_approval_by?: string | null
          flag_reasons?: Json | null
          id?: string
          labor_cost?: number
          notes?: string | null
          prod_date?: string
          prod_no?: string
          product_id: string
          qty_produced: number
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          review_note?: string | null
          status?: string
          stock_applied_at?: string | null
          total_cost?: number
          unit_cost?: number
          updated_at?: string
          was_flagged_for_review?: boolean
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          bags?: number
          client_request_id?: string | null
          created_at?: string
          created_by?: string | null
          edit_reason?: string | null
          edited_after_approval_at?: string | null
          edited_after_approval_by?: string | null
          flag_reasons?: Json | null
          id?: string
          labor_cost?: number
          notes?: string | null
          prod_date?: string
          prod_no?: string
          product_id?: string
          qty_produced?: number
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          review_note?: string | null
          status?: string
          stock_applied_at?: string | null
          total_cost?: number
          unit_cost?: number
          updated_at?: string
          was_flagged_for_review?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "feed_production_invoices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "feed_products"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_production_orders: {
        Row: {
          approved_by: string | null
          created_at: string
          created_by: string | null
          feed_product_id: string
          id: string
          notes: string | null
          order_no: string
          recipe_id: string | null
          status: Database["public"]["Enums"]["feed_order_status"]
          target_output_kg: number
          updated_at: string
        }
        Insert: {
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          feed_product_id: string
          id?: string
          notes?: string | null
          order_no: string
          recipe_id?: string | null
          status?: Database["public"]["Enums"]["feed_order_status"]
          target_output_kg: number
          updated_at?: string
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          feed_product_id?: string
          id?: string
          notes?: string | null
          order_no?: string
          recipe_id?: string | null
          status?: Database["public"]["Enums"]["feed_order_status"]
          target_output_kg?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_production_orders_feed_product_id_fkey"
            columns: ["feed_product_id"]
            isOneToOne: false
            referencedRelation: "feed_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_production_orders_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "feed_recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_products: {
        Row: {
          archived_at: string | null
          created_at: string
          current_stock: number
          default_bag_kg: number
          feed_code: string
          id: string
          inventory_item_id: string | null
          latest_unit_cost: number
          name: string
          notes: string | null
          recipe_status: string
          selling_price: number
          stage: string | null
          standard_batch_kg: number
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          current_stock?: number
          default_bag_kg?: number
          feed_code: string
          id?: string
          inventory_item_id?: string | null
          latest_unit_cost?: number
          name: string
          notes?: string | null
          recipe_status?: string
          selling_price?: number
          stage?: string | null
          standard_batch_kg?: number
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          current_stock?: number
          default_bag_kg?: number
          feed_code?: string
          id?: string
          inventory_item_id?: string | null
          latest_unit_cost?: number
          name?: string
          notes?: string | null
          recipe_status?: string
          selling_price?: number
          stage?: string | null
          standard_batch_kg?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_products_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_products_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_products_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_products_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_products_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
        ]
      }
      feed_qc_checks: {
        Row: {
          batch_id: string
          checked_by: string | null
          decided_at: string
          id: string
          notes: string | null
          result: Database["public"]["Enums"]["feed_qc_result"]
          variance_reason: string | null
        }
        Insert: {
          batch_id: string
          checked_by?: string | null
          decided_at?: string
          id?: string
          notes?: string | null
          result: Database["public"]["Enums"]["feed_qc_result"]
          variance_reason?: string | null
        }
        Update: {
          batch_id?: string
          checked_by?: string | null
          decided_at?: string
          id?: string
          notes?: string | null
          result?: Database["public"]["Enums"]["feed_qc_result"]
          variance_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feed_qc_checks_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "feed_invoice_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_raw_materials: {
        Row: {
          category: string | null
          cost_high: number | null
          cost_low: number | null
          created_at: string
          criticality: string | null
          id: string
          inventory_item_id: string | null
          is_active: boolean
          is_packaging: boolean
          item_code: string | null
          low_stock_threshold: number
          name: string
          notes: string | null
          sale_price: number | null
          stock: number
          supplier: string | null
          unit: string
          unit_cost: number
          updated_at: string
          warehouse_name: string | null
        }
        Insert: {
          category?: string | null
          cost_high?: number | null
          cost_low?: number | null
          created_at?: string
          criticality?: string | null
          id?: string
          inventory_item_id?: string | null
          is_active?: boolean
          is_packaging?: boolean
          item_code?: string | null
          low_stock_threshold?: number
          name: string
          notes?: string | null
          sale_price?: number | null
          stock?: number
          supplier?: string | null
          unit?: string
          unit_cost?: number
          updated_at?: string
          warehouse_name?: string | null
        }
        Update: {
          category?: string | null
          cost_high?: number | null
          cost_low?: number | null
          created_at?: string
          criticality?: string | null
          id?: string
          inventory_item_id?: string | null
          is_active?: boolean
          is_packaging?: boolean
          item_code?: string | null
          low_stock_threshold?: number
          name?: string
          notes?: string | null
          sale_price?: number | null
          stock?: number
          supplier?: string | null
          unit?: string
          unit_cost?: number
          updated_at?: string
          warehouse_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feed_raw_materials_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_raw_materials_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_raw_materials_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_raw_materials_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_raw_materials_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
        ]
      }
      feed_raw_purchase_items: {
        Row: {
          created_at: string
          id: string
          line_total: number
          purchase_id: string
          quantity: number
          raw_material_id: string
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          line_total?: number
          purchase_id: string
          quantity: number
          raw_material_id: string
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          line_total?: number
          purchase_id?: string
          quantity?: number
          raw_material_id?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "feed_raw_purchase_items_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "feed_raw_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_raw_purchase_items_raw_material_id_fkey"
            columns: ["raw_material_id"]
            isOneToOne: false
            referencedRelation: "feed_raw_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_raw_purchases: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          other_expense: number
          purchase_date: string
          purchase_no: string
          supplier: string | null
          supplier_invoice_no: string | null
          tobacco_cost: number
          total_amount: number
          transport_cost: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          other_expense?: number
          purchase_date?: string
          purchase_no?: string
          supplier?: string | null
          supplier_invoice_no?: string | null
          tobacco_cost?: number
          total_amount?: number
          transport_cost?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          other_expense?: number
          purchase_date?: string
          purchase_no?: string
          supplier?: string | null
          supplier_invoice_no?: string | null
          tobacco_cost?: number
          total_amount?: number
          transport_cost?: number
          updated_at?: string
        }
        Relationships: []
      }
      feed_recipe_history: {
        Row: {
          batch_size: number
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          recipe_id: string
          snapshot: Json
          total_cost: number
          total_quantity: number
        }
        Insert: {
          batch_size: number
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          recipe_id: string
          snapshot?: Json
          total_cost?: number
          total_quantity?: number
        }
        Update: {
          batch_size?: number
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          recipe_id?: string
          snapshot?: Json
          total_cost?: number
          total_quantity?: number
        }
        Relationships: []
      }
      feed_recipe_items: {
        Row: {
          created_at: string
          id: string
          inclusion_rate_pct: number | null
          is_packaging: boolean
          quantity: number
          raw_material_id: string
          recipe_id: string
          unit: string | null
          unit_cost: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          inclusion_rate_pct?: number | null
          is_packaging?: boolean
          quantity: number
          raw_material_id: string
          recipe_id: string
          unit?: string | null
          unit_cost?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          inclusion_rate_pct?: number | null
          is_packaging?: boolean
          quantity?: number
          raw_material_id?: string
          recipe_id?: string
          unit?: string | null
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "feed_recipe_items_raw_material_id_fkey"
            columns: ["raw_material_id"]
            isOneToOne: false
            referencedRelation: "feed_raw_materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_recipe_items_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "feed_recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_recipes: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          batch_size: number
          created_at: string
          created_by: string | null
          description: string | null
          feed_product_id: string | null
          feed_type: string
          id: string
          import_run_id: string | null
          is_active: boolean
          labor_total_cost: number
          name: string
          other_expenses_total: number
          recipe_status: string
          source_invoice: string | null
          unit: string
          updated_at: string
          version: number
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          batch_size?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          feed_product_id?: string | null
          feed_type: string
          id?: string
          import_run_id?: string | null
          is_active?: boolean
          labor_total_cost?: number
          name: string
          other_expenses_total?: number
          recipe_status?: string
          source_invoice?: string | null
          unit?: string
          updated_at?: string
          version?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          batch_size?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          feed_product_id?: string | null
          feed_type?: string
          id?: string
          import_run_id?: string | null
          is_active?: boolean
          labor_total_cost?: number
          name?: string
          other_expenses_total?: number
          recipe_status?: string
          source_invoice?: string | null
          unit?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "feed_recipes_product_fk"
            columns: ["feed_product_id"]
            isOneToOne: false
            referencedRelation: "feed_products"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_sale_items: {
        Row: {
          created_at: string
          feed_product_id: string | null
          id: string
          line_cost: number
          line_total: number
          quantity: number
          raw_material_id: string | null
          sale_id: string
          unit_cost: number
          unit_price: number
        }
        Insert: {
          created_at?: string
          feed_product_id?: string | null
          id?: string
          line_cost?: number
          line_total?: number
          quantity: number
          raw_material_id?: string | null
          sale_id: string
          unit_cost?: number
          unit_price: number
        }
        Update: {
          created_at?: string
          feed_product_id?: string | null
          id?: string
          line_cost?: number
          line_total?: number
          quantity?: number
          raw_material_id?: string | null
          sale_id?: string
          unit_cost?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "feed_sale_items_feed_product_id_fkey"
            columns: ["feed_product_id"]
            isOneToOne: false
            referencedRelation: "feed_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_sale_items_raw_material_id_fkey"
            columns: ["raw_material_id"]
            isOneToOne: false
            referencedRelation: "feed_raw_materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "feed_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_feed_factory_distribution"
            referencedColumns: ["sale_id"]
          },
        ]
      }
      feed_sales: {
        Row: {
          created_at: string
          created_by: string | null
          customer: string | null
          customer_phone: string | null
          destination_ref_id: string | null
          destination_type: string
          id: string
          notes: string | null
          payment_method: string | null
          profit: number
          sale_date: string
          sale_no: string
          salesperson: string | null
          total_amount: number
          total_cost: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          customer?: string | null
          customer_phone?: string | null
          destination_ref_id?: string | null
          destination_type?: string
          id?: string
          notes?: string | null
          payment_method?: string | null
          profit?: number
          sale_date?: string
          sale_no?: string
          salesperson?: string | null
          total_amount?: number
          total_cost?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer?: string | null
          customer_phone?: string | null
          destination_ref_id?: string | null
          destination_type?: string
          id?: string
          notes?: string | null
          payment_method?: string | null
          profit?: number
          sale_date?: string
          sale_no?: string
          salesperson?: string | null
          total_amount?: number
          total_cost?: number
          updated_at?: string
        }
        Relationships: []
      }
      feed_sales_returns: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cash_transaction_id: string | null
          created_at: string
          created_by: string | null
          customer: string
          feed_product_id: string
          id: string
          notes: string | null
          original_sale_id: string | null
          original_sale_no: string | null
          quantity_kg: number
          reason: string | null
          return_date: string
          return_no: string
          reverse_cash_transaction_id: string | null
          reverse_stock_movement_id: string | null
          status: string
          stock_movement_id: string | null
          total_amount: number | null
          treasury_account: string
          unit_price: number
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cash_transaction_id?: string | null
          created_at?: string
          created_by?: string | null
          customer: string
          feed_product_id: string
          id?: string
          notes?: string | null
          original_sale_id?: string | null
          original_sale_no?: string | null
          quantity_kg: number
          reason?: string | null
          return_date?: string
          return_no?: string
          reverse_cash_transaction_id?: string | null
          reverse_stock_movement_id?: string | null
          status?: string
          stock_movement_id?: string | null
          total_amount?: number | null
          treasury_account?: string
          unit_price?: number
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cash_transaction_id?: string | null
          created_at?: string
          created_by?: string | null
          customer?: string
          feed_product_id?: string
          id?: string
          notes?: string | null
          original_sale_id?: string | null
          original_sale_no?: string | null
          quantity_kg?: number
          reason?: string | null
          return_date?: string
          return_no?: string
          reverse_cash_transaction_id?: string | null
          reverse_stock_movement_id?: string | null
          status?: string
          stock_movement_id?: string | null
          total_amount?: number | null
          treasury_account?: string
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_sales_returns_cash_transaction_id_fkey"
            columns: ["cash_transaction_id"]
            isOneToOne: false
            referencedRelation: "feed_factory_treasury_txns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_sales_returns_feed_product_id_fkey"
            columns: ["feed_product_id"]
            isOneToOne: false
            referencedRelation: "feed_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_sales_returns_original_sale_id_fkey"
            columns: ["original_sale_id"]
            isOneToOne: false
            referencedRelation: "feed_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_sales_returns_original_sale_id_fkey"
            columns: ["original_sale_id"]
            isOneToOne: false
            referencedRelation: "v_feed_factory_distribution"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "feed_sales_returns_reverse_cash_transaction_id_fkey"
            columns: ["reverse_cash_transaction_id"]
            isOneToOne: false
            referencedRelation: "feed_factory_treasury_txns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_sales_returns_reverse_stock_movement_id_fkey"
            columns: ["reverse_stock_movement_id"]
            isOneToOne: false
            referencedRelation: "feed_finished_goods_moves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_sales_returns_stock_movement_id_fkey"
            columns: ["stock_movement_id"]
            isOneToOne: false
            referencedRelation: "feed_finished_goods_moves"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_stock_count_items: {
        Row: {
          count_id: string
          counted_qty: number
          created_at: string
          feed_product_id: string | null
          id: string
          item_kind: string
          item_name: string
          notes: string | null
          raw_material_id: string | null
          system_qty: number
          unit: string | null
          unit_cost: number
          variance: number | null
          variance_value: number | null
        }
        Insert: {
          count_id: string
          counted_qty?: number
          created_at?: string
          feed_product_id?: string | null
          id?: string
          item_kind: string
          item_name: string
          notes?: string | null
          raw_material_id?: string | null
          system_qty?: number
          unit?: string | null
          unit_cost?: number
          variance?: number | null
          variance_value?: number | null
        }
        Update: {
          count_id?: string
          counted_qty?: number
          created_at?: string
          feed_product_id?: string | null
          id?: string
          item_kind?: string
          item_name?: string
          notes?: string | null
          raw_material_id?: string | null
          system_qty?: number
          unit?: string | null
          unit_cost?: number
          variance?: number | null
          variance_value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "feed_stock_count_items_count_id_fkey"
            columns: ["count_id"]
            isOneToOne: false
            referencedRelation: "feed_stock_counts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_stock_count_items_feed_product_id_fkey"
            columns: ["feed_product_id"]
            isOneToOne: false
            referencedRelation: "feed_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_stock_count_items_raw_material_id_fkey"
            columns: ["raw_material_id"]
            isOneToOne: false
            referencedRelation: "feed_raw_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_stock_counts: {
        Row: {
          closed_at: string | null
          count_date: string
          count_no: string
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          status: string
          total_variance_value: number
          updated_at: string
          warehouse_kind: string
        }
        Insert: {
          closed_at?: string | null
          count_date?: string
          count_no?: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          status?: string
          total_variance_value?: number
          updated_at?: string
          warehouse_kind: string
        }
        Update: {
          closed_at?: string | null
          count_date?: string
          count_no?: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          status?: string
          total_variance_value?: number
          updated_at?: string
          warehouse_kind?: string
        }
        Relationships: []
      }
      hatch_batch_edit_audit: {
        Row: {
          actor_id: string | null
          actor_name: string | null
          batch_id: string
          batch_number: string | null
          changes: Json
          created_at: string
          customer_id: string | null
          customer_name: string | null
          id: string
          operational_batch_no: string | null
          reason: string | null
        }
        Insert: {
          actor_id?: string | null
          actor_name?: string | null
          batch_id: string
          batch_number?: string | null
          changes?: Json
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          operational_batch_no?: string | null
          reason?: string | null
        }
        Update: {
          actor_id?: string | null
          actor_name?: string | null
          batch_id?: string
          batch_number?: string | null
          changes?: Json
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          operational_batch_no?: string | null
          reason?: string | null
        }
        Relationships: []
      }
      hatch_batch_import_log: {
        Row: {
          created_at: string
          duplicate_count: number
          error_count: number
          errors: Json | null
          id: string
          imported_by: string | null
          imported_by_name: string | null
          inserted_count: number
          source_filename: string
          summary: Json | null
          total_rows: number
          updated_count: number
        }
        Insert: {
          created_at?: string
          duplicate_count?: number
          error_count?: number
          errors?: Json | null
          id?: string
          imported_by?: string | null
          imported_by_name?: string | null
          inserted_count?: number
          source_filename: string
          summary?: Json | null
          total_rows?: number
          updated_count?: number
        }
        Update: {
          created_at?: string
          duplicate_count?: number
          error_count?: number
          errors?: Json | null
          id?: string
          imported_by?: string | null
          imported_by_name?: string | null
          inserted_count?: number
          source_filename?: string
          summary?: Json | null
          total_rows?: number
          updated_count?: number
        }
        Relationships: []
      }
      hatch_batches: {
        Row: {
          batch_number: string
          brooding_days: number | null
          brooding_fee: number | null
          candle1_date: string | null
          candle1_fertile: number | null
          candle1_infertile: number | null
          candle2_date: string | null
          candle2_dead: number | null
          candle2_fertile: number | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          entry_date: string | null
          excluded_eggs: number
          excluded_reason: string | null
          exit_date: string | null
          hatched_chicks: number | null
          hatcher_dead: number | null
          id: string
          is_test: boolean
          machine: string | null
          net_eggs: number
          notes: string | null
          operational_batch_no: number | null
          pickup_date: string | null
          receive_date: string
          received_eggs: number
          source_shipment_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          batch_number: string
          brooding_days?: number | null
          brooding_fee?: number | null
          candle1_date?: string | null
          candle1_fertile?: number | null
          candle1_infertile?: number | null
          candle2_date?: string | null
          candle2_dead?: number | null
          candle2_fertile?: number | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          entry_date?: string | null
          excluded_eggs?: number
          excluded_reason?: string | null
          exit_date?: string | null
          hatched_chicks?: number | null
          hatcher_dead?: number | null
          id?: string
          is_test?: boolean
          machine?: string | null
          net_eggs?: number
          notes?: string | null
          operational_batch_no?: number | null
          pickup_date?: string | null
          receive_date: string
          received_eggs?: number
          source_shipment_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          batch_number?: string
          brooding_days?: number | null
          brooding_fee?: number | null
          candle1_date?: string | null
          candle1_fertile?: number | null
          candle1_infertile?: number | null
          candle2_date?: string | null
          candle2_dead?: number | null
          candle2_fertile?: number | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          entry_date?: string | null
          excluded_eggs?: number
          excluded_reason?: string | null
          exit_date?: string | null
          hatched_chicks?: number | null
          hatcher_dead?: number | null
          id?: string
          is_test?: boolean
          machine?: string | null
          net_eggs?: number
          notes?: string | null
          operational_batch_no?: number | null
          pickup_date?: string | null
          receive_date?: string
          received_eggs?: number
          source_shipment_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hatch_batches_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "hatch_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hatch_batches_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_hatchery_client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "hatch_batches_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_lab_customer_balances"
            referencedColumns: ["customer_id"]
          },
        ]
      }
      hatch_customer_payments: {
        Row: {
          amount: number
          created_at: string
          created_by: string
          customer_id: string
          id: string
          notes: string | null
          payment_date: string
          payment_method: string
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string
          customer_id: string
          id?: string
          notes?: string | null
          payment_date?: string
          payment_method?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string
          customer_id?: string
          id?: string
          notes?: string | null
          payment_date?: string
          payment_method?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hatch_customer_payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "hatch_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hatch_customer_payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_hatchery_client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "hatch_customer_payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_lab_customer_balances"
            referencedColumns: ["customer_id"]
          },
        ]
      }
      hatch_customers: {
        Row: {
          address: string | null
          created_at: string
          customer_type: string
          hatcher_price: number
          id: string
          incubation_price: number
          infertile_price: number
          is_active: boolean
          is_test: boolean
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          customer_type?: string
          hatcher_price?: number
          id?: string
          incubation_price?: number
          infertile_price?: number
          is_active?: boolean
          is_test?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          customer_type?: string
          hatcher_price?: number
          id?: string
          incubation_price?: number
          infertile_price?: number
          is_active?: boolean
          is_test?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      hatch_daily_ops: {
        Row: {
          capacity: number | null
          created_at: string
          id: string
          notes: string | null
          op_date: string
          status: string
        }
        Insert: {
          capacity?: number | null
          created_at?: string
          id?: string
          notes?: string | null
          op_date: string
          status?: string
        }
        Update: {
          capacity?: number | null
          created_at?: string
          id?: string
          notes?: string | null
          op_date?: string
          status?: string
        }
        Relationships: []
      }
      hatch_maintenance: {
        Row: {
          action: string
          cost: number
          created_at: string
          id: string
          machine: string | null
          maint_date: string
          maint_type: string
          notes: string | null
        }
        Insert: {
          action: string
          cost?: number
          created_at?: string
          id?: string
          machine?: string | null
          maint_date: string
          maint_type?: string
          notes?: string | null
        }
        Update: {
          action?: string
          cost?: number
          created_at?: string
          id?: string
          machine?: string | null
          maint_date?: string
          maint_type?: string
          notes?: string | null
        }
        Relationships: []
      }
      hatchery_batch_lots: {
        Row: {
          batch_id: string
          brooding_days: number | null
          brooding_in_at: string | null
          brooding_out_at: string | null
          cancelled: boolean
          candling_by: string | null
          candling_notes: string | null
          candling_recorded_at: string | null
          chicks_hatched: number | null
          client_id: string | null
          client_name_snapshot: string | null
          completed_unhatched: number | null
          created_at: string
          eggs_in: number
          fertile_eggs: number | null
          hatch_mortality_count: number
          hatcher_machine_no: string | null
          hatcher_out_at: string | null
          hatcher_out_by: string | null
          id: string
          infertile_edible: number | null
          infertile_eggs: number | null
          infertile_inedible: number | null
          invoice_id: string | null
          owner_type: string
          source: string
          transferred_count: number | null
          transferred_to_hatcher_at: string | null
          transferred_to_hatcher_by: string | null
          updated_at: string
        }
        Insert: {
          batch_id: string
          brooding_days?: number | null
          brooding_in_at?: string | null
          brooding_out_at?: string | null
          cancelled?: boolean
          candling_by?: string | null
          candling_notes?: string | null
          candling_recorded_at?: string | null
          chicks_hatched?: number | null
          client_id?: string | null
          client_name_snapshot?: string | null
          completed_unhatched?: number | null
          created_at?: string
          eggs_in: number
          fertile_eggs?: number | null
          hatch_mortality_count?: number
          hatcher_machine_no?: string | null
          hatcher_out_at?: string | null
          hatcher_out_by?: string | null
          id?: string
          infertile_edible?: number | null
          infertile_eggs?: number | null
          infertile_inedible?: number | null
          invoice_id?: string | null
          owner_type: string
          source: string
          transferred_count?: number | null
          transferred_to_hatcher_at?: string | null
          transferred_to_hatcher_by?: string | null
          updated_at?: string
        }
        Update: {
          batch_id?: string
          brooding_days?: number | null
          brooding_in_at?: string | null
          brooding_out_at?: string | null
          cancelled?: boolean
          candling_by?: string | null
          candling_notes?: string | null
          candling_recorded_at?: string | null
          chicks_hatched?: number | null
          client_id?: string | null
          client_name_snapshot?: string | null
          completed_unhatched?: number | null
          created_at?: string
          eggs_in?: number
          fertile_eggs?: number | null
          hatch_mortality_count?: number
          hatcher_machine_no?: string | null
          hatcher_out_at?: string | null
          hatcher_out_by?: string | null
          id?: string
          infertile_edible?: number | null
          infertile_eggs?: number | null
          infertile_inedible?: number | null
          invoice_id?: string | null
          owner_type?: string
          source?: string
          transferred_count?: number | null
          transferred_to_hatcher_at?: string | null
          transferred_to_hatcher_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hatchery_batch_lots_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "hatchery_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hatchery_batch_lots_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "v_hatchery_batches_full"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hatchery_batch_lots_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "hatch_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hatchery_batch_lots_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_hatchery_client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "hatchery_batch_lots_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_lab_customer_balances"
            referencedColumns: ["customer_id"]
          },
        ]
      }
      hatchery_batch_movements: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string | null
          event_type: string
          id: string
          lot_id: string | null
          payload: Json | null
        }
        Insert: {
          batch_id: string
          created_at?: string
          created_by?: string | null
          event_type: string
          id?: string
          lot_id?: string | null
          payload?: Json | null
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string | null
          event_type?: string
          id?: string
          lot_id?: string | null
          payload?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "hatchery_batch_movements_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "hatchery_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hatchery_batch_movements_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "v_hatchery_batches_full"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hatchery_batch_movements_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "hatchery_batch_lots"
            referencedColumns: ["id"]
          },
        ]
      }
      hatchery_batches: {
        Row: {
          batch_number: string
          batch_type: string
          cancel_reason: string | null
          created_at: string
          created_by: string | null
          entry_date: string
          id: string
          incubator_machine_no: string | null
          notes: string | null
          status: string
          updated_at: string
        }
        Insert: {
          batch_number?: string
          batch_type: string
          cancel_reason?: string | null
          created_at?: string
          created_by?: string | null
          entry_date: string
          id?: string
          incubator_machine_no?: string | null
          notes?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          batch_number?: string
          batch_type?: string
          cancel_reason?: string | null
          created_at?: string
          created_by?: string | null
          entry_date?: string
          id?: string
          incubator_machine_no?: string | null
          notes?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      hatchery_client_invoices: {
        Row: {
          batch_id: string | null
          brooding_amount: number
          brooding_chicks_count: number
          brooding_daily_price: number
          brooding_days: number
          carryover_in_amount: number
          carryover_out_amount: number
          chick_unit_price: number
          chicks_amount: number
          chicks_count: number
          client_id: string | null
          client_name_snapshot: string | null
          completed_unhatched_amount: number
          completed_unhatched_count: number
          completed_unhatched_unit_price: number
          discount_amount: number
          eggs_in: number
          hatch_mortality_amount: number
          hatch_mortality_count: number
          hatch_mortality_unit_price: number
          id: string
          infertile_amount: number
          infertile_count: number
          infertile_unit_price: number
          invoice_no: string
          issued_at: string
          issued_by: string | null
          lot_id: string | null
          notes: string | null
          paid_amount: number
          payment_status: string
          pricing_settings_version: number | null
          remaining_amount: number | null
          total_amount: number
          updated_at: string
        }
        Insert: {
          batch_id?: string | null
          brooding_amount?: number
          brooding_chicks_count?: number
          brooding_daily_price?: number
          brooding_days?: number
          carryover_in_amount?: number
          carryover_out_amount?: number
          chick_unit_price?: number
          chicks_amount?: number
          chicks_count?: number
          client_id?: string | null
          client_name_snapshot?: string | null
          completed_unhatched_amount?: number
          completed_unhatched_count?: number
          completed_unhatched_unit_price?: number
          discount_amount?: number
          eggs_in?: number
          hatch_mortality_amount?: number
          hatch_mortality_count?: number
          hatch_mortality_unit_price?: number
          id?: string
          infertile_amount?: number
          infertile_count?: number
          infertile_unit_price?: number
          invoice_no?: string
          issued_at?: string
          issued_by?: string | null
          lot_id?: string | null
          notes?: string | null
          paid_amount?: number
          payment_status?: string
          pricing_settings_version?: number | null
          remaining_amount?: number | null
          total_amount?: number
          updated_at?: string
        }
        Update: {
          batch_id?: string | null
          brooding_amount?: number
          brooding_chicks_count?: number
          brooding_daily_price?: number
          brooding_days?: number
          carryover_in_amount?: number
          carryover_out_amount?: number
          chick_unit_price?: number
          chicks_amount?: number
          chicks_count?: number
          client_id?: string | null
          client_name_snapshot?: string | null
          completed_unhatched_amount?: number
          completed_unhatched_count?: number
          completed_unhatched_unit_price?: number
          discount_amount?: number
          eggs_in?: number
          hatch_mortality_amount?: number
          hatch_mortality_count?: number
          hatch_mortality_unit_price?: number
          id?: string
          infertile_amount?: number
          infertile_count?: number
          infertile_unit_price?: number
          invoice_no?: string
          issued_at?: string
          issued_by?: string | null
          lot_id?: string | null
          notes?: string | null
          paid_amount?: number
          payment_status?: string
          pricing_settings_version?: number | null
          remaining_amount?: number | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hatchery_client_invoices_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "hatchery_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hatchery_client_invoices_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "v_hatchery_batches_full"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hatchery_client_invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "hatch_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hatchery_client_invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_hatchery_client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "hatchery_client_invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "v_lab_customer_balances"
            referencedColumns: ["customer_id"]
          },
          {
            foreignKeyName: "hatchery_client_invoices_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: true
            referencedRelation: "hatchery_batch_lots"
            referencedColumns: ["id"]
          },
        ]
      }
      hatchery_invoice_carryovers: {
        Row: {
          amount: number
          applied_at: string | null
          applied_by: string | null
          applied_to_invoice_id: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          client_id: string | null
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          reason: string | null
          source_invoice_id: string
          status: string
          updated_at: string
        }
        Insert: {
          amount: number
          applied_at?: string | null
          applied_by?: string | null
          applied_to_invoice_id?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
          source_invoice_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          applied_at?: string | null
          applied_by?: string | null
          applied_to_invoice_id?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
          source_invoice_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hatchery_invoice_carryovers_applied_to_invoice_id_fkey"
            columns: ["applied_to_invoice_id"]
            isOneToOne: false
            referencedRelation: "hatchery_client_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hatchery_invoice_carryovers_source_invoice_id_fkey"
            columns: ["source_invoice_id"]
            isOneToOne: false
            referencedRelation: "hatchery_client_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      hatchery_invoice_discounts: {
        Row: {
          amount: number
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          invoice_id: string
          notes: string | null
          reason: string
          reference_id: string | null
        }
        Insert: {
          amount: number
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id: string
          notes?: string | null
          reason: string
          reference_id?: string | null
        }
        Update: {
          amount?: number
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id?: string
          notes?: string | null
          reason?: string
          reference_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hatchery_invoice_discounts_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "hatchery_client_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      hatchery_invoice_payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          invoice_id: string
          method: string | null
          notes: string | null
          paid_at: string
          received_by: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          invoice_id: string
          method?: string | null
          notes?: string | null
          paid_at?: string
          received_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          invoice_id?: string
          method?: string | null
          notes?: string | null
          paid_at?: string
          received_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hatchery_invoice_payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "hatchery_client_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      hatchery_pricing_settings: {
        Row: {
          candling_day: number
          chick_price: number
          completed_unhatched_price: number
          created_at: string
          daily_brooding_price: number
          hatch_mortality_price: number
          hatcher_duration_hours: number
          id: string
          infertile_egg_price: number
          transfer_to_hatcher_day: number
          updated_at: string
          updated_by: string | null
          version: number
        }
        Insert: {
          candling_day?: number
          chick_price?: number
          completed_unhatched_price?: number
          created_at?: string
          daily_brooding_price?: number
          hatch_mortality_price?: number
          hatcher_duration_hours?: number
          id?: string
          infertile_egg_price?: number
          transfer_to_hatcher_day?: number
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          candling_day?: number
          chick_price?: number
          completed_unhatched_price?: number
          created_at?: string
          daily_brooding_price?: number
          hatch_mortality_price?: number
          hatcher_duration_hours?: number
          id?: string
          infertile_egg_price?: number
          transfer_to_hatcher_day?: number
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: []
      }
      hatchery_print_audit: {
        Row: {
          created_at: string
          id: string
          meta: Json | null
          report_type: string
          target_label: string | null
          target_ref: string | null
          user_id: string | null
          user_name: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          meta?: Json | null
          report_type: string
          target_label?: string | null
          target_ref?: string | null
          user_id?: string | null
          user_name?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          meta?: Json | null
          report_type?: string
          target_label?: string | null
          target_ref?: string | null
          user_id?: string | null
          user_name?: string | null
        }
        Relationships: []
      }
      hatchery_treasury_txns: {
        Row: {
          amount: number
          batch_id: string | null
          category: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          direction: string
          id: string
          is_test: boolean
          notes: string | null
          txn_date: string
          updated_at: string
        }
        Insert: {
          amount: number
          batch_id?: string | null
          category: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          direction: string
          id?: string
          is_test?: boolean
          notes?: string | null
          txn_date?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          batch_id?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          direction?: string
          id?: string
          is_test?: boolean
          notes?: string | null
          txn_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hatchery_treasury_txns_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "hatch_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hatchery_treasury_txns_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "hatch_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hatchery_treasury_txns_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_hatchery_client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "hatchery_treasury_txns_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_lab_customer_balances"
            referencedColumns: ["customer_id"]
          },
        ]
      }
      hr_audit_log: {
        Row: {
          action: string
          after_data: Json | null
          before_data: Json | null
          created_at: string
          employee_id: string | null
          entity_id: string | null
          entity_type: string
          id: string
          performed_by: string | null
          reason: string | null
        }
        Insert: {
          action: string
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          employee_id?: string | null
          entity_id?: string | null
          entity_type: string
          id?: string
          performed_by?: string | null
          reason?: string | null
        }
        Update: {
          action?: string
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          employee_id?: string | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          performed_by?: string | null
          reason?: string | null
        }
        Relationships: []
      }
      hr_deductions: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          daily_value: number | null
          days_count: number | null
          days_per_month: number | null
          deduction_date: string
          deduction_type: string
          employee_id: string
          id: string
          month: number
          monthly_salary_snapshot: number | null
          notes: string | null
          reason: string | null
          reference_id: string | null
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          status: string
          updated_at: string
          year: number
        }
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          daily_value?: number | null
          days_count?: number | null
          days_per_month?: number | null
          deduction_date?: string
          deduction_type: string
          employee_id: string
          id?: string
          month: number
          monthly_salary_snapshot?: number | null
          notes?: string | null
          reason?: string | null
          reference_id?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
          year: number
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          daily_value?: number | null
          days_count?: number | null
          days_per_month?: number | null
          deduction_date?: string
          deduction_type?: string
          employee_id?: string
          id?: string
          month?: number
          monthly_salary_snapshot?: number | null
          notes?: string | null
          reason?: string | null
          reference_id?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "hr_deductions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "hr_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_deductions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "hr_employees_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_deductions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_hr_employee_monthly_payroll"
            referencedColumns: ["employee_id"]
          },
        ]
      }
      hr_departments: {
        Row: {
          code: string
          created_at: string
          is_active: boolean
          manager_user_id: string | null
          name: string
          parent_code: string | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          is_active?: boolean
          manager_user_id?: string | null
          name: string
          parent_code?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          is_active?: boolean
          manager_user_id?: string | null
          name?: string
          parent_code?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_departments_parent_code_fkey"
            columns: ["parent_code"]
            isOneToOne: false
            referencedRelation: "hr_departments"
            referencedColumns: ["code"]
          },
        ]
      }
      hr_employee_documents: {
        Row: {
          created_at: string
          deactivated_at: string | null
          deactivated_by: string | null
          document_type: string
          employee_id: string
          file_name: string
          file_size: number | null
          file_type: string | null
          id: string
          is_active: boolean
          notes: string | null
          storage_path: string
          updated_at: string
          uploaded_at: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          document_type: string
          employee_id: string
          file_name: string
          file_size?: number | null
          file_type?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          storage_path: string
          updated_at?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          document_type?: string
          employee_id?: string
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          storage_path?: string
          updated_at?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_employee_documents_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "hr_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_employee_documents_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "hr_employees_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_employee_documents_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_hr_employee_monthly_payroll"
            referencedColumns: ["employee_id"]
          },
        ]
      }
      hr_employee_name_aliases: {
        Row: {
          confidence: string | null
          created_at: string
          created_by: string | null
          employee_id: string
          id: string
          normalized_name: string
          notes: string | null
          raw_name: string
          source_id: string | null
          source_table: string | null
          updated_at: string
        }
        Insert: {
          confidence?: string | null
          created_at?: string
          created_by?: string | null
          employee_id: string
          id?: string
          normalized_name: string
          notes?: string | null
          raw_name: string
          source_id?: string | null
          source_table?: string | null
          updated_at?: string
        }
        Update: {
          confidence?: string | null
          created_at?: string
          created_by?: string | null
          employee_id?: string
          id?: string
          normalized_name?: string
          notes?: string | null
          raw_name?: string
          source_id?: string | null
          source_table?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_employee_name_aliases_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "hr_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_employee_name_aliases_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "hr_employees_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_employee_name_aliases_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_hr_employee_monthly_payroll"
            referencedColumns: ["employee_id"]
          },
        ]
      }
      hr_employee_suspensions: {
        Row: {
          action: string
          advances_amount: number
          base_salary: number
          created_at: string
          daily_value: number
          days_count: number
          deductions_amount: number
          employee_id: string
          gross_amount: number
          id: string
          net_amount: number
          notes: string | null
          performed_by: string | null
          reason: string
          suspension_date: string
        }
        Insert: {
          action: string
          advances_amount?: number
          base_salary?: number
          created_at?: string
          daily_value?: number
          days_count?: number
          deductions_amount?: number
          employee_id: string
          gross_amount?: number
          id?: string
          net_amount?: number
          notes?: string | null
          performed_by?: string | null
          reason: string
          suspension_date: string
        }
        Update: {
          action?: string
          advances_amount?: number
          base_salary?: number
          created_at?: string
          daily_value?: number
          days_count?: number
          deductions_amount?: number
          employee_id?: string
          gross_amount?: number
          id?: string
          net_amount?: number
          notes?: string | null
          performed_by?: string | null
          reason?: string
          suspension_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_employee_suspensions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "hr_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_employee_suspensions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "hr_employees_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_employee_suspensions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_hr_employee_monthly_payroll"
            referencedColumns: ["employee_id"]
          },
        ]
      }
      hr_employee_transfers: {
        Row: {
          created_at: string
          employee_id: string
          from_location_id: string | null
          id: string
          notes: string | null
          performed_by: string | null
          reason: string | null
          to_location_id: string
          transfer_date: string
        }
        Insert: {
          created_at?: string
          employee_id: string
          from_location_id?: string | null
          id?: string
          notes?: string | null
          performed_by?: string | null
          reason?: string | null
          to_location_id: string
          transfer_date?: string
        }
        Update: {
          created_at?: string
          employee_id?: string
          from_location_id?: string | null
          id?: string
          notes?: string | null
          performed_by?: string | null
          reason?: string | null
          to_location_id?: string
          transfer_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_employee_transfers_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "hr_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_employee_transfers_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "hr_employees_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_employee_transfers_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_hr_employee_monthly_payroll"
            referencedColumns: ["employee_id"]
          },
          {
            foreignKeyName: "hr_employee_transfers_from_location_id_fkey"
            columns: ["from_location_id"]
            isOneToOne: false
            referencedRelation: "hr_work_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_employee_transfers_to_location_id_fkey"
            columns: ["to_location_id"]
            isOneToOne: false
            referencedRelation: "hr_work_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_employees: {
        Row: {
          base_salary: number
          code: string
          created_at: string
          created_by: string | null
          current_location_id: string | null
          daily_rate: number | null
          department: string | null
          employment_type: Database["public"]["Enums"]["hr_employment_type"]
          full_name: string
          id: string
          is_suspended: boolean
          job_title: string | null
          national_id: string | null
          notes: string | null
          pay_day: number
          phone: string | null
          photo_url: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["hr_employee_status"]
          suspended_at: string | null
          suspended_by: string | null
          suspension_date: string | null
          suspension_net_amount: number | null
          suspension_notes: string | null
          suspension_reason: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          base_salary?: number
          code: string
          created_at?: string
          created_by?: string | null
          current_location_id?: string | null
          daily_rate?: number | null
          department?: string | null
          employment_type?: Database["public"]["Enums"]["hr_employment_type"]
          full_name: string
          id?: string
          is_suspended?: boolean
          job_title?: string | null
          national_id?: string | null
          notes?: string | null
          pay_day?: number
          phone?: string | null
          photo_url?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["hr_employee_status"]
          suspended_at?: string | null
          suspended_by?: string | null
          suspension_date?: string | null
          suspension_net_amount?: number | null
          suspension_notes?: string | null
          suspension_reason?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          base_salary?: number
          code?: string
          created_at?: string
          created_by?: string | null
          current_location_id?: string | null
          daily_rate?: number | null
          department?: string | null
          employment_type?: Database["public"]["Enums"]["hr_employment_type"]
          full_name?: string
          id?: string
          is_suspended?: boolean
          job_title?: string | null
          national_id?: string | null
          notes?: string | null
          pay_day?: number
          phone?: string | null
          photo_url?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["hr_employee_status"]
          suspended_at?: string | null
          suspended_by?: string | null
          suspension_date?: string | null
          suspension_net_amount?: number | null
          suspension_notes?: string | null
          suspension_reason?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_employees_current_location_id_fkey"
            columns: ["current_location_id"]
            isOneToOne: false
            referencedRelation: "hr_work_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_job_titles: {
        Row: {
          department_code: string
          description: string | null
          id: string
          is_active: boolean
          sort_order: number
          title: string
        }
        Insert: {
          department_code: string
          description?: string | null
          id?: string
          is_active?: boolean
          sort_order?: number
          title: string
        }
        Update: {
          department_code?: string
          description?: string | null
          id?: string
          is_active?: boolean
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "hr_job_titles_department_code_fkey"
            columns: ["department_code"]
            isOneToOne: false
            referencedRelation: "hr_departments"
            referencedColumns: ["code"]
          },
        ]
      }
      hr_payroll_payouts: {
        Row: {
          absence_amount: number
          advances_amount: number
          base_salary: number
          bonus_amount: number
          created_at: string
          employee_id: string
          id: string
          month: number
          net_amount: number
          notes: string | null
          other_deductions_amount: number
          paid_at: string
          paid_by: string | null
          pay_day: number
          penalties_amount: number
          status: string
          updated_at: string
          year: number
        }
        Insert: {
          absence_amount?: number
          advances_amount?: number
          base_salary?: number
          bonus_amount?: number
          created_at?: string
          employee_id: string
          id?: string
          month: number
          net_amount: number
          notes?: string | null
          other_deductions_amount?: number
          paid_at?: string
          paid_by?: string | null
          pay_day?: number
          penalties_amount?: number
          status?: string
          updated_at?: string
          year: number
        }
        Update: {
          absence_amount?: number
          advances_amount?: number
          base_salary?: number
          bonus_amount?: number
          created_at?: string
          employee_id?: string
          id?: string
          month?: number
          net_amount?: number
          notes?: string | null
          other_deductions_amount?: number
          paid_at?: string
          paid_by?: string | null
          pay_day?: number
          penalties_amount?: number
          status?: string
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "hr_payroll_payouts_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "hr_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_payroll_payouts_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "hr_employees_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_payroll_payouts_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_hr_employee_monthly_payroll"
            referencedColumns: ["employee_id"]
          },
        ]
      }
      hr_work_locations: {
        Row: {
          created_at: string
          department: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          department?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          department?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      import_audit_log: {
        Row: {
          action: string
          details: Json | null
          id: string
          performed_at: string
          performed_by: string | null
          rows_affected: number | null
          source_file: string | null
          target_period: string | null
        }
        Insert: {
          action: string
          details?: Json | null
          id?: string
          performed_at?: string
          performed_by?: string | null
          rows_affected?: number | null
          source_file?: string | null
          target_period?: string | null
        }
        Update: {
          action?: string
          details?: Json | null
          id?: string
          performed_at?: string
          performed_by?: string | null
          rows_affected?: number | null
          source_file?: string | null
          target_period?: string | null
        }
        Relationships: []
      }
      import_catalog_staging: {
        Row: {
          barcode: string | null
          category: string | null
          created_at: string
          default_cost: number | null
          default_price: number | null
          error_reason: string | null
          id: string
          item_code: string | null
          module: string
          name_ar: string | null
          raw_row: Json | null
          run_id: string
          source_sheet: string
          status: string
          unit: string | null
        }
        Insert: {
          barcode?: string | null
          category?: string | null
          created_at?: string
          default_cost?: number | null
          default_price?: number | null
          error_reason?: string | null
          id?: string
          item_code?: string | null
          module: string
          name_ar?: string | null
          raw_row?: Json | null
          run_id: string
          source_sheet: string
          status?: string
          unit?: string | null
        }
        Update: {
          barcode?: string | null
          category?: string | null
          created_at?: string
          default_cost?: number | null
          default_price?: number | null
          error_reason?: string | null
          id?: string
          item_code?: string | null
          module?: string
          name_ar?: string | null
          raw_row?: Json | null
          run_id?: string
          source_sheet?: string
          status?: string
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_catalog_staging_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "import_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      import_discrepancy_alerts: {
        Row: {
          detected_at: string
          diff_summary: Json
          id: string
          is_resolved: boolean
          period: string
          resolved_at: string | null
          resolved_by: string | null
          snapshot_id: string | null
        }
        Insert: {
          detected_at?: string
          diff_summary?: Json
          id?: string
          is_resolved?: boolean
          period: string
          resolved_at?: string | null
          resolved_by?: string | null
          snapshot_id?: string | null
        }
        Update: {
          detected_at?: string
          diff_summary?: Json
          id?: string
          is_resolved?: boolean
          period?: string
          resolved_at?: string | null
          resolved_by?: string | null
          snapshot_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_discrepancy_alerts_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: false
            referencedRelation: "excel_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      import_runs: {
        Row: {
          created_at: string
          error_rows: number | null
          filename: string | null
          id: string
          notes: string | null
          posted_at: string | null
          posted_by: string | null
          sheet: string
          status: string
          total_rows: number | null
          uploaded_by: string | null
          valid_rows: number | null
        }
        Insert: {
          created_at?: string
          error_rows?: number | null
          filename?: string | null
          id?: string
          notes?: string | null
          posted_at?: string | null
          posted_by?: string | null
          sheet: string
          status?: string
          total_rows?: number | null
          uploaded_by?: string | null
          valid_rows?: number | null
        }
        Update: {
          created_at?: string
          error_rows?: number | null
          filename?: string | null
          id?: string
          notes?: string | null
          posted_at?: string | null
          posted_by?: string | null
          sheet?: string
          status?: string
          total_rows?: number | null
          uploaded_by?: string | null
          valid_rows?: number | null
        }
        Relationships: []
      }
      import_staging_rows: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          parsed_data: Json | null
          raw_data: Json
          row_number: number
          row_status: string
          run_id: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          parsed_data?: Json | null
          raw_data: Json
          row_number: number
          row_status?: string
          run_id: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          parsed_data?: Json | null
          raw_data?: Json
          row_number?: number
          row_status?: string
          run_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_staging_rows_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "import_staging_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      import_staging_runs: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          error_rows: number
          id: string
          import_type: string
          notes: string | null
          posted_at: string | null
          source_filename: string | null
          status: string
          total_rows: number
          updated_at: string
          uploaded_by: string | null
          valid_rows: number
          validation_summary: Json | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          error_rows?: number
          id?: string
          import_type: string
          notes?: string | null
          posted_at?: string | null
          source_filename?: string | null
          status?: string
          total_rows?: number
          updated_at?: string
          uploaded_by?: string | null
          valid_rows?: number
          validation_summary?: Json | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          error_rows?: number
          id?: string
          import_type?: string
          notes?: string | null
          posted_at?: string | null
          source_filename?: string | null
          status?: string
          total_rows?: number
          updated_at?: string
          uploaded_by?: string | null
          valid_rows?: number
          validation_summary?: Json | null
        }
        Relationships: []
      }
      internal_message_attachments: {
        Row: {
          created_at: string
          file_name: string | null
          file_size: number | null
          file_type: string | null
          file_url: string
          id: string
          message_id: string
          uploaded_by: string
        }
        Insert: {
          created_at?: string
          file_name?: string | null
          file_size?: number | null
          file_type?: string | null
          file_url: string
          id?: string
          message_id: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          file_name?: string | null
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          id?: string
          message_id?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "internal_message_attachments_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "internal_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_message_recipients: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          message_id: string
          read_at: string | null
          recipient_id: string
          replied_at: string | null
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          message_id: string
          read_at?: string | null
          recipient_id: string
          replied_at?: string | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          message_id?: string
          read_at?: string | null
          recipient_id?: string
          replied_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "internal_message_recipients_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "internal_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_message_replies: {
        Row: {
          body: string
          created_at: string
          id: string
          message_id: string
          sender_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          message_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          message_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "internal_message_replies_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "internal_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_messages: {
        Row: {
          body: string
          created_at: string
          has_attachments: boolean
          id: string
          is_deleted: boolean
          priority: string
          reply_due_at: string | null
          requires_reply: boolean
          sender_id: string
          subject: string
          updated_at: string
        }
        Insert: {
          body: string
          created_at?: string
          has_attachments?: boolean
          id?: string
          is_deleted?: boolean
          priority?: string
          reply_due_at?: string | null
          requires_reply?: boolean
          sender_id: string
          subject: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          has_attachments?: boolean
          id?: string
          is_deleted?: boolean
          priority?: string
          reply_due_at?: string | null
          requires_reply?: boolean
          sender_id?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      inventory_card_merge_log: {
        Row: {
          canonical_id: string
          canonical_stock_before: number | null
          created_at: string
          created_by: string | null
          duplicate_id: string
          duplicate_stock: number | null
          id: string
          product_id: string | null
          warehouse_id: string
        }
        Insert: {
          canonical_id: string
          canonical_stock_before?: number | null
          created_at?: string
          created_by?: string | null
          duplicate_id: string
          duplicate_stock?: number | null
          id?: string
          product_id?: string | null
          warehouse_id: string
        }
        Update: {
          canonical_id?: string
          canonical_stock_before?: number | null
          created_at?: string
          created_by?: string | null
          duplicate_id?: string
          duplicate_stock?: number | null
          id?: string
          product_id?: string | null
          warehouse_id?: string
        }
        Relationships: []
      }
      inventory_item_merge_log: {
        Row: {
          canonical_item_id: string
          canonical_name: string | null
          canonical_stock_after: number
          canonical_stock_before: number
          created_at: string
          id: string
          merge_ref: string
          moved_movements: number
          source_item_id: string
          source_name: string | null
          source_stock_before: number
        }
        Insert: {
          canonical_item_id: string
          canonical_name?: string | null
          canonical_stock_after?: number
          canonical_stock_before?: number
          created_at?: string
          id?: string
          merge_ref: string
          moved_movements?: number
          source_item_id: string
          source_name?: string | null
          source_stock_before?: number
        }
        Update: {
          canonical_item_id?: string
          canonical_name?: string | null
          canonical_stock_after?: number
          canonical_stock_before?: number
          created_at?: string
          id?: string
          merge_ref?: string
          moved_movements?: number
          source_item_id?: string
          source_name?: string | null
          source_stock_before?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_item_merge_log_canonical_item_id_fkey"
            columns: ["canonical_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_item_merge_log_canonical_item_id_fkey"
            columns: ["canonical_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_item_merge_log_canonical_item_id_fkey"
            columns: ["canonical_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_item_merge_log_canonical_item_id_fkey"
            columns: ["canonical_item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_item_merge_log_canonical_item_id_fkey"
            columns: ["canonical_item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
          {
            foreignKeyName: "inventory_item_merge_log_source_item_id_fkey"
            columns: ["source_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_item_merge_log_source_item_id_fkey"
            columns: ["source_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_item_merge_log_source_item_id_fkey"
            columns: ["source_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_item_merge_log_source_item_id_fkey"
            columns: ["source_item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_item_merge_log_source_item_id_fkey"
            columns: ["source_item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          blocked_qty: number
          category: string | null
          created_at: string
          expiry_date: string | null
          id: string
          is_active: boolean
          item_code: string | null
          last_movement_date: string | null
          low_stock_threshold: number
          module: string | null
          name: string
          notes: string | null
          pack_weight_kg: number | null
          product_id: string | null
          reserved_qty: number
          sku: string | null
          stock: number
          unit: string
          unit_cost: number
          updated_at: string
          warehouse_id: string
        }
        Insert: {
          blocked_qty?: number
          category?: string | null
          created_at?: string
          expiry_date?: string | null
          id?: string
          is_active?: boolean
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number
          module?: string | null
          name: string
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number
          sku?: string | null
          stock?: number
          unit?: string
          unit_cost?: number
          updated_at?: string
          warehouse_id: string
        }
        Update: {
          blocked_qty?: number
          category?: string | null
          created_at?: string
          expiry_date?: string | null
          id?: string
          is_active?: boolean
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number
          module?: string | null
          name?: string
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number
          sku?: string | null
          stock?: number
          unit?: string
          unit_cost?: number
          updated_at?: string
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_cost_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_agouza_readiness"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_reconciliation"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_items_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "inventory_items_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items_opening_20261001_backup: {
        Row: {
          backed_up_at: string
          id: string
          name: string | null
          product_id: string | null
          stock: number | null
          warehouse_id: string | null
        }
        Insert: {
          backed_up_at?: string
          id: string
          name?: string | null
          product_id?: string | null
          stock?: number | null
          warehouse_id?: string | null
        }
        Update: {
          backed_up_at?: string
          id?: string
          name?: string | null
          product_id?: string | null
          stock?: number | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      inventory_movements: {
        Row: {
          approval_status: string
          approved_at: string | null
          approved_by: string | null
          batch_id: string | null
          created_at: string
          destination_warehouse_id: string | null
          effect_mode: string | null
          id: string
          item_id: string
          module: string | null
          movement_no: string | null
          movement_type: string
          notes: string | null
          order_item_id: string | null
          package_count: number | null
          package_weight_kg: number | null
          party: string | null
          performed_at: string
          performed_by: string | null
          period_lock_override_reason: string | null
          product_id: string | null
          quantity: number
          quantity_kg: number | null
          reason: string | null
          reference: string | null
          reference_id: string | null
          reference_type: string | null
          reverses_movement_id: string | null
          source_id: string | null
          source_line_id: string | null
          source_type: string | null
          source_warehouse_id: string | null
          stock_after: number | null
          stock_before: number | null
          total_cost: number | null
          unit_cost: number | null
          warehouse_id: string
        }
        Insert: {
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          created_at?: string
          destination_warehouse_id?: string | null
          effect_mode?: string | null
          id?: string
          item_id: string
          module?: string | null
          movement_no?: string | null
          movement_type: string
          notes?: string | null
          order_item_id?: string | null
          package_count?: number | null
          package_weight_kg?: number | null
          party?: string | null
          performed_at?: string
          performed_by?: string | null
          period_lock_override_reason?: string | null
          product_id?: string | null
          quantity: number
          quantity_kg?: number | null
          reason?: string | null
          reference?: string | null
          reference_id?: string | null
          reference_type?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_line_id?: string | null
          source_type?: string | null
          source_warehouse_id?: string | null
          stock_after?: number | null
          stock_before?: number | null
          total_cost?: number | null
          unit_cost?: number | null
          warehouse_id: string
        }
        Update: {
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          created_at?: string
          destination_warehouse_id?: string | null
          effect_mode?: string | null
          id?: string
          item_id?: string
          module?: string | null
          movement_no?: string | null
          movement_type?: string
          notes?: string | null
          order_item_id?: string | null
          package_count?: number | null
          package_weight_kg?: number | null
          party?: string | null
          performed_at?: string
          performed_by?: string | null
          period_lock_override_reason?: string | null
          product_id?: string | null
          quantity?: number
          quantity_kg?: number | null
          reason?: string | null
          reference?: string | null
          reference_id?: string | null
          reference_type?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_line_id?: string | null
          source_type?: string | null
          source_warehouse_id?: string | null
          stock_after?: number | null
          stock_before?: number | null
          total_cost?: number | null
          unit_cost?: number | null
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_destination_warehouse_id_fkey"
            columns: ["destination_warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "inventory_movements_destination_warehouse_id_fkey"
            columns: ["destination_warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
          {
            foreignKeyName: "inventory_movements_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_cost_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_agouza_readiness"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_reconciliation"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_movements_source_warehouse_id_fkey"
            columns: ["source_warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "inventory_movements_source_warehouse_id_fkey"
            columns: ["source_warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "inventory_movements_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_stock_audit: {
        Row: {
          changed_by: string | null
          created_at: string
          delta: number | null
          id: string
          item_id: string
          item_name: string | null
          new_stock: number | null
          old_stock: number | null
          source: string | null
          warehouse_id: string | null
        }
        Insert: {
          changed_by?: string | null
          created_at?: string
          delta?: number | null
          id?: string
          item_id: string
          item_name?: string | null
          new_stock?: number | null
          old_stock?: number | null
          source?: string | null
          warehouse_id?: string | null
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          delta?: number | null
          id?: string
          item_id?: string
          item_name?: string | null
          new_stock?: number | null
          old_stock?: number | null
          source?: string | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      inventory_stock_snapshots: {
        Row: {
          created_at: string
          error_reason: string | null
          id: string
          item_code: string | null
          item_name_ar: string | null
          posted_movement_id: string | null
          qty: number
          raw_row: Json | null
          run_id: string
          snapshot_date: string
          source_sheet: string | null
          status: string
          unit: string | null
          warehouse_code: string | null
          warehouse_id: string | null
        }
        Insert: {
          created_at?: string
          error_reason?: string | null
          id?: string
          item_code?: string | null
          item_name_ar?: string | null
          posted_movement_id?: string | null
          qty?: number
          raw_row?: Json | null
          run_id: string
          snapshot_date?: string
          source_sheet?: string | null
          status?: string
          unit?: string | null
          warehouse_code?: string | null
          warehouse_id?: string | null
        }
        Update: {
          created_at?: string
          error_reason?: string | null
          id?: string
          item_code?: string | null
          item_name_ar?: string | null
          posted_movement_id?: string | null
          qty?: number
          raw_row?: Json | null
          run_id?: string
          snapshot_date?: string
          source_sheet?: string | null
          status?: string
          unit?: string | null
          warehouse_code?: string | null
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_stock_snapshots_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "import_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_sublocation_items: {
        Row: {
          created_at: string
          id: string
          is_card_mirror: boolean
          product_id: string
          stock: number
          sublocation_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_card_mirror?: boolean
          product_id: string
          stock?: number
          sublocation_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_card_mirror?: boolean
          product_id?: string
          stock?: number
          sublocation_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_sublocation_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_cost_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_sublocation_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_sublocation_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_agouza_readiness"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_sublocation_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_sublocation_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_reconciliation"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_sublocation_items_sublocation_id_fkey"
            columns: ["sublocation_id"]
            isOneToOne: false
            referencedRelation: "warehouse_sublocations"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_customer_ledger: {
        Row: {
          batch_number: string | null
          brooding_chicks: number | null
          brooding_days: number | null
          brooding_price: number | null
          candle2_dead: number | null
          candle2_price: number | null
          chick_price: number | null
          chicks: number | null
          created_at: string
          created_by: string | null
          credit: number
          customer_id: string
          debit: number
          description: string | null
          discount: number | null
          entry_date: string
          entry_type: string
          id: string
          infertile_eggs: number | null
          infertile_price: number | null
          notes: string | null
          operational_batch_no: number | null
          payment_method: string | null
          receipt_no: string | null
          running_balance: number
          source_id: string
          source_type: string
          subtotal: number | null
          updated_at: string
        }
        Insert: {
          batch_number?: string | null
          brooding_chicks?: number | null
          brooding_days?: number | null
          brooding_price?: number | null
          candle2_dead?: number | null
          candle2_price?: number | null
          chick_price?: number | null
          chicks?: number | null
          created_at?: string
          created_by?: string | null
          credit?: number
          customer_id: string
          debit?: number
          description?: string | null
          discount?: number | null
          entry_date?: string
          entry_type: string
          id?: string
          infertile_eggs?: number | null
          infertile_price?: number | null
          notes?: string | null
          operational_batch_no?: number | null
          payment_method?: string | null
          receipt_no?: string | null
          running_balance?: number
          source_id?: string
          source_type: string
          subtotal?: number | null
          updated_at?: string
        }
        Update: {
          batch_number?: string | null
          brooding_chicks?: number | null
          brooding_days?: number | null
          brooding_price?: number | null
          candle2_dead?: number | null
          candle2_price?: number | null
          chick_price?: number | null
          chicks?: number | null
          created_at?: string
          created_by?: string | null
          credit?: number
          customer_id?: string
          debit?: number
          description?: string | null
          discount?: number | null
          entry_date?: string
          entry_type?: string
          id?: string
          infertile_eggs?: number | null
          infertile_price?: number | null
          notes?: string | null
          operational_batch_no?: number | null
          payment_method?: string | null
          receipt_no?: string | null
          running_balance?: number
          source_id?: string
          source_type?: string
          subtotal?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_customer_ledger_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "hatch_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_customer_ledger_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_hatchery_client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "lab_customer_ledger_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "v_lab_customer_balances"
            referencedColumns: ["customer_id"]
          },
        ]
      }
      lab_customer_ledger_audit: {
        Row: {
          action: string
          changed_at: string
          changed_by: string | null
          customer_id: string | null
          id: string
          ledger_id: string | null
          new_data: Json | null
          old_data: Json | null
          reason: string | null
        }
        Insert: {
          action: string
          changed_at?: string
          changed_by?: string | null
          customer_id?: string | null
          id?: string
          ledger_id?: string | null
          new_data?: Json | null
          old_data?: Json | null
          reason?: string | null
        }
        Update: {
          action?: string
          changed_at?: string
          changed_by?: string | null
          customer_id?: string | null
          id?: string
          ledger_id?: string | null
          new_data?: Json | null
          old_data?: Json | null
          reason?: string | null
        }
        Relationships: []
      }
      lab_treasury_advance_settlements: {
        Row: {
          advance_id: string
          amount: number
          created_at: string
          created_by: string | null
          description: string
          expense_category: Database["public"]["Enums"]["lab_treasury_expense_category"]
          id: string
          line_no: number
        }
        Insert: {
          advance_id: string
          amount: number
          created_at?: string
          created_by?: string | null
          description: string
          expense_category?: Database["public"]["Enums"]["lab_treasury_expense_category"]
          id?: string
          line_no: number
        }
        Update: {
          advance_id?: string
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string
          expense_category?: Database["public"]["Enums"]["lab_treasury_expense_category"]
          id?: string
          line_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "lab_treasury_advance_settlements_advance_id_fkey"
            columns: ["advance_id"]
            isOneToOne: false
            referencedRelation: "lab_treasury_advances"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_treasury_advances: {
        Row: {
          actual_expense_total: number
          amount: number
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string | null
          difference_movement_id: string | null
          employee_user_id: string | null
          id: string
          issue_movement_id: string | null
          issued_at: string
          manager_approval_at: string | null
          manager_approval_by: string | null
          notes: string | null
          payment_method: Database["public"]["Enums"]["lab_treasury_payment_method"]
          pending_employee_amount: number
          purpose: string | null
          recipient_name: string
          return_movement_id: string | null
          returned_amount: number
          settled_at: string | null
          settled_by: string | null
          status: Database["public"]["Enums"]["lab_treasury_advance_status"]
          updated_at: string
        }
        Insert: {
          actual_expense_total?: number
          amount: number
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          difference_movement_id?: string | null
          employee_user_id?: string | null
          id?: string
          issue_movement_id?: string | null
          issued_at?: string
          manager_approval_at?: string | null
          manager_approval_by?: string | null
          notes?: string | null
          payment_method: Database["public"]["Enums"]["lab_treasury_payment_method"]
          pending_employee_amount?: number
          purpose?: string | null
          recipient_name: string
          return_movement_id?: string | null
          returned_amount?: number
          settled_at?: string | null
          settled_by?: string | null
          status?: Database["public"]["Enums"]["lab_treasury_advance_status"]
          updated_at?: string
        }
        Update: {
          actual_expense_total?: number
          amount?: number
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          difference_movement_id?: string | null
          employee_user_id?: string | null
          id?: string
          issue_movement_id?: string | null
          issued_at?: string
          manager_approval_at?: string | null
          manager_approval_by?: string | null
          notes?: string | null
          payment_method?: Database["public"]["Enums"]["lab_treasury_payment_method"]
          pending_employee_amount?: number
          purpose?: string | null
          recipient_name?: string
          return_movement_id?: string | null
          returned_amount?: number
          settled_at?: string | null
          settled_by?: string | null
          status?: Database["public"]["Enums"]["lab_treasury_advance_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_treasury_advances_difference_movement_id_fkey"
            columns: ["difference_movement_id"]
            isOneToOne: false
            referencedRelation: "lab_treasury_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_treasury_advances_difference_movement_id_fkey"
            columns: ["difference_movement_id"]
            isOneToOne: false
            referencedRelation: "v_lab_treasury_potential_duplicates"
            referencedColumns: ["duplicate_id"]
          },
          {
            foreignKeyName: "lab_treasury_advances_difference_movement_id_fkey"
            columns: ["difference_movement_id"]
            isOneToOne: false
            referencedRelation: "v_lab_treasury_potential_duplicates"
            referencedColumns: ["first_id"]
          },
          {
            foreignKeyName: "lab_treasury_advances_issue_movement_id_fkey"
            columns: ["issue_movement_id"]
            isOneToOne: false
            referencedRelation: "lab_treasury_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_treasury_advances_issue_movement_id_fkey"
            columns: ["issue_movement_id"]
            isOneToOne: false
            referencedRelation: "v_lab_treasury_potential_duplicates"
            referencedColumns: ["duplicate_id"]
          },
          {
            foreignKeyName: "lab_treasury_advances_issue_movement_id_fkey"
            columns: ["issue_movement_id"]
            isOneToOne: false
            referencedRelation: "v_lab_treasury_potential_duplicates"
            referencedColumns: ["first_id"]
          },
          {
            foreignKeyName: "lab_treasury_advances_return_movement_id_fkey"
            columns: ["return_movement_id"]
            isOneToOne: false
            referencedRelation: "lab_treasury_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_treasury_advances_return_movement_id_fkey"
            columns: ["return_movement_id"]
            isOneToOne: false
            referencedRelation: "v_lab_treasury_potential_duplicates"
            referencedColumns: ["duplicate_id"]
          },
          {
            foreignKeyName: "lab_treasury_advances_return_movement_id_fkey"
            columns: ["return_movement_id"]
            isOneToOne: false
            referencedRelation: "v_lab_treasury_potential_duplicates"
            referencedColumns: ["first_id"]
          },
        ]
      }
      lab_treasury_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          actor_name: string | null
          after_data: Json | null
          before_data: Json | null
          created_at: string
          id: string
          metadata: Json | null
          movement_id: string | null
          reason: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          actor_name?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          id?: string
          metadata?: Json | null
          movement_id?: string | null
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_name?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          id?: string
          metadata?: Json | null
          movement_id?: string | null
          reason?: string | null
        }
        Relationships: []
      }
      lab_treasury_day_closures: {
        Row: {
          bank_balance: number
          cash_balance: number
          closed_at: string
          closed_by: string
          closing_balance: number
          closure_date: string
          created_at: string
          id: string
          instapay_balance: number
          net_movement: number
          notes: string | null
          opening_balance: number
          reopen_reason: string | null
          reopened_at: string | null
          reopened_by: string | null
          total_expense: number
          total_income: number
          vodafone_balance: number
        }
        Insert: {
          bank_balance?: number
          cash_balance?: number
          closed_at?: string
          closed_by: string
          closing_balance?: number
          closure_date: string
          created_at?: string
          id?: string
          instapay_balance?: number
          net_movement?: number
          notes?: string | null
          opening_balance?: number
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          total_expense?: number
          total_income?: number
          vodafone_balance?: number
        }
        Update: {
          bank_balance?: number
          cash_balance?: number
          closed_at?: string
          closed_by?: string
          closing_balance?: number
          closure_date?: string
          created_at?: string
          id?: string
          instapay_balance?: number
          net_movement?: number
          notes?: string | null
          opening_balance?: number
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          total_expense?: number
          total_income?: number
          vodafone_balance?: number
        }
        Relationships: []
      }
      lab_treasury_external_collections: {
        Row: {
          amount: number
          collection_date: string
          created_at: string
          created_by: string | null
          deposited_amount: number
          holder_name: string
          id: string
          notes: string | null
          payment_method: Database["public"]["Enums"]["lab_treasury_payment_method"]
          source: Database["public"]["Enums"]["lab_external_source"]
          status: Database["public"]["Enums"]["lab_external_status"]
          updated_at: string
        }
        Insert: {
          amount: number
          collection_date?: string
          created_at?: string
          created_by?: string | null
          deposited_amount?: number
          holder_name: string
          id?: string
          notes?: string | null
          payment_method: Database["public"]["Enums"]["lab_treasury_payment_method"]
          source?: Database["public"]["Enums"]["lab_external_source"]
          status?: Database["public"]["Enums"]["lab_external_status"]
          updated_at?: string
        }
        Update: {
          amount?: number
          collection_date?: string
          created_at?: string
          created_by?: string | null
          deposited_amount?: number
          holder_name?: string
          id?: string
          notes?: string | null
          payment_method?: Database["public"]["Enums"]["lab_treasury_payment_method"]
          source?: Database["public"]["Enums"]["lab_external_source"]
          status?: Database["public"]["Enums"]["lab_external_status"]
          updated_at?: string
        }
        Relationships: []
      }
      lab_treasury_external_deposits: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          deposit_date: string
          external_collection_id: string
          id: string
          movement_id: string | null
          notes: string | null
          payment_method: Database["public"]["Enums"]["lab_treasury_payment_method"]
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          deposit_date?: string
          external_collection_id: string
          id?: string
          movement_id?: string | null
          notes?: string | null
          payment_method: Database["public"]["Enums"]["lab_treasury_payment_method"]
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          deposit_date?: string
          external_collection_id?: string
          id?: string
          movement_id?: string | null
          notes?: string | null
          payment_method?: Database["public"]["Enums"]["lab_treasury_payment_method"]
        }
        Relationships: [
          {
            foreignKeyName: "lab_treasury_external_deposits_external_collection_id_fkey"
            columns: ["external_collection_id"]
            isOneToOne: false
            referencedRelation: "lab_treasury_external_collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_treasury_external_deposits_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "lab_treasury_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_treasury_external_deposits_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "v_lab_treasury_potential_duplicates"
            referencedColumns: ["duplicate_id"]
          },
          {
            foreignKeyName: "lab_treasury_external_deposits_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "v_lab_treasury_potential_duplicates"
            referencedColumns: ["first_id"]
          },
        ]
      }
      lab_treasury_external_receivable_settlements: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          destination_treasury: string
          id: string
          lab_movement_id: string | null
          notes: string | null
          payment_method: string
          receivable_id: string
          settlement_date: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          destination_treasury?: string
          id?: string
          lab_movement_id?: string | null
          notes?: string | null
          payment_method?: string
          receivable_id: string
          settlement_date?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          destination_treasury?: string
          id?: string
          lab_movement_id?: string | null
          notes?: string | null
          payment_method?: string
          receivable_id?: string
          settlement_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_treasury_external_receivable_settlemen_lab_movement_id_fkey"
            columns: ["lab_movement_id"]
            isOneToOne: false
            referencedRelation: "lab_treasury_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_treasury_external_receivable_settlemen_lab_movement_id_fkey"
            columns: ["lab_movement_id"]
            isOneToOne: false
            referencedRelation: "v_lab_treasury_potential_duplicates"
            referencedColumns: ["duplicate_id"]
          },
          {
            foreignKeyName: "lab_treasury_external_receivable_settlemen_lab_movement_id_fkey"
            columns: ["lab_movement_id"]
            isOneToOne: false
            referencedRelation: "v_lab_treasury_potential_duplicates"
            referencedColumns: ["first_id"]
          },
          {
            foreignKeyName: "lab_treasury_external_receivable_settlements_receivable_id_fkey"
            columns: ["receivable_id"]
            isOneToOne: false
            referencedRelation: "lab_treasury_external_receivables"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_treasury_external_receivables: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          description: string
          entry_date: string
          id: string
          notes: string | null
          paid_amount: number
          party: string
          party_label: string | null
          source_id: string | null
          source_type: string | null
          status: string
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          description: string
          entry_date?: string
          id?: string
          notes?: string | null
          paid_amount?: number
          party: string
          party_label?: string | null
          source_id?: string | null
          source_type?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string
          entry_date?: string
          id?: string
          notes?: string | null
          paid_amount?: number
          party?: string
          party_label?: string | null
          source_id?: string | null
          source_type?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      lab_treasury_historical_receivable_items: {
        Row: {
          amount: number
          created_at: string
          description: string
          entry_date: string
          id: string
          receivable_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          description: string
          entry_date: string
          id?: string
          receivable_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string
          entry_date?: string
          id?: string
          receivable_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_treasury_historical_receivable_items_receivable_id_fkey"
            columns: ["receivable_id"]
            isOneToOne: false
            referencedRelation: "lab_treasury_historical_receivables"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_treasury_historical_receivable_settlements: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          lab_movement_id: string | null
          note: string | null
          receivable_id: string
          settlement_date: string
          status: string
        }
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          lab_movement_id?: string | null
          note?: string | null
          receivable_id: string
          settlement_date?: string
          status?: string
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          lab_movement_id?: string | null
          note?: string | null
          receivable_id?: string
          settlement_date?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_treasury_historical_receivable_settlemen_receivable_id_fkey"
            columns: ["receivable_id"]
            isOneToOne: false
            referencedRelation: "lab_treasury_historical_receivables"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_treasury_historical_receivables: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          paid_amount: number
          status: string
          title: string
          total_amount: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          paid_amount?: number
          status?: string
          title: string
          total_amount?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          paid_amount?: number
          status?: string
          title?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
      lab_treasury_movements: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          balance_after: number | null
          batch_number: string | null
          beneficiary: string | null
          brooding_amount: number | null
          brooding_chicks_count: number | null
          brooding_days: number | null
          candle2_eggs_amount: number | null
          candle2_eggs_count: number | null
          chicks_amount: number | null
          chicks_count: number | null
          collected_amount: number | null
          created_at: string
          created_by: string | null
          customer_name: string | null
          deletion_reason: string | null
          description: string | null
          discount_amount: number
          edit_reason: string | null
          expense_category:
            | Database["public"]["Enums"]["lab_treasury_expense_category"]
            | null
          id: string
          income_category:
            | Database["public"]["Enums"]["lab_treasury_income_category"]
            | null
          invoice_total: number | null
          lais_eggs_amount: number | null
          lais_eggs_count: number | null
          movement_date: string
          movement_type: Database["public"]["Enums"]["lab_treasury_movement_type"]
          notes: string | null
          payment_method: Database["public"]["Enums"]["lab_treasury_payment_method"]
          payment_status: string | null
          receipt_url: string | null
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          remaining_amount: number | null
          source_id: string | null
          source_ref: string | null
          source_table: string | null
          status: Database["public"]["Enums"]["lab_treasury_status"]
          subtotal_amount: number | null
          unit_price: number | null
          units_count: number | null
          updated_at: string
        }
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          balance_after?: number | null
          batch_number?: string | null
          beneficiary?: string | null
          brooding_amount?: number | null
          brooding_chicks_count?: number | null
          brooding_days?: number | null
          candle2_eggs_amount?: number | null
          candle2_eggs_count?: number | null
          chicks_amount?: number | null
          chicks_count?: number | null
          collected_amount?: number | null
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          deletion_reason?: string | null
          description?: string | null
          discount_amount?: number
          edit_reason?: string | null
          expense_category?:
            | Database["public"]["Enums"]["lab_treasury_expense_category"]
            | null
          id?: string
          income_category?:
            | Database["public"]["Enums"]["lab_treasury_income_category"]
            | null
          invoice_total?: number | null
          lais_eggs_amount?: number | null
          lais_eggs_count?: number | null
          movement_date?: string
          movement_type: Database["public"]["Enums"]["lab_treasury_movement_type"]
          notes?: string | null
          payment_method: Database["public"]["Enums"]["lab_treasury_payment_method"]
          payment_status?: string | null
          receipt_url?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          remaining_amount?: number | null
          source_id?: string | null
          source_ref?: string | null
          source_table?: string | null
          status?: Database["public"]["Enums"]["lab_treasury_status"]
          subtotal_amount?: number | null
          unit_price?: number | null
          units_count?: number | null
          updated_at?: string
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          balance_after?: number | null
          batch_number?: string | null
          beneficiary?: string | null
          brooding_amount?: number | null
          brooding_chicks_count?: number | null
          brooding_days?: number | null
          candle2_eggs_amount?: number | null
          candle2_eggs_count?: number | null
          chicks_amount?: number | null
          chicks_count?: number | null
          collected_amount?: number | null
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          deletion_reason?: string | null
          description?: string | null
          discount_amount?: number
          edit_reason?: string | null
          expense_category?:
            | Database["public"]["Enums"]["lab_treasury_expense_category"]
            | null
          id?: string
          income_category?:
            | Database["public"]["Enums"]["lab_treasury_income_category"]
            | null
          invoice_total?: number | null
          lais_eggs_amount?: number | null
          lais_eggs_count?: number | null
          movement_date?: string
          movement_type?: Database["public"]["Enums"]["lab_treasury_movement_type"]
          notes?: string | null
          payment_method?: Database["public"]["Enums"]["lab_treasury_payment_method"]
          payment_status?: string | null
          receipt_url?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          remaining_amount?: number | null
          source_id?: string | null
          source_ref?: string | null
          source_table?: string | null
          status?: Database["public"]["Enums"]["lab_treasury_status"]
          subtotal_amount?: number | null
          unit_price?: number | null
          units_count?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      lab_treasury_opening_balances: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          balance_date: string
          bank_transfer_amount: number
          cash_amount: number
          created_at: string
          created_by: string | null
          id: string
          instapay_amount: number
          notes: string | null
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          status: Database["public"]["Enums"]["lab_treasury_status"]
          total_amount: number | null
          updated_at: string
          vodafone_cash_amount: number
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          balance_date: string
          bank_transfer_amount?: number
          cash_amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          instapay_amount?: number
          notes?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["lab_treasury_status"]
          total_amount?: number | null
          updated_at?: string
          vodafone_cash_amount?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          balance_date?: string
          bank_transfer_amount?: number
          cash_amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          instapay_amount?: number
          notes?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["lab_treasury_status"]
          total_amount?: number | null
          updated_at?: string
          vodafone_cash_amount?: number
        }
        Relationships: []
      }
      lab_treasury_to_custody_transfers: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          custody_keeper_id: string
          id: string
          lab_movement_id: string
          main_txn_id: string | null
          notes: string | null
          payment_method: string
          received_at: string | null
          received_by: string | null
          status: string
          transfer_date: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          custody_keeper_id: string
          id?: string
          lab_movement_id: string
          main_txn_id?: string | null
          notes?: string | null
          payment_method?: string
          received_at?: string | null
          received_by?: string | null
          status?: string
          transfer_date?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          custody_keeper_id?: string
          id?: string
          lab_movement_id?: string
          main_txn_id?: string | null
          notes?: string | null
          payment_method?: string
          received_at?: string | null
          received_by?: string | null
          status?: string
          transfer_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_treasury_to_custody_transfers_lab_movement_id_fkey"
            columns: ["lab_movement_id"]
            isOneToOne: true
            referencedRelation: "lab_treasury_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_treasury_to_custody_transfers_lab_movement_id_fkey"
            columns: ["lab_movement_id"]
            isOneToOne: true
            referencedRelation: "v_lab_treasury_potential_duplicates"
            referencedColumns: ["duplicate_id"]
          },
          {
            foreignKeyName: "lab_treasury_to_custody_transfers_lab_movement_id_fkey"
            columns: ["lab_movement_id"]
            isOneToOne: true
            referencedRelation: "v_lab_treasury_potential_duplicates"
            referencedColumns: ["first_id"]
          },
          {
            foreignKeyName: "lab_treasury_to_custody_transfers_main_txn_id_fkey"
            columns: ["main_txn_id"]
            isOneToOne: false
            referencedRelation: "main_treasury_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_doc_close_audit: {
        Row: {
          closed_at: string
          closed_by: string | null
          doc_id: string
          doc_type: string
          id: string
          previous_status: string | null
          reason: string
        }
        Insert: {
          closed_at?: string
          closed_by?: string | null
          doc_id: string
          doc_type: string
          id?: string
          previous_status?: string | null
          reason: string
        }
        Update: {
          closed_at?: string
          closed_by?: string | null
          doc_id?: string
          doc_type?: string
          id?: string
          previous_status?: string | null
          reason?: string
        }
        Relationships: []
      }
      main_treasury_accounts: {
        Row: {
          account_number: string | null
          account_type: string
          bank_name: string | null
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          opening_balance: number
          opening_date: string
          updated_at: string
        }
        Insert: {
          account_number?: string | null
          account_type: string
          bank_name?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          opening_balance?: number
          opening_date?: string
          updated_at?: string
        }
        Update: {
          account_number?: string | null
          account_type?: string
          bank_name?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          opening_balance?: number
          opening_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      main_treasury_approval_rules: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          max_amount: number | null
          min_amount: number
          requires_approval: boolean
          requires_dual_approval: boolean
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          max_amount?: number | null
          min_amount: number
          requires_approval?: boolean
          requires_dual_approval?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          max_amount?: number | null
          min_amount?: number
          requires_approval?: boolean
          requires_dual_approval?: boolean
        }
        Relationships: []
      }
      main_treasury_audit_log: {
        Row: {
          action: string
          details: Json | null
          id: string
          new_status: string | null
          old_status: string | null
          performed_at: string
          performed_by: string
          txn_id: string | null
        }
        Insert: {
          action: string
          details?: Json | null
          id?: string
          new_status?: string | null
          old_status?: string | null
          performed_at?: string
          performed_by: string
          txn_id?: string | null
        }
        Update: {
          action?: string
          details?: Json | null
          id?: string
          new_status?: string | null
          old_status?: string | null
          performed_at?: string
          performed_by?: string
          txn_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "main_treasury_audit_log_txn_id_fkey"
            columns: ["txn_id"]
            isOneToOne: false
            referencedRelation: "main_treasury_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      main_treasury_bank_categories: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          label: string
          notes: string | null
          requires_attachment: boolean
          sort_order: number
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          label: string
          notes?: string | null
          requires_attachment?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          label?: string
          notes?: string | null
          requires_attachment?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      main_treasury_expense_categories: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          label: string
          sort_order: number
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          label: string
          sort_order?: number
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          sort_order?: number
        }
        Relationships: []
      }
      main_treasury_to_custody_transfers: {
        Row: {
          amount: number
          created_at: string
          custody_keeper_id: string
          id: string
          main_txn_id: string
          notes: string | null
          received_at: string | null
          received_by: string | null
          status: string
          transfer_date: string
        }
        Insert: {
          amount: number
          created_at?: string
          custody_keeper_id: string
          id?: string
          main_txn_id: string
          notes?: string | null
          received_at?: string | null
          received_by?: string | null
          status?: string
          transfer_date?: string
        }
        Update: {
          amount?: number
          created_at?: string
          custody_keeper_id?: string
          id?: string
          main_txn_id?: string
          notes?: string | null
          received_at?: string | null
          received_by?: string | null
          status?: string
          transfer_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "main_treasury_to_custody_transfers_main_txn_id_fkey"
            columns: ["main_txn_id"]
            isOneToOne: false
            referencedRelation: "main_treasury_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      main_treasury_transactions: {
        Row: {
          account_id: string
          amount: number
          approver_1_at: string | null
          approver_1_id: string | null
          approver_2_at: string | null
          approver_2_id: string | null
          attachment_change_reason: string | null
          attachment_mime: string | null
          attachment_name: string | null
          attachment_size: number | null
          attachment_uploaded_at: string | null
          attachment_uploaded_by: string | null
          attachment_url: string | null
          bank_account_number: string | null
          bank_category_id: string | null
          bank_depositor_by: string | null
          cash_handover_by: string | null
          category_id: string | null
          client_uuid: string | null
          counterparty: string | null
          created_at: string
          created_by: string
          deposit_purpose: string | null
          description: string
          id: string
          incoming_source: string | null
          loan_number: string | null
          payment_method: string | null
          posted_at: string | null
          reference_no: string | null
          rejection_reason: string | null
          requires_dual_approval: boolean
          reversed_by_txn_id: string | null
          status: string
          transfer_group_id: string | null
          txn_date: string
          txn_type: string
          updated_at: string
        }
        Insert: {
          account_id: string
          amount: number
          approver_1_at?: string | null
          approver_1_id?: string | null
          approver_2_at?: string | null
          approver_2_id?: string | null
          attachment_change_reason?: string | null
          attachment_mime?: string | null
          attachment_name?: string | null
          attachment_size?: number | null
          attachment_uploaded_at?: string | null
          attachment_uploaded_by?: string | null
          attachment_url?: string | null
          bank_account_number?: string | null
          bank_category_id?: string | null
          bank_depositor_by?: string | null
          cash_handover_by?: string | null
          category_id?: string | null
          client_uuid?: string | null
          counterparty?: string | null
          created_at?: string
          created_by: string
          deposit_purpose?: string | null
          description: string
          id?: string
          incoming_source?: string | null
          loan_number?: string | null
          payment_method?: string | null
          posted_at?: string | null
          reference_no?: string | null
          rejection_reason?: string | null
          requires_dual_approval?: boolean
          reversed_by_txn_id?: string | null
          status?: string
          transfer_group_id?: string | null
          txn_date?: string
          txn_type: string
          updated_at?: string
        }
        Update: {
          account_id?: string
          amount?: number
          approver_1_at?: string | null
          approver_1_id?: string | null
          approver_2_at?: string | null
          approver_2_id?: string | null
          attachment_change_reason?: string | null
          attachment_mime?: string | null
          attachment_name?: string | null
          attachment_size?: number | null
          attachment_uploaded_at?: string | null
          attachment_uploaded_by?: string | null
          attachment_url?: string | null
          bank_account_number?: string | null
          bank_category_id?: string | null
          bank_depositor_by?: string | null
          cash_handover_by?: string | null
          category_id?: string | null
          client_uuid?: string | null
          counterparty?: string | null
          created_at?: string
          created_by?: string
          deposit_purpose?: string | null
          description?: string
          id?: string
          incoming_source?: string | null
          loan_number?: string | null
          payment_method?: string | null
          posted_at?: string | null
          reference_no?: string | null
          rejection_reason?: string | null
          requires_dual_approval?: boolean
          reversed_by_txn_id?: string | null
          status?: string
          transfer_group_id?: string | null
          txn_date?: string
          txn_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "main_treasury_transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "main_treasury_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "main_treasury_transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_main_treasury_balance"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "main_treasury_transactions_bank_category_id_fkey"
            columns: ["bank_category_id"]
            isOneToOne: false
            referencedRelation: "main_treasury_bank_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "main_treasury_transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "main_treasury_expense_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "main_treasury_transactions_reversed_by_txn_id_fkey"
            columns: ["reversed_by_txn_id"]
            isOneToOne: false
            referencedRelation: "main_treasury_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      main_warehouse_reconciliations: {
        Row: {
          adjustment_txn_id: string | null
          approved_at: string | null
          approved_by: string | null
          book_balance: number
          created_at: string
          difference: number | null
          id: string
          notes: string | null
          performed_at: string
          performed_by: string | null
          physical_cash: number
          reason: string | null
          rejection_reason: string | null
          status: string
          updated_at: string
        }
        Insert: {
          adjustment_txn_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          book_balance: number
          created_at?: string
          difference?: number | null
          id?: string
          notes?: string | null
          performed_at?: string
          performed_by?: string | null
          physical_cash: number
          reason?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          adjustment_txn_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          book_balance?: number
          created_at?: string
          difference?: number | null
          id?: string
          notes?: string | null
          performed_at?: string
          performed_by?: string | null
          physical_cash?: number
          reason?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      main_warehouse_treasury_txns: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          category: string
          courier_name: string | null
          created_at: string
          direction: string
          id: string
          main_treasury_txn_id: string | null
          notes: string | null
          performed_at: string
          performed_by: string | null
          reference: string | null
          rejection_reason: string | null
          status: string
          transfer_id: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          category: string
          courier_name?: string | null
          created_at?: string
          direction: string
          id?: string
          main_treasury_txn_id?: string | null
          notes?: string | null
          performed_at?: string
          performed_by?: string | null
          reference?: string | null
          rejection_reason?: string | null
          status?: string
          transfer_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          category?: string
          courier_name?: string | null
          created_at?: string
          direction?: string
          id?: string
          main_treasury_txn_id?: string | null
          notes?: string | null
          performed_at?: string
          performed_by?: string | null
          reference?: string | null
          rejection_reason?: string | null
          status?: string
          transfer_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      manager_review_audit: {
        Row: {
          action: string
          created_at: string
          id: string
          module: string | null
          new_value: Json | null
          old_value: Json | null
          performed_by: string | null
          reason: string | null
          target_id: string | null
          target_table: string | null
          task_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          id?: string
          module?: string | null
          new_value?: Json | null
          old_value?: Json | null
          performed_by?: string | null
          reason?: string | null
          target_id?: string | null
          target_table?: string | null
          task_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          module?: string | null
          new_value?: Json | null
          old_value?: Json | null
          performed_by?: string | null
          reason?: string | null
          target_id?: string | null
          target_table?: string | null
          task_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "manager_review_audit_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "data_quality_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      manufacturing_status: {
        Row: {
          created_at: string
          product_id: string
          status: string
          updated_at: string
          updated_by: string | null
          updated_by_name: string | null
        }
        Insert: {
          created_at?: string
          product_id: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          updated_by_name?: string | null
        }
        Update: {
          created_at?: string
          product_id?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          updated_by_name?: string | null
        }
        Relationships: []
      }
      meat_factory_approval_audit: {
        Row: {
          attempted_at: string
          attempted_by: string | null
          batch_id: string
          batch_number: string | null
          error_message: string | null
          id: string
          impact: Json | null
          materials_cost: number | null
          outcome: string
          planned_qty: number | null
          product_code: string | null
          product_name_ar: string | null
          scale: number | null
          shortages: Json | null
        }
        Insert: {
          attempted_at?: string
          attempted_by?: string | null
          batch_id: string
          batch_number?: string | null
          error_message?: string | null
          id?: string
          impact?: Json | null
          materials_cost?: number | null
          outcome: string
          planned_qty?: number | null
          product_code?: string | null
          product_name_ar?: string | null
          scale?: number | null
          shortages?: Json | null
        }
        Update: {
          attempted_at?: string
          attempted_by?: string | null
          batch_id?: string
          batch_number?: string | null
          error_message?: string | null
          id?: string
          impact?: Json | null
          materials_cost?: number | null
          outcome?: string
          planned_qty?: number | null
          product_code?: string | null
          product_name_ar?: string | null
          scale?: number | null
          shortages?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_approval_audit_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_factory_audit_log: {
        Row: {
          action: string
          id: string
          new_value: Json | null
          old_value: Json | null
          performed_at: string
          performed_by: string | null
          row_id: string | null
          table_name: string
        }
        Insert: {
          action: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          performed_at?: string
          performed_by?: string | null
          row_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          performed_at?: string
          performed_by?: string | null
          row_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      meat_factory_batch_consumption: {
        Row: {
          actual_qty: number | null
          batch_id: string
          created_at: string
          created_by: string | null
          id: string
          inventory_item_id: string | null
          line_total: number
          line_type: string
          material_code: string
          material_name_ar: string | null
          posted_movement_id: string | null
          quantity: number
          source: string | null
          unit: string
          unit_cost: number
          updated_at: string
          updated_by: string | null
          warehouse_id: string | null
        }
        Insert: {
          actual_qty?: number | null
          batch_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          inventory_item_id?: string | null
          line_total?: number
          line_type?: string
          material_code: string
          material_name_ar?: string | null
          posted_movement_id?: string | null
          quantity: number
          source?: string | null
          unit: string
          unit_cost?: number
          updated_at?: string
          updated_by?: string | null
          warehouse_id?: string | null
        }
        Update: {
          actual_qty?: number | null
          batch_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          inventory_item_id?: string | null
          line_total?: number
          line_type?: string
          material_code?: string
          material_name_ar?: string | null
          posted_movement_id?: string | null
          quantity?: number
          source?: string | null
          unit?: string
          unit_cost?: number
          updated_at?: string
          updated_by?: string | null
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_batch_consumption_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_factory_batch_packaging: {
        Row: {
          actual_qty: number | null
          batch_id: string
          created_at: string
          created_by: string | null
          id: string
          inventory_item_id: string | null
          line_total: number | null
          line_type: string
          packaging_material_id: string | null
          packaging_name_ar: string
          posted_movement_id: string | null
          quantity: number
          source: string | null
          unit: string
          unit_cost: number
          updated_at: string
          updated_by: string | null
          warehouse_id: string | null
        }
        Insert: {
          actual_qty?: number | null
          batch_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          inventory_item_id?: string | null
          line_total?: number | null
          line_type?: string
          packaging_material_id?: string | null
          packaging_name_ar: string
          posted_movement_id?: string | null
          quantity?: number
          source?: string | null
          unit?: string
          unit_cost?: number
          updated_at?: string
          updated_by?: string | null
          warehouse_id?: string | null
        }
        Update: {
          actual_qty?: number | null
          batch_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          inventory_item_id?: string | null
          line_total?: number | null
          line_type?: string
          packaging_material_id?: string | null
          packaging_name_ar?: string
          posted_movement_id?: string | null
          quantity?: number
          source?: string | null
          unit?: string
          unit_cost?: number
          updated_at?: string
          updated_by?: string | null
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_batch_packaging_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_factory_batch_packaging_packaging_material_id_fkey"
            columns: ["packaging_material_id"]
            isOneToOne: false
            referencedRelation: "packaging_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_factory_batches: {
        Row: {
          actual_qty: number | null
          approved_at: string | null
          approved_by: string | null
          approved_output_qty: number | null
          batch_number: string
          bom_version: number | null
          byproduct_value: number
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          closed_at: string | null
          closed_by: string | null
          completed_at: string | null
          cost_approval_notes: string | null
          cost_approved_at: string | null
          cost_approved_by: string | null
          cost_per_unit: number | null
          created_at: string
          created_by: string | null
          expiry_date: string | null
          finished_inventory_item_id: string | null
          id: string
          labor_cost: number
          materials_cost: number
          notes: string | null
          other_expenses: number
          override_negative: boolean
          override_reason: string | null
          packaging_cost: number
          planned_qty: number
          planned_total_cost: number | null
          posted_at: string | null
          posted_to_inventory: boolean
          posted_warehouse_id: string | null
          product_code: string
          product_name_ar: string | null
          production_date: string
          quality_notes: string | null
          quality_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          service_cost: number
          source_invoice_no: number | null
          started_at: string | null
          status: string
          target_warehouse_id: string | null
          total_cost: number
          unit: string
          unit_cost: number | null
          updated_at: string
          waste_cost: number
          waste_qty: number
        }
        Insert: {
          actual_qty?: number | null
          approved_at?: string | null
          approved_by?: string | null
          approved_output_qty?: number | null
          batch_number: string
          bom_version?: number | null
          byproduct_value?: number
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          closed_at?: string | null
          closed_by?: string | null
          completed_at?: string | null
          cost_approval_notes?: string | null
          cost_approved_at?: string | null
          cost_approved_by?: string | null
          cost_per_unit?: number | null
          created_at?: string
          created_by?: string | null
          expiry_date?: string | null
          finished_inventory_item_id?: string | null
          id?: string
          labor_cost?: number
          materials_cost?: number
          notes?: string | null
          other_expenses?: number
          override_negative?: boolean
          override_reason?: string | null
          packaging_cost?: number
          planned_qty?: number
          planned_total_cost?: number | null
          posted_at?: string | null
          posted_to_inventory?: boolean
          posted_warehouse_id?: string | null
          product_code: string
          product_name_ar?: string | null
          production_date?: string
          quality_notes?: string | null
          quality_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          service_cost?: number
          source_invoice_no?: number | null
          started_at?: string | null
          status?: string
          target_warehouse_id?: string | null
          total_cost?: number
          unit?: string
          unit_cost?: number | null
          updated_at?: string
          waste_cost?: number
          waste_qty?: number
        }
        Update: {
          actual_qty?: number | null
          approved_at?: string | null
          approved_by?: string | null
          approved_output_qty?: number | null
          batch_number?: string
          bom_version?: number | null
          byproduct_value?: number
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          closed_at?: string | null
          closed_by?: string | null
          completed_at?: string | null
          cost_approval_notes?: string | null
          cost_approved_at?: string | null
          cost_approved_by?: string | null
          cost_per_unit?: number | null
          created_at?: string
          created_by?: string | null
          expiry_date?: string | null
          finished_inventory_item_id?: string | null
          id?: string
          labor_cost?: number
          materials_cost?: number
          notes?: string | null
          other_expenses?: number
          override_negative?: boolean
          override_reason?: string | null
          packaging_cost?: number
          planned_qty?: number
          planned_total_cost?: number | null
          posted_at?: string | null
          posted_to_inventory?: boolean
          posted_warehouse_id?: string | null
          product_code?: string
          product_name_ar?: string | null
          production_date?: string
          quality_notes?: string | null
          quality_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          service_cost?: number
          source_invoice_no?: number | null
          started_at?: string | null
          status?: string
          target_warehouse_id?: string | null
          total_cost?: number
          unit?: string
          unit_cost?: number | null
          updated_at?: string
          waste_cost?: number
          waste_qty?: number
        }
        Relationships: []
      }
      meat_factory_carryover_dough: {
        Row: {
          created_at: string
          created_by: string | null
          created_by_name: string | null
          damaged_at: string | null
          damaged_by: string | null
          damaged_by_name: string | null
          damaged_reason: string | null
          id: string
          notes: string | null
          original_qty_kg: number
          production_date: string
          remaining_qty_kg: number
          source_invoice_id: string | null
          source_invoice_no: string | null
          source_product_name: string
          status: string
          total_value: number | null
          unit_cost: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          damaged_at?: string | null
          damaged_by?: string | null
          damaged_by_name?: string | null
          damaged_reason?: string | null
          id?: string
          notes?: string | null
          original_qty_kg: number
          production_date?: string
          remaining_qty_kg: number
          source_invoice_id?: string | null
          source_invoice_no?: string | null
          source_product_name: string
          status?: string
          total_value?: number | null
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          damaged_at?: string | null
          damaged_by?: string | null
          damaged_by_name?: string | null
          damaged_reason?: string | null
          id?: string
          notes?: string | null
          original_qty_kg?: number
          production_date?: string
          remaining_qty_kg?: number
          source_invoice_id?: string | null
          source_invoice_no?: string | null
          source_product_name?: string
          status?: string
          total_value?: number | null
          unit_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_carryover_dough_source_invoice_id_fkey"
            columns: ["source_invoice_id"]
            isOneToOne: false
            referencedRelation: "meat_manufacturing_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_factory_carryover_dough_usage: {
        Row: {
          carryover_id: string
          created_at: string
          id: string
          notes: string | null
          unit_cost_at_use: number
          used_by: string | null
          used_by_name: string | null
          used_in_invoice_id: string | null
          used_in_invoice_no: string | null
          used_qty_kg: number
        }
        Insert: {
          carryover_id: string
          created_at?: string
          id?: string
          notes?: string | null
          unit_cost_at_use?: number
          used_by?: string | null
          used_by_name?: string | null
          used_in_invoice_id?: string | null
          used_in_invoice_no?: string | null
          used_qty_kg: number
        }
        Update: {
          carryover_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          unit_cost_at_use?: number
          used_by?: string | null
          used_by_name?: string | null
          used_in_invoice_id?: string | null
          used_in_invoice_no?: string | null
          used_qty_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_carryover_dough_usage_carryover_id_fkey"
            columns: ["carryover_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_carryover_dough"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_factory_carryover_dough_usage_used_in_invoice_id_fkey"
            columns: ["used_in_invoice_id"]
            isOneToOne: false
            referencedRelation: "meat_manufacturing_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_factory_finished_items: {
        Row: {
          avg_cost: number
          created_at: string
          current_stock: number
          id: string
          low_stock_threshold: number
          name: string
          notes: string | null
          sale_price: number
          unit: string
          updated_at: string
        }
        Insert: {
          avg_cost?: number
          created_at?: string
          current_stock?: number
          id?: string
          low_stock_threshold?: number
          name: string
          notes?: string | null
          sale_price?: number
          unit?: string
          updated_at?: string
        }
        Update: {
          avg_cost?: number
          created_at?: string
          current_stock?: number
          id?: string
          low_stock_threshold?: number
          name?: string
          notes?: string | null
          sale_price?: number
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      meat_factory_inventory_moves: {
        Row: {
          created_at: string
          created_by: string | null
          direction: string
          id: string
          item_id: string
          item_kind: string
          item_name: string
          ledger_keyed: boolean
          quantity: number
          reason: string
          ref_id: string | null
          ref_table: string | null
          stock_after: number | null
          stock_before: number | null
          unit_cost: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          direction: string
          id?: string
          item_id: string
          item_kind: string
          item_name: string
          ledger_keyed?: boolean
          quantity: number
          reason: string
          ref_id?: string | null
          ref_table?: string | null
          stock_after?: number | null
          stock_before?: number | null
          unit_cost?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          direction?: string
          id?: string
          item_id?: string
          item_kind?: string
          item_name?: string
          ledger_keyed?: boolean
          quantity?: number
          reason?: string
          ref_id?: string | null
          ref_table?: string | null
          stock_after?: number | null
          stock_before?: number | null
          unit_cost?: number
        }
        Relationships: []
      }
      meat_factory_invoices: {
        Row: {
          created_at: string
          id: string
          import_run_id: string | null
          input_total: number | null
          invoice_date: string | null
          invoice_no: number
          labor_total: number | null
          notes: string | null
          output_qty: number | null
          output_total: number | null
          output_unit: string | null
          product_code: string | null
          product_name_ar: string | null
          source_document: string | null
          unit_cost: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          import_run_id?: string | null
          input_total?: number | null
          invoice_date?: string | null
          invoice_no: number
          labor_total?: number | null
          notes?: string | null
          output_qty?: number | null
          output_total?: number | null
          output_unit?: string | null
          product_code?: string | null
          product_name_ar?: string | null
          source_document?: string | null
          unit_cost?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          import_run_id?: string | null
          input_total?: number | null
          invoice_date?: string | null
          invoice_no?: number
          labor_total?: number | null
          notes?: string | null
          output_qty?: number | null
          output_total?: number | null
          output_unit?: string | null
          product_code?: string | null
          product_name_ar?: string | null
          source_document?: string | null
          unit_cost?: number | null
        }
        Relationships: []
      }
      meat_factory_manufacturing: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          finished_item_id: string
          finished_item_name: string
          id: string
          invoice_number: string
          mfg_date: string
          notes: string | null
          produced_qty: number
          status: string
          total_cost: number
          unit_cost: number
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          finished_item_id: string
          finished_item_name: string
          id?: string
          invoice_number?: string
          mfg_date?: string
          notes?: string | null
          produced_qty: number
          status?: string
          total_cost?: number
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          finished_item_id?: string
          finished_item_name?: string
          id?: string
          invoice_number?: string
          mfg_date?: string
          notes?: string | null
          produced_qty?: number
          status?: string
          total_cost?: number
          unit_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_manufacturing_finished_item_id_fkey"
            columns: ["finished_item_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_finished_items"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_factory_manufacturing_lines: {
        Row: {
          created_at: string
          id: string
          line_total: number
          manufacturing_id: string
          quantity: number
          raw_item_id: string
          raw_item_name: string
          unit_cost: number
        }
        Insert: {
          created_at?: string
          id?: string
          line_total?: number
          manufacturing_id: string
          quantity: number
          raw_item_id: string
          raw_item_name: string
          unit_cost?: number
        }
        Update: {
          created_at?: string
          id?: string
          line_total?: number
          manufacturing_id?: string
          quantity?: number
          raw_item_id?: string
          raw_item_name?: string
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_manufacturing_lines_manufacturing_id_fkey"
            columns: ["manufacturing_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_manufacturing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_factory_manufacturing_lines_raw_item_id_fkey"
            columns: ["raw_item_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_raw_items"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_factory_manufacturing_packaging_lines: {
        Row: {
          created_at: string
          id: string
          line_total: number
          manufacturing_id: string
          packaging_id: string
          packaging_name: string
          quantity: number
          unit_cost: number
        }
        Insert: {
          created_at?: string
          id?: string
          line_total?: number
          manufacturing_id: string
          packaging_id: string
          packaging_name: string
          quantity: number
          unit_cost?: number
        }
        Update: {
          created_at?: string
          id?: string
          line_total?: number
          manufacturing_id?: string
          packaging_id?: string
          packaging_name?: string
          quantity?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_manufacturing_packaging_line_manufacturing_id_fkey"
            columns: ["manufacturing_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_manufacturing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_factory_manufacturing_packaging_lines_packaging_id_fkey"
            columns: ["packaging_id"]
            isOneToOne: false
            referencedRelation: "packaging_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_factory_products: {
        Row: {
          barcode: string | null
          base_cost_unit: string | null
          cost_per_base_unit: number | null
          cost_price: number | null
          cost_status: string | null
          created_at: string
          current_stock: number
          functional_name_ar: string | null
          functional_name_en: string | null
          id: string
          inventory_item_id: string | null
          is_active: boolean
          latest_unit_cost: number
          name_ar: string
          name_en: string | null
          notes: string | null
          package_qty: number
          package_unit: string
          product_code: string | null
          sale_price: number | null
          source_date: string | null
          source_document: string | null
          source_document_no: number | null
          updated_at: string
        }
        Insert: {
          barcode?: string | null
          base_cost_unit?: string | null
          cost_per_base_unit?: number | null
          cost_price?: number | null
          cost_status?: string | null
          created_at?: string
          current_stock?: number
          functional_name_ar?: string | null
          functional_name_en?: string | null
          id?: string
          inventory_item_id?: string | null
          is_active?: boolean
          latest_unit_cost?: number
          name_ar: string
          name_en?: string | null
          notes?: string | null
          package_qty?: number
          package_unit?: string
          product_code?: string | null
          sale_price?: number | null
          source_date?: string | null
          source_document?: string | null
          source_document_no?: number | null
          updated_at?: string
        }
        Update: {
          barcode?: string | null
          base_cost_unit?: string | null
          cost_per_base_unit?: number | null
          cost_price?: number | null
          cost_status?: string | null
          created_at?: string
          current_stock?: number
          functional_name_ar?: string | null
          functional_name_en?: string | null
          id?: string
          inventory_item_id?: string | null
          is_active?: boolean
          latest_unit_cost?: number
          name_ar?: string
          name_en?: string | null
          notes?: string | null
          package_qty?: number
          package_unit?: string
          product_code?: string | null
          sale_price?: number | null
          source_date?: string | null
          source_document?: string | null
          source_document_no?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_products_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_factory_products_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_factory_products_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_factory_products_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_factory_products_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
        ]
      }
      meat_factory_purchase_lines: {
        Row: {
          created_at: string
          expiry_date: string | null
          id: string
          kind: string
          line_total: number
          notes: string | null
          purchase_id: string
          quantity: number
          raw_item_id: string
          raw_item_name: string
          unit: string | null
          unit_price: number
        }
        Insert: {
          created_at?: string
          expiry_date?: string | null
          id?: string
          kind?: string
          line_total?: number
          notes?: string | null
          purchase_id: string
          quantity: number
          raw_item_id: string
          raw_item_name: string
          unit?: string | null
          unit_price: number
        }
        Update: {
          created_at?: string
          expiry_date?: string | null
          id?: string
          kind?: string
          line_total?: number
          notes?: string | null
          purchase_id?: string
          quantity?: number
          raw_item_id?: string
          raw_item_name?: string
          unit?: string | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_purchase_lines_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_factory_purchase_lines_raw_item_id_fkey"
            columns: ["raw_item_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_raw_items"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_factory_purchases: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          attachment_url: string | null
          created_at: string
          created_by: string | null
          id: string
          invoice_no: string | null
          invoice_type: string
          main_treasury_txn_id: string | null
          notes: string | null
          payment_method: string
          purchase_date: string
          purchase_invoice_uuid: string
          receipt_no: string | null
          status: string
          supplier: string | null
          total_amount: number
          treasury_txn_id: string | null
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          attachment_url?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_no?: string | null
          invoice_type?: string
          main_treasury_txn_id?: string | null
          notes?: string | null
          payment_method?: string
          purchase_date?: string
          purchase_invoice_uuid?: string
          receipt_no?: string | null
          status?: string
          supplier?: string | null
          total_amount?: number
          treasury_txn_id?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          attachment_url?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_no?: string | null
          invoice_type?: string
          main_treasury_txn_id?: string | null
          notes?: string | null
          payment_method?: string
          purchase_date?: string
          purchase_invoice_uuid?: string
          receipt_no?: string | null
          status?: string
          supplier?: string | null
          total_amount?: number
          treasury_txn_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_purchases_main_treasury_txn_id_fkey"
            columns: ["main_treasury_txn_id"]
            isOneToOne: false
            referencedRelation: "main_treasury_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_factory_quality_log: {
        Row: {
          actual_qty: number | null
          batch_id: string
          changed_at: string
          changed_by: string | null
          from_status: string | null
          id: string
          notes: string | null
          to_status: string
        }
        Insert: {
          actual_qty?: number | null
          batch_id: string
          changed_at?: string
          changed_by?: string | null
          from_status?: string | null
          id?: string
          notes?: string | null
          to_status: string
        }
        Update: {
          actual_qty?: number | null
          batch_id?: string
          changed_at?: string
          changed_by?: string | null
          from_status?: string | null
          id?: string
          notes?: string | null
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_quality_log_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_factory_raw_items: {
        Row: {
          avg_cost: number
          code: string | null
          created_at: string
          current_stock: number
          id: string
          is_active: boolean
          kind: string
          low_stock_threshold: number
          name: string
          notes: string | null
          unit: string
          updated_at: string
        }
        Insert: {
          avg_cost?: number
          code?: string | null
          created_at?: string
          current_stock?: number
          id?: string
          is_active?: boolean
          kind?: string
          low_stock_threshold?: number
          name: string
          notes?: string | null
          unit?: string
          updated_at?: string
        }
        Update: {
          avg_cost?: number
          code?: string | null
          created_at?: string
          current_stock?: number
          id?: string
          is_active?: boolean
          kind?: string
          low_stock_threshold?: number
          name?: string
          notes?: string | null
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      meat_factory_raw_materials: {
        Row: {
          avg_unit_cost: number
          category: string
          created_at: string
          default_unit: string
          id: string
          inventory_item_id: string | null
          is_active: boolean
          low_stock_threshold: number
          material_code: string
          name_ar: string
          notes: string | null
          stock: number
          updated_at: string
        }
        Insert: {
          avg_unit_cost?: number
          category?: string
          created_at?: string
          default_unit?: string
          id?: string
          inventory_item_id?: string | null
          is_active?: boolean
          low_stock_threshold?: number
          material_code: string
          name_ar: string
          notes?: string | null
          stock?: number
          updated_at?: string
        }
        Update: {
          avg_unit_cost?: number
          category?: string
          created_at?: string
          default_unit?: string
          id?: string
          inventory_item_id?: string | null
          is_active?: boolean
          low_stock_threshold?: number
          material_code?: string
          name_ar?: string
          notes?: string | null
          stock?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_raw_materials_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_factory_raw_materials_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_factory_raw_materials_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_factory_raw_materials_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_factory_raw_materials_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
        ]
      }
      meat_factory_recipes: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          id: string
          import_run_id: string | null
          invoice_date: string | null
          invoice_no: number | null
          labor_total_if_output: number | null
          line_total: number | null
          line_type: string
          material_code: string | null
          material_name_ar: string | null
          notes: string | null
          product_code: string
          product_name_ar: string | null
          quantity: number
          source_document: string | null
          unit: string
          unit_cost: number | null
          version: number
          warehouse: string | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          import_run_id?: string | null
          invoice_date?: string | null
          invoice_no?: number | null
          labor_total_if_output?: number | null
          line_total?: number | null
          line_type?: string
          material_code?: string | null
          material_name_ar?: string | null
          notes?: string | null
          product_code: string
          product_name_ar?: string | null
          quantity: number
          source_document?: string | null
          unit: string
          unit_cost?: number | null
          version?: number
          warehouse?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          import_run_id?: string | null
          invoice_date?: string | null
          invoice_no?: number | null
          labor_total_if_output?: number | null
          line_total?: number | null
          line_type?: string
          material_code?: string | null
          material_name_ar?: string | null
          notes?: string | null
          product_code?: string
          product_name_ar?: string | null
          quantity?: number
          source_document?: string | null
          unit?: string
          unit_cost?: number | null
          version?: number
          warehouse?: string | null
        }
        Relationships: []
      }
      meat_factory_sales: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          customer: string | null
          id: string
          invoice_number: string
          notes: string | null
          payment_method: string
          sale_date: string
          status: string
          total_amount: number
          treasury_txn_id: string | null
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          customer?: string | null
          id?: string
          invoice_number?: string
          notes?: string | null
          payment_method?: string
          sale_date?: string
          status?: string
          total_amount?: number
          treasury_txn_id?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          customer?: string | null
          id?: string
          invoice_number?: string
          notes?: string | null
          payment_method?: string
          sale_date?: string
          status?: string
          total_amount?: number
          treasury_txn_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      meat_factory_sales_lines: {
        Row: {
          created_at: string
          finished_item_id: string
          finished_item_name: string
          id: string
          line_total: number
          quantity: number
          sale_id: string
          unit_cost_snapshot: number
          unit_price: number
        }
        Insert: {
          created_at?: string
          finished_item_id: string
          finished_item_name: string
          id?: string
          line_total?: number
          quantity: number
          sale_id: string
          unit_cost_snapshot?: number
          unit_price: number
        }
        Update: {
          created_at?: string
          finished_item_id?: string
          finished_item_name?: string
          id?: string
          line_total?: number
          quantity?: number
          sale_id?: string
          unit_cost_snapshot?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_sales_lines_finished_item_id_fkey"
            columns: ["finished_item_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_finished_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_factory_sales_lines_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_sales"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_factory_sales_return_lines: {
        Row: {
          created_at: string
          finished_item_id: string
          finished_item_name: string
          id: string
          line_total: number
          quantity: number
          return_id: string
          unit_price: number
        }
        Insert: {
          created_at?: string
          finished_item_id: string
          finished_item_name: string
          id?: string
          line_total?: number
          quantity: number
          return_id: string
          unit_price: number
        }
        Update: {
          created_at?: string
          finished_item_id?: string
          finished_item_name?: string
          id?: string
          line_total?: number
          quantity?: number
          return_id?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_sales_return_lines_finished_item_id_fkey"
            columns: ["finished_item_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_finished_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_factory_sales_return_lines_return_id_fkey"
            columns: ["return_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_sales_returns"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_factory_sales_returns: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cash_transaction_id: string | null
          created_at: string
          created_by: string | null
          customer: string | null
          id: string
          notes: string | null
          original_sale_id: string | null
          reason: string | null
          return_date: string
          return_number: string
          status: string
          stock_movement_id: string | null
          total_amount: number
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cash_transaction_id?: string | null
          created_at?: string
          created_by?: string | null
          customer?: string | null
          id?: string
          notes?: string | null
          original_sale_id?: string | null
          reason?: string | null
          return_date?: string
          return_number?: string
          status?: string
          stock_movement_id?: string | null
          total_amount?: number
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cash_transaction_id?: string | null
          created_at?: string
          created_by?: string | null
          customer?: string | null
          id?: string
          notes?: string | null
          original_sale_id?: string | null
          reason?: string | null
          return_date?: string
          return_number?: string
          status?: string
          stock_movement_id?: string | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_sales_returns_original_sale_id_fkey"
            columns: ["original_sale_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_sales"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_factory_stocktaking: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          item_kind: string
          notes: string | null
          status: string
          taken_date: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          item_kind: string
          notes?: string | null
          status?: string
          taken_date?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          item_kind?: string
          notes?: string | null
          status?: string
          taken_date?: string
        }
        Relationships: []
      }
      meat_factory_stocktaking_lines: {
        Row: {
          actual_qty: number
          created_at: string
          diff_qty: number
          diff_value: number
          id: string
          item_id: string
          item_name: string
          reason: string | null
          stocktake_id: string
          system_qty: number
        }
        Insert: {
          actual_qty: number
          created_at?: string
          diff_qty: number
          diff_value?: number
          id?: string
          item_id: string
          item_name: string
          reason?: string | null
          stocktake_id: string
          system_qty: number
        }
        Update: {
          actual_qty?: number
          created_at?: string
          diff_qty?: number
          diff_value?: number
          id?: string
          item_id?: string
          item_name?: string
          reason?: string | null
          stocktake_id?: string
          system_qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "meat_factory_stocktaking_lines_stocktake_id_fkey"
            columns: ["stocktake_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_stocktaking"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_factory_treasury_txns: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          direction: string
          id: string
          notes: string | null
          reason: string
          ref_id: string | null
          ref_table: string | null
          txn_date: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          direction: string
          id?: string
          notes?: string | null
          reason: string
          ref_id?: string | null
          ref_table?: string | null
          txn_date?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          direction?: string
          id?: string
          notes?: string | null
          reason?: string
          ref_id?: string | null
          ref_table?: string | null
          txn_date?: string
        }
        Relationships: []
      }
      meat_finished_inventory: {
        Row: {
          avg_prod_cost: number
          code: string
          created_at: string
          id: string
          is_active: boolean
          last_movement_at: string | null
          name_ar: string
          reorder_level: number
          sale_price: number
          stock: number
          unit: string
          updated_at: string
        }
        Insert: {
          avg_prod_cost?: number
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_movement_at?: string | null
          name_ar: string
          reorder_level?: number
          sale_price?: number
          stock?: number
          unit?: string
          updated_at?: string
        }
        Update: {
          avg_prod_cost?: number
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_movement_at?: string | null
          name_ar?: string
          reorder_level?: number
          sale_price?: number
          stock?: number
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      meat_manufacturing_invoice_lines: {
        Row: {
          created_at: string
          id: string
          invoice_id: string
          item_id: string
          item_name: string
          kind: string
          line_total: number
          notes: string | null
          quantity: number
          stock_after: number | null
          stock_before: number | null
          unit: string
          unit_cost: number
        }
        Insert: {
          created_at?: string
          id?: string
          invoice_id: string
          item_id: string
          item_name: string
          kind?: string
          line_total?: number
          notes?: string | null
          quantity: number
          stock_after?: number | null
          stock_before?: number | null
          unit: string
          unit_cost?: number
        }
        Update: {
          created_at?: string
          id?: string
          invoice_id?: string
          item_id?: string
          item_name?: string
          kind?: string
          line_total?: number
          notes?: string | null
          quantity?: number
          stock_after?: number | null
          stock_before?: number | null
          unit?: string
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "meat_manufacturing_invoice_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "meat_manufacturing_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_manufacturing_invoice_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_raw_items"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_manufacturing_invoices: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          closed_at: string | null
          closed_by: string | null
          closed_reason: string | null
          created_at: string
          created_by: string | null
          destination_kind: string
          extra_cost: number
          factory_warehouse_id: string
          finished_item_id: string | null
          finished_qty: number
          id: string
          invoice_no: string
          legacy_transferred: boolean
          manufacturing_invoice_uuid: string
          materials_total_cost: number
          notes: string | null
          packaging_cost: number
          product_name: string
          raw_cost: number
          spice_cost: number
          status: string
          total_manufacturing_cost: number
          transfer_id: string | null
          transfer_no: string | null
          transferred_at: string | null
          transferred_by: string | null
          unit: string
          unit_cost: number | null
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          closed_at?: string | null
          closed_by?: string | null
          closed_reason?: string | null
          created_at?: string
          created_by?: string | null
          destination_kind?: string
          extra_cost?: number
          factory_warehouse_id: string
          finished_item_id?: string | null
          finished_qty: number
          id?: string
          invoice_no: string
          legacy_transferred?: boolean
          manufacturing_invoice_uuid?: string
          materials_total_cost?: number
          notes?: string | null
          packaging_cost?: number
          product_name: string
          raw_cost?: number
          spice_cost?: number
          status?: string
          total_manufacturing_cost?: number
          transfer_id?: string | null
          transfer_no?: string | null
          transferred_at?: string | null
          transferred_by?: string | null
          unit?: string
          unit_cost?: number | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          closed_at?: string | null
          closed_by?: string | null
          closed_reason?: string | null
          created_at?: string
          created_by?: string | null
          destination_kind?: string
          extra_cost?: number
          factory_warehouse_id?: string
          finished_item_id?: string | null
          finished_qty?: number
          id?: string
          invoice_no?: string
          legacy_transferred?: boolean
          manufacturing_invoice_uuid?: string
          materials_total_cost?: number
          notes?: string | null
          packaging_cost?: number
          product_name?: string
          raw_cost?: number
          spice_cost?: number
          status?: string
          total_manufacturing_cost?: number
          transfer_id?: string | null
          transfer_no?: string | null
          transferred_at?: string | null
          transferred_by?: string | null
          unit?: string
          unit_cost?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meat_manufacturing_invoices_factory_warehouse_id_fkey"
            columns: ["factory_warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "meat_manufacturing_invoices_factory_warehouse_id_fkey"
            columns: ["factory_warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_manufacturing_invoices_finished_item_id_fkey"
            columns: ["finished_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_manufacturing_invoices_finished_item_id_fkey"
            columns: ["finished_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_manufacturing_invoices_finished_item_id_fkey"
            columns: ["finished_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_manufacturing_invoices_finished_item_id_fkey"
            columns: ["finished_item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_manufacturing_invoices_finished_item_id_fkey"
            columns: ["finished_item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
          {
            foreignKeyName: "meat_manufacturing_invoices_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: false
            referencedRelation: "warehouse_transfers"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_packaging_inventory: {
        Row: {
          avg_cost: number
          code: string
          created_at: string
          id: string
          is_active: boolean
          last_movement_at: string | null
          name_ar: string
          product_type: string
          reorder_level: number
          stock: number
          unit: string
          updated_at: string
        }
        Insert: {
          avg_cost?: number
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_movement_at?: string | null
          name_ar: string
          product_type: string
          reorder_level?: number
          stock?: number
          unit?: string
          updated_at?: string
        }
        Update: {
          avg_cost?: number
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_movement_at?: string | null
          name_ar?: string
          product_type?: string
          reorder_level?: number
          stock?: number
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      meat_production_invoice_items: {
        Row: {
          id: string
          invoice_id: string
          line_cost: number
          quantity: number
          raw_material_id: string
          unit_cost: number
        }
        Insert: {
          id?: string
          invoice_id: string
          line_cost?: number
          quantity: number
          raw_material_id: string
          unit_cost?: number
        }
        Update: {
          id?: string
          invoice_id?: string
          line_cost?: number
          quantity?: number
          raw_material_id?: string
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "meat_production_invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "meat_production_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_production_invoice_items_raw_material_id_fkey"
            columns: ["raw_material_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_raw_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_production_invoices: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          prod_date: string
          prod_no: string
          product_id: string
          qty_produced: number
          total_cost: number
          transferred_to_main_qty: number
          unit_cost: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          prod_date?: string
          prod_no?: string
          product_id: string
          qty_produced: number
          total_cost?: number
          transferred_to_main_qty?: number
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          prod_date?: string
          prod_no?: string
          product_id?: string
          qty_produced?: number
          total_cost?: number
          transferred_to_main_qty?: number
          unit_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meat_production_invoices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_products"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_production_transfers: {
        Row: {
          created_at: string
          created_by: string | null
          destination_warehouse_id: string
          id: string
          invoice_id: string | null
          notes: string | null
          product_id: string
          quantity: number
          received_at: string | null
          received_by: string | null
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          status: string
          total_cost: number
          transfer_no: string
          unit_cost: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          destination_warehouse_id: string
          id?: string
          invoice_id?: string | null
          notes?: string | null
          product_id: string
          quantity: number
          received_at?: string | null
          received_by?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          status?: string
          total_cost?: number
          transfer_no?: string
          unit_cost?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          destination_warehouse_id?: string
          id?: string
          invoice_id?: string | null
          notes?: string | null
          product_id?: string
          quantity?: number
          received_at?: string | null
          received_by?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          status?: string
          total_cost?: number
          transfer_no?: string
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "meat_production_transfers_destination_warehouse_id_fkey"
            columns: ["destination_warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "meat_production_transfers_destination_warehouse_id_fkey"
            columns: ["destination_warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_production_transfers_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "meat_production_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meat_production_transfers_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_products"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_raw_inventory: {
        Row: {
          avg_cost: number
          code: string
          created_at: string
          id: string
          is_active: boolean
          last_movement_at: string | null
          name_ar: string
          notes: string | null
          reorder_level: number
          stock: number
          unit: string
          updated_at: string
        }
        Insert: {
          avg_cost?: number
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_movement_at?: string | null
          name_ar: string
          notes?: string | null
          reorder_level?: number
          stock?: number
          unit?: string
          updated_at?: string
        }
        Update: {
          avg_cost?: number
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_movement_at?: string | null
          name_ar?: string
          notes?: string | null
          reorder_level?: number
          stock?: number
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      meat_recipe_item_mappings: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          mapped_raw_item_id: string
          mapped_raw_item_name: string
          notes: string | null
          recipe_item_kind: string
          recipe_item_name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          mapped_raw_item_id: string
          mapped_raw_item_name: string
          notes?: string | null
          recipe_item_kind: string
          recipe_item_name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          mapped_raw_item_id?: string
          mapped_raw_item_name?: string
          notes?: string | null
          recipe_item_kind?: string
          recipe_item_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meat_recipe_item_mappings_mapped_raw_item_id_fkey"
            columns: ["mapped_raw_item_id"]
            isOneToOne: false
            referencedRelation: "meat_factory_raw_items"
            referencedColumns: ["id"]
          },
        ]
      }
      meat_recipe_version_status: {
        Row: {
          activated_at: string | null
          activated_by: string | null
          created_at: string
          deactivated_at: string | null
          deactivated_by: string | null
          is_active: boolean
          notes: string | null
          product_code: string
          status: string
          updated_at: string
          version: number
        }
        Insert: {
          activated_at?: string | null
          activated_by?: string | null
          created_at?: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          is_active?: boolean
          notes?: string | null
          product_code: string
          status?: string
          updated_at?: string
          version: number
        }
        Update: {
          activated_at?: string | null
          activated_by?: string | null
          created_at?: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          is_active?: boolean
          notes?: string | null
          product_code?: string
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      menu_price_changes: {
        Row: {
          category: string | null
          changed_by: string | null
          changed_by_name: string | null
          created_at: string
          id: string
          item_id: string
          item_name_ar: string
          item_name_en: string | null
          new_price: number
          notes: string | null
          old_price: number | null
          reason: string | null
          unit: string | null
        }
        Insert: {
          category?: string | null
          changed_by?: string | null
          changed_by_name?: string | null
          created_at?: string
          id?: string
          item_id: string
          item_name_ar: string
          item_name_en?: string | null
          new_price: number
          notes?: string | null
          old_price?: number | null
          reason?: string | null
          unit?: string | null
        }
        Update: {
          category?: string | null
          changed_by?: string | null
          changed_by_name?: string | null
          created_at?: string
          id?: string
          item_id?: string
          item_name_ar?: string
          item_name_en?: string | null
          new_price?: number
          notes?: string | null
          old_price?: number | null
          reason?: string | null
          unit?: string | null
        }
        Relationships: []
      }
      mf_log: {
        Row: {
          created_at: string
          created_by: string | null
          direction: string
          from_party: string | null
          id: string
          is_test: boolean
          item_id: string | null
          item_kind: string
          item_name: string | null
          linked_id: string | null
          metadata: Json | null
          movement_date: string
          movement_no: string
          movement_type: string
          notes: string | null
          qty: number | null
          ref_no: string | null
          source_id: string | null
          source_type: string | null
          status: string
          to_party: string | null
          total_value: number | null
          unit: string | null
          unit_cost: number | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          direction: string
          from_party?: string | null
          id?: string
          is_test?: boolean
          item_id?: string | null
          item_kind: string
          item_name?: string | null
          linked_id?: string | null
          metadata?: Json | null
          movement_date?: string
          movement_no?: string
          movement_type: string
          notes?: string | null
          qty?: number | null
          ref_no?: string | null
          source_id?: string | null
          source_type?: string | null
          status?: string
          to_party?: string | null
          total_value?: number | null
          unit?: string | null
          unit_cost?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          direction?: string
          from_party?: string | null
          id?: string
          is_test?: boolean
          item_id?: string | null
          item_kind?: string
          item_name?: string | null
          linked_id?: string | null
          metadata?: Json | null
          movement_date?: string
          movement_no?: string
          movement_type?: string
          notes?: string | null
          qty?: number | null
          ref_no?: string | null
          source_id?: string | null
          source_type?: string | null
          status?: string
          to_party?: string | null
          total_value?: number | null
          unit?: string | null
          unit_cost?: number | null
        }
        Relationships: []
      }
      mf_manufacturing: {
        Row: {
          created_at: string
          created_by: string | null
          extra_cost: number
          finished_id: string
          id: string
          invoice_date: string
          invoice_no: string
          is_test: boolean
          notes: string | null
          pack_cost: number
          posted_at: string | null
          posted_by: string | null
          produced_qty: number
          raw_cost: number
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          status: string
          total_cost: number
          unit_cost: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          extra_cost?: number
          finished_id: string
          id?: string
          invoice_date?: string
          invoice_no?: string
          is_test?: boolean
          notes?: string | null
          pack_cost?: number
          posted_at?: string | null
          posted_by?: string | null
          produced_qty: number
          raw_cost?: number
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          status?: string
          total_cost?: number
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          extra_cost?: number
          finished_id?: string
          id?: string
          invoice_date?: string
          invoice_no?: string
          is_test?: boolean
          notes?: string | null
          pack_cost?: number
          posted_at?: string | null
          posted_by?: string | null
          produced_qty?: number
          raw_cost?: number
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          status?: string
          total_cost?: number
          unit_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mf_manufacturing_finished_id_fkey"
            columns: ["finished_id"]
            isOneToOne: false
            referencedRelation: "meat_finished_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      mf_mfg_pack_lines: {
        Row: {
          id: string
          mfg_id: string
          pack_id: string
          qty: number
          total: number
          unit_cost: number
        }
        Insert: {
          id?: string
          mfg_id: string
          pack_id: string
          qty: number
          total?: number
          unit_cost?: number
        }
        Update: {
          id?: string
          mfg_id?: string
          pack_id?: string
          qty?: number
          total?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "mf_mfg_pack_lines_mfg_id_fkey"
            columns: ["mfg_id"]
            isOneToOne: false
            referencedRelation: "mf_manufacturing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mf_mfg_pack_lines_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "meat_packaging_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      mf_mfg_raw_lines: {
        Row: {
          id: string
          mfg_id: string
          qty: number
          raw_id: string
          total: number
          unit_cost: number
        }
        Insert: {
          id?: string
          mfg_id: string
          qty: number
          raw_id: string
          total?: number
          unit_cost?: number
        }
        Update: {
          id?: string
          mfg_id?: string
          qty?: number
          raw_id?: string
          total?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "mf_mfg_raw_lines_mfg_id_fkey"
            columns: ["mfg_id"]
            isOneToOne: false
            referencedRelation: "mf_manufacturing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mf_mfg_raw_lines_raw_id_fkey"
            columns: ["raw_id"]
            isOneToOne: false
            referencedRelation: "meat_raw_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      mf_pack_purchase_items: {
        Row: {
          created_at: string
          id: string
          pack_id: string
          purchase_id: string
          qty: number
          total: number
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          pack_id: string
          purchase_id: string
          qty: number
          total: number
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          pack_id?: string
          purchase_id?: string
          qty?: number
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "mf_pack_purchase_items_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "meat_packaging_inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mf_pack_purchase_items_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "mf_pack_purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      mf_pack_purchases: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          invoice_date: string
          invoice_no: string
          is_test: boolean
          notes: string | null
          payment_method: string
          posted_at: string | null
          posted_by: string | null
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          status: string
          supplier: string
          total_amount: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_date?: string
          invoice_no?: string
          is_test?: boolean
          notes?: string | null
          payment_method: string
          posted_at?: string | null
          posted_by?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          status?: string
          supplier: string
          total_amount?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_date?: string
          invoice_no?: string
          is_test?: boolean
          notes?: string | null
          payment_method?: string
          posted_at?: string | null
          posted_by?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          status?: string
          supplier?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
      mf_raw_purchase_items: {
        Row: {
          created_at: string
          id: string
          purchase_id: string
          qty: number
          raw_id: string
          total: number
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          purchase_id: string
          qty: number
          raw_id: string
          total: number
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          purchase_id?: string
          qty?: number
          raw_id?: string
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "mf_raw_purchase_items_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "mf_raw_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mf_raw_purchase_items_raw_id_fkey"
            columns: ["raw_id"]
            isOneToOne: false
            referencedRelation: "meat_raw_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      mf_raw_purchases: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          invoice_date: string
          invoice_no: string
          is_test: boolean
          notes: string | null
          payment_method: string
          posted_at: string | null
          posted_by: string | null
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          status: string
          supplier: string
          total_amount: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_date?: string
          invoice_no?: string
          is_test?: boolean
          notes?: string | null
          payment_method: string
          posted_at?: string | null
          posted_by?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          status?: string
          supplier: string
          total_amount?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_date?: string
          invoice_no?: string
          is_test?: boolean
          notes?: string | null
          payment_method?: string
          posted_at?: string | null
          posted_by?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          status?: string
          supplier?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
      mf_return_lines: {
        Row: {
          finished_id: string
          id: string
          qty: number
          return_id: string
          total: number
          unit_price: number
        }
        Insert: {
          finished_id: string
          id?: string
          qty: number
          return_id: string
          total?: number
          unit_price: number
        }
        Update: {
          finished_id?: string
          id?: string
          qty?: number
          return_id?: string
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "mf_return_lines_finished_id_fkey"
            columns: ["finished_id"]
            isOneToOne: false
            referencedRelation: "meat_finished_inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mf_return_lines_return_id_fkey"
            columns: ["return_id"]
            isOneToOne: false
            referencedRelation: "mf_returns"
            referencedColumns: ["id"]
          },
        ]
      }
      mf_returns: {
        Row: {
          created_at: string
          created_by: string | null
          customer: string
          id: string
          is_test: boolean
          notes: string | null
          original_sale_id: string | null
          posted_at: string | null
          posted_by: string | null
          reason: string | null
          return_date: string
          return_no: string
          status: string
          total_amount: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          customer: string
          id?: string
          is_test?: boolean
          notes?: string | null
          original_sale_id?: string | null
          posted_at?: string | null
          posted_by?: string | null
          reason?: string | null
          return_date?: string
          return_no?: string
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer?: string
          id?: string
          is_test?: boolean
          notes?: string | null
          original_sale_id?: string | null
          posted_at?: string | null
          posted_by?: string | null
          reason?: string | null
          return_date?: string
          return_no?: string
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mf_returns_original_sale_id_fkey"
            columns: ["original_sale_id"]
            isOneToOne: false
            referencedRelation: "mf_sales"
            referencedColumns: ["id"]
          },
        ]
      }
      mf_sales: {
        Row: {
          created_at: string
          created_by: string | null
          customer: string
          id: string
          invoice_date: string
          invoice_no: string
          is_test: boolean
          notes: string | null
          payment_method: string
          posted_at: string | null
          posted_by: string | null
          profit: number
          status: string
          total_amount: number
          total_cost: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          customer: string
          id?: string
          invoice_date?: string
          invoice_no?: string
          is_test?: boolean
          notes?: string | null
          payment_method: string
          posted_at?: string | null
          posted_by?: string | null
          profit?: number
          status?: string
          total_amount?: number
          total_cost?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer?: string
          id?: string
          invoice_date?: string
          invoice_no?: string
          is_test?: boolean
          notes?: string | null
          payment_method?: string
          posted_at?: string | null
          posted_by?: string | null
          profit?: number
          status?: string
          total_amount?: number
          total_cost?: number
          updated_at?: string
        }
        Relationships: []
      }
      mf_sales_lines: {
        Row: {
          cost_snapshot: number
          finished_id: string
          id: string
          qty: number
          sale_id: string
          total: number
          unit_price: number
        }
        Insert: {
          cost_snapshot?: number
          finished_id: string
          id?: string
          qty: number
          sale_id: string
          total?: number
          unit_price: number
        }
        Update: {
          cost_snapshot?: number
          finished_id?: string
          id?: string
          qty?: number
          sale_id?: string
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "mf_sales_lines_finished_id_fkey"
            columns: ["finished_id"]
            isOneToOne: false
            referencedRelation: "meat_finished_inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mf_sales_lines_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "mf_sales"
            referencedColumns: ["id"]
          },
        ]
      }
      mf_transfer_lines: {
        Row: {
          finished_id: string
          id: string
          qty: number
          total: number
          transfer_id: string
          unit_cost: number
        }
        Insert: {
          finished_id: string
          id?: string
          qty: number
          total?: number
          transfer_id: string
          unit_cost?: number
        }
        Update: {
          finished_id?: string
          id?: string
          qty?: number
          total?: number
          transfer_id?: string
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "mf_transfer_lines_finished_id_fkey"
            columns: ["finished_id"]
            isOneToOne: false
            referencedRelation: "meat_finished_inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mf_transfer_lines_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: false
            referencedRelation: "mf_transfers"
            referencedColumns: ["id"]
          },
        ]
      }
      mf_transfers: {
        Row: {
          created_at: string
          created_by: string | null
          destination_warehouse_id: string
          id: string
          is_test: boolean
          notes: string | null
          posted_at: string | null
          posted_by: string | null
          received_at: string | null
          received_by: string | null
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          status: string
          total_value: number
          transfer_date: string
          transfer_no: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          destination_warehouse_id: string
          id?: string
          is_test?: boolean
          notes?: string | null
          posted_at?: string | null
          posted_by?: string | null
          received_at?: string | null
          received_by?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          status?: string
          total_value?: number
          transfer_date?: string
          transfer_no?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          destination_warehouse_id?: string
          id?: string
          is_test?: boolean
          notes?: string | null
          posted_at?: string | null
          posted_by?: string | null
          received_at?: string | null
          received_by?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          status?: string
          total_value?: number
          transfer_date?: string
          transfer_no?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mf_transfers_destination_warehouse_id_fkey"
            columns: ["destination_warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "mf_transfers_destination_warehouse_id_fkey"
            columns: ["destination_warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      mf_treasury: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          direction: string
          id: string
          is_test: boolean
          notes: string | null
          ref_no: string | null
          source_id: string | null
          source_type: string
          txn_date: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          direction: string
          id?: string
          is_test?: boolean
          notes?: string | null
          ref_no?: string | null
          source_id?: string | null
          source_type: string
          txn_date?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          direction?: string
          id?: string
          is_test?: boolean
          notes?: string | null
          ref_no?: string | null
          source_id?: string | null
          source_type?: string
          txn_date?: string
        }
        Relationships: []
      }
      mohtaseb_changes: {
        Row: {
          batch_id: string | null
          change_type: string
          company_id: number
          detected_at: string
          diff: Json | null
          doc_date: string | null
          fy: number
          id: number
          new_hash: string | null
          old_hash: string | null
          run_id: string | null
          source_pk: string
          table_name: string
        }
        Insert: {
          batch_id?: string | null
          change_type: string
          company_id: number
          detected_at?: string
          diff?: Json | null
          doc_date?: string | null
          fy: number
          id?: never
          new_hash?: string | null
          old_hash?: string | null
          run_id?: string | null
          source_pk: string
          table_name: string
        }
        Update: {
          batch_id?: string | null
          change_type?: string
          company_id?: number
          detected_at?: string
          diff?: Json | null
          doc_date?: string | null
          fy?: number
          id?: never
          new_hash?: string | null
          old_hash?: string | null
          run_id?: string | null
          source_pk?: string
          table_name?: string
        }
        Relationships: []
      }
      mohtaseb_rows: {
        Row: {
          change_count: number
          company_id: number
          deleted_at: string | null
          doc_date: string | null
          first_seen: string
          fy: number
          last_seen: string
          row: Json
          row_hash: string
          source_pk: string
          table_name: string
          updated_at: string
        }
        Insert: {
          change_count?: number
          company_id: number
          deleted_at?: string | null
          doc_date?: string | null
          first_seen?: string
          fy: number
          last_seen?: string
          row: Json
          row_hash: string
          source_pk: string
          table_name: string
          updated_at?: string
        }
        Update: {
          change_count?: number
          company_id?: number
          deleted_at?: string | null
          doc_date?: string | null
          first_seen?: string
          fy?: number
          last_seen?: string
          row?: Json
          row_hash?: string
          source_pk?: string
          table_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      mohtaseb_sync_agents: {
        Row: {
          agent_id: string
          first_seen: string
          host: string | null
          last_error: string | null
          last_ok_at: string | null
          last_run_id: string | null
          last_seen: string
          last_status: string | null
          run_count: number
          version: string | null
        }
        Insert: {
          agent_id: string
          first_seen?: string
          host?: string | null
          last_error?: string | null
          last_ok_at?: string | null
          last_run_id?: string | null
          last_seen?: string
          last_status?: string | null
          run_count?: number
          version?: string | null
        }
        Update: {
          agent_id?: string
          first_seen?: string
          host?: string | null
          last_error?: string | null
          last_ok_at?: string | null
          last_run_id?: string | null
          last_seen?: string
          last_status?: string | null
          run_count?: number
          version?: string | null
        }
        Relationships: []
      }
      mohtaseb_sync_runs: {
        Row: {
          agent_id: string
          deep: boolean | null
          duration_ms: number | null
          errors: string | null
          finished_at: string | null
          host: string | null
          received_at: string
          rows_deleted: number | null
          rows_read: number | null
          rows_upserted: number | null
          run_id: string
          src_dbs: string[] | null
          started_at: string | null
          status: string | null
          table_stats: Json | null
          updated_at: string
          version: string | null
        }
        Insert: {
          agent_id: string
          deep?: boolean | null
          duration_ms?: number | null
          errors?: string | null
          finished_at?: string | null
          host?: string | null
          received_at?: string
          rows_deleted?: number | null
          rows_read?: number | null
          rows_upserted?: number | null
          run_id: string
          src_dbs?: string[] | null
          started_at?: string | null
          status?: string | null
          table_stats?: Json | null
          updated_at?: string
          version?: string | null
        }
        Update: {
          agent_id?: string
          deep?: boolean | null
          duration_ms?: number | null
          errors?: string | null
          finished_at?: string | null
          host?: string | null
          received_at?: string
          rows_deleted?: number | null
          rows_read?: number | null
          rows_upserted?: number | null
          run_id?: string
          src_dbs?: string[] | null
          started_at?: string | null
          status?: string | null
          table_stats?: Json | null
          updated_at?: string
          version?: string | null
        }
        Relationships: []
      }
      mother_farm_feed_movements: {
        Row: {
          bags: number | null
          consumption_day: string | null
          created_at: string
          created_by: string | null
          id: string
          movement_date: string
          movement_type: string
          notes: string | null
          reason: string | null
          supplier: string | null
          weight_kg: number
        }
        Insert: {
          bags?: number | null
          consumption_day?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          movement_date?: string
          movement_type: string
          notes?: string | null
          reason?: string | null
          supplier?: string | null
          weight_kg: number
        }
        Update: {
          bags?: number | null
          consumption_day?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          movement_date?: string
          movement_type?: string
          notes?: string | null
          reason?: string | null
          supplier?: string | null
          weight_kg?: number
        }
        Relationships: []
      }
      mother_farm_feed_settings: {
        Row: {
          bag_weight_kg: number
          consumption_start_date: string
          created_at: string
          current_bird_count: number
          daily_consumption_per_bird_kg: number
          id: string
          location_text: string
          low_stock_threshold_kg: number
          singleton: boolean
          updated_at: string
        }
        Insert: {
          bag_weight_kg?: number
          consumption_start_date?: string
          created_at?: string
          current_bird_count?: number
          daily_consumption_per_bird_kg?: number
          id?: string
          location_text?: string
          low_stock_threshold_kg?: number
          singleton?: boolean
          updated_at?: string
        }
        Update: {
          bag_weight_kg?: number
          consumption_start_date?: string
          created_at?: string
          current_bird_count?: number
          daily_consumption_per_bird_kg?: number
          id?: string
          location_text?: string
          low_stock_threshold_kg?: number
          singleton?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          description: string
          id: string
          is_read: boolean
          order_id: string | null
          target_user_id: string | null
          title: string
          type: string
        }
        Insert: {
          created_at?: string
          description: string
          id?: string
          is_read?: boolean
          order_id?: string | null
          target_user_id?: string | null
          title: string
          type?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_read?: boolean
          order_id?: string | null
          target_user_id?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      offer_box_items: {
        Row: {
          created_at: string
          custom_price: number
          id: string
          is_gift: boolean
          offer_box_id: string
          original_price: number | null
          product_id: string
          quantity: number
        }
        Insert: {
          created_at?: string
          custom_price: number
          id?: string
          is_gift?: boolean
          offer_box_id: string
          original_price?: number | null
          product_id: string
          quantity?: number
        }
        Update: {
          created_at?: string
          custom_price?: number
          id?: string
          is_gift?: boolean
          offer_box_id?: string
          original_price?: number | null
          product_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "offer_box_items_offer_box_id_fkey"
            columns: ["offer_box_id"]
            isOneToOne: false
            referencedRelation: "offer_boxes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_box_items_offer_box_id_fkey"
            columns: ["offer_box_id"]
            isOneToOne: false
            referencedRelation: "v_offer_box_cost_lines"
            referencedColumns: ["box_id"]
          },
          {
            foreignKeyName: "offer_box_items_offer_box_id_fkey"
            columns: ["offer_box_id"]
            isOneToOne: false
            referencedRelation: "v_offer_box_costs"
            referencedColumns: ["box_id"]
          },
          {
            foreignKeyName: "offer_box_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_cost_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_box_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_box_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_agouza_readiness"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "offer_box_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "offer_box_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_reconciliation"
            referencedColumns: ["product_id"]
          },
        ]
      }
      offer_boxes: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          expires_at: string | null
          id: string
          is_active: boolean
          name: string
          offer_price: number | null
          shipping_cost: number | null
          starts_at: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          name: string
          offer_price?: number | null
          shipping_cost?: number | null
          starts_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          name?: string
          offer_price?: number | null
          shipping_cost?: number | null
          starts_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      order_box_copies: {
        Row: {
          active: boolean
          copy_index: number
          created_at: string
          id: string
          legacy_instance_id: string | null
          offer_box_id: string | null
          offer_name: string
          order_id: string
          recorded_price: number
        }
        Insert: {
          active?: boolean
          copy_index: number
          created_at?: string
          id?: string
          legacy_instance_id?: string | null
          offer_box_id?: string | null
          offer_name: string
          order_id: string
          recorded_price?: number
        }
        Update: {
          active?: boolean
          copy_index?: number
          created_at?: string
          id?: string
          legacy_instance_id?: string | null
          offer_box_id?: string | null
          offer_name?: string
          order_id?: string
          recorded_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_box_copies_legacy_instance_id_fkey"
            columns: ["legacy_instance_id"]
            isOneToOne: false
            referencedRelation: "order_offer_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_box_copies_offer_box_id_fkey"
            columns: ["offer_box_id"]
            isOneToOne: false
            referencedRelation: "offer_boxes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_box_copies_offer_box_id_fkey"
            columns: ["offer_box_id"]
            isOneToOne: false
            referencedRelation: "v_offer_box_cost_lines"
            referencedColumns: ["box_id"]
          },
          {
            foreignKeyName: "order_box_copies_offer_box_id_fkey"
            columns: ["offer_box_id"]
            isOneToOne: false
            referencedRelation: "v_offer_box_costs"
            referencedColumns: ["box_id"]
          },
          {
            foreignKeyName: "order_box_copies_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_box_copy_audit: {
        Row: {
          acted_at: string
          acted_by: string | null
          added_items: Json
          id: string
          idempotency_key: string
          new_total: number | null
          operation: string
          order_id: string
          previous_total: number | null
          price_delta: number | null
          removed_items: Json
          result: Json | null
          source_copy_index: number | null
          source_key: string | null
          source_offer_name: string | null
          source_recorded_price: number | null
        }
        Insert: {
          acted_at?: string
          acted_by?: string | null
          added_items?: Json
          id?: string
          idempotency_key: string
          new_total?: number | null
          operation: string
          order_id: string
          previous_total?: number | null
          price_delta?: number | null
          removed_items?: Json
          result?: Json | null
          source_copy_index?: number | null
          source_key?: string | null
          source_offer_name?: string | null
          source_recorded_price?: number | null
        }
        Update: {
          acted_at?: string
          acted_by?: string | null
          added_items?: Json
          id?: string
          idempotency_key?: string
          new_total?: number | null
          operation?: string
          order_id?: string
          previous_total?: number | null
          price_delta?: number | null
          removed_items?: Json
          result?: Json | null
          source_copy_index?: number | null
          source_key?: string | null
          source_offer_name?: string | null
          source_recorded_price?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "order_box_copy_audit_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_deduction_lines: {
        Row: {
          created_at: string
          id: string
          inventory_item_id: string | null
          order_id: string
          order_item_id: string | null
          product_id: string | null
          quantity: number | null
          reason: string | null
          status: string
        }
        Insert: {
          created_at?: string
          id?: string
          inventory_item_id?: string | null
          order_id: string
          order_item_id?: string | null
          product_id?: string | null
          quantity?: number | null
          reason?: string | null
          status: string
        }
        Update: {
          created_at?: string
          id?: string
          inventory_item_id?: string | null
          order_id?: string
          order_item_id?: string | null
          product_id?: string | null
          quantity?: number | null
          reason?: string | null
          status?: string
        }
        Relationships: []
      }
      order_edit_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          order_id: string
          reason: string | null
          requested_by: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          order_id: string
          reason?: string | null
          requested_by: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          order_id?: string
          reason?: string | null
          requested_by?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_edit_requests_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          is_gift: boolean
          is_half_kg: boolean
          offer_copy_id: string | null
          offer_name: string | null
          order_id: string
          product_id: string | null
          product_name: string
          production_status: string
          quantity: number
          quantity_conversion_version: string | null
          total_price: number
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          is_gift?: boolean
          is_half_kg?: boolean
          offer_copy_id?: string | null
          offer_name?: string | null
          order_id: string
          product_id?: string | null
          product_name: string
          production_status?: string
          quantity: number
          quantity_conversion_version?: string | null
          total_price: number
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          is_gift?: boolean
          is_half_kg?: boolean
          offer_copy_id?: string | null
          offer_name?: string | null
          order_id?: string
          product_id?: string | null
          product_name?: string
          production_status?: string
          quantity?: number
          quantity_conversion_version?: string | null
          total_price?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_offer_copy_id_fkey"
            columns: ["offer_copy_id"]
            isOneToOne: false
            referencedRelation: "order_box_copies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_cost_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_agouza_readiness"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_reconciliation"
            referencedColumns: ["product_id"]
          },
        ]
      }
      order_mega_discrepancies: {
        Row: {
          created_at: string
          discrepancy_type: string
          id: string
          mega_amount: number | null
          mega_products_text: string | null
          order_id: string
          reported_by: string
          reporter_note: string | null
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          discrepancy_type: string
          id?: string
          mega_amount?: number | null
          mega_products_text?: string | null
          order_id: string
          reported_by?: string
          reporter_note?: string | null
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          discrepancy_type?: string
          id?: string
          mega_amount?: number | null
          mega_products_text?: string | null
          order_id?: string
          reported_by?: string
          reporter_note?: string | null
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_mega_discrepancies_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_offer_instances: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          offer_box_id: string | null
          offer_name: string
          order_id: string
          quantity: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          offer_box_id?: string | null
          offer_name: string
          order_id: string
          quantity?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          offer_box_id?: string | null
          offer_name?: string
          order_id?: string
          quantity?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_offer_instances_offer_box_id_fkey"
            columns: ["offer_box_id"]
            isOneToOne: false
            referencedRelation: "offer_boxes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_offer_instances_offer_box_id_fkey"
            columns: ["offer_box_id"]
            isOneToOne: false
            referencedRelation: "v_offer_box_cost_lines"
            referencedColumns: ["box_id"]
          },
          {
            foreignKeyName: "order_offer_instances_offer_box_id_fkey"
            columns: ["offer_box_id"]
            isOneToOne: false
            referencedRelation: "v_offer_box_costs"
            referencedColumns: ["box_id"]
          },
          {
            foreignKeyName: "order_offer_instances_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_owner_reassignment_audit: {
        Row: {
          changed_at: string
          changed_by: string
          changed_by_name: string | null
          id: string
          new_owner_id: string | null
          new_owner_name: string | null
          old_owner_id: string | null
          old_owner_name: string | null
          order_id: string
          order_number: string | null
          reason: string
        }
        Insert: {
          changed_at?: string
          changed_by: string
          changed_by_name?: string | null
          id?: string
          new_owner_id?: string | null
          new_owner_name?: string | null
          old_owner_id?: string | null
          old_owner_name?: string | null
          order_id: string
          order_number?: string | null
          reason: string
        }
        Update: {
          changed_at?: string
          changed_by?: string
          changed_by_name?: string | null
          id?: string
          new_owner_id?: string | null
          new_owner_name?: string | null
          old_owner_id?: string | null
          old_owner_name?: string | null
          order_id?: string
          order_number?: string | null
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_owner_reassignment_audit_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_payment_breakdown_audit: {
        Row: {
          changed_at: string
          changed_by: string | null
          id: string
          new_bank_transfer_amount: number | null
          new_cash_amount: number | null
          new_collection_method: string | null
          new_deposit_amount: number | null
          new_free_amount: number | null
          new_instapay_amount: number | null
          new_other_amount: number | null
          new_vodafone_cash_amount: number | null
          note: string | null
          old_bank_transfer_amount: number | null
          old_cash_amount: number | null
          old_collection_method: string | null
          old_deposit_amount: number | null
          old_free_amount: number | null
          old_instapay_amount: number | null
          old_other_amount: number | null
          old_vodafone_cash_amount: number | null
          order_id: string
          transfer_reference: string | null
        }
        Insert: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_bank_transfer_amount?: number | null
          new_cash_amount?: number | null
          new_collection_method?: string | null
          new_deposit_amount?: number | null
          new_free_amount?: number | null
          new_instapay_amount?: number | null
          new_other_amount?: number | null
          new_vodafone_cash_amount?: number | null
          note?: string | null
          old_bank_transfer_amount?: number | null
          old_cash_amount?: number | null
          old_collection_method?: string | null
          old_deposit_amount?: number | null
          old_free_amount?: number | null
          old_instapay_amount?: number | null
          old_other_amount?: number | null
          old_vodafone_cash_amount?: number | null
          order_id: string
          transfer_reference?: string | null
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          new_bank_transfer_amount?: number | null
          new_cash_amount?: number | null
          new_collection_method?: string | null
          new_deposit_amount?: number | null
          new_free_amount?: number | null
          new_instapay_amount?: number | null
          new_other_amount?: number | null
          new_vodafone_cash_amount?: number | null
          note?: string | null
          old_bank_transfer_amount?: number | null
          old_cash_amount?: number | null
          old_collection_method?: string | null
          old_deposit_amount?: number | null
          old_free_amount?: number | null
          old_instapay_amount?: number | null
          old_other_amount?: number | null
          old_vodafone_cash_amount?: number | null
          order_id?: string
          transfer_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_payment_breakdown_audit_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_period_lock_skips: {
        Row: {
          created_at: string
          delivered_at: string | null
          id: string
          locked_until: string | null
          note: string | null
          order_id: string | null
          warehouse_id: string | null
        }
        Insert: {
          created_at?: string
          delivered_at?: string | null
          id?: string
          locked_until?: string | null
          note?: string | null
          order_id?: string | null
          warehouse_id?: string | null
        }
        Update: {
          created_at?: string
          delivered_at?: string | null
          id?: string
          locked_until?: string | null
          note?: string | null
          order_id?: string | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      order_review_status: {
        Row: {
          created_at: string
          id: string
          is_reviewed: boolean
          order_id: string
          reviewed_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_reviewed?: boolean
          order_id: string
          reviewed_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_reviewed?: boolean
          order_id?: string
          reviewed_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_review_status_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_audit: {
        Row: {
          changed_at: string
          changed_by: string | null
          changed_by_name: string | null
          field_name: string
          id: string
          new_value: string | null
          old_value: string | null
          order_id: string | null
          order_number: string | null
        }
        Insert: {
          changed_at?: string
          changed_by?: string | null
          changed_by_name?: string | null
          field_name: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          order_id?: string | null
          order_number?: string | null
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          changed_by_name?: string | null
          field_name?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          order_id?: string | null
          order_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_status_audit_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_stock_dispatch_failures: {
        Row: {
          attempts: number
          created_at: string
          details: Json | null
          error: string | null
          id: string
          last_attempt_at: string
          order_id: string | null
          order_number: string | null
          resolved_at: string | null
          resolved_by: string | null
          warehouse_id: string | null
        }
        Insert: {
          attempts?: number
          created_at?: string
          details?: Json | null
          error?: string | null
          id?: string
          last_attempt_at?: string
          order_id?: string | null
          order_number?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          warehouse_id?: string | null
        }
        Update: {
          attempts?: number
          created_at?: string
          details?: Json | null
          error?: string | null
          id?: string
          last_attempt_at?: string
          order_id?: string | null
          order_number?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          warehouse_id?: string | null
        }
        Relationships: []
      }
      orders: {
        Row: {
          bank_transfer_amount: number
          collected_at: string | null
          collected_by: string | null
          collection_batch_id: string | null
          collection_method: string | null
          collection_note: string | null
          collection_status: string
          collection_updated_at: string | null
          collection_updated_by: string | null
          courier_cash_due: number
          created_at: string
          created_by: string | null
          customer_id: string | null
          delivered_at: string | null
          delivered_by: string | null
          delivery_address: string | null
          delivery_fee: number
          deposit_amount: number
          deposit_receipt_name: string | null
          deposit_receipt_url: string | null
          discount: number
          duplicate_approval_id: string | null
          duplicate_approval_reason: string | null
          duplicate_approved_at: string | null
          duplicate_approved_by: string | null
          extra_charge: number
          extra_charge_reason: string | null
          free_amount: number
          fulfillment_type: string | null
          id: string
          instapay_amount: number
          is_duplicate_approved: boolean
          moderator: string | null
          moderator_id: string | null
          notes: string | null
          order_number: string
          other_amount: number
          payment_method: string
          payment_status: string
          route_id: string | null
          shipping_bill_manual_at: string | null
          shipping_bill_manual_by: string | null
          shipping_bill_no: string | null
          shipping_bill_source: string | null
          shipping_company: string | null
          source: string | null
          source_warehouse_id: string | null
          status: string
          stock_router_log: Json | null
          stock_status: string
          subtotal: number
          total: number
          total_at_delivery: number | null
          transfer_reference: string | null
          update_status_marker: string | null
          update_status_updated_at: string | null
          update_status_updated_by: string | null
          updated_at: string
          vodafone_cash_amount: number
          zodex_return_amount: number | null
          zodex_synced_at: string | null
        }
        Insert: {
          bank_transfer_amount?: number
          collected_at?: string | null
          collected_by?: string | null
          collection_batch_id?: string | null
          collection_method?: string | null
          collection_note?: string | null
          collection_status?: string
          collection_updated_at?: string | null
          collection_updated_by?: string | null
          courier_cash_due?: number
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          delivered_at?: string | null
          delivered_by?: string | null
          delivery_address?: string | null
          delivery_fee?: number
          deposit_amount?: number
          deposit_receipt_name?: string | null
          deposit_receipt_url?: string | null
          discount?: number
          duplicate_approval_id?: string | null
          duplicate_approval_reason?: string | null
          duplicate_approved_at?: string | null
          duplicate_approved_by?: string | null
          extra_charge?: number
          extra_charge_reason?: string | null
          free_amount?: number
          fulfillment_type?: string | null
          id?: string
          instapay_amount?: number
          is_duplicate_approved?: boolean
          moderator?: string | null
          moderator_id?: string | null
          notes?: string | null
          order_number: string
          other_amount?: number
          payment_method?: string
          payment_status?: string
          route_id?: string | null
          shipping_bill_manual_at?: string | null
          shipping_bill_manual_by?: string | null
          shipping_bill_no?: string | null
          shipping_bill_source?: string | null
          shipping_company?: string | null
          source?: string | null
          source_warehouse_id?: string | null
          status?: string
          stock_router_log?: Json | null
          stock_status?: string
          subtotal?: number
          total?: number
          total_at_delivery?: number | null
          transfer_reference?: string | null
          update_status_marker?: string | null
          update_status_updated_at?: string | null
          update_status_updated_by?: string | null
          updated_at?: string
          vodafone_cash_amount?: number
          zodex_return_amount?: number | null
          zodex_synced_at?: string | null
        }
        Update: {
          bank_transfer_amount?: number
          collected_at?: string | null
          collected_by?: string | null
          collection_batch_id?: string | null
          collection_method?: string | null
          collection_note?: string | null
          collection_status?: string
          collection_updated_at?: string | null
          collection_updated_by?: string | null
          courier_cash_due?: number
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          delivered_at?: string | null
          delivered_by?: string | null
          delivery_address?: string | null
          delivery_fee?: number
          deposit_amount?: number
          deposit_receipt_name?: string | null
          deposit_receipt_url?: string | null
          discount?: number
          duplicate_approval_id?: string | null
          duplicate_approval_reason?: string | null
          duplicate_approved_at?: string | null
          duplicate_approved_by?: string | null
          extra_charge?: number
          extra_charge_reason?: string | null
          free_amount?: number
          fulfillment_type?: string | null
          id?: string
          instapay_amount?: number
          is_duplicate_approved?: boolean
          moderator?: string | null
          moderator_id?: string | null
          notes?: string | null
          order_number?: string
          other_amount?: number
          payment_method?: string
          payment_status?: string
          route_id?: string | null
          shipping_bill_manual_at?: string | null
          shipping_bill_manual_by?: string | null
          shipping_bill_no?: string | null
          shipping_bill_source?: string | null
          shipping_company?: string | null
          source?: string | null
          source_warehouse_id?: string | null
          status?: string
          stock_router_log?: Json | null
          stock_status?: string
          subtotal?: number
          total?: number
          total_at_delivery?: number | null
          transfer_reference?: string | null
          update_status_marker?: string | null
          update_status_updated_at?: string | null
          update_status_updated_by?: string | null
          updated_at?: string
          vodafone_cash_amount?: number
          zodex_return_amount?: number | null
          zodex_synced_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_collection_batch_id_fkey"
            columns: ["collection_batch_id"]
            isOneToOne: false
            referencedRelation: "delivery_collection_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_duplicate_approval_id_fkey"
            columns: ["duplicate_approval_id"]
            isOneToOne: false
            referencedRelation: "duplicate_order_approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "delivery_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_source_warehouse_id_fkey"
            columns: ["source_warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "orders_source_warehouse_id_fkey"
            columns: ["source_warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      outlet_sales_statement_lines: {
        Row: {
          amount: number | null
          id: string
          item_id: string
          movement_id: string | null
          pack_weight_kg: number | null
          qty_input: number
          qty_unit: string
          quantity_kg: number
          sort_order: number
          statement_id: string
        }
        Insert: {
          amount?: number | null
          id?: string
          item_id: string
          movement_id?: string | null
          pack_weight_kg?: number | null
          qty_input: number
          qty_unit: string
          quantity_kg: number
          sort_order?: number
          statement_id: string
        }
        Update: {
          amount?: number | null
          id?: string
          item_id?: string
          movement_id?: string | null
          pack_weight_kg?: number | null
          qty_input?: number
          qty_unit?: string
          quantity_kg?: number
          sort_order?: number
          statement_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outlet_sales_statement_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outlet_sales_statement_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outlet_sales_statement_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outlet_sales_statement_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outlet_sales_statement_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
          {
            foreignKeyName: "outlet_sales_statement_lines_statement_id_fkey"
            columns: ["statement_id"]
            isOneToOne: false
            referencedRelation: "outlet_sales_statements"
            referencedColumns: ["id"]
          },
        ]
      }
      outlet_sales_statements: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          override_reason: string | null
          period_month: string
          posted_at: string | null
          posted_by: string | null
          reversal_reason: string | null
          reversed_at: string | null
          reversed_by: string | null
          status: string
          warehouse_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          override_reason?: string | null
          period_month: string
          posted_at?: string | null
          posted_by?: string | null
          reversal_reason?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          status?: string
          warehouse_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          override_reason?: string | null
          period_month?: string
          posted_at?: string | null
          posted_by?: string | null
          reversal_reason?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          status?: string
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outlet_sales_statements_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "outlet_sales_statements_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      packaging_card_map: {
        Row: {
          created_at: string
          id: string
          inventory_item_id: string
          source_id: string | null
          source_kind: string
          source_name: string
        }
        Insert: {
          created_at?: string
          id?: string
          inventory_item_id: string
          source_id?: string | null
          source_kind: string
          source_name: string
        }
        Update: {
          created_at?: string
          id?: string
          inventory_item_id?: string
          source_id?: string | null
          source_kind?: string
          source_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "packaging_card_map_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packaging_card_map_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packaging_card_map_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packaging_card_map_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packaging_card_map_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
        ]
      }
      packaging_materials: {
        Row: {
          barcode: string | null
          code: string | null
          created_at: string
          id: string
          inventory_item_id: string | null
          is_active: boolean
          low_stock_threshold: number
          module: string
          name_ar: string
          notes: string | null
          stock: number
          unit: string
          unit_cost: number
          updated_at: string
        }
        Insert: {
          barcode?: string | null
          code?: string | null
          created_at?: string
          id?: string
          inventory_item_id?: string | null
          is_active?: boolean
          low_stock_threshold?: number
          module?: string
          name_ar: string
          notes?: string | null
          stock?: number
          unit?: string
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          barcode?: string | null
          code?: string | null
          created_at?: string
          id?: string
          inventory_item_id?: string | null
          is_active?: boolean
          low_stock_threshold?: number
          module?: string
          name_ar?: string
          notes?: string | null
          stock?: number
          unit?: string
          unit_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "packaging_materials_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packaging_materials_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packaging_materials_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packaging_materials_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packaging_materials_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
        ]
      }
      packaging_stock_moves: {
        Row: {
          created_at: string
          created_by: string | null
          direction: string
          id: string
          packaging_id: string
          packaging_name: string
          quantity: number
          reason: string | null
          ref_id: string | null
          ref_table: string | null
          unit_cost: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          direction: string
          id?: string
          packaging_id: string
          packaging_name: string
          quantity: number
          reason?: string | null
          ref_id?: string | null
          ref_table?: string | null
          unit_cost?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          direction?: string
          id?: string
          packaging_id?: string
          packaging_name?: string
          quantity?: number
          reason?: string | null
          ref_id?: string | null
          ref_table?: string | null
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "packaging_stock_moves_packaging_id_fkey"
            columns: ["packaging_id"]
            isOneToOne: false
            referencedRelation: "packaging_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      packaging_store_setting: {
        Row: {
          active_packaging_store: string
          id: number
          note: string | null
          updated_at: string
          warehouse_id: string | null
        }
        Insert: {
          active_packaging_store?: string
          id?: number
          note?: string | null
          updated_at?: string
          warehouse_id?: string | null
        }
        Update: {
          active_packaging_store?: string
          id?: number
          note?: string | null
          updated_at?: string
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "packaging_store_setting_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "packaging_store_setting_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_bonus_overrides: {
        Row: {
          bone_bonus: number | null
          bone_rate: number | null
          created_at: string
          deduction: number | null
          id: string
          meat_bonus: number | null
          meat_rate: number | null
          moderator_name: string
          month: number
          processed_bonus: number | null
          processed_rate: number | null
          updated_at: string
          year: number
        }
        Insert: {
          bone_bonus?: number | null
          bone_rate?: number | null
          created_at?: string
          deduction?: number | null
          id?: string
          meat_bonus?: number | null
          meat_rate?: number | null
          moderator_name: string
          month: number
          processed_bonus?: number | null
          processed_rate?: number | null
          updated_at?: string
          year: number
        }
        Update: {
          bone_bonus?: number | null
          bone_rate?: number | null
          created_at?: string
          deduction?: number | null
          id?: string
          meat_bonus?: number | null
          meat_rate?: number | null
          moderator_name?: string
          month?: number
          processed_bonus?: number | null
          processed_rate?: number | null
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      payroll_carried_orders: {
        Row: {
          bonus_amount: number
          category: string
          created_at: string
          delivered_at: string | null
          id: string
          moderator_name: string
          order_id: string
          order_number: string | null
          origin_closure_approved_at: string | null
          origin_month: number
          origin_year: number
          paid_month: number
          paid_year: number
          quantity: number
          rate: number
        }
        Insert: {
          bonus_amount?: number
          category: string
          created_at?: string
          delivered_at?: string | null
          id?: string
          moderator_name: string
          order_id: string
          order_number?: string | null
          origin_closure_approved_at?: string | null
          origin_month: number
          origin_year: number
          paid_month: number
          paid_year: number
          quantity?: number
          rate?: number
        }
        Update: {
          bonus_amount?: number
          category?: string
          created_at?: string
          delivered_at?: string | null
          id?: string
          moderator_name?: string
          order_id?: string
          order_number?: string | null
          origin_closure_approved_at?: string | null
          origin_month?: number
          origin_year?: number
          paid_month?: number
          paid_year?: number
          quantity?: number
          rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "payroll_carried_orders_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_month_closures: {
        Row: {
          approved_at: string
          approved_by: string | null
          approved_by_name: string | null
          created_at: string
          id: string
          month: number
          year: number
        }
        Insert: {
          approved_at?: string
          approved_by?: string | null
          approved_by_name?: string | null
          created_at?: string
          id?: string
          month: number
          year: number
        }
        Update: {
          approved_at?: string
          approved_by?: string | null
          approved_by_name?: string | null
          created_at?: string
          id?: string
          month?: number
          year?: number
        }
        Relationships: []
      }
      payroll_month_snapshots: {
        Row: {
          base_salary: number
          bone_bonus: number
          bone_qty: number
          bone_rate: number
          chick_bonus: number
          chick_count: number
          closure_id: string
          created_at: string
          deductions: number
          grand_total: number
          id: string
          meat_bonus: number
          meat_qty: number
          meat_rate: number
          meat_sales: number
          meat_tier_label: string | null
          moderator_name: string
          month: number
          prev_month_bonus: number
          processed_band_breakdown: Json | null
          processed_bonus: number
          processed_qty: number
          processed_rate: number
          processed_sales: number
          processed_tier_label: string | null
          total_bonus: number
          year: number
        }
        Insert: {
          base_salary?: number
          bone_bonus?: number
          bone_qty?: number
          bone_rate?: number
          chick_bonus?: number
          chick_count?: number
          closure_id: string
          created_at?: string
          deductions?: number
          grand_total?: number
          id?: string
          meat_bonus?: number
          meat_qty?: number
          meat_rate?: number
          meat_sales?: number
          meat_tier_label?: string | null
          moderator_name: string
          month: number
          prev_month_bonus?: number
          processed_band_breakdown?: Json | null
          processed_bonus?: number
          processed_qty?: number
          processed_rate?: number
          processed_sales?: number
          processed_tier_label?: string | null
          total_bonus?: number
          year: number
        }
        Update: {
          base_salary?: number
          bone_bonus?: number
          bone_qty?: number
          bone_rate?: number
          chick_bonus?: number
          chick_count?: number
          closure_id?: string
          created_at?: string
          deductions?: number
          grand_total?: number
          id?: string
          meat_bonus?: number
          meat_qty?: number
          meat_rate?: number
          meat_sales?: number
          meat_tier_label?: string | null
          moderator_name?: string
          month?: number
          prev_month_bonus?: number
          processed_band_breakdown?: Json | null
          processed_bonus?: number
          processed_qty?: number
          processed_rate?: number
          processed_sales?: number
          processed_tier_label?: string | null
          total_bonus?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "payroll_month_snapshots_closure_id_fkey"
            columns: ["closure_id"]
            isOneToOne: false
            referencedRelation: "payroll_month_closures"
            referencedColumns: ["id"]
          },
        ]
      }
      pc_collections: {
        Row: {
          amount_collected: number
          amount_due: number
          collected_at: string | null
          collected_by: string | null
          created_at: string
          difference: number | null
          id: string
          notes: string | null
          order_id: string
          status: Database["public"]["Enums"]["pc_collection_status"]
          updated_at: string
          warehouse_id: string | null
        }
        Insert: {
          amount_collected?: number
          amount_due?: number
          collected_at?: string | null
          collected_by?: string | null
          created_at?: string
          difference?: number | null
          id?: string
          notes?: string | null
          order_id: string
          status?: Database["public"]["Enums"]["pc_collection_status"]
          updated_at?: string
          warehouse_id?: string | null
        }
        Update: {
          amount_collected?: number
          amount_due?: number
          collected_at?: string | null
          collected_by?: string | null
          created_at?: string
          difference?: number | null
          id?: string
          notes?: string | null
          order_id?: string
          status?: Database["public"]["Enums"]["pc_collection_status"]
          updated_at?: string
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pc_collections_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pc_failed_attempts: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          next_action: Database["public"]["Enums"]["pc_next_action"]
          notes: string
          order_id: string
          reason: Database["public"]["Enums"]["pc_failed_reason"]
          warehouse_id: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          next_action: Database["public"]["Enums"]["pc_next_action"]
          notes: string
          order_id: string
          reason: Database["public"]["Enums"]["pc_failed_reason"]
          warehouse_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          next_action?: Database["public"]["Enums"]["pc_next_action"]
          notes?: string
          order_id?: string
          reason?: Database["public"]["Enums"]["pc_failed_reason"]
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pc_failed_attempts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pc_handovers: {
        Row: {
          checklist_confirmed: boolean
          courier_received_at: string | null
          courier_received_by: string | null
          created_at: string
          handed_over_at: string | null
          handed_over_by: string | null
          id: string
          notes: string | null
          order_id: string
          prepared_at: string | null
          prepared_by: string | null
          updated_at: string
        }
        Insert: {
          checklist_confirmed?: boolean
          courier_received_at?: string | null
          courier_received_by?: string | null
          created_at?: string
          handed_over_at?: string | null
          handed_over_by?: string | null
          id?: string
          notes?: string | null
          order_id: string
          prepared_at?: string | null
          prepared_by?: string | null
          updated_at?: string
        }
        Update: {
          checklist_confirmed?: boolean
          courier_received_at?: string | null
          courier_received_by?: string | null
          created_at?: string
          handed_over_at?: string | null
          handed_over_by?: string | null
          id?: string
          notes?: string | null
          order_id?: string
          prepared_at?: string | null
          prepared_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pc_handovers_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pc_order_tracking: {
        Row: {
          courier_id: string | null
          courier_status: Database["public"]["Enums"]["pc_courier_status"]
          created_at: string
          delivered_at: string | null
          id: string
          last_updated_by: string | null
          order_id: string
          updated_at: string
          warehouse_id: string | null
        }
        Insert: {
          courier_id?: string | null
          courier_status?: Database["public"]["Enums"]["pc_courier_status"]
          created_at?: string
          delivered_at?: string | null
          id?: string
          last_updated_by?: string | null
          order_id: string
          updated_at?: string
          warehouse_id?: string | null
        }
        Update: {
          courier_id?: string | null
          courier_status?: Database["public"]["Enums"]["pc_courier_status"]
          created_at?: string
          delivered_at?: string | null
          id?: string
          last_updated_by?: string | null
          order_id?: string
          updated_at?: string
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pc_order_tracking_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pc_route_orders: {
        Row: {
          added_at: string
          added_by: string | null
          expected_delivery_at: string | null
          id: string
          order_id: string
          planning_city: string | null
          planning_confidence: string | null
          planning_governorate: string | null
          planning_notes: string | null
          planning_region: string | null
          planning_source: string | null
          route_id: string
          sequence: number
        }
        Insert: {
          added_at?: string
          added_by?: string | null
          expected_delivery_at?: string | null
          id?: string
          order_id: string
          planning_city?: string | null
          planning_confidence?: string | null
          planning_governorate?: string | null
          planning_notes?: string | null
          planning_region?: string | null
          planning_source?: string | null
          route_id: string
          sequence?: number
        }
        Update: {
          added_at?: string
          added_by?: string | null
          expected_delivery_at?: string | null
          id?: string
          order_id?: string
          planning_city?: string | null
          planning_confidence?: string | null
          planning_governorate?: string | null
          planning_notes?: string | null
          planning_region?: string | null
          planning_source?: string | null
          route_id?: string
          sequence?: number
        }
        Relationships: [
          {
            foreignKeyName: "pc_route_orders_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pc_route_orders_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "pc_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      pc_routes: {
        Row: {
          assigned_courier_id: string | null
          cities: string[]
          color: string | null
          created_at: string
          created_by: string | null
          expected_end_time: string | null
          governorates: string[]
          id: string
          name: string
          notes: string | null
          planned_date: string | null
          region: string | null
          start_time: string | null
          status: Database["public"]["Enums"]["pc_route_status"]
          updated_at: string
        }
        Insert: {
          assigned_courier_id?: string | null
          cities?: string[]
          color?: string | null
          created_at?: string
          created_by?: string | null
          expected_end_time?: string | null
          governorates?: string[]
          id?: string
          name: string
          notes?: string | null
          planned_date?: string | null
          region?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["pc_route_status"]
          updated_at?: string
        }
        Update: {
          assigned_courier_id?: string | null
          cities?: string[]
          color?: string | null
          created_at?: string
          created_by?: string | null
          expected_end_time?: string | null
          governorates?: string[]
          id?: string
          name?: string
          notes?: string | null
          planned_date?: string | null
          region?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["pc_route_status"]
          updated_at?: string
        }
        Relationships: []
      }
      period_lock_override_log: {
        Row: {
          acted_at: string
          acted_by: string | null
          id: string
          locked_until: string | null
          movement_id: string | null
          performed_at: string | null
          reason: string
          warehouse_id: string | null
        }
        Insert: {
          acted_at?: string
          acted_by?: string | null
          id?: string
          locked_until?: string | null
          movement_id?: string | null
          performed_at?: string | null
          reason: string
          warehouse_id?: string | null
        }
        Update: {
          acted_at?: string
          acted_by?: string | null
          id?: string
          locked_until?: string | null
          movement_id?: string | null
          performed_at?: string | null
          reason?: string
          warehouse_id?: string | null
        }
        Relationships: []
      }
      phase6_test_log: {
        Row: {
          batch_id: string | null
          created_at: string
          id: string
          kind: string
          label: string
          result: Json
        }
        Insert: {
          batch_id?: string | null
          created_at?: string
          id?: string
          kind: string
          label: string
          result?: Json
        }
        Update: {
          batch_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          label?: string
          result?: Json
        }
        Relationships: []
      }
      private_delivery_pricing: {
        Row: {
          created_at: string
          governorate: string | null
          id: string
          location: string
          notes: string | null
          price: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          governorate?: string | null
          id?: string
          location: string
          notes?: string | null
          price?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          governorate?: string | null
          id?: string
          location?: string
          notes?: string | null
          price?: number
          updated_at?: string
        }
        Relationships: []
      }
      processed_kg_bonus_schedules: {
        Row: {
          bands: Json
          created_at: string
          effective_from: string
          id: string
          minimum_kg: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          bands: Json
          created_at?: string
          effective_from: string
          id?: string
          minimum_kg: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          bands?: Json
          created_at?: string
          effective_from?: string
          id?: string
          minimum_kg?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      product_cost_data: {
        Row: {
          cost_price: number | null
          product_id: string
        }
        Insert: {
          cost_price?: number | null
          product_id: string
        }
        Update: {
          cost_price?: number | null
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_cost_data_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "product_cost_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_cost_data_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_cost_data_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "v_agouza_readiness"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_cost_data_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_cost_data_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "v_stock_reconciliation"
            referencedColumns: ["product_id"]
          },
        ]
      }
      product_cost_history: {
        Row: {
          approved_by: string | null
          created_at: string
          id: string
          module: string
          new_cost: number
          old_cost: number | null
          reason: string | null
          reference_code: string | null
          source: string | null
          target_id: string
          target_table: string
        }
        Insert: {
          approved_by?: string | null
          created_at?: string
          id?: string
          module: string
          new_cost: number
          old_cost?: number | null
          reason?: string | null
          reference_code?: string | null
          source?: string | null
          target_id: string
          target_table: string
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          id?: string
          module?: string
          new_cost?: number
          old_cost?: number | null
          reason?: string | null
          reference_code?: string | null
          source?: string | null
          target_id?: string
          target_table?: string
        }
        Relationships: []
      }
      production_batch_audit: {
        Row: {
          action: string
          batch_id: string
          id: string
          module: string
          new_status: string | null
          old_status: string | null
          payload: Json | null
          performed_at: string
          performed_by: string | null
        }
        Insert: {
          action: string
          batch_id: string
          id?: string
          module: string
          new_status?: string | null
          old_status?: string | null
          payload?: Json | null
          performed_at?: string
          performed_by?: string | null
        }
        Update: {
          action?: string
          batch_id?: string
          id?: string
          module?: string
          new_status?: string | null
          old_status?: string | null
          payload?: Json | null
          performed_at?: string
          performed_by?: string | null
        }
        Relationships: []
      }
      production_dispatch_orders: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          affected_orders: Json
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by: string | null
          created_by_name: string | null
          current_stock: number
          destination: string
          id: string
          notes: string | null
          pending_qty: number
          priority: string
          product_id: string | null
          product_name: string
          required_qty: number
          status: string
          unit: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          affected_orders?: Json
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          current_stock?: number
          destination: string
          id?: string
          notes?: string | null
          pending_qty?: number
          priority?: string
          product_id?: string | null
          product_name: string
          required_qty: number
          status?: string
          unit?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          affected_orders?: Json
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          current_stock?: number
          destination?: string
          id?: string
          notes?: string | null
          pending_qty?: number
          priority?: string
          product_id?: string | null
          product_name?: string
          required_qty?: number
          status?: string
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          barcode: string | null
          barcode_pending: boolean
          category: string | null
          cost_price: number
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_active: boolean
          low_stock_threshold: number
          name: string
          old_price: number | null
          pack_weight_kg: number | null
          fixed_weight_kg: number | null
          price: number
          stock: number
          unit: string
          updated_at: string
        }
        Insert: {
          barcode?: string | null
          barcode_pending?: boolean
          category?: string | null
          cost_price?: number
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          low_stock_threshold?: number
          name: string
          old_price?: number | null
          pack_weight_kg?: number | null
          fixed_weight_kg?: number | null
          price: number
          stock?: number
          unit?: string
          updated_at?: string
        }
        Update: {
          barcode?: string | null
          barcode_pending?: boolean
          category?: string | null
          cost_price?: number
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          low_stock_threshold?: number
          name?: string
          old_price?: number | null
          pack_weight_kg?: number | null
          fixed_weight_kg?: number | null
          price?: number
          stock?: number
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      products_stock_snapshot_5d: {
        Row: {
          agouza_stock_before: number | null
          batch_id: string | null
          id: string
          inventory_stock_before: number
          legacy_stock_before: number
          main_stock_before: number | null
          notes: string | null
          product_id: string
          reason: string | null
          snapped_at: string
          snapped_by: string | null
        }
        Insert: {
          agouza_stock_before?: number | null
          batch_id?: string | null
          id?: string
          inventory_stock_before: number
          legacy_stock_before: number
          main_stock_before?: number | null
          notes?: string | null
          product_id: string
          reason?: string | null
          snapped_at?: string
          snapped_by?: string | null
        }
        Update: {
          agouza_stock_before?: number | null
          batch_id?: string | null
          id?: string
          inventory_stock_before?: number
          legacy_stock_before?: number
          main_stock_before?: number | null
          notes?: string | null
          product_id?: string
          reason?: string | null
          snapped_at?: string
          snapped_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_stock_snapshot_5d_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_cost_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_stock_snapshot_5d_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_stock_snapshot_5d_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_agouza_readiness"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "products_stock_snapshot_5d_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "products_stock_snapshot_5d_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_reconciliation"
            referencedColumns: ["product_id"]
          },
        ]
      }
      profile_directory: {
        Row: {
          avatar_url: string | null
          full_name: string
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          full_name: string
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          full_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_directory_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          shipping_company_name: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name: string
          id: string
          shipping_company_name?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          shipping_company_name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      receipt_disposition_audit: {
        Row: {
          action: string
          created_at: string
          id: string
          kind: string
          performed_by: string | null
          performed_by_name: string | null
          reason: string | null
          ref_id: string
          ref_no: string | null
        }
        Insert: {
          action: string
          created_at?: string
          id?: string
          kind: string
          performed_by?: string | null
          performed_by_name?: string | null
          reason?: string | null
          ref_id: string
          ref_no?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          kind?: string
          performed_by?: string | null
          performed_by_name?: string | null
          reason?: string | null
          ref_id?: string
          ref_no?: string | null
        }
        Relationships: []
      }
      sales_kg_price_settings: {
        Row: {
          bone_meat_price: number
          created_at: string
          id: string
          meat_price: number
          processed_price: number
          singleton: boolean
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          bone_meat_price?: number
          created_at?: string
          id?: string
          meat_price?: number
          processed_price?: number
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          bone_meat_price?: number
          created_at?: string
          id?: string
          meat_price?: number
          processed_price?: number
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      sales_kg_price_versions: {
        Row: {
          bone_meat_price: number
          created_at: string
          created_by: string | null
          effective_from: string
          effective_to: string | null
          id: string
          meat_price: number
          processed_price: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          bone_meat_price?: number
          created_at?: string
          created_by?: string | null
          effective_from: string
          effective_to?: string | null
          id?: string
          meat_price?: number
          processed_price?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          bone_meat_price?: number
          created_at?: string
          created_by?: string | null
          effective_from?: string
          effective_to?: string | null
          id?: string
          meat_price?: number
          processed_price?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      sales_targets: {
        Row: {
          achieved_amount: number
          created_at: string
          id: string
          month: number
          target_amount: number
          updated_at: string
          user_id: string
          year: number
        }
        Insert: {
          achieved_amount?: number
          created_at?: string
          id?: string
          month: number
          target_amount?: number
          updated_at?: string
          user_id: string
          year: number
        }
        Update: {
          achieved_amount?: number
          created_at?: string
          id?: string
          month?: number
          target_amount?: number
          updated_at?: string
          user_id?: string
          year?: number
        }
        Relationships: []
      }
      separate_stock_movements: {
        Row: {
          created_at: string
          created_by: string | null
          direction: string
          id: string
          item_id: string
          quantity: number
          reason: string | null
          source_id: string
          source_line_id: string
          source_type: string
          stock_after: number
          stock_before: number
          store_name: string
          unit_cost: number | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          direction: string
          id?: string
          item_id: string
          quantity: number
          reason?: string | null
          source_id: string
          source_line_id: string
          source_type: string
          stock_after: number
          stock_before: number
          store_name: string
          unit_cost?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          direction?: string
          id?: string
          item_id?: string
          quantity?: number
          reason?: string | null
          source_id?: string
          source_line_id?: string
          source_type?: string
          stock_after?: number
          stock_before?: number
          store_name?: string
          unit_cost?: number | null
        }
        Relationships: []
      }
      slaughter_audit_log: {
        Row: {
          action: string
          batch_id: string | null
          id: string
          new_value: Json | null
          notes: string | null
          old_value: Json | null
          performed_at: string
          performed_by: string | null
          target_id: string | null
          target_type: string
          transfer_id: string | null
        }
        Insert: {
          action: string
          batch_id?: string | null
          id?: string
          new_value?: Json | null
          notes?: string | null
          old_value?: Json | null
          performed_at?: string
          performed_by?: string | null
          target_id?: string | null
          target_type: string
          transfer_id?: string | null
        }
        Update: {
          action?: string
          batch_id?: string | null
          id?: string
          new_value?: Json | null
          notes?: string | null
          old_value?: Json | null
          performed_at?: string
          performed_by?: string | null
          target_id?: string | null
          target_type?: string
          transfer_id?: string | null
        }
        Relationships: []
      }
      slaughter_batch_cost_breakdown: {
        Row: {
          birds_count: number
          birds_original_cost: number
          cost_per_kg: number
          created_at: string
          direct_expenses: number
          feed_cost: number
          live_batch_id: string | null
          mortality_cost: number
          other_costs: number
          slaughter_batch_id: string
          total_cost: number
          total_output_kg: number
          updated_at: string
        }
        Insert: {
          birds_count?: number
          birds_original_cost?: number
          cost_per_kg?: number
          created_at?: string
          direct_expenses?: number
          feed_cost?: number
          live_batch_id?: string | null
          mortality_cost?: number
          other_costs?: number
          slaughter_batch_id: string
          total_cost?: number
          total_output_kg?: number
          updated_at?: string
        }
        Update: {
          birds_count?: number
          birds_original_cost?: number
          cost_per_kg?: number
          created_at?: string
          direct_expenses?: number
          feed_cost?: number
          live_batch_id?: string | null
          mortality_cost?: number
          other_costs?: number
          slaughter_batch_id?: string
          total_cost?: number
          total_output_kg?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_batch_cost_breakdown_live_batch_id_fkey"
            columns: ["live_batch_id"]
            isOneToOne: false
            referencedRelation: "slaughter_live_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batch_cost_breakdown_live_batch_id_fkey"
            columns: ["live_batch_id"]
            isOneToOne: false
            referencedRelation: "v_available_live_ostrich"
            referencedColumns: ["receipt_id"]
          },
          {
            foreignKeyName: "slaughter_batch_cost_breakdown_slaughter_batch_id_fkey"
            columns: ["slaughter_batch_id"]
            isOneToOne: true
            referencedRelation: "slaughter_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      slaughter_batch_live_sources: {
        Row: {
          birds_count: number
          cost_per_bird_snapshot: number
          created_at: string
          created_by: string | null
          id: string
          live_receipt_id: string
          live_weight_kg: number | null
          notes: string | null
          reference_id: string | null
          slaughter_batch_id: string
          total_birds_cost: number
          updated_at: string
        }
        Insert: {
          birds_count: number
          cost_per_bird_snapshot?: number
          created_at?: string
          created_by?: string | null
          id?: string
          live_receipt_id: string
          live_weight_kg?: number | null
          notes?: string | null
          reference_id?: string | null
          slaughter_batch_id: string
          total_birds_cost?: number
          updated_at?: string
        }
        Update: {
          birds_count?: number
          cost_per_bird_snapshot?: number
          created_at?: string
          created_by?: string | null
          id?: string
          live_receipt_id?: string
          live_weight_kg?: number | null
          notes?: string | null
          reference_id?: string | null
          slaughter_batch_id?: string
          total_birds_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_batch_live_sources_live_receipt_id_fkey"
            columns: ["live_receipt_id"]
            isOneToOne: false
            referencedRelation: "slaughter_live_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batch_live_sources_live_receipt_id_fkey"
            columns: ["live_receipt_id"]
            isOneToOne: false
            referencedRelation: "v_available_live_ostrich"
            referencedColumns: ["receipt_id"]
          },
          {
            foreignKeyName: "slaughter_batch_live_sources_slaughter_batch_id_fkey"
            columns: ["slaughter_batch_id"]
            isOneToOne: false
            referencedRelation: "slaughter_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      slaughter_batch_outputs: {
        Row: {
          actual_weight_kg: number
          auto_cost_per_kg: number | null
          barcode: string | null
          batch_id: string
          branch_id: string | null
          created_at: string
          cut_name_ar: string
          damaged_weight_kg: number
          destination: string
          expiry_date: string | null
          id: string
          manual_cost_per_kg: number | null
          manual_sale_price_per_kg: number | null
          notes: string | null
          package_count: number
          price_edit_reason: string | null
          price_updated_at: string | null
          price_updated_by: string | null
          product_id: string | null
          quality_status: string
          quarantined_weight_kg: number
          received_at: string | null
          received_by: string | null
          received_inventory_item_id: string | null
          received_status: string
          received_warehouse_id: string | null
          reverse_movement_id: string | null
          reversed_at: string | null
          reversed_by: string | null
          standard_weight_kg: number
          suggested_sale_price_per_kg: number | null
          total_cost: number | null
          unit_cost: number
          unit_price: number
          variance_kg: number | null
          variance_pct: number | null
          yield_standard_id: string | null
        }
        Insert: {
          actual_weight_kg?: number
          auto_cost_per_kg?: number | null
          barcode?: string | null
          batch_id: string
          branch_id?: string | null
          created_at?: string
          cut_name_ar: string
          damaged_weight_kg?: number
          destination?: string
          expiry_date?: string | null
          id?: string
          manual_cost_per_kg?: number | null
          manual_sale_price_per_kg?: number | null
          notes?: string | null
          package_count?: number
          price_edit_reason?: string | null
          price_updated_at?: string | null
          price_updated_by?: string | null
          product_id?: string | null
          quality_status?: string
          quarantined_weight_kg?: number
          received_at?: string | null
          received_by?: string | null
          received_inventory_item_id?: string | null
          received_status?: string
          received_warehouse_id?: string | null
          reverse_movement_id?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          standard_weight_kg?: number
          suggested_sale_price_per_kg?: number | null
          total_cost?: number | null
          unit_cost?: number
          unit_price?: number
          variance_kg?: number | null
          variance_pct?: number | null
          yield_standard_id?: string | null
        }
        Update: {
          actual_weight_kg?: number
          auto_cost_per_kg?: number | null
          barcode?: string | null
          batch_id?: string
          branch_id?: string | null
          created_at?: string
          cut_name_ar?: string
          damaged_weight_kg?: number
          destination?: string
          expiry_date?: string | null
          id?: string
          manual_cost_per_kg?: number | null
          manual_sale_price_per_kg?: number | null
          notes?: string | null
          package_count?: number
          price_edit_reason?: string | null
          price_updated_at?: string | null
          price_updated_by?: string | null
          product_id?: string | null
          quality_status?: string
          quarantined_weight_kg?: number
          received_at?: string | null
          received_by?: string | null
          received_inventory_item_id?: string | null
          received_status?: string
          received_warehouse_id?: string | null
          reverse_movement_id?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          standard_weight_kg?: number
          suggested_sale_price_per_kg?: number | null
          total_cost?: number | null
          unit_cost?: number
          unit_price?: number
          variance_kg?: number | null
          variance_pct?: number | null
          yield_standard_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_batch_outputs_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "slaughter_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batch_outputs_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batch_outputs_received_inventory_item_id_fkey"
            columns: ["received_inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batch_outputs_received_inventory_item_id_fkey"
            columns: ["received_inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batch_outputs_received_inventory_item_id_fkey"
            columns: ["received_inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batch_outputs_received_inventory_item_id_fkey"
            columns: ["received_inventory_item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batch_outputs_received_inventory_item_id_fkey"
            columns: ["received_inventory_item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
          {
            foreignKeyName: "slaughter_batch_outputs_received_warehouse_id_fkey"
            columns: ["received_warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "slaughter_batch_outputs_received_warehouse_id_fkey"
            columns: ["received_warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batch_outputs_yield_standard_id_fkey"
            columns: ["yield_standard_id"]
            isOneToOne: false
            referencedRelation: "slaughter_yield_standards"
            referencedColumns: ["id"]
          },
        ]
      }
      slaughter_batches: {
        Row: {
          actual_yield_pct: number | null
          approval_status: string
          approved_at: string | null
          approved_by: string | null
          batch_number: string
          birds_slaughtered: number
          butcher_1_id: string | null
          butcher_2_id: string | null
          butcher_3_id: string | null
          cost_allocation_done: boolean
          cost_allocation_ref: string | null
          cost_locked_at: string | null
          cost_locked_by: string | null
          cost_per_bird_snapshot: number
          cost_per_kg_meat: number
          created_at: string
          created_by: string | null
          direct_slaughter_expenses: number
          end_time: string | null
          evaluation_approval_note: string | null
          evaluation_approved_at: string | null
          evaluation_approved_by: string | null
          evaluation_saved_at: string | null
          evaluation_saved_by: string | null
          evaluation_snapshot: Json | null
          evaluation_status: string
          id: string
          live_receipt_id: string | null
          low_yield_approval_at: string | null
          low_yield_approval_by: string | null
          low_yield_approval_note: string | null
          low_yield_requested_at: string | null
          low_yield_requested_by: string | null
          notes: string | null
          pre_slaughter_dead: number
          rejected_at: string | null
          rejected_birds: number
          rejected_by: string | null
          rejection_reason: string | null
          shift: string
          slaughter_date: string
          start_time: string | null
          status: string
          total_allocatable_cost: number
          total_birds_cost: number
          total_live_weight_kg: number
          total_meat_kg: number
          total_waste_kg: number
          transfer_status: string | null
          updated_at: string
        }
        Insert: {
          actual_yield_pct?: number | null
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          batch_number: string
          birds_slaughtered?: number
          butcher_1_id?: string | null
          butcher_2_id?: string | null
          butcher_3_id?: string | null
          cost_allocation_done?: boolean
          cost_allocation_ref?: string | null
          cost_locked_at?: string | null
          cost_locked_by?: string | null
          cost_per_bird_snapshot?: number
          cost_per_kg_meat?: number
          created_at?: string
          created_by?: string | null
          direct_slaughter_expenses?: number
          end_time?: string | null
          evaluation_approval_note?: string | null
          evaluation_approved_at?: string | null
          evaluation_approved_by?: string | null
          evaluation_saved_at?: string | null
          evaluation_saved_by?: string | null
          evaluation_snapshot?: Json | null
          evaluation_status?: string
          id?: string
          live_receipt_id?: string | null
          low_yield_approval_at?: string | null
          low_yield_approval_by?: string | null
          low_yield_approval_note?: string | null
          low_yield_requested_at?: string | null
          low_yield_requested_by?: string | null
          notes?: string | null
          pre_slaughter_dead?: number
          rejected_at?: string | null
          rejected_birds?: number
          rejected_by?: string | null
          rejection_reason?: string | null
          shift?: string
          slaughter_date?: string
          start_time?: string | null
          status?: string
          total_allocatable_cost?: number
          total_birds_cost?: number
          total_live_weight_kg?: number
          total_meat_kg?: number
          total_waste_kg?: number
          transfer_status?: string | null
          updated_at?: string
        }
        Update: {
          actual_yield_pct?: number | null
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          batch_number?: string
          birds_slaughtered?: number
          butcher_1_id?: string | null
          butcher_2_id?: string | null
          butcher_3_id?: string | null
          cost_allocation_done?: boolean
          cost_allocation_ref?: string | null
          cost_locked_at?: string | null
          cost_locked_by?: string | null
          cost_per_bird_snapshot?: number
          cost_per_kg_meat?: number
          created_at?: string
          created_by?: string | null
          direct_slaughter_expenses?: number
          end_time?: string | null
          evaluation_approval_note?: string | null
          evaluation_approved_at?: string | null
          evaluation_approved_by?: string | null
          evaluation_saved_at?: string | null
          evaluation_saved_by?: string | null
          evaluation_snapshot?: Json | null
          evaluation_status?: string
          id?: string
          live_receipt_id?: string | null
          low_yield_approval_at?: string | null
          low_yield_approval_by?: string | null
          low_yield_approval_note?: string | null
          low_yield_requested_at?: string | null
          low_yield_requested_by?: string | null
          notes?: string | null
          pre_slaughter_dead?: number
          rejected_at?: string | null
          rejected_birds?: number
          rejected_by?: string | null
          rejection_reason?: string | null
          shift?: string
          slaughter_date?: string
          start_time?: string | null
          status?: string
          total_allocatable_cost?: number
          total_birds_cost?: number
          total_live_weight_kg?: number
          total_meat_kg?: number
          total_waste_kg?: number
          transfer_status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_batches_butcher_1_id_fkey"
            columns: ["butcher_1_id"]
            isOneToOne: false
            referencedRelation: "slaughter_workers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batches_butcher_2_id_fkey"
            columns: ["butcher_2_id"]
            isOneToOne: false
            referencedRelation: "slaughter_workers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batches_butcher_3_id_fkey"
            columns: ["butcher_3_id"]
            isOneToOne: false
            referencedRelation: "slaughter_workers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batches_live_receipt_id_fkey"
            columns: ["live_receipt_id"]
            isOneToOne: false
            referencedRelation: "slaughter_live_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batches_live_receipt_id_fkey"
            columns: ["live_receipt_id"]
            isOneToOne: false
            referencedRelation: "v_available_live_ostrich"
            referencedColumns: ["receipt_id"]
          },
        ]
      }
      slaughter_branch_transfers: {
        Row: {
          batch_id: string
          branch_id: string
          created_at: string
          cut_name_ar: string
          id: string
          notes: string | null
          output_id: string | null
          received_by: string | null
          status: string
          total_value: number | null
          transferred_at: string
          unit_price: number
          weight_kg: number
        }
        Insert: {
          batch_id: string
          branch_id: string
          created_at?: string
          cut_name_ar: string
          id?: string
          notes?: string | null
          output_id?: string | null
          received_by?: string | null
          status?: string
          total_value?: number | null
          transferred_at?: string
          unit_price?: number
          weight_kg?: number
        }
        Update: {
          batch_id?: string
          branch_id?: string
          created_at?: string
          cut_name_ar?: string
          id?: string
          notes?: string | null
          output_id?: string | null
          received_by?: string | null
          status?: string
          total_value?: number | null
          transferred_at?: string
          unit_price?: number
          weight_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_branch_transfers_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "slaughter_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_branch_transfers_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_branch_transfers_output_id_fkey"
            columns: ["output_id"]
            isOneToOne: false
            referencedRelation: "slaughter_batch_outputs"
            referencedColumns: ["id"]
          },
        ]
      }
      slaughter_cost_allocation_lines: {
        Row: {
          allocated_cost: number
          allocation_id: string
          birds_at_allocation: number
          created_at: string
          id: string
          receipt_id: string
          share_ratio: number
        }
        Insert: {
          allocated_cost?: number
          allocation_id: string
          birds_at_allocation?: number
          created_at?: string
          id?: string
          receipt_id: string
          share_ratio?: number
        }
        Update: {
          allocated_cost?: number
          allocation_id?: string
          birds_at_allocation?: number
          created_at?: string
          id?: string
          receipt_id?: string
          share_ratio?: number
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_cost_allocation_lines_allocation_id_fkey"
            columns: ["allocation_id"]
            isOneToOne: false
            referencedRelation: "slaughter_cost_allocations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_cost_allocation_lines_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "slaughter_live_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_cost_allocation_lines_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "v_available_live_ostrich"
            referencedColumns: ["receipt_id"]
          },
        ]
      }
      slaughter_cost_allocations: {
        Row: {
          created_at: string
          created_by: string | null
          distribution_method: string
          event_date: string
          event_type: string
          excluded_receipt_id: string | null
          id: string
          notes: string | null
          reversed_at: string | null
          reversed_by: string | null
          source_id: string
          source_table: string
          status: string
          total_cost: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          distribution_method?: string
          event_date?: string
          event_type: string
          excluded_receipt_id?: string | null
          id?: string
          notes?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          source_id: string
          source_table: string
          status?: string
          total_cost?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          distribution_method?: string
          event_date?: string
          event_type?: string
          excluded_receipt_id?: string | null
          id?: string
          notes?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          source_id?: string
          source_table?: string
          status?: string
          total_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_cost_allocations_excluded_receipt_id_fkey"
            columns: ["excluded_receipt_id"]
            isOneToOne: false
            referencedRelation: "slaughter_live_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_cost_allocations_excluded_receipt_id_fkey"
            columns: ["excluded_receipt_id"]
            isOneToOne: false
            referencedRelation: "v_available_live_ostrich"
            referencedColumns: ["receipt_id"]
          },
        ]
      }
      slaughter_custody_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity: string
          entity_id: string | null
          id: string
          payload: Json | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: string
          payload?: Json | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: string
          payload?: Json | null
        }
        Relationships: []
      }
      slaughter_custody_comments: {
        Row: {
          attachment_url: string | null
          author_id: string
          body: string
          created_at: string
          expense_id: string
          id: string
          is_clarification_request: boolean
        }
        Insert: {
          attachment_url?: string | null
          author_id?: string
          body: string
          created_at?: string
          expense_id: string
          id?: string
          is_clarification_request?: boolean
        }
        Update: {
          attachment_url?: string | null
          author_id?: string
          body?: string
          created_at?: string
          expense_id?: string
          id?: string
          is_clarification_request?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_custody_comments_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "slaughter_custody_expenses"
            referencedColumns: ["id"]
          },
        ]
      }
      slaughter_custody_expense_categories: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          label: string
        }
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          label: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          label?: string
        }
        Relationships: []
      }
      slaughter_custody_expenses: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          beneficiary: string | null
          category: string
          created_at: string
          created_by: string
          description: string
          expense_date: string
          has_invoice: boolean
          id: string
          notes: string | null
          over_limit: boolean
          payment_method: Database["public"]["Enums"]["slaughter_custody_payment_method"]
          receipt_url: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["slaughter_custody_status"]
          updated_at: string
          vehicle_label: string | null
          vehicle_plate: string | null
          week_start_date: string | null
        }
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          beneficiary?: string | null
          category: string
          created_at?: string
          created_by?: string
          description: string
          expense_date?: string
          has_invoice?: boolean
          id?: string
          notes?: string | null
          over_limit?: boolean
          payment_method: Database["public"]["Enums"]["slaughter_custody_payment_method"]
          receipt_url?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["slaughter_custody_status"]
          updated_at?: string
          vehicle_label?: string | null
          vehicle_plate?: string | null
          week_start_date?: string | null
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          beneficiary?: string | null
          category?: string
          created_at?: string
          created_by?: string
          description?: string
          expense_date?: string
          has_invoice?: boolean
          id?: string
          notes?: string | null
          over_limit?: boolean
          payment_method?: Database["public"]["Enums"]["slaughter_custody_payment_method"]
          receipt_url?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["slaughter_custody_status"]
          updated_at?: string
          vehicle_label?: string | null
          vehicle_plate?: string | null
          week_start_date?: string | null
        }
        Relationships: []
      }
      slaughter_custody_opening_balances: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          as_of_date: string
          bank_transfer_amount: number
          cash_amount: number
          created_at: string
          created_by: string
          id: string
          instapay_amount: number
          notes: string | null
          source_lab_movement_id: string | null
          source_main_txn_id: string | null
          status: Database["public"]["Enums"]["slaughter_custody_status"]
          total_amount: number
          updated_at: string
          vodafone_cash_amount: number
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          as_of_date: string
          bank_transfer_amount?: number
          cash_amount?: number
          created_at?: string
          created_by?: string
          id?: string
          instapay_amount?: number
          notes?: string | null
          source_lab_movement_id?: string | null
          source_main_txn_id?: string | null
          status?: Database["public"]["Enums"]["slaughter_custody_status"]
          total_amount?: number
          updated_at?: string
          vodafone_cash_amount?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          as_of_date?: string
          bank_transfer_amount?: number
          cash_amount?: number
          created_at?: string
          created_by?: string
          id?: string
          instapay_amount?: number
          notes?: string | null
          source_lab_movement_id?: string | null
          source_main_txn_id?: string | null
          status?: Database["public"]["Enums"]["slaughter_custody_status"]
          total_amount?: number
          updated_at?: string
          vodafone_cash_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_custody_opening_balances_source_main_txn_id_fkey"
            columns: ["source_main_txn_id"]
            isOneToOne: false
            referencedRelation: "main_treasury_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      slaughter_custody_week_closures: {
        Row: {
          closed_at: string
          closed_by: string
          created_at: string
          id: string
          is_open: boolean
          notes: string | null
          reopen_reason: string | null
          reopened_at: string | null
          reopened_by: string | null
          total_approved: number | null
          total_rejected: number | null
          week_end_date: string
          week_start_date: string
        }
        Insert: {
          closed_at?: string
          closed_by?: string
          created_at?: string
          id?: string
          is_open?: boolean
          notes?: string | null
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          total_approved?: number | null
          total_rejected?: number | null
          week_end_date: string
          week_start_date: string
        }
        Update: {
          closed_at?: string
          closed_by?: string
          created_at?: string
          id?: string
          is_open?: boolean
          notes?: string | null
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          total_approved?: number | null
          total_rejected?: number | null
          week_end_date?: string
          week_start_date?: string
        }
        Relationships: []
      }
      slaughter_custody_weekly_limits: {
        Row: {
          created_at: string
          id: string
          limit_amount: number
          notes: string | null
          set_by: string
          updated_at: string
          week_end_date: string
          week_start_date: string
        }
        Insert: {
          created_at?: string
          id?: string
          limit_amount: number
          notes?: string | null
          set_by?: string
          updated_at?: string
          week_end_date: string
          week_start_date: string
        }
        Update: {
          created_at?: string
          id?: string
          limit_amount?: number
          notes?: string | null
          set_by?: string
          updated_at?: string
          week_end_date?: string
          week_start_date?: string
        }
        Relationships: []
      }
      slaughter_internal_prices: {
        Row: {
          created_at: string
          created_by: string | null
          effective_from: string
          id: string
          is_active: boolean
          notes: string | null
          price_per_kg: number
          product_name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          price_per_kg: number
          product_name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          price_per_kg?: number
          product_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      slaughter_live_birds: {
        Row: {
          bird_index: number
          created_at: string
          feed_cost: number
          id: string
          live_weight_kg: number
          notes: string | null
          purchase_cost: number
          purchase_time: string | null
          receipt_id: string
          slaughter_weight_kg: number
        }
        Insert: {
          bird_index: number
          created_at?: string
          feed_cost?: number
          id?: string
          live_weight_kg?: number
          notes?: string | null
          purchase_cost?: number
          purchase_time?: string | null
          receipt_id: string
          slaughter_weight_kg?: number
        }
        Update: {
          bird_index?: number
          created_at?: string
          feed_cost?: number
          id?: string
          live_weight_kg?: number
          notes?: string | null
          purchase_cost?: number
          purchase_time?: string | null
          receipt_id?: string
          slaughter_weight_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_live_birds_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "slaughter_live_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_live_birds_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "v_available_live_ostrich"
            referencedColumns: ["receipt_id"]
          },
        ]
      }
      slaughter_live_mortality: {
        Row: {
          cost_per_bird_before: number
          created_at: string
          created_by: string | null
          dead_count: number
          id: string
          live_batch_id: string
          load_on_remaining: boolean
          mortality_date: string
          notes: string | null
          reason: string | null
          reference_id: string
          reversal_reason: string | null
          reversed_at: string | null
          reversed_by: string | null
          total_loss_cost: number
        }
        Insert: {
          cost_per_bird_before?: number
          created_at?: string
          created_by?: string | null
          dead_count: number
          id?: string
          live_batch_id: string
          load_on_remaining?: boolean
          mortality_date?: string
          notes?: string | null
          reason?: string | null
          reference_id: string
          reversal_reason?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          total_loss_cost?: number
        }
        Update: {
          cost_per_bird_before?: number
          created_at?: string
          created_by?: string | null
          dead_count?: number
          id?: string
          live_batch_id?: string
          load_on_remaining?: boolean
          mortality_date?: string
          notes?: string | null
          reason?: string | null
          reference_id?: string
          reversal_reason?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          total_loss_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_live_mortality_live_batch_id_fkey"
            columns: ["live_batch_id"]
            isOneToOne: false
            referencedRelation: "slaughter_live_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_live_mortality_live_batch_id_fkey"
            columns: ["live_batch_id"]
            isOneToOne: false
            referencedRelation: "v_available_live_ostrich"
            referencedColumns: ["receipt_id"]
          },
        ]
      }
      slaughter_live_receipts: {
        Row: {
          archive_reason: string | null
          archived: boolean
          archived_at: string | null
          avg_age_days: number | null
          avg_weight_kg: number | null
          bird_count: number
          cost_per_bird_current: number
          created_at: string
          created_by: string | null
          current_alive_count: number
          dead_on_arrival: number
          excluded_from_costing: boolean
          farm_transfer_id: string | null
          feed_cost_loaded: number
          id: string
          manual_available_adjustment: number
          mortality_cost_loaded: number
          mortality_count: number
          notes: string | null
          opening_cost_total: number
          other_costs_loaded: number
          price_per_kg: number
          receipt_date: string
          receipt_number: string
          source_name: string | null
          source_type: string
          status: string
          total_batch_cost: number
          total_cost: number | null
          total_weight_kg: number
          updated_at: string
          vet_check_passed: boolean
          vet_notes: string | null
        }
        Insert: {
          archive_reason?: string | null
          archived?: boolean
          archived_at?: string | null
          avg_age_days?: number | null
          avg_weight_kg?: number | null
          bird_count?: number
          cost_per_bird_current?: number
          created_at?: string
          created_by?: string | null
          current_alive_count?: number
          dead_on_arrival?: number
          excluded_from_costing?: boolean
          farm_transfer_id?: string | null
          feed_cost_loaded?: number
          id?: string
          manual_available_adjustment?: number
          mortality_cost_loaded?: number
          mortality_count?: number
          notes?: string | null
          opening_cost_total?: number
          other_costs_loaded?: number
          price_per_kg?: number
          receipt_date?: string
          receipt_number: string
          source_name?: string | null
          source_type?: string
          status?: string
          total_batch_cost?: number
          total_cost?: number | null
          total_weight_kg?: number
          updated_at?: string
          vet_check_passed?: boolean
          vet_notes?: string | null
        }
        Update: {
          archive_reason?: string | null
          archived?: boolean
          archived_at?: string | null
          avg_age_days?: number | null
          avg_weight_kg?: number | null
          bird_count?: number
          cost_per_bird_current?: number
          created_at?: string
          created_by?: string | null
          current_alive_count?: number
          dead_on_arrival?: number
          excluded_from_costing?: boolean
          farm_transfer_id?: string | null
          feed_cost_loaded?: number
          id?: string
          manual_available_adjustment?: number
          mortality_cost_loaded?: number
          mortality_count?: number
          notes?: string | null
          opening_cost_total?: number
          other_costs_loaded?: number
          price_per_kg?: number
          receipt_date?: string
          receipt_number?: string
          source_name?: string | null
          source_type?: string
          status?: string
          total_batch_cost?: number
          total_cost?: number | null
          total_weight_kg?: number
          updated_at?: string
          vet_check_passed?: boolean
          vet_notes?: string | null
        }
        Relationships: []
      }
      slaughter_live_sales: {
        Row: {
          amount_paid: number
          bird_count: number
          breakeven_per_kg: number
          cost_source: string
          created_at: string
          created_by: string | null
          customer_name: string | null
          customer_phone: string | null
          id: string
          live_bird_id: string | null
          live_receipt_id: string
          net_profit: number | null
          notes: string | null
          payment_method: string
          price_per_kg: number
          sale_date: string
          sale_number: string
          sale_weight_kg: number
          total_cost_at_sale: number
          total_sale: number | null
          unit_cost_at_sale: number
          updated_at: string
        }
        Insert: {
          amount_paid?: number
          bird_count?: number
          breakeven_per_kg?: number
          cost_source?: string
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          id?: string
          live_bird_id?: string | null
          live_receipt_id: string
          net_profit?: number | null
          notes?: string | null
          payment_method?: string
          price_per_kg: number
          sale_date?: string
          sale_number: string
          sale_weight_kg: number
          total_cost_at_sale?: number
          total_sale?: number | null
          unit_cost_at_sale?: number
          updated_at?: string
        }
        Update: {
          amount_paid?: number
          bird_count?: number
          breakeven_per_kg?: number
          cost_source?: string
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          id?: string
          live_bird_id?: string | null
          live_receipt_id?: string
          net_profit?: number | null
          notes?: string | null
          payment_method?: string
          price_per_kg?: number
          sale_date?: string
          sale_number?: string
          sale_weight_kg?: number
          total_cost_at_sale?: number
          total_sale?: number | null
          unit_cost_at_sale?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_live_sales_live_bird_id_fkey"
            columns: ["live_bird_id"]
            isOneToOne: false
            referencedRelation: "slaughter_live_birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_live_sales_live_receipt_id_fkey"
            columns: ["live_receipt_id"]
            isOneToOne: false
            referencedRelation: "slaughter_live_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_live_sales_live_receipt_id_fkey"
            columns: ["live_receipt_id"]
            isOneToOne: false
            referencedRelation: "v_available_live_ostrich"
            referencedColumns: ["receipt_id"]
          },
        ]
      }
      slaughter_live_stock_adjustments: {
        Row: {
          adjustment_date: string
          created_at: string
          created_by: string | null
          delta: number
          id: string
          new_balance: number
          reason: string | null
        }
        Insert: {
          adjustment_date?: string
          created_at?: string
          created_by?: string | null
          delta: number
          id?: string
          new_balance: number
          reason?: string | null
        }
        Update: {
          adjustment_date?: string
          created_at?: string
          created_by?: string | null
          delta?: number
          id?: string
          new_balance?: number
          reason?: string | null
        }
        Relationships: []
      }
      slaughter_ostrich_feed_consumption: {
        Row: {
          birds_count_at_time: number
          consumption_date: string
          created_at: string
          created_by: string | null
          feed_inventory_id: string
          feed_name: string
          id: string
          live_batch_id: string
          notes: string | null
          quantity_kg: number
          reference_id: string
          responsible_user_id: string | null
          reversal_reason: string | null
          reversed_at: string | null
          reversed_by: string | null
          stock_after: number
          stock_before: number
          total_cost: number
          unit_cost: number
        }
        Insert: {
          birds_count_at_time?: number
          consumption_date?: string
          created_at?: string
          created_by?: string | null
          feed_inventory_id: string
          feed_name: string
          id?: string
          live_batch_id: string
          notes?: string | null
          quantity_kg: number
          reference_id: string
          responsible_user_id?: string | null
          reversal_reason?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          stock_after?: number
          stock_before?: number
          total_cost?: number
          unit_cost?: number
        }
        Update: {
          birds_count_at_time?: number
          consumption_date?: string
          created_at?: string
          created_by?: string | null
          feed_inventory_id?: string
          feed_name?: string
          id?: string
          live_batch_id?: string
          notes?: string | null
          quantity_kg?: number
          reference_id?: string
          responsible_user_id?: string | null
          reversal_reason?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          stock_after?: number
          stock_before?: number
          total_cost?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_ostrich_feed_consumption_feed_inventory_id_fkey"
            columns: ["feed_inventory_id"]
            isOneToOne: false
            referencedRelation: "slaughterhouse_feed_inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_ostrich_feed_consumption_live_batch_id_fkey"
            columns: ["live_batch_id"]
            isOneToOne: false
            referencedRelation: "slaughter_live_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_ostrich_feed_consumption_live_batch_id_fkey"
            columns: ["live_batch_id"]
            isOneToOne: false
            referencedRelation: "v_available_live_ostrich"
            referencedColumns: ["receipt_id"]
          },
        ]
      }
      slaughter_output_price_audit: {
        Row: {
          batch_id: string
          changed_at: string
          changed_by: string | null
          field: string
          id: string
          new_value: number | null
          old_value: number | null
          output_id: string
          product_id: string | null
          reason: string | null
        }
        Insert: {
          batch_id: string
          changed_at?: string
          changed_by?: string | null
          field: string
          id?: string
          new_value?: number | null
          old_value?: number | null
          output_id: string
          product_id?: string | null
          reason?: string | null
        }
        Update: {
          batch_id?: string
          changed_at?: string
          changed_by?: string | null
          field?: string
          id?: string
          new_value?: number | null
          old_value?: number | null
          output_id?: string
          product_id?: string | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_output_price_audit_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "slaughter_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_output_price_audit_output_id_fkey"
            columns: ["output_id"]
            isOneToOne: false
            referencedRelation: "slaughter_batch_outputs"
            referencedColumns: ["id"]
          },
        ]
      }
      slaughter_output_product_map: {
        Row: {
          created_at: string
          cut_name_norm: string
          cut_name_sample: string
          product_id: string | null
          seeded: boolean
        }
        Insert: {
          created_at?: string
          cut_name_norm: string
          cut_name_sample: string
          product_id?: string | null
          seeded?: boolean
        }
        Update: {
          created_at?: string
          cut_name_norm?: string
          cut_name_sample?: string
          product_id?: string | null
          seeded?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_output_product_map_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_cost_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_output_product_map_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_output_product_map_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_agouza_readiness"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "slaughter_output_product_map_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "slaughter_output_product_map_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_reconciliation"
            referencedColumns: ["product_id"]
          },
        ]
      }
      slaughter_payroll_settings: {
        Row: {
          bonus_per_bird: number
          bonus_threshold_birds: number
          id: string
          lead_share_pct: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          bonus_per_bird?: number
          bonus_threshold_birds?: number
          id?: string
          lead_share_pct?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          bonus_per_bird?: number
          bonus_threshold_birds?: number
          id?: string
          lead_share_pct?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      slaughter_quality_checks: {
        Row: {
          check_date: string
          check_type: string
          corrective_action: string | null
          created_at: string
          created_by: string | null
          id: string
          inspector_name: string
          microbiological_result: string | null
          notes: string | null
          ph_level: number | null
          related_batch_id: string | null
          related_receipt_id: string | null
          result: string
          temperature_c: number | null
          visual_inspection: string | null
        }
        Insert: {
          check_date?: string
          check_type?: string
          corrective_action?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          inspector_name: string
          microbiological_result?: string | null
          notes?: string | null
          ph_level?: number | null
          related_batch_id?: string | null
          related_receipt_id?: string | null
          result?: string
          temperature_c?: number | null
          visual_inspection?: string | null
        }
        Update: {
          check_date?: string
          check_type?: string
          corrective_action?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          inspector_name?: string
          microbiological_result?: string | null
          notes?: string | null
          ph_level?: number | null
          related_batch_id?: string | null
          related_receipt_id?: string | null
          result?: string
          temperature_c?: number | null
          visual_inspection?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_quality_checks_related_batch_id_fkey"
            columns: ["related_batch_id"]
            isOneToOne: false
            referencedRelation: "slaughter_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_quality_checks_related_receipt_id_fkey"
            columns: ["related_receipt_id"]
            isOneToOne: false
            referencedRelation: "slaughter_live_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_quality_checks_related_receipt_id_fkey"
            columns: ["related_receipt_id"]
            isOneToOne: false
            referencedRelation: "v_available_live_ostrich"
            referencedColumns: ["receipt_id"]
          },
        ]
      }
      slaughter_settings: {
        Row: {
          created_at: string
          id: string
          low_yield_threshold: number
          notify_on_low_yield: boolean
          updated_at: string
          updated_by: string | null
          warning_yield_threshold: number
          yield_cut_names: string[]
        }
        Insert: {
          created_at?: string
          id?: string
          low_yield_threshold?: number
          notify_on_low_yield?: boolean
          updated_at?: string
          updated_by?: string | null
          warning_yield_threshold?: number
          yield_cut_names?: string[]
        }
        Update: {
          created_at?: string
          id?: string
          low_yield_threshold?: number
          notify_on_low_yield?: boolean
          updated_at?: string
          updated_by?: string | null
          warning_yield_threshold?: number
          yield_cut_names?: string[]
        }
        Relationships: []
      }
      slaughter_worker_logs: {
        Row: {
          batch_id: string | null
          birds_processed: number
          created_at: string
          hours_worked: number
          id: string
          log_date: string
          notes: string | null
          performance_rating: number | null
          worker_id: string
        }
        Insert: {
          batch_id?: string | null
          birds_processed?: number
          created_at?: string
          hours_worked?: number
          id?: string
          log_date?: string
          notes?: string | null
          performance_rating?: number | null
          worker_id: string
        }
        Update: {
          batch_id?: string | null
          birds_processed?: number
          created_at?: string
          hours_worked?: number
          id?: string
          log_date?: string
          notes?: string | null
          performance_rating?: number | null
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_worker_logs_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "slaughter_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_worker_logs_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "slaughter_workers"
            referencedColumns: ["id"]
          },
        ]
      }
      slaughter_workers: {
        Row: {
          created_at: string
          daily_wage: number
          full_name: string
          hire_date: string | null
          id: string
          is_active: boolean
          lead_rank: number | null
          monthly_base_salary: number
          national_id: string | null
          notes: string | null
          phone: string | null
          role: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          daily_wage?: number
          full_name: string
          hire_date?: string | null
          id?: string
          is_active?: boolean
          lead_rank?: number | null
          monthly_base_salary?: number
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          role?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          daily_wage?: number
          full_name?: string
          hire_date?: string | null
          id?: string
          is_active?: boolean
          lead_rank?: number | null
          monthly_base_salary?: number
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      slaughter_yield_standards: {
        Row: {
          barcode: string | null
          category: string | null
          created_at: string
          cut_name_ar: string
          cut_name_en: string | null
          display_order: number
          id: string
          is_active: boolean
          material_code: string | null
          min_acceptable_yield_pct: number | null
          notes: string | null
          package_size_kg: number | null
          price_per_kg: number | null
          product_id: string | null
          standard_kg_per_bird: number | null
          standard_yield_pct: number
          updated_at: string
        }
        Insert: {
          barcode?: string | null
          category?: string | null
          created_at?: string
          cut_name_ar: string
          cut_name_en?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          material_code?: string | null
          min_acceptable_yield_pct?: number | null
          notes?: string | null
          package_size_kg?: number | null
          price_per_kg?: number | null
          product_id?: string | null
          standard_kg_per_bird?: number | null
          standard_yield_pct?: number
          updated_at?: string
        }
        Update: {
          barcode?: string | null
          category?: string | null
          created_at?: string
          cut_name_ar?: string
          cut_name_en?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          material_code?: string | null
          min_acceptable_yield_pct?: number | null
          notes?: string | null
          package_size_kg?: number | null
          price_per_kg?: number | null
          product_id?: string | null
          standard_kg_per_bird?: number | null
          standard_yield_pct?: number
          updated_at?: string
        }
        Relationships: []
      }
      slaughterhouse_feed_audit_log: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          feed_id: string | null
          id: string
          movement_id: string | null
          performed_by: string | null
        }
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          feed_id?: string | null
          id?: string
          movement_id?: string | null
          performed_by?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          feed_id?: string | null
          id?: string
          movement_id?: string | null
          performed_by?: string | null
        }
        Relationships: []
      }
      slaughterhouse_feed_inventory: {
        Row: {
          created_at: string
          current_kg: number
          feed_name: string
          feed_product_id: string | null
          id: string
          last_unit_cost: number
          notes: string | null
          raw_material_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          current_kg?: number
          feed_name: string
          feed_product_id?: string | null
          id?: string
          last_unit_cost?: number
          notes?: string | null
          raw_material_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_kg?: number
          feed_name?: string
          feed_product_id?: string | null
          id?: string
          last_unit_cost?: number
          notes?: string | null
          raw_material_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "slaughterhouse_feed_inventory_feed_product_id_fkey"
            columns: ["feed_product_id"]
            isOneToOne: false
            referencedRelation: "feed_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughterhouse_feed_inventory_raw_material_id_fkey"
            columns: ["raw_material_id"]
            isOneToOne: false
            referencedRelation: "feed_raw_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      slaughterhouse_feed_movements: {
        Row: {
          created_at: string
          feed_id: string
          id: string
          invoice_no: string | null
          movement_type: string
          notes: string | null
          performed_at: string
          performed_by: string | null
          quantity_kg: number
          reference_no: string | null
          source_id: string | null
          source_type: string
          total_cost: number
          unit_cost: number
        }
        Insert: {
          created_at?: string
          feed_id: string
          id?: string
          invoice_no?: string | null
          movement_type: string
          notes?: string | null
          performed_at?: string
          performed_by?: string | null
          quantity_kg: number
          reference_no?: string | null
          source_id?: string | null
          source_type?: string
          total_cost?: number
          unit_cost?: number
        }
        Update: {
          created_at?: string
          feed_id?: string
          id?: string
          invoice_no?: string | null
          movement_type?: string
          notes?: string | null
          performed_at?: string
          performed_by?: string | null
          quantity_kg?: number
          reference_no?: string | null
          source_id?: string | null
          source_type?: string
          total_cost?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "slaughterhouse_feed_movements_feed_id_fkey"
            columns: ["feed_id"]
            isOneToOne: false
            referencedRelation: "slaughterhouse_feed_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      social_ads_campaign_snapshots: {
        Row: {
          account_id: string
          campaign_name: string
          cost_per_result: number | null
          cpc_all: number | null
          cpm: number | null
          created_at: string
          ctr_all_pct: number | null
          id: string
          impressions: number | null
          link_clicks: number | null
          period_end: string
          period_start: string
          purchases: number | null
          reach: number | null
          result_type: string | null
          results: number | null
          spend_egp: number | null
          status: string | null
          updated_at: string
        }
        Insert: {
          account_id: string
          campaign_name: string
          cost_per_result?: number | null
          cpc_all?: number | null
          cpm?: number | null
          created_at?: string
          ctr_all_pct?: number | null
          id?: string
          impressions?: number | null
          link_clicks?: number | null
          period_end: string
          period_start: string
          purchases?: number | null
          reach?: number | null
          result_type?: string | null
          results?: number | null
          spend_egp?: number | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          account_id?: string
          campaign_name?: string
          cost_per_result?: number | null
          cpc_all?: number | null
          cpm?: number | null
          created_at?: string
          ctr_all_pct?: number | null
          id?: string
          impressions?: number | null
          link_clicks?: number | null
          period_end?: string
          period_start?: string
          purchases?: number | null
          reach?: number | null
          result_type?: string | null
          results?: number | null
          spend_egp?: number | null
          status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      social_ads_daily_snapshots: {
        Row: {
          account_id: string
          account_name: string | null
          cpc: number | null
          cpm: number | null
          created_at: string
          ctr_pct: number | null
          currency: string | null
          day: string
          exported_at: string | null
          id: string
          impressions: number | null
          link_clicks: number | null
          messaging_results: number | null
          meta_purchases: number | null
          notes: string | null
          reach_sum_not_deduped: number | null
          source_system: string | null
          spend: number | null
          updated_at: string
        }
        Insert: {
          account_id: string
          account_name?: string | null
          cpc?: number | null
          cpm?: number | null
          created_at?: string
          ctr_pct?: number | null
          currency?: string | null
          day: string
          exported_at?: string | null
          id?: string
          impressions?: number | null
          link_clicks?: number | null
          messaging_results?: number | null
          meta_purchases?: number | null
          notes?: string | null
          reach_sum_not_deduped?: number | null
          source_system?: string | null
          spend?: number | null
          updated_at?: string
        }
        Update: {
          account_id?: string
          account_name?: string | null
          cpc?: number | null
          cpm?: number | null
          created_at?: string
          ctr_pct?: number | null
          currency?: string | null
          day?: string
          exported_at?: string | null
          id?: string
          impressions?: number | null
          link_clicks?: number | null
          messaging_results?: number | null
          meta_purchases?: number | null
          notes?: string | null
          reach_sum_not_deduped?: number | null
          source_system?: string | null
          spend?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      social_ads_weekly_snapshots: {
        Row: {
          account_id: string
          account_name: string | null
          active_campaigns: number | null
          best_cpr_campaign: string | null
          best_cpr_value: number | null
          cost_per_messaging_result: number | null
          cpc: number | null
          cpm: number | null
          created_at: string
          ctr_pct: number | null
          currency: string | null
          exported_at: string | null
          id: string
          impressions: number | null
          link_clicks: number | null
          messaging_results: number | null
          meta_purchases: number | null
          notes: string | null
          page_messages_started: number | null
          page_new_contacts: number | null
          page_new_follows: number | null
          page_unfollows: number | null
          page_visits: number | null
          period_end: string
          period_start: string
          reach_sum_not_deduped: number | null
          source_system: string | null
          spend: number | null
          top_spend_campaign: string | null
          updated_at: string
        }
        Insert: {
          account_id: string
          account_name?: string | null
          active_campaigns?: number | null
          best_cpr_campaign?: string | null
          best_cpr_value?: number | null
          cost_per_messaging_result?: number | null
          cpc?: number | null
          cpm?: number | null
          created_at?: string
          ctr_pct?: number | null
          currency?: string | null
          exported_at?: string | null
          id?: string
          impressions?: number | null
          link_clicks?: number | null
          messaging_results?: number | null
          meta_purchases?: number | null
          notes?: string | null
          page_messages_started?: number | null
          page_new_contacts?: number | null
          page_new_follows?: number | null
          page_unfollows?: number | null
          page_visits?: number | null
          period_end: string
          period_start: string
          reach_sum_not_deduped?: number | null
          source_system?: string | null
          spend?: number | null
          top_spend_campaign?: string | null
          updated_at?: string
        }
        Update: {
          account_id?: string
          account_name?: string | null
          active_campaigns?: number | null
          best_cpr_campaign?: string | null
          best_cpr_value?: number | null
          cost_per_messaging_result?: number | null
          cpc?: number | null
          cpm?: number | null
          created_at?: string
          ctr_pct?: number | null
          currency?: string | null
          exported_at?: string | null
          id?: string
          impressions?: number | null
          link_clicks?: number | null
          messaging_results?: number | null
          meta_purchases?: number | null
          notes?: string | null
          page_messages_started?: number | null
          page_new_contacts?: number | null
          page_new_follows?: number | null
          page_unfollows?: number | null
          page_visits?: number | null
          period_end?: string
          period_start?: string
          reach_sum_not_deduped?: number | null
          source_system?: string | null
          spend?: number | null
          top_spend_campaign?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      social_media_daily_reports: {
        Row: {
          additional_notes: string | null
          comments_count: number | null
          complaint_attachment_path: string | null
          created_at: string
          employee_id: string
          employee_name: string
          id: string
          impressions_count: number | null
          interested_customers_count: number
          issues_or_complaints: string | null
          likes_count: number | null
          management_notes: string | null
          new_followers_count: number | null
          platforms: string[] | null
          posts_count: number
          reach_count: number | null
          reels_videos_count: number
          report_date: string
          reviewed_at: string | null
          reviewed_by: string | null
          shares_count: number | null
          status: string
          tomorrow_content_suggestions: string
          top_engaging_content: string
          updated_at: string
        }
        Insert: {
          additional_notes?: string | null
          comments_count?: number | null
          complaint_attachment_path?: string | null
          created_at?: string
          employee_id: string
          employee_name: string
          id?: string
          impressions_count?: number | null
          interested_customers_count?: number
          issues_or_complaints?: string | null
          likes_count?: number | null
          management_notes?: string | null
          new_followers_count?: number | null
          platforms?: string[] | null
          posts_count?: number
          reach_count?: number | null
          reels_videos_count?: number
          report_date?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          shares_count?: number | null
          status?: string
          tomorrow_content_suggestions: string
          top_engaging_content: string
          updated_at?: string
        }
        Update: {
          additional_notes?: string | null
          comments_count?: number | null
          complaint_attachment_path?: string | null
          created_at?: string
          employee_id?: string
          employee_name?: string
          id?: string
          impressions_count?: number | null
          interested_customers_count?: number
          issues_or_complaints?: string | null
          likes_count?: number | null
          management_notes?: string | null
          new_followers_count?: number | null
          platforms?: string[] | null
          posts_count?: number
          reach_count?: number | null
          reels_videos_count?: number
          report_date?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          shares_count?: number | null
          status?: string
          tomorrow_content_suggestions?: string
          top_engaging_content?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_media_daily_reports_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      social_media_expenses: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          attachment_url: string | null
          campaign_name: string | null
          created_at: string
          created_by: string | null
          employee_name: string | null
          expense_date: string
          expense_type: string
          id: string
          is_approved: boolean
          notes: string | null
          platform: string | null
          updated_at: string
        }
        Insert: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          attachment_url?: string | null
          campaign_name?: string | null
          created_at?: string
          created_by?: string | null
          employee_name?: string | null
          expense_date?: string
          expense_type: string
          id?: string
          is_approved?: boolean
          notes?: string | null
          platform?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          attachment_url?: string | null
          campaign_name?: string | null
          created_at?: string
          created_by?: string | null
          employee_name?: string | null
          expense_date?: string
          expense_type?: string
          id?: string
          is_approved?: boolean
          notes?: string | null
          platform?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      social_media_weekly_reports: {
        Row: {
          additional_notes: string | null
          best_platform: string
          best_platform_reason: string
          created_at: string
          employee_id: string
          employee_name: string
          facebook_followers_growth: number
          id: string
          instagram_followers_growth: number
          leads_count: number
          management_notes: string | null
          next_week_suggestions: string
          repeated_problems: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          tiktok_followers_growth: number
          updated_at: string
          week_end_date: string
          week_start_date: string
          weekly_summary: string
          youtube_followers_growth: number
        }
        Insert: {
          additional_notes?: string | null
          best_platform: string
          best_platform_reason: string
          created_at?: string
          employee_id: string
          employee_name: string
          facebook_followers_growth?: number
          id?: string
          instagram_followers_growth?: number
          leads_count?: number
          management_notes?: string | null
          next_week_suggestions: string
          repeated_problems?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          tiktok_followers_growth?: number
          updated_at?: string
          week_end_date: string
          week_start_date: string
          weekly_summary: string
          youtube_followers_growth?: number
        }
        Update: {
          additional_notes?: string | null
          best_platform?: string
          best_platform_reason?: string
          created_at?: string
          employee_id?: string
          employee_name?: string
          facebook_followers_growth?: number
          id?: string
          instagram_followers_growth?: number
          leads_count?: number
          management_notes?: string | null
          next_week_suggestions?: string
          repeated_problems?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          tiktok_followers_growth?: number
          updated_at?: string
          week_end_date?: string
          week_start_date?: string
          weekly_summary?: string
          youtube_followers_growth?: number
        }
        Relationships: [
          {
            foreignKeyName: "social_media_weekly_reports_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      social_media_weekly_top_posts: {
        Row: {
          created_at: string
          engagement_count: number
          id: string
          notes: string | null
          platform: string
          post_title: string
          post_url: string | null
          reach_count: number
          weekly_report_id: string
        }
        Insert: {
          created_at?: string
          engagement_count?: number
          id?: string
          notes?: string | null
          platform: string
          post_title: string
          post_url?: string | null
          reach_count?: number
          weekly_report_id: string
        }
        Update: {
          created_at?: string
          engagement_count?: number
          id?: string
          notes?: string | null
          platform?: string
          post_title?: string
          post_url?: string | null
          reach_count?: number
          weekly_report_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_media_weekly_top_posts_weekly_report_id_fkey"
            columns: ["weekly_report_id"]
            isOneToOne: false
            referencedRelation: "social_media_weekly_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_automation_settings: {
        Row: {
          description: string | null
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          description?: string | null
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          description?: string | null
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      stock_reconciliation_proposals: {
        Row: {
          agouza_warehouse_stock: number | null
          approved_at: string | null
          approved_by: string | null
          audit_notes: Json
          barcode: string | null
          created_at: string
          created_by: string | null
          difference: number | null
          dismissed_at: string | null
          issue_type: string
          legacy_stock: number | null
          main_warehouse_stock: number | null
          product_id: string | null
          product_name: string | null
          proposal_id: string
          proposed_action: string
          proposed_adjustment_qty: number | null
          reason: string | null
          rejected_at: string | null
          rejected_by: string | null
          requires_manager_approval: boolean
          reviewed_at: string | null
          reviewed_by: string | null
          risk_level: string
          status: string
          target_warehouse_id: string | null
          total_sales_inventory_stock: number | null
          updated_at: string
        }
        Insert: {
          agouza_warehouse_stock?: number | null
          approved_at?: string | null
          approved_by?: string | null
          audit_notes?: Json
          barcode?: string | null
          created_at?: string
          created_by?: string | null
          difference?: number | null
          dismissed_at?: string | null
          issue_type: string
          legacy_stock?: number | null
          main_warehouse_stock?: number | null
          product_id?: string | null
          product_name?: string | null
          proposal_id?: string
          proposed_action: string
          proposed_adjustment_qty?: number | null
          reason?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          requires_manager_approval?: boolean
          reviewed_at?: string | null
          reviewed_by?: string | null
          risk_level?: string
          status?: string
          target_warehouse_id?: string | null
          total_sales_inventory_stock?: number | null
          updated_at?: string
        }
        Update: {
          agouza_warehouse_stock?: number | null
          approved_at?: string | null
          approved_by?: string | null
          audit_notes?: Json
          barcode?: string | null
          created_at?: string
          created_by?: string | null
          difference?: number | null
          dismissed_at?: string | null
          issue_type?: string
          legacy_stock?: number | null
          main_warehouse_stock?: number | null
          product_id?: string | null
          product_name?: string | null
          proposal_id?: string
          proposed_action?: string
          proposed_adjustment_qty?: number | null
          reason?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          requires_manager_approval?: boolean
          reviewed_at?: string | null
          reviewed_by?: string | null
          risk_level?: string
          status?: string
          target_warehouse_id?: string | null
          total_sales_inventory_stock?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_reconciliation_proposals_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_cost_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reconciliation_proposals_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reconciliation_proposals_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_agouza_readiness"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "stock_reconciliation_proposals_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "stock_reconciliation_proposals_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_reconciliation"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "stock_reconciliation_proposals_target_warehouse_id_fkey"
            columns: ["target_warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "stock_reconciliation_proposals_target_warehouse_id_fkey"
            columns: ["target_warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_replenishment_log: {
        Row: {
          created_at: string
          half_kg_bags: number
          id: string
          kg_bags: number
          new_stock: number
          notes: string | null
          performed_by: string | null
          performed_by_name: string | null
          previous_stock: number
          product_id: string
          product_name: string
          quantity_added: number
          supplier_reference: string | null
          unit_price: number
        }
        Insert: {
          created_at?: string
          half_kg_bags?: number
          id?: string
          kg_bags?: number
          new_stock: number
          notes?: string | null
          performed_by?: string | null
          performed_by_name?: string | null
          previous_stock?: number
          product_id: string
          product_name: string
          quantity_added: number
          supplier_reference?: string | null
          unit_price?: number
        }
        Update: {
          created_at?: string
          half_kg_bags?: number
          id?: string
          kg_bags?: number
          new_stock?: number
          notes?: string | null
          performed_by?: string | null
          performed_by_name?: string | null
          previous_stock?: number
          product_id?: string
          product_name?: string
          quantity_added?: number
          supplier_reference?: string | null
          unit_price?: number
        }
        Relationships: []
      }
      stocktaking_lines: {
        Row: {
          actual_qty: number
          created_at: string
          created_by: string | null
          diff: number | null
          diff_value: number | null
          id: string
          item_id: string
          notes: string | null
          reason: string
          session_id: string
          system_qty: number
          unit_cost: number
          updated_at: string
        }
        Insert: {
          actual_qty: number
          created_at?: string
          created_by?: string | null
          diff?: number | null
          diff_value?: number | null
          id?: string
          item_id: string
          notes?: string | null
          reason: string
          session_id: string
          system_qty?: number
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          actual_qty?: number
          created_at?: string
          created_by?: string | null
          diff?: number | null
          diff_value?: number | null
          id?: string
          item_id?: string
          notes?: string | null
          reason?: string
          session_id?: string
          system_qty?: number
          unit_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stocktaking_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stocktaking_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stocktaking_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stocktaking_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stocktaking_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
          {
            foreignKeyName: "stocktaking_lines_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "stocktaking_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      stocktaking_sessions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          count_date: string
          created_at: string
          created_by: string | null
          id: string
          net_value: number
          notes: string | null
          reference_id: string | null
          session_no: string
          status: string
          stocktaker_name: string
          total_decrease: number
          total_increase: number
          warehouse_id: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          count_date?: string
          created_at?: string
          created_by?: string | null
          id?: string
          net_value?: number
          notes?: string | null
          reference_id?: string | null
          session_no: string
          status?: string
          stocktaker_name: string
          total_decrease?: number
          total_increase?: number
          warehouse_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          count_date?: string
          created_at?: string
          created_by?: string | null
          id?: string
          net_value?: number
          notes?: string | null
          reference_id?: string | null
          session_no?: string
          status?: string
          stocktaker_name?: string
          total_decrease?: number
          total_increase?: number
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stocktaking_sessions_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "stocktaking_sessions_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      sublocation_movements: {
        Row: {
          created_at: string
          created_by: string | null
          from_sublocation_id: string | null
          id: string
          inventory_movement_id: string | null
          notes: string | null
          product_id: string
          qty: number
          source: string | null
          source_ref: string | null
          to_sublocation_id: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          from_sublocation_id?: string | null
          id?: string
          inventory_movement_id?: string | null
          notes?: string | null
          product_id: string
          qty: number
          source?: string | null
          source_ref?: string | null
          to_sublocation_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          from_sublocation_id?: string | null
          id?: string
          inventory_movement_id?: string | null
          notes?: string | null
          product_id?: string
          qty?: number
          source?: string | null
          source_ref?: string | null
          to_sublocation_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sublocation_movements_from_sublocation_id_fkey"
            columns: ["from_sublocation_id"]
            isOneToOne: false
            referencedRelation: "warehouse_sublocations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sublocation_movements_inventory_movement_id_fkey"
            columns: ["inventory_movement_id"]
            isOneToOne: false
            referencedRelation: "inventory_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sublocation_movements_inventory_movement_id_fkey"
            columns: ["inventory_movement_id"]
            isOneToOne: false
            referencedRelation: "inventory_movements_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sublocation_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_cost_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sublocation_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sublocation_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_agouza_readiness"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "sublocation_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "sublocation_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_reconciliation"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "sublocation_movements_to_sublocation_id_fkey"
            columns: ["to_sublocation_id"]
            isOneToOne: false
            referencedRelation: "warehouse_sublocations"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      target_bonus_settings: {
        Row: {
          bonus_amount: number
          category: string
          created_at: string
          id: string
          sales_amount: number
          tier: number
          updated_at: string
        }
        Insert: {
          bonus_amount?: number
          category: string
          created_at?: string
          id?: string
          sales_amount?: number
          tier: number
          updated_at?: string
        }
        Update: {
          bonus_amount?: number
          category?: string
          created_at?: string
          id?: string
          sales_amount?: number
          tier?: number
          updated_at?: string
        }
        Relationships: []
      }
      team_assignments: {
        Row: {
          created_at: string
          id: string
          manager_id: string
          moderator_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          manager_id: string
          moderator_id: string
        }
        Update: {
          created_at?: string
          id?: string
          manager_id?: string
          moderator_id?: string
        }
        Relationships: []
      }
      treasury_transfer_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after_state: Json | null
          before_state: Json | null
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          reason: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          reason?: string | null
        }
        Relationships: []
      }
      treasury_transfer_settlements: {
        Row: {
          amount: number
          approved_by: string | null
          attachment_url: string | null
          created_at: string
          id: string
          notes: string | null
          payment_method: Database["public"]["Enums"]["transfer_payment_method"]
          recorded_by: string | null
          rejection_reason: string | null
          settlement_date: string
          status: Database["public"]["Enums"]["transfer_status"]
          transfer_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          approved_by?: string | null
          attachment_url?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          payment_method?: Database["public"]["Enums"]["transfer_payment_method"]
          recorded_by?: string | null
          rejection_reason?: string | null
          settlement_date?: string
          status?: Database["public"]["Enums"]["transfer_status"]
          transfer_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          approved_by?: string | null
          attachment_url?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          payment_method?: Database["public"]["Enums"]["transfer_payment_method"]
          recorded_by?: string | null
          rejection_reason?: string | null
          settlement_date?: string
          status?: Database["public"]["Enums"]["transfer_status"]
          transfer_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "treasury_transfer_settlements_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: false
            referencedRelation: "treasury_transfers"
            referencedColumns: ["id"]
          },
        ]
      }
      treasury_transfers: {
        Row: {
          affects_cash_now: boolean
          amount: number
          approved_by: string | null
          attachment_url: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          deletion_reason: string | null
          from_treasury: Database["public"]["Enums"]["treasury_kind"]
          id: string
          is_historical: boolean
          notes: string | null
          paid_amount: number
          reason: string | null
          rejected_by: string | null
          rejection_reason: string | null
          settlement_status: Database["public"]["Enums"]["transfer_settlement_status"]
          status: Database["public"]["Enums"]["transfer_status"]
          to_treasury: Database["public"]["Enums"]["treasury_kind"]
          transfer_date: string
          updated_at: string
        }
        Insert: {
          affects_cash_now?: boolean
          amount: number
          approved_by?: string | null
          attachment_url?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          deletion_reason?: string | null
          from_treasury: Database["public"]["Enums"]["treasury_kind"]
          id?: string
          is_historical?: boolean
          notes?: string | null
          paid_amount?: number
          reason?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          settlement_status?: Database["public"]["Enums"]["transfer_settlement_status"]
          status?: Database["public"]["Enums"]["transfer_status"]
          to_treasury: Database["public"]["Enums"]["treasury_kind"]
          transfer_date?: string
          updated_at?: string
        }
        Update: {
          affects_cash_now?: boolean
          amount?: number
          approved_by?: string | null
          attachment_url?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          deletion_reason?: string | null
          from_treasury?: Database["public"]["Enums"]["treasury_kind"]
          id?: string
          is_historical?: boolean
          notes?: string | null
          paid_amount?: number
          reason?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          settlement_status?: Database["public"]["Enums"]["transfer_settlement_status"]
          status?: Database["public"]["Enums"]["transfer_status"]
          to_treasury?: Database["public"]["Enums"]["treasury_kind"]
          transfer_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      trigger_patch_audit: {
        Row: {
          action: string
          id: string
          notes: string | null
          patched_at: string
          phase: string
          previous_definition: string | null
          table_name: string | null
          trigger_name: string | null
        }
        Insert: {
          action: string
          id?: string
          notes?: string | null
          patched_at?: string
          phase: string
          previous_definition?: string | null
          table_name?: string | null
          trigger_name?: string | null
        }
        Update: {
          action?: string
          id?: string
          notes?: string | null
          patched_at?: string
          phase?: string
          previous_definition?: string | null
          table_name?: string | null
          trigger_name?: string | null
        }
        Relationships: []
      }
      unregistered_bostta_shipments: {
        Row: {
          bill_no: string
          cod: number
          created_at: string
          customer_name: string
          dismissed_at: string | null
          dismissed_by: string | null
          dismissed_reason: string | null
          id: string
          parsed_items: Json
          phone: string
          raw_products: string | null
          registered_at: string | null
          registered_by: string | null
          registered_order_id: string | null
          shipment_date: string | null
          status: string
          unknown_tokens: Json
          updated_at: string
          uploaded_by: string | null
          uploaded_from_filename: string | null
        }
        Insert: {
          bill_no: string
          cod?: number
          created_at?: string
          customer_name: string
          dismissed_at?: string | null
          dismissed_by?: string | null
          dismissed_reason?: string | null
          id?: string
          parsed_items?: Json
          phone: string
          raw_products?: string | null
          registered_at?: string | null
          registered_by?: string | null
          registered_order_id?: string | null
          shipment_date?: string | null
          status?: string
          unknown_tokens?: Json
          updated_at?: string
          uploaded_by?: string | null
          uploaded_from_filename?: string | null
        }
        Update: {
          bill_no?: string
          cod?: number
          created_at?: string
          customer_name?: string
          dismissed_at?: string | null
          dismissed_by?: string | null
          dismissed_reason?: string | null
          id?: string
          parsed_items?: Json
          phone?: string
          raw_products?: string | null
          registered_at?: string | null
          registered_by?: string | null
          registered_order_id?: string | null
          shipment_date?: string | null
          status?: string
          unknown_tokens?: Json
          updated_at?: string
          uploaded_by?: string | null
          uploaded_from_filename?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unregistered_bostta_shipments_registered_order_id_fkey"
            columns: ["registered_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      user_presence: {
        Row: {
          created_at: string
          current_page: string | null
          last_seen_at: string
          role: string | null
          session_started_at: string
          status: string
          updated_at: string
          user_agent: string | null
          user_id: string
          user_name: string | null
        }
        Insert: {
          created_at?: string
          current_page?: string | null
          last_seen_at?: string
          role?: string | null
          session_started_at?: string
          status?: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
          user_name?: string | null
        }
        Update: {
          created_at?: string
          current_page?: string | null
          last_seen_at?: string
          role?: string | null
          session_started_at?: string
          status?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
          user_name?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vehicle_expense_alerts: {
        Row: {
          alert_type: string
          created_at: string
          expense_category: string
          id: string
          month: string
          threshold_amount: number
          total_amount: number
          triggering_expense_id: string | null
          triggering_user_id: string | null
          vehicle_plate: string
        }
        Insert: {
          alert_type?: string
          created_at?: string
          expense_category: string
          id?: string
          month: string
          threshold_amount?: number
          total_amount: number
          triggering_expense_id?: string | null
          triggering_user_id?: string | null
          vehicle_plate: string
        }
        Update: {
          alert_type?: string
          created_at?: string
          expense_category?: string
          id?: string
          month?: string
          threshold_amount?: number
          total_amount?: number
          triggering_expense_id?: string | null
          triggering_user_id?: string | null
          vehicle_plate?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_expense_alerts_triggering_expense_id_fkey"
            columns: ["triggering_expense_id"]
            isOneToOne: false
            referencedRelation: "slaughter_custody_expenses"
            referencedColumns: ["id"]
          },
        ]
      }
      warehouse_archive_audit: {
        Row: {
          archived_movements_count: number
          archived_reservations_count: number
          created_at: string
          cutoff_date: string
          id: string
          performed_by: string | null
          performed_by_name: string | null
          reason: string | null
          warehouse_id: string | null
          warehouse_name: string | null
        }
        Insert: {
          archived_movements_count?: number
          archived_reservations_count?: number
          created_at?: string
          cutoff_date: string
          id?: string
          performed_by?: string | null
          performed_by_name?: string | null
          reason?: string | null
          warehouse_id?: string | null
          warehouse_name?: string | null
        }
        Update: {
          archived_movements_count?: number
          archived_reservations_count?: number
          created_at?: string
          cutoff_date?: string
          id?: string
          performed_by?: string | null
          performed_by_name?: string | null
          reason?: string | null
          warehouse_id?: string | null
          warehouse_name?: string | null
        }
        Relationships: []
      }
      warehouse_manual_parties: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          kind: string
          name: string
          notes: string | null
          party_type: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          kind: string
          name: string
          notes?: string | null
          party_type?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          name?: string
          notes?: string | null
          party_type?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      warehouse_opening_balances: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          counted_by: string | null
          id: string
          item_id: string
          notes: string | null
          opened_at: string
          opened_by: string | null
          posted_movement_id: string | null
          product_id: string | null
          qty: number
          status: string
          total_value: number | null
          unit_cost: number
          updated_at: string
          warehouse_id: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          counted_by?: string | null
          id?: string
          item_id: string
          notes?: string | null
          opened_at?: string
          opened_by?: string | null
          posted_movement_id?: string | null
          product_id?: string | null
          qty?: number
          status?: string
          total_value?: number | null
          unit_cost?: number
          updated_at?: string
          warehouse_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          counted_by?: string | null
          id?: string
          item_id?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string | null
          posted_movement_id?: string | null
          product_id?: string | null
          qty?: number
          status?: string
          total_value?: number | null
          unit_cost?: number
          updated_at?: string
          warehouse_id?: string
        }
        Relationships: []
      }
      warehouse_period_locks: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          locked_until: string
          source: string
          source_id: string | null
          warehouse_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          locked_until: string
          source?: string
          source_id?: string | null
          warehouse_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          locked_until?: string
          source?: string
          source_id?: string | null
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "warehouse_period_locks_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "warehouse_period_locks_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      warehouse_role_grants: {
        Row: {
          capability: string
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          warehouse_id: string
        }
        Insert: {
          capability: string
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          warehouse_id: string
        }
        Update: {
          capability?: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "warehouse_role_grants_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "warehouse_role_grants_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      warehouse_sublocations: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          name_ar: string
          sort_order: number
          updated_at: string
          warehouse_id: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          name_ar: string
          sort_order?: number
          updated_at?: string
          warehouse_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name_ar?: string
          sort_order?: number
          updated_at?: string
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "warehouse_sublocations_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "warehouse_sublocations_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      warehouse_transfer_items: {
        Row: {
          approved_qty: number | null
          created_at: string
          destination_item_id: string | null
          destination_movement_id: string | null
          id: string
          item_name: string
          line_status: string
          receive_notes: string | null
          received_qty: number | null
          requested_qty: number
          sent_qty: number
          shortage_qty: number | null
          source_item_id: string | null
          source_movement_id: string | null
          total_cost: number | null
          transfer_id: string
          unit: string | null
          unit_cost: number | null
        }
        Insert: {
          approved_qty?: number | null
          created_at?: string
          destination_item_id?: string | null
          destination_movement_id?: string | null
          id?: string
          item_name: string
          line_status?: string
          receive_notes?: string | null
          received_qty?: number | null
          requested_qty?: number
          sent_qty?: number
          shortage_qty?: number | null
          source_item_id?: string | null
          source_movement_id?: string | null
          total_cost?: number | null
          transfer_id: string
          unit?: string | null
          unit_cost?: number | null
        }
        Update: {
          approved_qty?: number | null
          created_at?: string
          destination_item_id?: string | null
          destination_movement_id?: string | null
          id?: string
          item_name?: string
          line_status?: string
          receive_notes?: string | null
          received_qty?: number | null
          requested_qty?: number
          sent_qty?: number
          shortage_qty?: number | null
          source_item_id?: string | null
          source_movement_id?: string | null
          total_cost?: number | null
          transfer_id?: string
          unit?: string | null
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "warehouse_transfer_items_destination_item_id_fkey"
            columns: ["destination_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_transfer_items_destination_item_id_fkey"
            columns: ["destination_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_transfer_items_destination_item_id_fkey"
            columns: ["destination_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_transfer_items_destination_item_id_fkey"
            columns: ["destination_item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_transfer_items_destination_item_id_fkey"
            columns: ["destination_item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
          {
            foreignKeyName: "warehouse_transfer_items_destination_movement_id_fkey"
            columns: ["destination_movement_id"]
            isOneToOne: false
            referencedRelation: "inventory_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_transfer_items_destination_movement_id_fkey"
            columns: ["destination_movement_id"]
            isOneToOne: false
            referencedRelation: "inventory_movements_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_transfer_items_source_item_id_fkey"
            columns: ["source_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_transfer_items_source_item_id_fkey"
            columns: ["source_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_transfer_items_source_item_id_fkey"
            columns: ["source_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_transfer_items_source_item_id_fkey"
            columns: ["source_item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_transfer_items_source_item_id_fkey"
            columns: ["source_item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
          {
            foreignKeyName: "warehouse_transfer_items_source_movement_id_fkey"
            columns: ["source_movement_id"]
            isOneToOne: false
            referencedRelation: "inventory_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_transfer_items_source_movement_id_fkey"
            columns: ["source_movement_id"]
            isOneToOne: false
            referencedRelation: "inventory_movements_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_transfer_items_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: false
            referencedRelation: "warehouse_transfers"
            referencedColumns: ["id"]
          },
        ]
      }
      warehouse_transfers: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          audit_log: Json
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          closed_at: string | null
          closed_by: string | null
          closed_reason: string | null
          created_at: string
          created_by: string | null
          destination_warehouse_id: string
          id: string
          legacy_dual_post: boolean
          notes: string | null
          received_at: string | null
          received_by: string | null
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          sent_at: string | null
          sent_by: string | null
          source_warehouse_id: string
          status: string
          transfer_no: string | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          audit_log?: Json
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          closed_at?: string | null
          closed_by?: string | null
          closed_reason?: string | null
          created_at?: string
          created_by?: string | null
          destination_warehouse_id: string
          id?: string
          legacy_dual_post?: boolean
          notes?: string | null
          received_at?: string | null
          received_by?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          sent_at?: string | null
          sent_by?: string | null
          source_warehouse_id: string
          status?: string
          transfer_no?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          audit_log?: Json
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          closed_at?: string | null
          closed_by?: string | null
          closed_reason?: string | null
          created_at?: string
          created_by?: string | null
          destination_warehouse_id?: string
          id?: string
          legacy_dual_post?: boolean
          notes?: string | null
          received_at?: string | null
          received_by?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          sent_at?: string | null
          sent_by?: string | null
          source_warehouse_id?: string
          status?: string
          transfer_no?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "warehouse_transfers_destination_warehouse_id_fkey"
            columns: ["destination_warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "warehouse_transfers_destination_warehouse_id_fkey"
            columns: ["destination_warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_transfers_source_warehouse_id_fkey"
            columns: ["source_warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "warehouse_transfers_source_warehouse_id_fkey"
            columns: ["source_warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      warehouses: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          location: string | null
          manager_id: string | null
          name: string
          operational_start_date: string | null
          type: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          location?: string | null
          manager_id?: string | null
          name: string
          operational_start_date?: string | null
          type?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          location?: string | null
          manager_id?: string | null
          name?: string
          operational_start_date?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      waybill_sync_conflicts: {
        Row: {
          created_at: string
          details: Json | null
          id: string
          incoming_bill_no: string | null
          manual_bill_no: string | null
          order_id: string
          resolved_at: string | null
          resolved_by: string | null
          source: string | null
        }
        Insert: {
          created_at?: string
          details?: Json | null
          id?: string
          incoming_bill_no?: string | null
          manual_bill_no?: string | null
          order_id: string
          resolved_at?: string | null
          resolved_by?: string | null
          source?: string | null
        }
        Update: {
          created_at?: string
          details?: Json | null
          id?: string
          incoming_bill_no?: string | null
          manual_bill_no?: string | null
          order_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "waybill_sync_conflicts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      zodex_bill_link_audit: {
        Row: {
          bill_no: string
          created_at: string
          id: string
          linked_by: string | null
          linked_by_name: string | null
          match_reason: string | null
          match_score: number | null
          missing_id: string | null
          order_id: string
          previous_bill_no: string | null
        }
        Insert: {
          bill_no: string
          created_at?: string
          id?: string
          linked_by?: string | null
          linked_by_name?: string | null
          match_reason?: string | null
          match_score?: number | null
          missing_id?: string | null
          order_id: string
          previous_bill_no?: string | null
        }
        Update: {
          bill_no?: string
          created_at?: string
          id?: string
          linked_by?: string | null
          linked_by_name?: string | null
          match_reason?: string | null
          match_score?: number | null
          missing_id?: string | null
          order_id?: string
          previous_bill_no?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "zodex_bill_link_audit_missing_id_fkey"
            columns: ["missing_id"]
            isOneToOne: false
            referencedRelation: "zodex_missing_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zodex_bill_link_audit_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      zodex_closed_invoice_orders: {
        Row: {
          bill_no: string
          cod_amount: number
          created_at: string
          custody_assigned: boolean
          customer_phone: string | null
          id: string
          invoice_id: string
          matched: boolean
          moderator_name: string | null
          order_id: string | null
        }
        Insert: {
          bill_no: string
          cod_amount?: number
          created_at?: string
          custody_assigned?: boolean
          customer_phone?: string | null
          id?: string
          invoice_id: string
          matched?: boolean
          moderator_name?: string | null
          order_id?: string | null
        }
        Update: {
          bill_no?: string
          cod_amount?: number
          created_at?: string
          custody_assigned?: boolean
          customer_phone?: string | null
          id?: string
          invoice_id?: string
          matched?: boolean
          moderator_name?: string | null
          order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "zodex_closed_invoice_orders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "zodex_closed_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      zodex_closed_invoices: {
        Row: {
          created_at: string
          custody_id: string | null
          first_seen_at: string
          id: string
          invoice_no: string
          last_synced_at: string
          orders_count: number
          orders_matched: number
          orders_missing: number
          processed_at: string | null
          shipper_id: number
          shipper_name: string | null
          total_amount: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          custody_id?: string | null
          first_seen_at?: string
          id?: string
          invoice_no: string
          last_synced_at?: string
          orders_count?: number
          orders_matched?: number
          orders_missing?: number
          processed_at?: string | null
          shipper_id?: number
          shipper_name?: string | null
          total_amount?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          custody_id?: string | null
          first_seen_at?: string
          id?: string
          invoice_no?: string
          last_synced_at?: string
          orders_count?: number
          orders_matched?: number
          orders_missing?: number
          processed_at?: string | null
          shipper_id?: number
          shipper_name?: string | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
      zodex_match_decisions: {
        Row: {
          action: string
          bill_no: string
          confidence_at_decision: number | null
          decided_at: string
          decided_by: string | null
          id: string
          order_id: string
          reason: string | null
        }
        Insert: {
          action: string
          bill_no: string
          confidence_at_decision?: number | null
          decided_at?: string
          decided_by?: string | null
          id?: string
          order_id: string
          reason?: string | null
        }
        Update: {
          action?: string
          bill_no?: string
          confidence_at_decision?: number | null
          decided_at?: string
          decided_by?: string | null
          id?: string
          order_id?: string
          reason?: string | null
        }
        Relationships: []
      }
      zodex_missing_orders: {
        Row: {
          alaa_notified_at: string | null
          bill_no: string
          cod_amount: number | null
          created_at: string
          customer_name: string | null
          customer_phone: string | null
          first_seen_at: string
          id: string
          ignored_reason: string | null
          last_seen_at: string
          moderator_name: string | null
          operation_type: string | null
          raw_row: Json | null
          region: string | null
          resolved_at: string | null
          resolved_by: string | null
          resolved_order_id: string | null
          shipment_date: string | null
          status: string
          updated_at: string
          zodex_status: string | null
        }
        Insert: {
          alaa_notified_at?: string | null
          bill_no: string
          cod_amount?: number | null
          created_at?: string
          customer_name?: string | null
          customer_phone?: string | null
          first_seen_at?: string
          id?: string
          ignored_reason?: string | null
          last_seen_at?: string
          moderator_name?: string | null
          operation_type?: string | null
          raw_row?: Json | null
          region?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_order_id?: string | null
          shipment_date?: string | null
          status?: string
          updated_at?: string
          zodex_status?: string | null
        }
        Update: {
          alaa_notified_at?: string | null
          bill_no?: string
          cod_amount?: number | null
          created_at?: string
          customer_name?: string | null
          customer_phone?: string | null
          first_seen_at?: string
          id?: string
          ignored_reason?: string | null
          last_seen_at?: string
          moderator_name?: string | null
          operation_type?: string | null
          raw_row?: Json | null
          region?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_order_id?: string | null
          shipment_date?: string | null
          status?: string
          updated_at?: string
          zodex_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "zodex_missing_orders_resolved_order_id_fkey"
            columns: ["resolved_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      zodex_order_review_dismissals: {
        Row: {
          created_at: string
          dismissed_by: string | null
          id: string
          order_id: string
          reason: string | null
        }
        Insert: {
          created_at?: string
          dismissed_by?: string | null
          id?: string
          order_id: string
          reason?: string | null
        }
        Update: {
          created_at?: string
          dismissed_by?: string | null
          id?: string
          order_id?: string
          reason?: string | null
        }
        Relationships: []
      }
      zodex_sync_runs: {
        Row: {
          created_at: string
          delivered_matched: number
          error_message: string | null
          finished_at: string | null
          id: string
          missing_created: number
          missing_updated: number
          orders_compared: number | null
          pages_fetched: number | null
          pipeline_counts: Json | null
          returned_matched: number
          started_at: string
          status: string
          summary: Json | null
          sync_mode: string | null
          total_rows: number
          trigger_source: string
          triggered_by: string | null
          unresolved_count: number | null
          window_from: string | null
          window_to: string | null
        }
        Insert: {
          created_at?: string
          delivered_matched?: number
          error_message?: string | null
          finished_at?: string | null
          id?: string
          missing_created?: number
          missing_updated?: number
          orders_compared?: number | null
          pages_fetched?: number | null
          pipeline_counts?: Json | null
          returned_matched?: number
          started_at?: string
          status?: string
          summary?: Json | null
          sync_mode?: string | null
          total_rows?: number
          trigger_source?: string
          triggered_by?: string | null
          unresolved_count?: number | null
          window_from?: string | null
          window_to?: string | null
        }
        Update: {
          created_at?: string
          delivered_matched?: number
          error_message?: string | null
          finished_at?: string | null
          id?: string
          missing_created?: number
          missing_updated?: number
          orders_compared?: number | null
          pages_fetched?: number | null
          pipeline_counts?: Json | null
          returned_matched?: number
          started_at?: string
          status?: string
          summary?: Json | null
          sync_mode?: string | null
          total_rows?: number
          trigger_source?: string
          triggered_by?: string | null
          unresolved_count?: number | null
          window_from?: string | null
          window_to?: string | null
        }
        Relationships: []
      }
      zodex_sync_state: {
        Row: {
          created_at: string
          id: boolean
          last_full_review_at: string | null
          last_successful_zodex_sync_at: string | null
          last_sync_mode: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: boolean
          last_full_review_at?: string | null
          last_successful_zodex_sync_at?: string | null
          last_sync_mode?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: boolean
          last_full_review_at?: string | null
          last_successful_zodex_sync_at?: string | null
          last_sync_mode?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      cm_kpi_conversations_v: {
        Row: {
          campaign_id: string | null
          conversation_id: string | null
          converted_in_window: boolean | null
          first_inbound_at: string | null
          first_reply_status: string | null
          is_abandoned: boolean | null
          kpi_date: string | null
          line_id: string | null
          moderator_id: string | null
        }
        Relationships: []
      }
      cm_kpi_missed_calls_v: {
        Row: {
          call_id: string | null
          followed_within_target: boolean | null
          ivr_abandoned: boolean | null
          followup_at: string | null
          kpi_date: string | null
          moderator_id: string | null
          phone_norm: string | null
          started_at: string | null
        }
        Relationships: []
      }
      cm_kpi_orders_v: {
        Row: {
          campaign_id: string | null
          conversation_id: string | null
          created_at: string | null
          delivered_value: number | null
          is_cancelled: boolean | null
          is_delivered: boolean | null
          is_resolved: boolean | null
          kpi_date: string | null
          moderator_id: string | null
          order_id: string | null
          status: string | null
        }
        Relationships: []
      }
      cm_v_unmatched_order_moderators: {
        Row: {
          moderator_text: string | null
          orders_count: number | null
        }
        Relationships: []
      }
      hr_employees_masked: {
        Row: {
          base_salary: number | null
          code: string | null
          created_at: string | null
          created_by: string | null
          current_location_id: string | null
          daily_rate: number | null
          department: string | null
          employment_type:
            | Database["public"]["Enums"]["hr_employment_type"]
            | null
          full_name: string | null
          id: string | null
          is_suspended: boolean | null
          job_title: string | null
          notes: string | null
          pay_day: number | null
          phone: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["hr_employee_status"] | null
          suspended_at: string | null
          suspended_by: string | null
          suspension_date: string | null
          suspension_net_amount: number | null
          suspension_notes: string | null
          suspension_reason: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          base_salary?: number | null
          code?: string | null
          created_at?: string | null
          created_by?: string | null
          current_location_id?: string | null
          daily_rate?: number | null
          department?: string | null
          employment_type?:
            | Database["public"]["Enums"]["hr_employment_type"]
            | null
          full_name?: string | null
          id?: string | null
          is_suspended?: boolean | null
          job_title?: string | null
          notes?: string | null
          pay_day?: number | null
          phone?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["hr_employee_status"] | null
          suspended_at?: string | null
          suspended_by?: string | null
          suspension_date?: string | null
          suspension_net_amount?: number | null
          suspension_notes?: string | null
          suspension_reason?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          base_salary?: number | null
          code?: string | null
          created_at?: string | null
          created_by?: string | null
          current_location_id?: string | null
          daily_rate?: number | null
          department?: string | null
          employment_type?:
            | Database["public"]["Enums"]["hr_employment_type"]
            | null
          full_name?: string | null
          id?: string | null
          is_suspended?: boolean | null
          job_title?: string | null
          notes?: string | null
          pay_day?: number | null
          phone?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["hr_employee_status"] | null
          suspended_at?: string | null
          suspended_by?: string | null
          suspension_date?: string | null
          suspension_net_amount?: number | null
          suspension_notes?: string | null
          suspension_reason?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_employees_current_location_id_fkey"
            columns: ["current_location_id"]
            isOneToOne: false
            referencedRelation: "hr_work_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items_visible: {
        Row: {
          blocked_qty: number | null
          category: string | null
          created_at: string | null
          expiry_date: string | null
          id: string | null
          is_active: boolean | null
          item_code: string | null
          last_movement_date: string | null
          low_stock_threshold: number | null
          module: string | null
          name: string | null
          notes: string | null
          pack_weight_kg: number | null
          product_id: string | null
          reserved_qty: number | null
          sku: string | null
          stock: number | null
          unit: string | null
          unit_cost: number | null
          updated_at: string | null
          warehouse_id: string | null
        }
        Insert: {
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: never
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Update: {
          blocked_qty?: number | null
          category?: string | null
          created_at?: string | null
          expiry_date?: string | null
          id?: string | null
          is_active?: boolean | null
          item_code?: string | null
          last_movement_date?: string | null
          low_stock_threshold?: number | null
          module?: string | null
          name?: string | null
          notes?: string | null
          pack_weight_kg?: number | null
          product_id?: string | null
          reserved_qty?: number | null
          sku?: string | null
          stock?: number | null
          unit?: string | null
          unit_cost?: never
          updated_at?: string | null
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_cost_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_agouza_readiness"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_reconciliation"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_items_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "inventory_items_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements_visible: {
        Row: {
          approval_status: string | null
          approved_at: string | null
          approved_by: string | null
          batch_id: string | null
          created_at: string | null
          destination_warehouse_id: string | null
          effect_mode: string | null
          id: string | null
          item_id: string | null
          module: string | null
          movement_no: string | null
          movement_type: string | null
          notes: string | null
          order_item_id: string | null
          package_count: number | null
          package_weight_kg: number | null
          party: string | null
          performed_at: string | null
          performed_by: string | null
          period_lock_override_reason: string | null
          product_id: string | null
          quantity: number | null
          quantity_kg: number | null
          reason: string | null
          reference: string | null
          reference_id: string | null
          reference_type: string | null
          reverses_movement_id: string | null
          source_id: string | null
          source_line_id: string | null
          source_type: string | null
          source_warehouse_id: string | null
          stock_after: number | null
          stock_before: number | null
          total_cost: number | null
          unit_cost: number | null
          warehouse_id: string | null
        }
        Insert: {
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          created_at?: string | null
          destination_warehouse_id?: string | null
          effect_mode?: string | null
          id?: string | null
          item_id?: string | null
          module?: string | null
          movement_no?: string | null
          movement_type?: string | null
          notes?: string | null
          order_item_id?: string | null
          package_count?: number | null
          package_weight_kg?: number | null
          party?: string | null
          performed_at?: string | null
          performed_by?: string | null
          period_lock_override_reason?: string | null
          product_id?: string | null
          quantity?: number | null
          quantity_kg?: number | null
          reason?: string | null
          reference?: string | null
          reference_id?: string | null
          reference_type?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_line_id?: string | null
          source_type?: string | null
          source_warehouse_id?: string | null
          stock_after?: number | null
          stock_before?: number | null
          total_cost?: never
          unit_cost?: never
          warehouse_id?: string | null
        }
        Update: {
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          batch_id?: string | null
          created_at?: string | null
          destination_warehouse_id?: string | null
          effect_mode?: string | null
          id?: string | null
          item_id?: string | null
          module?: string | null
          movement_no?: string | null
          movement_type?: string | null
          notes?: string | null
          order_item_id?: string | null
          package_count?: number | null
          package_weight_kg?: number | null
          party?: string | null
          performed_at?: string | null
          performed_by?: string | null
          period_lock_override_reason?: string | null
          product_id?: string | null
          quantity?: number | null
          quantity_kg?: number | null
          reason?: string | null
          reference?: string | null
          reference_id?: string | null
          reference_type?: string | null
          reverses_movement_id?: string | null
          source_id?: string | null
          source_line_id?: string | null
          source_type?: string | null
          source_warehouse_id?: string | null
          stock_after?: number | null
          stock_before?: number | null
          total_cost?: never
          unit_cost?: never
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_destination_warehouse_id_fkey"
            columns: ["destination_warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "inventory_movements_destination_warehouse_id_fkey"
            columns: ["destination_warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items_visible"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_report_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["inventory_item_id"]
          },
          {
            foreignKeyName: "inventory_movements_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_cost_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_agouza_readiness"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_reconciliation"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_movements_source_warehouse_id_fkey"
            columns: ["source_warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "inventory_movements_source_warehouse_id_fkey"
            columns: ["source_warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "inventory_movements_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_report_stock: {
        Row: {
          id: string | null
          is_active: boolean | null
          name: string | null
          product_id: string | null
          stock: number | null
          unit: string | null
          warehouse_id: string | null
        }
        Insert: {
          id?: string | null
          is_active?: boolean | null
          name?: string | null
          product_id?: string | null
          stock?: number | null
          unit?: string | null
          warehouse_id?: string | null
        }
        Update: {
          id?: string | null
          is_active?: boolean | null
          name?: string | null
          product_id?: string | null
          stock?: number | null
          unit?: string | null
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_cost_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_agouza_readiness"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_reconciliation"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_items_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "inventory_items_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      mohtaseb_v_bills: {
        Row: {
          bill_date: string | null
          bill_id: number | null
          bill_no: number | null
          bill_type: number | null
          bill_type_name: string | null
          client_acc_id: number | null
          client_name: string | null
          created_date: string | null
          deleted_at: string | null
          first_seen: string | null
          fy: number | null
          net: number | null
          notation: string | null
          pay_method: number | null
          storage_id: number | null
          total: number | null
          updated_at: string | null
          updated_date: string | null
        }
        Relationships: []
      }
      mohtaseb_v_count_check: {
        Row: {
          deleted_rows: number | null
          last_ok_run: string | null
          match: boolean | null
          src_rows: number | null
          staged_rows: number | null
          table_name: string | null
        }
        Relationships: []
      }
      mohtaseb_v_voucher_lines: {
        Row: {
          acc_id: number | null
          acc_name: string | null
          credit: number | null
          debit: number | null
          deleted_at: string | null
          fy: number | null
          line_id: number | null
          notation: string | null
          vou_date: string | null
          voucher_id: number | null
        }
        Relationships: []
      }
      mohtaseb_v_vouchers: {
        Row: {
          bill_id: number | null
          created_date: string | null
          daily_id: number | null
          deleted_at: string | null
          first_seen: string | null
          fy: number | null
          is_manual: boolean | null
          notation: string | null
          updated_at: string | null
          updated_date: string | null
          vou_date: string | null
          vou_type: number | null
          voucher_id: number | null
        }
        Insert: {
          bill_id?: never
          created_date?: never
          daily_id?: never
          deleted_at?: string | null
          first_seen?: string | null
          fy?: number | null
          is_manual?: never
          notation?: never
          updated_at?: string | null
          updated_date?: never
          vou_date?: string | null
          vou_type?: never
          voucher_id?: never
        }
        Update: {
          bill_id?: never
          created_date?: never
          daily_id?: never
          deleted_at?: string | null
          first_seen?: string | null
          fy?: number | null
          is_manual?: never
          notation?: never
          updated_at?: string | null
          updated_date?: never
          vou_date?: string | null
          vou_type?: never
          voucher_id?: never
        }
        Relationships: []
      }
      product_cost_prices: {
        Row: {
          category: string | null
          cost_price: number | null
          id: string | null
          is_active: boolean | null
          low_stock_threshold: number | null
          name: string | null
          price: number | null
          stock: number | null
          unit: string | null
        }
        Relationships: []
      }
      v_agouza_readiness: {
        Row: {
          agouza_stock: number | null
          barcode: string | null
          demand_qty: number | null
          is_active: boolean | null
          main_stock: number | null
          main_sufficient: boolean | null
          product_id: string | null
          product_name: string | null
          shortage: number | null
          suggested_transfer: number | null
        }
        Relationships: []
      }
      v_available_live_ostrich: {
        Row: {
          avg_weight_kg: number | null
          cost_per_bird_current: number | null
          current_alive_count: number | null
          feed_cost_loaded: number | null
          opening_cost_total: number | null
          original_count: number | null
          other_costs_loaded: number | null
          price_per_kg: number | null
          receipt_date: string | null
          receipt_id: string | null
          receipt_number: string | null
          sold_live_count: number | null
          sold_live_weight_kg: number | null
          source_name: string | null
          total_batch_cost: number | null
          total_weight_kg: number | null
        }
        Insert: {
          avg_weight_kg?: number | null
          cost_per_bird_current?: number | null
          current_alive_count?: number | null
          feed_cost_loaded?: number | null
          opening_cost_total?: number | null
          original_count?: number | null
          other_costs_loaded?: number | null
          price_per_kg?: number | null
          receipt_date?: string | null
          receipt_id?: string | null
          receipt_number?: string | null
          sold_live_count?: never
          sold_live_weight_kg?: never
          source_name?: string | null
          total_batch_cost?: number | null
          total_weight_kg?: number | null
        }
        Update: {
          avg_weight_kg?: number | null
          cost_per_bird_current?: number | null
          current_alive_count?: number | null
          feed_cost_loaded?: number | null
          opening_cost_total?: number | null
          original_count?: number | null
          other_costs_loaded?: number | null
          price_per_kg?: number | null
          receipt_date?: string | null
          receipt_id?: string | null
          receipt_number?: string | null
          sold_live_count?: never
          sold_live_weight_kg?: never
          source_name?: string | null
          total_batch_cost?: number | null
          total_weight_kg?: number | null
        }
        Relationships: []
      }
      v_feed_factory_distribution: {
        Row: {
          destination_label: string | null
          destination_type: string | null
          feed_name: string | null
          feed_product_id: string | null
          is_internal_transfer: boolean | null
          item_id: string | null
          line_cost: number | null
          line_total: number | null
          notes: string | null
          quantity: number | null
          sale_date: string | null
          sale_id: string | null
          sale_no: string | null
          salesperson: string | null
          unit_cost: number | null
          unit_price: number | null
        }
        Relationships: [
          {
            foreignKeyName: "feed_sale_items_feed_product_id_fkey"
            columns: ["feed_product_id"]
            isOneToOne: false
            referencedRelation: "feed_products"
            referencedColumns: ["id"]
          },
        ]
      }
      v_feed_internal_balances: {
        Row: {
          account_status: string | null
          department_label: string | null
          department_type: string | null
          last_payment_date: string | null
          last_supply_date: string | null
          pending_payments_count: number | null
          remaining_debt: number | null
          supply_invoices_count: number | null
          total_paid: number | null
          total_supplied_value: number | null
        }
        Relationships: []
      }
      v_feed_production_orphan_invoices: {
        Row: {
          created_at: string | null
          created_by: string | null
          has_labor_txn: boolean | null
          id: string | null
          issue: string | null
          items_count: number | null
          labor_cost: number | null
          prod_date: string | null
          prod_no: string | null
          product_id: string | null
          qty_produced: number | null
          total_cost: number | null
          unit_cost: number | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          has_labor_txn?: never
          id?: string | null
          issue?: never
          items_count?: never
          labor_cost?: number | null
          prod_date?: string | null
          prod_no?: string | null
          product_id?: string | null
          qty_produced?: number | null
          total_cost?: number | null
          unit_cost?: number | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          has_labor_txn?: never
          id?: string | null
          issue?: never
          items_count?: never
          labor_cost?: number | null
          prod_date?: string | null
          prod_no?: string | null
          product_id?: string | null
          qty_produced?: number | null
          total_cost?: number | null
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "feed_production_invoices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "feed_products"
            referencedColumns: ["id"]
          },
        ]
      }
      v_hatchery_batches_full: {
        Row: {
          batch_number: string | null
          batch_type: string | null
          cancel_reason: string | null
          candle_due_date: string | null
          candling_day: number | null
          created_at: string | null
          created_by: string | null
          entry_date: string | null
          external_eggs: number | null
          hatcher_due_date: string | null
          id: string | null
          incubator_machine_no: string | null
          internal_eggs: number | null
          notes: string | null
          status: string | null
          total_chicks: number | null
          total_eggs_in: number | null
          transfer_to_hatcher_day: number | null
          updated_at: string | null
        }
        Relationships: []
      }
      v_hatchery_client_balances: {
        Row: {
          client_id: string | null
          client_name: string | null
          discount_amount: number | null
          invoices_count: number | null
          paid_amount: number | null
          remaining_amount: number | null
          total_amount: number | null
        }
        Relationships: []
      }
      v_hatchery_dashboard_kpis: {
        Row: {
          batches_awaiting_candling: number | null
          batches_awaiting_hatcher: number | null
          chicks_this_month: number | null
          eggs_in_incubators: number | null
          external_eggs: number | null
          hatch_rate_pct: number | null
          in_brooding: number | null
          in_hatcher: number | null
          internal_eggs: number | null
          invoices_discount: number | null
          invoices_paid: number | null
          invoices_remaining: number | null
          invoices_total: number | null
        }
        Relationships: []
      }
      v_hatchery_lab_ops_kpis: {
        Row: {
          chicks_this_month: number | null
          eggs_in_lab: number | null
          external_eggs: number | null
          hatch_rate_pct: number | null
          internal_eggs: number | null
          open_batches: number | null
        }
        Relationships: []
      }
      v_hr_employee_monthly_payroll: {
        Row: {
          absence_approved: number | null
          advances_approved: number | null
          base_salary: number | null
          days_deduction_approved: number | null
          department: string | null
          employee_id: string | null
          employee_name: string | null
          month: number | null
          net_salary: number | null
          other_deductions_approved: number | null
          pending_total: number | null
          total_deductions_approved: number | null
          year: number | null
        }
        Relationships: []
      }
      v_hr_treasury_advances: {
        Row: {
          advance_date: string | null
          amount: number | null
          created_at: string | null
          deducted_from_salary: boolean | null
          employee_id: string | null
          employee_name: string | null
          hr_deduction_id: string | null
          hr_status: string | null
          month: number | null
          reason: string | null
          reference_id: string | null
          rejection_reason: string | null
          source_table_part: string | null
          updated_at: string | null
          year: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hr_deductions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "hr_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_deductions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "hr_employees_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hr_deductions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "v_hr_employee_monthly_payroll"
            referencedColumns: ["employee_id"]
          },
        ]
      }
      v_hr_treasury_advances_unmatched: {
        Row: {
          advance_date: string | null
          amount: number | null
          reason: string | null
          recipient_name: string | null
          source_id: string | null
          source_status: string | null
          source_table: string | null
        }
        Relationships: []
      }
      v_inventory_balances: {
        Row: {
          available_stock: number | null
          blocked_from_costing: boolean | null
          blocked_stock: number | null
          category: string | null
          current_stock: number | null
          id: string | null
          is_active: boolean | null
          is_low_stock: boolean | null
          item_code: string | null
          last_movement_date: string | null
          low_stock_threshold: number | null
          module: string | null
          name: string | null
          reserved_stock: number | null
          total_value: number | null
          unit: string | null
          unit_cost: number | null
          warehouse_id: string | null
          warehouse_name: string | null
          warehouse_type: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "inventory_items_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      v_lab_customer_balances: {
        Row: {
          account_status: string | null
          balance: number | null
          batches_count: number | null
          customer_id: string | null
          customer_type: string | null
          last_batch_date: string | null
          last_payment_date: string | null
          name: string | null
          total_credit: number | null
          total_debit: number | null
        }
        Relationships: []
      }
      v_lab_external_summary: {
        Row: {
          open_count: number | null
          total_collected: number | null
          total_deposited: number | null
          total_outstanding: number | null
        }
        Relationships: []
      }
      v_lab_treasury_balances: {
        Row: {
          balance_approved: number | null
          balance_estimated: number | null
          net_movements: number | null
          official_balance: number | null
          opening_balance: number | null
          payment_method:
            | Database["public"]["Enums"]["lab_treasury_payment_method"]
            | null
        }
        Relationships: []
      }
      v_lab_treasury_dashboard: {
        Row: {
          expense_month: number | null
          expense_today: number | null
          income_month: number | null
          income_today: number | null
          total_balance: number | null
          total_chick_sales_income: number | null
          total_hatching_income: number | null
        }
        Relationships: []
      }
      v_lab_treasury_potential_duplicates: {
        Row: {
          amount: number | null
          category: string | null
          duplicate_created_at: string | null
          duplicate_created_by: string | null
          duplicate_description: string | null
          duplicate_id: string | null
          duplicate_source_table: string | null
          first_created_at: string | null
          first_created_by: string | null
          first_description: string | null
          first_id: string | null
          first_source_table: string | null
          movement_date: string | null
          movement_type:
            | Database["public"]["Enums"]["lab_treasury_movement_type"]
            | null
          party: string | null
          payment_method:
            | Database["public"]["Enums"]["lab_treasury_payment_method"]
            | null
        }
        Relationships: []
      }
      v_main_treasury_balance: {
        Row: {
          account_id: string | null
          account_type: string | null
          bank_name: string | null
          current_balance: number | null
          name: string | null
          net_movements: number | null
          opening_balance: number | null
          pending_amount: number | null
          pending_count: number | null
        }
        Relationships: []
      }
      v_meat_cost_variance: {
        Row: {
          actual_unit_cost: number | null
          canon_name: string | null
          extra_cost: number | null
          extra_per_unit: number | null
          finished_avg_cost: number | null
          invoices_count: number | null
          last_approved_at: string | null
          packaging_cost: number | null
          packaging_per_unit: number | null
          product_cost_price: number | null
          product_name: string | null
          product_sale_price: number | null
          raw_cost: number | null
          raw_per_unit: number | null
          spice_cost: number | null
          spice_per_unit: number | null
          total_cost: number | null
          total_qty: number | null
          variance: number | null
          variance_pct: number | null
        }
        Relationships: []
      }
      v_meat_finished_actual_cost: {
        Row: {
          actual_unit_cost: number | null
          canon_name: string | null
          extra_cost: number | null
          invoices_count: number | null
          last_approved_at: string | null
          packaging_cost: number | null
          product_name: string | null
          raw_cost: number | null
          spice_cost: number | null
          total_cost: number | null
          total_qty: number | null
        }
        Relationships: []
      }
      v_mother_farm_feed_balance: {
        Row: {
          balance_kg: number | null
          last_consumption_day: string | null
          last_consumption_kg: number | null
          last_supply_at: string | null
          last_supply_kg: number | null
        }
        Relationships: []
      }
      v_offer_box_cost_lines: {
        Row: {
          actual_unit_cost: number | null
          box_id: string | null
          box_name: string | null
          extra_per_unit: number | null
          is_gift: boolean | null
          line_cost: number | null
          line_price: number | null
          packaging_per_unit: number | null
          product_cost_price: number | null
          product_id: string | null
          product_name: string | null
          quantity: number | null
          raw_per_unit: number | null
          spice_per_unit: number | null
        }
        Relationships: [
          {
            foreignKeyName: "offer_box_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product_cost_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_box_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_box_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_agouza_readiness"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "offer_box_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "offer_box_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_reconciliation"
            referencedColumns: ["product_id"]
          },
        ]
      }
      v_offer_box_costs: {
        Row: {
          below_min_profit: boolean | null
          box_id: string | null
          box_name: string | null
          expires_at: string | null
          extra_cost: number | null
          is_active: boolean | null
          items_count: number | null
          items_value: number | null
          items_without_cost: number | null
          legacy_cost: number | null
          offer_price: number | null
          packaging_cost: number | null
          profit: number | null
          profit_pct: number | null
          raw_cost: number | null
          shipping_cost: number | null
          spice_cost: number | null
          starts_at: string | null
          total_cost: number | null
          total_qty: number | null
        }
        Relationships: []
      }
      v_product_stock_availability: {
        Row: {
          available_stock: number | null
          barcode: string | null
          blocked_qty: number | null
          can_fulfill: boolean | null
          current_stock: number | null
          inventory_item_id: string | null
          product_active: boolean | null
          product_id: string | null
          product_name: string | null
          reserved_qty: number | null
          unit_cost: number | null
          warehouse_id: string | null
          warehouse_name: string | null
        }
        Relationships: []
      }
      v_slaughter_custody_balance: {
        Row: {
          current_balance: number | null
          total_approved_expenses: number | null
          total_opening: number | null
        }
        Relationships: []
      }
      v_slaughter_custody_week_usage: {
        Row: {
          approved_total: number | null
          limit_amount: number | null
          pending_total: number | null
          week_end_date: string | null
          week_start_date: string | null
        }
        Relationships: []
      }
      v_slaughter_transfer_shipments: {
        Row: {
          batch_id: string | null
          batch_number: string | null
          branch_id: string | null
          butcher_1_id: string | null
          butcher_2_id: string | null
          butcher_3_id: string | null
          created_at: string | null
          items_count: number | null
          received_at: string | null
          shipment_no: string | null
          shipment_status: string | null
          slaughter_date: string | null
          total_kg: number | null
          total_value: number | null
          transferred_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "slaughter_batch_outputs_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "slaughter_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batch_outputs_received_warehouse_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "v_product_stock_availability"
            referencedColumns: ["warehouse_id"]
          },
          {
            foreignKeyName: "slaughter_batch_outputs_received_warehouse_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batches_butcher_1_id_fkey"
            columns: ["butcher_1_id"]
            isOneToOne: false
            referencedRelation: "slaughter_workers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batches_butcher_2_id_fkey"
            columns: ["butcher_2_id"]
            isOneToOne: false
            referencedRelation: "slaughter_workers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slaughter_batches_butcher_3_id_fkey"
            columns: ["butcher_3_id"]
            isOneToOne: false
            referencedRelation: "slaughter_workers"
            referencedColumns: ["id"]
          },
        ]
      }
      v_stock_reconciliation: {
        Row: {
          agouza_warehouse_stock: number | null
          barcode: string | null
          difference: number | null
          has_agouza_row: boolean | null
          has_main_row: boolean | null
          is_active: boolean | null
          legacy_stock: number | null
          main_warehouse_stock: number | null
          product_id: string | null
          product_name: string | null
          total_sales_inventory_stock: number | null
        }
        Relationships: []
      }
      v_treasury_inter_balances: {
        Row: {
          from_treasury: Database["public"]["Enums"]["treasury_kind"] | null
          net_outstanding: number | null
          pending_count: number | null
          to_treasury: Database["public"]["Enums"]["treasury_kind"] | null
          total_advanced: number | null
          total_settled: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      _assert_box_copy_editor: { Args: never; Returns: string }
      _assert_mf_invoice_approver: { Args: never; Returns: undefined }
      _box_copy_qty_share: {
        Args: { p_copies: number; p_index: number; p_total: number }
        Returns: number
      }
      _box_offer_shipping: {
        Args: { p_box_id: string; p_name: string }
        Returns: number
      }
      _commit_order_reservations_after_dispatch: {
        Args: { p_actor: string; p_order_id: string; p_reason: string }
        Returns: number
      }
      _ct_write_treasury: {
        Args: {
          _actor: string
          _amount: number
          _description: string
          _kind: string
          _main_account_id: string
          _source: string
          _source_id: string
          _source_table: string
        }
        Returns: undefined
      }
      _dispatch_order_stock_core: {
        Args: {
          p_actor?: string
          p_commit_reservations?: boolean
          p_note?: string
          p_order_id: string
        }
        Returns: Json
      }
      _log_order_stock_dispatch_failure: {
        Args: {
          p_details?: string
          p_error: string
          p_notify?: boolean
          p_order_id: string
        }
        Returns: string
      }
      _main_wh_auto_dispatch_from: { Args: never; Returns: string }
      _materialize_offer_box_copies: {
        Args: { p_offer_name: string; p_order_id: string }
        Returns: undefined
      }
      _order_auto_dispatch_allowed: {
        Args: { p_at: string; p_wh: string }
        Returns: boolean
      }
      _order_net_dispatched_items: {
        Args: { p_order_id: string }
        Returns: {
          item_id: string
          net_qty: number
          warehouse_id: string
        }[]
      }
      _plan_unlinked_box_copy_lines: {
        Args: { p_offer_name: string; p_order_id: string; p_virtual: number[] }
        Returns: {
          copy_index: number
          item_id: string
          keep_row: boolean
          quantity: number
        }[]
      }
      _recon_assert_manager: { Args: never; Returns: undefined }
      _recon_transition: {
        Args: {
          p_actor_col: string
          p_from: string[]
          p_id: string
          p_note: string
          p_to: string
        }
        Returns: {
          agouza_warehouse_stock: number | null
          approved_at: string | null
          approved_by: string | null
          audit_notes: Json
          barcode: string | null
          created_at: string
          created_by: string | null
          difference: number | null
          dismissed_at: string | null
          issue_type: string
          legacy_stock: number | null
          main_warehouse_stock: number | null
          product_id: string | null
          product_name: string | null
          proposal_id: string
          proposed_action: string
          proposed_adjustment_qty: number | null
          reason: string | null
          rejected_at: string | null
          rejected_by: string | null
          requires_manager_approval: boolean
          reviewed_at: string | null
          reviewed_by: string | null
          risk_level: string
          status: string
          target_warehouse_id: string | null
          total_sales_inventory_stock: number | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "stock_reconciliation_proposals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _resolve_order_stock_dispatch_failures: {
        Args: { p_by: string; p_order_id: string }
        Returns: number
      }
      _return_order_dispatched_stock: {
        Args: { p_order_id: string; p_reason: string }
        Returns: number
      }
      _sync_offer_instance_count: {
        Args: {
          p_actor: string
          p_offer_box_id: string
          p_offer_name: string
          p_order_id: string
        }
        Returns: undefined
      }
      activate_feed_bom: {
        Args: { p_notes?: string; p_recipe_id: string }
        Returns: Json
      }
      activate_meat_bom: {
        Args: { p_notes?: string; p_product_code: string; p_version: number }
        Returns: Json
      }
      add_feed_invoice_expense: {
        Args: {
          p_amount: number
          p_description: string
          p_expense_date?: string
          p_expense_type: string
          p_invoice_id: string
          p_notes?: string
          p_paid_from_treasury?: boolean
          p_payment_method?: string
          p_receipt_url?: string
          p_reference_id?: string
          p_treasury_kind?: string
        }
        Returns: string
      }
      adjust_main_warehouse_stock: {
        Args: { p_item_id: string; p_new_qty: number; p_reason: string }
        Returns: Json
      }
      agouza_daily_closure_close: {
        Args: { p_actual_balance: number; p_date: string; p_notes?: string }
        Returns: string
      }
      agouza_daily_closure_open: { Args: { p_date: string }; Returns: string }
      agouza_daily_closure_reopen: {
        Args: { p_date: string; p_reason: string }
        Returns: undefined
      }
      apply_feed_stock_count: {
        Args: { _count_id: string }
        Returns: undefined
      }
      apply_meat_stocktake: { Args: { p_id: string }; Returns: string }
      apply_mother_farm_daily_consumption: {
        Args: never
        Returns: {
          days_added: number
          total_deducted_kg: number
        }[]
      }
      apply_order_box_copy_change: {
        Args: {
          p_idempotency_key: string
          p_operation: string
          p_order_id: string
          p_payload: Json
          p_snapshot_token: string
          p_target_key: string
        }
        Returns: Json
      }
      apply_slaughter_cost_allocation: {
        Args: { p_slaughter_batch_id: string }
        Returns: Json
      }
      apply_slaughter_output_price_update: {
        Args: {
          p_manual_cost_per_kg: number
          p_manual_sale_price_per_kg: number
          p_output_id: string
          p_reason: string
        }
        Returns: undefined
      }
      approve_agouza_cash_handover: {
        Args: { p_handover_id: string }
        Returns: string
      }
      approve_agouza_reconciliation: {
        Args: { p_id: string }
        Returns: undefined
      }
      approve_courier_cash_handover: {
        Args: { p_note?: string; p_txn_id: string }
        Returns: Json
      }
      approve_courier_credit_override: {
        Args: { _line_id: string }
        Returns: string
      }
      approve_courier_discount: { Args: { _line_id: string }; Returns: string }
      approve_distribution_dispatch:
        | {
            Args: {
              p_custody_id: string
              p_idempotency_key?: string
              p_order_ids: string[]
              p_warehouse_id: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_custody_id: string
              p_idempotency_key?: string
              p_order_ids: string[]
              p_override_negative?: boolean
              p_warehouse_id: string
            }
            Returns: Json
          }
      approve_feed_batch_cost: {
        Args: {
          p_batch: string
          p_destination?: string
          p_final_qty: number
          p_notes?: string
        }
        Returns: string
      }
      approve_feed_production_invoice: {
        Args: {
          p_flag_reasons?: Json
          p_invoice_id: string
          p_review_note?: string
          p_was_flagged?: boolean
        }
        Returns: undefined
      }
      approve_feed_sales_return: {
        Args: { p_return_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cash_transaction_id: string | null
          created_at: string
          created_by: string | null
          customer: string
          feed_product_id: string
          id: string
          notes: string | null
          original_sale_id: string | null
          original_sale_no: string | null
          quantity_kg: number
          reason: string | null
          return_date: string
          return_no: string
          reverse_cash_transaction_id: string | null
          reverse_stock_movement_id: string | null
          status: string
          stock_movement_id: string | null
          total_amount: number | null
          treasury_account: string
          unit_price: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "feed_sales_returns"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      approve_low_yield_transfer: {
        Args: { p_batch_id: string; p_note?: string; p_warehouse_id: string }
        Returns: Json
      }
      approve_main_warehouse_transfer: {
        Args: { _txn_id: string }
        Returns: string
      }
      approve_meat_batch_cost: {
        Args: { p_batch_id: string; p_notes?: string; p_warehouse_id: string }
        Returns: Json
      }
      approve_meat_factory_batch: {
        Args: { p_batch_id: string }
        Returns: Json
      }
      approve_meat_manufacturing: { Args: { p_id: string }; Returns: string }
      approve_meat_manufacturing_invoice: {
        Args: { p_invoice_id: string }
        Returns: Json
      }
      approve_meat_purchase: {
        Args: { p_purchase_id: string }
        Returns: string
      }
      approve_meat_sale: { Args: { p_id: string }; Returns: string }
      approve_meat_sales_return: { Args: { p_id: string }; Returns: string }
      approve_proposal_for_future: {
        Args: { p_id: string; p_note?: string }
        Returns: {
          agouza_warehouse_stock: number | null
          approved_at: string | null
          approved_by: string | null
          audit_notes: Json
          barcode: string | null
          created_at: string
          created_by: string | null
          difference: number | null
          dismissed_at: string | null
          issue_type: string
          legacy_stock: number | null
          main_warehouse_stock: number | null
          product_id: string | null
          product_name: string | null
          proposal_id: string
          proposed_action: string
          proposed_adjustment_qty: number | null
          reason: string | null
          rejected_at: string | null
          rejected_by: string | null
          requires_manager_approval: boolean
          reviewed_at: string | null
          reviewed_by: string | null
          risk_level: string
          status: string
          target_warehouse_id: string | null
          total_sales_inventory_stock: number | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "stock_reconciliation_proposals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      approve_slaughter_batch: {
        Args: { p_batch_id: string }
        Returns: undefined
      }
      approve_stocktaking_session: {
        Args: { p_session_id: string }
        Returns: string
      }
      approve_warehouse_opening_balance: {
        Args: { p_id: string }
        Returns: string
      }
      approve_warehouse_reconciliation: {
        Args: { _id: string }
        Returns: string
      }
      approve_warehouse_transfer: {
        Args: { p_approved_lines?: Json; p_transfer_id: string }
        Returns: Json
      }
      bulk_delivery_cap_role_bypass: { Args: never; Returns: boolean }
      can_activate_bom: { Args: { _uid: string }; Returns: boolean }
      can_add_products: { Args: { _user_id: string }; Returns: boolean }
      can_approve_agouza: { Args: { _uid: string }; Returns: boolean }
      can_approve_batch: { Args: { _uid: string }; Returns: boolean }
      can_approve_feed_cost: { Args: { _user_id: string }; Returns: boolean }
      can_approve_feed_qc: { Args: { _user_id: string }; Returns: boolean }
      can_approve_hr_deductions: { Args: { _uid: string }; Returns: boolean }
      can_approve_inventory_override: {
        Args: { _uid: string }
        Returns: boolean
      }
      can_approve_treasury_transfer: {
        Args: { _user_id: string }
        Returns: boolean
      }
      can_approve_warehouse_transfer:
        | { Args: { _uid: string }; Returns: boolean }
        | { Args: { _transfer_id: string; _uid: string }; Returns: boolean }
      can_edit_product_price: { Args: { _user_id: string }; Returns: boolean }
      can_issue_feed_materials: { Args: { _user_id: string }; Returns: boolean }
      can_manage_agouza: { Args: { _uid: string }; Returns: boolean }
      can_manage_chick_orders: { Args: { _user_id: string }; Returns: boolean }
      can_manage_feed_batch: { Args: { _uid: string }; Returns: boolean }
      can_manage_feed_recipes: { Args: { _user_id: string }; Returns: boolean }
      can_manage_hatch_results: { Args: { _uid?: string }; Returns: boolean }
      can_manage_hr_documents: { Args: { _uid: string }; Returns: boolean }
      can_manage_lab_advances: { Args: { _uid: string }; Returns: boolean }
      can_manage_meat_batch: { Args: { _uid: string }; Returns: boolean }
      can_manage_review: { Args: { _uid: string }; Returns: boolean }
      can_operate_agouza_order: {
        Args: { p_op: string; p_order_id: string }
        Returns: boolean
      }
      can_post_inventory: { Args: { _uid: string }; Returns: boolean }
      can_receive_warehouse_transfer: {
        Args: { _destination_warehouse_id: string; _uid: string }
        Returns: boolean
      }
      can_record_hr_deductions: { Args: { _uid: string }; Returns: boolean }
      can_request_warehouse_transfer: {
        Args: { _dest: string; _src: string; _uid: string }
        Returns: boolean
      }
      can_view_hr_deductions: { Args: { _uid: string }; Returns: boolean }
      can_view_hr_documents: { Args: { _uid: string }; Returns: boolean }
      can_view_inventory_cost: { Args: { p_uid?: string }; Returns: boolean }
      can_view_treasury_transfer: {
        Args: { _user_id: string }
        Returns: boolean
      }
      cancel_feed_sales_return: {
        Args: { p_return_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cash_transaction_id: string | null
          created_at: string
          created_by: string | null
          customer: string
          feed_product_id: string
          id: string
          notes: string | null
          original_sale_id: string | null
          original_sale_no: string | null
          quantity_kg: number
          reason: string | null
          return_date: string
          return_no: string
          reverse_cash_transaction_id: string | null
          reverse_stock_movement_id: string | null
          status: string
          stock_movement_id: string | null
          total_amount: number | null
          treasury_account: string
          unit_price: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "feed_sales_returns"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_hatchery_batch: {
        Args: { _batch_id: string; _reason: string }
        Returns: undefined
      }
      cancel_meat_manufacturing_invoice: {
        Args: {
          p_force_partial?: boolean
          p_invoice_id: string
          p_reason: string
        }
        Returns: Json
      }
      cancel_meat_sales_return: { Args: { p_id: string }; Returns: string }
      cancel_mf_invoice: {
        Args: { p_id: string; p_reason: string; p_source_type: string }
        Returns: undefined
      }
      cancel_stocktaking_session: {
        Args: { p_session_id: string }
        Returns: undefined
      }
      cancel_transfer: {
        Args: { p_reason: string; p_transfer_id: string }
        Returns: Json
      }
      cancel_transfer_request: {
        Args: { p_transfer_id: string }
        Returns: Json
      }
      canonical_wh_item_name: { Args: { p_name: string }; Returns: string }
      check_duplicate_order_attempt: {
        Args: {
          p_customer_id: string
          p_customer_name: string
          p_customer_phone: string
          p_delivery_address?: string
          p_fulfillment_type?: string
          p_items?: Json
          p_note?: string
          p_own_repeat_confirmed?: boolean
          p_shipping_company?: string
        }
        Returns: Json
      }
      check_offer_expiry: { Args: never; Returns: boolean }
      check_order_stock_availability: {
        Args: { p_order_id: string }
        Returns: {
          available_qty: number
          barcode: string
          blocked_qty: number
          blocker_reason: string
          can_dispatch: boolean
          current_stock: number
          inventory_item_id: string
          order_id: string
          order_item_id: string
          order_number: string
          product_id: string
          product_name: string
          required_qty: number
          reserved_qty: number
          shipping_company: string
          source_warehouse_id: string
          source_warehouse_name: string
        }[]
      }
      chick_trading_add_expense: {
        Args: {
          _amount: number
          _batch_id: string
          _expense_date: string
          _expense_type: string
          _main_account_id: string
          _notes: string
          _quantity: number
          _treasury_source: string
          _unit: string
        }
        Returns: {
          amount: number
          batch_id: string
          created_at: string
          created_by: string | null
          expense_date: string
          expense_type: string
          id: string
          main_account_id: string | null
          notes: string | null
          quantity: number | null
          treasury_source: string
          unit: string | null
        }
        SetofOptions: {
          from: "*"
          to: "chick_trading_expenses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      chick_trading_add_mortality: {
        Args: {
          _batch_id: string
          _count: number
          _mortality_date: string
          _reason: string
        }
        Returns: {
          batch_id: string
          count: number
          created_at: string
          created_by: string | null
          id: string
          mortality_date: string
          reason: string | null
        }
        SetofOptions: {
          from: "*"
          to: "chick_trading_mortality"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      chick_trading_batch_has_activity: {
        Args: { _batch_id: string }
        Returns: boolean
      }
      chick_trading_batch_pnl: { Args: { _batch_id: string }; Returns: Json }
      chick_trading_cancel_sale: {
        Args: { _reason: string; _sale_id: string }
        Returns: undefined
      }
      chick_trading_collect_sale: {
        Args: { _main_account_id: string; _sale_id: string; _treasury: string }
        Returns: {
          address: string | null
          batch_id: string
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          collected: boolean
          collected_at: string | null
          collected_by: string | null
          collection_main_account_id: string | null
          collection_treasury: string | null
          cost_per_chick_snapshot: number
          created_at: string
          created_by: string | null
          customer_name: string
          id: string
          main_account_id: string | null
          notes: string | null
          payment_method: string
          phone: string | null
          profit_snapshot: number
          quantity: number
          sale_date: string
          sale_no: string
          status: string
          total: number
          total_cost_snapshot: number
          treasury_destination: string | null
          unit_price: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "chick_trading_sales"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      chick_trading_create_operational_batch: {
        Args: { _batch_id: string }
        Returns: string
      }
      chick_trading_create_purchase: {
        Args: {
          _age: number
          _attachment_url: string
          _count: number
          _disinfection: number
          _main_account_id: string
          _notes: string
          _other: number
          _purchase_date: string
          _supplier: string
          _transport: number
          _treasury_source: string
          _unit_price: number
        }
        Returns: {
          age_at_purchase: number
          attachment_url: string | null
          batch_no: string
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string | null
          current_count: number
          dead_count: number
          deferred_paid_at: string | null
          deferred_payment_treasury: string | null
          diff_amount: number
          diff_treasury_source: string | null
          disinfection_cost: number
          id: string
          linked_brooding_batch_id: string | null
          main_account_id: string | null
          notes: string | null
          original_count: number
          other_costs: number
          paid_amount: number
          payment_status: string
          purchase_date: string
          purchase_total: number
          settlement_id: string | null
          sold_count: number
          status: string
          supplier_name: string
          transport_cost: number
          treasury_source: string
          unit_purchase_price: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "chick_trading_batches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      chick_trading_create_purchase_v2: {
        Args: {
          _age: number
          _attachment_url: string
          _count: number
          _diff_treasury_source?: string
          _disinfection: number
          _main_account_id: string
          _notes: string
          _other: number
          _purchase_date: string
          _settlement_amount?: number
          _settlement_customer?: string
          _settlement_notes?: string
          _supplier: string
          _transport: number
          _treasury_source: string
          _unit_price: number
        }
        Returns: {
          age_at_purchase: number
          attachment_url: string | null
          batch_no: string
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string | null
          current_count: number
          dead_count: number
          deferred_paid_at: string | null
          deferred_payment_treasury: string | null
          diff_amount: number
          diff_treasury_source: string | null
          disinfection_cost: number
          id: string
          linked_brooding_batch_id: string | null
          main_account_id: string | null
          notes: string | null
          original_count: number
          other_costs: number
          paid_amount: number
          payment_status: string
          purchase_date: string
          purchase_total: number
          settlement_id: string | null
          sold_count: number
          status: string
          supplier_name: string
          transport_cost: number
          treasury_source: string
          unit_purchase_price: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "chick_trading_batches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      chick_trading_create_sale: {
        Args: {
          _address: string
          _batch_id: string
          _customer: string
          _main_account_id: string
          _notes: string
          _payment_method: string
          _phone: string
          _quantity: number
          _sale_date: string
          _treasury_destination: string
          _unit_price: number
        }
        Returns: {
          address: string | null
          batch_id: string
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          collected: boolean
          collected_at: string | null
          collected_by: string | null
          collection_main_account_id: string | null
          collection_treasury: string | null
          cost_per_chick_snapshot: number
          created_at: string
          created_by: string | null
          customer_name: string
          id: string
          main_account_id: string | null
          notes: string | null
          payment_method: string
          phone: string | null
          profit_snapshot: number
          quantity: number
          sale_date: string
          sale_no: string
          status: string
          total: number
          total_cost_snapshot: number
          treasury_destination: string | null
          unit_price: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "chick_trading_sales"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      chick_trading_customer_balance: {
        Args: { _customer: string }
        Returns: number
      }
      chick_trading_customers_with_debt: {
        Args: never
        Returns: {
          balance: number
          customer_name: string
        }[]
      }
      chick_trading_pay_deferred_purchase: {
        Args: {
          _amount?: number
          _batch_id: string
          _main_account_id?: string
          _notes?: string
          _treasury: string
        }
        Returns: {
          age_at_purchase: number
          attachment_url: string | null
          batch_no: string
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string | null
          current_count: number
          dead_count: number
          deferred_paid_at: string | null
          deferred_payment_treasury: string | null
          diff_amount: number
          diff_treasury_source: string | null
          disinfection_cost: number
          id: string
          linked_brooding_batch_id: string | null
          main_account_id: string | null
          notes: string | null
          original_count: number
          other_costs: number
          paid_amount: number
          payment_status: string
          purchase_date: string
          purchase_total: number
          settlement_id: string | null
          sold_count: number
          status: string
          supplier_name: string
          transport_cost: number
          treasury_source: string
          unit_purchase_price: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "chick_trading_batches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      chick_trading_update_batch: {
        Args: {
          _age: number
          _batch_id: string
          _notes: string
          _original_count: number
          _purchase_date: string
          _supplier: string
          _treasury_source: string
          _unit_price: number
        }
        Returns: undefined
      }
      close_courier_day: {
        Args: { _custody_id: string; _date: string }
        Returns: string
      }
      close_legacy_doc_by_stocktake: {
        Args: { p_doc_id: string; p_doc_type: string; p_reason: string }
        Returns: Json
      }
      close_legacy_docs_by_stocktake: {
        Args: { p_doc_ids: string[]; p_doc_type: string; p_reason: string }
        Returns: Json
      }
      closed_loop_open_items: {
        Args: never
        Returns: {
          item: string
        }[]
      }
      closed_loop_stale_writers: {
        Args: never
        Returns: {
          function_name: string
        }[]
      }
      cm_attach_recording: { Args: { _upload_id: string }; Returns: undefined }
      cm_attribute_conversation: {
        Args: {
          _conversation_id: string
          _ctwa_clid?: string
          _manual_campaign_id?: string
          _manual_value?: string
          _referral_headline?: string
          _referral_source_id?: string
          _referral_source_type?: string
        }
        Returns: string
      }
      cm_begin_recording_upload: {
        Args: {
          _call_id: string
          _mime: string
          _original_name?: string
          _size_bytes: number
        }
        Returns: Json
      }
      cm_campaign_moderator_on: {
        Args: {
          _campaign_id: string
          _day: string
        }
        Returns: string
      }
      cm_can_listen_recordings: { Args: never; Returns: boolean }
      cm_can_manage: { Args: never; Returns: boolean }
      cm_can_manage_campaigns: { Args: never; Returns: boolean }
      cm_can_read_all: { Args: never; Returns: boolean }
      cm_can_see_conversation: {
        Args: { _conversation_id: string }
        Returns: boolean
      }
      cm_can_upload_recordings: { Args: never; Returns: boolean }
      cm_can_write_spend: { Args: never; Returns: boolean }
      cm_cdr_duration: { Args: { _v: string }; Returns: number }
      cm_cdr_ts: { Args: { _v: string }; Returns: string }
      cm_clock_start: { Args: { _ts: string }; Returns: string }
      cm_complete_recording_upload: {
        Args: { _upload_id: string }
        Returns: Json
      }
      cm_current_moderator_id: { Args: never; Returns: string }
      cm_customer_for_phone: { Args: { _phone: string }; Returns: string }
      cm_distribute_conversation: {
        Args: {
          _at?: string
          _conversation_id: string
        }
        Returns: {
          moderator_id: string
          via: string
        }[]
      }
      cm_evaluate_first_reply: {
        Args: {
          _conversation_id: string
          _now?: string
        }
        Returns: {
          status: string
          target_min: number
          elapsed_min: number
          cover_moderator_ids: string[]
        }[]
      }
      cm_first_reply_kpi_status: {
        Args: {
          _clock: string
          _first_reply: string
          _now?: string
          _owner: string
          _was_cover: boolean
        }
        Returns: string
      }
      cm_gate_allows: { Args: never; Returns: boolean }
      cm_gate_assert: { Args: never; Returns: boolean }
      cm_import_hotline_cdr: { Args: { _rows: Json }; Returns: Json }
      cm_ingest_call_recording: {
        Args: {
          _external_call_id: string
          _mime: string
          _path?: string
          _phone: string
          _size_bytes: number
          _started_at: string
        }
        Returns: Json
      }
      cm_ingest_whatsapp_message: {
        Args: {
          _body?: string
          _ctwa_clid?: string
          _phone_number_id: string
          _profile_name: string
          _provider_message_id: string
          _raw?: Json
          _referral_headline?: string
          _referral_source_id?: string
          _referral_source_type?: string
          _sent_at: string
          _type?: string
          _wa_id: string
        }
        Returns: Json
      }
      cm_is_service: { Args: never; Returns: boolean }
      cm_is_supervisor: { Args: never; Returns: boolean }
      cm_is_system_or_manager: { Args: never; Returns: boolean }
      cm_is_viewer: { Args: never; Returns: boolean }
      cm_kpi_by_campaign: {
        Args: { _from: string; _to: string }
        Returns: {
          campaign_id: string
          campaign_name: string
          spend: number
          conversations: number
          converted: number
          orders: number
          delivered: number
          resolved: number
          delivered_value: number
          cost_per_delivered: number
        }[]
      }
      cm_kpi_by_moderator: {
        Args: { _from: string; _to: string }
        Returns: {
          moderator_id: string
          display_name: string
          conversations: number
          on_time: number
          cover: number
          late: number
          pending: number
          abandoned: number
          converted: number
          missed_calls: number
          missed_followed: number
          orders: number
          delivered: number
          resolved: number
          delivered_value: number
          campaign_delivered: number
          allocated_spend: number
          cost_per_delivered: number
        }[]
      }
      cm_line_owner_on: {
        Args: { _day: string; _line_id: string }
        Returns: string
      }
      cm_link_conversation_order: {
        Args: {
          _conversation_id: string
          _manual?: boolean
          _order_id: string
        }
        Returns: string
      }
      cm_local_date: { Args: { _ts: string }; Returns: string }
      cm_mark_missed_call_followed_up: {
        Args: { _call_id: string }
        Returns: undefined
      }
      cm_merge_customers: {
        Args: {
          _merged: string
          _reason?: string
          _review_id?: string
          _survivor: string
        }
        Returns: string
      }
      cm_moderator_available: {
        Args: {
          _moderator_id: string
          _ts: string
        }
        Returns: boolean
      }
      cm_moderator_id_for_name: { Args: { _name: string }; Returns: string }
      cm_normalize_phone: { Args: { _raw: string }; Returns: string }
      cm_on_shift_moderators: {
        Args: { _ts: string }
        Returns: {
          moderator_id: string
        }[]
      }
      cm_order_is_cancelled: { Args: { _status: string }; Returns: boolean }
      cm_order_is_delivered: { Args: { _status: string }; Returns: boolean }
      cm_order_is_resolved: { Args: { _status: string }; Returns: boolean }
      cm_order_matches_phone: {
        Args: {
          _order_id: string
          _phone_norm: string
        }
        Returns: boolean
      }
      cm_phone_is_valid: { Args: { _norm: string }; Returns: boolean }
      cm_reassign_conversation: {
        Args: {
          _conversation_id: string
          _moderator_id: string
          _reason?: string
        }
        Returns: string
      }
      cm_recording_ext: { Args: { _mime: string }; Returns: string }
      cm_recording_max_bytes: { Args: never; Returns: number }
      cm_request_recording_access: { Args: { _call_id: string }; Returns: Json }
      cm_service_minutes: {
        Args: { _from: string; _to: string }
        Returns: number
      }
      cm_set_cover: {
        Args: {
          _conversation_id: string
          _moderator_id: string
          _on?: boolean
        }
        Returns: undefined
      }
      cm_set_feature_gate: { Args: { _mode: string }; Returns: string }
      cm_split_phone_field: { Args: { _raw: string }; Returns: string[] }
      cm_suggest_conversation_orders: {
        Args: {
          _conversation_id: string
        }
        Returns: {
          order_id: string
          order_number: string
          created_at: string
          status: string
          total: number
          already_linked: boolean
        }[]
      }
      cm_sync_customer_phones: { Args: never; Returns: Json }
      cm_undo_merge: { Args: { _merge_id: string }; Returns: undefined }
      cm_upsert_ad_spend: {
        Args: { _rows: Json; _source?: string }
        Returns: Json
      }
      commit_agouza_stock_on_delivery: {
        Args: { p_order_id: string }
        Returns: Json
      }
      compare_period_to_snapshot: {
        Args: { p_raise_alert?: boolean; p_snapshot_id: string }
        Returns: Json
      }
      compute_hatchery_invoice: { Args: { _lot_id: string }; Returns: string }
      confirm_lab_to_custody_transfer: {
        Args: { p_transfer_id: string }
        Returns: undefined
      }
      confirm_main_to_custody_transfer: {
        Args: { p_transfer_id: string }
        Returns: string
      }
      confirm_own_repeat_order_attempt: {
        Args: { p_attempt_id: string; p_order_id: string }
        Returns: boolean
      }
      confirm_transfer_receipt: {
        Args: { p_lines: Json; p_notes?: string; p_transfer_id: string }
        Returns: Json
      }
      correct_courier_assignment: {
        Args: {
          p_action: string
          p_assignment_id: string
          p_new_amount?: number
          p_reason: string
        }
        Returns: Json
      }
      create_agouza_reconciliation: {
        Args: {
          p_actual_balance: number
          p_kind?: string
          p_notes?: string
          p_recon_date: string
        }
        Returns: string
      }
      create_and_send_transfer: {
        Args: {
          p_destination_warehouse_id: string
          p_lines: Json
          p_notes?: string
          p_source_warehouse_id: string
        }
        Returns: Json
      }
      create_feed_production_invoice_atomic:
        | {
            Args: {
              p_bags: number
              p_client_request_id: string
              p_items: Json
              p_labor_cost: number
              p_notes: string
              p_prod_date: string
              p_product_id: string
              p_qty_produced: number
            }
            Returns: string
          }
        | {
            Args: {
              p_items: Json
              p_labor_cost: number
              p_notes: string
              p_product_id: string
              p_qty_produced: number
            }
            Returns: string
          }
      create_lab_to_custody_transfer: {
        Args: {
          p_amount: number
          p_custody_keeper_id: string
          p_notes?: string
          p_payment_method?: string
          p_transfer_date: string
        }
        Returns: string
      }
      create_order_from_duplicate_approval: {
        Args: { p_id: string }
        Returns: string
      }
      create_stocktaking_session: {
        Args: {
          p_count_date?: string
          p_notes?: string
          p_stocktaker_name: string
          p_warehouse_id: string
        }
        Returns: string
      }
      current_user_normalized_name: { Args: never; Returns: string }
      customer_has_other_order_this_month: {
        Args: { p_customer_id: string; p_user_id: string }
        Returns: boolean
      }
      customer_has_other_order_today: {
        Args: { p_customer_id: string; p_user_id: string }
        Returns: boolean
      }
      deactivate_expired_offers: { Args: never; Returns: undefined }
      decide_duplicate_order_approval: {
        Args: { p_approve: boolean; p_id: string; p_reason?: string }
        Returns: {
          created_at: string
          customer_id: string
          decided_at: string | null
          decided_by: string | null
          duplicate_score: number | null
          executive_decided_at: string | null
          executive_decided_by: string | null
          executive_decision: string
          executive_reason: string | null
          expires_at: string
          id: string
          marketing_decided_at: string | null
          marketing_decided_by: string | null
          marketing_decision: string
          marketing_reason: string | null
          matched_order_id: string | null
          note: string | null
          proposed_items: Json
          proposed_order: Json
          reason: string | null
          requested_by: string
          resolved_order_id: string | null
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "duplicate_order_approvals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      default_pack_weight_kg: { Args: { p_name: string }; Returns: number }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      delete_stocktaking_line: {
        Args: { p_line_id: string }
        Returns: undefined
      }
      deposit_courier_day_cash: {
        Args: { p_custody_id: string; p_day: string; p_notes?: string }
        Returns: Json
      }
      dismiss_proposal: {
        Args: { p_id: string; p_reason: string }
        Returns: {
          agouza_warehouse_stock: number | null
          approved_at: string | null
          approved_by: string | null
          audit_notes: Json
          barcode: string | null
          created_at: string
          created_by: string | null
          difference: number | null
          dismissed_at: string | null
          issue_type: string
          legacy_stock: number | null
          main_warehouse_stock: number | null
          product_id: string | null
          product_name: string | null
          proposal_id: string
          proposed_action: string
          proposed_adjustment_qty: number | null
          reason: string | null
          rejected_at: string | null
          rejected_by: string | null
          requires_manager_approval: boolean
          reviewed_at: string | null
          reviewed_by: string | null
          risk_level: string
          status: string
          target_warehouse_id: string | null
          total_sales_inventory_stock: number | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "stock_reconciliation_proposals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dispatch_dry_run: {
        Args: { p_order_id: string }
        Returns: {
          available_qty: number
          barcode: string
          blocker_reason: string
          can_dispatch: boolean
          double_deduction_risk: boolean
          expected_idempotency_key: Json
          expected_movement: Json
          inventory_item_id: string
          is_active: boolean
          legacy_behavior: string
          new_behavior: string
          order_id: string
          order_item_id: string
          order_number: string
          product_id: string
          product_name: string
          required_qty: number
          shipping_company: string
          source_warehouse_id: string
          stock_status: string
          warehouse_name: string
          would_be_unique: boolean
          would_conflict: boolean
        }[]
      }
      dispatch_order_stock: { Args: { p_order_id: string }; Returns: Json }
      distribute_slaughter_cost_event: {
        Args: {
          p_created_by: string
          p_event_date: string
          p_event_type: string
          p_exclude_receipt_id?: string
          p_notes?: string
          p_source_id: string
          p_source_table: string
          p_total_cost: number
        }
        Returns: string
      }
      edit_approved_feed_production_invoice: {
        Args: {
          p_bags: number
          p_edit_reason: string
          p_invoice_id: string
          p_items: Json
          p_labor_cost: number
          p_notes: string
          p_prod_date: string
          p_qty_produced: number
        }
        Returns: undefined
      }
      email_queue_dispatch: { Args: never; Returns: undefined }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      ensure_brooding_feed_row: {
        Args: { _feed_name: string }
        Returns: string
      }
      ensure_hatch_batch_lot: {
        Args: { p_hatch_batch_id: string }
        Returns: string
      }
      ensure_packaging_warehouse: { Args: never; Returns: string }
      ensure_slaughter_feed_raw_row: {
        Args: { _name: string; _raw_material_id: string }
        Returns: string
      }
      ensure_slaughter_feed_row: {
        Args: { _feed_name: string; _feed_product_id: string }
        Returns: string
      }
      executive_dashboard_summary: {
        Args: { p_from?: string; p_to?: string }
        Returns: Json
      }
      fd_activate_bom_v2: { Args: { p_product_code: string }; Returns: Json }
      fd_can_manage: { Args: { _uid: string }; Returns: boolean }
      fd_create_feed_batch_draft: {
        Args: {
          p_label?: string
          p_notes?: string
          p_planned_qty: number
          p_production_date?: string
          p_recipe_id: string
        }
        Returns: string
      }
      fd_create_meat_batch_draft: {
        Args: {
          p_label?: string
          p_notes?: string
          p_planned_qty: number
          p_product_code: string
          p_production_date?: string
        }
        Returns: string
      }
      fd_feed_edit_consumption_qty: {
        Args: { p_actual_qty: number; p_line_id: string }
        Returns: Json
      }
      fd_feed_persist_lines: { Args: { p_batch_id: string }; Returns: Json }
      fd_feed_set_fields: {
        Args: {
          p_actual_qty?: number
          p_batch_id: string
          p_finished_item_id?: string
          p_labor_cost?: number
          p_other_cost?: number
          p_service_cost?: number
          p_target_warehouse_id?: string
          p_waste_cost?: number
          p_waste_qty?: number
        }
        Returns: Json
      }
      fd_link_factory_items: { Args: never; Returns: Json }
      fd_meat_edit_consumption_qty: {
        Args: { p_actual_qty: number; p_line_id: string }
        Returns: Json
      }
      fd_meat_persist_lines: { Args: { p_batch_id: string }; Returns: Json }
      fd_meat_set_fields: {
        Args: {
          p_actual_qty?: number
          p_batch_id: string
          p_finished_item_id?: string
          p_labor_cost?: number
          p_other_expenses?: number
          p_service_cost?: number
          p_target_warehouse_id?: string
          p_waste_cost?: number
          p_waste_qty?: number
        }
        Returns: Json
      }
      fd_plan_feed_batch: {
        Args: { p_planned_qty: number; p_recipe_id: string }
        Returns: Json
      }
      fd_plan_meat_batch: {
        Args: { p_planned_qty: number; p_product_code: string }
        Returns: Json
      }
      fd_resolve_feed_finished_item: {
        Args: { p_feed_product_id: string; p_warehouse_id: string }
        Returns: string
      }
      fd_resolve_meat_finished_item: {
        Args: { p_product_code: string; p_warehouse_id: string }
        Returns: string
      }
      feed_batch_approve: {
        Args: {
          p_batch_id: string
          p_override_negative?: boolean
          p_override_reason?: string
        }
        Returns: Json
      }
      feed_batch_cancel:
        | { Args: { p_batch_id: string; p_reason: string }; Returns: Json }
        | {
            Args: { p_batch_id: string; p_force?: boolean; p_reason: string }
            Returns: Json
          }
      feed_batch_cancel_preview: { Args: { p_batch_id: string }; Returns: Json }
      feed_batch_close: { Args: { p_batch_id: string }; Returns: Json }
      feed_batch_submit_review: { Args: { p_batch_id: string }; Returns: Json }
      feed_factory_dashboard_stats: {
        Args: never
        Returns: {
          net_sales_month: number
          net_sales_today: number
          net_sales_year: number
          purchases_month: number
          purchases_today: number
          purchases_year: number
          returns_month: number
          returns_today: number
          returns_year: number
          sales_month: number
          sales_today: number
          sales_year: number
        }[]
      }
      feed_treasury_cancel_txn: {
        Args: { p_id: string; p_reason: string }
        Returns: Json
      }
      finalize_feed_production: {
        Args: { _invoice_id: string }
        Returns: undefined
      }
      finalize_meat_production: {
        Args: { _invoice_id: string }
        Returns: undefined
      }
      finalize_slaughter_batch: { Args: { p_batch_id: string }; Returns: Json }
      find_duplicate_order_candidates: {
        Args: {
          p_customer_id: string
          p_customer_name: string
          p_customer_phone: string
          p_delivery_address?: string
          p_fulfillment_type?: string
          p_items?: Json
          p_shipping_company?: string
        }
        Returns: {
          created_at: string
          customer_name: string
          customer_phone: string
          delivery_address: string
          fulfillment_type: string
          matched_on_address: boolean
          matched_on_items: boolean
          matched_on_name: boolean
          matched_on_phone: boolean
          matched_on_same_day: boolean
          matched_on_shipping: boolean
          matched_order_id: string
          moderator_name: string
          order_number: string
          products_summary: string
          shipping_company: string
          similarity_score: number
          status: string
        }[]
      }
      find_own_repeat_order_candidates: {
        Args: {
          p_customer_id: string
          p_customer_name: string
          p_customer_phone: string
          p_delivery_address?: string
          p_fulfillment_type?: string
          p_items?: Json
          p_shipping_company?: string
        }
        Returns: {
          created_at: string
          customer_name: string
          customer_phone: string
          delivery_address: string
          fulfillment_type: string
          matched_on_address: boolean
          matched_on_items: boolean
          matched_on_name: boolean
          matched_on_phone: boolean
          matched_on_same_day: boolean
          matched_on_shipping: boolean
          matched_order_id: string
          moderator_name: string
          order_number: string
          products_summary: string
          shipping_company: string
          similarity_score: number
          status: string
        }[]
      }
      fix_feed_sales_return_refund: {
        Args: { p_return_id: string }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cash_transaction_id: string | null
          created_at: string
          created_by: string | null
          customer: string
          feed_product_id: string
          id: string
          notes: string | null
          original_sale_id: string | null
          original_sale_no: string | null
          quantity_kg: number
          reason: string | null
          return_date: string
          return_no: string
          reverse_cash_transaction_id: string | null
          reverse_stock_movement_id: string | null
          status: string
          stock_movement_id: string | null
          total_amount: number | null
          treasury_account: string
          unit_price: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "feed_sales_returns"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      gen_meat_invoice_no: { Args: never; Returns: string }
      gen_meat_purchase_invoice_no: { Args: never; Returns: string }
      gen_transfer_no: { Args: never; Returns: string }
      generate_order_number: { Args: never; Returns: string }
      generate_stock_reconciliation_proposals: {
        Args: never
        Returns: {
          inserted: number
          snapshot_batch_id: string
          total_processed: number
          updated: number
        }[]
      }
      get_agouza_daily_summary: { Args: { p_date: string }; Returns: Json }
      get_agouza_order_reservation_status: {
        Args: { p_order_id: string }
        Returns: {
          available: number
          inventory_item_id: string
          product_id: string
          requested: number
          reservation_status: string
          reserved: number
          shortage: number
          stock: number
        }[]
      }
      get_dashboard_overview: { Args: never; Returns: Json }
      get_farm_idle_threshold: { Args: never; Returns: number }
      get_hr_documents_status: {
        Args: never
        Returns: {
          employee_id: string
          has_contract: boolean
          has_id: boolean
        }[]
      }
      get_notification_badge_counts: {
        Args: never
        Returns: {
          always_urgent_count: number
          order_urgent_null_type_count: number
          order_urgent_typed_count: number
          unread_count: number
        }[]
      }
      get_or_create_wh_item: {
        Args: {
          p_category?: string
          p_module?: string
          p_name: string
          p_product_id?: string
          p_unit?: string
          p_warehouse_id: string
        }
        Returns: string
      }
      get_orders_by_source: {
        Args: { p_from?: string }
        Returns: {
          order_count: number
          source: string
        }[]
      }
      get_potential_duplicate_orders_report: {
        Args: { p_limit?: number }
        Returns: {
          cairo_order_date: string
          moderator_a: string
          moderator_b: string
          order_a_created_at: string
          order_a_customer_name: string
          order_a_id: string
          order_a_number: string
          order_b_created_at: string
          order_b_customer_name: string
          order_b_id: string
          order_b_number: string
          products_a: string
          products_b: string
          same_address: boolean
          same_items: boolean
          same_shipping: boolean
          shared_phone: string
          similarity_score: number
          status_a: string
          status_b: string
        }[]
      }
      get_production_dashboard: {
        Args: { p_from?: string; p_to?: string }
        Returns: Json
      }
      get_report_aggregates: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      get_sales_kg_prices_for_month: {
        Args: { p_month: number; p_year: number }
        Returns: {
          bone_meat_price: number
          effective_from: string
          meat_price: number
          processed_price: number
        }[]
      }
      get_slaughterhouse_summary: {
        Args: { p_from?: string; p_to?: string }
        Returns: Json
      }
      get_top_offer_boxes_by_days: {
        Args: { p_days?: number; p_limit?: number }
        Returns: {
          items_count: number
          offer_name: string
          orders_count: number
          total_sales: number
        }[]
      }
      get_top_products_by_days: {
        Args: { p_days?: number; p_limit?: number }
        Returns: {
          orders_count: number
          product_id: string
          product_name: string
          quantity: number
          total_sales: number
          unit: string
        }[]
      }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      has_any_role: {
        Args: {
          _roles: Database["public"]["Enums"]["app_role"][]
          _user_id: string
        }
        Returns: boolean
      }
      has_approved_duplicate_order: {
        Args: { p_customer_id: string; p_user_id: string }
        Returns: boolean
      }
      has_main_treasury_access: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hr_avatar_directory: {
        Args: never
        Returns: {
          department: string
          full_name: string
          id: string
          job_title: string
          photo_url: string
          status: string
          user_id: string
        }[]
      }
      hr_compute_pay_day: {
        Args: {
          p_department: string
          p_full_name: string
          p_location_id: string
        }
        Returns: number
      }
      hr_link_advance_to_employee: {
        Args: {
          p_amount: number
          p_date: string
          p_employee_id: string
          p_reason: string
          p_source_id: string
          p_source_table: string
        }
        Returns: string
      }
      hr_map_source_status: { Args: { p: string }; Returns: string }
      hr_match_employee_by_name: { Args: { p_name: string }; Returns: string }
      hr_norm_name: { Args: { p: string }; Returns: string }
      hr_text_is_advance: { Args: { p: string }; Returns: boolean }
      hr_upsert_treasury_advance: {
        Args: {
          p_amount: number
          p_date: string
          p_employee_id: string
          p_reason: string
          p_rejection?: string
          p_source_id: string
          p_source_table: string
          p_status: string
        }
        Returns: string
      }
      im_send_reply: {
        Args: { p_body: string; p_message_id: string }
        Returns: string
      }
      import_post_catalog: { Args: { p_run_id: string }; Returns: Json }
      import_post_stock_snapshot: {
        Args: { p_run_id: string; p_warehouse_id: string }
        Returns: Json
      }
      import_validate_catalog: { Args: { p_run_id: string }; Returns: Json }
      insert_waybill_sync_conflict: {
        Args: {
          p_details: Json
          p_incoming_bill_no: string
          p_manual_bill_no: string
          p_order_id: string
          p_source: string
        }
        Returns: undefined
      }
      inv_can_consume: {
        Args: { p_item_id: string; p_qty: number }
        Returns: Json
      }
      inv_can_view_cost: { Args: never; Returns: boolean }
      inv_get_financial_balances: {
        Args: {
          p_active_only?: boolean
          p_limit?: number
          p_modules?: string[]
          p_offset?: number
          p_warehouse_ids?: string[]
        }
        Returns: {
          available_stock: number
          blocked_stock: number
          category: string
          current_stock: number
          has_zero_cost: boolean
          inventory_item_id: string
          is_active: boolean
          item_code: string
          item_name: string
          last_movement_date: string
          module: string
          product_id: string
          reserved_stock: number
          total_value: number
          unit: string
          unit_cost: number
          warehouse_id: string
          warehouse_name: string
        }[]
      }
      inv_get_financial_movements: {
        Args: {
          p_date_from?: string
          p_date_to?: string
          p_item_id?: string
          p_limit?: number
          p_modules?: string[]
          p_movement_types?: string[]
          p_offset?: number
          p_warehouse_ids?: string[]
        }
        Returns: {
          approval_status: string
          destination_warehouse_id: string
          item_id: string
          item_name: string
          module: string
          movement_id: string
          movement_no: string
          movement_type: string
          performed_at: string
          performed_by: string
          quantity: number
          reason: string
          reference: string
          source_warehouse_id: string
          total_cost: number
          unit: string
          unit_cost: number
          warehouse_id: string
          warehouse_name: string
        }[]
      }
      inv_get_operational_balances: {
        Args: {
          p_active_only?: boolean
          p_limit?: number
          p_modules?: string[]
          p_offset?: number
          p_search?: string
          p_warehouse_ids?: string[]
        }
        Returns: {
          available_stock: number
          blocked_stock: number
          category: string
          current_stock: number
          inventory_item_id: string
          is_active: boolean
          is_low_stock: boolean
          item_code: string
          item_name: string
          last_movement_date: string
          low_stock_threshold: number
          module: string
          product_id: string
          reserved_stock: number
          unit: string
          warehouse_id: string
          warehouse_name: string
          warehouse_type: string
        }[]
      }
      inv_get_operational_movements: {
        Args: {
          p_date_from?: string
          p_date_to?: string
          p_item_id?: string
          p_limit?: number
          p_modules?: string[]
          p_movement_no?: string
          p_movement_types?: string[]
          p_offset?: number
          p_warehouse_ids?: string[]
        }
        Returns: {
          approval_status: string
          created_at: string
          destination_warehouse_id: string
          item_code: string
          item_id: string
          item_name: string
          module: string
          movement_id: string
          movement_no: string
          movement_type: string
          performed_at: string
          performed_by: string
          quantity: number
          reason: string
          reference: string
          reference_id: string
          reference_type: string
          source_warehouse_id: string
          unit: string
          warehouse_id: string
          warehouse_name: string
        }[]
      }
      inv_get_sales_availability: {
        Args: {
          p_active_only?: boolean
          p_inventory_item_ids?: string[]
          p_limit?: number
          p_offset?: number
          p_product_ids?: string[]
          p_warehouse_ids?: string[]
        }
        Returns: {
          available_stock: number
          blocked_stock: number
          current_stock: number
          inventory_item_id: string
          is_active: boolean
          is_low_stock: boolean
          item_code: string
          item_name: string
          product_id: string
          reserved_stock: number
          unit: string
          warehouse_id: string
          warehouse_name: string
        }[]
      }
      inv_has_any_role: {
        Args: { _roles: Database["public"]["Enums"]["app_role"][] }
        Returns: boolean
      }
      inv_post_movement: {
        Args: {
          p_item_id: string
          p_module?: string
          p_movement_type: string
          p_override_negative?: boolean
          p_quantity: number
          p_reason?: string
          p_reference_id?: string
          p_reference_type?: string
          p_request_id?: string
          p_unit_cost?: number
          p_warehouse_id: string
        }
        Returns: string
      }
      inv_transfer: {
        Args: {
          p_destination_warehouse_id: string
          p_quantity: number
          p_reason: string
          p_request_id?: string
          p_source_item_id: string
        }
        Returns: Json
      }
      inventory_can_post: {
        Args: { p_source_type: string; p_uid: string; p_warehouse_id: string }
        Returns: boolean
      }
      inventory_egex_staging_compare: {
        Args: never
        Returns: {
          app_qty: number
          egex_qty: number
          item_key: string
          note: string
          store_key: string
        }[]
      }
      inventory_has_warehouse_capability: {
        Args: { p_capability: string; p_uid: string; p_warehouse_id: string }
        Returns: boolean
      }
      inventory_movement_signed_effect: {
        Args: {
          p_effect_mode: string
          p_qty: number
          p_stock_after: number
          p_stock_before: number
          p_type: string
        }
        Returns: number
      }
      inventory_reconciliation_check: {
        Args: { p_in_transit_days?: number }
        Returns: {
          actual_qty: number
          check_code: string
          detail: string
          expected_qty: number
          item_id: string
          source_ref: string
          warehouse_id: string
        }[]
      }
      inventory_reconciliation_check_core: {
        Args: { p_in_transit_days?: number }
        Returns: {
          actual_qty: number
          check_code: string
          detail: string
          expected_qty: number
          item_id: string
          source_ref: string
          warehouse_id: string
        }[]
      }
      is_agouza_keeper: { Args: { _uid: string }; Returns: boolean }
      is_feed_team: { Args: { _user_id: string }; Returns: boolean }
      is_hagar_account: { Args: { _user_id: string }; Returns: boolean }
      is_main_treasury_accountant: {
        Args: { _user_id: string }
        Returns: boolean
      }
      is_main_treasury_approver: {
        Args: { _user_id: string }
        Returns: boolean
      }
      is_manal_reviewer: { Args: { _uid: string }; Returns: boolean }
      is_manual_stock_warehouse: { Args: { p_wh: string }; Returns: boolean }
      is_message_participant: {
        Args: { _message_id: string; _user_id: string }
        Returns: boolean
      }
      is_nora_reviewer: { Args: { _uid: string }; Returns: boolean }
      is_outlet_sales_warehouse: {
        Args: { p_warehouse_id: string }
        Returns: boolean
      }
      is_sales_kg_price_manager: { Args: { p_uid?: string }; Returns: boolean }
      is_slaughter_custody_manager: { Args: { _uid: string }; Returns: boolean }
      is_social_media_approver: { Args: { _uid: string }; Returns: boolean }
      is_social_media_manager: { Args: { _uid: string }; Returns: boolean }
      is_social_media_reviewer: { Args: { _uid: string }; Returns: boolean }
      lab_ledger_recompute_balance: {
        Args: { p_customer: string }
        Returns: undefined
      }
      lab_treasury_approve_advance_difference: {
        Args: { p_advance_id: string }
        Returns: string
      }
      lab_treasury_cancel_advance: {
        Args: { p_advance_id: string; p_reason: string }
        Returns: undefined
      }
      lab_treasury_chicksales_by_batch: {
        Args: { p_from?: string; p_to?: string }
        Returns: {
          approved_amount: number
          batch_ref: string
          sales_count: number
          total_amount: number
          total_chicks: number
        }[]
      }
      lab_treasury_chicksales_by_customer: {
        Args: { p_from?: string; p_to?: string }
        Returns: {
          approved_amount: number
          customer_name: string
          sales_count: number
          total_amount: number
          total_chicks: number
        }[]
      }
      lab_treasury_daily_report: { Args: { p_date: string }; Returns: Json }
      lab_treasury_hatching_by_batch: {
        Args: { p_from?: string; p_to?: string }
        Returns: {
          approved_amount: number
          batch_ref: string
          customer_name: string
          movements_count: number
          total_amount: number
        }[]
      }
      lab_treasury_hatching_by_customer: {
        Args: { p_from?: string; p_to?: string }
        Returns: {
          approved_amount: number
          customer_name: string
          movements_count: number
          pending_amount: number
          total_amount: number
        }[]
      }
      lab_treasury_issue_advance: {
        Args: {
          p_amount: number
          p_employee_user_id: string
          p_issued_at?: string
          p_notes: string
          p_payment_method: Database["public"]["Enums"]["lab_treasury_payment_method"]
          p_purpose: string
          p_recipient_name: string
        }
        Returns: string
      }
      lab_treasury_map_payment: {
        Args: { p: string }
        Returns: Database["public"]["Enums"]["lab_treasury_payment_method"]
      }
      lab_treasury_net_operation: {
        Args: { p_from?: string; p_to?: string }
        Returns: Json
      }
      lab_treasury_reverse_duplicate: {
        Args: { p_duplicate_id: string; p_kept_id: string; p_reason: string }
        Returns: string
      }
      lab_treasury_settle_advance: {
        Args: {
          p_advance_id: string
          p_lines: Json
          p_returned_amount?: number
        }
        Returns: Json
      }
      ledger_apply_card_stock: {
        Args: { p_item_id: string; p_stock: number }
        Returns: undefined
      }
      link_zodex_bill_to_order: {
        Args: {
          p_bill_no: string
          p_match_reason?: string
          p_match_score?: number
          p_missing_id?: string
          p_order_id: string
        }
        Returns: Json
      }
      list_inventory_merge_candidates: {
        Args: never
        Returns: {
          item_id: string
          item_name: string
          match_key: string
          pack_weight_kg: number
          product_id: string
          reason: string
          stock: number
          warehouse_id: string
          warehouse_name: string
        }[]
      }
      list_order_box_copies: { Args: { p_order_id: string }; Returns: Json }
      list_outlet_sales_warehouses: {
        Args: never
        Returns: {
          id: string
          name: string
        }[]
      }
      list_slaughterhouse_custody_keepers: {
        Args: never
        Returns: {
          full_name: string
          id: string
        }[]
      }
      list_unmapped_packaging: {
        Args: never
        Returns: {
          source_id: string
          source_kind: string
          source_name: string
        }[]
      }
      list_unmapped_slaughter_outputs: {
        Args: never
        Returns: {
          cut_name_ar: string
          occurrences: number
        }[]
      }
      list_unreceived_slaughter_outputs: {
        Args: never
        Returns: {
          actual_weight_kg: number
          age_days: number
          batch_id: string
          batch_number: string
          cut_name_ar: string
          destination: string
          output_id: string
          received_status: string
        }[]
      }
      list_untransferred_production: {
        Args: never
        Returns: {
          age_days: number
          approved_at: string
          bucket: string
          doc_id: string
          doc_no: string
          product_name: string
          qty: number
          status: string
        }[]
      }
      lookup_caller_by_phone: { Args: { p_phone: string }; Returns: Json }
      mark_duplicate_order_approval_used: {
        Args: { p_id: string; p_order_id: string }
        Returns: {
          created_at: string
          customer_id: string
          decided_at: string | null
          decided_by: string | null
          duplicate_score: number | null
          executive_decided_at: string | null
          executive_decided_by: string | null
          executive_decision: string
          executive_reason: string | null
          expires_at: string
          id: string
          marketing_decided_at: string | null
          marketing_decided_by: string | null
          marketing_decision: string
          marketing_reason: string | null
          matched_order_id: string | null
          note: string | null
          proposed_items: Json
          proposed_order: Json
          reason: string | null
          requested_by: string
          resolved_order_id: string | null
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "duplicate_order_approvals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      mark_receipt_previously_received: {
        Args: { p_kind: string; p_reason: string; p_ref_id: string }
        Returns: undefined
      }
      marketing_dashboard_summary: {
        Args: { p_from: string; p_include_top_products?: boolean; p_to: string }
        Returns: {
          approved_expenses: number
          avg_order_value: number
          cancelled_orders: number
          date_from: string
          date_to: string
          delivered_orders: number
          delivered_sales: number
          gift_orders: number
          gift_original_value: number
          new_customers_count: number
          pending_expenses: number
          repeat_customers_count: number
          top_area: Json
          top_products_summary: Json
          top_source: Json
          total_expenses: number
          total_orders: number
          total_sales: number
        }[]
      }
      meat_batch_approve: {
        Args: {
          p_batch_id: string
          p_override_negative?: boolean
          p_override_reason?: string
        }
        Returns: Json
      }
      meat_batch_cancel: {
        Args: { p_batch_id: string; p_reason: string }
        Returns: Json
      }
      meat_batch_close: { Args: { p_batch_id: string }; Returns: Json }
      meat_batch_submit_review: { Args: { p_batch_id: string }; Returns: Json }
      meat_factory_adjust_stock: {
        Args: {
          p_actual_qty: number
          p_item_id: string
          p_item_kind: string
          p_notes?: string
          p_reason: string
        }
        Returns: Json
      }
      meat_production_transfer_to_main: {
        Args: {
          _invoice_id?: string
          _notes?: string
          _product_id: string
          _qty: number
        }
        Returns: string
      }
      meat_purchase_match_candidates: {
        Args: {
          p_amount: number
          p_amount_tol?: number
          p_date: string
          p_days?: number
        }
        Returns: {
          amount: number
          id: string
          invoice_no: string
          payment_method: string
          purchase_date: string
          status: string
          supplier: string
        }[]
      }
      merge_duplicate_inventory_cards: {
        Args: { p_apply?: boolean }
        Returns: Json
      }
      merge_inventory_items: {
        Args: { p_canonical: string; p_ref?: string; p_source: string }
        Returns: undefined
      }
      mf_recalc_finished_cost: {
        Args: { p_product_name: string }
        Returns: number
      }
      moderator_card_bonus_settings: {
        Args: never
        Returns: {
          bonus_amount: number
          category: string
          sales_amount: number
          tier: number
        }[]
      }
      moderator_kg_bonus: { Args: { kg: number }; Returns: number }
      mohtaseb_heartbeat: {
        Args: { p_payload: Json; p_token: string }
        Returns: Json
      }
      mohtaseb_ingest: {
        Args: { p_payload: Json; p_token: string }
        Returns: Json
      }
      mohtaseb_table_counts: {
        Args: { p_payload: Json; p_token: string }
        Returns: Json
      }
      mohtaseb_table_keys: {
        Args: { p_payload: Json; p_token: string }
        Returns: Json
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      mr_approve_cost: {
        Args: {
          p_module: string
          p_new_cost: number
          p_reason: string
          p_target_id: string
          p_target_table: string
          p_task_id: string
        }
        Returns: Json
      }
      mr_assign_barcode: {
        Args: {
          p_barcode: string
          p_product_id: string
          p_reason?: string
          p_task_id: string
        }
        Returns: Json
      }
      mr_can_admin: { Args: { _uid?: string }; Returns: boolean }
      mr_can_approve_cost: { Args: { _uid?: string }; Returns: boolean }
      mr_can_reconcile_stock: { Args: { _uid?: string }; Returns: boolean }
      mr_can_view_task: {
        Args: { _module: string; _task_type: string; _uid: string }
        Returns: boolean
      }
      mr_dismiss_task: {
        Args: { p_reason: string; p_task_id: string }
        Returns: Json
      }
      mr_reconcile_negative_stock: {
        Args: {
          p_new_stock: number
          p_reason: string
          p_target_id: string
          p_target_table: string
          p_task_id: string
        }
        Returns: Json
      }
      mt_approve_transfer_group: {
        Args: { p_group_id: string }
        Returns: number
      }
      mt_approve_txn: {
        Args: { p_txn_id: string }
        Returns: {
          account_id: string
          amount: number
          approver_1_at: string | null
          approver_1_id: string | null
          approver_2_at: string | null
          approver_2_id: string | null
          attachment_change_reason: string | null
          attachment_mime: string | null
          attachment_name: string | null
          attachment_size: number | null
          attachment_uploaded_at: string | null
          attachment_uploaded_by: string | null
          attachment_url: string | null
          bank_account_number: string | null
          bank_category_id: string | null
          bank_depositor_by: string | null
          cash_handover_by: string | null
          category_id: string | null
          client_uuid: string | null
          counterparty: string | null
          created_at: string
          created_by: string
          deposit_purpose: string | null
          description: string
          id: string
          incoming_source: string | null
          loan_number: string | null
          payment_method: string | null
          posted_at: string | null
          reference_no: string | null
          rejection_reason: string | null
          requires_dual_approval: boolean
          reversed_by_txn_id: string | null
          status: string
          transfer_group_id: string | null
          txn_date: string
          txn_type: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "main_treasury_transactions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      mt_create_cash_to_bank_transfer: {
        Args: {
          p_amount: number
          p_attachment_url: string
          p_bank_account_id: string
          p_bank_account_number: string
          p_bank_depositor_by: string
          p_bank_name: string
          p_cash_account_id: string
          p_cash_handover_by: string
          p_client_uuid: string
          p_deposit_purpose: string
          p_description: string
          p_txn_date: string
        }
        Returns: string
      }
      mt_expense_match_candidates: {
        Args: {
          p_amount: number
          p_amount_tol?: number
          p_date: string
          p_days?: number
        }
        Returns: {
          amount: number
          description: string
          id: string
          linked_invoice_no: string
          reference_no: string
          status: string
          txn_date: string
        }[]
      }
      mt_receive_custody_transfer: {
        Args: { p_transfer_id: string }
        Returns: {
          amount: number
          created_at: string
          custody_keeper_id: string
          id: string
          main_txn_id: string
          notes: string | null
          received_at: string | null
          received_by: string | null
          status: string
          transfer_date: string
        }
        SetofOptions: {
          from: "*"
          to: "main_treasury_to_custody_transfers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      mt_reject_txn: {
        Args: { p_reason: string; p_txn_id: string }
        Returns: {
          account_id: string
          amount: number
          approver_1_at: string | null
          approver_1_id: string | null
          approver_2_at: string | null
          approver_2_id: string | null
          attachment_change_reason: string | null
          attachment_mime: string | null
          attachment_name: string | null
          attachment_size: number | null
          attachment_uploaded_at: string | null
          attachment_uploaded_by: string | null
          attachment_url: string | null
          bank_account_number: string | null
          bank_category_id: string | null
          bank_depositor_by: string | null
          cash_handover_by: string | null
          category_id: string | null
          client_uuid: string | null
          counterparty: string | null
          created_at: string
          created_by: string
          deposit_purpose: string | null
          description: string
          id: string
          incoming_source: string | null
          loan_number: string | null
          payment_method: string | null
          posted_at: string | null
          reference_no: string | null
          rejection_reason: string | null
          requires_dual_approval: boolean
          reversed_by_txn_id: string | null
          status: string
          transfer_group_id: string | null
          txn_date: string
          txn_type: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "main_treasury_transactions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      mt_reverse_txn: {
        Args: { p_reason: string; p_txn_id: string }
        Returns: {
          account_id: string
          amount: number
          approver_1_at: string | null
          approver_1_id: string | null
          approver_2_at: string | null
          approver_2_id: string | null
          attachment_change_reason: string | null
          attachment_mime: string | null
          attachment_name: string | null
          attachment_size: number | null
          attachment_uploaded_at: string | null
          attachment_uploaded_by: string | null
          attachment_url: string | null
          bank_account_number: string | null
          bank_category_id: string | null
          bank_depositor_by: string | null
          cash_handover_by: string | null
          category_id: string | null
          client_uuid: string | null
          counterparty: string | null
          created_at: string
          created_by: string
          deposit_purpose: string | null
          description: string
          id: string
          incoming_source: string | null
          loan_number: string | null
          payment_method: string | null
          posted_at: string | null
          reference_no: string | null
          rejection_reason: string | null
          requires_dual_approval: boolean
          reversed_by_txn_id: string | null
          status: string
          transfer_group_id: string | null
          txn_date: string
          txn_type: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "main_treasury_transactions"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      next_brooding_movement_no: { Args: never; Returns: string }
      next_chick_trading_batch_no: {
        Args: { _purchase_date: string }
        Returns: string
      }
      next_chick_trading_sale_no: { Args: never; Returns: string }
      next_chick_trading_settlement_no: {
        Args: { _date: string }
        Returns: string
      }
      next_feed_factory_movement_no: { Args: never; Returns: string }
      next_feed_transfer_ref: { Args: never; Returns: string }
      normalize_ar: { Args: { s: string }; Returns: string }
      normalize_ar_name: { Args: { txt: string }; Returns: string }
      normalize_governorate: { Args: { p_text: string }; Returns: string }
      normalize_match_text: { Args: { input: string }; Returns: string }
      normalize_phone_eg: { Args: { input: string }; Returns: string }
      order_box_snapshot_token: {
        Args: { p_order_id: string }
        Returns: string
      }
      order_is_hagar: {
        Args: { _created_by: string; _moderator: string }
        Returns: boolean
      }
      order_is_nora_or_aya: {
        Args: { _created_by: string; _moderator: string }
        Returns: boolean
      }
      order_items_signature_from_json: {
        Args: { p_items: Json }
        Returns: string
      }
      order_items_signature_from_order: {
        Args: { p_order_id: string }
        Returns: string
      }
      order_items_summary_from_json: {
        Args: { p_items: Json }
        Returns: string
      }
      order_items_summary_from_order: {
        Args: { p_order_id: string }
        Returns: string
      }
      order_matches_moderator: {
        Args: { _moderator_text: string; _user_id: string }
        Returns: boolean
      }
      outlet_statement_actor_ok: { Args: { p_uid: string }; Returns: boolean }
      packaging_line_availability: {
        Args: { p_item_ids: string[] }
        Returns: {
          card_id: string
          card_name: string
          item_id: string
          item_name: string
          mapped: boolean
          stock: number
        }[]
      }
      packaging_store_name: { Args: never; Returns: string }
      packaging_warehouse_id: { Args: never; Returns: string }
      pay_courier_commission: {
        Args: { _amount: number; _courier_name: string; _notes: string }
        Returns: string
      }
      pc_assign_order_to_route: {
        Args: {
          p_expected_at?: string
          p_order_id: string
          p_route_id: string
          p_sequence?: number
        }
        Returns: undefined
      }
      pc_get_my_assigned_orders: {
        Args: never
        Returns: {
          amount_collected: number
          collection_status: Database["public"]["Enums"]["pc_collection_status"]
          created_at: string
          customer_governorate: string
          customer_name: string
          customer_phone: string
          delivery_address: string
          id: string
          notes: string
          order_number: string
          payment_method: string
          payment_status: string
          route_id: string
          route_name: string
          status: string
          total: number
          tracking_status: Database["public"]["Enums"]["pc_courier_status"]
        }[]
      }
      pc_list_eligible_orders: {
        Args: never
        Returns: {
          assigned_route_id: string
          created_at: string
          customer_governorate: string
          customer_id: string
          customer_name: string
          customer_phone: string
          delivery_address: string
          id: string
          notes: string
          order_number: string
          payment_method: string
          payment_status: string
          planning_region: string
          status: string
          total: number
          tracking_courier_id: string
          tracking_status: Database["public"]["Enums"]["pc_courier_status"]
        }[]
      }
      post_inventory_movement: {
        Args: {
          p_allow_negative?: boolean
          p_destination_warehouse_id?: string
          p_effect_mode?: string
          p_item_id: string
          p_module?: string
          p_movement_type: string
          p_notes?: string
          p_order_item_id?: string
          p_override_reason?: string
          p_package_count?: number
          p_package_weight_kg?: number
          p_party?: string
          p_performed_at?: string
          p_product_id?: string
          p_quantity: number
          p_reason?: string
          p_reference?: string
          p_reference_id?: string
          p_reference_type?: string
          p_reverses_movement_id?: string
          p_source_id: string
          p_source_line_id: string
          p_source_type: string
          p_unit_cost?: number
          p_warehouse_id?: string
        }
        Returns: Json
      }
      post_manual_inventory_movement: {
        Args: {
          p_item_id: string
          p_movement_type: string
          p_notes?: string
          p_override_reason?: string
          p_package_count?: number
          p_package_weight_kg?: number
          p_party?: string
          p_performed_at?: string
          p_quantity: number
          p_reason: string
          p_reference?: string
          p_reference_type?: string
          p_request_id?: string
        }
        Returns: Json
      }
      post_meat_raw_movement: {
        Args: {
          p_avg_cost?: number
          p_direction: string
          p_effect?: string
          p_item_id: string
          p_item_kind?: string
          p_item_name?: string
          p_quantity: number
          p_reason: string
          p_ref_id: string
          p_ref_table: string
          p_target_stock?: number
          p_unit_cost: number
        }
        Returns: Json
      }
      post_mf_manufacturing: { Args: { p_id: string }; Returns: undefined }
      post_mf_pack_purchase: { Args: { p_id: string }; Returns: undefined }
      post_mf_raw_purchase: { Args: { p_id: string }; Returns: undefined }
      post_mf_return: { Args: { p_id: string }; Returns: undefined }
      post_mf_sale: { Args: { p_id: string }; Returns: undefined }
      post_mf_transfer: { Args: { p_id: string }; Returns: undefined }
      post_named_stock: {
        Args: {
          p_delta: number
          p_effect?: string
          p_item_id: string
          p_reason: string
          p_source_id: string
          p_source_line: string
          p_source_type: string
          p_store: string
          p_target?: number
          p_unit_cost?: number
        }
        Returns: Json
      }
      post_outlet_sale: {
        Args: {
          p_item_id: string
          p_kg: number
          p_override_reason?: string
          p_performed_at?: string
          p_reason?: string
          p_source_id: string
          p_source_line_id?: string
          p_statement_ref: string
        }
        Returns: Json
      }
      post_outlet_sales_statement: {
        Args: { p_id: string; p_override_reason?: string }
        Returns: Json
      }
      post_packaging_consumption: {
        Args: {
          p_item_id: string
          p_kg: number
          p_reason?: string
          p_source_id: string
        }
        Returns: Json
      }
      post_packaging_warehouse_move: {
        Args: {
          p_create_card?: boolean
          p_direction: string
          p_quantity: number
          p_raw_item_id: string
          p_reason: string
          p_source_id: string
          p_source_line: string
          p_source_type: string
          p_unit_cost: number
        }
        Returns: Json
      }
      post_production_movement: {
        Args: {
          p_batch_id: string
          p_direction: string
          p_item_id: string
          p_kg: number
          p_reason?: string
        }
        Returns: Json
      }
      post_purchase_in_packs: {
        Args: {
          p_cost_per_pack: number
          p_item_id: string
          p_packs: number
          p_reason?: string
          p_source_id: string
          p_supplier: string
        }
        Returns: Json
      }
      post_waste_movement: {
        Args: {
          p_item_id: string
          p_kg: number
          p_reason: string
          p_source_id?: string
        }
        Returns: Json
      }
      preview_meat_factory_batch_requirements: {
        Args: { p_batch_id: string }
        Returns: Json
      }
      product_cost_price: { Args: { p_product_id: string }; Returns: number }
      product_sale_price: { Args: { p_product_id: string }; Returns: number }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      reassign_order_owner: {
        Args: { p_new_owner_id: string; p_order_id: string; p_reason: string }
        Returns: string
      }
      reassign_order_to_company: {
        Args: { p_order_id: string; p_reason: string }
        Returns: string
      }
      recalc_brooding_batch: { Args: { _batch_id: string }; Returns: undefined }
      recalc_feed_invoice_totals: {
        Args: { _invoice_id: string }
        Returns: undefined
      }
      recalc_live_batch_cost: {
        Args: { p_live_batch_id: string }
        Returns: undefined
      }
      recalc_slaughter_output_auto_costs: {
        Args: { p_batch_id: string }
        Returns: undefined
      }
      receive_meat_production_transfer: {
        Args: { _notes?: string; _received_qty?: number; _transfer_id: string }
        Returns: string
      }
      receive_mf_transfer: {
        Args: { p_id: string; p_notes?: string }
        Returns: undefined
      }
      receive_slaughter_batch: {
        Args: { p_batch_id: string; p_warehouse_id: string }
        Returns: Json
      }
      receive_slaughter_batch_verified: {
        Args: { p_batch_id: string; p_items: Json; p_warehouse_id: string }
        Returns: Json
      }
      receive_slaughter_output: {
        Args: { p_output_id: string; p_warehouse_id: string }
        Returns: Json
      }
      receive_slaughter_output_to_meat_factory: {
        Args: { p_output_id: string }
        Returns: Json
      }
      recompute_feed_batch_cost: { Args: { p_batch: string }; Returns: number }
      recompute_meat_batch_cost: { Args: { p_batch_id: string }; Returns: Json }
      recompute_slaughter_batch_cost: {
        Args: { p_slaughter_batch_id: string }
        Returns: Json
      }
      record_courier_delivery_and_collection: {
        Args: {
          p_amount_collected?: number
          p_assignment_id: string
          p_idempotency_key?: string
          p_notes?: string
        }
        Returns: Json
      }
      record_courier_return: {
        Args: {
          p_assignment_id: string
          p_idempotency_key?: string
          p_notes?: string
          p_reason?: string
        }
        Returns: Json
      }
      refresh_farm_family_statuses: {
        Args: { _idle_days?: number }
        Returns: number
      }
      refresh_slaughter_batch_output_costs: {
        Args: { p_batch_id: string }
        Returns: Json
      }
      register_added_order_box_copy: {
        Args: {
          p_item_ids: string[]
          p_offer_box_id: string
          p_offer_name: string
          p_order_id: string
        }
        Returns: string
      }
      reject_agouza_cash_handover: {
        Args: { p_handover_id: string; p_reason: string }
        Returns: undefined
      }
      reject_agouza_reconciliation: {
        Args: { p_id: string; p_reason: string }
        Returns: undefined
      }
      reject_courier_cash_handover: {
        Args: { p_reason: string; p_txn_id: string }
        Returns: Json
      }
      reject_courier_credit_override: {
        Args: { _line_id: string; _reason: string }
        Returns: string
      }
      reject_courier_discount: {
        Args: { _line_id: string; _reason: string }
        Returns: string
      }
      reject_feed_production_invoice: {
        Args: { p_invoice_id: string; p_reason: string }
        Returns: undefined
      }
      reject_low_yield_transfer: {
        Args: { p_batch_id: string; p_reason: string }
        Returns: Json
      }
      reject_main_warehouse_transfer: {
        Args: { _reason: string; _txn_id: string }
        Returns: undefined
      }
      reject_meat_production_transfer: {
        Args: { _reason: string; _transfer_id: string }
        Returns: string
      }
      reject_meat_purchase: {
        Args: { p_purchase_id: string; p_reason?: string }
        Returns: string
      }
      reject_mf_invoice: {
        Args: { p_id: string; p_reason: string; p_table: string }
        Returns: undefined
      }
      reject_mf_transfer: {
        Args: { p_id: string; p_reason: string }
        Returns: undefined
      }
      reject_proposal: {
        Args: { p_id: string; p_note?: string }
        Returns: {
          agouza_warehouse_stock: number | null
          approved_at: string | null
          approved_by: string | null
          audit_notes: Json
          barcode: string | null
          created_at: string
          created_by: string | null
          difference: number | null
          dismissed_at: string | null
          issue_type: string
          legacy_stock: number | null
          main_warehouse_stock: number | null
          product_id: string | null
          product_name: string | null
          proposal_id: string
          proposed_action: string
          proposed_adjustment_qty: number | null
          reason: string | null
          rejected_at: string | null
          rejected_by: string | null
          requires_manager_approval: boolean
          reviewed_at: string | null
          reviewed_by: string | null
          risk_level: string
          status: string
          target_warehouse_id: string | null
          total_sales_inventory_stock: number | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "stock_reconciliation_proposals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reject_slaughter_batch: {
        Args: { p_batch_id: string; p_reason: string }
        Returns: undefined
      }
      reject_transfer_line: {
        Args: { p_line_id: string; p_reason: string }
        Returns: Json
      }
      reject_warehouse_reconciliation: {
        Args: { _id: string; _reason: string }
        Returns: string
      }
      reject_warehouse_transfer: {
        Args: { p_reason: string; p_transfer_id: string }
        Returns: Json
      }
      release_agouza_stock_reservation: {
        Args: { p_order_id: string; p_reason?: string }
        Returns: Json
      }
      release_order_reservation: { Args: { p_order_id: string }; Returns: Json }
      reopen_courier_day: {
        Args: { _closure_id: string; _reason: string }
        Returns: string
      }
      reopen_hatching_batch_results: {
        Args: { p_ids: string[] }
        Returns: Json
      }
      report_duplicate_inventory_cards: {
        Args: never
        Returns: {
          canonical_id: string
          card_count: number
          card_ids: string[]
          product_id: string
          product_name: string
          stocks: number[]
          warehouse_id: string
          warehouse_name: string
        }[]
      }
      request_duplicate_order_approval:
        | { Args: { p_customer_id: string; p_note?: string }; Returns: string }
        | {
            Args: {
              p_attempt_audit_id?: string
              p_customer_id: string
              p_duplicate_score?: number
              p_matched_order_id?: string
              p_note?: string
              p_proposed_items?: Json
              p_proposed_order?: Json
            }
            Returns: string
          }
      request_production_for_order_shortages: {
        Args: { p_order_id: string }
        Returns: Json
      }
      request_proposal_investigation: {
        Args: { p_id: string; p_note: string }
        Returns: {
          agouza_warehouse_stock: number | null
          approved_at: string | null
          approved_by: string | null
          audit_notes: Json
          barcode: string | null
          created_at: string
          created_by: string | null
          difference: number | null
          dismissed_at: string | null
          issue_type: string
          legacy_stock: number | null
          main_warehouse_stock: number | null
          product_id: string | null
          product_name: string | null
          proposal_id: string
          proposed_action: string
          proposed_adjustment_qty: number | null
          reason: string | null
          rejected_at: string | null
          rejected_by: string | null
          requires_manager_approval: boolean
          reviewed_at: string | null
          reviewed_by: string | null
          risk_level: string
          status: string
          target_warehouse_id: string | null
          total_sales_inventory_stock: number | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "stock_reconciliation_proposals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      request_slaughter_transfer_to_main: {
        Args: { p_batch_id: string; p_warehouse_id: string }
        Returns: Json
      }
      request_warehouse_transfer: {
        Args: {
          p_destination_warehouse_id: string
          p_lines: Json
          p_notes?: string
          p_source_warehouse_id: string
        }
        Returns: Json
      }
      reserve_agouza_stock_for_order: {
        Args: { p_order_id: string }
        Returns: Json
      }
      resolve_inventory_transfer_destination: {
        Args: { p_destination_warehouse_id: string; p_source_item_id: string }
        Returns: string
      }
      resolve_order_source_warehouse: {
        Args: { p_shipping_company: string }
        Returns: string
      }
      resolve_packaging_card: {
        Args: { p_create?: boolean; p_name: string; p_raw_item_id: string }
        Returns: string
      }
      resolve_wh_item_by_name: {
        Args: { p_name: string; p_warehouse_id: string }
        Returns: string
      }
      retry_failed_order_dispatches: {
        Args: { p_dry_run?: boolean; p_since?: string; p_warehouse_id: string }
        Returns: Json
      }
      return_order_stock: {
        Args: { p_order_id: string; p_reason?: string }
        Returns: Json
      }
      reverse_feed_invoice_expense: {
        Args: { p_expense_id: string; p_reason: string }
        Returns: undefined
      }
      reverse_outlet_sales_statement: {
        Args: { p_id: string; p_reason: string }
        Returns: Json
      }
      reverse_posted_inventory_movement: {
        Args: { p_movement_id: string; p_reason: string }
        Returns: Json
      }
      reverse_receipt_approval: {
        Args: { p_kind: string; p_reason: string; p_ref_id: string }
        Returns: Json
      }
      reverse_slaughter_cost_event: {
        Args: {
          p_by: string
          p_event_type: string
          p_source_id: string
          p_source_table: string
        }
        Returns: undefined
      }
      reverse_slaughter_receipt: {
        Args: { p_output_id: string; p_reason?: string }
        Returns: Json
      }
      save_or_close_hatching_batch_results: {
        Args: { p_closing?: boolean; p_exit_date?: string; p_rows: Json }
        Returns: Json
      }
      save_order_items_edit: {
        Args: {
          p_delivery_fee?: number
          p_discount: number
          p_items: Json
          p_order_id: string
          p_subtotal: number
          p_total: number
        }
        Returns: undefined
      }
      save_outlet_sales_statement: {
        Args: {
          p_id: string
          p_lines: Json
          p_month: string
          p_notes: string
          p_warehouse_id: string
        }
        Returns: Json
      }
      search_orders: {
        Args: {
          p_collection_method?: string
          p_from?: string
          p_fulfillment?: string
          p_governorate?: string
          p_limit?: number
          p_moderator?: string
          p_offset?: number
          p_product_name?: string
          p_query: string
          p_route_id?: string
          p_status?: string
          p_to?: string
          p_warehouse_id?: string
        }
        Returns: {
          collection_method: string
          collection_status: string
          collection_updated_at: string
          courier_cash_due: number
          created_at: string
          created_by: string
          creator_name: string
          customer_id: string
          customer_name: string
          customer_phone: string
          customer_phone2: string
          delivered_at: string
          delivery_address: string
          delivery_fee: number
          discount: number
          free_amount: number
          fulfillment_type: string
          governorate: string
          id: string
          instapay_amount: number
          items: Json
          moderator: string
          notes: string
          offer_instances: Json
          order_number: string
          payment_method: string
          payment_status: string
          route_id: string
          route_name: string
          shipping_bill_no: string
          shipping_company: string
          source: string
          source_warehouse_id: string
          status: string
          subtotal: number
          total: number
          update_status_marker: string
          update_status_updated_at: string
          vodafone_cash_amount: number
          warehouse_name: string
        }[]
      }
      set_inventory_item_stock: {
        Args: {
          p_item_id: string
          p_new_qty: number
          p_reason: string
          p_request_id?: string
        }
        Returns: Json
      }
      set_opening_live_ostrich_cost: {
        Args: {
          p_live_batch_id: string
          p_reason?: string
          p_total_cost: number
        }
        Returns: Json
      }
      set_order_offer_instances: {
        Args: { p_instances: Json; p_order_id: string }
        Returns: undefined
      }
      set_order_waybill_manual: {
        Args: { p_bill_no: string; p_order_id: string }
        Returns: Json
      }
      set_product_cost_price: {
        Args: { p_cost: number; p_product_id: string }
        Returns: undefined
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      slaughter_daily_summary: { Args: { p_date: string }; Returns: Json }
      slaughter_outputs_backfill_product_ids: { Args: never; Returns: number }
      slaughter_receipt_allocatable_cost: {
        Args: { p_receipt_id: string }
        Returns: number
      }
      slaughter_source_draw_cost: {
        Args: {
          p_birds: number
          p_live_weight_kg: number
          p_receipt_id: string
        }
        Returns: number
      }
      stock_report_totals: {
        Args: { p_warehouse_id: string }
        Returns: {
          card_kg: number
          daily_report_kg: number
          mirror_kg: number
          reconciliation_kg: number
        }[]
      }
      submit_agouza_cash_handover: {
        Args: { p_amount: number; p_notes?: string }
        Returns: string
      }
      submit_courier_cash_handover: {
        Args: {
          p_amount: number
          p_custody_id: string
          p_idempotency_key?: string
          p_notes?: string
        }
        Returns: Json
      }
      submit_proposal_for_review: {
        Args: { p_id: string; p_note?: string }
        Returns: {
          agouza_warehouse_stock: number | null
          approved_at: string | null
          approved_by: string | null
          audit_notes: Json
          barcode: string | null
          created_at: string
          created_by: string | null
          difference: number | null
          dismissed_at: string | null
          issue_type: string
          legacy_stock: number | null
          main_warehouse_stock: number | null
          product_id: string | null
          product_name: string | null
          proposal_id: string
          proposed_action: string
          proposed_adjustment_qty: number | null
          reason: string | null
          rejected_at: string | null
          rejected_by: string | null
          requires_manager_approval: boolean
          reviewed_at: string | null
          reviewed_by: string | null
          risk_level: string
          status: string
          target_warehouse_id: string | null
          total_sales_inventory_stock: number | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "stock_reconciliation_proposals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_stock_adjustment: {
        Args: { p_actual_qty: number; p_item_id: string; p_reason: string }
        Returns: string
      }
      suggest_hatch_batch_for_shipment: {
        Args: { p_shipment_id: string }
        Returns: string
      }
      sync_order_offer_instances: {
        Args: { p_box_id?: string; p_box_name?: string; p_order_id: string }
        Returns: undefined
      }
      sync_slaughter_receipt_alive: {
        Args: { p_receipt_id: string }
        Returns: number
      }
      transfer_between_sublocations: {
        Args: {
          p_from_sublocation_id: string
          p_notes?: string
          p_product_id: string
          p_qty: number
          p_to_sublocation_id: string
        }
        Returns: string
      }
      transfer_meat_invoice_to_warehouse: {
        Args: {
          p_destination_warehouse_id: string
          p_invoice_id: string
          p_notes?: string
        }
        Returns: Json
      }
      transfer_outputs_to_meat_factory: {
        Args: { p_batch_id: string; p_items: Json; p_meat_warehouse_id: string }
        Returns: Json
      }
      transfer_slaughter_partial: {
        Args: { p_batch_id: string; p_items: Json; p_warehouse_id: string }
        Returns: Json
      }
      update_transfer_request_quantities: {
        Args: { p_lines: Json; p_transfer_id: string }
        Returns: Json
      }
      upsert_sales_kg_price_version: {
        Args: {
          p_effective_from: string
          p_new_price: number
          p_price_kind: string
          p_replace_same_date?: boolean
        }
        Returns: {
          bone_meat_price: number
          created_at: string
          created_by: string | null
          effective_from: string
          effective_to: string | null
          id: string
          meat_price: number
          processed_price: number
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "sales_kg_price_versions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      upsert_stocktaking_line: {
        Args: {
          p_actual_qty: number
          p_item_id: string
          p_notes?: string
          p_reason: string
          p_session_id: string
        }
        Returns: string
      }
      validate_feed_bom: { Args: { p_recipe_id: string }; Returns: Json }
      validate_meat_bom: {
        Args: { p_product_code: string; p_version: number }
        Returns: Json
      }
      warehouse_period_locked_until: {
        Args: { p_warehouse: string }
        Returns: string
      }
    }
    Enums: {
      app_role:
        | "general_manager"
        | "executive_manager"
        | "sales_moderator"
        | "accountant"
        | "warehouse_supervisor"
        | "sales_manager"
        | "farm_manager"
        | "hatchery_manager"
        | "brooding_manager"
        | "slaughterhouse_manager"
        | "meat_factory_manager"
        | "feed_factory_manager"
        | "hr_manager"
        | "production_manager"
        | "marketing_sales_manager"
        | "financial_manager"
        | "quality_manager"
        | "shipping_company"
        | "catering_sales_b2c"
        | "catering_sales_b2b"
        | "kitchen_manager"
        | "pastry_chef"
        | "dessert_chef"
        | "hot_food_chef"
        | "salad_chef"
        | "procurement_manager"
        | "cost_accountant"
        | "private_delivery_rep"
        | "agouza_warehouse_keeper"
        | "brooding_dashboard_viewer"
        | "lab_treasury_keeper"
        | "lab_external_collector"
        | "lab_treasury_approver"
        | "slaughterhouse_custody_keeper"
        | "main_treasury_accountant"
        | "main_treasury_approver"
        | "social_media_manager"
        | "marketing_sales_viewer"
        | "lab_treasury_viewer"
        | "cocgo_courier"
      brooding_batch_status:
        | "active"
        | "completed"
        | "transferred"
        | "closed"
        | "sold"
      brooding_expense_type:
        | "feed"
        | "medicine"
        | "vitamins"
        | "labor"
        | "bedding"
        | "utilities"
        | "other"
      brooding_movement_type:
        | "opening"
        | "mortality"
        | "expense"
        | "feed_issue"
        | "medicine_issue"
        | "chick_sale"
        | "slaughter_transfer"
        | "adjustment"
        | "internal_transfer"
      chick_order_status: "pending" | "delivered" | "returned" | "cancelled"
      feed_order_status:
        | "draft"
        | "issued"
        | "mixing"
        | "packed"
        | "qc_pending"
        | "approved"
        | "needs_review"
        | "rejected"
        | "posted"
      feed_qc_result: "pass" | "fail" | "needs_review"
      hr_employee_status: "active" | "inactive"
      hr_employment_type: "monthly" | "daily" | "temporary"
      lab_external_source: "hatching" | "chick_sales" | "general" | "other"
      lab_external_status:
        | "not_deposited"
        | "partially_deposited"
        | "fully_deposited"
      lab_treasury_advance_status: "open" | "settled" | "closed" | "cancelled"
      lab_treasury_expense_category:
        | "electricity"
        | "maintenance"
        | "water"
        | "salaries_mother_farm"
        | "salaries_hatchery"
        | "salaries_brooding"
        | "medicine"
        | "feed_supplies"
        | "tools"
        | "transport"
        | "other"
        | "advance_issue"
        | "advance_difference_payout"
        | "chick_trading_purchase"
        | "chick_trading_expense"
      lab_treasury_income_category:
        | "hatching"
        | "chick_sales"
        | "other"
        | "advance_return"
        | "chick_trading_sale"
      lab_treasury_movement_type: "income" | "expense"
      lab_treasury_payment_method:
        | "cash"
        | "vodafone_cash"
        | "instapay"
        | "bank_transfer"
      lab_treasury_status: "pending" | "approved" | "rejected"
      pc_collection_status:
        | "cash_collected"
        | "partial_collected"
        | "not_collected"
        | "mismatch"
        | "paid_online"
        | "returned_no_collection"
      pc_courier_status:
        | "assigned_to_courier"
        | "ready_for_pickup_from_main_warehouse"
        | "picked_up_by_courier"
        | "out_for_delivery"
        | "delivered"
        | "failed_delivery"
        | "returned_to_warehouse"
        | "cancelled"
        | "approved_by_marketing"
        | "prepared_by_warehouse"
        | "collected"
        | "completed"
        | "partially_returned"
        | "fully_returned"
      pc_failed_reason:
        | "customer_unavailable"
        | "address_unclear"
        | "customer_refused"
        | "customer_postponed"
        | "product_unsuitable"
        | "wrong_phone"
        | "out_of_delivery_area"
        | "other"
      pc_next_action:
        | "reschedule"
        | "return_to_warehouse"
        | "cancel_order"
        | "manager_review"
      pc_route_status:
        | "draft"
        | "planned"
        | "in_progress"
        | "completed"
        | "cancelled"
        | "archived"
      slaughter_custody_category:
        | "maintenance"
        | "utilities"
        | "supplies"
        | "cleaning"
        | "transport"
        | "daily_labor"
        | "hospitality"
        | "urgent_purchase"
        | "government"
        | "veterinary"
        | "equipment_repair"
        | "fridge_repair"
        | "other"
        | "fuel"
        | "sanitation"
        | "loading"
      slaughter_custody_payment_method:
        | "cash"
        | "vodafone_cash"
        | "instapay"
        | "bank_transfer"
      slaughter_custody_status:
        | "pending_review"
        | "clarification_needed"
        | "approved"
        | "rejected"
        | "over_limit_pending"
      transfer_payment_method:
        | "cash"
        | "vodafone_cash"
        | "instapay"
        | "bank_transfer"
      transfer_settlement_status: "unpaid" | "partial" | "paid"
      transfer_status: "pending" | "approved" | "rejected" | "cancelled"
      treasury_kind:
        | "lab"
        | "slaughter"
        | "farm"
        | "feed_factory"
        | "hatchery"
        | "meat_factory"
        | "main_warehouse"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "general_manager",
        "executive_manager",
        "sales_moderator",
        "accountant",
        "warehouse_supervisor",
        "sales_manager",
        "farm_manager",
        "hatchery_manager",
        "brooding_manager",
        "slaughterhouse_manager",
        "meat_factory_manager",
        "feed_factory_manager",
        "hr_manager",
        "production_manager",
        "marketing_sales_manager",
        "financial_manager",
        "quality_manager",
        "shipping_company",
        "catering_sales_b2c",
        "catering_sales_b2b",
        "kitchen_manager",
        "pastry_chef",
        "dessert_chef",
        "hot_food_chef",
        "salad_chef",
        "procurement_manager",
        "cost_accountant",
        "private_delivery_rep",
        "agouza_warehouse_keeper",
        "brooding_dashboard_viewer",
        "lab_treasury_keeper",
        "lab_external_collector",
        "lab_treasury_approver",
        "slaughterhouse_custody_keeper",
        "main_treasury_accountant",
        "main_treasury_approver",
        "social_media_manager",
        "marketing_sales_viewer",
        "lab_treasury_viewer",
        "cocgo_courier",
      ],
      brooding_batch_status: [
        "active",
        "completed",
        "transferred",
        "closed",
        "sold",
      ],
      brooding_expense_type: [
        "feed",
        "medicine",
        "vitamins",
        "labor",
        "bedding",
        "utilities",
        "other",
      ],
      brooding_movement_type: [
        "opening",
        "mortality",
        "expense",
        "feed_issue",
        "medicine_issue",
        "chick_sale",
        "slaughter_transfer",
        "adjustment",
        "internal_transfer",
      ],
      chick_order_status: ["pending", "delivered", "returned", "cancelled"],
      feed_order_status: [
        "draft",
        "issued",
        "mixing",
        "packed",
        "qc_pending",
        "approved",
        "needs_review",
        "rejected",
        "posted",
      ],
      feed_qc_result: ["pass", "fail", "needs_review"],
      hr_employee_status: ["active", "inactive"],
      hr_employment_type: ["monthly", "daily", "temporary"],
      lab_external_source: ["hatching", "chick_sales", "general", "other"],
      lab_external_status: [
        "not_deposited",
        "partially_deposited",
        "fully_deposited",
      ],
      lab_treasury_advance_status: ["open", "settled", "closed", "cancelled"],
      lab_treasury_expense_category: [
        "electricity",
        "maintenance",
        "water",
        "salaries_mother_farm",
        "salaries_hatchery",
        "salaries_brooding",
        "medicine",
        "feed_supplies",
        "tools",
        "transport",
        "other",
        "advance_issue",
        "advance_difference_payout",
        "chick_trading_purchase",
        "chick_trading_expense",
      ],
      lab_treasury_income_category: [
        "hatching",
        "chick_sales",
        "other",
        "advance_return",
        "chick_trading_sale",
      ],
      lab_treasury_movement_type: ["income", "expense"],
      lab_treasury_payment_method: [
        "cash",
        "vodafone_cash",
        "instapay",
        "bank_transfer",
      ],
      lab_treasury_status: ["pending", "approved", "rejected"],
      pc_collection_status: [
        "cash_collected",
        "partial_collected",
        "not_collected",
        "mismatch",
        "paid_online",
        "returned_no_collection",
      ],
      pc_courier_status: [
        "assigned_to_courier",
        "ready_for_pickup_from_main_warehouse",
        "picked_up_by_courier",
        "out_for_delivery",
        "delivered",
        "failed_delivery",
        "returned_to_warehouse",
        "cancelled",
        "approved_by_marketing",
        "prepared_by_warehouse",
        "collected",
        "completed",
        "partially_returned",
        "fully_returned",
      ],
      pc_failed_reason: [
        "customer_unavailable",
        "address_unclear",
        "customer_refused",
        "customer_postponed",
        "product_unsuitable",
        "wrong_phone",
        "out_of_delivery_area",
        "other",
      ],
      pc_next_action: [
        "reschedule",
        "return_to_warehouse",
        "cancel_order",
        "manager_review",
      ],
      pc_route_status: [
        "draft",
        "planned",
        "in_progress",
        "completed",
        "cancelled",
        "archived",
      ],
      slaughter_custody_category: [
        "maintenance",
        "utilities",
        "supplies",
        "cleaning",
        "transport",
        "daily_labor",
        "hospitality",
        "urgent_purchase",
        "government",
        "veterinary",
        "equipment_repair",
        "fridge_repair",
        "other",
        "fuel",
        "sanitation",
        "loading",
      ],
      slaughter_custody_payment_method: [
        "cash",
        "vodafone_cash",
        "instapay",
        "bank_transfer",
      ],
      slaughter_custody_status: [
        "pending_review",
        "clarification_needed",
        "approved",
        "rejected",
        "over_limit_pending",
      ],
      transfer_payment_method: [
        "cash",
        "vodafone_cash",
        "instapay",
        "bank_transfer",
      ],
      transfer_settlement_status: ["unpaid", "partial", "paid"],
      transfer_status: ["pending", "approved", "rejected", "cancelled"],
      treasury_kind: [
        "lab",
        "slaughter",
        "farm",
        "feed_factory",
        "hatchery",
        "meat_factory",
        "main_warehouse",
      ],
    },
  },
} as const
