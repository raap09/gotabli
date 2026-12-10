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
      abrasel_leads: {
        Row: {
          city: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          plan_variant: string
          restaurant_name: string
          source: string
          status: string
          updated_at: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          plan_variant?: string
          restaurant_name: string
          source?: string
          status?: string
          updated_at?: string
          whatsapp: string
        }
        Update: {
          city?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          plan_variant?: string
          restaurant_name?: string
          source?: string
          status?: string
          updated_at?: string
          whatsapp?: string
        }
        Relationships: []
      }
      addon_definitions: {
        Row: {
          created_at: string
          description: string
          icon: string
          id: string
          is_available: boolean
          is_coming_soon: boolean
          name: string
          price_cents: number
          slug: string
          sort_order: number
          stripe_price_id: string | null
          trial_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          icon?: string
          id?: string
          is_available?: boolean
          is_coming_soon?: boolean
          name: string
          price_cents?: number
          slug: string
          sort_order?: number
          stripe_price_id?: string | null
          trial_days?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          icon?: string
          id?: string
          is_available?: boolean
          is_coming_soon?: boolean
          name?: string
          price_cents?: number
          slug?: string
          sort_order?: number
          stripe_price_id?: string | null
          trial_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          created_at: string
          event_category: string
          event_type: string
          id: string
          metadata: Json | null
          page_path: string | null
          restaurant_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_category?: string
          event_type: string
          id?: string
          metadata?: Json | null
          page_path?: string | null
          restaurant_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event_category?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          page_path?: string | null
          restaurant_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      billing_history: {
        Row: {
          amount_cents: number
          billing_date: string
          breakdown: NonNullable<Json>
          created_at: string
          description: string
          id: string
          period_end: string | null
          period_start: string | null
          restaurant_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          billing_date?: string
          breakdown?: NonNullable<Json>
          created_at?: string
          description: string
          id?: string
          period_end?: string | null
          period_start?: string | null
          restaurant_id: string
          status?: string
        }
        Update: {
          amount_cents?: number
          billing_date?: string
          breakdown?: NonNullable<Json>
          created_at?: string
          description?: string
          id?: string
          period_end?: string | null
          period_start?: string | null
          restaurant_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_history_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      blocked_slots: {
        Row: {
          created_at: string
          date: string
          end_time: string | null
          environment_id: string | null
          id: string
          reason: string | null
          restaurant_id: string
          time_slot: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          end_time?: string | null
          environment_id?: string | null
          id?: string
          reason?: string | null
          restaurant_id: string
          time_slot?: string | null
        }
        Update: {
          created_at?: string
          date?: string
          end_time?: string | null
          environment_id?: string | null
          id?: string
          reason?: string | null
          restaurant_id?: string
          time_slot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blocked_slots_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_slots_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_logs: {
        Row: {
          channel: string
          created_at: string
          error_message: string | null
          event_type: string
          id: string
          recipient: string
          reservation_id: string | null
          restaurant_id: string | null
          status: string
          waitlist_entry_id: string | null
        }
        ComputedFields: never
        Insert: {
          channel: string
          created_at?: string
          error_message?: string | null
          event_type: string
          id?: string
          recipient: string
          reservation_id?: string | null
          restaurant_id?: string | null
          status: string
          waitlist_entry_id?: string | null
        }
        Update: {
          channel?: string
          created_at?: string
          error_message?: string | null
          event_type?: string
          id?: string
          recipient?: string
          reservation_id?: string | null
          restaurant_id?: string | null
          status?: string
          waitlist_entry_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "communication_logs_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_logs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_logs_waitlist_entry_id_fkey"
            columns: ["waitlist_entry_id"]
            isOneToOne: false
            referencedRelation: "waitlist_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      config_change_log: {
        Row: {
          applied_at: string
          establishment_id: string
          field_path: string
          id: string
          session_id: string | null
          source: string
          value_after: NonNullable<Json>
          value_before: Json | null
        }
        ComputedFields: never
        Insert: {
          applied_at?: string
          establishment_id: string
          field_path: string
          id?: string
          session_id?: string | null
          source?: string
          value_after: NonNullable<Json>
          value_before?: Json | null
        }
        Update: {
          applied_at?: string
          establishment_id?: string
          field_path?: string
          id?: string
          session_id?: string | null
          source?: string
          value_after?: NonNullable<Json>
          value_before?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "config_change_log_establishment_id_fkey"
            columns: ["establishment_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "config_change_log_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "onboarding_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          created_at: string
          email: string | null
          id: string
          last_visit: string | null
          name: string
          notes: string | null
          phone: string | null
          preferred_environment_id: string | null
          restaurant_id: string
          tags: string[] | null
          total_no_shows: number
          total_reservations: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          last_visit?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          preferred_environment_id?: string | null
          restaurant_id: string
          tags?: string[] | null
          total_no_shows?: number
          total_reservations?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          last_visit?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          preferred_environment_id?: string | null
          restaurant_id?: string
          tags?: string[] | null
          total_no_shows?: number
          total_reservations?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_preferred_environment_id_fkey"
            columns: ["preferred_environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_briefing_config: {
        Row: {
          channels: string[]
          created_at: string
          enabled: boolean
          id: string
          large_group_threshold: number
          last_sent_date: string | null
          restaurant_id: string
          send_time: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channels?: string[]
          created_at?: string
          enabled?: boolean
          id?: string
          large_group_threshold?: number
          last_sent_date?: string | null
          restaurant_id: string
          send_time?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          channels?: string[]
          created_at?: string
          enabled?: boolean
          id?: string
          large_group_threshold?: number
          last_sent_date?: string | null
          restaurant_id?: string
          send_time?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_briefing_config_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      digital_menu_analytics: {
        Row: {
          created_at: string
          event_source: string
          event_type: string
          id: string
          item_id: string | null
          menu_id: string
          metadata: NonNullable<Json>
          reservation_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_source?: string
          event_type: string
          id?: string
          item_id?: string | null
          menu_id: string
          metadata?: NonNullable<Json>
          reservation_id?: string | null
        }
        Update: {
          created_at?: string
          event_source?: string
          event_type?: string
          id?: string
          item_id?: string | null
          menu_id?: string
          metadata?: NonNullable<Json>
          reservation_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "digital_menu_analytics_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "digital_menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "digital_menu_analytics_menu_id_fkey"
            columns: ["menu_id"]
            isOneToOne: false
            referencedRelation: "digital_menus"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "digital_menu_analytics_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      digital_menu_categories: {
        Row: {
          created_at: string
          description: string
          id: string
          is_active: boolean
          menu_id: string
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          menu_id: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          menu_id?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "digital_menu_categories_menu_id_fkey"
            columns: ["menu_id"]
            isOneToOne: false
            referencedRelation: "digital_menus"
            referencedColumns: ["id"]
          },
        ]
      }
      digital_menu_items: {
        Row: {
          badge: string
          category_id: string
          created_at: string
          description: string
          id: string
          image_url: string | null
          is_active: boolean
          is_best_seller: boolean
          is_featured: boolean
          name: string
          pairing_suggestion: string
          price_cents: number | null
          sort_order: number
          updated_at: string
          upsell_text: string
        }
        ComputedFields: never
        Insert: {
          badge?: string
          category_id: string
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_best_seller?: boolean
          is_featured?: boolean
          name: string
          pairing_suggestion?: string
          price_cents?: number | null
          sort_order?: number
          updated_at?: string
          upsell_text?: string
        }
        Update: {
          badge?: string
          category_id?: string
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_best_seller?: boolean
          is_featured?: boolean
          name?: string
          pairing_suggestion?: string
          price_cents?: number | null
          sort_order?: number
          updated_at?: string
          upsell_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "digital_menu_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "digital_menu_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      digital_menus: {
        Row: {
          cover_image_url: string | null
          created_at: string
          description: string
          enable_preorder: boolean
          id: string
          is_active: boolean
          pdf_url: string | null
          restaurant_id: string
          show_prices: boolean
          slug: string
          subtitle: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_image_url?: string | null
          created_at?: string
          description?: string
          enable_preorder?: boolean
          id?: string
          is_active?: boolean
          pdf_url?: string | null
          restaurant_id: string
          show_prices?: boolean
          slug: string
          subtitle?: string
          title: string
          updated_at?: string
        }
        Update: {
          cover_image_url?: string | null
          created_at?: string
          description?: string
          enable_preorder?: boolean
          id?: string
          is_active?: boolean
          pdf_url?: string | null
          restaurant_id?: string
          show_prices?: boolean
          slug?: string
          subtitle?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "digital_menus_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
      environments: {
        Row: {
          booking_message: string | null
          created_at: string
          description: string | null
          exclusive_block_duration_minutes: number | null
          exclusive_blocks_full_shift: boolean
          id: string
          is_active: boolean
          is_exclusive: boolean
          max_capacity: number
          min_people: number | null
          name: string
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          booking_message?: string | null
          created_at?: string
          description?: string | null
          exclusive_block_duration_minutes?: number | null
          exclusive_blocks_full_shift?: boolean
          id?: string
          is_active?: boolean
          is_exclusive?: boolean
          max_capacity?: number
          min_people?: number | null
          name: string
          restaurant_id: string
        }
        Update: {
          booking_message?: string | null
          created_at?: string
          description?: string | null
          exclusive_block_duration_minutes?: number | null
          exclusive_blocks_full_shift?: boolean
          id?: string
          is_active?: boolean
          is_exclusive?: boolean
          max_capacity?: number
          min_people?: number | null
          name?: string
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "environments_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      establishment_config: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          establishment_id: string
          id: string
          last_updated_by: string
          onboarding_completed: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          created_at?: string
          establishment_id: string
          id?: string
          last_updated_by?: string
          onboarding_completed?: boolean
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          establishment_id?: string
          id?: string
          last_updated_by?: string
          onboarding_completed?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "establishment_config_establishment_id_fkey"
            columns: ["establishment_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      experience_bookings: {
        Row: {
          cancelled_at: string | null
          charge_type: string
          created_at: string
          experience_id: string
          guest_email: string | null
          guest_name: string | null
          id: string
          paid_at: string | null
          people_count: number
          platform_fee_cents: number
          refunded_amount_cents: number
          refunded_at: string | null
          reservation_id: string | null
          restaurant_id: string
          status: string
          stripe_account_id: string | null
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
          ticket_email_sent_at: string | null
          total_amount_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          charge_type?: string
          created_at?: string
          experience_id: string
          guest_email?: string | null
          guest_name?: string | null
          id?: string
          paid_at?: string | null
          people_count?: number
          platform_fee_cents?: number
          refunded_amount_cents?: number
          refunded_at?: string | null
          reservation_id?: string | null
          restaurant_id: string
          status?: string
          stripe_account_id?: string | null
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          ticket_email_sent_at?: string | null
          total_amount_cents?: number
          updated_at?: string
        }
        Update: {
          cancelled_at?: string | null
          charge_type?: string
          created_at?: string
          experience_id?: string
          guest_email?: string | null
          guest_name?: string | null
          id?: string
          paid_at?: string | null
          people_count?: number
          platform_fee_cents?: number
          refunded_amount_cents?: number
          refunded_at?: string | null
          reservation_id?: string | null
          restaurant_id?: string
          status?: string
          stripe_account_id?: string | null
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          ticket_email_sent_at?: string | null
          total_amount_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "experience_bookings_experience_id_fkey"
            columns: ["experience_id"]
            isOneToOne: false
            referencedRelation: "experiences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "experience_bookings_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "experience_bookings_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      experiences: {
        Row: {
          available_dates: string[] | null
          available_days: number[] | null
          available_environment_ids: string[] | null
          available_time_slots: string[] | null
          cancellation_hours: number
          created_at: string
          description: string
          duration_minutes: number
          id: string
          image_url: string | null
          is_active: boolean
          max_group_size: number | null
          max_participants: number | null
          min_group_size: number | null
          name: string
          no_show_policy: string
          platform_fee_payer: string
          price_cents: number
          pricing_type: string
          refund_policy: string
          requires_prepayment: boolean
          restaurant_id: string
          sort_order: number
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available_dates?: string[] | null
          available_days?: number[] | null
          available_environment_ids?: string[] | null
          available_time_slots?: string[] | null
          cancellation_hours?: number
          created_at?: string
          description?: string
          duration_minutes?: number
          id?: string
          image_url?: string | null
          is_active?: boolean
          max_group_size?: number | null
          max_participants?: number | null
          min_group_size?: number | null
          name: string
          no_show_policy?: string
          platform_fee_payer?: string
          price_cents?: number
          pricing_type?: string
          refund_policy?: string
          requires_prepayment?: boolean
          restaurant_id: string
          sort_order?: number
          type?: string
          updated_at?: string
        }
        Update: {
          available_dates?: string[] | null
          available_days?: number[] | null
          available_environment_ids?: string[] | null
          available_time_slots?: string[] | null
          cancellation_hours?: number
          created_at?: string
          description?: string
          duration_minutes?: number
          id?: string
          image_url?: string | null
          is_active?: boolean
          max_group_size?: number | null
          max_participants?: number | null
          min_group_size?: number | null
          name?: string
          no_show_policy?: string
          platform_fee_payer?: string
          price_cents?: number
          pricing_type?: string
          refund_policy?: string
          requires_prepayment?: boolean
          restaurant_id?: string
          sort_order?: number
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "experiences_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          restaurant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          restaurant_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          restaurant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      guarantee_consent_logs: {
        Row: {
          accepted_at: string
          created_at: string
          guest_email: string | null
          guest_name: string
          guest_phone: string | null
          id: string
          ip_address: string | null
          policy_text_snapshot: string
          policy_version: number
          reservation_id: string
          restaurant_id: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          created_at?: string
          guest_email?: string | null
          guest_name: string
          guest_phone?: string | null
          id?: string
          ip_address?: string | null
          policy_text_snapshot: string
          policy_version: number
          reservation_id: string
          restaurant_id: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          accepted_at?: string
          created_at?: string
          guest_email?: string | null
          guest_name?: string
          guest_phone?: string | null
          id?: string
          ip_address?: string | null
          policy_text_snapshot?: string
          policy_version?: number
          reservation_id?: string
          restaurant_id?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guarantee_consent_logs_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guarantee_consent_logs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      guarantee_policies: {
        Row: {
          apply_environments: string[] | null
          apply_min_group_size: number | null
          apply_peak_hours_only: boolean
          apply_specific_dates: string[] | null
          apply_weekends_only: boolean
          created_at: string
          free_cancellation_hours: number
          id: string
          is_enabled: boolean
          policy_text: string
          policy_version: number
          restaurant_id: string
          test_days: number[] | null
          test_mode: boolean
          updated_at: string
          value_amount: number
          value_type: string
        }
        ComputedFields: never
        Insert: {
          apply_environments?: string[] | null
          apply_min_group_size?: number | null
          apply_peak_hours_only?: boolean
          apply_specific_dates?: string[] | null
          apply_weekends_only?: boolean
          created_at?: string
          free_cancellation_hours?: number
          id?: string
          is_enabled?: boolean
          policy_text?: string
          policy_version?: number
          restaurant_id: string
          test_days?: number[] | null
          test_mode?: boolean
          updated_at?: string
          value_amount?: number
          value_type?: string
        }
        Update: {
          apply_environments?: string[] | null
          apply_min_group_size?: number | null
          apply_peak_hours_only?: boolean
          apply_specific_dates?: string[] | null
          apply_weekends_only?: boolean
          created_at?: string
          free_cancellation_hours?: number
          id?: string
          is_enabled?: boolean
          policy_text?: string
          policy_version?: number
          restaurant_id?: string
          test_days?: number[] | null
          test_mode?: boolean
          updated_at?: string
          value_amount?: number
          value_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "guarantee_policies_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      guarantee_transactions: {
        Row: {
          amount_cents: number
          capture_reason: string | null
          captured_at: string | null
          created_at: string
          currency: string
          hold_at: string | null
          id: string
          release_reason: string | null
          released_at: string | null
          reservation_id: string
          restaurant_id: string
          status: string
          stripe_payment_intent_id: string | null
          updated_at: string
          voided_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          capture_reason?: string | null
          captured_at?: string | null
          created_at?: string
          currency?: string
          hold_at?: string | null
          id?: string
          release_reason?: string | null
          released_at?: string | null
          reservation_id: string
          restaurant_id: string
          status?: string
          stripe_payment_intent_id?: string | null
          updated_at?: string
          voided_at?: string | null
        }
        Update: {
          amount_cents?: number
          capture_reason?: string | null
          captured_at?: string | null
          created_at?: string
          currency?: string
          hold_at?: string | null
          id?: string
          release_reason?: string | null
          released_at?: string | null
          reservation_id?: string
          restaurant_id?: string
          status?: string
          stripe_payment_intent_id?: string | null
          updated_at?: string
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guarantee_transactions_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guarantee_transactions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_sources: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      notification_channels: {
        Row: {
          created_at: string
          email_enabled: boolean
          event_type: string
          id: string
          mode: string
          reminder_hours: number
          restaurant_id: string
          updated_at: string
          whatsapp_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_enabled?: boolean
          event_type: string
          id?: string
          mode?: string
          reminder_hours?: number
          restaurant_id: string
          updated_at?: string
          whatsapp_enabled?: boolean
        }
        Update: {
          created_at?: string
          email_enabled?: boolean
          event_type?: string
          id?: string
          mode?: string
          reminder_hours?: number
          restaurant_id?: string
          updated_at?: string
          whatsapp_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "notification_channels_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          message: string | null
          read: boolean
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          read?: boolean
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      onboarding_reminders: {
        Row: {
          created_at: string
          email_sent_to: string
          id: string
          onboarding_stage: string
          reminder_step: number
          sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_sent_to: string
          id?: string
          onboarding_stage?: string
          reminder_step: number
          sent_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email_sent_to?: string
          id?: string
          onboarding_stage?: string
          reminder_step?: number
          sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      onboarding_sessions: {
        Row: {
          config_draft: NonNullable<Json>
          created_at: string
          current_step: number
          establishment_id: string
          id: string
          messages: NonNullable<Json>
          status: string
          tools_called: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          config_draft?: NonNullable<Json>
          created_at?: string
          current_step?: number
          establishment_id: string
          id?: string
          messages?: NonNullable<Json>
          status?: string
          tools_called?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          config_draft?: NonNullable<Json>
          created_at?: string
          current_step?: number
          establishment_id?: string
          id?: string
          messages?: NonNullable<Json>
          status?: string
          tools_called?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_sessions_establishment_id_fkey"
            columns: ["establishment_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          billing_interval: string
          created_at: string
          currency: string
          description: string
          id: string
          is_active: boolean
          is_default: boolean
          metadata: NonNullable<Json>
          name: string
          price_cents: number
          slug: string
          sort_order: number
          stripe_price_id: string | null
          stripe_product_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_interval?: string
          created_at?: string
          currency?: string
          description?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          metadata?: NonNullable<Json>
          name: string
          price_cents?: number
          slug: string
          sort_order?: number
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          updated_at?: string
        }
        Update: {
          billing_interval?: string
          created_at?: string
          currency?: string
          description?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          metadata?: NonNullable<Json>
          name?: string
          price_cents?: number
          slug?: string
          sort_order?: number
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          deletion_reason: string | null
          email: string | null
          id: string
          name: string
          phone: string | null
          picture: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          deletion_reason?: string | null
          email?: string | null
          id: string
          name: string
          phone?: string | null
          picture?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          deletion_reason?: string | null
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
          picture?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      reservation_audit_logs: {
        Row: {
          action: string
          changed_by: string
          changes: NonNullable<Json>
          created_at: string
          id: string
          reservation_id: string
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_by: string
          changes?: NonNullable<Json>
          created_at?: string
          id?: string
          reservation_id: string
          restaurant_id: string
        }
        Update: {
          action?: string
          changed_by?: string
          changes?: NonNullable<Json>
          created_at?: string
          id?: string
          reservation_id?: string
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservation_audit_logs_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_audit_logs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      reservations: {
        Row: {
          checked_in_at: string | null
          created_at: string
          date: string
          guest_email: string
          guest_name: string
          guest_phone: string
          id: string
          notes: string | null
          people_count: number
          preferred_environment_id: string | null
          restaurant_id: string
          source: Database["public"]["Enums"]["reservation_source"]
          source_details: string | null
          status: Database["public"]["Enums"]["reservation_status"]
          table_id: string | null
          time_slot: string
          user_id: string | null
          waitlist_entry_id: string | null
        }
        ComputedFields: never
        Insert: {
          checked_in_at?: string | null
          created_at?: string
          date: string
          guest_email?: string
          guest_name: string
          guest_phone?: string
          id?: string
          notes?: string | null
          people_count: number
          preferred_environment_id?: string | null
          restaurant_id: string
          source?: Database["public"]["Enums"]["reservation_source"]
          source_details?: string | null
          status?: Database["public"]["Enums"]["reservation_status"]
          table_id?: string | null
          time_slot: string
          user_id?: string | null
          waitlist_entry_id?: string | null
        }
        Update: {
          checked_in_at?: string | null
          created_at?: string
          date?: string
          guest_email?: string
          guest_name?: string
          guest_phone?: string
          id?: string
          notes?: string | null
          people_count?: number
          preferred_environment_id?: string | null
          restaurant_id?: string
          source?: Database["public"]["Enums"]["reservation_source"]
          source_details?: string | null
          status?: Database["public"]["Enums"]["reservation_status"]
          table_id?: string | null
          time_slot?: string
          user_id?: string | null
          waitlist_entry_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reservations_preferred_environment_id_fkey"
            columns: ["preferred_environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_waitlist_entry_id_fkey"
            columns: ["waitlist_entry_id"]
            isOneToOne: false
            referencedRelation: "waitlist_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_addons: {
        Row: {
          activated_at: string
          addon_id: string
          cancel_at_period_end: boolean
          cancelled_at: string | null
          created_at: string
          current_period_end: string | null
          id: string
          restaurant_id: string
          status: Database["public"]["Enums"]["addon_status"]
          stripe_subscription_id: string | null
          trial_end: string | null
          trial_start: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string
          addon_id: string
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          id?: string
          restaurant_id: string
          status?: Database["public"]["Enums"]["addon_status"]
          stripe_subscription_id?: string | null
          trial_end?: string | null
          trial_start?: string | null
          updated_at?: string
        }
        Update: {
          activated_at?: string
          addon_id?: string
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          id?: string
          restaurant_id?: string
          status?: Database["public"]["Enums"]["addon_status"]
          stripe_subscription_id?: string | null
          trial_end?: string | null
          trial_start?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_addons_addon_id_fkey"
            columns: ["addon_id"]
            isOneToOne: false
            referencedRelation: "addon_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_addons_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_payment_accounts: {
        Row: {
          charges_enabled: boolean
          created_at: string
          details_submitted: boolean
          restaurant_id: string
          stripe_account_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          charges_enabled?: boolean
          created_at?: string
          details_submitted?: boolean
          restaurant_id: string
          stripe_account_id: string
          updated_at?: string
        }
        Update: {
          charges_enabled?: boolean
          created_at?: string
          details_submitted?: boolean
          restaurant_id?: string
          stripe_account_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_payment_accounts_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurants: {
        Row: {
          auto_confirm_reservations: boolean
          cancellation_hours: number
          cancellation_message: string | null
          confirmation_message: string | null
          created_at: string
          description: string
          environment_required: boolean
          founder_marked_at: string | null
          founder_marked_by: string | null
          id: string
          images: string[] | null
          is_founder: boolean
          large_group_threshold: number | null
          lead_source_id: string | null
          location: string
          max_capacity_per_slot: number | null
          max_people_per_reservation: number | null
          name: string
          no_show_tolerance_minutes: number
          operating_days: NonNullable<Json>
          owner_user_id: string
          phone: string
          slug: string | null
          status: Database["public"]["Enums"]["restaurant_status"]
          table_duration_minutes: number
          updated_at: string
          waitlist_enabled: boolean
          waitlist_priority_mode: string
        }
        ComputedFields: never
        Insert: {
          auto_confirm_reservations?: boolean
          cancellation_hours?: number
          cancellation_message?: string | null
          confirmation_message?: string | null
          created_at?: string
          description?: string
          environment_required?: boolean
          founder_marked_at?: string | null
          founder_marked_by?: string | null
          id?: string
          images?: string[] | null
          is_founder?: boolean
          large_group_threshold?: number | null
          lead_source_id?: string | null
          location?: string
          max_capacity_per_slot?: number | null
          max_people_per_reservation?: number | null
          name: string
          no_show_tolerance_minutes?: number
          operating_days?: NonNullable<Json>
          owner_user_id: string
          phone?: string
          slug?: string | null
          status?: Database["public"]["Enums"]["restaurant_status"]
          table_duration_minutes?: number
          updated_at?: string
          waitlist_enabled?: boolean
          waitlist_priority_mode?: string
        }
        Update: {
          auto_confirm_reservations?: boolean
          cancellation_hours?: number
          cancellation_message?: string | null
          confirmation_message?: string | null
          created_at?: string
          description?: string
          environment_required?: boolean
          founder_marked_at?: string | null
          founder_marked_by?: string | null
          id?: string
          images?: string[] | null
          is_founder?: boolean
          large_group_threshold?: number | null
          lead_source_id?: string | null
          location?: string
          max_capacity_per_slot?: number | null
          max_people_per_reservation?: number | null
          name?: string
          no_show_tolerance_minutes?: number
          operating_days?: NonNullable<Json>
          owner_user_id?: string
          phone?: string
          slug?: string | null
          status?: Database["public"]["Enums"]["restaurant_status"]
          table_duration_minutes?: number
          updated_at?: string
          waitlist_enabled?: boolean
          waitlist_priority_mode?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurants_lead_source_id_fkey"
            columns: ["lead_source_id"]
            isOneToOne: false
            referencedRelation: "lead_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          rating: number
          reservation_id: string
          restaurant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          rating: number
          reservation_id: string
          restaurant_id: string
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          rating?: number
          reservation_id?: string
          restaurant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: true
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_reminders: {
        Row: {
          confirmation_token: string | null
          created_at: string
          id: string
          reminder_type: string
          reservation_id: string
          responded_at: string | null
          response: string | null
          response_channel: string | null
          restaurant_id: string
          scheduled_at: string
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          confirmation_token?: string | null
          created_at?: string
          id?: string
          reminder_type: string
          reservation_id: string
          responded_at?: string | null
          response?: string | null
          response_channel?: string | null
          restaurant_id: string
          scheduled_at: string
          sent_at?: string | null
          status?: string
        }
        Update: {
          confirmation_token?: string | null
          created_at?: string
          id?: string
          reminder_type?: string
          reservation_id?: string
          responded_at?: string | null
          response?: string | null
          response_channel?: string | null
          restaurant_id?: string
          scheduled_at?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_reminders_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_reminders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          base_price_cents: number
          cancelled_at: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          restaurant_id: string
          status: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          trial_end: string
          trial_start: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_price_cents?: number
          cancelled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          restaurant_id: string
          status?: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string
          trial_start?: string
          updated_at?: string
        }
        Update: {
          base_price_cents?: number
          cancelled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          restaurant_id?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string
          trial_start?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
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
        ComputedFields: never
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
      tables: {
        Row: {
          capacity: number
          created_at: string
          environment_id: string | null
          id: string
          is_available: boolean
          min_capacity: number | null
          restaurant_id: string
          table_number: string
        }
        ComputedFields: never
        Insert: {
          capacity: number
          created_at?: string
          environment_id?: string | null
          id?: string
          is_available?: boolean
          min_capacity?: number | null
          restaurant_id: string
          table_number: string
        }
        Update: {
          capacity?: number
          created_at?: string
          environment_id?: string | null
          id?: string
          is_available?: boolean
          min_capacity?: number | null
          restaurant_id?: string
          table_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "tables_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tables_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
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
      waitlist_entries: {
        Row: {
          assigned_table_id: string | null
          called_at: string | null
          cancelled_at: string | null
          created_at: string
          guest_email: string
          guest_name: string
          guest_phone: string
          id: string
          joined_at: string
          left_at: string | null
          notes: string | null
          people_count: number
          preferred_environment_id: string | null
          priority_mode: string
          public_token: string
          reservation_id: string | null
          restaurant_id: string
          seated_at: string | null
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_table_id?: string | null
          called_at?: string | null
          cancelled_at?: string | null
          created_at?: string
          guest_email?: string
          guest_name: string
          guest_phone?: string
          id?: string
          joined_at?: string
          left_at?: string | null
          notes?: string | null
          people_count: number
          preferred_environment_id?: string | null
          priority_mode?: string
          public_token?: string
          reservation_id?: string | null
          restaurant_id: string
          seated_at?: string | null
          status?: string
          user_id?: string | null
        }
        Update: {
          assigned_table_id?: string | null
          called_at?: string | null
          cancelled_at?: string | null
          created_at?: string
          guest_email?: string
          guest_name?: string
          guest_phone?: string
          id?: string
          joined_at?: string
          left_at?: string | null
          notes?: string | null
          people_count?: number
          preferred_environment_id?: string | null
          priority_mode?: string
          public_token?: string
          reservation_id?: string | null
          restaurant_id?: string
          seated_at?: string | null
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_entries_assigned_table_id_fkey"
            columns: ["assigned_table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_entries_preferred_environment_id_fkey"
            columns: ["preferred_environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_entries_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_entries_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      waitlist_match_logs: {
        Row: {
          algorithm_used: string | null
          created_at: string
          environment_id: string | null
          id: string
          override_reason: string | null
          rank: number
          reason: string | null
          restaurant_id: string
          score: number
          table_id: string | null
          waitlist_entry_id: string
          was_accepted: boolean | null
        }
        ComputedFields: never
        Insert: {
          algorithm_used?: string | null
          created_at?: string
          environment_id?: string | null
          id?: string
          override_reason?: string | null
          rank?: number
          reason?: string | null
          restaurant_id: string
          score?: number
          table_id?: string | null
          waitlist_entry_id: string
          was_accepted?: boolean | null
        }
        Update: {
          algorithm_used?: string | null
          created_at?: string
          environment_id?: string | null
          id?: string
          override_reason?: string | null
          rank?: number
          reason?: string | null
          restaurant_id?: string
          score?: number
          table_id?: string | null
          waitlist_entry_id?: string
          was_accepted?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_match_logs_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_match_logs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_match_logs_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_match_logs_waitlist_entry_id_fkey"
            columns: ["waitlist_entry_id"]
            isOneToOne: false
            referencedRelation: "waitlist_entries"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_guest_reservations: {
        Args: { _user_email: string; _user_id: string }
        Returns: undefined
      }
      create_reservation_safe: {
        Args: {
          _date: string
          _guest_email: string
          _guest_name: string
          _guest_phone: string
          _notes: string
          _people_count: number
          _preferred_env_id: string
          _restaurant_id: string
          _source: string
          _table_id: string
          _time_slot: string
          _user_id: string
        }
        Returns: Json
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      get_auth_email: { Args: Record<PropertyKey, never>; Returns: string }
      get_experience_booked_count: {
        Args: { _date: string; _experience_id: string }
        Returns: number
      }
      get_restaurant_reservation_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          reservation_count: number
          restaurant_id: string
        }[]
      }
      get_slot_occupancy: {
        Args: { _date: string; _restaurant_id: string }
        Returns: {
          people_count: number
          preferred_environment_id: string
          slot_end_minutes: number
          slot_start_minutes: number
          table_id: string
          time_slot: string
        }[]
      }
      get_waitlist_status_by_token: {
        Args: { _public_token: string }
        Returns: {
          called_at: string
          cancelled_at: string
          entry_id: string
          estimated_wait_minutes: number
          guest_name: string
          joined_at: string
          people_count: number
          position: number
          preferred_environment_name: string
          restaurant_name: string
          restaurant_slug: string
          seated_at: string
          status: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      html_escape: { Args: { _v: string }; Returns: string }
      is_admin_of_restaurant: {
        Args: { _restaurant_id: string }
        Returns: boolean
      }
      is_restaurant_owner: {
        Args: { _restaurant_id: string }
        Returns: boolean
      }
      is_superadmin: { Args: Record<PropertyKey, never>; Returns: boolean }
      leave_waitlist_by_token: {
        Args: { p_token: string }
        Returns: {
          message: string
          success: boolean
        }[]
      }
      log_config_change: {
        Args: {
          p_establishment_id: string
          p_field_path: string
          p_session_id: string
          p_source?: string
          p_value_after: Json
          p_value_before: Json
        }
        Returns: undefined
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
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      suggest_waitlist_match: {
        Args: { _limit?: number; _table_id: string }
        Returns: {
          guest_name: string
          match_reason: string
          people_count: number
          score: number
          wait_minutes: number
          waitlist_entry_id: string
        }[]
      }
      suggest_waitlist_match_by_environment: {
        Args: { _environment_id: string; _limit?: number }
        Returns: {
          guest_name: string
          match_reason: string
          people_count: number
          prefers_this_environment: boolean
          score: number
          wait_minutes: number
          waitlist_entry_id: string
        }[]
      }
      trigger_daily_briefing: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
    }
    Enums: {
      addon_status: "trial" | "active" | "cancelled"
      app_role: "client" | "admin" | "superadmin"
      reservation_source: "online" | "manual" | "waitlist"
      reservation_status:
        | "pending"
        | "confirmed"
        | "cancelled"
        | "no_show"
        | "checked_in"
      restaurant_status: "pending" | "approved" | "rejected" | "suspended"
      subscription_status: "trial" | "active" | "expired" | "cancelled"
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
      addon_status: ["trial", "active", "cancelled"],
      app_role: ["client", "admin", "superadmin"],
      reservation_source: ["online", "manual", "waitlist"],
      reservation_status: [
        "pending",
        "confirmed",
        "cancelled",
        "no_show",
        "checked_in",
      ],
      restaurant_status: ["pending", "approved", "rejected", "suspended"],
      subscription_status: ["trial", "active", "expired", "cancelled"],
    },
  },
} as const
