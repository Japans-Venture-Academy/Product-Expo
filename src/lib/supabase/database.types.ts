export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      attendees: {
        Row: {
          card_id: string;
          created_at: string;
          device_token: string;
          email: string | null;
          group_index: number | null;
          id: string;
          instagram: string | null;
          intro: string | null;
          linkedin: string | null;
          looking_for: string[];
          name: string;
          organization: string | null;
          role: string;
          sectors: string[];
          show_in_matches: boolean;
          startup_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          card_id?: string;
          created_at?: string;
          device_token?: string;
          email?: string | null;
          group_index?: number | null;
          id?: string;
          instagram?: string | null;
          intro?: string | null;
          linkedin?: string | null;
          looking_for?: string[];
          name: string;
          organization?: string | null;
          role: string;
          sectors?: string[];
          show_in_matches?: boolean;
          startup_id?: string | null;
        };
        Update: {
          card_id?: string;
          created_at?: string;
          device_token?: string;
          email?: string | null;
          group_index?: number | null;
          id?: string;
          instagram?: string | null;
          intro?: string | null;
          linkedin?: string | null;
          looking_for?: string[];
          name?: string;
          organization?: string | null;
          role?: string;
          sectors?: string[];
          show_in_matches?: boolean;
          startup_id?: string | null;
        };
        Relationships: [];
      };
      event_state: {
        Row: {
          announcement: string | null;
          announcement_seq: number;
          current_pitch: string | null;
          event_epoch: string;
          groups_revealed: boolean;
          guessing_open: boolean;
          id: number;
          investing_open: boolean;
          investing_revealed: boolean;
          qa_open: boolean;
          quiz_revealed: boolean;
          recall_closed: string[];
          recall_round: string | null;
          registration_open: boolean;
          timeline_now: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          announcement?: string | null;
          announcement_seq?: number;
          current_pitch?: string | null;
          event_epoch?: string;
          groups_revealed?: boolean;
          guessing_open?: boolean;
          id?: number;
          investing_open?: boolean;
          investing_revealed?: boolean;
          qa_open?: boolean;
          quiz_revealed?: boolean;
          recall_closed?: string[];
          recall_round?: string | null;
          registration_open?: boolean;
          timeline_now?: number | null;
          updated_at?: string;
        };
        Update: {
          announcement?: string | null;
          announcement_seq?: number;
          current_pitch?: string | null;
          event_epoch?: string;
          groups_revealed?: boolean;
          guessing_open?: boolean;
          id?: number;
          investing_open?: boolean;
          investing_revealed?: boolean;
          qa_open?: boolean;
          quiz_revealed?: boolean;
          recall_closed?: string[];
          recall_round?: string | null;
          registration_open?: boolean;
          timeline_now?: number | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      guesses: {
        Row: {
          attendee_id: string;
          option_index: number;
          startup_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attendee_id: string;
          option_index: number;
          startup_id: string;
          updated_at?: string;
        };
        Update: {
          attendee_id?: string;
          option_index?: number;
          startup_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "guesses_attendee_id_fkey";
            columns: ["attendee_id"];
            isOneToOne: false;
            referencedRelation: "attendees";
            referencedColumns: ["id"];
          },
        ];
      };
      investment_reasons: {
        Row: {
          attendee_id: string;
          reason: string;
          startup_id: string;
        };
        ComputedFields: never;
        Insert: {
          attendee_id: string;
          reason: string;
          startup_id: string;
        };
        Update: {
          attendee_id?: string;
          reason?: string;
          startup_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "investment_reasons_attendee_id_fkey";
            columns: ["attendee_id"];
            isOneToOne: false;
            referencedRelation: "attendees";
            referencedColumns: ["id"];
          },
        ];
      };
      investments: {
        Row: {
          amount: number;
          attendee_id: string;
          startup_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          attendee_id: string;
          startup_id: string;
        };
        Update: {
          amount?: number;
          attendee_id?: string;
          startup_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "investments_attendee_id_fkey";
            columns: ["attendee_id"];
            isOneToOne: false;
            referencedRelation: "attendees";
            referencedColumns: ["id"];
          },
        ];
      };
      questions: {
        Row: {
          attendee_id: string;
          body: string;
          created_at: string;
          id: number;
          starred: boolean;
          startup_id: string;
        };
        ComputedFields: never;
        Insert: {
          attendee_id: string;
          body: string;
          created_at?: string;
          id?: never;
          starred?: boolean;
          startup_id: string;
        };
        Update: {
          attendee_id?: string;
          body?: string;
          created_at?: string;
          id?: never;
          starred?: boolean;
          startup_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "questions_attendee_id_fkey";
            columns: ["attendee_id"];
            isOneToOne: false;
            referencedRelation: "attendees";
            referencedColumns: ["id"];
          },
        ];
      };
      recall_answers: {
        Row: {
          attendee_id: string;
          option_index: number;
          question_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attendee_id: string;
          option_index: number;
          question_id: string;
          updated_at?: string;
        };
        Update: {
          attendee_id?: string;
          option_index?: number;
          question_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recall_answers_attendee_id_fkey";
            columns: ["attendee_id"];
            isOneToOne: false;
            referencedRelation: "attendees";
            referencedColumns: ["id"];
          },
        ];
      };
      recall_key: {
        Row: {
          correct_index: number;
          question_id: string;
          startup_id: string;
        };
        ComputedFields: never;
        Insert: {
          correct_index: number;
          question_id: string;
          startup_id: string;
        };
        Update: {
          correct_index?: number;
          question_id?: string;
          startup_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      attendee_counts: {
        Row: {
          founders: number | null;
          investors: number | null;
          students: number | null;
          total: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      investing_progress: {
        Row: {
          investor_count: number | null;
          total_deployed: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      investment_totals: {
        Row: {
          investor_count: number | null;
          startup_id: string;
          total: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      recall_question_stats: {
        Row: {
          answer_count: number | null;
          correct_count: number | null;
          correct_index: number;
          percent_correct: number | null;
          question_id: string;
          startup_id: string;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      announce: { Args: { p_text: string }; Returns: number };
      assign_groups: { Args: { p_assignments: Json }; Returns: undefined };
      close_recall_round: { Args: { p_key: Json; p_startup: string }; Returns: undefined };
      open_recall_round: { Args: { p_startup: string }; Returns: undefined };
      replace_investments: {
        Args: { p_allocations: Json; p_allowed: string[]; p_attendee: string; p_budget: number };
        Returns: undefined;
      };
      reset_event: { Args: Record<PropertyKey, never>; Returns: undefined };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
