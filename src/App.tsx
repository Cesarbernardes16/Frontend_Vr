import { useEffect, useState } from 'react'
import Login from './components/Login'
import Dashboard from './components/Dashboard'
import BACKEND from './lib/backend'

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  // use the centralized BACKEND helper

  useEffect(() => {
    const raw = localStorage.getItem('authUser')
    if (raw) {
      try {
        const parsed = JSON.parse(raw)
        if (parsed?.exp && Date.now() < parsed.exp) setIsLoggedIn(true)
      } catch {
        // ignore parse errors and clear corrupt cache
        localStorage.removeItem('authUser')
      }
    }
  }, [])

  const handleLogin = () => setIsLoggedIn(true)
  const handleLogout = () => {
    fetch(`${BACKEND}/api/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => {})
    localStorage.removeItem('authUser')
    setIsLoggedIn(false)
    history.pushState(null, '', '/login')
  }

  return (
    <div>
      {!isLoggedIn ? (
        <Login onLogin={() => { handleLogin(); history.pushState(null, '', '/dashboard') }} />
      ) : (
        <Dashboard onLogout={handleLogout} />
      )}
    </div>
  )
}
