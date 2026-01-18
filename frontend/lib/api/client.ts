const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

export interface OCRLine {
  raw: string
  name: string
  quantity: number | null
  price: number | null
}

export interface OptimizeItem {
  name: string
  quantity: number
  price: number
  category_id?: string | null
  weight_kg: number
}

export interface OptimizeRequest {
  receipt_items: OptimizeItem[]
  target_reduction?: number
  budget_tolerance?: number
  diet_type?: string
}

export interface Metrics {
  total_cost: number
  total_co2: number
}

export interface SwapSuggestion {
  original_index: number
  original_item: OptimizeItem
  swapped_item: OptimizeItem
  delta_cost: number
  delta_co2: number
}

export interface OptimizeResponse {
  baseline: Metrics
  optimized: Metrics
  swaps: SwapSuggestion[]
  used_heuristic: boolean
  solver_status: string
}

export interface CO2Row {
  category_id: string
  name: string
  co2_per_kg: number
  source: string | null
  uncertainty: number | null
  cuisine_json: string | null
  typical_price: number | null
}

export interface CO2ListResponse {
  data: CO2Row[]
}

export interface AliasRow {
  brand_string: string
  category_id: string
  confidence: number
  user_verified: number
}

export interface AliasListResponse {
  aliases: AliasRow[]
}

export interface AliasCreateRequest {
  brand_string: string
  category_id: string
  confidence?: number
  user_verified?: number
}

class ApiClient {
  private baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }))
      throw new Error(error.message || error.detail || `HTTP error! status: ${response.status}`)
    }

    return response.json()
  }

  async ocr(file: File): Promise<OCRLine[]> {
    const formData = new FormData()
    formData.append('file', file)

    const response = await fetch(`${this.baseUrl}/ocr`, {
      method: 'POST',
      body: formData,
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }))
      throw new Error(error.message || error.detail || `HTTP error! status: ${response.status}`)
    }

    return response.json()
  }

  async optimize(payload: OptimizeRequest): Promise<OptimizeResponse> {
    return this.request<OptimizeResponse>('/optimize', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  }

  async getCO2Data(): Promise<CO2ListResponse> {
    return this.request<CO2ListResponse>('/co2-data')
  }

  async getAliases(): Promise<AliasListResponse> {
    return this.request<AliasListResponse>('/aliases')
  }

  async createAlias(payload: AliasCreateRequest): Promise<AliasRow> {
    return this.request<AliasRow>('/aliases', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  }
}

export const apiClient = new ApiClient(API_URL)





