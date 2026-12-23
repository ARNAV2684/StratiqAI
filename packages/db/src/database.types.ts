// Generated from the cloud project StratiqAI (the Supabase connector's generate_typescript_types; or `pnpm db:types` from CI's stack). Do not edit by hand.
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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      action_items: {
        Row: {
          checks_version: string
          company_id: string
          dismiss_reason: string | null
          dismissed_at: string | null
          dismissed_by: string | null
          emailed_at: string | null
          first_seen_at: string
          first_seen_run_id: string | null
          fix: string
          id: string
          in_email: boolean
          last_seen_at: string
          last_seen_run_id: string | null
          message: string
          priority: string
          problem_key: string
          resolved_at: string | null
          rule: string
          rule_version: number
          status: string
          title: string
          view_target: Json
        }
        Insert: {
          checks_version: string
          company_id: string
          dismiss_reason?: string | null
          dismissed_at?: string | null
          dismissed_by?: string | null
          emailed_at?: string | null
          first_seen_at?: string
          first_seen_run_id?: string | null
          fix: string
          id?: string
          in_email: boolean
          last_seen_at?: string
          last_seen_run_id?: string | null
          message: string
          priority: string
          problem_key: string
          resolved_at?: string | null
          rule: string
          rule_version: number
          status?: string
          title: string
          view_target: Json
        }
        Update: {
          checks_version?: string
          company_id?: string
          dismiss_reason?: string | null
          dismissed_at?: string | null
          dismissed_by?: string | null
          emailed_at?: string | null
          first_seen_at?: string
          first_seen_run_id?: string | null
          fix?: string
          id?: string
          in_email?: boolean
          last_seen_at?: string
          last_seen_run_id?: string | null
          message?: string
          priority?: string
          problem_key?: string
          resolved_at?: string | null
          rule?: string
          rule_version?: number
          status?: string
          title?: string
          view_target?: Json
        }
        Relationships: [
          {
            foreignKeyName: "action_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "action_items_dismissed_by_fkey"
            columns: ["dismissed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "action_items_first_seen_run_id_company_id_fkey"
            columns: ["first_seen_run_id", "company_id"]
            isOneToOne: false
            referencedRelation: "engine_runs"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "action_items_last_seen_run_id_company_id_fkey"
            columns: ["last_seen_run_id", "company_id"]
            isOneToOne: false
            referencedRelation: "engine_runs"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      assumption_sets: {
        Row: {
          cap_first_year_ppm: number | null
          cap_second_year_ppm: number | null
          company_id: string
          cost_growth_ppm: number | null
          created_by: string
          effective_at: string
          hires: Json
          id: string
          reason: string
          revenue_growth_ppm: number | null
          version: number
        }
        Insert: {
          cap_first_year_ppm?: number | null
          cap_second_year_ppm?: number | null
          company_id: string
          cost_growth_ppm?: number | null
          created_by: string
          effective_at?: string
          hires?: Json
          id?: string
          reason: string
          revenue_growth_ppm?: number | null
          version: number
        }
        Update: {
          cap_first_year_ppm?: number | null
          cap_second_year_ppm?: number | null
          company_id?: string
          cost_growth_ppm?: number | null
          created_by?: string
          effective_at?: string
          hires?: Json
          id?: string
          reason?: string
          revenue_growth_ppm?: number | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "assumption_sets_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          actor_type: string
          company_id: string | null
          details: Json
          id: number
          ip: string | null
          occurred_at: string
          row_id: string | null
          table_name: string | null
          user_agent: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          actor_type: string
          company_id?: string | null
          details?: Json
          id?: never
          ip?: string | null
          occurred_at?: string
          row_id?: string | null
          table_name?: string | null
          user_agent?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_type?: string
          company_id?: string | null
          details?: Json
          id?: never
          ip?: string | null
          occurred_at?: string
          row_id?: string | null
          table_name?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      break_glass_access: {
        Row: {
          closed_at: string | null
          company_id: string
          expires_at: string
          id: string
          opened_at: string
          reason: string
          staff_user_id: string
        }
        Insert: {
          closed_at?: string | null
          company_id: string
          expires_at: string
          id?: string
          opened_at?: string
          reason: string
          staff_user_id: string
        }
        Update: {
          closed_at?: string | null
          company_id?: string
          expires_at?: string
          id?: string
          opened_at?: string
          reason?: string
          staff_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "break_glass_access_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "break_glass_access_staff_user_id_fkey"
            columns: ["staff_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          created_at: string
          currency: string
          deleted_at: string | null
          fiscal_year_start_month: number
          id: string
          is_test: boolean
          legal_name: string | null
          name: string
          onboarding_completed_at: string | null
          plan_code: string | null
          stage: string | null
          status: string
          team_size: number | null
          timezone: string
          updated_at: string
          website: string | null
        }
        Insert: {
          created_at?: string
          currency?: string
          deleted_at?: string | null
          fiscal_year_start_month?: number
          id?: string
          is_test?: boolean
          legal_name?: string | null
          name: string
          onboarding_completed_at?: string | null
          plan_code?: string | null
          stage?: string | null
          status?: string
          team_size?: number | null
          timezone?: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          created_at?: string
          currency?: string
          deleted_at?: string | null
          fiscal_year_start_month?: number
          id?: string
          is_test?: boolean
          legal_name?: string | null
          name?: string
          onboarding_completed_at?: string | null
          plan_code?: string | null
          stage?: string | null
          status?: string
          team_size?: number | null
          timezone?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      connections: {
        Row: {
          company_id: string
          connected_at: string | null
          connected_by: string | null
          created_at: string
          disconnected_at: string | null
          environment: string | null
          external_account_hash: string | null
          external_account_id: string | null
          id: string
          last_synced_at: string | null
          livemode: boolean | null
          method: string | null
          refresh_token_expires_at: string | null
          scopes: string[]
          source: string
          status: string
          token_ref: string | null
          updated_at: string
        }
        Insert: {
          company_id: string
          connected_at?: string | null
          connected_by?: string | null
          created_at?: string
          disconnected_at?: string | null
          environment?: string | null
          external_account_hash?: string | null
          external_account_id?: string | null
          id?: string
          last_synced_at?: string | null
          livemode?: boolean | null
          method?: string | null
          refresh_token_expires_at?: string | null
          scopes?: string[]
          source: string
          status?: string
          token_ref?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          connected_at?: string | null
          connected_by?: string | null
          created_at?: string
          disconnected_at?: string | null
          environment?: string | null
          external_account_hash?: string | null
          external_account_id?: string | null
          id?: string
          last_synced_at?: string | null
          livemode?: boolean | null
          method?: string | null
          refresh_token_expires_at?: string | null
          scopes?: string[]
          source?: string
          status?: string
          token_ref?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "connections_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connections_connected_by_fkey"
            columns: ["connected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      connector_locks: {
        Row: {
          expires_at: string
          holder: string
          key: string
        }
        Insert: {
          expires_at: string
          holder: string
          key: string
        }
        Update: {
          expires_at?: string
          holder?: string
          key?: string
        }
        Relationships: []
      }
      conversation_messages: {
        Row: {
          answer: Json | null
          company_id: string
          content: string
          conversation_id: string
          created_at: string
          fact_packs: Json | null
          id: string
          role: string
          run_ids: string[] | null
        }
        Insert: {
          answer?: Json | null
          company_id: string
          content: string
          conversation_id: string
          created_at?: string
          fact_packs?: Json | null
          id?: string
          role: string
          run_ids?: string[] | null
        }
        Update: {
          answer?: Json | null
          company_id?: string
          content?: string
          conversation_id?: string
          created_at?: string
          fact_packs?: Json | null
          id?: string
          role?: string
          run_ids?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "conversation_messages_conversation_id_company_id_fkey"
            columns: ["conversation_id", "company_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      conversations: {
        Row: {
          company_id: string
          created_at: string
          hidden_at: string | null
          id: string
          last_message_at: string
          title: string
          user_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          last_message_at?: string
          title: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          last_message_at?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      counterparties: {
        Row: {
          company_id: string
          currency: string
          deleted_at: string | null
          id: string
          is_non_usd: boolean | null
          kind: string
          name: string
          raw_ref: string | null
          source: string
          source_id: string
          synced_at: string
          version: number
        }
        Insert: {
          company_id: string
          currency: string
          deleted_at?: string | null
          id: string
          is_non_usd?: boolean | null
          kind: string
          name: string
          raw_ref?: string | null
          source: string
          source_id: string
          synced_at?: string
          version?: number
        }
        Update: {
          company_id?: string
          currency?: string
          deleted_at?: string | null
          id?: string
          is_non_usd?: boolean | null
          kind?: string
          name?: string
          raw_ref?: string | null
          source?: string
          source_id?: string
          synced_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "counterparties_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      data_coverage: {
        Row: {
          company_id: string
          covered_from: string | null
          data_as_of: string | null
          updated_at: string
        }
        Insert: {
          company_id: string
          covered_from?: string | null
          data_as_of?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          covered_from?: string | null
          data_as_of?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_coverage_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      decision_events: {
        Row: {
          actor_id: string | null
          answer: boolean | null
          assumption_set_id: string | null
          changes: string[] | null
          company_id: string
          engine_run_id: string | null
          id: string
          kind: string
          occurred_at: string
          prediction: Json | null
          reason: string | null
          subject_id: string | null
        }
        Insert: {
          actor_id?: string | null
          answer?: boolean | null
          assumption_set_id?: string | null
          changes?: string[] | null
          company_id: string
          engine_run_id?: string | null
          id?: string
          kind: string
          occurred_at?: string
          prediction?: Json | null
          reason?: string | null
          subject_id?: string | null
        }
        Update: {
          actor_id?: string | null
          answer?: boolean | null
          assumption_set_id?: string | null
          changes?: string[] | null
          company_id?: string
          engine_run_id?: string | null
          id?: string
          kind?: string
          occurred_at?: string
          prediction?: Json | null
          reason?: string | null
          subject_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "decision_events_assumption_set_id_company_id_fkey"
            columns: ["assumption_set_id", "company_id"]
            isOneToOne: false
            referencedRelation: "assumption_sets"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "decision_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decision_events_engine_run_id_company_id_fkey"
            columns: ["engine_run_id", "company_id"]
            isOneToOne: false
            referencedRelation: "engine_runs"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      engine_results: {
        Row: {
          company_id: string
          label: string
          metric: string
          period: string
          run_id: string
          scenario: string
          unit: string
          value: number | null
        }
        Insert: {
          company_id: string
          label?: string
          metric: string
          period: string
          run_id: string
          scenario?: string
          unit: string
          value?: number | null
        }
        Update: {
          company_id?: string
          label?: string
          metric?: string
          period?: string
          run_id?: string
          scenario?: string
          unit?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "engine_results_run_id_company_id_fkey"
            columns: ["run_id", "company_id"]
            isOneToOne: false
            referencedRelation: "engine_runs"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      engine_runs: {
        Row: {
          as_of: string | null
          assumptions_version: string
          company_id: string
          created_at: string
          data_version: string
          error: string | null
          id: string
          input_hash: string | null
          result_count: number
          rules_version: string
          status: string
          trigger: string
        }
        Insert: {
          as_of?: string | null
          assumptions_version: string
          company_id: string
          created_at?: string
          data_version?: string
          error?: string | null
          id?: string
          input_hash?: string | null
          result_count?: number
          rules_version: string
          status: string
          trigger: string
        }
        Update: {
          as_of?: string | null
          assumptions_version?: string
          company_id?: string
          created_at?: string
          data_version?: string
          error?: string | null
          id?: string
          input_hash?: string | null
          result_count?: number
          rules_version?: string
          status?: string
          trigger?: string
        }
        Relationships: [
          {
            foreignKeyName: "engine_runs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      invites: {
        Row: {
          accepted_at: string | null
          cancelled_at: string | null
          company_id: string
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          invited_user_id: string | null
          lead_id: string | null
          role: string
          send_count: number
          sent_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          cancelled_at?: string | null
          company_id: string
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          invited_user_id?: string | null
          lead_id?: string | null
          role: string
          send_count?: number
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          cancelled_at?: string | null
          company_id?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          invited_user_id?: string | null
          lead_id?: string | null
          role?: string
          send_count?: number
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invites_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invites_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invites_invited_user_id_fkey"
            columns: ["invited_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invites_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          challenge: string | null
          company: string
          converted_at: string | null
          converted_company_id: string | null
          created_at: string
          heard_from: string | null
          id: string
          loi_interest: boolean
          name: string
          notes: string
          plan_interest: string | null
          stage: string
          status: string
          updated_at: string
          work_email: string
        }
        Insert: {
          challenge?: string | null
          company: string
          converted_at?: string | null
          converted_company_id?: string | null
          created_at?: string
          heard_from?: string | null
          id?: string
          loi_interest?: boolean
          name: string
          notes?: string
          plan_interest?: string | null
          stage: string
          status?: string
          updated_at?: string
          work_email: string
        }
        Update: {
          challenge?: string | null
          company?: string
          converted_at?: string | null
          converted_company_id?: string | null
          created_at?: string
          heard_from?: string | null
          id?: string
          loi_interest?: boolean
          name?: string
          notes?: string
          plan_interest?: string | null
          stage?: string
          status?: string
          updated_at?: string
          work_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_converted_company_id_fkey"
            columns: ["converted_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          company_id: string
          created_at: string
          id: string
          role: string
          updated_at: string
          user_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          role: string
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      memories: {
        Row: {
          author_kind: string
          author_user_id: string | null
          body: string | null
          chat_user_id: string | null
          company_id: string
          confidence: number | null
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          edited_at: string | null
          edited_by: string | null
          fingerprint: string | null
          forgotten_at: string | null
          forgotten_by: string | null
          id: string
          kind: string
          replaced_by_id: string | null
          source_conversation_id: string | null
          source_event_id: string | null
          source_kind: string
          source_message_id: string | null
          source_quote: string | null
          stated: Json | null
          status: string
          topic: string | null
          valid_from: string | null
          valid_to: string | null
        }
        Insert: {
          author_kind: string
          author_user_id?: string | null
          body?: string | null
          chat_user_id?: string | null
          company_id: string
          confidence?: number | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          edited_at?: string | null
          edited_by?: string | null
          fingerprint?: string | null
          forgotten_at?: string | null
          forgotten_by?: string | null
          id?: string
          kind: string
          replaced_by_id?: string | null
          source_conversation_id?: string | null
          source_event_id?: string | null
          source_kind: string
          source_message_id?: string | null
          source_quote?: string | null
          stated?: Json | null
          status?: string
          topic?: string | null
          valid_from?: string | null
          valid_to?: string | null
        }
        Update: {
          author_kind?: string
          author_user_id?: string | null
          body?: string | null
          chat_user_id?: string | null
          company_id?: string
          confidence?: number | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          edited_at?: string | null
          edited_by?: string | null
          fingerprint?: string | null
          forgotten_at?: string | null
          forgotten_by?: string | null
          id?: string
          kind?: string
          replaced_by_id?: string | null
          source_conversation_id?: string | null
          source_event_id?: string | null
          source_kind?: string
          source_message_id?: string | null
          source_quote?: string | null
          stated?: Json | null
          status?: string
          topic?: string | null
          valid_from?: string | null
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "memories_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      memory_settings: {
        Row: {
          changed_at: string
          changed_by: string | null
          company_id: string
          paused: boolean
        }
        Insert: {
          changed_at?: string
          changed_by?: string | null
          company_id: string
          paused?: boolean
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          company_id?: string
          paused?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "memory_settings_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memory_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      nova_answer_feedback: {
        Row: {
          company_id: string
          created_at: string
          id: string
          message_id: string
          note: string | null
          rating: string
          updated_at: string
          user_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          message_id: string
          note?: string | null
          rating: string
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          message_id?: string
          note?: string | null
          rating?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nova_answer_feedback_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nova_answer_feedback_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: true
            referencedRelation: "conversation_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      nova_checker_failures: {
        Row: {
          attempt: number
          company_id: string
          conversation_id: string
          created_at: string
          draft: string
          failed_count: number | null
          failures: Json
          id: string
          model: string
          prompt_version: string
          question: string
        }
        Insert: {
          attempt: number
          company_id: string
          conversation_id: string
          created_at?: string
          draft: string
          failed_count?: never
          failures: Json
          id?: string
          model: string
          prompt_version: string
          question: string
        }
        Update: {
          attempt?: number
          company_id?: string
          conversation_id?: string
          created_at?: string
          draft?: string
          failed_count?: never
          failures?: Json
          id?: string
          model?: string
          prompt_version?: string
          question?: string
        }
        Relationships: [
          {
            foreignKeyName: "nova_checker_failures_conversation_id_company_id_fkey"
            columns: ["conversation_id", "company_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      nova_usage: {
        Row: {
          asked_at: string
          company_id: string
          cost_micro_usd: number
          id: string
          message_id: string | null
          model: string
          user_id: string
        }
        Insert: {
          asked_at?: string
          company_id: string
          cost_micro_usd?: number
          id?: string
          message_id?: string | null
          model: string
          user_id: string
        }
        Update: {
          asked_at?: string
          company_id?: string
          cost_micro_usd?: number
          id?: string
          message_id?: string | null
          model?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nova_usage_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nova_usage_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "conversation_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      processed_events: {
        Row: {
          event_id: string
          processed_at: string
          source: string
        }
        Insert: {
          event_id: string
          processed_at: string
          source: string
        }
        Update: {
          event_id?: string
          processed_at?: string
          source?: string
        }
        Relationships: []
      }
      onboarding_progress: {
        Row: {
          company_id: string
          created_at: string
          details_saved_at: string | null
          first_look_at: string | null
          first_sync_finished_at: string | null
          first_sync_started_at: string | null
          first_sync_status: string
          quickbooks_at: string | null
          quickbooks_status: string
          stripe_at: string | null
          stripe_status: string
          updated_at: string
          welcome_seen_at: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          details_saved_at?: string | null
          first_look_at?: string | null
          first_sync_finished_at?: string | null
          first_sync_started_at?: string | null
          first_sync_status?: string
          quickbooks_at?: string | null
          quickbooks_status?: string
          stripe_at?: string | null
          stripe_status?: string
          updated_at?: string
          welcome_seen_at?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          details_saved_at?: string | null
          first_look_at?: string | null
          first_sync_finished_at?: string | null
          first_sync_started_at?: string | null
          first_sync_status?: string
          quickbooks_at?: string | null
          quickbooks_status?: string
          stripe_at?: string | null
          stripe_status?: string
          updated_at?: string
          welcome_seen_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_progress_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      qb_accounts: {
        Row: {
          account_sub_type: string | null
          account_type: string
          active: boolean
          bank_needs_confirmation: boolean
          cash_flow_class: string
          classification: string | null
          company_id: string
          currency: string
          deleted_at: string | null
          fully_qualified_name: string
          id: string
          is_bank: boolean
          is_non_usd: boolean | null
          is_uncategorised: boolean
          name: string
          parent_id: string | null
          raw_ref: string | null
          source: string
          source_id: string
          synced_at: string
          version: number
        }
        Insert: {
          account_sub_type?: string | null
          account_type: string
          active?: boolean
          bank_needs_confirmation?: boolean
          cash_flow_class: string
          classification?: string | null
          company_id: string
          currency: string
          deleted_at?: string | null
          fully_qualified_name: string
          id: string
          is_bank?: boolean
          is_non_usd?: boolean | null
          is_uncategorised?: boolean
          name: string
          parent_id?: string | null
          raw_ref?: string | null
          source?: string
          source_id: string
          synced_at?: string
          version?: number
        }
        Update: {
          account_sub_type?: string | null
          account_type?: string
          active?: boolean
          bank_needs_confirmation?: boolean
          cash_flow_class?: string
          classification?: string | null
          company_id?: string
          currency?: string
          deleted_at?: string | null
          fully_qualified_name?: string
          id?: string
          is_bank?: boolean
          is_non_usd?: boolean | null
          is_uncategorised?: boolean
          name?: string
          parent_id?: string | null
          raw_ref?: string | null
          source?: string
          source_id?: string
          synced_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "qb_accounts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      qb_ledger_lines: {
        Row: {
          account_id: string
          amount_cents: number
          balance_cents: number | null
          basis: string
          company_id: string
          counterparty_id: string | null
          currency: string
          deleted_at: string | null
          doc_number: string | null
          id: string
          is_non_usd: boolean | null
          is_opening_balance: boolean
          line_order: number
          memo: string | null
          raw_ref: string | null
          source: string
          source_id: string
          synced_at: string
          txn_date: string
          txn_id: string
          txn_type: string
          version: number
        }
        Insert: {
          account_id: string
          amount_cents: number
          balance_cents?: number | null
          basis?: string
          company_id: string
          counterparty_id?: string | null
          currency: string
          deleted_at?: string | null
          doc_number?: string | null
          id: string
          is_non_usd?: boolean | null
          is_opening_balance?: boolean
          line_order: number
          memo?: string | null
          raw_ref?: string | null
          source?: string
          source_id: string
          synced_at?: string
          txn_date: string
          txn_id: string
          txn_type: string
          version?: number
        }
        Update: {
          account_id?: string
          amount_cents?: number
          balance_cents?: number | null
          basis?: string
          company_id?: string
          counterparty_id?: string | null
          currency?: string
          deleted_at?: string | null
          doc_number?: string | null
          id?: string
          is_non_usd?: boolean | null
          is_opening_balance?: boolean
          line_order?: number
          memo?: string | null
          raw_ref?: string | null
          source?: string
          source_id?: string
          synced_at?: string
          txn_date?: string
          txn_id?: string
          txn_type?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "qb_ledger_lines_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      qb_report_totals: {
        Row: {
          account_id: string | null
          amount_cents: number
          basis: string
          company_id: string
          currency: string
          deleted_at: string | null
          id: string
          is_non_usd: boolean | null
          month: string
          raw_ref: string | null
          report: string
          row_key: string
          source: string
          source_id: string
          synced_at: string
          version: number
        }
        Insert: {
          account_id?: string | null
          amount_cents: number
          basis?: string
          company_id: string
          currency: string
          deleted_at?: string | null
          id: string
          is_non_usd?: boolean | null
          month: string
          raw_ref?: string | null
          report: string
          row_key: string
          source?: string
          source_id: string
          synced_at?: string
          version?: number
        }
        Update: {
          account_id?: string | null
          amount_cents?: number
          basis?: string
          company_id?: string
          currency?: string
          deleted_at?: string | null
          id?: string
          is_non_usd?: boolean | null
          month?: string
          raw_ref?: string | null
          report?: string
          row_key?: string
          source?: string
          source_id?: string
          synced_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "qb_report_totals_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      raw_records: {
        Row: {
          company_id: string
          deleted: boolean
          id: number
          object_type: string
          payload: Json
          payload_hash: string
          received_at: string
          source: string
          source_id: string
          source_timestamp: number | null
          sync_run_id: string | null
          version: number
        }
        Insert: {
          company_id: string
          deleted?: boolean
          id?: never
          object_type: string
          payload: Json
          payload_hash: string
          received_at?: string
          source: string
          source_id: string
          source_timestamp?: number | null
          sync_run_id?: string | null
          version?: number
        }
        Update: {
          company_id?: string
          deleted?: boolean
          id?: never
          object_type?: string
          payload?: Json
          payload_hash?: string
          received_at?: string
          source?: string
          source_id?: string
          source_timestamp?: number | null
          sync_run_id?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "raw_records_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "raw_records_sync_run_id_fkey"
            columns: ["sync_run_id"]
            isOneToOne: false
            referencedRelation: "sync_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      record_links: {
        Row: {
          company_id: string
          id: string
          kind: string
          qb_txn_id: string
          stripe_payout_id: string
          synced_at: string
        }
        Insert: {
          company_id: string
          id: string
          kind: string
          qb_txn_id: string
          stripe_payout_id: string
          synced_at?: string
        }
        Update: {
          company_id?: string
          id?: string
          kind?: string
          qb_txn_id?: string
          stripe_payout_id?: string
          synced_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "record_links_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      result_sources: {
        Row: {
          company_id: string
          metric: string
          period: string
          run_id: string
          scenario: string
          source_ids: string[]
        }
        Insert: {
          company_id: string
          metric: string
          period: string
          run_id: string
          scenario?: string
          source_ids: string[]
        }
        Update: {
          company_id?: string
          metric?: string
          period?: string
          run_id?: string
          scenario?: string
          source_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "result_sources_run_id_company_id_fkey"
            columns: ["run_id", "company_id"]
            isOneToOne: false
            referencedRelation: "engine_runs"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "result_sources_run_id_metric_period_scenario_fkey"
            columns: ["run_id", "metric", "period", "scenario"]
            isOneToOne: true
            referencedRelation: "engine_results"
            referencedColumns: ["run_id", "metric", "period", "scenario"]
          },
        ]
      }
      staff: {
        Row: {
          active: boolean
          created_at: string
          role: string
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          role: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_balance_transactions: {
        Row: {
          amount_cents: number
          available_on_date: string | null
          company_id: string
          created_date: string
          currency: string
          deleted_at: string | null
          fee_cents: number
          id: string
          is_non_usd: boolean | null
          livemode: boolean
          net_cents: number
          payout_id: string | null
          raw_ref: string | null
          source: string
          source_id: string
          source_object_id: string | null
          synced_at: string
          type: string
          version: number
        }
        Insert: {
          amount_cents: number
          available_on_date?: string | null
          company_id: string
          created_date: string
          currency: string
          deleted_at?: string | null
          fee_cents?: number
          id: string
          is_non_usd?: boolean | null
          livemode: boolean
          net_cents: number
          payout_id?: string | null
          raw_ref?: string | null
          source?: string
          source_id: string
          source_object_id?: string | null
          synced_at?: string
          type: string
          version?: number
        }
        Update: {
          amount_cents?: number
          available_on_date?: string | null
          company_id?: string
          created_date?: string
          currency?: string
          deleted_at?: string | null
          fee_cents?: number
          id?: string
          is_non_usd?: boolean | null
          livemode?: boolean
          net_cents?: number
          payout_id?: string | null
          raw_ref?: string | null
          source?: string
          source_id?: string
          source_object_id?: string | null
          synced_at?: string
          type?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "stripe_balance_transactions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_charges: {
        Row: {
          amount_cents: number
          amount_refunded_cents: number
          charge_date: string
          company_id: string
          currency: string
          customer_id: string | null
          deleted_at: string | null
          failure_code: string | null
          id: string
          invoice_id: string | null
          is_non_usd: boolean | null
          livemode: boolean
          raw_ref: string | null
          source: string
          source_id: string
          status: string
          synced_at: string
          version: number
        }
        Insert: {
          amount_cents: number
          amount_refunded_cents?: number
          charge_date: string
          company_id: string
          currency: string
          customer_id?: string | null
          deleted_at?: string | null
          failure_code?: string | null
          id: string
          invoice_id?: string | null
          is_non_usd?: boolean | null
          livemode: boolean
          raw_ref?: string | null
          source?: string
          source_id: string
          status: string
          synced_at?: string
          version?: number
        }
        Update: {
          amount_cents?: number
          amount_refunded_cents?: number
          charge_date?: string
          company_id?: string
          currency?: string
          customer_id?: string | null
          deleted_at?: string | null
          failure_code?: string | null
          id?: string
          invoice_id?: string | null
          is_non_usd?: boolean | null
          livemode?: boolean
          raw_ref?: string | null
          source?: string
          source_id?: string
          status?: string
          synced_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "stripe_charges_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_customers: {
        Row: {
          company_id: string
          created_date: string
          currency: string
          deleted_at: string | null
          id: string
          is_non_usd: boolean | null
          livemode: boolean
          name: string | null
          raw_ref: string | null
          source: string
          source_id: string
          synced_at: string
          version: number
        }
        Insert: {
          company_id: string
          created_date: string
          currency: string
          deleted_at?: string | null
          id: string
          is_non_usd?: boolean | null
          livemode: boolean
          name?: string | null
          raw_ref?: string | null
          source?: string
          source_id: string
          synced_at?: string
          version?: number
        }
        Update: {
          company_id?: string
          created_date?: string
          currency?: string
          deleted_at?: string | null
          id?: string
          is_non_usd?: boolean | null
          livemode?: boolean
          name?: string | null
          raw_ref?: string | null
          source?: string
          source_id?: string
          synced_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "stripe_customers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_invoice_lines: {
        Row: {
          amount_cents: number
          amount_net_cents: number
          company_id: string
          currency: string
          customer_id: string
          deleted_at: string | null
          discount_cents: number
          id: string
          interval: string | null
          interval_count: number | null
          invoice_id: string
          is_non_usd: boolean | null
          is_recurring: boolean
          line_type: string
          livemode: boolean
          period_end_date: string
          period_start_date: string
          price_id: string | null
          product_id: string | null
          proration: boolean
          quantity: number
          raw_ref: string | null
          source: string
          source_id: string
          subscription_id: string | null
          synced_at: string
          version: number
        }
        Insert: {
          amount_cents: number
          amount_net_cents: number
          company_id: string
          currency: string
          customer_id: string
          deleted_at?: string | null
          discount_cents?: number
          id: string
          interval?: string | null
          interval_count?: number | null
          invoice_id: string
          is_non_usd?: boolean | null
          is_recurring: boolean
          line_type: string
          livemode: boolean
          period_end_date: string
          period_start_date: string
          price_id?: string | null
          product_id?: string | null
          proration?: boolean
          quantity?: number
          raw_ref?: string | null
          source?: string
          source_id: string
          subscription_id?: string | null
          synced_at?: string
          version?: number
        }
        Update: {
          amount_cents?: number
          amount_net_cents?: number
          company_id?: string
          currency?: string
          customer_id?: string
          deleted_at?: string | null
          discount_cents?: number
          id?: string
          interval?: string | null
          interval_count?: number | null
          invoice_id?: string
          is_non_usd?: boolean | null
          is_recurring?: boolean
          line_type?: string
          livemode?: boolean
          period_end_date?: string
          period_start_date?: string
          price_id?: string | null
          product_id?: string | null
          proration?: boolean
          quantity?: number
          raw_ref?: string | null
          source?: string
          source_id?: string
          subscription_id?: string | null
          synced_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "stripe_invoice_lines_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_invoices: {
        Row: {
          company_id: string
          currency: string
          customer_id: string
          deleted_at: string | null
          discount_cents: number
          id: string
          invoice_date: string
          is_non_usd: boolean | null
          livemode: boolean
          number: string | null
          paid_date: string | null
          raw_ref: string | null
          source: string
          source_id: string
          status: string
          subscription_id: string | null
          subtotal_cents: number
          synced_at: string
          tax_cents: number
          total_cents: number
          version: number
        }
        Insert: {
          company_id: string
          currency: string
          customer_id: string
          deleted_at?: string | null
          discount_cents?: number
          id: string
          invoice_date: string
          is_non_usd?: boolean | null
          livemode: boolean
          number?: string | null
          paid_date?: string | null
          raw_ref?: string | null
          source?: string
          source_id: string
          status: string
          subscription_id?: string | null
          subtotal_cents: number
          synced_at?: string
          tax_cents?: number
          total_cents: number
          version?: number
        }
        Update: {
          company_id?: string
          currency?: string
          customer_id?: string
          deleted_at?: string | null
          discount_cents?: number
          id?: string
          invoice_date?: string
          is_non_usd?: boolean | null
          livemode?: boolean
          number?: string | null
          paid_date?: string | null
          raw_ref?: string | null
          source?: string
          source_id?: string
          status?: string
          subscription_id?: string | null
          subtotal_cents?: number
          synced_at?: string
          tax_cents?: number
          total_cents?: number
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "stripe_invoices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_payouts: {
        Row: {
          amount_cents: number
          arrival_date: string | null
          company_id: string
          created_date: string
          currency: string
          deleted_at: string | null
          id: string
          is_non_usd: boolean | null
          livemode: boolean
          raw_ref: string | null
          source: string
          source_id: string
          status: string
          synced_at: string
          version: number
        }
        Insert: {
          amount_cents: number
          arrival_date?: string | null
          company_id: string
          created_date: string
          currency: string
          deleted_at?: string | null
          id: string
          is_non_usd?: boolean | null
          livemode: boolean
          raw_ref?: string | null
          source?: string
          source_id: string
          status: string
          synced_at?: string
          version?: number
        }
        Update: {
          amount_cents?: number
          arrival_date?: string | null
          company_id?: string
          created_date?: string
          currency?: string
          deleted_at?: string | null
          id?: string
          is_non_usd?: boolean | null
          livemode?: boolean
          raw_ref?: string | null
          source?: string
          source_id?: string
          status?: string
          synced_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "stripe_payouts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_prices: {
        Row: {
          company_id: string
          currency: string
          deleted_at: string | null
          id: string
          interval: string | null
          interval_count: number | null
          is_non_usd: boolean | null
          livemode: boolean
          price_type: string
          product_id: string
          raw_ref: string | null
          source: string
          source_id: string
          synced_at: string
          unit_amount_cents: number | null
          version: number
        }
        Insert: {
          company_id: string
          currency: string
          deleted_at?: string | null
          id: string
          interval?: string | null
          interval_count?: number | null
          is_non_usd?: boolean | null
          livemode: boolean
          price_type: string
          product_id: string
          raw_ref?: string | null
          source?: string
          source_id: string
          synced_at?: string
          unit_amount_cents?: number | null
          version?: number
        }
        Update: {
          company_id?: string
          currency?: string
          deleted_at?: string | null
          id?: string
          interval?: string | null
          interval_count?: number | null
          is_non_usd?: boolean | null
          livemode?: boolean
          price_type?: string
          product_id?: string
          raw_ref?: string | null
          source?: string
          source_id?: string
          synced_at?: string
          unit_amount_cents?: number | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "stripe_prices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_products: {
        Row: {
          company_id: string
          currency: string
          deleted_at: string | null
          id: string
          is_non_usd: boolean | null
          livemode: boolean
          name: string
          raw_ref: string | null
          source: string
          source_id: string
          synced_at: string
          version: number
        }
        Insert: {
          company_id: string
          currency: string
          deleted_at?: string | null
          id: string
          is_non_usd?: boolean | null
          livemode: boolean
          name: string
          raw_ref?: string | null
          source?: string
          source_id: string
          synced_at?: string
          version?: number
        }
        Update: {
          company_id?: string
          currency?: string
          deleted_at?: string | null
          id?: string
          is_non_usd?: boolean | null
          livemode?: boolean
          name?: string
          raw_ref?: string | null
          source?: string
          source_id?: string
          synced_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "stripe_products_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_refunds: {
        Row: {
          amount_cents: number
          charge_id: string | null
          company_id: string
          currency: string
          deleted_at: string | null
          id: string
          is_non_usd: boolean | null
          livemode: boolean
          raw_ref: string | null
          refund_date: string
          source: string
          source_id: string
          status: string
          synced_at: string
          version: number
        }
        Insert: {
          amount_cents: number
          charge_id?: string | null
          company_id: string
          currency: string
          deleted_at?: string | null
          id: string
          is_non_usd?: boolean | null
          livemode: boolean
          raw_ref?: string | null
          refund_date: string
          source?: string
          source_id: string
          status: string
          synced_at?: string
          version?: number
        }
        Update: {
          amount_cents?: number
          charge_id?: string | null
          company_id?: string
          currency?: string
          deleted_at?: string | null
          id?: string
          is_non_usd?: boolean | null
          livemode?: boolean
          raw_ref?: string | null
          refund_date?: string
          source?: string
          source_id?: string
          status?: string
          synced_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "stripe_refunds_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_subscriptions: {
        Row: {
          canceled_date: string | null
          company_id: string
          currency: string
          customer_id: string
          deleted_at: string | null
          discount_percent_off: number | null
          ended_date: string | null
          id: string
          is_non_usd: boolean | null
          livemode: boolean
          price_id: string | null
          quantity: number
          raw_ref: string | null
          source: string
          source_id: string
          start_date: string
          status: string
          synced_at: string
          version: number
        }
        Insert: {
          canceled_date?: string | null
          company_id: string
          currency: string
          customer_id: string
          deleted_at?: string | null
          discount_percent_off?: number | null
          ended_date?: string | null
          id: string
          is_non_usd?: boolean | null
          livemode: boolean
          price_id?: string | null
          quantity?: number
          raw_ref?: string | null
          source?: string
          source_id: string
          start_date: string
          status: string
          synced_at?: string
          version?: number
        }
        Update: {
          canceled_date?: string | null
          company_id?: string
          currency?: string
          customer_id?: string
          deleted_at?: string | null
          discount_percent_off?: number | null
          ended_date?: string | null
          id?: string
          is_non_usd?: boolean | null
          livemode?: boolean
          price_id?: string | null
          quantity?: number
          raw_ref?: string | null
          source?: string
          source_id?: string
          start_date?: string
          status?: string
          synced_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "stripe_subscriptions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_cursors: {
        Row: {
          company_id: string
          count: number
          cursor: string | null
          done: boolean
          job: string
          meta: Json
          source: string
          step: string
          updated_at: string
        }
        Insert: {
          company_id: string
          count?: number
          cursor?: string | null
          done?: boolean
          job: string
          meta?: Json
          source: string
          step: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          count?: number
          cursor?: string | null
          done?: boolean
          job?: string
          meta?: Json
          source?: string
          step?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_cursors_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_runs: {
        Row: {
          company_id: string
          connection_id: string | null
          counts: Json
          error: string | null
          finished_at: string | null
          id: string
          kind: string
          source: string
          started_at: string
          status: string
        }
        Insert: {
          company_id: string
          connection_id?: string | null
          counts?: Json
          error?: string | null
          finished_at?: string | null
          id?: string
          kind: string
          source: string
          started_at?: string
          status?: string
        }
        Update: {
          company_id?: string
          connection_id?: string | null
          counts?: Json
          error?: string | null
          finished_at?: string | null
          id?: string
          kind?: string
          source?: string
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_runs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sync_runs_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "connections"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invites_for: { Args: { p_user_id: string }; Returns: number }
      audit_event: {
        Args: {
          p_action: string
          p_company_id?: string
          p_details?: Json
          p_row_id?: string
          p_table_name?: string
        }
        Returns: number
      }
      close_break_glass: {
        Args: { p_id: string; p_staff_user_id: string }
        Returns: boolean
      }
      connection_secret_delete: { Args: { p_ref: string }; Returns: undefined }
      connection_secret_get: { Args: { p_ref: string }; Returns: string }
      connection_secret_put: {
        Args: { p_ref: string; p_value: string }
        Returns: undefined
      }
      connector_lock_acquire: {
        Args: { p_holder: string; p_key: string; p_ttl_seconds: number }
        Returns: boolean
      }
      connector_lock_release: {
        Args: { p_holder: string; p_key: string }
        Returns: undefined
      }
      convert_lead_to_client: {
        Args: { p_lead_id: string; p_plan: string; p_staff_user_id: string }
        Returns: {
          company_id: string
          invite_id: string
        }[]
      }
      end_sign_ins: { Args: { p_user_id: string }; Returns: number }
      engine_result_sources_page: {
        Args: {
          p_company_id: string
          p_limit: number
          p_metric: string
          p_offset: number
          p_period: string
          p_run_id: string
          p_scenario: string
        }
        Returns: {
          source_ids: string[]
          total: number
        }[]
      }
      latest_engine_run: {
        Args: { p_company_id: string }
        Returns: {
          as_of: string | null
          assumptions_version: string
          company_id: string
          created_at: string
          data_version: string
          error: string | null
          id: string
          input_hash: string | null
          result_count: number
          rules_version: string
          status: string
          trigger: string
        }[]
        SetofOptions: {
          from: "*"
          to: "engine_runs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      match_memories: {
        Args: {
          p_company_id: string
          p_fingerprint: string
          p_kinds?: string[]
          p_limit?: number
        }
        Returns: {
          id: string
          similarity: number
        }[]
      }
      nova_review_blocked: {
        Args: { p_limit?: number; p_staff_user_id: string }
        Returns: {
          attempt: number
          company_id: string
          company_name: string
          created_at: string
          failed_count: number
          id: string
          model: string
          prompt_version: string
          words_open: boolean
        }[]
      }
      nova_review_feedback: {
        Args: { p_limit?: number; p_staff_user_id: string }
        Returns: {
          company_id: string
          company_name: string
          created_at: string
          has_note: boolean
          id: string
          rating: string
          updated_at: string
          words_open: boolean
        }[]
      }
      nova_spend_since: {
        Args: { p_company_id: string; p_from: string }
        Returns: number
      }
      open_break_glass: {
        Args: {
          p_company_id: string
          p_minutes?: number
          p_reason: string
          p_staff_user_id: string
        }
        Returns: string
      }
      purge_nova_data: {
        Args: never
        Returns: {
          expired_removed: number
          hidden_removed: number
          usage_removed: number
        }[]
      }
      save_custom_change: {
        Args: {
          p_actor_id: string
          p_company_id: string
          p_inputs: Json
          p_reason: string
          p_results: Json
          p_run: Json
          p_version: number
        }
        Returns: Json
      }
      save_engine_run: {
        Args: { p_results: Json; p_run: Json }
        Returns: string
      }
      two_step_required: { Args: never; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
