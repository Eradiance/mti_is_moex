import type { SecurityInfo, HistoryEntry } from '../types'

const BASE = '/api'

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` }
}

async function get<T>(url: string, token: string): Promise<T> {
  const res = await fetch(url, { headers: authHeader(token) })
  if (res.status === 401) throw new Error('Сессия истекла. Войдите снова.')
  if (!res.ok) throw new Error('Ошибка сервера')
  return res.json() as Promise<T>
}

export function fetchSecurities(token: string): Promise<SecurityInfo[]> {
  return get(`${BASE}/securities`, token)
}

export interface HistoryParams {
  secid: string
  engine: string
  market: string
  boardid: string
  from: string
  till: string
}

export function fetchHistory(token: string, p: HistoryParams): Promise<HistoryEntry[]> {
  const q = new URLSearchParams({
    secid: p.secid,
    engine: p.engine,
    market: p.market,
    boardid: p.boardid,
    from: p.from,
    till: p.till,
  })
  return get(`${BASE}/history?${q}`, token)
}
