import { useEffect, useState } from 'react'
import { IdCard, Lock, LogIn } from 'lucide-react'
import { BRAND } from '../config/brand'
import styles from './Login.module.css'
import BACKEND from '../lib/backend'

function formatCpf(raw: string) {
  const digits = raw.replace(/\D/g, '').slice(0, 11)
  const part1 = digits.slice(0, 3)
  const part2 = digits.slice(3, 6)
  const part3 = digits.slice(6, 9)
  const part4 = digits.slice(9, 11)
  let out = ''
  if (part1) out = part1
  if (part2) out += (out ? '.' : '') + part2
  if (part3) out += (out ? '.' : '') + part3
  if (part4) out += (out ? '-' : '') + part4
  return out
}

interface LoginProps { onLogin: () => void }

export default function Login({ onLogin }: LoginProps) {
  const [cpfMasked, setCpfMasked] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setError(null)
  }, [cpfMasked, password])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    ;(async () => {
      setSubmitting(true)
      setError(null)
      try {
        const cpfDigits = cpfMasked.replace(/\D/g, '')
        if (cpfDigits.length !== 11) {
          setError('CPF deve ter 11 dígitos')
          setSubmitting(false)
          return
        }
  // backend base (centralized)
        const res = await fetch(`${BACKEND}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ cpf: cpfDigits, senha: password }),
        })
        if (!res.ok) {
          // try json, fallback to text
          let message = 'Falha no login'
          const ct = res.headers.get('content-type') || ''
          if (ct.includes('application/json')) {
            try {
              const j = await res.json()
              message = j?.error || message
            } catch {
              // ignore parse error
            }
          } else {
            try {
              const t = await res.text()
              message = t || message
            } catch {
              // ignore text read error
            }
          }
          throw new Error(message)
        }
        const json = await res.json()
        if (!json?.ok) throw new Error(json?.error || 'Falha no login')
        // cache user for 6h
        const expMs = Date.now() + (json.expiresInSec ? json.expiresInSec * 1000 : 6 * 60 * 60 * 1000)
        localStorage.setItem('authUser', JSON.stringify({ user: json.user, exp: expMs }))
        onLogin()
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro desconhecido'
        setError(msg)
      } finally {
        setSubmitting(false)
      }
    })()
  }

  return (
    <div className={styles.container}>
      <div className={styles.loginBox}>
        <div className={styles.logoContainer}>
          <div className={styles.logo}>
            <img src={BRAND.logos.ambevWhite} alt="Ambev Logo" className={styles.logoImage} />
          </div>
          <h1 className={styles.title}>Bem-vindo</h1>
          <p className={styles.subtitle}>Faça login para continuar</p>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.inputGroup}>
            <label htmlFor="cpf" className={styles.label}>CPF</label>
            <div className={styles.inputWrapper}>
              <IdCard className={styles.inputIcon} size={18} />
              <input
                id="cpf"
                inputMode="numeric"
                autoComplete="username"
                value={cpfMasked}
                onChange={(e) => setCpfMasked(formatCpf(e.target.value))}
                className={styles.input}
                placeholder="000.000.000-00"
                required
              />
            </div>
          </div>

          <div className={styles.inputGroup}>
            <label htmlFor="password" className={styles.label}>Senha</label>
            <div className={styles.inputWrapper}>
              <Lock className={styles.inputIcon} size={18} />
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={styles.input}
                placeholder="••••••••"
                required
              />
            </div>
          </div>

          {/* removed forgot-password link per request */}

          {error && <div className={styles.forgotPassword} style={{ color: '#E4002B' }}>{error}</div>}

          <button type="submit" className={styles.submitButton} disabled={submitting}>
            <LogIn size={20} />
            <span>{submitting ? 'Entrando...' : 'Entrar'}</span>
          </button>
        </form>

        {/* signup link removed per request */}
      </div>
    </div>
  )
}
