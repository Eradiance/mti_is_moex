import { useState, type FormEvent } from 'react'
import { useAuth } from '../context/AuthContext'
import * as authApi from '../api/auth'

type Tab = 'login' | 'register'
type Step = 'form' | 'verify'

export default function AuthPage() {
  const { signIn } = useAuth()
  const [tab, setTab]             = useState<Tab>('login')
  const [step, setStep]           = useState<Step>('form')
  const [pendingUserId, setPendingUserId] = useState<number | null>(null)
  const [username, setUsername]   = useState('')
  const [email, setEmail]         = useState('')
  const [password, setPassword]   = useState('')
  const [code, setCode]           = useState('')
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState<string | null>(null)
  const [info, setInfo]           = useState<string | null>(null)

  function switchTab(t: Tab) {
    setTab(t)
    setStep('form')
    setError(null)
    setInfo(null)
    setUsername('')
    setEmail('')
    setPassword('')
    setCode('')
    setPendingUserId(null)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setLoading(true)
    try {
      if (tab === 'login') {
        const resp = await authApi.login(email, password)
        signIn(resp.token, resp.user_id)
      } else {
        const resp = await authApi.register(username, email, password)
        setPendingUserId(resp.user_id)
        setStep('verify')
        setInfo(`Код подтверждения отправлен на ${email}`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Неизвестная ошибка')
    } finally {
      setLoading(false)
    }
  }

  async function handleVerify(e: FormEvent) {
    e.preventDefault()
    if (!pendingUserId) return
    setError(null)
    setInfo(null)
    setLoading(true)
    try {
      const resp = await authApi.verify(pendingUserId, code)
      signIn(resp.token, resp.user_id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Неизвестная ошибка')
    } finally {
      setLoading(false)
    }
  }

  async function handleResend() {
    if (!pendingUserId) return
    setError(null)
    setInfo(null)
    setLoading(true)
    try {
      await authApi.resendCode(pendingUserId)
      setInfo('Новый код отправлен на вашу почту')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка отправки кода')
    } finally {
      setLoading(false)
    }
  }

  if (step === 'verify') {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h1>MOEX Dashboard</h1>
          <p className="subtitle">Подтверждение email</p>

          {error && <div className="error-msg">{error}</div>}
          {info  && <div className="info-msg">{info}</div>}

          <form onSubmit={handleVerify}>
            <div className="form-group">
              <label>Код из письма</label>
              <input
                type="text"
                placeholder="000000"
                value={code}
                onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                required
                autoComplete="one-time-code"
                inputMode="numeric"
                maxLength={6}
                style={{ letterSpacing: '0.3em', fontSize: '1.4rem', textAlign: 'center' }}
              />
            </div>

            <button type="submit" className="btn-primary" disabled={loading || code.length !== 6}>
              {loading ? 'Загрузка...' : 'Подтвердить'}
            </button>
          </form>

          <button
            className="btn-link"
            onClick={handleResend}
            disabled={loading}
            style={{ marginTop: '0.75rem', width: '100%' }}
          >
            Отправить код повторно
          </button>

          <button
            className="btn-link"
            onClick={() => switchTab('register')}
            style={{ marginTop: '0.5rem', width: '100%', opacity: 0.6 }}
          >
            Назад
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>MOEX Dashboard</h1>
        <p className="subtitle">Котировки Московской биржи</p>

        <div className="tab-row">
          <button className={`tab-btn ${tab === 'login' ? 'active' : ''}`} onClick={() => switchTab('login')}>
            Вход
          </button>
          <button className={`tab-btn ${tab === 'register' ? 'active' : ''}`} onClick={() => switchTab('register')}>
            Регистрация
          </button>
        </div>

        {error && <div className="error-msg">{error}</div>}
        {info  && <div className="info-msg">{info}</div>}

        <form onSubmit={handleSubmit}>
          {tab === 'register' && (
            <div className="form-group">
              <label>Имя пользователя</label>
              <input
                type="text"
                placeholder="username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
                autoComplete="username"
              />
            </div>
          )}

          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              placeholder="email@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>

          <div className="form-group">
            <label>Пароль</label>
            <input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
            />
          </div>

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Загрузка...' : tab === 'login' ? 'Войти' : 'Зарегистрироваться'}
          </button>
        </form>
      </div>
    </div>
  )
}
