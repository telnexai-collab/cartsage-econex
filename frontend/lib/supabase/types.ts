export interface Database {
  public: {
    Tables: {
      receipts: {
        Row: {
          id: string
          user_id: string
          created_at: string
          receipt_id: string | null
          items_json: string
          baseline_json: string | null
          optimized_json: string | null
          total_cost: number | null
          total_co2: number | null
        }
        Insert: {
          id?: string
          user_id: string
          created_at?: string
          receipt_id?: string | null
          items_json: string
          baseline_json?: string | null
          optimized_json?: string | null
          total_cost?: number | null
          total_co2?: number | null
        }
        Update: {
          id?: string
          user_id?: string
          created_at?: string
          receipt_id?: string | null
          items_json?: string
          baseline_json?: string | null
          optimized_json?: string | null
          total_cost?: number | null
          total_co2?: number | null
        }
      }
    }
  }
}





