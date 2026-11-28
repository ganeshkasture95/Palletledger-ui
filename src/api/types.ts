export type Role = 'ADMIN' | 'AUDITOR' | 'TECHNICIAN'

export interface User {
  id: number
  username: string
  role: Role
  is_active: boolean
  last_login: string | null
  date_joined: string
}

export interface LoginResponse {
  token: string
  user: User
}

/** The API's single error shape: {code, detail, fields}. */
export interface ApiErrorBody {
  code: string
  detail: string
  fields: Record<string, string[]>
}
