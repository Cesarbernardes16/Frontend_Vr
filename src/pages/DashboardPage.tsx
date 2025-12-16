import { Users, TrendingUp, Activity, DollarSign } from 'lucide-react'
import styles from './DashboardPage.module.css'
import React from 'react'

type IndicadorMapItem = { codigo?: string; meta?: number | string | null; tipo?: string | null; setor?: string | null }
import BACKEND from '../lib/backend'

export default function DashboardPage() {
  const [usuarios, setUsuarios] = React.useState<Array<{ id: number; nome: string; situacao?: string | null; setor?: string | null }>>([])
  const [usuariosLoading, setUsuariosLoading] = React.useState(false)
  const [indicadores, setIndicadores] = React.useState<Array<IndicadorMapItem>>([])
  const [indicadoresLoading, setIndicadoresLoading] = React.useState(false)
  const [, setError] = React.useState<string | null>(null)
  const [setorHighlight, setSetorHighlight] = React.useState<{ nome: string; media: number } | null>(null)
  const [topUsers, setTopUsers] = React.useState<Array<{ id: number; nome: string; total: number; metas: number; setor: string }>>([])
  const [setorLoading, setSetorLoading] = React.useState(false)
  const [totalSum, setTotalSum] = React.useState(0)
  const [totalsBySector, setTotalsBySector] = React.useState<Record<string, number>>({})
  const [selectedSector, setSelectedSector] = React.useState<string>('ALL')

  React.useEffect(() => {
    let cancelled = false
    const fetchUsuarios = async () => {
      try {
        setUsuariosLoading(true)
        const res = await fetch(`${BACKEND}/api/usuarios`, { credentials: 'include' })
        if (res.status === 401) { localStorage.removeItem('authUser'); window.location.href = '/login'; return }
        const json = await res.json().catch(() => null) as { ok?: boolean; usuarios?: Array<{ id:number; nome:string; situacao?: string | null; setor?: string | null }> } | null
        if (!cancelled) setUsuarios((json && json.ok !== false && Array.isArray(json.usuarios)) ? json.usuarios! : [])
      } catch {
        if (!cancelled) setError('Falha ao carregar usuários')
      } finally {
        if (!cancelled) setUsuariosLoading(false)
      }
    }
    const fetchIndicadores = async () => {
      try {
        setIndicadoresLoading(true)
        const res = await fetch(`${BACKEND}/api/indicadores`, { credentials: 'include' })
        if (res.status === 401) { localStorage.removeItem('authUser'); window.location.href = '/login'; return }
        const json = await res.json().catch(() => null) as { ok?: boolean; indicadores?: Array<{ codigo: string }> } | null
        if (!cancelled) setIndicadores((json && json.ok !== false && Array.isArray(json.indicadores)) ? json.indicadores! : [])
      } catch {
        if (!cancelled) setError('Falha ao carregar indicadores')
      } finally {
        if (!cancelled) setIndicadoresLoading(false)
      }
    }
    fetchUsuarios()
    fetchIndicadores()
    return () => { cancelled = true }
  }, [])

  const activeUsers = React.useMemo(() => {
    return usuarios
      .filter(u => selectedSector === 'ALL' ? true : ((u.setor || '—') === selectedSector))
      .reduce((acc, u) => acc + ((u.situacao || '').toString().trim().toUpperCase() === 'ATIVO' ? 1 : 0), 0)
  }, [usuarios, selectedSector])
  const indicadoresFiltered = React.useMemo(() => {
    return indicadores.filter(i => selectedSector === 'ALL' ? true : ((i.setor || '—') === selectedSector))
  }, [indicadores, selectedSector])
  const indicadoresCount = indicadoresFiltered.length
  // no charts/activities currently; keep UI minimal

  // Fetch aggregated dashboard summary from backend (single endpoint) with local cache
  React.useEffect(() => {
    let cancelled = false
    const CACHE_KEY = 'dashboard:summary:v1'
    const TTL_MS = 5 * 60 * 1000

    const tryUseCache = (): boolean => {
      try {
        const raw = localStorage.getItem(CACHE_KEY)
        if (!raw) return false
        const data = JSON.parse(raw) as { ts?: number; total?: number; bySector?: Record<string, number>; top?: Array<{ id?: number; nome?: string; total?: number; metas?: number; setor?: string }>; setorDestaque?: { nome?: string; media?: number } } | null
        if (!data || !data.ts || Date.now() - data.ts > TTL_MS) return false
        if (!cancelled) {
          setTotalSum(data.total ?? 0)
          setTotalsBySector(data.bySector ?? {})
          setTopUsers((data.top || []).map((t) => ({ id: t.id ?? 0, nome: t.nome ?? '—', total: t.total ?? 0, metas: t.metas ?? 0, setor: t.setor ?? '—' })))
          if (data.setorDestaque) setSetorHighlight({ nome: data.setorDestaque.nome ?? '—', media: data.setorDestaque.media ?? 0 })
        }
        if (!cancelled) setSetorLoading(false)
        return true
      } catch {
        return false
      }
    }

    const fetchSummary = async () => {
      try {
        if (!cancelled) setSetorLoading(true)
        const res = await fetch(`${BACKEND}/api/dashboard/summary`, { credentials: 'include' })
        if (res.status === 401) { localStorage.removeItem('authUser'); window.location.href = '/login'; return }
        const json = await res.json().catch(() => null) as { ok?: boolean; total?: number; bySector?: Record<string, number>; top?: Array<{ id?: number; nome?: string; total?: number; metas?: number; setor?: string }>; setorDestaque?: { nome?: string; media?: number } } | null
        if (!json || json.ok === false) return
        if (!cancelled) {
          setTotalSum(json.total ?? 0)
          setTotalsBySector(json.bySector || {})
          setTopUsers((json.top || []).map((t) => ({ id: t.id ?? 0, nome: t.nome ?? '—', total: t.total ?? 0, metas: t.metas ?? 0, setor: t.setor ?? '—' })))
          if (json.setorDestaque) setSetorHighlight({ nome: json.setorDestaque.nome ?? '—', media: json.setorDestaque.media ?? 0 })
        }
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), total: json.total ?? 0, bySector: json.bySector || {}, top: json.top || [], setorDestaque: json.setorDestaque || null }))
        } catch {
          // ignore storage errors
        }
      } catch {
        // ignore network errors
      } finally {
        if (!cancelled) setSetorLoading(false)
      }
    }

    const run = async () => {
      // prefer cached summary when available
      if (tryUseCache()) return
      await fetchSummary()
    }

    run()
    return () => { cancelled = true }
  }, [usuarios, indicadores])

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Dashboard</h1>
      <p className={styles.subtitle}>Bem-vindo ao seu painel de controle</p>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <label style={{ fontSize: 13, color: 'var(--text)', fontWeight: 600 }}>Filtrar por setor</label>
        <select
          className={styles.statSelect}
          value={selectedSector}
          onChange={(e) => setSelectedSector(e.target.value)}
        >
          <option value="ALL">Todos os setores</option>
          {Array.from(new Set(usuarios.map(u => (u as unknown as { setor?: string }).setor || '—')))
            .sort()
            .map(nome => (
              <option key={nome} value={nome}>{nome}</option>
            ))}
        </select>
      </div>

      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statIcon}>
            <Users size={24} color="#111111" />
          </div>
          <div className={styles.statContent}>
            <p className={styles.statLabel}>Usuários Ativos</p>
            <h3 className={styles.statValue}>{usuariosLoading ? '…' : activeUsers.toLocaleString('pt-BR')}</h3>
            <p className={styles.statChange} style={{ color: '#6b7280' }}>{usuariosLoading ? 'Carregando…' : 'Total com situação ATIVO'}</p>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon}>
            <TrendingUp size={24} color="#FFCD00" />
          </div>
          <div className={styles.statContent}>
            <p className={styles.statLabel}>Indicadores</p>
            <h3 className={styles.statValue}>{indicadoresLoading ? '…' : indicadoresCount.toLocaleString('pt-BR')}</h3>
            <p className={styles.statChange} style={{ color: '#6b7280' }}>{indicadoresLoading ? 'Carregando…' : (selectedSector === 'ALL' ? 'Total cadastrados' : `Filtrado: ${selectedSector}`)}</p>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon}>
            <Activity size={24} color="#111111" />
          </div>
          <div className={styles.statContent}>
            <p className={styles.statLabel}>Setor Destaque</p>
            <h3 className={styles.statValue}>{setorLoading ? '…' : (selectedSector === 'ALL' ? (setorHighlight?.nome || '—') : selectedSector)}</h3>
            <p className={styles.statChange} style={{ color: '#6b7280' }}>{setorLoading ? 'Calculando…' : (selectedSector === 'ALL' ? 'Setor com maior média' : `Filtrado: ${selectedSector}`)}</p>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon}>
            <DollarSign size={24} color="#FFCD00" />
          </div>
          <div className={styles.statContent}>
            <div className={styles.statHeader}>
              <p className={styles.statLabel}>Valor Total da Variável</p>
            </div>
            <h3 className={styles.statValue}>
              {setorLoading && totalSum === 0 ? '…' :
                ((selectedSector === 'ALL' ? totalSum : (totalsBySector[selectedSector] || 0))
                  .toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))}
            </h3>
            <p className={styles.statChange} style={{ color: '#6b7280' }}>
              {selectedSector === 'ALL' ? 'Soma geral' : `Setor: ${selectedSector}`}
            </p>
          </div>
        </div>
      </div>

      <div className={styles.chartsGrid}>
        <div className={styles.chartCard}>
          <h3 className={styles.chartTitle}>Top 5 Usuários (Mais metas atingidas)</h3>
          {setorLoading && topUsers.length === 0 ? (
            <p className={styles.statLabel}>Carregando…</p>
          ) : topUsers.length === 0 ? (
            <p className={styles.statLabel}>Sem dados</p>
          ) : (
            <div className={styles.barList}>
              {(() => {
                const filteredTop = selectedSector === 'ALL' ? topUsers : topUsers.filter(tu => tu.setor === selectedSector)
                const maxMetas = Math.max(...filteredTop.map(u => u.metas), 0)
                const useMetas = maxMetas > 0
                const maxForBar = useMetas ? maxMetas : Math.max(...filteredTop.map(u => u.total), 1)
                return filteredTop.map(u => (
                  <div key={u.id} className={styles.barRow}>
                    <div className={styles.barHeader}>
                      <span className={styles.barLabel} title={u.nome}>{u.nome}</span>
                      <span className={styles.barValue}>
                        <strong style={{ color: 'var(--text)', marginRight: 8 }}>{u.metas}</strong>
                      </span>
                    </div>
                    <div className={styles.barTrack}>
                      <div className={styles.barFill} style={{ width: `${Math.round(((useMetas ? u.metas : u.total) / maxForBar) * 100)}%` }} />
                    </div>
                  </div>
                ))
              })()}
            </div>
          )}
        </div>
      </div>

    </div>
  )
}
