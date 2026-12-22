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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_copilot_conversations: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_copilot_messages: {
        Row: {
          citations: NonNullable<Json>
          confidence: string | null
          content: string
          conversation_id: string
          created_at: string
          id: string
          latency_ms: number | null
          model: string | null
          proposed_actions: NonNullable<Json>
          role: string
          tool_trace: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          citations?: NonNullable<Json>
          confidence?: string | null
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          latency_ms?: number | null
          model?: string | null
          proposed_actions?: NonNullable<Json>
          role: string
          tool_trace?: NonNullable<Json>
          user_id: string
        }
        Update: {
          citations?: NonNullable<Json>
          confidence?: string | null
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          latency_ms?: number | null
          model?: string | null
          proposed_actions?: NonNullable<Json>
          role?: string
          tool_trace?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_copilot_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "admin_copilot_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_activity: {
        Row: {
          agent_key: string
          candidate_match_id: string | null
          created_at: string
          id: string
          link_path: string | null
          occurred_at: string
          organization_id: string
          outcome: string
          position_id: string | null
          reason: string | null
          sentence: string
        }
        ComputedFields: never
        Insert: {
          agent_key: string
          candidate_match_id?: string | null
          created_at?: string
          id?: string
          link_path?: string | null
          occurred_at?: string
          organization_id: string
          outcome: string
          position_id?: string | null
          reason?: string | null
          sentence: string
        }
        Update: {
          agent_key?: string
          candidate_match_id?: string | null
          created_at?: string
          id?: string
          link_path?: string | null
          occurred_at?: string
          organization_id?: string
          outcome?: string
          position_id?: string | null
          reason?: string | null
          sentence?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_activity_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_activity_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_activity_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_activity_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_activity_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_activity_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "agent_activity_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "agent_activity_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "agent_activity_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "agent_activity_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "agent_activity_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_activity_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_activity_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "agent_activity_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "agent_activity_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_activity_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_activity_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_activity_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      agent_settings: {
        Row: {
          agent_key: string
          created_at: string
          enabled: boolean
          id: string
          last_action_at: string | null
          last_action_summary: string | null
          organization_id: string
          paused_at: string | null
          paused_by: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          agent_key: string
          created_at?: string
          enabled?: boolean
          id?: string
          last_action_at?: string | null
          last_action_summary?: string | null
          organization_id: string
          paused_at?: string | null
          paused_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          agent_key?: string
          created_at?: string
          enabled?: boolean
          id?: string
          last_action_at?: string | null
          last_action_summary?: string | null
          organization_id?: string
          paused_at?: string | null
          paused_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      anonymous_intake_drafts: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          last_step: number
          payload: NonNullable<Json>
          resume_email: string | null
          resume_email_sent_at: string | null
          submitted_at: string | null
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          last_step?: number
          payload?: NonNullable<Json>
          resume_email?: string | null
          resume_email_sent_at?: string | null
          submitted_at?: string | null
          token_hash: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          last_step?: number
          payload?: NonNullable<Json>
          resume_email?: string | null
          resume_email_sent_at?: string | null
          submitted_at?: string | null
          token_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      application_answer_history: {
        Row: {
          answer: Json | null
          answer_changed: boolean
          answered_at: string | null
          answered_by: string
          application_id: string
          entered_by_user_id: string | null
          id: string
          question: string | null
          question_id: string
          replaced_at: string
          replaced_by: string
          source_note: string | null
        }
        ComputedFields: never
        Insert: {
          answer?: Json | null
          answer_changed?: boolean
          answered_at?: string | null
          answered_by: string
          application_id: string
          entered_by_user_id?: string | null
          id?: string
          question?: string | null
          question_id: string
          replaced_at?: string
          replaced_by: string
          source_note?: string | null
        }
        Update: {
          answer?: Json | null
          answer_changed?: boolean
          answered_at?: string | null
          answered_by?: string
          application_id?: string
          entered_by_user_id?: string | null
          id?: string
          question?: string | null
          question_id?: string
          replaced_at?: string
          replaced_by?: string
          source_note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "application_answer_history_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_answer_history_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
        ]
      }
      application_answers: {
        Row: {
          answer: NonNullable<Json>
          answered_by: string
          application_id: string
          candidate_confirmed_at: string | null
          created_at: string
          entered_by_user_id: string | null
          id: string
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          question_id: string
          source_note: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer: NonNullable<Json>
          answered_by?: string
          application_id: string
          candidate_confirmed_at?: string | null
          created_at?: string
          entered_by_user_id?: string | null
          id?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          question_id: string
          source_note?: string | null
          updated_at?: string
        }
        Update: {
          answer?: NonNullable<Json>
          answered_by?: string
          application_id?: string
          candidate_confirmed_at?: string | null
          created_at?: string
          entered_by_user_id?: string | null
          id?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          question_id?: string
          source_note?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_answers_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_answers_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
          {
            foreignKeyName: "application_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "screening_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      applications: {
        Row: {
          accommodation_request: string | null
          applied_at: string
          candidate_profile_id: string
          closure_notified_at: string | null
          completion_seconds: number | null
          confirmation_email_attempt_count: number
          confirmation_email_error_code: string | null
          confirmation_email_error_message: string | null
          confirmation_email_last_attempt_at: string | null
          confirmation_email_sent_at: string | null
          confirmation_email_status: string
          consent: NonNullable<Json>
          cover_letter: string | null
          created_at: string
          created_by_audit: boolean | null
          cv_file_id: string | null
          expires_at: string | null
          id: string
          is_test_record: boolean
          last_candidate_edit_at: string | null
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          outreach_replied_at: string | null
          outreach_sent_at: string | null
          portfolio_url: string | null
          position_id: string
          question_version: number
          screening_invite_error_code: string | null
          screening_invite_sent_at: string | null
          screening_invite_status: string | null
          source: string | null
          source_campaign: string | null
          source_channel: string | null
          source_cost_cents: number | null
          source_kind: Database["public"]["Enums"]["source_kind"] | null
          status: Database["public"]["Enums"]["application_status"]
          test_run_id: string | null
          updated_at: string
          withdrawn_at: string | null
        }
        ComputedFields: never
        Insert: {
          accommodation_request?: string | null
          applied_at?: string
          candidate_profile_id: string
          closure_notified_at?: string | null
          completion_seconds?: number | null
          confirmation_email_attempt_count?: number
          confirmation_email_error_code?: string | null
          confirmation_email_error_message?: string | null
          confirmation_email_last_attempt_at?: string | null
          confirmation_email_sent_at?: string | null
          confirmation_email_status?: string
          consent?: NonNullable<Json>
          cover_letter?: string | null
          created_at?: string
          created_by_audit?: boolean | null
          cv_file_id?: string | null
          expires_at?: string | null
          id?: string
          is_test_record?: boolean
          last_candidate_edit_at?: string | null
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          outreach_replied_at?: string | null
          outreach_sent_at?: string | null
          portfolio_url?: string | null
          position_id: string
          question_version?: number
          screening_invite_error_code?: string | null
          screening_invite_sent_at?: string | null
          screening_invite_status?: string | null
          source?: string | null
          source_campaign?: string | null
          source_channel?: string | null
          source_cost_cents?: number | null
          source_kind?: Database["public"]["Enums"]["source_kind"] | null
          status?: Database["public"]["Enums"]["application_status"]
          test_run_id?: string | null
          updated_at?: string
          withdrawn_at?: string | null
        }
        Update: {
          accommodation_request?: string | null
          applied_at?: string
          candidate_profile_id?: string
          closure_notified_at?: string | null
          completion_seconds?: number | null
          confirmation_email_attempt_count?: number
          confirmation_email_error_code?: string | null
          confirmation_email_error_message?: string | null
          confirmation_email_last_attempt_at?: string | null
          confirmation_email_sent_at?: string | null
          confirmation_email_status?: string
          consent?: NonNullable<Json>
          cover_letter?: string | null
          created_at?: string
          created_by_audit?: boolean | null
          cv_file_id?: string | null
          expires_at?: string | null
          id?: string
          is_test_record?: boolean
          last_candidate_edit_at?: string | null
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          outreach_replied_at?: string | null
          outreach_sent_at?: string | null
          portfolio_url?: string | null
          position_id?: string
          question_version?: number
          screening_invite_error_code?: string | null
          screening_invite_sent_at?: string | null
          screening_invite_status?: string | null
          source?: string | null
          source_campaign?: string | null
          source_channel?: string | null
          source_cost_cents?: number | null
          source_kind?: Database["public"]["Enums"]["source_kind"] | null
          status?: Database["public"]["Enums"]["application_status"]
          test_run_id?: string | null
          updated_at?: string
          withdrawn_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "applications_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_cv_file_id_fkey"
            columns: ["cv_file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "applications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      assistant_audit_events: {
        Row: {
          action_id: string | null
          content_preview: string | null
          conversation_id: string | null
          created_at: string
          event_type: string
          id: string
          message_id: string | null
          organization_id: string | null
          payload: NonNullable<Json>
          surface: string
          tool_name: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_id?: string | null
          content_preview?: string | null
          conversation_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          message_id?: string | null
          organization_id?: string | null
          payload?: NonNullable<Json>
          surface: string
          tool_name?: string | null
          user_id: string
        }
        Update: {
          action_id?: string | null
          content_preview?: string | null
          conversation_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          message_id?: string | null
          organization_id?: string | null
          payload?: NonNullable<Json>
          surface?: string
          tool_name?: string | null
          user_id?: string
        }
        Relationships: []
      }
      assistant_conversations: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          organization_id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          organization_id: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          organization_id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_conversations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assistant_conversations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assistant_conversations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      assistant_messages: {
        Row: {
          citations: NonNullable<Json>
          confidence: string | null
          content: string
          conversation_id: string
          created_at: string
          id: string
          latency_ms: number | null
          model: string | null
          organization_id: string
          proposed_actions: NonNullable<Json>
          role: string
          tool_trace: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          citations?: NonNullable<Json>
          confidence?: string | null
          content?: string
          conversation_id: string
          created_at?: string
          id?: string
          latency_ms?: number | null
          model?: string | null
          organization_id: string
          proposed_actions?: NonNullable<Json>
          role: string
          tool_trace?: NonNullable<Json>
          user_id: string
        }
        Update: {
          citations?: NonNullable<Json>
          confidence?: string | null
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          latency_ms?: number | null
          model?: string | null
          organization_id?: string
          proposed_actions?: NonNullable<Json>
          role?: string
          tool_trace?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "assistant_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assistant_messages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assistant_messages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assistant_messages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      audit_events: {
        Row: {
          action: string
          actor_user_id: string | null
          after_state: Json | null
          before_state: Json | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          organization_id: string | null
          trace_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          organization_id?: string | null
          trace_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          organization_id?: string | null
          trace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      authz_test_reports: {
        Row: {
          created_at: string
          id: string
          line: string
          ordinal: number
          suite: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          line: string
          ordinal: number
          suite: string
        }
        Update: {
          created_at?: string
          id?: string
          line?: string
          ordinal?: number
          suite?: string
        }
        Relationships: []
      }
      booking_sessions: {
        Row: {
          additional_context: string | null
          attio: NonNullable<Json>
          attio_error: string | null
          attio_synced_at: string | null
          attribution: NonNullable<Json>
          calendly_event_uri: string | null
          calendly_invitee_uri: string | null
          cancel_url: string | null
          cancelled_at: string | null
          company_domain: string | null
          company_name: string | null
          company_size: string | null
          company_website: string | null
          created_at: string
          current_process: string | null
          email: string
          first_name: string
          graph_error: string | null
          graph_event_id: string | null
          graph_synced_at: string | null
          heard_about: string | null
          hiring_challenge: string | null
          hiring_timeline: string | null
          hiring_volume: string | null
          host_email: string | null
          host_name: string | null
          id: string
          job_title: string | null
          join_url: string | null
          last_name: string
          meeting_type: string
          open_roles: string | null
          phone: string | null
          qualification_score: number | null
          reminder_sent_at: string | null
          reschedule_url: string | null
          roles_hiring: string | null
          scheduled_at: string | null
          scheduled_end: string | null
          scheduled_start: string | null
          status: string
          timezone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          additional_context?: string | null
          attio?: NonNullable<Json>
          attio_error?: string | null
          attio_synced_at?: string | null
          attribution?: NonNullable<Json>
          calendly_event_uri?: string | null
          calendly_invitee_uri?: string | null
          cancel_url?: string | null
          cancelled_at?: string | null
          company_domain?: string | null
          company_name?: string | null
          company_size?: string | null
          company_website?: string | null
          created_at?: string
          current_process?: string | null
          email: string
          first_name: string
          graph_error?: string | null
          graph_event_id?: string | null
          graph_synced_at?: string | null
          heard_about?: string | null
          hiring_challenge?: string | null
          hiring_timeline?: string | null
          hiring_volume?: string | null
          host_email?: string | null
          host_name?: string | null
          id?: string
          job_title?: string | null
          join_url?: string | null
          last_name: string
          meeting_type?: string
          open_roles?: string | null
          phone?: string | null
          qualification_score?: number | null
          reminder_sent_at?: string | null
          reschedule_url?: string | null
          roles_hiring?: string | null
          scheduled_at?: string | null
          scheduled_end?: string | null
          scheduled_start?: string | null
          status?: string
          timezone?: string | null
          updated_at?: string
        }
        Update: {
          additional_context?: string | null
          attio?: NonNullable<Json>
          attio_error?: string | null
          attio_synced_at?: string | null
          attribution?: NonNullable<Json>
          calendly_event_uri?: string | null
          calendly_invitee_uri?: string | null
          cancel_url?: string | null
          cancelled_at?: string | null
          company_domain?: string | null
          company_name?: string | null
          company_size?: string | null
          company_website?: string | null
          created_at?: string
          current_process?: string | null
          email?: string
          first_name?: string
          graph_error?: string | null
          graph_event_id?: string | null
          graph_synced_at?: string | null
          heard_about?: string | null
          hiring_challenge?: string | null
          hiring_timeline?: string | null
          hiring_volume?: string | null
          host_email?: string | null
          host_name?: string | null
          id?: string
          job_title?: string | null
          join_url?: string | null
          last_name?: string
          meeting_type?: string
          open_roles?: string | null
          phone?: string | null
          qualification_score?: number | null
          reminder_sent_at?: string | null
          reschedule_url?: string | null
          roles_hiring?: string | null
          scheduled_at?: string | null
          scheduled_end?: string | null
          scheduled_start?: string | null
          status?: string
          timezone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      bulk_action_plans: {
        Row: {
          actor_user_id: string
          created_at: string
          executed_at: string | null
          expires_at: string
          id: string
          kind: string
          params: NonNullable<Json>
          result: Json | null
          rows: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_user_id: string
          created_at?: string
          executed_at?: string | null
          expires_at?: string
          id?: string
          kind: string
          params?: NonNullable<Json>
          result?: Json | null
          rows?: NonNullable<Json>
        }
        Update: {
          actor_user_id?: string
          created_at?: string
          executed_at?: string | null
          expires_at?: string
          id?: string
          kind?: string
          params?: NonNullable<Json>
          result?: Json | null
          rows?: NonNullable<Json>
        }
        Relationships: []
      }
      business_rules_audit: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          id: string
          key: string
          new_value: Json | null
          note: string | null
          previous_value: Json | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          id?: string
          key: string
          new_value?: Json | null
          note?: string | null
          previous_value?: Json | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          id?: string
          key?: string
          new_value?: Json | null
          note?: string | null
          previous_value?: Json | null
        }
        Relationships: []
      }
      business_rules_overrides: {
        Row: {
          created_at: string
          key: string
          notes: string | null
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          created_at?: string
          key?: string
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      calendly_webhook_events: {
        Row: {
          booking_session_id: string | null
          event_type: string
          id: string
          payload: NonNullable<Json>
          received_at: string
        }
        ComputedFields: never
        Insert: {
          booking_session_id?: string | null
          event_type: string
          id: string
          payload?: NonNullable<Json>
          received_at?: string
        }
        Update: {
          booking_session_id?: string | null
          event_type?: string
          id?: string
          payload?: NonNullable<Json>
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendly_webhook_events_booking_session_id_fkey"
            columns: ["booking_session_id"]
            isOneToOne: false
            referencedRelation: "booking_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_evidence: {
        Row: {
          candidate_match_id: string
          candidate_profile_id: string
          created_at: string
          cv_file_id: string | null
          engine_version: string
          extracted: NonNullable<Json>
          id: string
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          raw_text_sample: string | null
          screening_normalized: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          candidate_match_id: string
          candidate_profile_id: string
          created_at?: string
          cv_file_id?: string | null
          engine_version: string
          extracted?: NonNullable<Json>
          id?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          raw_text_sample?: string | null
          screening_normalized?: NonNullable<Json>
        }
        Update: {
          candidate_match_id?: string
          candidate_profile_id?: string
          created_at?: string
          cv_file_id?: string | null
          engine_version?: string
          extracted?: NonNullable<Json>
          id?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          raw_text_sample?: string | null
          screening_normalized?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "candidate_evidence_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "candidate_evidence_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_evidence_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_evidence_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_evidence_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_evidence_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_cv_file_id_fkey"
            columns: ["cv_file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_evidence_items: {
        Row: {
          candidate_evidence_id: string
          candidate_match_id: string
          confidence: number
          created_at: string
          engine_version: string
          id: string
          integrity_ok: boolean
          last_reviewed_at: string | null
          match_type: string
          model_version: string | null
          normalized_meaning: string
          organization_id: string
          result: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_note: string | null
          reviewer_status: string
          rubric_criterion_key: string
          rubric_dimension_key: string
          source_kind: string | null
          source_location: NonNullable<Json>
          source_passage: string
          source_ref: string | null
          supporting_role: string | null
          updated_at: string
          validation_need: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_evidence_id: string
          candidate_match_id: string
          confidence: number
          created_at?: string
          engine_version: string
          id?: string
          integrity_ok?: boolean
          last_reviewed_at?: string | null
          match_type: string
          model_version?: string | null
          normalized_meaning: string
          organization_id: string
          result?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_note?: string | null
          reviewer_status?: string
          rubric_criterion_key: string
          rubric_dimension_key: string
          source_kind?: string | null
          source_location?: NonNullable<Json>
          source_passage: string
          source_ref?: string | null
          supporting_role?: string | null
          updated_at?: string
          validation_need?: string | null
        }
        Update: {
          candidate_evidence_id?: string
          candidate_match_id?: string
          confidence?: number
          created_at?: string
          engine_version?: string
          id?: string
          integrity_ok?: boolean
          last_reviewed_at?: string | null
          match_type?: string
          model_version?: string | null
          normalized_meaning?: string
          organization_id?: string
          result?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_note?: string | null
          reviewer_status?: string
          rubric_criterion_key?: string
          rubric_dimension_key?: string
          source_kind?: string | null
          source_location?: NonNullable<Json>
          source_passage?: string
          source_ref?: string | null
          supporting_role?: string | null
          updated_at?: string
          validation_need?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_evidence_items_candidate_evidence_id_fkey"
            columns: ["candidate_evidence_id"]
            isOneToOne: false
            referencedRelation: "candidate_evidence"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      candidate_info_requests: {
        Row: {
          application_id: string
          candidate_profile_id: string
          created_at: string
          due_at: string | null
          id: string
          organization_id: string | null
          prompt: string
          requested_by: string | null
          responded_at: string | null
          response: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          candidate_profile_id: string
          created_at?: string
          due_at?: string | null
          id?: string
          organization_id?: string | null
          prompt: string
          requested_by?: string | null
          responded_at?: string | null
          response?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          application_id?: string
          candidate_profile_id?: string
          created_at?: string
          due_at?: string | null
          id?: string
          organization_id?: string | null
          prompt?: string
          requested_by?: string | null
          responded_at?: string | null
          response?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_info_requests_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_info_requests_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
          {
            foreignKeyName: "candidate_info_requests_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_info_requests_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_info_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_info_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_info_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      candidate_interviewer_assignments: {
        Row: {
          candidate_match_id: string
          created_at: string
          ended_at: string | null
          ended_reason: string | null
          granted_by_user_id: string
          id: string
          interview_id: string | null
          interviewer_user_id: string
          organization_id: string
          position_id: string | null
          stage_label: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_match_id: string
          created_at?: string
          ended_at?: string | null
          ended_reason?: string | null
          granted_by_user_id: string
          id?: string
          interview_id?: string | null
          interviewer_user_id: string
          organization_id: string
          position_id?: string | null
          stage_label?: string | null
        }
        Update: {
          candidate_match_id?: string
          created_at?: string
          ended_at?: string | null
          ended_reason?: string | null
          granted_by_user_id?: string
          id?: string
          interview_id?: string | null
          interviewer_user_id?: string
          organization_id?: string
          position_id?: string | null
          stage_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_interviewer_assignments_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_interviewer_assignments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      candidate_matches: {
        Row: {
          admin_status: Database["public"]["Enums"]["admin_review_status"]
          application_id: string
          approved_score_run_id: string | null
          candidate_profile_id: string
          canonical_state: Database["public"]["Enums"]["canonical_scoring_state"]
          client_decision_due_at: string | null
          client_visibility: Database["public"]["Enums"]["client_visibility"]
          contact_release_reason: string | null
          contact_released_at: string | null
          contact_released_by: string | null
          created_at: string
          created_by_audit: boolean | null
          current_score_run_id: string | null
          current_stage_entered_at: string | null
          delivered_at: string | null
          eligibility_status: Database["public"]["Enums"]["eligibility_status"]
          eligibility_updated_at: string | null
          evidence_confidence: number | null
          expires_at: string | null
          id: string
          integrity_status: Database["public"]["Enums"]["integrity_status"]
          intro_video_added_at: string | null
          intro_video_added_by: string | null
          intro_video_url: string | null
          is_test_record: boolean
          last_processing_trace_id: string | null
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          organization_id: string
          position_id: string
          processing_error_code: string | null
          processing_error_message: string | null
          processing_state: Database["public"]["Enums"]["processing_state"]
          processing_updated_at: string
          recommendation: Database["public"]["Enums"]["recommendation_status"]
          recommendation_reason: string | null
          recommendation_updated_at: string | null
          recruiter_answers_confirmed_at: string | null
          recruiter_answers_confirmed_by: string | null
          rescore_queued_at: string | null
          score_stale: boolean
          score_stale_at: string | null
          score_stale_reasons: string[]
          stage: Database["public"]["Enums"]["match_stage"]
          submitted_to_client_at: string | null
          test_run_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_status?: Database["public"]["Enums"]["admin_review_status"]
          application_id: string
          approved_score_run_id?: string | null
          candidate_profile_id: string
          canonical_state?: Database["public"]["Enums"]["canonical_scoring_state"]
          client_decision_due_at?: string | null
          client_visibility?: Database["public"]["Enums"]["client_visibility"]
          contact_release_reason?: string | null
          contact_released_at?: string | null
          contact_released_by?: string | null
          created_at?: string
          created_by_audit?: boolean | null
          current_score_run_id?: string | null
          current_stage_entered_at?: string | null
          delivered_at?: string | null
          eligibility_status?: Database["public"]["Enums"]["eligibility_status"]
          eligibility_updated_at?: string | null
          evidence_confidence?: number | null
          expires_at?: string | null
          id?: string
          integrity_status?: Database["public"]["Enums"]["integrity_status"]
          intro_video_added_at?: string | null
          intro_video_added_by?: string | null
          intro_video_url?: string | null
          is_test_record?: boolean
          last_processing_trace_id?: string | null
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          organization_id: string
          position_id: string
          processing_error_code?: string | null
          processing_error_message?: string | null
          processing_state?: Database["public"]["Enums"]["processing_state"]
          processing_updated_at?: string
          recommendation?: Database["public"]["Enums"]["recommendation_status"]
          recommendation_reason?: string | null
          recommendation_updated_at?: string | null
          recruiter_answers_confirmed_at?: string | null
          recruiter_answers_confirmed_by?: string | null
          rescore_queued_at?: string | null
          score_stale?: boolean
          score_stale_at?: string | null
          score_stale_reasons?: string[]
          stage?: Database["public"]["Enums"]["match_stage"]
          submitted_to_client_at?: string | null
          test_run_id?: string | null
          updated_at?: string
        }
        Update: {
          admin_status?: Database["public"]["Enums"]["admin_review_status"]
          application_id?: string
          approved_score_run_id?: string | null
          candidate_profile_id?: string
          canonical_state?: Database["public"]["Enums"]["canonical_scoring_state"]
          client_decision_due_at?: string | null
          client_visibility?: Database["public"]["Enums"]["client_visibility"]
          contact_release_reason?: string | null
          contact_released_at?: string | null
          contact_released_by?: string | null
          created_at?: string
          created_by_audit?: boolean | null
          current_score_run_id?: string | null
          current_stage_entered_at?: string | null
          delivered_at?: string | null
          eligibility_status?: Database["public"]["Enums"]["eligibility_status"]
          eligibility_updated_at?: string | null
          evidence_confidence?: number | null
          expires_at?: string | null
          id?: string
          integrity_status?: Database["public"]["Enums"]["integrity_status"]
          intro_video_added_at?: string | null
          intro_video_added_by?: string | null
          intro_video_url?: string | null
          is_test_record?: boolean
          last_processing_trace_id?: string | null
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          organization_id?: string
          position_id?: string
          processing_error_code?: string | null
          processing_error_message?: string | null
          processing_state?: Database["public"]["Enums"]["processing_state"]
          processing_updated_at?: string
          recommendation?: Database["public"]["Enums"]["recommendation_status"]
          recommendation_reason?: string | null
          recommendation_updated_at?: string | null
          recruiter_answers_confirmed_at?: string | null
          recruiter_answers_confirmed_by?: string | null
          rescore_queued_at?: string | null
          score_stale?: boolean
          score_stale_at?: string | null
          score_stale_reasons?: string[]
          stage?: Database["public"]["Enums"]["match_stage"]
          submitted_to_client_at?: string | null
          test_run_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_matches_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
          {
            foreignKeyName: "candidate_matches_approved_score_run_id_fkey"
            columns: ["approved_score_run_id"]
            isOneToOne: false
            referencedRelation: "score_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_approved_score_run_id_fkey"
            columns: ["approved_score_run_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["score_run_id"]
          },
          {
            foreignKeyName: "candidate_matches_approved_score_run_id_fkey"
            columns: ["approved_score_run_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["score_run_id"]
          },
          {
            foreignKeyName: "candidate_matches_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_current_score_run_id_fkey"
            columns: ["current_score_run_id"]
            isOneToOne: false
            referencedRelation: "score_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_current_score_run_id_fkey"
            columns: ["current_score_run_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["score_run_id"]
          },
          {
            foreignKeyName: "candidate_matches_current_score_run_id_fkey"
            columns: ["current_score_run_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["score_run_id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      candidate_notes: {
        Row: {
          author_user_id: string | null
          body: string
          candidate_match_id: string
          client_shareable: boolean
          created_at: string
          edited_at: string | null
          id: string
          note_type: string
          organization_id: string
          revision_group_id: string
          revision_number: number
          revision_of: string | null
          superseded_at: string | null
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          author_user_id?: string | null
          body: string
          candidate_match_id: string
          client_shareable?: boolean
          created_at?: string
          edited_at?: string | null
          id?: string
          note_type?: string
          organization_id: string
          revision_group_id: string
          revision_number?: number
          revision_of?: string | null
          superseded_at?: string | null
          updated_at?: string
          visibility?: string
        }
        Update: {
          author_user_id?: string | null
          body?: string
          candidate_match_id?: string
          client_shareable?: boolean
          created_at?: string
          edited_at?: string | null
          id?: string
          note_type?: string
          organization_id?: string
          revision_group_id?: string
          revision_number?: number
          revision_of?: string | null
          superseded_at?: string | null
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_notes_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_notes_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_notes_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_notes_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_notes_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_notes_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "candidate_notes_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_notes_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_notes_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_notes_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_notes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_notes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_notes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "candidate_notes_revision_of_fkey"
            columns: ["revision_of"]
            isOneToOne: false
            referencedRelation: "candidate_notes"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_profiles: {
        Row: {
          availability: NonNullable<Json>
          certifications: NonNullable<Json>
          city: string | null
          compensation_preferences: NonNullable<Json>
          consent: NonNullable<Json>
          country: string | null
          created_at: string
          created_by_audit: boolean | null
          current_cv_file_id: string | null
          education: NonNullable<Json>
          email: string
          experience: NonNullable<Json>
          expires_at: string | null
          full_name: string
          gap_nudge_count: number
          gap_nudge_last_at: string | null
          headline: string | null
          id: string
          is_test_record: boolean
          languages: NonNullable<Json>
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          linkedin_url: string | null
          location: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          phone: string | null
          portfolio_url: string | null
          region: string | null
          skills: NonNullable<Json>
          summary: string | null
          test_run_id: string | null
          timezone: string | null
          updated_at: string
          user_id: string | null
          website_url: string | null
          work_authorization: NonNullable<Json>
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          availability?: NonNullable<Json>
          certifications?: NonNullable<Json>
          city?: string | null
          compensation_preferences?: NonNullable<Json>
          consent?: NonNullable<Json>
          country?: string | null
          created_at?: string
          created_by_audit?: boolean | null
          current_cv_file_id?: string | null
          education?: NonNullable<Json>
          email: string
          experience?: NonNullable<Json>
          expires_at?: string | null
          full_name: string
          gap_nudge_count?: number
          gap_nudge_last_at?: string | null
          headline?: string | null
          id?: string
          is_test_record?: boolean
          languages?: NonNullable<Json>
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          linkedin_url?: string | null
          location?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          phone?: string | null
          portfolio_url?: string | null
          region?: string | null
          skills?: NonNullable<Json>
          summary?: string | null
          test_run_id?: string | null
          timezone?: string | null
          updated_at?: string
          user_id?: string | null
          website_url?: string | null
          work_authorization?: NonNullable<Json>
          years_experience?: number | null
        }
        Update: {
          availability?: NonNullable<Json>
          certifications?: NonNullable<Json>
          city?: string | null
          compensation_preferences?: NonNullable<Json>
          consent?: NonNullable<Json>
          country?: string | null
          created_at?: string
          created_by_audit?: boolean | null
          current_cv_file_id?: string | null
          education?: NonNullable<Json>
          email?: string
          experience?: NonNullable<Json>
          expires_at?: string | null
          full_name?: string
          gap_nudge_count?: number
          gap_nudge_last_at?: string | null
          headline?: string | null
          id?: string
          is_test_record?: boolean
          languages?: NonNullable<Json>
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          linkedin_url?: string | null
          location?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          phone?: string | null
          portfolio_url?: string | null
          region?: string | null
          skills?: NonNullable<Json>
          summary?: string | null
          test_run_id?: string | null
          timezone?: string | null
          updated_at?: string
          user_id?: string | null
          website_url?: string | null
          work_authorization?: NonNullable<Json>
          years_experience?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_profiles_cv_fk"
            columns: ["current_cv_file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_stage_history: {
        Row: {
          actor_role: string | null
          actor_user_id: string | null
          candidate_match_id: string
          candidate_profile_id: string
          created_at: string
          from_stage: string | null
          id: string
          metadata: NonNullable<Json>
          organization_id: string
          position_id: string
          reason: string | null
          to_stage: string
          trace_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_role?: string | null
          actor_user_id?: string | null
          candidate_match_id: string
          candidate_profile_id: string
          created_at?: string
          from_stage?: string | null
          id?: string
          metadata?: NonNullable<Json>
          organization_id: string
          position_id: string
          reason?: string | null
          to_stage: string
          trace_id?: string | null
        }
        Update: {
          actor_role?: string | null
          actor_user_id?: string | null
          candidate_match_id?: string
          candidate_profile_id?: string
          created_at?: string
          from_stage?: string | null
          id?: string
          metadata?: NonNullable<Json>
          organization_id?: string
          position_id?: string
          reason?: string | null
          to_stage?: string
          trace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_stage_history_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_stage_history_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_stage_history_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_stage_history_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_stage_history_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_stage_history_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "candidate_stage_history_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_stage_history_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_stage_history_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_stage_history_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_stage_history_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_stage_history_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_stage_history_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_stage_history_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_stage_history_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "candidate_stage_history_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "candidate_stage_history_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_stage_history_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_stage_history_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_stage_history_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      client_decisions: {
        Row: {
          actor_user_id: string | null
          candidate_match_id: string
          created_at: string
          decision: Database["public"]["Enums"]["client_decision_type"]
          details: Json | null
          feedback: string | null
          from_stage: string | null
          id: string
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          organization_id: string
          reason_code: string | null
          recorded_by_staff: boolean
          recorded_by_user_id: string | null
          reversed_at: string | null
          reversed_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          candidate_match_id: string
          created_at?: string
          decision: Database["public"]["Enums"]["client_decision_type"]
          details?: Json | null
          feedback?: string | null
          from_stage?: string | null
          id?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          organization_id: string
          reason_code?: string | null
          recorded_by_staff?: boolean
          recorded_by_user_id?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          updated_at?: string
        }
        Update: {
          actor_user_id?: string | null
          candidate_match_id?: string
          created_at?: string
          decision?: Database["public"]["Enums"]["client_decision_type"]
          details?: Json | null
          feedback?: string | null
          from_stage?: string | null
          id?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          organization_id?: string
          reason_code?: string | null
          recorded_by_staff?: boolean
          recorded_by_user_id?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "client_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "client_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "client_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "client_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "client_decisions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_decisions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_decisions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      client_notification_preferences: {
        Row: {
          candidate_delivered: boolean
          created_at: string
          digest: string
          email_enabled: boolean
          hire_update: boolean
          interview_request: boolean
          new_message: boolean
          offer_update: boolean
          organization_id: string
          pref_decision_overdue: string
          pref_information_needed: string
          pref_interview_update: string
          pref_offer_response: string
          pref_shortlist_delivered: string
          pref_weekly_summary: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_delivered?: boolean
          created_at?: string
          digest?: string
          email_enabled?: boolean
          hire_update?: boolean
          interview_request?: boolean
          new_message?: boolean
          offer_update?: boolean
          organization_id: string
          pref_decision_overdue?: string
          pref_information_needed?: string
          pref_interview_update?: string
          pref_offer_response?: string
          pref_shortlist_delivered?: string
          pref_weekly_summary?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          candidate_delivered?: boolean
          created_at?: string
          digest?: string
          email_enabled?: boolean
          hire_update?: boolean
          interview_request?: boolean
          new_message?: boolean
          offer_update?: boolean
          organization_id?: string
          pref_decision_overdue?: string
          pref_information_needed?: string
          pref_interview_update?: string
          pref_offer_response?: string
          pref_shortlist_delivered?: string
          pref_weekly_summary?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_notification_preferences_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_notification_preferences_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_notification_preferences_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      consent_records: {
        Row: {
          candidate_profile_id: string | null
          consent_type: string
          context: NonNullable<Json>
          created_at: string
          granted: boolean
          granted_at: string
          id: string
          ip_address: unknown
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          policy_version: string
          source: string
          subject_email: string | null
          user_agent: string | null
          withdrawn_at: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_profile_id?: string | null
          consent_type: string
          context?: NonNullable<Json>
          created_at?: string
          granted: boolean
          granted_at?: string
          id?: string
          ip_address?: unknown
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          policy_version: string
          source: string
          subject_email?: string | null
          user_agent?: string | null
          withdrawn_at?: string | null
        }
        Update: {
          candidate_profile_id?: string | null
          consent_type?: string
          context?: NonNullable<Json>
          created_at?: string
          granted?: boolean
          granted_at?: string
          id?: string
          ip_address?: unknown
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          policy_version?: string
          source?: string
          subject_email?: string | null
          user_agent?: string | null
          withdrawn_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consent_records_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_records_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          attribution: Json | null
          company: string | null
          consent_status: string | null
          created_at: string
          email: string
          id: string
          landing_page: string | null
          marketing_consent: boolean
          message: string
          name: string
          page_context: Json | null
          privacy_acknowledged: boolean
          referrer: string | null
          source: string | null
          topic: string
          user_agent: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          attribution?: Json | null
          company?: string | null
          consent_status?: string | null
          created_at?: string
          email: string
          id?: string
          landing_page?: string | null
          marketing_consent?: boolean
          message: string
          name: string
          page_context?: Json | null
          privacy_acknowledged?: boolean
          referrer?: string | null
          source?: string | null
          topic: string
          user_agent?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          attribution?: Json | null
          company?: string | null
          consent_status?: string | null
          created_at?: string
          email?: string
          id?: string
          landing_page?: string | null
          marketing_consent?: boolean
          message?: string
          name?: string
          page_context?: Json | null
          privacy_acknowledged?: boolean
          referrer?: string | null
          source?: string | null
          topic?: string
          user_agent?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: []
      }
      conversation_reads: {
        Row: {
          conversation_id: string
          last_read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          last_read_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_reads_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          candidate_match_id: string | null
          created_at: string
          created_by: string | null
          id: string
          last_message_at: string | null
          organization_id: string
          position_id: string | null
          scope: string
          subject: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_match_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          last_message_at?: string | null
          organization_id: string
          position_id?: string | null
          scope: string
          subject?: string | null
          updated_at?: string
        }
        Update: {
          candidate_match_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          last_message_at?: string | null
          organization_id?: string
          position_id?: string | null
          scope?: string
          subject?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "conversations_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "conversations_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "conversations_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "conversations_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "conversations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "conversations_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "conversations_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      cost_limits: {
        Row: {
          id: string
          max_bytes_per_op: number | null
          notes: string | null
          operation: string
          per_entity_daily_cap: number
          per_org_daily_cap: number
          per_platform_hourly_cap: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          max_bytes_per_op?: number | null
          notes?: string | null
          operation: string
          per_entity_daily_cap: number
          per_org_daily_cap: number
          per_platform_hourly_cap: number
          updated_at?: string
        }
        Update: {
          id?: string
          max_bytes_per_op?: number | null
          notes?: string | null
          operation?: string
          per_entity_daily_cap?: number
          per_org_daily_cap?: number
          per_platform_hourly_cap?: number
          updated_at?: string
        }
        Relationships: []
      }
      crm_submission_queue: {
        Row: {
          answers: NonNullable<Json>
          attempts: number
          attio_company_id: string | null
          attio_deal_id: string | null
          attio_note_id: string | null
          attio_person_id: string | null
          company_domain: string | null
          company_name: string | null
          consent_at: string | null
          consent_status: string | null
          conversion_page: string | null
          created_at: string
          cross_sell_status: string | null
          destination_brand: string | null
          email: string
          environment: string
          fgv_entry_brand: string | null
          fgv_journey_id: string | null
          fgv_referrer: string | null
          first_landing_timestamp: string | null
          first_touch_campaign: string | null
          first_touch_medium: string | null
          first_touch_source: string | null
          form_type: string
          full_name: string | null
          gbraid: string | null
          gclid: string | null
          id: string
          is_test: boolean
          job_title: string | null
          landing_page: string | null
          last_activity_timestamp: string | null
          last_error: string | null
          last_touch_campaign: string | null
          last_touch_medium: string | null
          last_touch_source: string | null
          latest_referrer: string | null
          lead_type: string | null
          linkedin: string | null
          linkedin_click_id: string | null
          msclkid: string | null
          original_referrer: string | null
          phone: string | null
          secondary_service_interest: string | null
          service_interest: string | null
          source_brand: string
          source_domain: string
          source_form_id: string
          source_form_name: string
          source_page_title: string | null
          source_page_url: string | null
          source_website: string
          status: string
          submission_id: string
          submitted_at: string
          synced_at: string | null
          updated_at: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          wbraid: string | null
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          attempts?: number
          attio_company_id?: string | null
          attio_deal_id?: string | null
          attio_note_id?: string | null
          attio_person_id?: string | null
          company_domain?: string | null
          company_name?: string | null
          consent_at?: string | null
          consent_status?: string | null
          conversion_page?: string | null
          created_at?: string
          cross_sell_status?: string | null
          destination_brand?: string | null
          email: string
          environment?: string
          fgv_entry_brand?: string | null
          fgv_journey_id?: string | null
          fgv_referrer?: string | null
          first_landing_timestamp?: string | null
          first_touch_campaign?: string | null
          first_touch_medium?: string | null
          first_touch_source?: string | null
          form_type: string
          full_name?: string | null
          gbraid?: string | null
          gclid?: string | null
          id?: string
          is_test?: boolean
          job_title?: string | null
          landing_page?: string | null
          last_activity_timestamp?: string | null
          last_error?: string | null
          last_touch_campaign?: string | null
          last_touch_medium?: string | null
          last_touch_source?: string | null
          latest_referrer?: string | null
          lead_type?: string | null
          linkedin?: string | null
          linkedin_click_id?: string | null
          msclkid?: string | null
          original_referrer?: string | null
          phone?: string | null
          secondary_service_interest?: string | null
          service_interest?: string | null
          source_brand: string
          source_domain: string
          source_form_id: string
          source_form_name: string
          source_page_title?: string | null
          source_page_url?: string | null
          source_website: string
          status?: string
          submission_id: string
          submitted_at?: string
          synced_at?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          wbraid?: string | null
        }
        Update: {
          answers?: NonNullable<Json>
          attempts?: number
          attio_company_id?: string | null
          attio_deal_id?: string | null
          attio_note_id?: string | null
          attio_person_id?: string | null
          company_domain?: string | null
          company_name?: string | null
          consent_at?: string | null
          consent_status?: string | null
          conversion_page?: string | null
          created_at?: string
          cross_sell_status?: string | null
          destination_brand?: string | null
          email?: string
          environment?: string
          fgv_entry_brand?: string | null
          fgv_journey_id?: string | null
          fgv_referrer?: string | null
          first_landing_timestamp?: string | null
          first_touch_campaign?: string | null
          first_touch_medium?: string | null
          first_touch_source?: string | null
          form_type?: string
          full_name?: string | null
          gbraid?: string | null
          gclid?: string | null
          id?: string
          is_test?: boolean
          job_title?: string | null
          landing_page?: string | null
          last_activity_timestamp?: string | null
          last_error?: string | null
          last_touch_campaign?: string | null
          last_touch_medium?: string | null
          last_touch_source?: string | null
          latest_referrer?: string | null
          lead_type?: string | null
          linkedin?: string | null
          linkedin_click_id?: string | null
          msclkid?: string | null
          original_referrer?: string | null
          phone?: string | null
          secondary_service_interest?: string | null
          service_interest?: string | null
          source_brand?: string
          source_domain?: string
          source_form_id?: string
          source_form_name?: string
          source_page_title?: string | null
          source_page_url?: string | null
          source_website?: string
          status?: string
          submission_id?: string
          submitted_at?: string
          synced_at?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          wbraid?: string | null
        }
        Relationships: []
      }
      dashboard_deliveries: {
        Row: {
          active: boolean
          cadence: string
          created_at: string
          created_by: string | null
          dashboard_id: string
          format: string
          id: string
          last_run_at: string | null
          next_run_at: string | null
          organization_id: string
          recipients: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cadence: string
          created_at?: string
          created_by?: string | null
          dashboard_id: string
          format: string
          id?: string
          last_run_at?: string | null
          next_run_at?: string | null
          organization_id: string
          recipients?: string[]
          updated_at?: string
        }
        Update: {
          active?: boolean
          cadence?: string
          created_at?: string
          created_by?: string | null
          dashboard_id?: string
          format?: string
          id?: string
          last_run_at?: string | null
          next_run_at?: string | null
          organization_id?: string
          recipients?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dashboard_deliveries_dashboard_id_fkey"
            columns: ["dashboard_id"]
            isOneToOne: false
            referencedRelation: "dashboards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dashboard_deliveries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dashboard_deliveries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dashboard_deliveries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      dashboard_grants: {
        Row: {
          created_at: string
          expires_at: string | null
          granted_by: string | null
          id: string
          note: string | null
          organization_id: string
          source: string
          starts_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          note?: string | null
          organization_id: string
          source: string
          starts_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          note?: string | null
          organization_id?: string
          source?: string
          starts_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dashboard_grants_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dashboard_grants_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dashboard_grants_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      dashboard_requests: {
        Row: {
          created_at: string
          delivered_at: string | null
          delivered_dashboard_id: string | null
          description: string
          id: string
          organization_id: string
          quote_amount_cents: number | null
          quote_currency: string
          quote_note: string | null
          quoted_at: string | null
          quoted_by: string | null
          requested_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivered_at?: string | null
          delivered_dashboard_id?: string | null
          description: string
          id?: string
          organization_id: string
          quote_amount_cents?: number | null
          quote_currency?: string
          quote_note?: string | null
          quoted_at?: string | null
          quoted_by?: string | null
          requested_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          delivered_at?: string | null
          delivered_dashboard_id?: string | null
          description?: string
          id?: string
          organization_id?: string
          quote_amount_cents?: number | null
          quote_currency?: string
          quote_note?: string | null
          quoted_at?: string | null
          quoted_by?: string | null
          requested_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dashboard_requests_delivered_dashboard_id_fkey"
            columns: ["delivered_dashboard_id"]
            isOneToOne: false
            referencedRelation: "dashboards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dashboard_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dashboard_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dashboard_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      dashboards: {
        Row: {
          blocks: NonNullable<Json>
          created_at: string
          created_by: string | null
          id: string
          is_default: boolean
          name: string
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocks?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          is_default?: boolean
          name: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          blocks?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          is_default?: boolean
          name?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dashboards_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dashboards_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dashboards_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      data_subject_requests: {
        Row: {
          candidate_profile_id: string | null
          completed_at: string | null
          details: NonNullable<Json>
          due_at: string
          export_file_id: string | null
          handled_by: string | null
          id: string
          received_at: string
          reference_code: string
          request_type: string
          resolution_note: string | null
          status: string
          subject_email: string
          trace_id: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_profile_id?: string | null
          completed_at?: string | null
          details?: NonNullable<Json>
          due_at?: string
          export_file_id?: string | null
          handled_by?: string | null
          id?: string
          received_at?: string
          reference_code: string
          request_type: string
          resolution_note?: string | null
          status?: string
          subject_email: string
          trace_id?: string | null
        }
        Update: {
          candidate_profile_id?: string | null
          completed_at?: string | null
          details?: NonNullable<Json>
          due_at?: string
          export_file_id?: string | null
          handled_by?: string | null
          id?: string
          received_at?: string
          reference_code?: string
          request_type?: string
          resolution_note?: string | null
          status?: string
          subject_email?: string
          trace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "data_subject_requests_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_subject_requests_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_subject_requests_export_file_id_fkey"
            columns: ["export_file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_fill_backup_20260813: {
        Row: {
          created_at: string
          id: string
          kind: string
          payload: NonNullable<Json>
          row_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          payload: NonNullable<Json>
          row_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          row_id?: string
        }
        Relationships: []
      }
      demo_pipeline_fix_backup_20260813: {
        Row: {
          captured_at: string
          kind: string
          payload: NonNullable<Json>
          row_id: string
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          kind: string
          payload: NonNullable<Json>
          row_id: string
        }
        Update: {
          captured_at?: string
          kind?: string
          payload?: NonNullable<Json>
          row_id?: string
        }
        Relationships: []
      }
      demo_rebuild_backup_20260825: {
        Row: {
          captured_at: string
          kind: string
          payload: NonNullable<Json>
          row_id: string | null
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          kind: string
          payload: NonNullable<Json>
          row_id?: string | null
        }
        Update: {
          captured_at?: string
          kind?: string
          payload?: NonNullable<Json>
          row_id?: string | null
        }
        Relationships: []
      }
      duplicate_person_decisions: {
        Row: {
          created_at: string
          decided_by: string | null
          decision: string
          id: string
          merged_into_id: string | null
          moved_identifier_ids: string[]
          note: string | null
          person_a_id: string
          person_b_id: string
          reverted_at: string | null
          reverted_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_by?: string | null
          decision: string
          id?: string
          merged_into_id?: string | null
          moved_identifier_ids?: string[]
          note?: string | null
          person_a_id: string
          person_b_id: string
          reverted_at?: string | null
          reverted_by?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          decided_by?: string | null
          decision?: string
          id?: string
          merged_into_id?: string | null
          moved_identifier_ids?: string[]
          note?: string | null
          person_a_id?: string
          person_b_id?: string
          reverted_at?: string | null
          reverted_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "duplicate_person_decisions_merged_into_id_fkey"
            columns: ["merged_into_id"]
            isOneToOne: false
            referencedRelation: "talent_persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duplicate_person_decisions_person_a_id_fkey"
            columns: ["person_a_id"]
            isOneToOne: false
            referencedRelation: "talent_persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duplicate_person_decisions_person_b_id_fkey"
            columns: ["person_b_id"]
            isOneToOne: false
            referencedRelation: "talent_persons"
            referencedColumns: ["id"]
          },
        ]
      }
      eligibility_checks: {
        Row: {
          actor_user_id: string | null
          candidate_match_id: string
          created_at: string
          evidence: NonNullable<Json>
          id: string
          organization_id: string
          position_id: string
          qualifier_key: string
          qualifier_kind: string
          qualifier_label: string
          reason: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          candidate_match_id: string
          created_at?: string
          evidence?: NonNullable<Json>
          id?: string
          organization_id: string
          position_id: string
          qualifier_key: string
          qualifier_kind: string
          qualifier_label: string
          reason?: string | null
          status: string
          updated_at?: string
        }
        Update: {
          actor_user_id?: string | null
          candidate_match_id?: string
          created_at?: string
          evidence?: NonNullable<Json>
          id?: string
          organization_id?: string
          position_id?: string
          qualifier_key?: string
          qualifier_kind?: string
          qualifier_label?: string
          reason?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "eligibility_checks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_checks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_checks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_checks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_checks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_checks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "eligibility_checks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "eligibility_checks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "eligibility_checks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "eligibility_checks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "eligibility_checks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_checks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_checks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "eligibility_checks_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "eligibility_checks_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_checks_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_checks_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_checks_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      eligibility_exceptions: {
        Row: {
          candidate_match_id: string
          created_at: string
          eligibility_check_id: string
          expires_at: string | null
          granted_by: string
          id: string
          organization_id: string
          reason: string
          revoked_at: string | null
          revoked_by: string | null
          revoked_reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_match_id: string
          created_at?: string
          eligibility_check_id: string
          expires_at?: string | null
          granted_by: string
          id?: string
          organization_id: string
          reason: string
          revoked_at?: string | null
          revoked_by?: string | null
          revoked_reason?: string | null
          updated_at?: string
        }
        Update: {
          candidate_match_id?: string
          created_at?: string
          eligibility_check_id?: string
          expires_at?: string | null
          granted_by?: string
          id?: string
          organization_id?: string
          reason?: string
          revoked_at?: string | null
          revoked_by?: string | null
          revoked_reason?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "eligibility_exceptions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_exceptions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_exceptions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_exceptions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_exceptions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_exceptions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "eligibility_exceptions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "eligibility_exceptions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "eligibility_exceptions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "eligibility_exceptions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "eligibility_exceptions_eligibility_check_id_fkey"
            columns: ["eligibility_check_id"]
            isOneToOne: false
            referencedRelation: "eligibility_checks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_exceptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_exceptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eligibility_exceptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      evidence_overrides: {
        Row: {
          actor_user_id: string | null
          after_state: NonNullable<Json>
          before_state: NonNullable<Json>
          candidate_match_id: string
          created_at: string
          evidence_item_id: string | null
          id: string
          organization_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          after_state: NonNullable<Json>
          before_state: NonNullable<Json>
          candidate_match_id: string
          created_at?: string
          evidence_item_id?: string | null
          id?: string
          organization_id: string
          reason: string
        }
        Update: {
          actor_user_id?: string | null
          after_state?: NonNullable<Json>
          before_state?: NonNullable<Json>
          candidate_match_id?: string
          created_at?: string
          evidence_item_id?: string | null
          id?: string
          organization_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "evidence_overrides_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evidence_overrides_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evidence_overrides_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evidence_overrides_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evidence_overrides_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evidence_overrides_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "evidence_overrides_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "evidence_overrides_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "evidence_overrides_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "evidence_overrides_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "evidence_overrides_evidence_item_id_fkey"
            columns: ["evidence_item_id"]
            isOneToOne: false
            referencedRelation: "candidate_evidence_client"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evidence_overrides_evidence_item_id_fkey"
            columns: ["evidence_item_id"]
            isOneToOne: false
            referencedRelation: "candidate_evidence_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evidence_overrides_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evidence_overrides_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evidence_overrides_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      export_jobs: {
        Row: {
          completed_at: string | null
          contact_included: boolean
          contact_omission_reason: string | null
          data_freshness_at: string | null
          error: string | null
          expires_at: string | null
          export_type: string
          filters: NonNullable<Json>
          id: string
          organization_id: string | null
          output_file_id: string | null
          requested_at: string
          requested_by: string
          requested_scope_hash: string | null
          row_count: number | null
          scope_label: string | null
          status: string
          storage_bucket: string | null
          storage_path: string | null
          trace_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          contact_included?: boolean
          contact_omission_reason?: string | null
          data_freshness_at?: string | null
          error?: string | null
          expires_at?: string | null
          export_type: string
          filters?: NonNullable<Json>
          id?: string
          organization_id?: string | null
          output_file_id?: string | null
          requested_at?: string
          requested_by: string
          requested_scope_hash?: string | null
          row_count?: number | null
          scope_label?: string | null
          status?: string
          storage_bucket?: string | null
          storage_path?: string | null
          trace_id?: string | null
        }
        Update: {
          completed_at?: string | null
          contact_included?: boolean
          contact_omission_reason?: string | null
          data_freshness_at?: string | null
          error?: string | null
          expires_at?: string | null
          export_type?: string
          filters?: NonNullable<Json>
          id?: string
          organization_id?: string | null
          output_file_id?: string | null
          requested_at?: string
          requested_by?: string
          requested_scope_hash?: string | null
          row_count?: number | null
          scope_label?: string | null
          status?: string
          storage_bucket?: string | null
          storage_path?: string | null
          trace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "export_jobs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "export_jobs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "export_jobs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "export_jobs_output_file_id_fkey"
            columns: ["output_file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["id"]
          },
        ]
      }
      files: {
        Row: {
          candidate_profile_id: string | null
          checksum: string | null
          created_at: string
          created_by_audit: boolean | null
          expires_at: string | null
          extracted_text: string | null
          extraction_attempts: number
          extraction_completed_at: string | null
          file_status: Database["public"]["Enums"]["file_status"]
          filename: string
          id: string
          is_test_record: boolean
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          mime_type: string | null
          ocr_used: boolean
          owner_user_id: string | null
          page_count: number | null
          parse_error: string | null
          parse_error_code: string | null
          parse_started_at: string | null
          parse_state: string
          parser: string | null
          parser_version: string | null
          size: number | null
          storage_bucket: string
          storage_path: string
          test_run_id: string | null
          upload_source: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_profile_id?: string | null
          checksum?: string | null
          created_at?: string
          created_by_audit?: boolean | null
          expires_at?: string | null
          extracted_text?: string | null
          extraction_attempts?: number
          extraction_completed_at?: string | null
          file_status?: Database["public"]["Enums"]["file_status"]
          filename: string
          id?: string
          is_test_record?: boolean
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          mime_type?: string | null
          ocr_used?: boolean
          owner_user_id?: string | null
          page_count?: number | null
          parse_error?: string | null
          parse_error_code?: string | null
          parse_started_at?: string | null
          parse_state?: string
          parser?: string | null
          parser_version?: string | null
          size?: number | null
          storage_bucket: string
          storage_path: string
          test_run_id?: string | null
          upload_source?: string | null
        }
        Update: {
          candidate_profile_id?: string | null
          checksum?: string | null
          created_at?: string
          created_by_audit?: boolean | null
          expires_at?: string | null
          extracted_text?: string | null
          extraction_attempts?: number
          extraction_completed_at?: string | null
          file_status?: Database["public"]["Enums"]["file_status"]
          filename?: string
          id?: string
          is_test_record?: boolean
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          mime_type?: string | null
          ocr_used?: boolean
          owner_user_id?: string | null
          page_count?: number | null
          parse_error?: string | null
          parse_error_code?: string | null
          parse_started_at?: string | null
          parse_state?: string
          parser?: string | null
          parser_version?: string | null
          size?: number | null
          storage_bucket?: string
          storage_path?: string
          test_run_id?: string | null
          upload_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "files_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "files_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      hire_handoff_steps: {
        Row: {
          completed_at: string | null
          completed_by: string | null
          created_at: string
          hire_id: string
          id: string
          label: string
          organization_id: string
          owner_label: string | null
          owner_user_id: string | null
          plan_source: string | null
          position_id: string
          sequence: number
          step_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          hire_id: string
          id?: string
          label: string
          organization_id: string
          owner_label?: string | null
          owner_user_id?: string | null
          plan_source?: string | null
          position_id: string
          sequence?: number
          step_key: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          hire_id?: string
          id?: string
          label?: string
          organization_id?: string
          owner_label?: string | null
          owner_user_id?: string | null
          plan_source?: string | null
          position_id?: string
          sequence?: number
          step_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hire_handoff_steps_hire_id_fkey"
            columns: ["hire_id"]
            isOneToOne: false
            referencedRelation: "hire_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_handoff_steps_hire_id_fkey"
            columns: ["hire_id"]
            isOneToOne: false
            referencedRelation: "v_time_to_hire"
            referencedColumns: ["hire_record_id"]
          },
          {
            foreignKeyName: "hire_handoff_steps_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_handoff_steps_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_handoff_steps_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "hire_handoff_steps_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "hire_handoff_steps_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_handoff_steps_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_handoff_steps_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_handoff_steps_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      hire_records: {
        Row: {
          accepted_at: string | null
          application_id: string | null
          bonus_notes: string | null
          candidate_match_id: string
          candidate_profile_id: string
          close_reason: Database["public"]["Enums"]["hire_close_reason"] | null
          close_reason_notes: string | null
          closed_at: string | null
          created_at: string
          created_by: string | null
          declined_at: string | null
          drafted_at: string | null
          employment_type: string | null
          equity_notes: string | null
          expected_response_date: string | null
          expected_response_set_at: string | null
          expected_response_set_by: string | null
          guarantee_days: number | null
          guarantee_ends_on: string | null
          guarantee_starts_on: string | null
          guarantee_terms: string | null
          guarantee_visible_to_client: boolean
          hired_at: string | null
          id: string
          last_nudged_at: string | null
          location: string | null
          negotiating_at: string | null
          nudge_count: number
          offer_notes: string | null
          organization_id: string
          owner_user_id: string | null
          position_id: string
          salary_amount: number | null
          salary_currency: string | null
          salary_period: string | null
          sent_at: string | null
          start_date: string | null
          start_date_confirmed: boolean
          status: Database["public"]["Enums"]["hire_status"]
          updated_at: string
          work_model: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          application_id?: string | null
          bonus_notes?: string | null
          candidate_match_id: string
          candidate_profile_id: string
          close_reason?: Database["public"]["Enums"]["hire_close_reason"] | null
          close_reason_notes?: string | null
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          declined_at?: string | null
          drafted_at?: string | null
          employment_type?: string | null
          equity_notes?: string | null
          expected_response_date?: string | null
          expected_response_set_at?: string | null
          expected_response_set_by?: string | null
          guarantee_days?: number | null
          guarantee_ends_on?: string | null
          guarantee_starts_on?: string | null
          guarantee_terms?: string | null
          guarantee_visible_to_client?: boolean
          hired_at?: string | null
          id?: string
          last_nudged_at?: string | null
          location?: string | null
          negotiating_at?: string | null
          nudge_count?: number
          offer_notes?: string | null
          organization_id: string
          owner_user_id?: string | null
          position_id: string
          salary_amount?: number | null
          salary_currency?: string | null
          salary_period?: string | null
          sent_at?: string | null
          start_date?: string | null
          start_date_confirmed?: boolean
          status?: Database["public"]["Enums"]["hire_status"]
          updated_at?: string
          work_model?: string | null
        }
        Update: {
          accepted_at?: string | null
          application_id?: string | null
          bonus_notes?: string | null
          candidate_match_id?: string
          candidate_profile_id?: string
          close_reason?: Database["public"]["Enums"]["hire_close_reason"] | null
          close_reason_notes?: string | null
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          declined_at?: string | null
          drafted_at?: string | null
          employment_type?: string | null
          equity_notes?: string | null
          expected_response_date?: string | null
          expected_response_set_at?: string | null
          expected_response_set_by?: string | null
          guarantee_days?: number | null
          guarantee_ends_on?: string | null
          guarantee_starts_on?: string | null
          guarantee_terms?: string | null
          guarantee_visible_to_client?: boolean
          hired_at?: string | null
          id?: string
          last_nudged_at?: string | null
          location?: string | null
          negotiating_at?: string | null
          nudge_count?: number
          offer_notes?: string | null
          organization_id?: string
          owner_user_id?: string | null
          position_id?: string
          salary_amount?: number | null
          salary_currency?: string | null
          salary_period?: string | null
          sent_at?: string | null
          start_date?: string | null
          start_date_confirmed?: boolean
          status?: Database["public"]["Enums"]["hire_status"]
          updated_at?: string
          work_model?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hire_records_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
          {
            foreignKeyName: "hire_records_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "hire_records_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "hire_records_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "hire_records_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "hire_records_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "hire_records_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "hire_records_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "hire_records_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      intake_drafts: {
        Row: {
          created_at: string
          expires_at: string
          last_step: number
          payload: NonNullable<Json>
          submitted_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          last_step?: number
          payload?: NonNullable<Json>
          submitted_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          last_step?: number
          payload?: NonNullable<Json>
          submitted_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      intake_submissions: {
        Row: {
          company_name: string
          created_at: string
          id: string
          idempotency_key: string
          intake_mode: string
          lead_close_reason: string | null
          lead_closed_at: string | null
          lead_closed_by: string | null
          lead_status: string
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          organization_id: string | null
          owner_user_id: string | null
          payload: NonNullable<Json>
          position_id: string | null
          primary_email: string
          primary_user_id: string | null
          requisition_pending: boolean
          role_title: string
          source: string
          status: string
          trace_id: string | null
          updated_at: string
          workspace_status: string
        }
        ComputedFields: never
        Insert: {
          company_name: string
          created_at?: string
          id?: string
          idempotency_key: string
          intake_mode?: string
          lead_close_reason?: string | null
          lead_closed_at?: string | null
          lead_closed_by?: string | null
          lead_status?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          organization_id?: string | null
          owner_user_id?: string | null
          payload?: NonNullable<Json>
          position_id?: string | null
          primary_email: string
          primary_user_id?: string | null
          requisition_pending?: boolean
          role_title: string
          source?: string
          status?: string
          trace_id?: string | null
          updated_at?: string
          workspace_status?: string
        }
        Update: {
          company_name?: string
          created_at?: string
          id?: string
          idempotency_key?: string
          intake_mode?: string
          lead_close_reason?: string | null
          lead_closed_at?: string | null
          lead_closed_by?: string | null
          lead_status?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          organization_id?: string | null
          owner_user_id?: string | null
          payload?: NonNullable<Json>
          position_id?: string | null
          primary_email?: string
          primary_user_id?: string | null
          requisition_pending?: boolean
          role_title?: string
          source?: string
          status?: string
          trace_id?: string | null
          updated_at?: string
          workspace_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "intake_submissions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_submissions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_submissions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "intake_submissions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "intake_submissions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_submissions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_submissions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_submissions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      integration_health_checks: {
        Row: {
          checked_by: string | null
          created_at: string
          details: NonNullable<Json>
          error_code: string | null
          error_detail: string | null
          id: string
          integration: string
          latency_ms: number | null
          remediation: string | null
          status: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          checked_by?: string | null
          created_at?: string
          details?: NonNullable<Json>
          error_code?: string | null
          error_detail?: string | null
          id?: string
          integration: string
          latency_ms?: number | null
          remediation?: string | null
          status: string
          summary: string
        }
        Update: {
          checked_by?: string | null
          created_at?: string
          details?: NonNullable<Json>
          error_code?: string | null
          error_detail?: string | null
          id?: string
          integration?: string
          latency_ms?: number | null
          remediation?: string | null
          status?: string
          summary?: string
        }
        Relationships: []
      }
      integration_sync_status: {
        Row: {
          display_name: string
          id: string
          integration_key: string
          last_attempt_at: string | null
          last_error: string | null
          last_error_at: string | null
          last_success_at: string | null
          organization_id: string
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          display_name: string
          id?: string
          integration_key: string
          last_attempt_at?: string | null
          last_error?: string | null
          last_error_at?: string | null
          last_success_at?: string | null
          organization_id: string
          state?: string
          updated_at?: string
        }
        Update: {
          display_name?: string
          id?: string
          integration_key?: string
          last_attempt_at?: string | null
          last_error?: string | null
          last_error_at?: string | null
          last_success_at?: string | null
          organization_id?: string
          state?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_sync_status_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_sync_status_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_sync_status_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      internal_notes: {
        Row: {
          author_user_id: string | null
          body: string
          client_shareable: boolean
          created_at: string
          edited_at: string | null
          entity_id: string
          entity_type: string
          id: string
          kind: string
          note_type: string
          organization_id: string | null
          pinned: boolean
          revision_group_id: string
          revision_number: number
          revision_of: string | null
          superseded_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_user_id?: string | null
          body: string
          client_shareable?: boolean
          created_at?: string
          edited_at?: string | null
          entity_id: string
          entity_type: string
          id?: string
          kind?: string
          note_type?: string
          organization_id?: string | null
          pinned?: boolean
          revision_group_id: string
          revision_number?: number
          revision_of?: string | null
          superseded_at?: string | null
          updated_at?: string
        }
        Update: {
          author_user_id?: string | null
          body?: string
          client_shareable?: boolean
          created_at?: string
          edited_at?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          kind?: string
          note_type?: string
          organization_id?: string | null
          pinned?: boolean
          revision_group_id?: string
          revision_number?: number
          revision_of?: string | null
          superseded_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "internal_notes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internal_notes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internal_notes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "internal_notes_revision_of_fkey"
            columns: ["revision_of"]
            isOneToOne: false
            referencedRelation: "internal_notes"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_scorecards: {
        Row: {
          candidate_match_id: string
          concerns: string | null
          created_at: string
          criteria: NonNullable<Json>
          id: string
          interview_id: string
          next_step: string | null
          organization_id: string
          position_id: string | null
          recommendation: string
          reviewer_name: string | null
          reviewer_user_id: string
          strengths: string | null
          submitted_at: string
          summary: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_match_id: string
          concerns?: string | null
          created_at?: string
          criteria?: NonNullable<Json>
          id?: string
          interview_id: string
          next_step?: string | null
          organization_id: string
          position_id?: string | null
          recommendation?: string
          reviewer_name?: string | null
          reviewer_user_id: string
          strengths?: string | null
          submitted_at?: string
          summary?: string | null
          updated_at?: string
        }
        Update: {
          candidate_match_id?: string
          concerns?: string | null
          created_at?: string
          criteria?: NonNullable<Json>
          id?: string
          interview_id?: string
          next_step?: string | null
          organization_id?: string
          position_id?: string | null
          recommendation?: string
          reviewer_name?: string | null
          reviewer_user_id?: string
          strengths?: string | null
          submitted_at?: string
          summary?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_scorecards_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_scorecards_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_scorecards_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_scorecards_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_scorecards_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_scorecards_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "interview_scorecards_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "interview_scorecards_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "interview_scorecards_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "interview_scorecards_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "interview_scorecards_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_scorecards_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_scorecards_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_scorecards_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "interview_scorecards_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "interview_scorecards_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_scorecards_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_scorecards_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_scorecards_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      interview_status_history: {
        Row: {
          actor_role: string | null
          actor_user_id: string | null
          created_at: string
          from_status: string | null
          id: string
          interview_id: string
          organization_id: string
          reason: string | null
          scheduled_at: string | null
          timezone: string | null
          to_status: string
        }
        ComputedFields: never
        Insert: {
          actor_role?: string | null
          actor_user_id?: string | null
          created_at?: string
          from_status?: string | null
          id?: string
          interview_id: string
          organization_id: string
          reason?: string | null
          scheduled_at?: string | null
          timezone?: string | null
          to_status: string
        }
        Update: {
          actor_role?: string | null
          actor_user_id?: string | null
          created_at?: string
          from_status?: string | null
          id?: string
          interview_id?: string
          organization_id?: string
          reason?: string | null
          scheduled_at?: string | null
          timezone?: string | null
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_status_history_interview_id_fkey"
            columns: ["interview_id"]
            isOneToOne: false
            referencedRelation: "interviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_status_history_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_status_history_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_status_history_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      interviews: {
        Row: {
          admin_coordination_required: boolean
          availability_expires_at: string | null
          calendly_url: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          candidate_match_id: string
          candidate_note: string | null
          candidate_response: string
          candidate_response_at: string | null
          candidate_selected_time: string | null
          candidate_submission_id: string | null
          completed_at: string | null
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          duration_minutes: number | null
          feedback: string | null
          id: string
          interview_type: string | null
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          location: string | null
          meeting_url: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          no_show_flagged_at: string | null
          notes: string | null
          organization_id: string
          participants: NonNullable<Json>
          position_id: string
          previous_scheduled_at: string | null
          proposed_times: NonNullable<Json>
          reminder_1h_sent_at: string | null
          reminder_24h_sent_at: string | null
          requested_at: string
          requested_by_user_id: string | null
          reschedule_count: number
          scheduled_at: string | null
          scheduling_method: string
          status: Database["public"]["Enums"]["interview_status"]
          timezone: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          admin_coordination_required?: boolean
          availability_expires_at?: string | null
          calendly_url?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          candidate_match_id: string
          candidate_note?: string | null
          candidate_response?: string
          candidate_response_at?: string | null
          candidate_selected_time?: string | null
          candidate_submission_id?: string | null
          completed_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          duration_minutes?: number | null
          feedback?: string | null
          id?: string
          interview_type?: string | null
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          location?: string | null
          meeting_url?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          no_show_flagged_at?: string | null
          notes?: string | null
          organization_id: string
          participants?: NonNullable<Json>
          position_id: string
          previous_scheduled_at?: string | null
          proposed_times?: NonNullable<Json>
          reminder_1h_sent_at?: string | null
          reminder_24h_sent_at?: string | null
          requested_at?: string
          requested_by_user_id?: string | null
          reschedule_count?: number
          scheduled_at?: string | null
          scheduling_method?: string
          status?: Database["public"]["Enums"]["interview_status"]
          timezone?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          admin_coordination_required?: boolean
          availability_expires_at?: string | null
          calendly_url?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          candidate_match_id?: string
          candidate_note?: string | null
          candidate_response?: string
          candidate_response_at?: string | null
          candidate_selected_time?: string | null
          candidate_submission_id?: string | null
          completed_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          duration_minutes?: number | null
          feedback?: string | null
          id?: string
          interview_type?: string | null
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          location?: string | null
          meeting_url?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          no_show_flagged_at?: string | null
          notes?: string | null
          organization_id?: string
          participants?: NonNullable<Json>
          position_id?: string
          previous_scheduled_at?: string | null
          proposed_times?: NonNullable<Json>
          reminder_1h_sent_at?: string | null
          reminder_24h_sent_at?: string | null
          requested_at?: string
          requested_by_user_id?: string | null
          reschedule_count?: number
          scheduled_at?: string | null
          scheduling_method?: string
          status?: Database["public"]["Enums"]["interview_status"]
          timezone?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "interviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "interviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "interviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "interviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "interviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "interviews_candidate_submission_id_fkey"
            columns: ["candidate_submission_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_candidate_submission_id_fkey"
            columns: ["candidate_submission_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
          {
            foreignKeyName: "interviews_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "interviews_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "interviews_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      lead_notifications: {
        Row: {
          attempts: number
          company: string | null
          created_at: string
          crm_detail: string | null
          crm_status: string
          email: string | null
          email_at: string | null
          email_detail: string | null
          email_recipients: string[]
          email_status: string
          full_name: string | null
          id: string
          idempotency_key: string
          last_attempt_at: string | null
          lead_type: string
          message: string | null
          organization_id: string | null
          owner_email: string | null
          payload: NonNullable<Json>
          phone: string | null
          position_id: string | null
          priority: string
          record_id: string | null
          record_table: string | null
          source: string
          source_page: string | null
          teams_at: string | null
          teams_detail: string | null
          teams_status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          company?: string | null
          created_at?: string
          crm_detail?: string | null
          crm_status?: string
          email?: string | null
          email_at?: string | null
          email_detail?: string | null
          email_recipients?: string[]
          email_status?: string
          full_name?: string | null
          id?: string
          idempotency_key: string
          last_attempt_at?: string | null
          lead_type: string
          message?: string | null
          organization_id?: string | null
          owner_email?: string | null
          payload?: NonNullable<Json>
          phone?: string | null
          position_id?: string | null
          priority?: string
          record_id?: string | null
          record_table?: string | null
          source: string
          source_page?: string | null
          teams_at?: string | null
          teams_detail?: string | null
          teams_status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          company?: string | null
          created_at?: string
          crm_detail?: string | null
          crm_status?: string
          email?: string | null
          email_at?: string | null
          email_detail?: string | null
          email_recipients?: string[]
          email_status?: string
          full_name?: string | null
          id?: string
          idempotency_key?: string
          last_attempt_at?: string | null
          lead_type?: string
          message?: string | null
          organization_id?: string | null
          owner_email?: string | null
          payload?: NonNullable<Json>
          phone?: string | null
          position_id?: string | null
          priority?: string
          record_id?: string | null
          record_table?: string | null
          source?: string
          source_page?: string | null
          teams_at?: string | null
          teams_detail?: string | null
          teams_status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "lead_notifications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "lead_notifications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_notifications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_notifications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_notifications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      legacy_application_map: {
        Row: {
          checksum: string | null
          created_at: string
          destination_id: string | null
          destination_table: string
          error_code: string | null
          error_detail: string | null
          id: string
          matched_by: string | null
          migrated_at: string | null
          migration_run_id: string
          migration_status: Database["public"]["Enums"]["migration_row_status"]
          payload: Json | null
          source_id: string
          source_system: string
          source_table: string
          updated_at: string
          validation_status: Database["public"]["Enums"]["migration_validation_status"]
        }
        ComputedFields: never
        Insert: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id: string
          source_system?: string
          source_table: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Update: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table?: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id?: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id?: string
          source_system?: string
          source_table?: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "legacy_application_map_migration_run_id_fkey"
            columns: ["migration_run_id"]
            isOneToOne: false
            referencedRelation: "migration_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_candidate_map: {
        Row: {
          checksum: string | null
          created_at: string
          destination_id: string | null
          destination_table: string
          error_code: string | null
          error_detail: string | null
          id: string
          matched_by: string | null
          migrated_at: string | null
          migration_run_id: string
          migration_status: Database["public"]["Enums"]["migration_row_status"]
          payload: Json | null
          source_id: string
          source_system: string
          source_table: string
          updated_at: string
          validation_status: Database["public"]["Enums"]["migration_validation_status"]
        }
        ComputedFields: never
        Insert: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id: string
          source_system?: string
          source_table: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Update: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table?: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id?: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id?: string
          source_system?: string
          source_table?: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "legacy_candidate_map_migration_run_id_fkey"
            columns: ["migration_run_id"]
            isOneToOne: false
            referencedRelation: "migration_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_file_map: {
        Row: {
          checksum: string | null
          created_at: string
          destination_id: string | null
          destination_table: string
          error_code: string | null
          error_detail: string | null
          id: string
          matched_by: string | null
          migrated_at: string | null
          migration_run_id: string
          migration_status: Database["public"]["Enums"]["migration_row_status"]
          payload: Json | null
          source_id: string
          source_system: string
          source_table: string
          updated_at: string
          validation_status: Database["public"]["Enums"]["migration_validation_status"]
        }
        ComputedFields: never
        Insert: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id: string
          source_system?: string
          source_table: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Update: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table?: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id?: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id?: string
          source_system?: string
          source_table?: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "legacy_file_map_migration_run_id_fkey"
            columns: ["migration_run_id"]
            isOneToOne: false
            referencedRelation: "migration_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_identity_map: {
        Row: {
          checksum: string | null
          created_at: string
          destination_id: string | null
          destination_table: string
          error_code: string | null
          error_detail: string | null
          id: string
          matched_by: string | null
          migrated_at: string | null
          migration_run_id: string
          migration_status: Database["public"]["Enums"]["migration_row_status"]
          payload: Json | null
          source_id: string
          source_system: string
          source_table: string
          updated_at: string
          validation_status: Database["public"]["Enums"]["migration_validation_status"]
        }
        ComputedFields: never
        Insert: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id: string
          source_system?: string
          source_table: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Update: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table?: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id?: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id?: string
          source_system?: string
          source_table?: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "legacy_identity_map_migration_run_id_fkey"
            columns: ["migration_run_id"]
            isOneToOne: false
            referencedRelation: "migration_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_organization_map: {
        Row: {
          checksum: string | null
          created_at: string
          destination_id: string | null
          destination_table: string
          error_code: string | null
          error_detail: string | null
          id: string
          matched_by: string | null
          migrated_at: string | null
          migration_run_id: string
          migration_status: Database["public"]["Enums"]["migration_row_status"]
          payload: Json | null
          source_id: string
          source_system: string
          source_table: string
          updated_at: string
          validation_status: Database["public"]["Enums"]["migration_validation_status"]
        }
        ComputedFields: never
        Insert: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id: string
          source_system?: string
          source_table: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Update: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table?: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id?: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id?: string
          source_system?: string
          source_table?: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "legacy_organization_map_migration_run_id_fkey"
            columns: ["migration_run_id"]
            isOneToOne: false
            referencedRelation: "migration_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_position_map: {
        Row: {
          checksum: string | null
          created_at: string
          destination_id: string | null
          destination_table: string
          error_code: string | null
          error_detail: string | null
          id: string
          matched_by: string | null
          migrated_at: string | null
          migration_run_id: string
          migration_status: Database["public"]["Enums"]["migration_row_status"]
          payload: Json | null
          source_id: string
          source_system: string
          source_table: string
          updated_at: string
          validation_status: Database["public"]["Enums"]["migration_validation_status"]
        }
        ComputedFields: never
        Insert: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id: string
          source_system?: string
          source_table: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Update: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table?: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id?: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id?: string
          source_system?: string
          source_table?: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "legacy_position_map_migration_run_id_fkey"
            columns: ["migration_run_id"]
            isOneToOne: false
            referencedRelation: "migration_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_score_map: {
        Row: {
          checksum: string | null
          created_at: string
          destination_id: string | null
          destination_table: string
          error_code: string | null
          error_detail: string | null
          id: string
          matched_by: string | null
          migrated_at: string | null
          migration_run_id: string
          migration_status: Database["public"]["Enums"]["migration_row_status"]
          payload: Json | null
          source_id: string
          source_system: string
          source_table: string
          updated_at: string
          validation_status: Database["public"]["Enums"]["migration_validation_status"]
        }
        ComputedFields: never
        Insert: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id: string
          source_system?: string
          source_table: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Update: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table?: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id?: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id?: string
          source_system?: string
          source_table?: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "legacy_score_map_migration_run_id_fkey"
            columns: ["migration_run_id"]
            isOneToOne: false
            referencedRelation: "migration_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_submission_map: {
        Row: {
          checksum: string | null
          created_at: string
          destination_id: string | null
          destination_table: string
          error_code: string | null
          error_detail: string | null
          id: string
          matched_by: string | null
          migrated_at: string | null
          migration_run_id: string
          migration_status: Database["public"]["Enums"]["migration_row_status"]
          payload: Json | null
          source_id: string
          source_system: string
          source_table: string
          updated_at: string
          validation_status: Database["public"]["Enums"]["migration_validation_status"]
        }
        ComputedFields: never
        Insert: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id: string
          source_system?: string
          source_table: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Update: {
          checksum?: string | null
          created_at?: string
          destination_id?: string | null
          destination_table?: string
          error_code?: string | null
          error_detail?: string | null
          id?: string
          matched_by?: string | null
          migrated_at?: string | null
          migration_run_id?: string
          migration_status?: Database["public"]["Enums"]["migration_row_status"]
          payload?: Json | null
          source_id?: string
          source_system?: string
          source_table?: string
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "legacy_submission_map_migration_run_id_fkey"
            columns: ["migration_run_id"]
            isOneToOne: false
            referencedRelation: "migration_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_inquiries: {
        Row: {
          assigned_to: string | null
          company: string | null
          created_at: string
          details: NonNullable<Json>
          email: string
          first_responded_at: string | null
          first_response_due_at: string | null
          id: string
          industry_slug: string | null
          kind: string
          lead_score: number | null
          message: string | null
          name: string
          owner_desk: string | null
          preferred_slot: string | null
          prefill_token: string
          prefill_used_at: string | null
          priority: string | null
          responded_by: string | null
          role_count: string | null
          role_title: string | null
          seniority: string | null
          source_path: string | null
          status: string
          suggested_first_message: string | null
          urgency: string | null
          user_agent: string | null
          vertical_slug: string | null
          volume: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          company?: string | null
          created_at?: string
          details?: NonNullable<Json>
          email: string
          first_responded_at?: string | null
          first_response_due_at?: string | null
          id?: string
          industry_slug?: string | null
          kind: string
          lead_score?: number | null
          message?: string | null
          name: string
          owner_desk?: string | null
          preferred_slot?: string | null
          prefill_token?: string
          prefill_used_at?: string | null
          priority?: string | null
          responded_by?: string | null
          role_count?: string | null
          role_title?: string | null
          seniority?: string | null
          source_path?: string | null
          status?: string
          suggested_first_message?: string | null
          urgency?: string | null
          user_agent?: string | null
          vertical_slug?: string | null
          volume?: string | null
        }
        Update: {
          assigned_to?: string | null
          company?: string | null
          created_at?: string
          details?: NonNullable<Json>
          email?: string
          first_responded_at?: string | null
          first_response_due_at?: string | null
          id?: string
          industry_slug?: string | null
          kind?: string
          lead_score?: number | null
          message?: string | null
          name?: string
          owner_desk?: string | null
          preferred_slot?: string | null
          prefill_token?: string
          prefill_used_at?: string | null
          priority?: string | null
          responded_by?: string | null
          role_count?: string | null
          role_title?: string | null
          seniority?: string | null
          source_path?: string | null
          status?: string
          suggested_first_message?: string | null
          urgency?: string | null
          user_agent?: string | null
          vertical_slug?: string | null
          volume?: string | null
        }
        Relationships: []
      }
      memberships: {
        Row: {
          created_at: string
          created_by_audit: boolean | null
          expires_at: string | null
          id: string
          is_master_admin: boolean
          is_test_record: boolean
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          organization_id: string
          permissions: Database["public"]["Enums"]["client_permission"][]
          role: Database["public"]["Enums"]["membership_role"]
          status: Database["public"]["Enums"]["membership_status"]
          test_run_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by_audit?: boolean | null
          expires_at?: string | null
          id?: string
          is_master_admin?: boolean
          is_test_record?: boolean
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          organization_id: string
          permissions?: Database["public"]["Enums"]["client_permission"][]
          role: Database["public"]["Enums"]["membership_role"]
          status?: Database["public"]["Enums"]["membership_status"]
          test_run_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          created_by_audit?: boolean | null
          expires_at?: string | null
          id?: string
          is_master_admin?: boolean
          is_test_record?: boolean
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          organization_id?: string
          permissions?: Database["public"]["Enums"]["client_permission"][]
          role?: Database["public"]["Enums"]["membership_role"]
          status?: Database["public"]["Enums"]["membership_status"]
          test_run_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      messages: {
        Row: {
          attachments: NonNullable<Json>
          body: string
          conversation_id: string | null
          created_at: string
          id: string
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          read_at: string | null
          recipient_context: NonNullable<Json>
          sender_user_id: string | null
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
          body: string
          conversation_id?: string | null
          created_at?: string
          id?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          read_at?: string | null
          recipient_context?: NonNullable<Json>
          sender_user_id?: string | null
          thread_id: string
        }
        Update: {
          attachments?: NonNullable<Json>
          body?: string
          conversation_id?: string | null
          created_at?: string
          id?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          read_at?: string | null
          recipient_context?: NonNullable<Json>
          sender_user_id?: string | null
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      migration_entity_results: {
        Row: {
          created_at: string
          destination_table: string
          duration_ms: number | null
          entity: string
          finished_at: string | null
          id: string
          imported_count: number
          migration_run_id: string
          planned_count: number
          rejected_count: number
          skipped_count: number
          source_table: string
          started_at: string | null
          updated_at: string
          validation_status: Database["public"]["Enums"]["migration_validation_status"]
          verified_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destination_table: string
          duration_ms?: number | null
          entity: string
          finished_at?: string | null
          id?: string
          imported_count?: number
          migration_run_id: string
          planned_count?: number
          rejected_count?: number
          skipped_count?: number
          source_table: string
          started_at?: string | null
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
          verified_count?: number
        }
        Update: {
          created_at?: string
          destination_table?: string
          duration_ms?: number | null
          entity?: string
          finished_at?: string | null
          id?: string
          imported_count?: number
          migration_run_id?: string
          planned_count?: number
          rejected_count?: number
          skipped_count?: number
          source_table?: string
          started_at?: string | null
          updated_at?: string
          validation_status?: Database["public"]["Enums"]["migration_validation_status"]
          verified_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "migration_entity_results_migration_run_id_fkey"
            columns: ["migration_run_id"]
            isOneToOne: false
            referencedRelation: "migration_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      migration_rejections: {
        Row: {
          checksum: string | null
          created_at: string
          destination_table: string | null
          entity: string
          error_code: string
          error_detail: string | null
          id: string
          migration_run_id: string
          payload: Json | null
          resolution_note: string | null
          resolved: boolean
          resolved_at: string | null
          source_id: string
          source_system: string
          source_table: string
        }
        ComputedFields: never
        Insert: {
          checksum?: string | null
          created_at?: string
          destination_table?: string | null
          entity: string
          error_code: string
          error_detail?: string | null
          id?: string
          migration_run_id: string
          payload?: Json | null
          resolution_note?: string | null
          resolved?: boolean
          resolved_at?: string | null
          source_id: string
          source_system?: string
          source_table: string
        }
        Update: {
          checksum?: string | null
          created_at?: string
          destination_table?: string | null
          entity?: string
          error_code?: string
          error_detail?: string | null
          id?: string
          migration_run_id?: string
          payload?: Json | null
          resolution_note?: string | null
          resolved?: boolean
          resolved_at?: string | null
          source_id?: string
          source_system?: string
          source_table?: string
        }
        Relationships: [
          {
            foreignKeyName: "migration_rejections_migration_run_id_fkey"
            columns: ["migration_run_id"]
            isOneToOne: false
            referencedRelation: "migration_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      migration_runs: {
        Row: {
          created_at: string
          created_by: string | null
          dry_run: boolean
          finished_at: string | null
          id: string
          imported_count: number
          migration_version: string
          notes: string | null
          planned_count: number
          rejected_count: number
          run_key: string
          skipped_count: number
          source_project_ref: string | null
          source_system: string
          started_at: string | null
          status: Database["public"]["Enums"]["migration_run_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          dry_run?: boolean
          finished_at?: string | null
          id?: string
          imported_count?: number
          migration_version: string
          notes?: string | null
          planned_count?: number
          rejected_count?: number
          run_key: string
          skipped_count?: number
          source_project_ref?: string | null
          source_system?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["migration_run_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          dry_run?: boolean
          finished_at?: string | null
          id?: string
          imported_count?: number
          migration_version?: string
          notes?: string | null
          planned_count?: number
          rejected_count?: number
          run_key?: string
          skipped_count?: number
          source_project_ref?: string | null
          source_system?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["migration_run_status"]
          updated_at?: string
        }
        Relationships: []
      }
      notification_deliveries: {
        Row: {
          attempt_count: number
          channel: Database["public"]["Enums"]["delivery_channel"]
          created_at: string
          error_code: string | null
          error_message: string | null
          id: string
          idempotency_key: string | null
          last_attempt_at: string
          notification_id: string
          provider_message_id: string | null
          recipient_address: string | null
          status: Database["public"]["Enums"]["delivery_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          channel: Database["public"]["Enums"]["delivery_channel"]
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          last_attempt_at?: string
          notification_id: string
          provider_message_id?: string | null
          recipient_address?: string | null
          status?: Database["public"]["Enums"]["delivery_status"]
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          channel?: Database["public"]["Enums"]["delivery_channel"]
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          last_attempt_at?: string
          notification_id?: string
          provider_message_id?: string | null
          recipient_address?: string | null
          status?: Database["public"]["Enums"]["delivery_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_deliveries_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_events: {
        Row: {
          actor_user_id: string | null
          application_id: string | null
          candidate_match_id: string | null
          candidate_profile_id: string | null
          created_at: string
          event_type: Database["public"]["Enums"]["event_type"]
          id: string
          idempotency_key: string
          organization_id: string | null
          payload: NonNullable<Json>
          position_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          application_id?: string | null
          candidate_match_id?: string | null
          candidate_profile_id?: string | null
          created_at?: string
          event_type: Database["public"]["Enums"]["event_type"]
          id?: string
          idempotency_key: string
          organization_id?: string | null
          payload?: NonNullable<Json>
          position_id?: string | null
        }
        Update: {
          actor_user_id?: string | null
          application_id?: string | null
          candidate_match_id?: string | null
          candidate_profile_id?: string | null
          created_at?: string
          event_type?: Database["public"]["Enums"]["event_type"]
          id?: string
          idempotency_key?: string
          organization_id?: string | null
          payload?: NonNullable<Json>
          position_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notification_events_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "notification_events_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "notification_events_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "notification_events_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      notification_suppressions: {
        Row: {
          created_at: string
          created_by: string | null
          email: string
          id: string
          reason: string | null
          released_at: string | null
          released_by: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          email: string
          id?: string
          reason?: string | null
          released_at?: string | null
          released_by?: string | null
          source?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string
          id?: string
          reason?: string | null
          released_at?: string | null
          released_by?: string | null
          source?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          audience: Database["public"]["Enums"]["notification_audience"]
          body: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          event_id: string | null
          event_type: Database["public"]["Enums"]["event_type"]
          id: string
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          link_path: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          organization_id: string | null
          read_at: string | null
          recipient_user_id: string
          resolved_at: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          audience: Database["public"]["Enums"]["notification_audience"]
          body?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          event_id?: string | null
          event_type: Database["public"]["Enums"]["event_type"]
          id?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          link_path?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          organization_id?: string | null
          read_at?: string | null
          recipient_user_id: string
          resolved_at?: string | null
          title: string
        }
        Update: {
          audience?: Database["public"]["Enums"]["notification_audience"]
          body?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          event_id?: string | null
          event_type?: Database["public"]["Enums"]["event_type"]
          id?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          link_path?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          organization_id?: string | null
          read_at?: string | null
          recipient_user_id?: string
          resolved_at?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "notification_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "v_activity_feed"
            referencedColumns: ["event_id"]
          },
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      org_availability_windows: {
        Row: {
          created_at: string
          created_by: string | null
          end_minute: number
          id: string
          organization_id: string
          start_minute: number
          timezone: string
          updated_at: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          end_minute: number
          id?: string
          organization_id: string
          start_minute: number
          timezone?: string
          updated_at?: string
          weekday: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          end_minute?: number
          id?: string
          organization_id?: string
          start_minute?: number
          timezone?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "org_availability_windows_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_availability_windows_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_availability_windows_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      org_scheduling_settings: {
        Row: {
          availability_window_days: number
          calendly_url: string | null
          created_at: string
          default_timezone: string
          organization_id: string
          require_admin_coordination: boolean
          scheduling_method: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          availability_window_days?: number
          calendly_url?: string | null
          created_at?: string
          default_timezone?: string
          organization_id: string
          require_admin_coordination?: boolean
          scheduling_method?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          availability_window_days?: number
          calendly_url?: string | null
          created_at?: string
          default_timezone?: string
          organization_id?: string
          require_admin_coordination?: boolean
          scheduling_method?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "org_scheduling_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_scheduling_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_scheduling_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      organizations: {
        Row: {
          archived_at: string | null
          billing_interval: string | null
          billing_period_end: string | null
          billing_period_start: string | null
          brand_accent_color: string | null
          brand_display_name: string | null
          brand_primary_color: string | null
          client_experience_v2: boolean
          client_seat_limit: number
          created_at: string
          created_by_audit: boolean | null
          dashboard_status: string
          domain: string | null
          expires_at: string | null
          headquarters: string | null
          id: string
          industry: string | null
          internal_notes: string | null
          is_demo: boolean
          is_internal: boolean
          is_qa: boolean
          is_test_record: boolean
          last_client_update_sent_at: string | null
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          locations: string | null
          logo_url: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          name: string
          name_normalized: string | null
          onboarding_status: string
          parent_organization_id: string | null
          phone: string | null
          pilot_admin_override: boolean
          pilot_completed_at: string | null
          pilot_ends_at: string | null
          pilot_override_at: string | null
          pilot_override_by: string | null
          pilot_override_reason: string | null
          pilot_position_id: string | null
          pilot_started_at: string | null
          pilot_status: string
          pilot_used: boolean
          plan_name: string | null
          primary_contact_email: string | null
          primary_contact_name: string | null
          renewal_date: string | null
          status: Database["public"]["Enums"]["org_status"]
          test_run_id: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          billing_interval?: string | null
          billing_period_end?: string | null
          billing_period_start?: string | null
          brand_accent_color?: string | null
          brand_display_name?: string | null
          brand_primary_color?: string | null
          client_experience_v2?: boolean
          client_seat_limit?: number
          created_at?: string
          created_by_audit?: boolean | null
          dashboard_status?: string
          domain?: string | null
          expires_at?: string | null
          headquarters?: string | null
          id?: string
          industry?: string | null
          internal_notes?: string | null
          is_demo?: boolean
          is_internal?: boolean
          is_qa?: boolean
          is_test_record?: boolean
          last_client_update_sent_at?: string | null
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          locations?: string | null
          logo_url?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          name: string
          name_normalized?: never
          onboarding_status?: string
          parent_organization_id?: string | null
          phone?: string | null
          pilot_admin_override?: boolean
          pilot_completed_at?: string | null
          pilot_ends_at?: string | null
          pilot_override_at?: string | null
          pilot_override_by?: string | null
          pilot_override_reason?: string | null
          pilot_position_id?: string | null
          pilot_started_at?: string | null
          pilot_status?: string
          pilot_used?: boolean
          plan_name?: string | null
          primary_contact_email?: string | null
          primary_contact_name?: string | null
          renewal_date?: string | null
          status?: Database["public"]["Enums"]["org_status"]
          test_run_id?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          archived_at?: string | null
          billing_interval?: string | null
          billing_period_end?: string | null
          billing_period_start?: string | null
          brand_accent_color?: string | null
          brand_display_name?: string | null
          brand_primary_color?: string | null
          client_experience_v2?: boolean
          client_seat_limit?: number
          created_at?: string
          created_by_audit?: boolean | null
          dashboard_status?: string
          domain?: string | null
          expires_at?: string | null
          headquarters?: string | null
          id?: string
          industry?: string | null
          internal_notes?: string | null
          is_demo?: boolean
          is_internal?: boolean
          is_qa?: boolean
          is_test_record?: boolean
          last_client_update_sent_at?: string | null
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          locations?: string | null
          logo_url?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          name?: string
          name_normalized?: never
          onboarding_status?: string
          parent_organization_id?: string | null
          phone?: string | null
          pilot_admin_override?: boolean
          pilot_completed_at?: string | null
          pilot_ends_at?: string | null
          pilot_override_at?: string | null
          pilot_override_by?: string | null
          pilot_override_reason?: string | null
          pilot_position_id?: string | null
          pilot_started_at?: string | null
          pilot_status?: string
          pilot_used?: boolean
          plan_name?: string | null
          primary_contact_email?: string | null
          primary_contact_name?: string | null
          renewal_date?: string | null
          status?: Database["public"]["Enums"]["org_status"]
          test_run_id?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organizations_parent_organization_id_fkey"
            columns: ["parent_organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organizations_parent_organization_id_fkey"
            columns: ["parent_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organizations_parent_organization_id_fkey"
            columns: ["parent_organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      outreach_campaigns: {
        Row: {
          channel: Database["public"]["Enums"]["outreach_channel"]
          channels: Database["public"]["Enums"]["outreach_channel"][]
          created_at: string
          ended_at: string | null
          external_ref: string | null
          id: string
          is_test_record: boolean
          manual_contacted: number | null
          manual_engaged: number | null
          manual_identified: number | null
          manual_replied: number | null
          name: string
          next_action: string | null
          next_action_at: string | null
          notes: string | null
          organization_id: string
          owner_user_id: string | null
          position_id: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["outreach_campaign_status"]
          target_count: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel: Database["public"]["Enums"]["outreach_channel"]
          channels?: Database["public"]["Enums"]["outreach_channel"][]
          created_at?: string
          ended_at?: string | null
          external_ref?: string | null
          id?: string
          is_test_record?: boolean
          manual_contacted?: number | null
          manual_engaged?: number | null
          manual_identified?: number | null
          manual_replied?: number | null
          name: string
          next_action?: string | null
          next_action_at?: string | null
          notes?: string | null
          organization_id: string
          owner_user_id?: string | null
          position_id?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["outreach_campaign_status"]
          target_count?: number | null
          updated_at?: string
        }
        Update: {
          channel?: Database["public"]["Enums"]["outreach_channel"]
          channels?: Database["public"]["Enums"]["outreach_channel"][]
          created_at?: string
          ended_at?: string | null
          external_ref?: string | null
          id?: string
          is_test_record?: boolean
          manual_contacted?: number | null
          manual_engaged?: number | null
          manual_identified?: number | null
          manual_replied?: number | null
          name?: string
          next_action?: string | null
          next_action_at?: string | null
          notes?: string | null
          organization_id?: string
          owner_user_id?: string | null
          position_id?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["outreach_campaign_status"]
          target_count?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "outreach_campaigns_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_campaigns_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_campaigns_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "outreach_campaigns_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "outreach_campaigns_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_campaigns_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_campaigns_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_campaigns_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      outreach_channel_rules: {
        Row: {
          channel: Database["public"]["Enums"]["outreach_channel"]
          created_at: string
          enabled: boolean
          id: string
          max_contacts_per_person: number
          organization_id: string
          updated_at: string
          window_hours: number
        }
        ComputedFields: never
        Insert: {
          channel: Database["public"]["Enums"]["outreach_channel"]
          created_at?: string
          enabled?: boolean
          id?: string
          max_contacts_per_person?: number
          organization_id: string
          updated_at?: string
          window_hours?: number
        }
        Update: {
          channel?: Database["public"]["Enums"]["outreach_channel"]
          created_at?: string
          enabled?: boolean
          id?: string
          max_contacts_per_person?: number
          organization_id?: string
          updated_at?: string
          window_hours?: number
        }
        Relationships: [
          {
            foreignKeyName: "outreach_channel_rules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_channel_rules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_channel_rules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      outreach_opt_outs: {
        Row: {
          candidate_profile_id: string | null
          channel: Database["public"]["Enums"]["outreach_channel"] | null
          created_at: string
          email: string | null
          id: string
          organization_id: string | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_profile_id?: string | null
          channel?: Database["public"]["Enums"]["outreach_channel"] | null
          created_at?: string
          email?: string | null
          id?: string
          organization_id?: string | null
          reason?: string | null
        }
        Update: {
          candidate_profile_id?: string | null
          channel?: Database["public"]["Enums"]["outreach_channel"] | null
          created_at?: string
          email?: string | null
          id?: string
          organization_id?: string | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outreach_opt_outs_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_opt_outs_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_opt_outs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_opt_outs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_opt_outs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      outreach_touches: {
        Row: {
          application_id: string | null
          blocked_reason: string | null
          body: string | null
          campaign_id: string
          candidate_profile_id: string | null
          channel: Database["public"]["Enums"]["outreach_channel"]
          conversation_id: string | null
          created_at: string
          delivered_at: string | null
          direction: string
          engagement_state:
            | Database["public"]["Enums"]["outreach_engagement_state"]
            | null
          error: string | null
          id: string
          is_test_record: boolean
          organization_id: string
          replied_at: string | null
          reply_body: string | null
          reply_category:
            | Database["public"]["Enums"]["outreach_reply_category"]
            | null
          sent_at: string | null
          sequence_step: number | null
          state: Database["public"]["Enums"]["outreach_touch_state"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          blocked_reason?: string | null
          body?: string | null
          campaign_id: string
          candidate_profile_id?: string | null
          channel: Database["public"]["Enums"]["outreach_channel"]
          conversation_id?: string | null
          created_at?: string
          delivered_at?: string | null
          direction?: string
          engagement_state?:
            | Database["public"]["Enums"]["outreach_engagement_state"]
            | null
          error?: string | null
          id?: string
          is_test_record?: boolean
          organization_id: string
          replied_at?: string | null
          reply_body?: string | null
          reply_category?:
            | Database["public"]["Enums"]["outreach_reply_category"]
            | null
          sent_at?: string | null
          sequence_step?: number | null
          state?: Database["public"]["Enums"]["outreach_touch_state"]
          updated_at?: string
        }
        Update: {
          application_id?: string | null
          blocked_reason?: string | null
          body?: string | null
          campaign_id?: string
          candidate_profile_id?: string | null
          channel?: Database["public"]["Enums"]["outreach_channel"]
          conversation_id?: string | null
          created_at?: string
          delivered_at?: string | null
          direction?: string
          engagement_state?:
            | Database["public"]["Enums"]["outreach_engagement_state"]
            | null
          error?: string | null
          id?: string
          is_test_record?: boolean
          organization_id?: string
          replied_at?: string | null
          reply_body?: string | null
          reply_category?:
            | Database["public"]["Enums"]["outreach_reply_category"]
            | null
          sent_at?: string | null
          sequence_step?: number | null
          state?: Database["public"]["Enums"]["outreach_touch_state"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "outreach_touches_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_touches_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
          {
            foreignKeyName: "outreach_touches_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "outreach_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_touches_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_outreach_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_touches_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_touches_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_touches_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_touches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_touches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_touches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      parse_field_reviews: {
        Row: {
          candidate_match_id: string
          candidate_profile_id: string | null
          created_at: string
          field_label: string | null
          field_path: string
          human_value: Json | null
          id: string
          located: boolean
          machine_value: Json | null
          organization_id: string | null
          review_state: string
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_note: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_match_id: string
          candidate_profile_id?: string | null
          created_at?: string
          field_label?: string | null
          field_path: string
          human_value?: Json | null
          id?: string
          located?: boolean
          machine_value?: Json | null
          organization_id?: string | null
          review_state?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_note?: string | null
          updated_at?: string
        }
        Update: {
          candidate_match_id?: string
          candidate_profile_id?: string | null
          created_at?: string
          field_label?: string | null
          field_path?: string
          human_value?: Json | null
          id?: string
          located?: boolean
          machine_value?: Json | null
          organization_id?: string | null
          review_state?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_note?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "parse_field_reviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parse_field_reviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parse_field_reviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parse_field_reviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parse_field_reviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parse_field_reviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "parse_field_reviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "parse_field_reviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "parse_field_reviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "parse_field_reviews_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "parse_field_reviews_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parse_field_reviews_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parse_field_reviews_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parse_field_reviews_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parse_field_reviews_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          id: string
          organization_id: string
          paid_at: string | null
          position_id: string | null
          price_id: string | null
          provider: string
          provider_customer_id: string | null
          provider_environment: string
          provider_reference: string | null
          raw_event: Json | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
          webhook_event_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          id?: string
          organization_id: string
          paid_at?: string | null
          position_id?: string | null
          price_id?: string | null
          provider?: string
          provider_customer_id?: string | null
          provider_environment?: string
          provider_reference?: string | null
          raw_event?: Json | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          webhook_event_id?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          organization_id?: string
          paid_at?: string | null
          position_id?: string | null
          price_id?: string | null
          provider?: string
          provider_customer_id?: string | null
          provider_environment?: string
          provider_reference?: string | null
          raw_event?: Json | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          webhook_event_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "payments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "payments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      pilot_claims: {
        Row: {
          blocked: boolean
          blocked_reason: string | null
          company_domain: string | null
          company_name: string
          company_name_normalized: string
          contact_email: string | null
          created_at: string
          email_domain: string | null
          exception_at: string | null
          exception_by: string | null
          exception_granted: boolean
          exception_kind: string | null
          exception_reason: string | null
          id: string
          intake_submission_id: string | null
          matched_claim_id: string | null
          organization_id: string | null
          position_id: string | null
          status: string
          trace_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean
          blocked_reason?: string | null
          company_domain?: string | null
          company_name: string
          company_name_normalized: string
          contact_email?: string | null
          created_at?: string
          email_domain?: string | null
          exception_at?: string | null
          exception_by?: string | null
          exception_granted?: boolean
          exception_kind?: string | null
          exception_reason?: string | null
          id?: string
          intake_submission_id?: string | null
          matched_claim_id?: string | null
          organization_id?: string | null
          position_id?: string | null
          status?: string
          trace_id?: string | null
          updated_at?: string
        }
        Update: {
          blocked?: boolean
          blocked_reason?: string | null
          company_domain?: string | null
          company_name?: string
          company_name_normalized?: string
          contact_email?: string | null
          created_at?: string
          email_domain?: string | null
          exception_at?: string | null
          exception_by?: string | null
          exception_granted?: boolean
          exception_kind?: string | null
          exception_reason?: string | null
          id?: string
          intake_submission_id?: string | null
          matched_claim_id?: string | null
          organization_id?: string | null
          position_id?: string | null
          status?: string
          trace_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pilot_claims_intake_submission_id_fkey"
            columns: ["intake_submission_id"]
            isOneToOne: false
            referencedRelation: "intake_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_claims_matched_claim_id_fkey"
            columns: ["matched_claim_id"]
            isOneToOne: false
            referencedRelation: "pilot_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_claims_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_claims_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_claims_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "pilot_claims_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "pilot_claims_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_claims_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_claims_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pilot_claims_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      plan_entitlements: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          organization_id: string
          plan_label: string
          price_id: string
          provider_environment: string
          provider_reference: string | null
          roles_total: number | null
          roles_used: number
          source: string
          source_event_id: string | null
          starts_at: string
          status: string
          subscription_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          organization_id: string
          plan_label: string
          price_id: string
          provider_environment?: string
          provider_reference?: string | null
          roles_total?: number | null
          roles_used?: number
          source: string
          source_event_id?: string | null
          starts_at?: string
          status?: string
          subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          organization_id?: string
          plan_label?: string
          price_id?: string
          provider_environment?: string
          provider_reference?: string | null
          roles_total?: number | null
          roles_used?: number
          source?: string
          source_event_id?: string | null
          starts_at?: string
          status?: string
          subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_entitlements_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_entitlements_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_entitlements_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "plan_entitlements_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      position_commitments: {
        Row: {
          baseline_at: string
          created_at: string
          created_by: string | null
          first_shortlist_days: number
          id: string
          interview_slots_hours: number
          notes: string | null
          organization_id: string
          position_id: string
          shortlist_size: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          baseline_at?: string
          created_at?: string
          created_by?: string | null
          first_shortlist_days?: number
          id?: string
          interview_slots_hours?: number
          notes?: string | null
          organization_id: string
          position_id: string
          shortlist_size?: number
          updated_at?: string
        }
        Update: {
          baseline_at?: string
          created_at?: string
          created_by?: string | null
          first_shortlist_days?: number
          id?: string
          interview_slots_hours?: number
          notes?: string | null
          organization_id?: string
          position_id?: string
          shortlist_size?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "position_commitments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_commitments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_commitments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "position_commitments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "position_commitments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_commitments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_commitments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_commitments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      position_hiring_company: {
        Row: {
          context_note: string | null
          hiring_company_name: string
          position_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          context_note?: string | null
          hiring_company_name: string
          position_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          context_note?: string | null
          hiring_company_name?: string
          position_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "position_hiring_company_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "position_hiring_company_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_hiring_company_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_hiring_company_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_hiring_company_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      position_info_requests: {
        Row: {
          answer: string | null
          answered_at: string | null
          answered_by: string | null
          brief_field: string
          created_at: string
          id: string
          organization_id: string
          position_id: string | null
          question: string
          requested_by: string | null
          status: string
          unblocks: string | null
          updated_at: string
          why_needed: string | null
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          answered_at?: string | null
          answered_by?: string | null
          brief_field: string
          created_at?: string
          id?: string
          organization_id: string
          position_id?: string | null
          question: string
          requested_by?: string | null
          status?: string
          unblocks?: string | null
          updated_at?: string
          why_needed?: string | null
        }
        Update: {
          answer?: string | null
          answered_at?: string | null
          answered_by?: string | null
          brief_field?: string
          created_at?: string
          id?: string
          organization_id?: string
          position_id?: string | null
          question?: string
          requested_by?: string | null
          status?: string
          unblocks?: string | null
          updated_at?: string
          why_needed?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "position_info_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_info_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_info_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "position_info_requests_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "position_info_requests_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_info_requests_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_info_requests_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_info_requests_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      position_locations: {
        Row: {
          city: string | null
          country: string
          country_code: string
          created_at: string
          display_order: number
          headcount: number | null
          id: string
          is_primary: boolean
          notes: string | null
          onsite_days_per_week: number | null
          organization_id: string
          position_id: string
          region: string | null
          timezone: string | null
          updated_at: string
          work_model: Database["public"]["Enums"]["work_model"]
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          country: string
          country_code: string
          created_at?: string
          display_order?: number
          headcount?: number | null
          id?: string
          is_primary?: boolean
          notes?: string | null
          onsite_days_per_week?: number | null
          organization_id: string
          position_id: string
          region?: string | null
          timezone?: string | null
          updated_at?: string
          work_model?: Database["public"]["Enums"]["work_model"]
        }
        Update: {
          city?: string | null
          country?: string
          country_code?: string
          created_at?: string
          display_order?: number
          headcount?: number | null
          id?: string
          is_primary?: boolean
          notes?: string | null
          onsite_days_per_week?: number | null
          organization_id?: string
          position_id?: string
          region?: string | null
          timezone?: string | null
          updated_at?: string
          work_model?: Database["public"]["Enums"]["work_model"]
        }
        Relationships: [
          {
            foreignKeyName: "position_locations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_locations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_locations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "position_locations_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "position_locations_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_locations_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_locations_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_locations_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      position_private_links: {
        Row: {
          created_at: string
          created_by: string
          enabled: boolean
          id: string
          position_id: string
          rotated_at: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          enabled?: boolean
          id?: string
          position_id: string
          rotated_at?: string | null
          token: string
        }
        Update: {
          created_at?: string
          created_by?: string
          enabled?: boolean
          id?: string
          position_id?: string
          rotated_at?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "position_private_links_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "position_private_links_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_private_links_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_private_links_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_private_links_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      position_sourcing_plans: {
        Row: {
          created_at: string
          exceptions: string | null
          id: string
          job_board_status: string
          last_reviewed_at: string | null
          next_action: string | null
          next_action_at: string | null
          organization_id: string
          owner_user_id: string | null
          position_id: string
          sponsored_status: string
          strategy_notes: string | null
          strategy_status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exceptions?: string | null
          id?: string
          job_board_status?: string
          last_reviewed_at?: string | null
          next_action?: string | null
          next_action_at?: string | null
          organization_id: string
          owner_user_id?: string | null
          position_id: string
          sponsored_status?: string
          strategy_notes?: string | null
          strategy_status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          exceptions?: string | null
          id?: string
          job_board_status?: string
          last_reviewed_at?: string | null
          next_action?: string | null
          next_action_at?: string | null
          organization_id?: string
          owner_user_id?: string | null
          position_id?: string
          sponsored_status?: string
          strategy_notes?: string | null
          strategy_status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "position_sourcing_plans_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_sourcing_plans_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_sourcing_plans_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "position_sourcing_plans_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "position_sourcing_plans_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_sourcing_plans_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_sourcing_plans_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_sourcing_plans_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      position_versions: {
        Row: {
          compensation: Json | null
          created_at: string
          created_by: string | null
          dealbreakers: NonNullable<Json>
          description: string | null
          id: string
          intake_context: Json | null
          organization_id: string
          position_id: string
          preferred_requirements: NonNullable<Json>
          requirements: NonNullable<Json>
          snapshot: NonNullable<Json>
          title: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          compensation?: Json | null
          created_at?: string
          created_by?: string | null
          dealbreakers?: NonNullable<Json>
          description?: string | null
          id?: string
          intake_context?: Json | null
          organization_id: string
          position_id: string
          preferred_requirements?: NonNullable<Json>
          requirements?: NonNullable<Json>
          snapshot?: NonNullable<Json>
          title: string
          version_number: number
        }
        Update: {
          compensation?: Json | null
          created_at?: string
          created_by?: string | null
          dealbreakers?: NonNullable<Json>
          description?: string | null
          id?: string
          intake_context?: Json | null
          organization_id?: string
          position_id?: string
          preferred_requirements?: NonNullable<Json>
          requirements?: NonNullable<Json>
          snapshot?: NonNullable<Json>
          title?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "position_versions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_versions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_versions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "position_versions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "position_versions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_versions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_versions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_versions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      positions: {
        Row: {
          approved_at: string | null
          attention_reviewed_at: string | null
          backup_owner_assigned_at: string | null
          backup_owner_user_id: string | null
          blueprint: NonNullable<Json>
          blueprint_attempts: number
          blueprint_confirmed_at: string | null
          blueprint_error: string | null
          blueprint_generated_at: string | null
          blueprint_model: string | null
          blueprint_status: string
          business_unit: string | null
          channel_plan: Json | null
          closed_at: string | null
          closed_by: string | null
          closure_note: string | null
          closure_reason: string | null
          company_research: NonNullable<Json>
          compensation: NonNullable<Json>
          compensation_collected: boolean
          compensation_visibility: string
          content_version: number
          covered_by_entitlement_id: string | null
          created_at: string
          created_by: string | null
          created_by_audit: boolean | null
          dealbreakers: NonNullable<Json>
          department: string | null
          description: string | null
          employment_type: Database["public"]["Enums"]["employment_type"] | null
          evaluation_weights: NonNullable<Json>
          expires_at: string | null
          id: string
          intake_context: NonNullable<Json>
          intensity: Database["public"]["Enums"]["role_intensity"]
          is_test_record: boolean
          jd_file_name: string | null
          jd_file_path: string | null
          jd_file_size: number | null
          jd_source: string | null
          jd_text: string | null
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          location: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          needs_reassignment: boolean
          openings: number
          organization_id: string
          owner_assigned_at: string | null
          owner_user_id: string | null
          payment_status: Database["public"]["Enums"]["payment_status"]
          preferred_requirements: NonNullable<Json>
          primary_timezone: string | null
          publish_ready_at: string | null
          published_at: string | null
          reassignment_flagged_at: string | null
          reassignment_reason: string | null
          reference_code: string | null
          region: string | null
          requirements: NonNullable<Json>
          rescore_requested_at: string | null
          rescore_state: string
          restart_expected_on: string | null
          scoring_mode: string
          scoring_signature: string | null
          search_live_at: string | null
          search_live_email_at: string | null
          seniority: string | null
          start_approval_reason: string | null
          start_approved_at: string | null
          start_approved_by: string | null
          status: Database["public"]["Enums"]["position_status"]
          structured_screening_enabled: boolean
          structured_screening_enabled_at: string | null
          structured_screening_preview_token: string | null
          submitted_at: string | null
          target_start_date: string | null
          test_run_id: string | null
          timezone_overlap_hours: number | null
          title: string
          travel_expectation: string | null
          updated_at: string
          visibility: Database["public"]["Enums"]["position_visibility"]
          work_authorization: NonNullable<Json>
          work_model: Database["public"]["Enums"]["work_model"] | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          attention_reviewed_at?: string | null
          backup_owner_assigned_at?: string | null
          backup_owner_user_id?: string | null
          blueprint?: NonNullable<Json>
          blueprint_attempts?: number
          blueprint_confirmed_at?: string | null
          blueprint_error?: string | null
          blueprint_generated_at?: string | null
          blueprint_model?: string | null
          blueprint_status?: string
          business_unit?: string | null
          channel_plan?: Json | null
          closed_at?: string | null
          closed_by?: string | null
          closure_note?: string | null
          closure_reason?: string | null
          company_research?: NonNullable<Json>
          compensation?: NonNullable<Json>
          compensation_collected?: boolean
          compensation_visibility?: string
          content_version?: number
          covered_by_entitlement_id?: string | null
          created_at?: string
          created_by?: string | null
          created_by_audit?: boolean | null
          dealbreakers?: NonNullable<Json>
          department?: string | null
          description?: string | null
          employment_type?:
            | Database["public"]["Enums"]["employment_type"]
            | null
          evaluation_weights?: NonNullable<Json>
          expires_at?: string | null
          id?: string
          intake_context?: NonNullable<Json>
          intensity?: Database["public"]["Enums"]["role_intensity"]
          is_test_record?: boolean
          jd_file_name?: string | null
          jd_file_path?: string | null
          jd_file_size?: number | null
          jd_source?: string | null
          jd_text?: string | null
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          location?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          needs_reassignment?: boolean
          openings?: number
          organization_id: string
          owner_assigned_at?: string | null
          owner_user_id?: string | null
          payment_status?: Database["public"]["Enums"]["payment_status"]
          preferred_requirements?: NonNullable<Json>
          primary_timezone?: string | null
          publish_ready_at?: string | null
          published_at?: string | null
          reassignment_flagged_at?: string | null
          reassignment_reason?: string | null
          reference_code?: string | null
          region?: string | null
          requirements?: NonNullable<Json>
          rescore_requested_at?: string | null
          rescore_state?: string
          restart_expected_on?: string | null
          scoring_mode?: string
          scoring_signature?: string | null
          search_live_at?: string | null
          search_live_email_at?: string | null
          seniority?: string | null
          start_approval_reason?: string | null
          start_approved_at?: string | null
          start_approved_by?: string | null
          status?: Database["public"]["Enums"]["position_status"]
          structured_screening_enabled?: boolean
          structured_screening_enabled_at?: string | null
          structured_screening_preview_token?: string | null
          submitted_at?: string | null
          target_start_date?: string | null
          test_run_id?: string | null
          timezone_overlap_hours?: number | null
          title: string
          travel_expectation?: string | null
          updated_at?: string
          visibility?: Database["public"]["Enums"]["position_visibility"]
          work_authorization?: NonNullable<Json>
          work_model?: Database["public"]["Enums"]["work_model"] | null
        }
        Update: {
          approved_at?: string | null
          attention_reviewed_at?: string | null
          backup_owner_assigned_at?: string | null
          backup_owner_user_id?: string | null
          blueprint?: NonNullable<Json>
          blueprint_attempts?: number
          blueprint_confirmed_at?: string | null
          blueprint_error?: string | null
          blueprint_generated_at?: string | null
          blueprint_model?: string | null
          blueprint_status?: string
          business_unit?: string | null
          channel_plan?: Json | null
          closed_at?: string | null
          closed_by?: string | null
          closure_note?: string | null
          closure_reason?: string | null
          company_research?: NonNullable<Json>
          compensation?: NonNullable<Json>
          compensation_collected?: boolean
          compensation_visibility?: string
          content_version?: number
          covered_by_entitlement_id?: string | null
          created_at?: string
          created_by?: string | null
          created_by_audit?: boolean | null
          dealbreakers?: NonNullable<Json>
          department?: string | null
          description?: string | null
          employment_type?:
            | Database["public"]["Enums"]["employment_type"]
            | null
          evaluation_weights?: NonNullable<Json>
          expires_at?: string | null
          id?: string
          intake_context?: NonNullable<Json>
          intensity?: Database["public"]["Enums"]["role_intensity"]
          is_test_record?: boolean
          jd_file_name?: string | null
          jd_file_path?: string | null
          jd_file_size?: number | null
          jd_source?: string | null
          jd_text?: string | null
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          location?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          needs_reassignment?: boolean
          openings?: number
          organization_id?: string
          owner_assigned_at?: string | null
          owner_user_id?: string | null
          payment_status?: Database["public"]["Enums"]["payment_status"]
          preferred_requirements?: NonNullable<Json>
          primary_timezone?: string | null
          publish_ready_at?: string | null
          published_at?: string | null
          reassignment_flagged_at?: string | null
          reassignment_reason?: string | null
          reference_code?: string | null
          region?: string | null
          requirements?: NonNullable<Json>
          rescore_requested_at?: string | null
          rescore_state?: string
          restart_expected_on?: string | null
          scoring_mode?: string
          scoring_signature?: string | null
          search_live_at?: string | null
          search_live_email_at?: string | null
          seniority?: string | null
          start_approval_reason?: string | null
          start_approved_at?: string | null
          start_approved_by?: string | null
          status?: Database["public"]["Enums"]["position_status"]
          structured_screening_enabled?: boolean
          structured_screening_enabled_at?: string | null
          structured_screening_preview_token?: string | null
          submitted_at?: string | null
          target_start_date?: string | null
          test_run_id?: string | null
          timezone_overlap_hours?: number | null
          title?: string
          travel_expectation?: string | null
          updated_at?: string
          visibility?: Database["public"]["Enums"]["position_visibility"]
          work_authorization?: NonNullable<Json>
          work_model?: Database["public"]["Enums"]["work_model"] | null
        }
        Relationships: [
          {
            foreignKeyName: "positions_covered_by_entitlement_id_fkey"
            columns: ["covered_by_entitlement_id"]
            isOneToOne: false
            referencedRelation: "plan_entitlements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      processing_jobs: {
        Row: {
          attempts: number
          completed_at: string | null
          created_at: string
          entity_id: string
          entity_type: string
          error_code: string | null
          error_message: string | null
          id: string
          job_type: string
          started_at: string | null
          status: Database["public"]["Enums"]["job_status"]
          trace_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          entity_id: string
          entity_type: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          job_type: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          trace_id?: string | null
        }
        Update: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          job_type?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          trace_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          auth_user_id: string
          client_onboarding_dismissed_at: string | null
          created_at: string
          created_by_audit: boolean | null
          email: string
          expires_at: string | null
          full_name: string | null
          id: string
          is_test_record: boolean
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          locale: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          phone: string | null
          show_test_records: boolean
          status: Database["public"]["Enums"]["profile_status"]
          test_run_id: string | null
          timezone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_user_id: string
          client_onboarding_dismissed_at?: string | null
          created_at?: string
          created_by_audit?: boolean | null
          email: string
          expires_at?: string | null
          full_name?: string | null
          id?: string
          is_test_record?: boolean
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          locale?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          phone?: string | null
          show_test_records?: boolean
          status?: Database["public"]["Enums"]["profile_status"]
          test_run_id?: string | null
          timezone?: string | null
          updated_at?: string
        }
        Update: {
          auth_user_id?: string
          client_onboarding_dismissed_at?: string | null
          created_at?: string
          created_by_audit?: boolean | null
          email?: string
          expires_at?: string | null
          full_name?: string | null
          id?: string
          is_test_record?: boolean
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          locale?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          phone?: string | null
          show_test_records?: boolean
          status?: Database["public"]["Enums"]["profile_status"]
          test_run_id?: string | null
          timezone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      provider_usage_events: {
        Row: {
          bytes: number | null
          cost_estimate_micros: number | null
          entity_id: string | null
          entity_type: string | null
          error_code: string | null
          id: string
          latency_ms: number | null
          occurred_at: string
          operation: string
          organization_id: string | null
          provider: string
          success: boolean
          tokens_in: number | null
          tokens_out: number | null
          trace_id: string | null
        }
        ComputedFields: never
        Insert: {
          bytes?: number | null
          cost_estimate_micros?: number | null
          entity_id?: string | null
          entity_type?: string | null
          error_code?: string | null
          id?: string
          latency_ms?: number | null
          occurred_at?: string
          operation: string
          organization_id?: string | null
          provider: string
          success?: boolean
          tokens_in?: number | null
          tokens_out?: number | null
          trace_id?: string | null
        }
        Update: {
          bytes?: number | null
          cost_estimate_micros?: number | null
          entity_id?: string | null
          entity_type?: string | null
          error_code?: string | null
          id?: string
          latency_ms?: number | null
          occurred_at?: string
          operation?: string
          organization_id?: string | null
          provider?: string
          success?: boolean
          tokens_in?: number | null
          tokens_out?: number | null
          trace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "provider_usage_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_usage_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_usage_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      qa_purge_backup_20260819: {
        Row: {
          captured_at: string
          id: number
          row_data: NonNullable<Json>
          table_name: string
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          id?: number
          row_data: NonNullable<Json>
          table_name: string
        }
        Update: {
          captured_at?: string
          id?: number
          row_data?: NonNullable<Json>
          table_name?: string
        }
        Relationships: []
      }
      recruiting_spend_entries: {
        Row: {
          amount: number
          category: string
          created_at: string
          currency: string
          id: string
          note: string | null
          organization_id: string
          period_end: string
          period_start: string
          recorded_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category?: string
          created_at?: string
          currency?: string
          id?: string
          note?: string | null
          organization_id: string
          period_end: string
          period_start: string
          recorded_by?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          currency?: string
          id?: string
          note?: string | null
          organization_id?: string
          period_end?: string
          period_start?: string
          recorded_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruiting_spend_entries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruiting_spend_entries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruiting_spend_entries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      retention_policies: {
        Row: {
          action: string
          data_class: string
          entity: string
          id: string
          legal_basis: string
          notes: string | null
          retention_days: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action: string
          data_class: string
          entity: string
          id?: string
          legal_basis: string
          notes?: string | null
          retention_days?: number | null
          updated_at?: string
        }
        Update: {
          action?: string
          data_class?: string
          entity?: string
          id?: string
          legal_basis?: string
          notes?: string | null
          retention_days?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      retention_runs: {
        Row: {
          error: string | null
          finished_at: string | null
          id: string
          policy_id: string
          rows_affected: number | null
          started_at: string
          status: string
          trace_id: string | null
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          finished_at?: string | null
          id?: string
          policy_id: string
          rows_affected?: number | null
          started_at?: string
          status?: string
          trace_id?: string | null
        }
        Update: {
          error?: string | null
          finished_at?: string | null
          id?: string
          policy_id?: string
          rows_affected?: number | null
          started_at?: string
          status?: string
          trace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "retention_runs_policy_id_fkey"
            columns: ["policy_id"]
            isOneToOne: false
            referencedRelation: "retention_policies"
            referencedColumns: ["id"]
          },
        ]
      }
      role_memory: {
        Row: {
          author_display_name: string | null
          author_user_id: string
          body: string
          candidate_profile_id: string | null
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["role_memory_kind"]
          organization_id: string
          pinned: boolean
          position_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_display_name?: string | null
          author_user_id: string
          body: string
          candidate_profile_id?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["role_memory_kind"]
          organization_id: string
          pinned?: boolean
          position_id: string
          title: string
          updated_at?: string
        }
        Update: {
          author_display_name?: string | null
          author_user_id?: string
          body?: string
          candidate_profile_id?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["role_memory_kind"]
          organization_id?: string
          pinned?: boolean
          position_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_memory_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_memory_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_memory_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_memory_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_memory_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "role_memory_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "role_memory_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_memory_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_memory_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_memory_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      rubric_templates: {
        Row: {
          blueprint: NonNullable<Json>
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          industry: string | null
          is_active: boolean
          name: string
          role_family: string | null
          slug: string
          template_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blueprint?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          industry?: string | null
          is_active?: boolean
          name: string
          role_family?: string | null
          slug: string
          template_type: string
          updated_at?: string
        }
        Update: {
          blueprint?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          industry?: string | null
          is_active?: boolean
          name?: string
          role_family?: string | null
          slug?: string
          template_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      rubric_versions: {
        Row: {
          anchors: NonNullable<Json>
          approved_at: string | null
          approved_by: string | null
          calibration: NonNullable<Json>
          created_at: string
          created_by: string | null
          dimensions: NonNullable<Json>
          engine_version: string | null
          id: string
          label: string
          organization_id: string
          position_id: string
          qualifiers: NonNullable<Json>
          snapshot: NonNullable<Json>
          status: Database["public"]["Enums"]["rubric_version_status"]
          superseded_at: string | null
          updated_at: string
          version_number: number
          weights: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          anchors?: NonNullable<Json>
          approved_at?: string | null
          approved_by?: string | null
          calibration?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          dimensions?: NonNullable<Json>
          engine_version?: string | null
          id?: string
          label: string
          organization_id: string
          position_id: string
          qualifiers?: NonNullable<Json>
          snapshot?: NonNullable<Json>
          status?: Database["public"]["Enums"]["rubric_version_status"]
          superseded_at?: string | null
          updated_at?: string
          version_number: number
          weights?: NonNullable<Json>
        }
        Update: {
          anchors?: NonNullable<Json>
          approved_at?: string | null
          approved_by?: string | null
          calibration?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          dimensions?: NonNullable<Json>
          engine_version?: string | null
          id?: string
          label?: string
          organization_id?: string
          position_id?: string
          qualifiers?: NonNullable<Json>
          snapshot?: NonNullable<Json>
          status?: Database["public"]["Enums"]["rubric_version_status"]
          superseded_at?: string | null
          updated_at?: string
          version_number?: number
          weights?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "rubric_versions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rubric_versions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rubric_versions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "rubric_versions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "rubric_versions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rubric_versions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rubric_versions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rubric_versions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      sales_calls: {
        Row: {
          booked_by: string | null
          cancelled_at: string | null
          contact_email: string
          contact_name: string
          contact_phone: string | null
          created_at: string
          ics_uid: string
          id: string
          intake_submission_id: string | null
          notes: string | null
          organization_id: string
          position_id: string | null
          scheduled_end: string
          scheduled_start: string
          status: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booked_by?: string | null
          cancelled_at?: string | null
          contact_email: string
          contact_name: string
          contact_phone?: string | null
          created_at?: string
          ics_uid?: string
          id?: string
          intake_submission_id?: string | null
          notes?: string | null
          organization_id: string
          position_id?: string | null
          scheduled_end: string
          scheduled_start: string
          status?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          booked_by?: string | null
          cancelled_at?: string | null
          contact_email?: string
          contact_name?: string
          contact_phone?: string | null
          created_at?: string
          ics_uid?: string
          id?: string
          intake_submission_id?: string | null
          notes?: string | null
          organization_id?: string
          position_id?: string | null
          scheduled_end?: string
          scheduled_start?: string
          status?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_calls_intake_submission_id_fkey"
            columns: ["intake_submission_id"]
            isOneToOne: false
            referencedRelation: "intake_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_calls_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_calls_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_calls_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "sales_calls_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "sales_calls_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_calls_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_calls_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_calls_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      saved_views: {
        Row: {
          created_at: string
          filters: NonNullable<Json>
          id: string
          is_default: boolean
          is_shared: boolean
          last_used_at: string | null
          name: string
          organization_id: string | null
          surface: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filters?: NonNullable<Json>
          id?: string
          is_default?: boolean
          is_shared?: boolean
          last_used_at?: string | null
          name: string
          organization_id?: string | null
          surface: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          filters?: NonNullable<Json>
          id?: string
          is_default?: boolean
          is_shared?: boolean
          last_used_at?: string | null
          name?: string
          organization_id?: string | null
          surface?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_views_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_views_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_views_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      score_decisions: {
        Row: {
          actor_user_id: string | null
          approved_score: number | null
          candidate_match_id: string
          created_at: string
          decision_type: Database["public"]["Enums"]["score_decision_type"]
          id: string
          reason: string | null
          reason_code: string | null
          score_run_id: string
          stage_at_decision: string | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          approved_score?: number | null
          candidate_match_id: string
          created_at?: string
          decision_type: Database["public"]["Enums"]["score_decision_type"]
          id?: string
          reason?: string | null
          reason_code?: string | null
          score_run_id: string
          stage_at_decision?: string | null
        }
        Update: {
          actor_user_id?: string | null
          approved_score?: number | null
          candidate_match_id?: string
          created_at?: string
          decision_type?: Database["public"]["Enums"]["score_decision_type"]
          id?: string
          reason?: string | null
          reason_code?: string | null
          score_run_id?: string
          stage_at_decision?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "score_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "score_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "score_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "score_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "score_decisions_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "score_decisions_score_run_id_fkey"
            columns: ["score_run_id"]
            isOneToOne: false
            referencedRelation: "score_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_decisions_score_run_id_fkey"
            columns: ["score_run_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["score_run_id"]
          },
          {
            foreignKeyName: "score_decisions_score_run_id_fkey"
            columns: ["score_run_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["score_run_id"]
          },
        ]
      }
      score_reconcile_map_20260826: {
        Row: {
          created_at: string
          new_run_id: string
          new_score: number | null
          old_run_id: string
          old_score: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          new_run_id: string
          new_score?: number | null
          old_run_id: string
          old_score?: number | null
        }
        Update: {
          created_at?: string
          new_run_id?: string
          new_score?: number | null
          old_run_id?: string
          old_score?: number | null
        }
        Relationships: []
      }
      score_runs: {
        Row: {
          application_id: string
          applied_cap: number | null
          blueprint_version: string
          candidate_match_id: string
          candidate_profile_id: string
          candidate_submission_id: string
          cap_reason: string | null
          completed_at: string | null
          confidence: number | null
          contradiction_status: string | null
          created_by_audit: boolean
          engine_version: string
          error_code: string | null
          evaluation_method: string | null
          evidence: NonNullable<Json>
          evidence_confidence: number | null
          expires_at: string | null
          explanation: string | null
          final_score: number
          fit_band: string
          fit_label: string | null
          id: string
          input_hash: string | null
          is_test_record: boolean
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          must_have_coverage: number | null
          organization_id: string
          position_id: string
          preferred_coverage: number | null
          raw_score: number
          requirement_coverage: NonNullable<Json>
          result: NonNullable<Json>
          rubric_version_id: string
          score: number | null
          started_at: string | null
          status: Database["public"]["Enums"]["score_status"]
          superseded_at: string | null
          superseded_by_run_id: string | null
          superseded_reason: string | null
          test_run_id: string | null
          trace_id: string | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          applied_cap?: number | null
          blueprint_version: string
          candidate_match_id: string
          candidate_profile_id: string
          candidate_submission_id: string
          cap_reason?: string | null
          completed_at?: string | null
          confidence?: number | null
          contradiction_status?: string | null
          created_by_audit?: boolean
          engine_version: string
          error_code?: string | null
          evaluation_method?: string | null
          evidence?: NonNullable<Json>
          evidence_confidence?: number | null
          expires_at?: string | null
          explanation?: string | null
          final_score: number
          fit_band: string
          fit_label?: string | null
          id?: string
          input_hash?: string | null
          is_test_record?: boolean
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          must_have_coverage?: number | null
          organization_id: string
          position_id: string
          preferred_coverage?: number | null
          raw_score: number
          requirement_coverage?: NonNullable<Json>
          result?: NonNullable<Json>
          rubric_version_id: string
          score?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["score_status"]
          superseded_at?: string | null
          superseded_by_run_id?: string | null
          superseded_reason?: string | null
          test_run_id?: string | null
          trace_id?: string | null
        }
        Update: {
          application_id?: string
          applied_cap?: number | null
          blueprint_version?: string
          candidate_match_id?: string
          candidate_profile_id?: string
          candidate_submission_id?: string
          cap_reason?: string | null
          completed_at?: string | null
          confidence?: number | null
          contradiction_status?: string | null
          created_by_audit?: boolean
          engine_version?: string
          error_code?: string | null
          evaluation_method?: string | null
          evidence?: NonNullable<Json>
          evidence_confidence?: number | null
          expires_at?: string | null
          explanation?: string | null
          final_score?: number
          fit_band?: string
          fit_label?: string | null
          id?: string
          input_hash?: string | null
          is_test_record?: boolean
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          must_have_coverage?: number | null
          organization_id?: string
          position_id?: string
          preferred_coverage?: number | null
          raw_score?: number
          requirement_coverage?: NonNullable<Json>
          result?: NonNullable<Json>
          rubric_version_id?: string
          score?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["score_status"]
          superseded_at?: string | null
          superseded_by_run_id?: string | null
          superseded_reason?: string | null
          test_run_id?: string | null
          trace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "score_runs_application_fk"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_runs_application_fk"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
          {
            foreignKeyName: "score_runs_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_runs_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_runs_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_runs_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_runs_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_runs_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "score_runs_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "score_runs_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "score_runs_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "score_runs_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "score_runs_candidate_profile_fk"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_runs_candidate_profile_fk"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_runs_organization_fk"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_runs_organization_fk"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_runs_organization_fk"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "score_runs_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "score_runs_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_runs_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_runs_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_runs_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "score_runs_rubric_version_id_fkey"
            columns: ["rubric_version_id"]
            isOneToOne: false
            referencedRelation: "rubric_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_runs_superseded_by_run_id_fkey"
            columns: ["superseded_by_run_id"]
            isOneToOne: false
            referencedRelation: "score_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_runs_superseded_by_run_id_fkey"
            columns: ["superseded_by_run_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["score_run_id"]
          },
          {
            foreignKeyName: "score_runs_superseded_by_run_id_fkey"
            columns: ["superseded_by_run_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["score_run_id"]
          },
        ]
      }
      scoring_debug_events: {
        Row: {
          candidate_match_id: string
          created_at: string
          detail: NonNullable<Json>
          duration_ms: number | null
          engine_version: string
          error_message: string | null
          event_type: string
          id: string
          model_version: string | null
          organization_id: string
          retry_count: number
          rubric_criterion_key: string | null
          score_run_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_match_id: string
          created_at?: string
          detail?: NonNullable<Json>
          duration_ms?: number | null
          engine_version: string
          error_message?: string | null
          event_type: string
          id?: string
          model_version?: string | null
          organization_id: string
          retry_count?: number
          rubric_criterion_key?: string | null
          score_run_id: string
        }
        Update: {
          candidate_match_id?: string
          created_at?: string
          detail?: NonNullable<Json>
          duration_ms?: number | null
          engine_version?: string
          error_message?: string | null
          event_type?: string
          id?: string
          model_version?: string | null
          organization_id?: string
          retry_count?: number
          rubric_criterion_key?: string | null
          score_run_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scoring_debug_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_debug_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_debug_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_debug_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_debug_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_debug_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "scoring_debug_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "scoring_debug_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "scoring_debug_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "scoring_debug_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "scoring_debug_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_debug_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_debug_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "scoring_debug_events_score_run_id_fkey"
            columns: ["score_run_id"]
            isOneToOne: false
            referencedRelation: "score_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_debug_events_score_run_id_fkey"
            columns: ["score_run_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["score_run_id"]
          },
          {
            foreignKeyName: "scoring_debug_events_score_run_id_fkey"
            columns: ["score_run_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["score_run_id"]
          },
        ]
      }
      scoring_orphans: {
        Row: {
          candidate_match_id: string | null
          detail: NonNullable<Json>
          detected_at: string
          id: string
          organization_id: string | null
          reason: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          score_run_id: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_match_id?: string | null
          detail?: NonNullable<Json>
          detected_at?: string
          id?: string
          organization_id?: string | null
          reason: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          score_run_id?: string | null
        }
        Update: {
          candidate_match_id?: string | null
          detail?: NonNullable<Json>
          detected_at?: string
          id?: string
          organization_id?: string | null
          reason?: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          score_run_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scoring_orphans_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_orphans_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_orphans_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_orphans_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_orphans_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_orphans_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "scoring_orphans_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "scoring_orphans_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "scoring_orphans_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "scoring_orphans_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "scoring_orphans_score_run_id_fkey"
            columns: ["score_run_id"]
            isOneToOne: false
            referencedRelation: "score_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_orphans_score_run_id_fkey"
            columns: ["score_run_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["score_run_id"]
          },
          {
            foreignKeyName: "scoring_orphans_score_run_id_fkey"
            columns: ["score_run_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["score_run_id"]
          },
        ]
      }
      scoring_review_claims: {
        Row: {
          candidate_match_id: string
          claimed_at: string
          reviewer_user_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_match_id: string
          claimed_at?: string
          reviewer_user_id: string
        }
        Update: {
          candidate_match_id?: string
          claimed_at?: string
          reviewer_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scoring_review_claims_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_review_claims_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_review_claims_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_review_claims_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_review_claims_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_review_claims_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "scoring_review_claims_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "scoring_review_claims_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "scoring_review_claims_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "scoring_review_claims_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: true
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
        ]
      }
      screening_questions: {
        Row: {
          answer_type: Database["public"]["Enums"]["answer_type"]
          created_at: string
          dealbreaker: boolean
          display_order: number
          id: string
          legacy_source_id: string | null
          legacy_source_system: string | null
          legacy_source_table: string | null
          migrated_at: string | null
          migration_run_id: string | null
          migration_status:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version: string | null
          must_have: string | null
          options: Json | null
          position_id: string
          preferred_answer: Json | null
          question: string
          required: boolean
          scoring_dimension: string | null
          scoring_weight: number
          updated_at: string
          why_asked: string | null
        }
        ComputedFields: never
        Insert: {
          answer_type?: Database["public"]["Enums"]["answer_type"]
          created_at?: string
          dealbreaker?: boolean
          display_order?: number
          id?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          must_have?: string | null
          options?: Json | null
          position_id: string
          preferred_answer?: Json | null
          question: string
          required?: boolean
          scoring_dimension?: string | null
          scoring_weight?: number
          updated_at?: string
          why_asked?: string | null
        }
        Update: {
          answer_type?: Database["public"]["Enums"]["answer_type"]
          created_at?: string
          dealbreaker?: boolean
          display_order?: number
          id?: string
          legacy_source_id?: string | null
          legacy_source_system?: string | null
          legacy_source_table?: string | null
          migrated_at?: string | null
          migration_run_id?: string | null
          migration_status?:
            | Database["public"]["Enums"]["migration_row_status"]
            | null
          migration_version?: string | null
          must_have?: string | null
          options?: Json | null
          position_id?: string
          preferred_answer?: Json | null
          question?: string
          required?: boolean
          scoring_dimension?: string | null
          scoring_weight?: number
          updated_at?: string
          why_asked?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "screening_questions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "screening_questions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "screening_questions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "screening_questions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "screening_questions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      search_signals: {
        Row: {
          candidate_profile_id: string | null
          created_at: string
          currency: string | null
          id: string
          numeric_value: number | null
          observed_at: string
          organization_id: string | null
          payload: NonNullable<Json>
          person_id: string | null
          position_id: string | null
          region: string | null
          role_family: string | null
          seniority: string | null
          signal_key: string
          signal_kind: string
          text_value: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_profile_id?: string | null
          created_at?: string
          currency?: string | null
          id?: string
          numeric_value?: number | null
          observed_at?: string
          organization_id?: string | null
          payload?: NonNullable<Json>
          person_id?: string | null
          position_id?: string | null
          region?: string | null
          role_family?: string | null
          seniority?: string | null
          signal_key: string
          signal_kind: string
          text_value?: string | null
        }
        Update: {
          candidate_profile_id?: string | null
          created_at?: string
          currency?: string | null
          id?: string
          numeric_value?: number | null
          observed_at?: string
          organization_id?: string | null
          payload?: NonNullable<Json>
          person_id?: string | null
          position_id?: string | null
          region?: string | null
          role_family?: string | null
          seniority?: string | null
          signal_key?: string
          signal_kind?: string
          text_value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "search_signals_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "search_signals_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "search_signals_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "search_signals_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "search_signals_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "search_signals_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "talent_persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "search_signals_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "search_signals_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "search_signals_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "search_signals_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "search_signals_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      shortlist_share_comments: {
        Row: {
          author_email: string | null
          author_name: string
          body: string
          created_at: string
          id: string
          match_id: string | null
          sentiment: string | null
          share_id: string
        }
        ComputedFields: never
        Insert: {
          author_email?: string | null
          author_name: string
          body: string
          created_at?: string
          id?: string
          match_id?: string | null
          sentiment?: string | null
          share_id: string
        }
        Update: {
          author_email?: string | null
          author_name?: string
          body?: string
          created_at?: string
          id?: string
          match_id?: string | null
          sentiment?: string | null
          share_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shortlist_share_comments_share_id_fkey"
            columns: ["share_id"]
            isOneToOne: false
            referencedRelation: "shortlist_shares"
            referencedColumns: ["id"]
          },
        ]
      }
      shortlist_shares: {
        Row: {
          allow_comments: boolean
          created_at: string
          created_by: string
          default_mode: Database["public"]["Enums"]["shortlist_share_mode"]
          expires_at: string
          id: string
          last_viewed_at: string | null
          match_ids: string[]
          message: string | null
          organization_id: string
          position_id: string | null
          revoked_at: string | null
          title: string | null
          token: string
          updated_at: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          allow_comments?: boolean
          created_at?: string
          created_by: string
          default_mode?: Database["public"]["Enums"]["shortlist_share_mode"]
          expires_at: string
          id?: string
          last_viewed_at?: string | null
          match_ids: string[]
          message?: string | null
          organization_id: string
          position_id?: string | null
          revoked_at?: string | null
          title?: string | null
          token: string
          updated_at?: string
          view_count?: number
        }
        Update: {
          allow_comments?: boolean
          created_at?: string
          created_by?: string
          default_mode?: Database["public"]["Enums"]["shortlist_share_mode"]
          expires_at?: string
          id?: string
          last_viewed_at?: string | null
          match_ids?: string[]
          message?: string | null
          organization_id?: string
          position_id?: string | null
          revoked_at?: string | null
          title?: string | null
          token?: string
          updated_at?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "shortlist_shares_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shortlist_shares_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shortlist_shares_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "shortlist_shares_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "shortlist_shares_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shortlist_shares_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shortlist_shares_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shortlist_shares_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      status_incidents: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: string
          published: boolean
          resolved_at: string | null
          scheduled_end: string | null
          scheduled_start: string | null
          services: string[]
          severity: string
          started_at: string
          state: string
          summary: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          published?: boolean
          resolved_at?: string | null
          scheduled_end?: string | null
          scheduled_start?: string | null
          services?: string[]
          severity?: string
          started_at?: string
          state?: string
          summary: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          published?: boolean
          resolved_at?: string | null
          scheduled_end?: string | null
          scheduled_start?: string | null
          services?: string[]
          severity?: string
          started_at?: string
          state?: string
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      structured_screening_answers: {
        Row: {
          application_id: string
          created_at: string
          entered_by_user_id: string | null
          id: string
          position_id: string
          question_key: string
          source: string
          source_note: string | null
          status: string
          updated_at: string
          value: Json | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          created_at?: string
          entered_by_user_id?: string | null
          id?: string
          position_id: string
          question_key: string
          source?: string
          source_note?: string | null
          status?: string
          updated_at?: string
          value?: Json | null
        }
        Update: {
          application_id?: string
          created_at?: string
          entered_by_user_id?: string | null
          id?: string
          position_id?: string
          question_key?: string
          source?: string
          source_note?: string | null
          status?: string
          updated_at?: string
          value?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "structured_screening_answers_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "structured_screening_answers_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
          {
            foreignKeyName: "structured_screening_answers_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "structured_screening_answers_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "structured_screening_answers_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "structured_screening_answers_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "structured_screening_answers_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      structured_screening_questions: {
        Row: {
          created_at: string
          help: string | null
          id: string
          key: string
          label: string
          maps_to_requirement: string | null
          options: Json | null
          pass_rule: Json | null
          position_id: string
          required: boolean
          section: string
          short_label: string | null
          show_when: Json | null
          sort_order: number
          staff_only: boolean
          type: string
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          help?: string | null
          id?: string
          key: string
          label: string
          maps_to_requirement?: string | null
          options?: Json | null
          pass_rule?: Json | null
          position_id: string
          required?: boolean
          section: string
          short_label?: string | null
          show_when?: Json | null
          sort_order?: number
          staff_only?: boolean
          type: string
          unit?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          help?: string | null
          id?: string
          key?: string
          label?: string
          maps_to_requirement?: string | null
          options?: Json | null
          pass_rule?: Json | null
          position_id?: string
          required?: boolean
          section?: string
          short_label?: string | null
          show_when?: Json | null
          sort_order?: number
          staff_only?: boolean
          type?: string
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "structured_screening_questions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "structured_screening_questions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "structured_screening_questions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "structured_screening_questions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "structured_screening_questions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      subscription_webhook_events: {
        Row: {
          event_id: string
          event_type: string
          processed_at: string
          provider_environment: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          event_type: string
          processed_at?: string
          provider_environment: string
        }
        Update: {
          event_id?: string
          event_type?: string
          processed_at?: string
          provider_environment?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          organization_id: string
          pending_effective_at: string | null
          pending_price_id: string | null
          plan_label: string | null
          price_id: string
          provider: string
          provider_customer_id: string | null
          provider_environment: string
          provider_subscription_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          organization_id: string
          pending_effective_at?: string | null
          pending_price_id?: string | null
          plan_label?: string | null
          price_id: string
          provider?: string
          provider_customer_id?: string | null
          provider_environment?: string
          provider_subscription_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          organization_id?: string
          pending_effective_at?: string | null
          pending_price_id?: string | null
          plan_label?: string | null
          price_id?: string
          provider?: string
          provider_customer_id?: string | null
          provider_environment?: string
          provider_subscription_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      support_actions: {
        Row: {
          action: string
          actor_user_id: string
          after_state: Json | null
          before_state: Json | null
          id: string
          occurred_at: string
          organization_id: string | null
          reason: string
          session_id: string | null
          target_id: string | null
          target_type: string
          trace_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id: string
          after_state?: Json | null
          before_state?: Json | null
          id?: string
          occurred_at?: string
          organization_id?: string | null
          reason: string
          session_id?: string | null
          target_id?: string | null
          target_type: string
          trace_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string
          after_state?: Json | null
          before_state?: Json | null
          id?: string
          occurred_at?: string
          organization_id?: string | null
          reason?: string
          session_id?: string | null
          target_id?: string | null
          target_type?: string
          trace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_actions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_actions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_actions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "support_actions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "support_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      support_sessions: {
        Row: {
          actor_role: string
          actor_user_id: string
          end_reason: string | null
          ended_at: string | null
          expires_at: string
          id: string
          mode: string
          organization_id: string | null
          permission_preview: string
          reason: string
          scope: string
          started_at: string
          target_role_snapshot: string | null
          target_user_id: string
          ticket_ref: string | null
          trace_id: string
        }
        ComputedFields: never
        Insert: {
          actor_role: string
          actor_user_id: string
          end_reason?: string | null
          ended_at?: string | null
          expires_at: string
          id?: string
          mode?: string
          organization_id?: string | null
          permission_preview?: string
          reason?: string
          scope?: string
          started_at?: string
          target_role_snapshot?: string | null
          target_user_id: string
          ticket_ref?: string | null
          trace_id: string
        }
        Update: {
          actor_role?: string
          actor_user_id?: string
          end_reason?: string | null
          ended_at?: string | null
          expires_at?: string
          id?: string
          mode?: string
          organization_id?: string | null
          permission_preview?: string
          reason?: string
          scope?: string
          started_at?: string
          target_role_snapshot?: string | null
          target_user_id?: string
          ticket_ref?: string | null
          trace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_sessions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_sessions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_sessions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      talent_graph_edges: {
        Row: {
          candidate_match_id: string | null
          candidate_profile_id: string | null
          created_at: string
          edge_kind: string
          id: string
          occurred_at: string
          organization_id: string | null
          payload: NonNullable<Json>
          person_id: string
          position_id: string | null
          source_id: string | null
          source_table: string
        }
        ComputedFields: never
        Insert: {
          candidate_match_id?: string | null
          candidate_profile_id?: string | null
          created_at?: string
          edge_kind: string
          id?: string
          occurred_at?: string
          organization_id?: string | null
          payload?: NonNullable<Json>
          person_id: string
          position_id?: string | null
          source_id?: string | null
          source_table: string
        }
        Update: {
          candidate_match_id?: string | null
          candidate_profile_id?: string | null
          created_at?: string
          edge_kind?: string
          id?: string
          occurred_at?: string
          organization_id?: string | null
          payload?: NonNullable<Json>
          person_id?: string
          position_id?: string | null
          source_id?: string | null
          source_table?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_graph_edges_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_graph_edges_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_graph_edges_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_graph_edges_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_graph_edges_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_graph_edges_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "talent_graph_edges_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "talent_graph_edges_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "talent_graph_edges_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "talent_graph_edges_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "talent_graph_edges_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_graph_edges_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_graph_edges_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_graph_edges_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_graph_edges_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "talent_graph_edges_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "talent_persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_graph_edges_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "talent_graph_edges_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_graph_edges_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_graph_edges_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_graph_edges_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      talent_memory: {
        Row: {
          candidate_profile_id: string
          consent_expires_at: string | null
          consent_status: Database["public"]["Enums"]["silver_consent"]
          consent_updated_at: string | null
          created_at: string
          headline_snapshot: string | null
          id: string
          last_reengaged_at: string | null
          last_resurfaced_at: string | null
          organization_id: string
          owner_user_id: string | null
          reason_category: Database["public"]["Enums"]["silver_reason"]
          reason_notes: string | null
          role_title_snapshot: string | null
          score_snapshot: number | null
          seniority_snapshot: string | null
          skills_snapshot: NonNullable<Json>
          source_match_id: string | null
          source_position_id: string | null
          status: string
          tagged_at: string
          tagged_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_profile_id: string
          consent_expires_at?: string | null
          consent_status?: Database["public"]["Enums"]["silver_consent"]
          consent_updated_at?: string | null
          created_at?: string
          headline_snapshot?: string | null
          id?: string
          last_reengaged_at?: string | null
          last_resurfaced_at?: string | null
          organization_id: string
          owner_user_id?: string | null
          reason_category: Database["public"]["Enums"]["silver_reason"]
          reason_notes?: string | null
          role_title_snapshot?: string | null
          score_snapshot?: number | null
          seniority_snapshot?: string | null
          skills_snapshot?: NonNullable<Json>
          source_match_id?: string | null
          source_position_id?: string | null
          status?: string
          tagged_at?: string
          tagged_by?: string | null
          updated_at?: string
        }
        Update: {
          candidate_profile_id?: string
          consent_expires_at?: string | null
          consent_status?: Database["public"]["Enums"]["silver_consent"]
          consent_updated_at?: string | null
          created_at?: string
          headline_snapshot?: string | null
          id?: string
          last_reengaged_at?: string | null
          last_resurfaced_at?: string | null
          organization_id?: string
          owner_user_id?: string | null
          reason_category?: Database["public"]["Enums"]["silver_reason"]
          reason_notes?: string | null
          role_title_snapshot?: string | null
          score_snapshot?: number | null
          seniority_snapshot?: string | null
          skills_snapshot?: NonNullable<Json>
          source_match_id?: string | null
          source_position_id?: string | null
          status?: string
          tagged_at?: string
          tagged_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_memory_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "talent_memory_source_match_id_fkey"
            columns: ["source_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_source_match_id_fkey"
            columns: ["source_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_source_match_id_fkey"
            columns: ["source_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_source_match_id_fkey"
            columns: ["source_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_source_match_id_fkey"
            columns: ["source_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_source_match_id_fkey"
            columns: ["source_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "talent_memory_source_match_id_fkey"
            columns: ["source_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "talent_memory_source_match_id_fkey"
            columns: ["source_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "talent_memory_source_match_id_fkey"
            columns: ["source_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "talent_memory_source_match_id_fkey"
            columns: ["source_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "talent_memory_source_position_id_fkey"
            columns: ["source_position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "talent_memory_source_position_id_fkey"
            columns: ["source_position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_source_position_id_fkey"
            columns: ["source_position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_source_position_id_fkey"
            columns: ["source_position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_source_position_id_fkey"
            columns: ["source_position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      talent_memory_events: {
        Row: {
          actor_user_id: string | null
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          notes: string | null
          organization_id: string
          position_id: string | null
          talent_memory_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          notes?: string | null
          organization_id: string
          position_id?: string | null
          talent_memory_id: string
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          notes?: string | null
          organization_id?: string
          position_id?: string | null
          talent_memory_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_memory_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "talent_memory_events_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "talent_memory_events_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_events_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_events_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_memory_events_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "talent_memory_events_talent_memory_id_fkey"
            columns: ["talent_memory_id"]
            isOneToOne: false
            referencedRelation: "talent_memory"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_person_identifiers: {
        Row: {
          created_at: string
          first_seen_at: string
          id: string
          kind: string
          last_seen_at: string
          person_id: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_seen_at?: string
          id?: string
          kind: string
          last_seen_at?: string
          person_id: string
          updated_at?: string
          value: string
        }
        Update: {
          created_at?: string
          first_seen_at?: string
          id?: string
          kind?: string
          last_seen_at?: string
          person_id?: string
          updated_at?: string
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_person_identifiers_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "talent_persons"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_persons: {
        Row: {
          created_at: string
          display_name: string | null
          first_seen_at: string
          id: string
          last_seen_at: string
          merged_into_id: string | null
          primary_email: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          merged_into_id?: string | null
          primary_email?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          merged_into_id?: string | null
          primary_email?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_persons_merged_into_id_fkey"
            columns: ["merged_into_id"]
            isOneToOne: false
            referencedRelation: "talent_persons"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_pool_members: {
        Row: {
          added_at: string
          added_by: string | null
          candidate_profile_id: string
          id: string
          notes: string | null
          organization_id: string
          pool_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_by?: string | null
          candidate_profile_id: string
          id?: string
          notes?: string | null
          organization_id: string
          pool_id: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          candidate_profile_id?: string
          id?: string
          notes?: string | null
          organization_id?: string
          pool_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_pool_members_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_pool_members_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_pool_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_pool_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_pool_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "talent_pool_members_pool_id_fkey"
            columns: ["pool_id"]
            isOneToOne: false
            referencedRelation: "talent_pools"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_pools: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_system: boolean
          name: string
          organization_id: string
          system_key: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_system?: boolean
          name: string
          organization_id: string
          system_key?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_system?: boolean
          name?: string
          organization_id?: string
          system_key?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_pools_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_pools_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_pools_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      tasks: {
        Row: {
          approved_version_hash: string | null
          assignee_user_id: string | null
          blocking: boolean
          candidate_match_id: string | null
          candidate_profile_id: string | null
          collaborators: string[]
          completed_at: string | null
          completed_by: string | null
          completion_evidence: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          due_at: string | null
          id: string
          metadata: NonNullable<Json>
          organization_id: string
          position_id: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          reminder_policy: string
          status: Database["public"]["Enums"]["task_status"]
          task_type: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_version_hash?: string | null
          assignee_user_id?: string | null
          blocking?: boolean
          candidate_match_id?: string | null
          candidate_profile_id?: string | null
          collaborators?: string[]
          completed_at?: string | null
          completed_by?: string | null
          completion_evidence?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          organization_id: string
          position_id?: string | null
          priority?: Database["public"]["Enums"]["task_priority"]
          reminder_policy?: string
          status?: Database["public"]["Enums"]["task_status"]
          task_type?: string
          title: string
          updated_at?: string
        }
        Update: {
          approved_version_hash?: string | null
          assignee_user_id?: string | null
          blocking?: boolean
          candidate_match_id?: string | null
          candidate_profile_id?: string | null
          collaborators?: string[]
          completed_at?: string | null
          completed_by?: string | null
          completion_evidence?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          organization_id?: string
          position_id?: string | null
          priority?: Database["public"]["Enums"]["task_priority"]
          reminder_policy?: string
          status?: Database["public"]["Enums"]["task_status"]
          task_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "tasks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "tasks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "tasks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "tasks_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "tasks_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "tasks_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "tasks_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      teams_action_links: {
        Row: {
          action: string
          candidate_match_id: string
          created_at: string
          expires_at: string
          id: string
          organization_id: string
          token_hash: string
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          candidate_match_id: string
          created_at?: string
          expires_at: string
          id?: string
          organization_id: string
          token_hash: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          action?: string
          candidate_match_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          organization_id?: string
          token_hash?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teams_action_links_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_action_links_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_action_links_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_action_links_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_action_links_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_action_links_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "teams_action_links_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "teams_action_links_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "teams_action_links_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "teams_action_links_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "teams_action_links_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_action_links_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_action_links_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      teams_channel_links: {
        Row: {
          channel_id: string
          channel_label: string | null
          connected_by: string | null
          created_at: string
          enabled: boolean
          events: string[]
          organization_id: string
          team_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          channel_label?: string | null
          connected_by?: string | null
          created_at?: string
          enabled?: boolean
          events?: string[]
          organization_id: string
          team_id: string
          updated_at?: string
        }
        Update: {
          channel_id?: string
          channel_label?: string | null
          connected_by?: string | null
          created_at?: string
          enabled?: boolean
          events?: string[]
          organization_id?: string
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_channel_links_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_channel_links_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_channel_links_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      teams_delivery_log: {
        Row: {
          created_at: string
          error_code: string | null
          error_message: string | null
          event_type: string | null
          id: string
          organization_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          event_type?: string | null
          id?: string
          organization_id?: string | null
          status: string
        }
        Update: {
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          event_type?: string | null
          id?: string
          organization_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_delivery_log_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_delivery_log_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_delivery_log_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      trace_index: {
        Row: {
          action: string
          actor_user_id: string | null
          failure_reason: string | null
          http_status: number | null
          occurred_at: string
          organization_id: string | null
          reference_id: string
          request_summary: Json | null
          result: string
          trace_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          failure_reason?: string | null
          http_status?: number | null
          occurred_at?: string
          organization_id?: string | null
          reference_id: string
          request_summary?: Json | null
          result: string
          trace_id: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          failure_reason?: string | null
          http_status?: number | null
          occurred_at?: string
          organization_id?: string | null
          reference_id?: string
          request_summary?: Json | null
          result?: string
          trace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trace_index_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trace_index_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trace_index_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      tracking_policy: {
        Row: {
          essential_trackers: string[]
          id: boolean
          require_prior_opt_in_everywhere: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          essential_trackers?: string[]
          id?: boolean
          require_prior_opt_in_everywhere?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          essential_trackers?: string[]
          id?: boolean
          require_prior_opt_in_everywhere?: boolean
          updated_at?: string
          updated_by?: string | null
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
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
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
    }
    Views: {
      admin_candidate_matches_view: {
        Row: {
          admin_status:
            | Database["public"]["Enums"]["admin_review_status"]
            | null
          application_id: string | null
          candidate_profile_id: string | null
          client_visibility:
            | Database["public"]["Enums"]["client_visibility"]
            | null
          created_at: string | null
          delivered_at: string | null
          email: string | null
          full_name: string | null
          id: string | null
          latest_score: number | null
          organization_id: string | null
          organization_name: string | null
          position_id: string | null
          position_title: string | null
          stage: Database["public"]["Enums"]["match_stage"] | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "candidate_matches_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
          {
            foreignKeyName: "candidate_matches_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      admin_clients_view: {
        Row: {
          active_positions: number | null
          created_at: string | null
          domain: string | null
          headquarters: string | null
          id: string | null
          industry: string | null
          name: string | null
          name_normalized: string | null
          status: Database["public"]["Enums"]["org_status"] | null
          total_positions: number | null
          updated_at: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          active_positions?: never
          created_at?: string | null
          domain?: string | null
          headquarters?: string | null
          id?: string | null
          industry?: string | null
          name?: string | null
          name_normalized?: string | null
          status?: Database["public"]["Enums"]["org_status"] | null
          total_positions?: never
          updated_at?: string | null
          website?: string | null
        }
        Update: {
          active_positions?: never
          created_at?: string | null
          domain?: string | null
          headquarters?: string | null
          id?: string | null
          industry?: string | null
          name?: string | null
          name_normalized?: string | null
          status?: Database["public"]["Enums"]["org_status"] | null
          total_positions?: never
          updated_at?: string | null
          website?: string | null
        }
        Relationships: []
      }
      admin_pipeline_health: {
        Row: {
          delivered: number | null
          hired: number | null
          organization_name: string | null
          pending: number | null
          position_id: string | null
          shortlisted: number | null
          title: string | null
          total_matches: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      admin_positions_view: {
        Row: {
          approved_at: string | null
          closed_at: string | null
          compensation: Json | null
          created_at: string | null
          created_by: string | null
          dealbreakers: Json | null
          department: string | null
          description: string | null
          employment_type: Database["public"]["Enums"]["employment_type"] | null
          id: string | null
          location: string | null
          organization_id: string | null
          organization_name: string | null
          pending_reviews: number | null
          preferred_requirements: Json | null
          published_at: string | null
          requirements: Json | null
          seniority: string | null
          status: Database["public"]["Enums"]["position_status"] | null
          submitted_at: string | null
          title: string | null
          total_applications: number | null
          updated_at: string | null
          visibility: Database["public"]["Enums"]["position_visibility"] | null
          work_authorization: Json | null
          work_model: Database["public"]["Enums"]["work_model"] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      admin_work_inbox: {
        Row: {
          admin_status:
            | Database["public"]["Enums"]["admin_review_status"]
            | null
          application_id: string | null
          created_at: string | null
          full_name: string | null
          id: string | null
          organization_id: string | null
          organization_name: string | null
          position_id: string | null
          position_title: string | null
          stage: Database["public"]["Enums"]["match_stage"] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "candidate_matches_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      authz_test_report_summary: {
        Row: {
          checks: number | null
          failed: number | null
          last_run_at: string | null
          passed: number | null
          suite: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      candidate_evidence_client: {
        Row: {
          candidate_match_id: string | null
          confidence: number | null
          factual_quote: string | null
          id: string | null
          interpretation: string | null
          last_reviewed_at: string | null
          match_type: string | null
          organization_id: string | null
          result: string | null
          rubric_criterion_key: string | null
          rubric_dimension_key: string | null
          source_kind: string | null
          source_location: Json | null
          source_ref: string | null
          validation_need: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_match_id?: string | null
          confidence?: number | null
          factual_quote?: string | null
          id?: string | null
          interpretation?: string | null
          last_reviewed_at?: string | null
          match_type?: string | null
          organization_id?: string | null
          result?: string | null
          rubric_criterion_key?: string | null
          rubric_dimension_key?: string | null
          source_kind?: string | null
          source_location?: Json | null
          source_ref?: string | null
          validation_need?: string | null
        }
        Update: {
          candidate_match_id?: string | null
          confidence?: number | null
          factual_quote?: string | null
          id?: string | null
          interpretation?: string | null
          last_reviewed_at?: string | null
          match_type?: string | null
          organization_id?: string | null
          result?: string | null
          rubric_criterion_key?: string | null
          rubric_dimension_key?: string | null
          source_kind?: string | null
          source_location?: Json | null
          source_ref?: string | null
          validation_need?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_evidence_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      candidate_messages_view: {
        Row: {
          body: string | null
          created_at: string | null
          id: string | null
          read_at: string | null
          recipient_context: Json | null
          sender_user_id: string | null
          thread_id: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string | null
          id?: string | null
          read_at?: string | null
          recipient_context?: Json | null
          sender_user_id?: string | null
          thread_id?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string | null
          id?: string | null
          read_at?: string | null
          recipient_context?: Json | null
          sender_user_id?: string | null
          thread_id?: string | null
        }
        Relationships: []
      }
      candidate_profile_view: {
        Row: {
          availability: Json | null
          compensation_preferences: Json | null
          consent: Json | null
          created_at: string | null
          current_cv_file_id: string | null
          education: Json | null
          email: string | null
          experience: Json | null
          full_name: string | null
          headline: string | null
          id: string | null
          languages: Json | null
          location: string | null
          phone: string | null
          skills: Json | null
          updated_at: string | null
          user_id: string | null
          work_authorization: Json | null
        }
        ComputedFields: never
        Insert: {
          availability?: Json | null
          compensation_preferences?: Json | null
          consent?: Json | null
          created_at?: string | null
          current_cv_file_id?: string | null
          education?: Json | null
          email?: string | null
          experience?: Json | null
          full_name?: string | null
          headline?: string | null
          id?: string | null
          languages?: Json | null
          location?: string | null
          phone?: string | null
          skills?: Json | null
          updated_at?: string | null
          user_id?: string | null
          work_authorization?: Json | null
        }
        Update: {
          availability?: Json | null
          compensation_preferences?: Json | null
          consent?: Json | null
          created_at?: string | null
          current_cv_file_id?: string | null
          education?: Json | null
          email?: string | null
          experience?: Json | null
          full_name?: string | null
          headline?: string | null
          id?: string | null
          languages?: Json | null
          location?: string | null
          phone?: string | null
          skills?: Json | null
          updated_at?: string | null
          user_id?: string | null
          work_authorization?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_profiles_cv_fk"
            columns: ["current_cv_file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["id"]
          },
        ]
      }
      client_candidate_matches_view: {
        Row: {
          delivered_at: string | null
          full_name: string | null
          headline: string | null
          id: string | null
          latest_score: number | null
          location: string | null
          organization_id: string | null
          position_id: string | null
          position_title: string | null
          stage: Database["public"]["Enums"]["match_stage"] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      client_dashboard_kpis: {
        Row: {
          hires: number | null
          in_interview: number | null
          offers: number | null
          organization_id: string | null
          shortlisted: number | null
          visible_matches: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      client_kanban_view: {
        Row: {
          full_name: string | null
          headline: string | null
          id: string | null
          organization_id: string | null
          position_id: string | null
          stage: Database["public"]["Enums"]["match_stage"] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      client_messages_view: {
        Row: {
          body: string | null
          created_at: string | null
          id: string | null
          read_at: string | null
          recipient_context: Json | null
          sender_user_id: string | null
          thread_id: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string | null
          id?: string | null
          read_at?: string | null
          recipient_context?: Json | null
          sender_user_id?: string | null
          thread_id?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string | null
          id?: string | null
          read_at?: string | null
          recipient_context?: Json | null
          sender_user_id?: string | null
          thread_id?: string | null
        }
        Relationships: []
      }
      client_positions_view: {
        Row: {
          approved_at: string | null
          closed_at: string | null
          compensation: Json | null
          created_at: string | null
          created_by: string | null
          dealbreakers: Json | null
          department: string | null
          description: string | null
          employment_type: Database["public"]["Enums"]["employment_type"] | null
          id: string | null
          location: string | null
          organization_id: string | null
          organization_name: string | null
          preferred_requirements: Json | null
          published_at: string | null
          requirements: Json | null
          seniority: string | null
          status: Database["public"]["Enums"]["position_status"] | null
          submitted_at: string | null
          title: string | null
          updated_at: string | null
          visibility: Database["public"]["Enums"]["position_visibility"] | null
          visible_matches: number | null
          work_authorization: Json | null
          work_model: Database["public"]["Enums"]["work_model"] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      client_visible_candidates: {
        Row: {
          admin_status:
            | Database["public"]["Enums"]["admin_review_status"]
            | null
          application_id: string | null
          applied_cap: number | null
          approved_score_run_id: string | null
          blueprint_version: string | null
          candidate_match_id: string | null
          candidate_profile_id: string | null
          canonical_state:
            | Database["public"]["Enums"]["canonical_scoring_state"]
            | null
          client_visibility:
            | Database["public"]["Enums"]["client_visibility"]
            | null
          contradiction_status: string | null
          delivered_at: string | null
          engine_version: string | null
          evidence: Json | null
          final_score: number | null
          match_created_at: string | null
          match_updated_at: string | null
          organization_id: string | null
          position_id: string | null
          raw_score: number | null
          rubric_version_id: string | null
          scored_at: string | null
          stage: Database["public"]["Enums"]["match_stage"] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "candidate_matches_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
          {
            foreignKeyName: "candidate_matches_approved_score_run_id_fkey"
            columns: ["approved_score_run_id"]
            isOneToOne: false
            referencedRelation: "score_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_approved_score_run_id_fkey"
            columns: ["approved_score_run_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["score_run_id"]
          },
          {
            foreignKeyName: "candidate_matches_approved_score_run_id_fkey"
            columns: ["approved_score_run_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["score_run_id"]
          },
          {
            foreignKeyName: "candidate_matches_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "score_runs_rubric_version_id_fkey"
            columns: ["rubric_version_id"]
            isOneToOne: false
            referencedRelation: "rubric_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      market_intelligence: {
        Row: {
          avg_value: number | null
          closed_searches: number | null
          currency: string | null
          median_value: number | null
          record_count: number | null
          region: string | null
          role_family: string | null
          signal_key: string | null
          signal_kind: string | null
          window_end: string | null
          window_start: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      outreach_role_report: {
        Row: {
          became_hired: number | null
          became_shortlisted: number | null
          first_touch_at: string | null
          last_activity_at: string | null
          organization_id: string | null
          people_contacted: number | null
          people_replied: number | null
          position_id: string | null
          replies_future: number | null
          replies_interested: number | null
          replies_not_interested: number | null
          replies_other: number | null
          replies_referral: number | null
          replies_unsubscribe: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "outreach_campaigns_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "outreach_campaigns_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_campaigns_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_campaigns_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_campaigns_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "outreach_touches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_touches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_touches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      v_activity_feed: {
        Row: {
          actor_name: string | null
          actor_user_id: string | null
          application_id: string | null
          candidate_match_id: string | null
          candidate_profile_id: string | null
          event_id: string | null
          event_type: Database["public"]["Enums"]["event_type"] | null
          is_test_record: boolean | null
          occurred_at: string | null
          organization_id: string | null
          payload: Json | null
          position_id: string | null
          position_status: string | null
          position_title: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "notification_events_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "admin_work_inbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "candidate_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_candidate_matches_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_kanban_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "client_visible_candidates"
            referencedColumns: ["candidate_match_id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_admin_candidate_index"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_match_milestone_timings"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_scoring_review_queue"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "notification_events_candidate_match_id_fkey"
            columns: ["candidate_match_id"]
            isOneToOne: false
            referencedRelation: "v_source_attribution"
            referencedColumns: ["match_id"]
          },
          {
            foreignKeyName: "notification_events_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "notification_events_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "notification_events_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      v_admin_candidate_index: {
        Row: {
          admin_status: string | null
          application_id: string | null
          applied_at: string | null
          automated_score: number | null
          brief_updated_at: string | null
          candidate_profile_id: string | null
          canonical_state: string | null
          city: string | null
          client_visibility: string | null
          confidence: number | null
          contact_released: boolean | null
          contact_released_at: string | null
          contradiction_status: string | null
          country: string | null
          created_at: string | null
          eligibility_status: string | null
          email: string | null
          evidence_confidence: number | null
          final_score: number | null
          fit_band: string | null
          fit_label: string | null
          full_name: string | null
          has_critical_flag: boolean | null
          integrity_status: string | null
          is_test_record: boolean | null
          location: string | null
          match_id: string | null
          org_name: string | null
          organization_id: string | null
          override_reason: string | null
          override_score: number | null
          phone: string | null
          position_id: string | null
          position_status: string | null
          position_title: string | null
          processing_state: string | null
          profile_updated_at: string | null
          published_band: string | null
          published_score: number | null
          recommendation: string | null
          region: string | null
          score: number | null
          score_band: string | null
          score_run_id: string | null
          score_stale: boolean | null
          score_stale_at: string | null
          score_stale_reasons: string[] | null
          scored_at: string | null
          scored_engine_version: string | null
          scored_input_hash: string | null
          search_text: string | null
          source: string | null
          source_channel: string | null
          source_kind: string | null
          stage: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "candidate_matches_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
          {
            foreignKeyName: "candidate_matches_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      v_match_milestone_timings: {
        Row: {
          days_decision_to_interview: number | null
          days_interview_to_offer: number | null
          days_offer_to_start: number | null
          days_submission_to_decision: number | null
          decided_at: string | null
          delivered_at: string | null
          first_scheduled_at: string | null
          last_completed_at: string | null
          match_id: string | null
          offer_sent_at: string | null
          organization_id: string | null
          position_id: string | null
          position_title: string | null
          role_family: string | null
          start_date: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      v_outreach_campaigns: {
        Row: {
          bounced: number | null
          channel: Database["public"]["Enums"]["outreach_channel"] | null
          created_at: string | null
          delivered: number | null
          ended_at: string | null
          failed: number | null
          id: string | null
          name: string | null
          opted_out: number | null
          organization_id: string | null
          owner_user_id: string | null
          position_id: string | null
          replied: number | null
          started_at: string | null
          status: Database["public"]["Enums"]["outreach_campaign_status"] | null
          target_count: number | null
          touches_sent: number | null
          touches_total: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "outreach_campaigns_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_campaigns_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_campaigns_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "outreach_campaigns_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "outreach_campaigns_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_campaigns_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_campaigns_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_campaigns_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      v_outreach_channel_tiles: {
        Row: {
          active_campaigns: number | null
          bounced: number | null
          channel: Database["public"]["Enums"]["outreach_channel"] | null
          delivered: number | null
          engaged_candidates: number | null
          failed: number | null
          opened: number | null
          opted_out: number | null
          organization_id: string | null
          replied: number | null
          reply_future: number | null
          reply_interested: number | null
          reply_not_interested: number | null
          reply_ooo: number | null
          reply_referral: number | null
          reply_unsub: number | null
          total_campaigns: number | null
          touches_sent: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "outreach_campaigns_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_campaigns_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_campaigns_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      v_portfolio_rollup: {
        Row: {
          business_unit: string | null
          candidates_in_flight: number | null
          filled_positions: number | null
          hires: number | null
          open_positions: number | null
          organization_id: string | null
          organization_name: string | null
          portfolio_org_id: string | null
          region: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_position_time_to_submission: {
        Row: {
          days_intake_to_first_submission: number | null
          first_delivered_at: string | null
          intake_at: string | null
          organization_id: string | null
          position_id: string | null
          position_title: string | null
          role_family: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      v_rejection_decisions: {
        Row: {
          actor_user_id: string | null
          created_at: string | null
          decision_id: string | null
          detail: string | null
          match_id: string | null
          organization_id: string | null
          position_id: string | null
          reason_code: string | null
          stage_at_decision: string | null
          surface: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_scoring_review_queue: {
        Row: {
          admin_status:
            | Database["public"]["Enums"]["admin_review_status"]
            | null
          application_id: string | null
          candidate_profile_id: string | null
          canonical_state:
            | Database["public"]["Enums"]["canonical_scoring_state"]
            | null
          client_visibility:
            | Database["public"]["Enums"]["client_visibility"]
            | null
          confidence: number | null
          contact_released: boolean | null
          contradiction_status: string | null
          contradictory_count: number | null
          country: string | null
          created_at: string | null
          eligibility_status:
            | Database["public"]["Enums"]["eligibility_status"]
            | null
          email: string | null
          evidence_confidence: number | null
          evidence_item_count: number | null
          final_score: number | null
          fit_band: string | null
          fit_label: string | null
          full_name: string | null
          integrity_status:
            | Database["public"]["Enums"]["integrity_status"]
            | null
          match_id: string | null
          missing_critical_count: number | null
          must_have_coverage: number | null
          needs_validation_count: number | null
          org_name: string | null
          organization_id: string | null
          position_id: string | null
          position_title: string | null
          position_updated_at: string | null
          processing_state:
            | Database["public"]["Enums"]["processing_state"]
            | null
          q_contradictory: boolean | null
          q_gate_unresolved: boolean | null
          q_low_confidence: boolean | null
          q_manual_review: boolean | null
          q_missing_critical: boolean | null
          q_parse_failed: boolean | null
          q_ready_for_decision: boolean | null
          q_score_stale: boolean | null
          recommendation:
            | Database["public"]["Enums"]["recommendation_status"]
            | null
          score: number | null
          score_run_id: string | null
          scored_at: string | null
          search_text: string | null
          unresolved_item_count: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "candidate_matches_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "v_source_attribution"
            referencedColumns: ["application_id"]
          },
          {
            foreignKeyName: "candidate_matches_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_matches_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
      v_source_attribution: {
        Row: {
          application_id: string | null
          applied_at: string | null
          candidate_profile_id: string | null
          channel: string | null
          hire_status: Database["public"]["Enums"]["hire_status"] | null
          hired_at: string | null
          kind: string | null
          match_id: string | null
          organization_id: string | null
          outreach_replied_at: string | null
          outreach_sent_at: string | null
          position_id: string | null
          source_campaign: string | null
          source_cost_cents: number | null
          stage: Database["public"]["Enums"]["match_stage"] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "applications_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "applications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      v_source_attribution_rollup: {
        Row: {
          applications: number | null
          channel: string | null
          first_applied_at: string | null
          hired: number | null
          interviewed: number | null
          kind: string | null
          last_applied_at: string | null
          offered: number | null
          organization_id: string | null
          outreach_replied: number | null
          outreach_sent: number | null
          shortlisted: number | null
          total_cost_cents: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      v_time_to_hire: {
        Row: {
          applied_at: string | null
          candidate_name: string | null
          candidate_profile_id: string | null
          close_reason: Database["public"]["Enums"]["hire_close_reason"] | null
          days_offer_to_accept: number | null
          days_to_hire: number | null
          hire_record_id: string | null
          hired_at: string | null
          offer_accepted_at: string | null
          offer_sent_at: string | null
          organization_id: string | null
          owner_user_id: string | null
          position_id: string | null
          position_title: string | null
          status: Database["public"]["Enums"]["hire_status"] | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "hire_records_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profile_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_candidate_profile_id_fkey"
            columns: ["candidate_profile_id"]
            isOneToOne: false
            referencedRelation: "candidate_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "admin_clients_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "v_portfolio_rollup"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "hire_records_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_pipeline_health"
            referencedColumns: ["position_id"]
          },
          {
            foreignKeyName: "hire_records_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "admin_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "client_positions_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hire_records_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "v_position_time_to_submission"
            referencedColumns: ["position_id"]
          },
        ]
      }
    }
    Functions: {
      _authz_probe_insert_allowed: {
        Args: { _row: string; _table: string; _user: string }
        Returns: boolean
      }
      _authz_probe_update_count: {
        Args: { _filter: string; _table: string; _user: string }
        Returns: number
      }
      _authz_probe_view_visible: {
        Args: { _filter?: string; _role?: string; _user: string; _view: string }
        Returns: number
      }
      _authz_probe_visible: {
        Args: { _filter: string; _table: string; _user: string }
        Returns: number
      }
      _rls_proof_seed: { Args: { ids: Json }; Returns: undefined }
      admin_bulk_assign_candidates: {
        Args: {
          _actor_user_id: string
          _candidate_profile_ids: string[]
          _position_id: string
        }
        Returns: Json
      }
      admin_set_position_payment_exempt: {
        Args: { _actor_user_id: string; _position_id: string; _reason: string }
        Returns: Json
      }
      apply_payment_webhook_event: {
        Args: {
          _amount_cents: number
          _currency: string
          _customer_id: string
          _environment: string
          _event_id: string
          _event_type: string
          _organization_id: string
          _outcome: string
          _position_id: string
          _price_id: string
          _provider_reference: string
          _raw: Json
        }
        Returns: Json
      }
      apply_reviewed_verdicts: {
        Args: { p_apply?: boolean; p_position_id: string }
        Returns: {
          after_score: number
          before_score: number
          from_run: string
          full_name: string
          match_id: string
          note: string
          quotes_added: number
          rows_changed: number
          to_run: string
        }[]
      }
      apply_subscription_event: {
        Args: {
          _cancel_at_period_end: boolean
          _environment: string
          _event_id: string
          _event_type: string
          _organization_id: string
          _period_end: string
          _period_start: string
          _plan_label: string
          _price_id: string
          _provider_customer_id: string
          _provider_subscription_id: string
          _roles_total: number
          _status: string
        }
        Returns: Json
      }
      approve_candidate_match: {
        Args: {
          _actor_user_id: string
          _match_id: string
          _publish?: boolean
          _reason?: string
          _run_id: string
          _trace_id?: string
        }
        Returns: Json
      }
      clear_match_score_stale: {
        Args: { _match_id: string }
        Returns: undefined
      }
      clear_reassignment_flags: { Args: { _user_id: string }; Returns: number }
      consume_role_allowance: {
        Args: { _actor_user_id: string; _position_id: string }
        Returns: Json
      }
      default_permissions_for_role: {
        Args: { _role: Database["public"]["Enums"]["membership_role"] }
        Returns: Database["public"]["Enums"]["client_permission"][]
      }
      demo_backdate: {
        Args: { _id: string; _patch: Json; _table: string }
        Returns: undefined
      }
      evidence_item_in_match: {
        Args: { _item_id: string; _match_id: string; _org: string }
        Returns: boolean
      }
      flag_roles_for_reassignment: {
        Args: { _reason: string; _user_id: string }
        Returns: number
      }
      get_conversation_unread_counts: {
        Args: { _conversation_ids: string[]; _user_id: string }
        Returns: {
          conversation_id: string
          unread_count: number
        }[]
      }
      get_latest_conversation_messages: {
        Args: { conversation_ids: string[] }
        Returns: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          sender_user_id: string
        }[]
      }
      grant_plan_entitlement: {
        Args: {
          _environment: string
          _event_id: string
          _expires_at: string
          _organization_id: string
          _plan_label: string
          _price_id: string
          _provider_reference: string
          _roles_total: number
        }
        Returns: Json
      }
      hard_delete_candidate_match: {
        Args: { _actor_user_id: string; _match_id: string; _reason?: string }
        Returns: Json
      }
      hard_delete_position: {
        Args: { _actor_user_id: string; _position_id: string; _reason?: string }
        Returns: Json
      }
      has_capped_publication_exception: {
        Args: { _match_id: string; _run_id: string }
        Returns: boolean
      }
      has_client_permission: {
        Args: {
          _org: string
          _perm: Database["public"]["Enums"]["client_permission"]
          _user: string
        }
        Returns: boolean
      }
      has_org_role: {
        Args: {
          _org: string
          _roles: Database["public"]["Enums"]["membership_role"][]
          _user: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_user: { Args: { _user: string }; Returns: boolean }
      is_candidate_contact_released_to_org: {
        Args: { _cp: string; _org: string; _user: string }
        Returns: boolean
      }
      is_candidate_visible_to_org: {
        Args: { _cp: string; _org: string; _user: string }
        Returns: boolean
      }
      is_match_assigned_interviewer: {
        Args: { _match: string; _user: string }
        Returns: boolean
      }
      is_match_client_visible: {
        Args: { _match: string; _user: string }
        Returns: boolean
      }
      is_match_contact_released: {
        Args: { _match: string; _user: string }
        Returns: boolean
      }
      is_org_admin: { Args: { _org: string; _user: string }; Returns: boolean }
      is_org_editor: { Args: { _org: string; _user: string }; Returns: boolean }
      is_org_member: { Args: { _org: string; _user: string }; Returns: boolean }
      is_org_viewer: { Args: { _org: string; _user: string }; Returns: boolean }
      is_owning_candidate: {
        Args: { _cp: string; _user: string }
        Returns: boolean
      }
      is_platform_admin: { Args: { _user: string }; Returns: boolean }
      is_platform_staff: { Args: { _user: string }; Returns: boolean }
      is_position_applicant: {
        Args: { _position: string; _user: string }
        Returns: boolean
      }
      mark_matches_score_stale: {
        Args: { _match_ids: string[]; _reason: string }
        Returns: number
      }
      mark_position_scores_stale: {
        Args: { _position_id: string; _reason: string }
        Returns: number
      }
      match_in_org: {
        Args: { _match_id: string; _org: string }
        Returns: boolean
      }
      notify_platform_staff: {
        Args: {
          _body: string
          _event_type: Database["public"]["Enums"]["event_type"]
          _link_path: string
          _organization_id: string
          _title: string
        }
        Returns: undefined
      }
      outreach_contact_allowed: {
        Args: {
          _candidate_profile_id: string
          _channel: Database["public"]["Enums"]["outreach_channel"]
          _org: string
        }
        Returns: Json
      }
      person_for_candidate_profile: { Args: { _cp: string }; Returns: string }
      position_in_org: {
        Args: { _org: string; _position_id: string }
        Returns: boolean
      }
      public_application_effort: {
        Args: { _position_id: string }
        Returns: Json
      }
      public_position_closure: { Args: { _id: string }; Returns: Json }
      public_position_employer: { Args: { _id: string }; Returns: Json }
      public_position_employers: {
        Args: { _ids: string[] }
        Returns: {
          logo_url: string
          name: string
          position_id: string
        }[]
      }
      public_position_posting: { Args: { _id: string }; Returns: Json }
      public_publishable_position_ids: {
        Args: { _ids: string[] }
        Returns: string[]
      }
      purge_expired_intake_drafts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      qa_purge_test_organizations: { Args: { _names: string[] }; Returns: Json }
      queue_position_rescore: {
        Args: { _position_id: string; _reason: string }
        Returns: number
      }
      reapply_claude_overrides: {
        Args: { p_apply?: boolean; p_position_id: string }
        Returns: {
          applied: boolean
          from_run: string
          match_id: string
          score: number
          to_run: string
        }[]
      }
      recompute_screening_eligibility: {
        Args: { p_apply?: boolean; p_position_id?: string }
        Returns: {
          applied: boolean
          eligibility_after: string
          eligibility_before: string
          failed_dealbreakers: string[]
          match_id: string
          position_id: string
        }[]
      }
      record_authz_test_run: {
        Args: Record<PropertyKey, never>
        Returns: {
          checks: number
          failures: number
          suite: string
        }[]
      }
      requirement_text_key: { Args: { t: string }; Returns: string }
      resolve_talent_person: {
        Args: {
          _auth_user_id?: string
          _candidate_profile_id?: string
          _display_name?: string
          _email?: string
          _linkedin?: string
          _phone?: string
        }
        Returns: string
      }
      role_family_of: { Args: { _title: string }; Returns: string }
      run_all_authz_tests: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      run_authz_tests: { Args: Record<PropertyKey, never>; Returns: string[] }
      run_collaborator_role_tests: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      run_scoring_authz_tests: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      run_talent_pool_rls_proof: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      run_tenant_isolation_proof: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      score_band: {
        Args: { _score: number }
        Returns: Database["public"]["Enums"]["score_band"]
      }
      scoring_readiness: { Args: { _match_id: string }; Returns: Json }
      screening_question_prohibited: { Args: { _q: string }; Returns: boolean }
      set_position_intensity: {
        Args: {
          _intensity: Database["public"]["Enums"]["role_intensity"]
          _org: string
          _position: string
        }
        Returns: {
          id: string
          intensity: Database["public"]["Enums"]["role_intensity"]
          status: Database["public"]["Enums"]["position_status"]
          title: string
        }[]
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      sweep_expired_support_sessions: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      sweep_stale_scheduled_interviews: {
        Args: Record<PropertyKey, never>
        Returns: {
          completed_count: number
          no_show_count: number
        }[]
      }
      sync_cron_invoke_secret: { Args: { _secret: string }; Returns: undefined }
      write_back_closed_search: {
        Args: { _position_id: string }
        Returns: Json
      }
    }
    Enums: {
      admin_review_status: "pending" | "approved" | "rejected" | "on_hold"
      answer_type:
        | "text"
        | "long_text"
        | "single_choice"
        | "multi_choice"
        | "boolean"
        | "number"
        | "date"
      app_role: "admin" | "client" | "candidate"
      application_status:
        | "submitted"
        | "processing"
        | "ready_for_review"
        | "withdrawn"
        | "rejected"
        | "archived"
      canonical_scoring_state:
        | "ingestion"
        | "evidence_extraction"
        | "provisional_scoring"
        | "human_review"
        | "approved"
        | "published_to_client"
        | "returned_for_correction"
        | "superseded"
        | "failed"
      client_decision_type:
        | "shortlist"
        | "request_interview"
        | "request_information"
        | "not_moving_forward"
        | "hire"
        | "offer"
        | "hold"
        | "feedback"
        | "request_contact_release"
      client_permission:
        | "view_candidates"
        | "add_feedback"
        | "request_interviews"
        | "manage_jobs"
        | "invite_members"
        | "view_reports"
      client_visibility: "hidden" | "visible" | "archived"
      delivery_channel: "in_app" | "email" | "sms" | "teams"
      delivery_status:
        | "created"
        | "queued"
        | "provider_accepted"
        | "delivered"
        | "failed"
        | "bounced"
        | "suppressed"
      eligibility_status:
        | "not_evaluated"
        | "eligible"
        | "not_eligible"
        | "needs_validation"
        | "excepted"
      employment_type:
        | "full_time"
        | "part_time"
        | "contract"
        | "temporary"
        | "internship"
      event_type:
        | "intake_submitted"
        | "clarification_requested"
        | "position_approved"
        | "position_activated"
        | "position_paused"
        | "application_received"
        | "candidate_processing_completed"
        | "candidate_ready_for_admin_review"
        | "candidate_published"
        | "client_shortlisted"
        | "interview_requested"
        | "interview_scheduled"
        | "client_feedback_submitted"
        | "candidate_hired"
        | "position_filled"
        | "position_closed"
        | "message_sent"
        | "position_updated"
        | "position_reopened"
        | "cv_parsed"
        | "cv_parse_failed"
        | "screening_completed"
        | "screening_needs_review"
        | "contact_released"
        | "contact_revoked"
        | "client_viewed_candidate"
        | "interview_completed"
        | "interview_cancelled"
        | "candidate_stage_changed"
        | "document_added"
        | "member_invited"
        | "member_removed"
        | "client_hold"
        | "client_declined"
        | "client_information_requested"
        | "contact_release_requested"
        | "interview_rescheduled"
        | "payment_failed"
        | "integration_failed"
        | "security_alert"
        | "agent_run_blocked"
        | "role_information_missing"
        | "approval_needed"
        | "shortlist_ready"
        | "scoring_completed"
        | "sync_completed"
        | "scheduled_run_completed"
      file_status: "uploading" | "ready" | "failed" | "deleted"
      hire_close_reason:
        | "candidate_declined"
        | "counter_offer"
        | "other_offer_accepted"
        | "compensation_mismatch"
        | "role_paused"
        | "budget"
        | "timing"
        | "culture_fit"
        | "background_check"
        | "position_cancelled"
        | "other"
      hire_status:
        | "offer_drafted"
        | "offer_sent"
        | "offer_negotiating"
        | "offer_accepted"
        | "offer_declined"
        | "hire_confirmed"
        | "closed_lost"
      integrity_status:
        | "ok"
        | "missing_required"
        | "contradictions"
        | "manual_review"
      interview_status:
        | "requested"
        | "scheduling"
        | "scheduled"
        | "completed"
        | "cancelled"
      job_status:
        | "queued"
        | "running"
        | "completed"
        | "failed"
        | "cancelled"
        | "superseded"
      match_stage:
        | "new"
        | "reviewing"
        | "delivered"
        | "shortlisted"
        | "interview_process"
        | "offer"
        | "hired"
        | "not_moving_forward"
        | "archived"
      membership_role:
        | "platform_admin"
        | "operations"
        | "client_admin"
        | "client_editor"
        | "client_viewer"
        | "candidate"
      membership_status: "active" | "invited" | "suspended" | "removed"
      migration_row_status:
        | "pending"
        | "imported"
        | "verified"
        | "superseded"
        | "rejected"
        | "skipped"
      migration_run_status:
        | "planned"
        | "running"
        | "completed"
        | "failed"
        | "aborted"
      migration_validation_status: "not_run" | "passed" | "warned" | "failed"
      notification_audience: "admin" | "client" | "candidate"
      org_status: "prospect" | "active" | "paused" | "archived"
      outreach_campaign_status:
        | "draft"
        | "active"
        | "paused"
        | "completed"
        | "archived"
      outreach_channel:
        | "email"
        | "linkedin"
        | "phone"
        | "sms"
        | "referral"
        | "event"
        | "other"
      outreach_engagement_state:
        | "cold"
        | "contacted"
        | "engaged"
        | "warm"
        | "hot"
        | "opted_out"
      outreach_reply_category:
        | "interested"
        | "not_interested"
        | "future"
        | "referral"
        | "out_of_office"
        | "unsubscribe"
        | "other"
      outreach_touch_state:
        | "queued"
        | "sent"
        | "delivered"
        | "bounced"
        | "opened"
        | "replied"
        | "opted_out"
        | "failed"
      payment_status:
        | "unpaid"
        | "pending"
        | "paid"
        | "refunded"
        | "exempt"
        | "covered"
      position_status:
        | "draft"
        | "submitted"
        | "under_review"
        | "needs_clarification"
        | "approved"
        | "active"
        | "paused"
        | "filled"
        | "closed"
        | "archived"
      position_visibility: "public" | "private" | "internal"
      processing_state:
        | "queued"
        | "parsing"
        | "ocr_required"
        | "parsed"
        | "enriching"
        | "ready_to_score"
        | "scoring"
        | "scored"
        | "manual_review_required"
        | "provider_blocked"
        | "failed"
      profile_status: "active" | "suspended" | "deleted"
      recommendation_status:
        | "pending"
        | "shortlist"
        | "review"
        | "hold_for_validation"
        | "do_not_recommend"
      role_intensity: "steady" | "standard" | "aggressive"
      role_memory_kind:
        | "brief"
        | "rationale"
        | "handoff"
        | "candidate_reasoning"
        | "decision"
        | "risk"
        | "next_step"
      rubric_version_status:
        | "draft"
        | "pending_approval"
        | "pending_client_approval"
        | "approved"
        | "active"
        | "superseded"
      score_band:
        | "exceptional"
        | "top"
        | "strong"
        | "consider"
        | "not_recommended"
        | "unscored"
      score_decision_type:
        | "approve"
        | "override"
        | "reject"
        | "request_recompute"
      score_status: "queued" | "running" | "completed" | "failed" | "cancelled"
      shortlist_share_mode: "review" | "presentation" | "compare"
      silver_consent: "granted" | "pending" | "declined" | "withdrawn"
      silver_reason:
        | "role_filled"
        | "timing"
        | "comp_gap"
        | "level_mismatch"
        | "geo"
        | "better_fit_selected"
        | "skills_gap"
        | "other"
      source_kind:
        | "inbound"
        | "sourced"
        | "referral"
        | "agency"
        | "rehire"
        | "event"
        | "other"
      task_priority: "low" | "normal" | "high" | "urgent"
      task_status: "open" | "in_progress" | "done" | "cancelled"
      work_model: "remote" | "hybrid" | "onsite"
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
      admin_review_status: ["pending", "approved", "rejected", "on_hold"],
      answer_type: [
        "text",
        "long_text",
        "single_choice",
        "multi_choice",
        "boolean",
        "number",
        "date",
      ],
      app_role: ["admin", "client", "candidate"],
      application_status: [
        "submitted",
        "processing",
        "ready_for_review",
        "withdrawn",
        "rejected",
        "archived",
      ],
      canonical_scoring_state: [
        "ingestion",
        "evidence_extraction",
        "provisional_scoring",
        "human_review",
        "approved",
        "published_to_client",
        "returned_for_correction",
        "superseded",
        "failed",
      ],
      client_decision_type: [
        "shortlist",
        "request_interview",
        "request_information",
        "not_moving_forward",
        "hire",
        "offer",
        "hold",
        "feedback",
        "request_contact_release",
      ],
      client_permission: [
        "view_candidates",
        "add_feedback",
        "request_interviews",
        "manage_jobs",
        "invite_members",
        "view_reports",
      ],
      client_visibility: ["hidden", "visible", "archived"],
      delivery_channel: ["in_app", "email", "sms", "teams"],
      delivery_status: [
        "created",
        "queued",
        "provider_accepted",
        "delivered",
        "failed",
        "bounced",
        "suppressed",
      ],
      eligibility_status: [
        "not_evaluated",
        "eligible",
        "not_eligible",
        "needs_validation",
        "excepted",
      ],
      employment_type: [
        "full_time",
        "part_time",
        "contract",
        "temporary",
        "internship",
      ],
      event_type: [
        "intake_submitted",
        "clarification_requested",
        "position_approved",
        "position_activated",
        "position_paused",
        "application_received",
        "candidate_processing_completed",
        "candidate_ready_for_admin_review",
        "candidate_published",
        "client_shortlisted",
        "interview_requested",
        "interview_scheduled",
        "client_feedback_submitted",
        "candidate_hired",
        "position_filled",
        "position_closed",
        "message_sent",
        "position_updated",
        "position_reopened",
        "cv_parsed",
        "cv_parse_failed",
        "screening_completed",
        "screening_needs_review",
        "contact_released",
        "contact_revoked",
        "client_viewed_candidate",
        "interview_completed",
        "interview_cancelled",
        "candidate_stage_changed",
        "document_added",
        "member_invited",
        "member_removed",
        "client_hold",
        "client_declined",
        "client_information_requested",
        "contact_release_requested",
        "interview_rescheduled",
        "payment_failed",
        "integration_failed",
        "security_alert",
        "agent_run_blocked",
        "role_information_missing",
        "approval_needed",
        "shortlist_ready",
        "scoring_completed",
        "sync_completed",
        "scheduled_run_completed",
      ],
      file_status: ["uploading", "ready", "failed", "deleted"],
      hire_close_reason: [
        "candidate_declined",
        "counter_offer",
        "other_offer_accepted",
        "compensation_mismatch",
        "role_paused",
        "budget",
        "timing",
        "culture_fit",
        "background_check",
        "position_cancelled",
        "other",
      ],
      hire_status: [
        "offer_drafted",
        "offer_sent",
        "offer_negotiating",
        "offer_accepted",
        "offer_declined",
        "hire_confirmed",
        "closed_lost",
      ],
      integrity_status: [
        "ok",
        "missing_required",
        "contradictions",
        "manual_review",
      ],
      interview_status: [
        "requested",
        "scheduling",
        "scheduled",
        "completed",
        "cancelled",
      ],
      job_status: [
        "queued",
        "running",
        "completed",
        "failed",
        "cancelled",
        "superseded",
      ],
      match_stage: [
        "new",
        "reviewing",
        "delivered",
        "shortlisted",
        "interview_process",
        "offer",
        "hired",
        "not_moving_forward",
        "archived",
      ],
      membership_role: [
        "platform_admin",
        "operations",
        "client_admin",
        "client_editor",
        "client_viewer",
        "candidate",
      ],
      membership_status: ["active", "invited", "suspended", "removed"],
      migration_row_status: [
        "pending",
        "imported",
        "verified",
        "superseded",
        "rejected",
        "skipped",
      ],
      migration_run_status: [
        "planned",
        "running",
        "completed",
        "failed",
        "aborted",
      ],
      migration_validation_status: ["not_run", "passed", "warned", "failed"],
      notification_audience: ["admin", "client", "candidate"],
      org_status: ["prospect", "active", "paused", "archived"],
      outreach_campaign_status: [
        "draft",
        "active",
        "paused",
        "completed",
        "archived",
      ],
      outreach_channel: [
        "email",
        "linkedin",
        "phone",
        "sms",
        "referral",
        "event",
        "other",
      ],
      outreach_engagement_state: [
        "cold",
        "contacted",
        "engaged",
        "warm",
        "hot",
        "opted_out",
      ],
      outreach_reply_category: [
        "interested",
        "not_interested",
        "future",
        "referral",
        "out_of_office",
        "unsubscribe",
        "other",
      ],
      outreach_touch_state: [
        "queued",
        "sent",
        "delivered",
        "bounced",
        "opened",
        "replied",
        "opted_out",
        "failed",
      ],
      payment_status: [
        "unpaid",
        "pending",
        "paid",
        "refunded",
        "exempt",
        "covered",
      ],
      position_status: [
        "draft",
        "submitted",
        "under_review",
        "needs_clarification",
        "approved",
        "active",
        "paused",
        "filled",
        "closed",
        "archived",
      ],
      position_visibility: ["public", "private", "internal"],
      processing_state: [
        "queued",
        "parsing",
        "ocr_required",
        "parsed",
        "enriching",
        "ready_to_score",
        "scoring",
        "scored",
        "manual_review_required",
        "provider_blocked",
        "failed",
      ],
      profile_status: ["active", "suspended", "deleted"],
      recommendation_status: [
        "pending",
        "shortlist",
        "review",
        "hold_for_validation",
        "do_not_recommend",
      ],
      role_intensity: ["steady", "standard", "aggressive"],
      role_memory_kind: [
        "brief",
        "rationale",
        "handoff",
        "candidate_reasoning",
        "decision",
        "risk",
        "next_step",
      ],
      rubric_version_status: [
        "draft",
        "pending_approval",
        "pending_client_approval",
        "approved",
        "active",
        "superseded",
      ],
      score_band: [
        "exceptional",
        "top",
        "strong",
        "consider",
        "not_recommended",
        "unscored",
      ],
      score_decision_type: [
        "approve",
        "override",
        "reject",
        "request_recompute",
      ],
      score_status: ["queued", "running", "completed", "failed", "cancelled"],
      shortlist_share_mode: ["review", "presentation", "compare"],
      silver_consent: ["granted", "pending", "declined", "withdrawn"],
      silver_reason: [
        "role_filled",
        "timing",
        "comp_gap",
        "level_mismatch",
        "geo",
        "better_fit_selected",
        "skills_gap",
        "other",
      ],
      source_kind: [
        "inbound",
        "sourced",
        "referral",
        "agency",
        "rehire",
        "event",
        "other",
      ],
      task_priority: ["low", "normal", "high", "urgent"],
      task_status: ["open", "in_progress", "done", "cancelled"],
      work_model: ["remote", "hybrid", "onsite"],
    },
  },
} as const
