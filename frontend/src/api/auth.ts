import type { AuthResponse, RegisterResponse } from '../types'

const BASE = '/auth'

async function request<T>(url: string, body: object): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? 'Ошибка сервера')
  return data as T
}

export function login(email: string, password: string): Promise<AuthResponse> {
  return request(`${BASE}/login`, { email, password })
}

export function register(username: string, email: string, password: string): Promise<RegisterResponse> {
  return request(`${BASE}/register`, { username, email, password })
}

export function verify(userId: number, code: string): Promise<AuthResponse> {
  return request(`${BASE}/verify`, { user_id: userId, code })
}

export async function resendCode(userId: number): Promise<void> {
  const res = await fetch(`${BASE}/resend`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: userId }),
  })
  if (!res.ok && res.status !== 204) {
    const data = await res.json().catch(() => ({}))
    throw new Error((data as { error?: string }).error ?? 'Ошибка сервера')
  }
}
