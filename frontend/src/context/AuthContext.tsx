import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'

interface AuthState {
  token: string | null
  userId: number | null
}

interface AuthContextValue extends AuthState {
  signIn: (token: string, userId: number) => void
  signOut: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

const TOKEN_KEY = 'moex_token'
const USER_KEY  = 'moex_user_id'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() => ({
    token:  localStorage.getItem(TOKEN_KEY),
    userId: Number(localStorage.getItem(USER_KEY)) || null,
  }))

  const signIn = useCallback((token: string, userId: number) => {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USER_KEY, String(userId))
    setState({ token, userId })
  }, [])

  const signOut = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setState({ token: null, userId: null })
  }, [])

  return (
    <AuthContext.Provider value={{ ...state, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
