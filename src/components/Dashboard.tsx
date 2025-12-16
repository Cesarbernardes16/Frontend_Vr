import { useState } from 'react'
import Sidebar from './Sidebar'
import { Menu, X } from 'lucide-react'
import ThemeToggle from './ThemeToggle'
import DashboardPage from '../pages/DashboardPage'
import VariavelPage from '../pages/VariavelPage'
import AdminPage from '../pages/AdminPage'
import styles from './Dashboard.module.css'

interface DashboardProps {
  onLogout: () => void
}

export default function Dashboard({ onLogout }: DashboardProps) {
  const [currentPage, setCurrentPage] = useState('dashboard')
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  // Prevent non-admin users from forcing 'admin' page
  let role: string | null = null
  try {
    const raw = localStorage.getItem('authUser')
    if (raw) role = JSON.parse(raw)?.user?.acesso || null
  } catch { role = null }
  const canAdmin = role === 'admin'

  return (
    <div className={styles.container}>
      <Sidebar
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        onLogout={onLogout}
        mobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />
      <div className={`${styles.mainContent} ${isSidebarCollapsed ? styles.collapsed : ''}`}>
        <div className={styles.topBar}>
          <button
            className={styles.mobileHamburger}
            aria-label={isMobileSidebarOpen ? 'Fechar menu' : 'Abrir menu'}
            onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
          >
            {isMobileSidebarOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <ThemeToggle />
        </div>
        {currentPage === 'dashboard' && <DashboardPage />}
  {currentPage === 'usuarios' && <VariavelPage type="usuarios" onOpenUserVariavel={(id) => { setSelectedUserId(id); setCurrentPage('variavel-user') }} />}
  {currentPage === 'indicadores' && <VariavelPage type="indicadores" />}
  {currentPage === 'minha-variavel' && <VariavelPage type="minha-variavel" />}
        {currentPage === 'variavel-user' && selectedUserId != null && (
          <VariavelPage
            type="minha-variavel"
            userId={selectedUserId}
            onBack={() => { setSelectedUserId(null); setCurrentPage('usuarios') }}
          />
        )}
        {currentPage === 'admin' && (canAdmin ? <AdminPage /> : <div style={{ padding: 24, color: '#b91c1c' }}>Acesso negado.</div>)}
      </div>
    </div>
  )
}
