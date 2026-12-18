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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      ai_config: {
        Row: {
          active: boolean
          api_key_ref: string | null
          base_url: string | null
          id: string
          model: string | null
          options: NonNullable<Json>
          provider: Database["public"]["Enums"]["ai_provider"]
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          api_key_ref?: string | null
          base_url?: string | null
          id?: string
          model?: string | null
          options?: NonNullable<Json>
          provider: Database["public"]["Enums"]["ai_provider"]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          api_key_ref?: string | null
          base_url?: string | null
          id?: string
          model?: string | null
          options?: NonNullable<Json>
          provider?: Database["public"]["Enums"]["ai_provider"]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      class_students: {
        Row: {
          class_id: string
          created_at: string
          school_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          school_id: string
          student_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          school_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_students_class_id_school_id_fkey"
            columns: ["class_id", "school_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "class_students_student_id_school_id_fkey"
            columns: ["student_id", "school_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      class_teachers: {
        Row: {
          class_id: string
          created_at: string
          school_id: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          school_id: string
          teacher_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          school_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_teachers_class_id_school_id_fkey"
            columns: ["class_id", "school_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "class_teachers_teacher_id_school_id_fkey"
            columns: ["teacher_id", "school_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      classes: {
        Row: {
          created_at: string
          id: string
          name: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          school_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "classes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      device_link_codes: {
        Row: {
          code: string
          created_at: string
          device_id: string
          expires_at: string
          id: string
          school_id: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          device_id: string
          expires_at: string
          id?: string
          school_id: string
          used_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          device_id?: string
          expires_at?: string
          id?: string
          school_id?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "device_link_codes_device_id_school_id_fkey"
            columns: ["device_id", "school_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      devices: {
        Row: {
          created_at: string
          id: string
          last_seen_at: string | null
          linked_at: string | null
          name: string
          school_id: string
          token_hash: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_seen_at?: string | null
          linked_at?: string | null
          name: string
          school_id: string
          token_hash: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          last_seen_at?: string | null
          linked_at?: string | null
          name?: string
          school_id?: string
          token_hash?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "devices_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_user_id_school_id_fkey"
            columns: ["user_id", "school_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          language: string
          role: Database["public"]["Enums"]["user_role"]
          roomi_user_id: string | null
          school_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          id: string
          language?: string
          role: Database["public"]["Enums"]["user_role"]
          roomi_user_id?: string | null
          school_id: string
          username: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          language?: string
          role?: Database["public"]["Enums"]["user_role"]
          roomi_user_id?: string | null
          school_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      recordings: {
        Row: {
          attempts: number
          content_type: string
          created_at: string
          detected_language: string | null
          device_id: string | null
          duration_s: number
          error: string | null
          id: string
          processing_started_at: string | null
          recorded_at: string
          school_id: string
          size_bytes: number | null
          status: Database["public"]["Enums"]["recording_status"]
          storage_path: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          content_type: string
          created_at?: string
          detected_language?: string | null
          device_id?: string | null
          duration_s: number
          error?: string | null
          id?: string
          processing_started_at?: string | null
          recorded_at: string
          school_id: string
          size_bytes?: number | null
          status?: Database["public"]["Enums"]["recording_status"]
          storage_path?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          content_type?: string
          created_at?: string
          detected_language?: string | null
          device_id?: string | null
          duration_s?: number
          error?: string | null
          id?: string
          processing_started_at?: string | null
          recorded_at?: string
          school_id?: string
          size_bytes?: number | null
          status?: Database["public"]["Enums"]["recording_status"]
          storage_path?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recordings_device_id_school_id_fkey"
            columns: ["device_id", "school_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id", "school_id"]
          },
          {
            foreignKeyName: "recordings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recordings_user_id_school_id_fkey"
            columns: ["user_id", "school_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
      schools: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      transcripts: {
        Row: {
          created_at: string
          edited_at: string | null
          edited_by: string | null
          id: string
          model: string
          provider: string
          recording_id: string
          school_id: string
          segments: Json | null
          text: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          edited_at?: string | null
          edited_by?: string | null
          id?: string
          model: string
          provider: string
          recording_id: string
          school_id: string
          segments?: Json | null
          text: string
        }
        Update: {
          created_at?: string
          edited_at?: string | null
          edited_by?: string | null
          id?: string
          model?: string
          provider?: string
          recording_id?: string
          school_id?: string
          segments?: Json | null
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "transcripts_edited_by_fkey"
            columns: ["edited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transcripts_recording_id_school_id_fkey"
            columns: ["recording_id", "school_id"]
            isOneToOne: false
            referencedRelation: "recordings"
            referencedColumns: ["id", "school_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_device: {
        Args: { p_code: string }
        Returns: {
          device_id: string
          device_name: string
        }[]
      }
      claim_recording_for_processing: {
        Args: {
          p_max_attempts: number
          p_recording_id: string
          p_stale_after_s: number
        }
        Returns: {
          attempts: number
          content_type: string
          created_at: string
          detected_language: string | null
          device_id: string | null
          duration_s: number
          error: string | null
          id: string
          processing_started_at: string | null
          recorded_at: string
          school_id: string
          size_bytes: number | null
          status: Database["public"]["Enums"]["recording_status"]
          storage_path: string | null
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "recordings"
          isOneToOne: false
          isSetofReturn: true
        }
      }
    }
    Enums: {
      ai_provider: "kdg" | "vertex" | "openai_compatible"
      recording_status:
        | "pending_upload"
        | "uploaded"
        | "processing"
        | "done"
        | "failed"
      user_role: "student" | "teacher" | "admin"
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
      ai_provider: ["kdg", "vertex", "openai_compatible"],
      recording_status: [
        "pending_upload",
        "uploaded",
        "processing",
        "done",
        "failed",
      ],
      user_role: ["student", "teacher", "admin"],
    },
  },
} as const
