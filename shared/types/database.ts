
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "account_metrics": {
                  Row: {
                    "connection_id": string,"day": string,"engagements": number | null,"follower_gain": number | null,"followers": number | null,"impressions": number | null,"profile_views": number | null,"reach": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "connection_id": string,"day": string,"engagements"?: number | null,"follower_gain"?: number | null,"followers"?: number | null,"impressions"?: number | null,"profile_views"?: number | null,"reach"?: number | null
                  }
                  Update: {
                    "connection_id"?: string,"day"?: string,"engagements"?: number | null,"follower_gain"?: number | null,"followers"?: number | null,"impressions"?: number | null,"profile_views"?: number | null,"reach"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "account_metrics_connection_id_fkey"
      columns: ["connection_id"]
isOneToOne: false
      referencedRelation: "social_connections"
      referencedColumns: ["id"]
    }
                  ]
                },"assets": {
                  Row: {
                    "client_id": string,"created_at": string,"height": number | null,"id": string,"kind": string,"mime": string | null,"name": string,"path": string,"tags": (string)[],"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id": string,"created_at"?: string,"height"?: number | null,"id"?: string,"kind"?: string,"mime"?: string | null,"name": string,"path": string,"tags"?: (string)[],"width"?: number | null
                  }
                  Update: {
                    "client_id"?: string,"created_at"?: string,"height"?: number | null,"id"?: string,"kind"?: string,"mime"?: string | null,"name"?: string,"path"?: string,"tags"?: (string)[],"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "assets_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    }
                  ]
                },"brand_kits": {
                  Row: {
                    "audience": string | null,"body_font": NonNullable<Json>,"client_id": string,"colors": NonNullable<Json>,"cta_text": string | null,"gradients": NonNullable<Json>,"handle": string | null,"heading_font": NonNullable<Json>,"logo_dark_id": string | null,"logo_light_id": string | null,"updated_at": string,"voice": string | null,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "audience"?: string | null,"body_font"?: NonNullable<Json>,"client_id": string,"colors"?: NonNullable<Json>,"cta_text"?: string | null,"gradients"?: NonNullable<Json>,"handle"?: string | null,"heading_font"?: NonNullable<Json>,"logo_dark_id"?: string | null,"logo_light_id"?: string | null,"updated_at"?: string,"voice"?: string | null,"website"?: string | null
                  }
                  Update: {
                    "audience"?: string | null,"body_font"?: NonNullable<Json>,"client_id"?: string,"colors"?: NonNullable<Json>,"cta_text"?: string | null,"gradients"?: NonNullable<Json>,"handle"?: string | null,"heading_font"?: NonNullable<Json>,"logo_dark_id"?: string | null,"logo_light_id"?: string | null,"updated_at"?: string,"voice"?: string | null,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "brand_kits_client_id_fkey"
      columns: ["client_id"]
isOneToOne: true
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "brand_kits_logo_dark_id_fkey"
      columns: ["logo_dark_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "brand_kits_logo_light_id_fkey"
      columns: ["logo_light_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["id"]
    }
                  ]
                },"clients": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"notes": string | null,"slug": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"notes"?: string | null,"slug": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"notes"?: string | null,"slug"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clients_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"connection_secrets": {
                  Row: {
                    "access_token": string,"connection_id": string,"refresh_token": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "access_token": string,"connection_id": string,"refresh_token"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "access_token"?: string,"connection_id"?: string,"refresh_token"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "connection_secrets_connection_id_fkey"
      columns: ["connection_id"]
isOneToOne: true
      referencedRelation: "social_connections"
      referencedColumns: ["id"]
    }
                  ]
                },"fonts": {
                  Row: {
                    "category": string | null,"client_id": string,"created_at": string,"external_id": string | null,"family": string,"files": NonNullable<Json>,"id": string,"source": string,"weights": (number)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string | null,"client_id": string,"created_at"?: string,"external_id"?: string | null,"family": string,"files"?: NonNullable<Json>,"id"?: string,"source": string,"weights"?: (number)[]
                  }
                  Update: {
                    "category"?: string | null,"client_id"?: string,"created_at"?: string,"external_id"?: string | null,"family"?: string,"files"?: NonNullable<Json>,"id"?: string,"source"?: string,"weights"?: (number)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "fonts_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    }
                  ]
                },"post_metrics": {
                  Row: {
                    "clicks": number | null,"comments": number | null,"connection_id": string,"engagements": number | null,"external_id": string,"image_url": string | null,"impressions": number | null,"media_type": string | null,"permalink": string | null,"published_at": string,"reach": number | null,"reactions": number | null,"shares": number | null,"synced_at": string,"text": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "clicks"?: number | null,"comments"?: number | null,"connection_id": string,"engagements"?: number | null,"external_id": string,"image_url"?: string | null,"impressions"?: number | null,"media_type"?: string | null,"permalink"?: string | null,"published_at": string,"reach"?: number | null,"reactions"?: number | null,"shares"?: number | null,"synced_at"?: string,"text"?: string | null
                  }
                  Update: {
                    "clicks"?: number | null,"comments"?: number | null,"connection_id"?: string,"engagements"?: number | null,"external_id"?: string,"image_url"?: string | null,"impressions"?: number | null,"media_type"?: string | null,"permalink"?: string | null,"published_at"?: string,"reach"?: number | null,"reactions"?: number | null,"shares"?: number | null,"synced_at"?: string,"text"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_metrics_connection_id_fkey"
      columns: ["connection_id"]
isOneToOne: false
      referencedRelation: "social_connections"
      referencedColumns: ["id"]
    }
                  ]
                },"posts": {
                  Row: {
                    "caption": string,"client_id": string,"created_at": string,"format": string,"id": string,"project_id": string,"size": string,"source_id": string | null,"status": string,"theme": NonNullable<Json>,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "caption"?: string,"client_id": string,"created_at"?: string,"format"?: string,"id"?: string,"project_id": string,"size"?: string,"source_id"?: string | null,"status"?: string,"theme"?: NonNullable<Json>,"title"?: string,"updated_at"?: string
                  }
                  Update: {
                    "caption"?: string,"client_id"?: string,"created_at"?: string,"format"?: string,"id"?: string,"project_id"?: string,"size"?: string,"source_id"?: string | null,"status"?: string,"theme"?: NonNullable<Json>,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "posts_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posts_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posts_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "sources"
      referencedColumns: ["id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "client_id": string,"created_at": string,"description": string | null,"id": string,"name": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id": string,"created_at"?: string,"description"?: string | null,"id"?: string,"name": string,"status"?: string
                  }
                  Update: {
                    "client_id"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"name"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    }
                  ]
                },"slides": {
                  Row: {
                    "content": NonNullable<Json>,"created_at": string,"id": string,"position": number,"post_id": string,"style": NonNullable<Json>,"template": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"position"?: number,"post_id": string,"style"?: NonNullable<Json>,"template"?: string
                  }
                  Update: {
                    "content"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"position"?: number,"post_id"?: string,"style"?: NonNullable<Json>,"template"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "slides_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"social_connections": {
                  Row: {
                    "avatar_url": string | null,"client_id": string,"created_at": string,"external_id": string,"handle": string | null,"id": string,"last_error": string | null,"last_synced_at": string | null,"method": string,"name": string,"platform": string,"status": string,"token_expires_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"client_id": string,"created_at"?: string,"external_id": string,"handle"?: string | null,"id"?: string,"last_error"?: string | null,"last_synced_at"?: string | null,"method"?: string,"name": string,"platform": string,"status"?: string,"token_expires_at"?: string | null
                  }
                  Update: {
                    "avatar_url"?: string | null,"client_id"?: string,"created_at"?: string,"external_id"?: string,"handle"?: string | null,"id"?: string,"last_error"?: string | null,"last_synced_at"?: string | null,"method"?: string,"name"?: string,"platform"?: string,"status"?: string,"token_expires_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "social_connections_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    }
                  ]
                },"sources": {
                  Row: {
                    "body": string,"client_id": string,"created_at": string,"file_name": string | null,"id": string,"kind": string,"title": string,"url": string | null,"word_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"client_id": string,"created_at"?: string,"file_name"?: string | null,"id"?: string,"kind": string,"title": string,"url"?: string | null,"word_count"?: number
                  }
                  Update: {
                    "body"?: string,"client_id"?: string,"created_at"?: string,"file_name"?: string | null,"id"?: string,"kind"?: string,"title"?: string,"url"?: string | null,"word_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "sources_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    }
                  ]
                },"workspace_members": {
                  Row: {
                    "created_at": string,"role": string,"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"role"?: string,"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"role"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workspace_members_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspaces": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "can_access_client":
{ Args: { "cid": string }; Returns: boolean
                           },
"is_workspace_member":
{ Args: { "ws": string }; Returns: boolean
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
