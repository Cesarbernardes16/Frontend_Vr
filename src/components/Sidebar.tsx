import { LayoutDashboard, Users, TrendingUp, FileText, LogOut, ChevronLeft, ChevronRight, Shield } from 'lucide-react'
import { BRAND } from '../config/brand'
import styles from './Sidebar.module.css'

interface SidebarProps {
  currentPage: string
  onPageChange: (page: string) => void
  isCollapsed: boolean
  onToggleCollapse: () => void
  onLogout: () => void
  mobileOpen?: boolean
  onCloseMobile?: () => void
}

export default function Sidebar({
  currentPage,
  onPageChange,
  isCollapsed,
  onToggleCollapse,
  onLogout,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  let role: string | null = null
  try {
    const raw = localStorage.getItem('authUser')
    if (raw) role = JSON.parse(raw)?.user?.acesso || null
  } catch { role = null }
  const canAdmin = role === 'admin'

  return (
    <>
      <div className={`${styles.backdrop} ${mobileOpen ? styles.backdropShow : ''}`} onClick={onCloseMobile} />
      <div className={`${styles.sidebar} ${isCollapsed ? styles.collapsed : ''} ${mobileOpen ? styles.mobileOpen : ''}`}>
      <div className={styles.header}>
        <div className={styles.logo}>
          <img src={BRAND.logos.ambevWhite} alt="Ambev Logo" className={styles.logoImage} />
        </div>
        <button className={styles.closeMobileButton} onClick={onCloseMobile} aria-label="Fechar menu">×</button>
        <button className={styles.toggleButton} onClick={onToggleCollapse}>
          {isCollapsed ? <ChevronRight size={16} color="#f2f2f2" /> : <ChevronLeft size={16} color="#f2f2f2" />}
        </button>
      </div>

      <nav className={styles.nav}>
        <button
          className={`${styles.navItem} ${currentPage === 'dashboard' ? styles.active : ''}`}
          onClick={() => onPageChange('dashboard')}
        >
          <LayoutDashboard className={styles.icon} size={18} color="#f2f2f2" />
          {!isCollapsed && <span>Dashboard</span>}
        </button>

        <button
          className={`${styles.navItem} ${currentPage === 'usuarios' ? styles.active : ''}`}
          onClick={() => onPageChange('usuarios')}
          title="Usuários"
        >
          <Users className={styles.icon} size={16} color="#f2f2f2" />
          {!isCollapsed && <span>Usuários</span>}
        </button>

        <button
          className={`${styles.navItem} ${currentPage === 'indicadores' ? styles.active : ''}`}
          onClick={() => onPageChange('indicadores')}
          title="Indicadores"
        >
          <TrendingUp className={styles.icon} size={16} color="#FFCD00" />
          {!isCollapsed && <span>Indicadores</span>}
        </button>

        <button
          className={`${styles.navItem} ${currentPage === 'minha-variavel' ? styles.active : ''}`}
          onClick={() => onPageChange('minha-variavel')}
          title="Minha Variável"
        >
          <FileText className={styles.icon} size={16} color="#f2f2f2" />
          {!isCollapsed && <span>Minha Variável</span>}
        </button>
      </nav>

      {canAdmin && (
        <div className={styles.adminContainer}>
          <button className={styles.adminButton} onClick={() => onPageChange('admin')} title="Admin">
            <Shield className={styles.icon} size={16} color="#FFCD00" />
            {!isCollapsed && <span>Painel Administrativo</span>}
          </button>
        </div>
      )}

      <div className={styles.footer}>
        <button className={styles.logoutButton} onClick={onLogout}>
          <LogOut className={styles.icon} size={18} color="#f2f2f2" />
          {!isCollapsed && <span>Sair</span>}
        </button>
      </div>
    </div>
    </>
  )
}
