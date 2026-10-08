/**
 * QTracker Supabase Database Types
 * Generated representation of public schema tables, columns, and foreign keys.
 * Source of truth: supabase/migrations/20261007000000_initial_schema.sql
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          timezone: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string | null;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string | null;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      subjects: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          status: 'active' | 'archived';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          status?: 'active' | 'archived';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          status?: 'active' | 'archived';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      exams: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          status: 'active' | 'archived';
          target_date: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          status?: 'active' | 'archived';
          target_date?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          status?: 'active' | 'archived';
          target_date?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      study_sessions: {
        Row: {
          id: string;
          user_id: string;
          subject_id: string;
          exam_id: string | null;
          study_date: string;
          duration_minutes: number;
          target_questions: number | null;
          correct_questions: number | null;
          wrong_questions: number | null;
          skipped_questions: number | null;
          notes: string | null;
          client_submission_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          subject_id: string;
          exam_id?: string | null;
          study_date: string;
          duration_minutes: number;
          target_questions?: number | null;
          correct_questions?: number | null;
          wrong_questions?: number | null;
          skipped_questions?: number | null;
          notes?: string | null;
          client_submission_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          subject_id?: string;
          exam_id?: string | null;
          study_date?: string;
          duration_minutes?: number;
          target_questions?: number | null;
          correct_questions?: number | null;
          wrong_questions?: number | null;
          skipped_questions?: number | null;
          notes?: string | null;
          client_submission_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'study_sessions_subject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'subjects';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'study_sessions_exam_id_fkey';
            columns: ['exam_id'];
            isOneToOne: false;
            referencedRelation: 'exams';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: string;
          title: string;
          body: string;
          severity: 'info' | 'warning' | 'alert';
          related_date: string | null;
          alert_fingerprint: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: string;
          title: string;
          body: string;
          severity?: 'info' | 'warning' | 'alert';
          related_date?: string | null;
          alert_fingerprint?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          type?: string;
          title?: string;
          body?: string;
          severity?: 'info' | 'warning' | 'alert';
          related_date?: string | null;
          alert_fingerprint?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      notification_preferences: {
        Row: {
          user_id: string;
          accuracy_alerts: boolean;
          time_alerts: boolean;
          volume_alerts: boolean;
          consistency_alerts: boolean;
          push_enabled: boolean;
          email_enabled: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          accuracy_alerts?: boolean;
          time_alerts?: boolean;
          volume_alerts?: boolean;
          consistency_alerts?: boolean;
          push_enabled?: boolean;
          email_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          accuracy_alerts?: boolean;
          time_alerts?: boolean;
          volume_alerts?: boolean;
          consistency_alerts?: boolean;
          push_enabled?: boolean;
          email_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
