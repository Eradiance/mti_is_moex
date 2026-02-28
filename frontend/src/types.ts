export interface SecurityInfo {
  secid: string
  shortname: string
  name: string
  engine: string
  market: string
  boardid: string
}

export interface HistoryEntry {
  TRADEDATE: string
  SECID: string
  OPEN: number | null
  HIGH: number | null
  LOW: number | null
  CLOSE: number | null
  VOLUME: number | null
  VALUE: number | null
}

export interface RegisterResponse {
  user_id: number
}

export interface AuthResponse {
  user_id: number
  token: string
}

export interface AuthError {
  error: string
}
