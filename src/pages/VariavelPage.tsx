import { Users, TrendingUp, TrendingDown, FileText, Search, ChevronRight, ArrowUp, ArrowDown, Trash } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../components/ui/dialog'
import React from 'react'
import BACKEND from '../lib/backend'
import styles from './VariavelPage.module.css'
import '../styles/tw-mock.css'

// Simple client-side cache helpers (localStorage) with TTL
const CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes
function readCache(key: string) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !parsed.ts) return null
    return parsed
  } catch {
    return null
  }
}
function writeCache(key: string, data: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }))
  } catch {
    // ignore storage errors
  }
}

interface VariavelPageProps {
  type: 'usuarios' | 'indicadores' | 'minha-variavel'
  userId?: number
  onOpenUserVariavel?: (id: number) => void
  onBack?: () => void
}

const pageConfig = {
  usuarios: {
    title: 'Usuários',
    icon: Users,
    description: 'Gerencie os usuários do sistema',
  },
  indicadores: {
    title: 'Indicadores',
    icon: TrendingUp,
    description: 'Visualize e configure indicadores',
  },
  'minha-variavel': {
    title: 'Minha Variável',
    icon: FileText,
    description: 'Configure suas variáveis personalizadas',
  },
}

type IndicadorApi = { codigo: string; tipo: 'crescente' | 'decrescente' | 'tempo' | null; setor: string | null; tipo_valor?: 'porcentagem'|'monetario'|'numerico'|null; meta: number | string | null; meta2?: number | null; meta3?: number | null }
type MinhaVarItem = { id?: number | null; codigo: string; meta: number | string | null; tipo: 'crescente' | 'decrescente' | 'tempo' | null; tipo_valor?: 'porcentagem'|'monetario'|'numerico'|null; meta1?: string; meta2?: string; meta_extra?: string | null; valor?: string | null; valor2?: string | null; valor3?: string | null; valor_final?: string | null; realAtual?: number | null }

export default function VariavelPage({ type, userId, onOpenUserVariavel, onBack }: VariavelPageProps) {
  const config = pageConfig[type]
  const IconComponent = config.icon

  // use centralized BACKEND helper

  const [indicadoresApi, setIndicadoresApi] = React.useState<IndicadorApi[] | null>(null)
  const [indLoading, setIndLoading] = React.useState(false)
  const [indError, setIndError] = React.useState<string | null>(null)
  const [otherUserName, setOtherUserName] = React.useState<string | null>(null)

  // Track small viewport for mobile-only UI choices (used to shorten option text)
  const [isMobile, setIsMobile] = React.useState(false)
  React.useEffect(() => {
    const m = window.matchMedia('(max-width: 768px)')
    const handler = (ev: MediaQueryListEvent | MediaQueryList) => setIsMobile('matches' in ev ? ev.matches : (ev as MediaQueryList).matches)
    setIsMobile(m.matches)
    if (m.addEventListener) m.addEventListener('change', handler as EventListener)
    else m.addListener(handler as unknown as (this: MediaQueryList, ev: MediaQueryListEvent) => void)
    return () => {
      if (m.removeEventListener) m.removeEventListener('change', handler as EventListener)
      else m.removeListener(handler as unknown as (this: MediaQueryList, ev: MediaQueryListEvent) => void)
    }
  }, [])

  React.useEffect(() => {
    if (!(type === 'indicadores' || type === 'minha-variavel')) return
    ;(async () => {
      const cacheKey = 'indicadoresCache_v1'
      try {
        // use cache if available and fresh
        const cached = readCache(cacheKey)
        if (cached && (Date.now() - cached.ts) < CACHE_TTL_MS) {
          setIndicadoresApi(cached.data || [])
          return
        }
        // if stale cache exists, show it while we refresh in background
        if (cached && cached.data) setIndicadoresApi(cached.data || [])

        setIndLoading(true); setIndError(null)
        const res = await fetch(`${BACKEND}/api/indicadores`, { credentials: 'include' })
        if (res.status === 401) { localStorage.removeItem('authUser'); window.location.href = '/login'; return }
        const json = await res.json() as { ok?: boolean; indicadores?: IndicadorApi[] }
        if (!json || json.ok === false) throw new Error('Falha ao carregar indicadores')
        setIndicadoresApi(json.indicadores || [])
        try { writeCache(cacheKey, json.indicadores || []) } catch { /* ignore */ }
      } catch {
        setIndError('Falha ao carregar indicadores')
        setIndicadoresApi([])
      } finally {
        setIndLoading(false)
      }
    })()
  }, [type])
  // Minha Variável state
  const [minhaVar, setMinhaVar] = React.useState<MinhaVarItem[]>([])
  const [addCodigo, setAddCodigo] = React.useState<string>('')
  const [addOpen, setAddOpen] = React.useState(false)
  const [addMeta1, setAddMeta1] = React.useState<string>('')
  const [addMeta2, setAddMeta2] = React.useState<string>('')
  const [addMetaExtra, setAddMetaExtra] = React.useState<string>('')
  const [addValor1, setAddValor1] = React.useState<string>('')
  const [addValor2, setAddValor2] = React.useState<string>('')
  const [addValor3, setAddValor3] = React.useState<string>('')
  // `Valor a Receber` modal removed per UX: keep card non-clickable
  const [filterMode, setFilterMode] = React.useState<'all'|'batidas'|'nao-batidas'>('all')
  const computeBatidoLocal = (it: MinhaVarItem) => {
    const toNumberMeta = (metaVal: string | number | null): number => {
      if (metaVal == null) return NaN
      const s = String(metaVal).trim()
      if (!s) return NaN
      if (s.includes(':')) {
        const parts = s.split(':').map((p) => Number(p))
        if (parts.length >= 2 && parts.every((n) => Number.isFinite(n))) {
          return (parts[0] || 0) * 60 + (parts[1] || 0)
        }
      }
      const hourMatch = s.match(/(\d+)h/)
      const minuteMatch = s.match(/(\d+)m/)
      if (hourMatch || minuteMatch) {
        const hours = hourMatch ? parseInt(hourMatch[1], 10) : 0
        const minutes = minuteMatch ? parseInt(minuteMatch[1], 10) : 0
        return hours * 60 + minutes
      }
      const cleaned = s.replace(/\./g, '').replace(',', '.')
      const n = Number(cleaned)
      return Number.isFinite(n) ? (n > 0 && n <= 1 ? n * 100 : n) : NaN
    }
    const metaValue = it.tipo === 'tempo' ? toNumberMeta(it.meta1 ?? it.meta) : toNumberMeta(it.meta1 ?? it.meta)
    const cumprimentoPercentual = (it.realAtual != null && metaValue > 0) ? Math.min((it.realAtual / metaValue) * 100, 100) : 0
    return cumprimentoPercentual >= 100
  }

  const filteredMinhaVar = React.useMemo(() => {
    if (filterMode === 'all') return minhaVar
    return minhaVar.filter((it) => {
      const bat = computeBatidoLocal(it)
      return filterMode === 'batidas' ? bat : !bat
    })
  }, [minhaVar, filterMode])
  React.useEffect(() => {
    if (!addCodigo) {
      setAddMeta1('')
      setAddMeta2('')
      setAddMetaExtra('')
      return
    }
    const found = (indicadoresApi || []).find((i) => i.codigo === addCodigo)
    if (found) {
      // Prefill sensible defaults depending on indicator type
      // Always set primary meta1 from found.meta
      setAddMeta1(found.meta != null ? String(found.meta) : '')
      // Only prefill meta2/meta_extra when the backend explicitly provides them (from auxiliary tables).
      // Do NOT auto-generate fallback metas from meta1, otherwise users will see extra inputs they didn't configure.
      if (found.meta2 != null) setAddMeta2(String(found.meta2))
      else setAddMeta2('')
      if (found.meta3 != null) setAddMetaExtra(String(found.meta3))
      else setAddMetaExtra('')
  setAddValor1('')
  setAddValor2('')
  setAddValor3('')
    }
  }, [addCodigo, indicadoresApi])
  const [realAtual, setRealAtual] = React.useState<Record<string, number | null>>({})
  const [realLoaded, setRealLoaded] = React.useState(false)

  const sanitizeCodigo = (input: string) => {
    const s = (input || '').toString()
    if (!s) return ''
    try {
      let k = s.normalize('NFD').replace(/\p{Diacritic}/gu, '')
      k = k.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]+/g, '_')
      k = k.replace(/_+/g, '_').replace(/^_+|_+$/g, '')
      return k.toLowerCase()
    } catch {
      const k = s.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]+/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '')
      return k.toLowerCase()
    }
  }

  const authUser = React.useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('authUser') || 'null')?.user || null
    } catch {
      return null
    }
  }, [])
  const isOwnUser = !userId || (authUser && userId === authUser.id)
  const readOnly = type === 'minha-variavel' && !isOwnUser

  React.useEffect(() => {
    if (type !== 'minha-variavel') return
    ;(async () => {
      try {
        const res = await fetch(`${BACKEND}/api/indicadores/real/atual`, { credentials: 'include' })
        if (res.status === 401) { localStorage.removeItem('authUser'); window.location.href = '/login'; return }
        const j = await res.json() as { ok?: boolean; values?: Record<string, number | null> }
        // debug log removed
        if (j && j.ok !== false && j.values) setRealAtual(j.values)
        else setRealAtual({})
      } catch {
        setRealAtual({})
      } finally {
        setRealLoaded(true)
      }
    })()
  }, [type])

  // Refresh REAL map whenever the Add dialog opens (avoid stale cache)
  React.useEffect(() => {
    if (type !== 'minha-variavel') return
    if (!addOpen) return
    ;(async () => {
      try {
        setRealLoaded(false)
        const res = await fetch(`${BACKEND}/api/indicadores/real/atual`, { credentials: 'include' })
        if (res.status === 401) { localStorage.removeItem('authUser'); window.location.href = '/login'; return }
        const j = await res.json() as { ok?: boolean; values?: Record<string, number | null> }
        // debug log removed
        if (j && j.ok !== false && j.values) setRealAtual(j.values)
        else setRealAtual({})
      } catch {
        setRealAtual({})
      } finally {
        setRealLoaded(true)
      }
    })()
  }, [type, addOpen])

  // If user selects an indicator already added, reset selection
  React.useEffect(() => {
    if (addCodigo && minhaVar.some((v) => v.codigo === addCodigo)) {
      setAddCodigo('')
    }
  }, [minhaVar, addCodigo])

  // Load persisted valores (Minha Variável) for the authenticated user so items
  // the user created are visible after a page reload.
  React.useEffect(() => {
    if (type !== 'minha-variavel') return
    // Try to hydrate from local cache first to reduce flicker and extra renders
    ;(async () => {
      const cacheKey = `minhaVarCache_${authUser?.id ?? userId ?? 'anon'}`
      try {
        const cached = readCache(cacheKey)
        if (cached && (Date.now() - cached.ts) < CACHE_TTL_MS) {
          setMinhaVar(cached.data || [])
          return
        }
        // show stale while revalidating
        if (cached && cached.data) setMinhaVar(cached.data || [])

        const baseUrl = readOnly && userId ? `${BACKEND}/api/valores?usuario_id=${userId}` : `${BACKEND}/api/valores`
        // keep existing items if present to avoid flicker
        setMinhaVar((prev) => prev.length ? prev : [])
        const res = await fetch(baseUrl, { credentials: 'include' })
        if (res.status === 401) { localStorage.removeItem('authUser'); window.location.href = '/login'; return }
        const json = await res.json() as { ok?: boolean; valores?: Array<{ indicador: string; meta1?: string | null; meta2?: string | null; meta_extra?: string | null; valor?: string | null; valor2?: string | null; valor3?: string | null; valor_final?: string | null }>; usuarioNome?: string | null }
        if (!json || json.ok === false) {
          setMinhaVar([])
          return
        }
        if (readOnly && json.usuarioNome) {
          setOtherUserName(json.usuarioNome)
        } else if (!readOnly) {
          setOtherUserName(null)
        }
        const vals = (json.valores || []).map((r) => {
              const found = (indicadoresApi || []).find((i) => i.codigo === r.indicador)
              return {
                id: ((r as Record<string, unknown>)['id'] as number) ?? null,
                codigo: r.indicador,
                meta: found?.meta ?? null,
                tipo: found?.tipo ?? null,
                tipo_valor: found?.tipo_valor ?? null,
                meta1: r.meta1 ?? null,
                meta2: r.meta2 ?? null,
                meta_extra: r.meta_extra ?? null,
                valor: r.valor ?? null,
                valor2: r.valor2 ?? null,
                valor3: r.valor3 ?? null,
                valor_final: r.valor_final ?? null,
                realAtual: ((r as Record<string, unknown>)['realAtual'] as number | null) ?? null,
              } as MinhaVarItem
            })
        // Save fresh result to cache so subsequent navigations are instant
        try { writeCache(cacheKey, vals) } catch { /* ignore cache write errors */ }
        const byCode = new Map<string, MinhaVarItem>()
        for (const v of vals) if (!byCode.has(v.codigo)) byCode.set(v.codigo, v)
        setMinhaVar(Array.from(byCode.values()))
      } catch (err) {
        console.error('failed to load persisted valores', err)
        setMinhaVar([])
      }
    })()
  }, [type, indicadoresApi, readOnly, userId, authUser?.id])

  // Merge realAtual values into minhaVar items when real data loads
  React.useEffect(() => {
    if (!realLoaded || minhaVar.length === 0) return
    setMinhaVar((prev) =>
      prev.map((item) => ({
        ...item,
        realAtual: realAtual[item.codigo] ?? realAtual[sanitizeCodigo(item.codigo)] ?? item.realAtual
      }))
    )
  }, [realAtual, realLoaded, minhaVar.length])

  // Persist `minhaVar` to localStorage so returning to the page shows cached data
  // and reduces extra renders/flicker. Cache key is per-user when possible.
  React.useEffect(() => {
    try {
      const cacheKey = `minhaVarCache_${authUser?.id ?? userId ?? 'anon'}`
      localStorage.setItem(cacheKey, JSON.stringify(minhaVar))
    } catch { /* ignore storage errors */ }
  }, [minhaVar, authUser?.id, userId])

  // helper to parse currency-like strings to number (assumes BRL style possible)
  const parseCurrency = (v?: string | null) => {
    if (v == null) return 0
    const s = String(v).trim().replace(/[^0-9,.-]/g, '').replace(/\./g, '').replace(',', '.')
    const n = Number(s)
    return Number.isFinite(n) ? n : 0
  }

  // Flexible number parser: tries to handle '1.234,56', '1234.56', '2,635' and '2.635'
  const parseFlexibleNumber = (s?: string | number | null): number => {
    if (s == null) return NaN
    if (typeof s === 'number') return Number.isFinite(s) ? s : NaN
    const raw = String(s).toString().trim()
    if (!raw) return NaN
    // keep only digits and separators
    const only = raw.replace(/[^0-9,.-]/g, '')
    const hasDot = only.indexOf('.') !== -1
    const hasComma = only.indexOf(',') !== -1
    let normalized = only
    if (hasDot && hasComma) {
      // decide which is decimal by last occurrence
      if (only.lastIndexOf(',') > only.lastIndexOf('.')) {
        // comma is decimal separator
        normalized = only.replace(/\./g, '').replace(',', '.')
      } else {
        // dot is decimal separator
        normalized = only.replace(/,/g, '')
      }
    } else if (hasComma) {
      // assume comma is decimal separator
      normalized = only.replace(/\./g, '').replace(',', '.')
    } else if (hasDot) {
      // ambiguous: if single dot and fractional part length <= 3, treat as decimal
      const parts = only.split('.')
      if (parts.length === 2 && parts[1].length <= 3) {
        normalized = only
      } else {
        // treat dots as thousands separators
        normalized = only.replace(/\./g, '')
      }
    }
    const n = Number(normalized)
    return Number.isFinite(n) ? n : NaN
  }


  const totalToReceive = React.useMemo(() => {
    return minhaVar.reduce((s, it) => s + parseCurrency(it.valor_final ?? it.valor ?? null), 0)
  }, [minhaVar])

  const formatCurrency = (v: number) => {
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  }

  // NOTE: helper functions for meta parsing were simplified and consolidated.
  // `parseFlexibleNumber` is the canonical parser used across the component.

  // Format a meta label with unit according to tipo_valor
  // Format a meta label using the raw value from the DB (do NOT normalize/scale)
  const formatRawMetaWithUnit = (metaRaw?: string | number | null, tipo_valor?: 'porcentagem'|'monetario'|'numerico'|null) => {
    if (metaRaw == null) return '-'
    const s = String(metaRaw)
    if (!s) return '-'
    if (tipo_valor === 'porcentagem') return `${s}%`
    if (tipo_valor === 'monetario') return `R$ ${s}`
    return s
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleContainer}>
          <div className={styles.iconWrapper}>
            <IconComponent size={40} />
          </div>
          <div>
            <h1 className={styles.title}>{config.title}</h1>
            <p className={styles.description}>{config.description}</p>
          </div>
        </div>
        <div className={styles.headerRight}>
          {type === 'minha-variavel' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className={styles.valorCard} title="Valor a Receber">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'grid', gap: 4 }}>
                      <span className={styles.valorLabel}>Valor a Receber</span>
                      <span className={styles.valorAmount}>{formatCurrency(totalToReceive)}</span>
                  </div>
                      </div>
              </div>
              {!readOnly && (
                <button type="button" className={styles.addButton} onClick={() => setAddOpen(true)}>
                  + Adicionar
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className={styles.content}>
        {type === 'usuarios' && (
          <UsuariosBySetor onOpenUser={onOpenUserVariavel} />
        )}

        {type === 'indicadores' && (
          <div className={styles.tableCard}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Indicador</th>
                  <th className={styles.colMeta}>Meta</th>
                  <th className={styles.colTipo}>Tipo</th>
                  <th className={styles.colSetor}>Setor</th>
                </tr>
              </thead>
              <tbody>
                {indLoading ? (
                  <tr><td colSpan={4} style={{ color: '#6b7280' }}>Carregando...</td></tr>
                ) : indError ? (
                  <tr><td colSpan={4} style={{ color: '#b91c1c' }}>{indError}</td></tr>
                ) : (indicadoresApi && indicadoresApi.length > 0 ? (
                  indicadoresApi.map((it) => (
                    <tr key={it.codigo}>
                      <td className={`${styles.codeCell} ${styles.indicadorCell}`}>{formatCodigo(it.codigo)}</td>
                      <td className={styles.colMeta}><span className={styles.valueMono}>{formatMeta(it.meta, it.tipo, it.tipo_valor ?? null)}</span></td>
                      <td className={styles.colTipo}>{it.tipo ? it.tipo : '-'}</td>
                      <td className={styles.colSetor}>{it.setor || '-'}</td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={4} style={{ color: '#6b7280' }}>Nenhum indicador cadastrado.</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {type === 'minha-variavel' && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div className={styles.tableCard}>
              <div style={{ padding: 12 }}>
                
                        {/* Inline warning removed: moved into modal */}
                        {!readOnly && (
                          <div className={styles.inlineControls}>
                            <Dialog open={addOpen} onOpenChange={setAddOpen}>
                              <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Adicionar indicador</DialogTitle>
                                    <DialogDescription>Defina as metas para o indicador.</DialogDescription>
                                  </DialogHeader>
                                  {/* Show warning inside modal if REAL for this indicador is missing */}
                                  {addCodigo && realLoaded && (() => {
                                    const rvModal = realAtual[addCodigo] ?? realAtual[sanitizeCodigo(addCodigo)]
                                    if (rvModal == null) {
                                      return (
                                        <div style={{
                                          marginTop: 6,
                                          padding: 10,
                                          borderRadius: 8,
                                          border: '1px solid #fecaca',
                                          background: '#fef2f2',
                                          color: '#7f1d1d',
                                          fontSize: 13
                                        }}>
                                          Não é possível adicionar o indicador <strong>{formatCodigo(addCodigo)}</strong> para este usuário, pois ainda não foi importado o REAL para o mês atual. Acesse o painel de admin e adicione o REAL para o indicador <strong>{formatCodigo(addCodigo)}</strong>.
                                        </div>
                                      )
                                    }
                                    return null
                                  })()}
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault()
                            if (!addCodigo) return
                            // Guardar no frontend também: bloquear quando não houver REAL
                            if (!realLoaded) {
                              alert('Aguardando carregar o REAL atual. Tente novamente em instantes.')
                              return
                            }
                            const rv = realAtual[addCodigo] ?? realAtual[sanitizeCodigo(addCodigo)]
                            if (rv == null) {
                              alert(`Não é possível adicionar o indicador ${formatCodigo(addCodigo)} para este usuário, pois ainda não foi importado o REAL para o mês atual. Acesse o painel de admin e adicione o REAL para o indicador ${formatCodigo(addCodigo)}.`)
                              return
                            }
                            const found = (indicadoresApi || []).find((i) => i.codigo === addCodigo)
                            if (!found) return
                            // Support crescente, decrescente and tempo indicators here.
                            // Use the values provided in the modal inputs (strings allowed)
                            // We accept both crescente and decrescente here.
                            {
                              const isDec = found.tipo === 'decrescente'
                              const v1 = addMeta1 || String(found.meta ?? '')
                              // Não criar meta2/meta_extra automaticamente. Somente usar o que veio do backend ou o que o usuário digitou.
                              const v2 = addMeta2 || (isDec ? '' : (found.meta2 != null ? String(found.meta2) : ''))
                              const vextra = (addMetaExtra != null && String(addMetaExtra).trim() !== '') ? String(addMetaExtra) : null
                              const vvalor1 = addValor1 ? String(addValor1) : null
                              const vvalor2 = addValor2 ? String(addValor2) : null
                              const vvalor3 = addValor3 ? String(addValor3) : null
                              try {
                                // attempt to get current user's setor_id from cached authUser
                                let setorValue = null
                                try {
                                  const raw = localStorage.getItem('authUser')
                                  if (raw) {
                                    const parsed = JSON.parse(raw)
                                    setorValue = parsed?.user?.setor_id ?? null
                                  }
                                } catch (e) {
                                  // ignore parse errors
                                  console.warn('failed to parse authUser from localStorage', e)
                                }

                                const payload: Record<string, unknown> = { indicador: found.codigo, setor: setorValue != null ? String(setorValue) : null }
                                // Preserve meta fields from indicator defaults (these were prefilled into addMeta*)
                                payload.meta1 = String(v1)
                                if (!isDec) {
                                  // crescente: segunda faixa -> meta2; terceira faixa -> meta_extra
                                  if (v2 !== '') payload.meta2 = String(v2)
                                  if (vextra != null) payload.meta_extra = String(vextra)
                                } else {
                                  // decrescente: segunda faixa deve ir para meta2; terceira faixa (se houver) vai para meta_extra
                                  if (v2 !== '') payload.meta2 = String(v2)
                                  if (vextra != null) payload.meta_extra = String(vextra)
                                }
                                // store the monetary amounts per-range
                                if (vvalor1 != null) payload.valor = String(vvalor1)
                                if (vvalor2 != null) payload.valor2 = String(vvalor2)
                                if (vvalor3 != null) payload.valor3 = String(vvalor3)

                                // compute valor_final based on current real value for this indicador
                                const realValRaw = realAtual[found.codigo] ?? realAtual[sanitizeCodigo(found.codigo)]
                                const realVal = (realValRaw == null || Number.isNaN(Number(realValRaw))) ? null : Number(realValRaw)
                                let computedFinal: string | null = null
                                // parse numeric metas using flexible parser and monetary values with parseCurrency
                                const m1 = parseFlexibleNumber(v1)
                                const m2 = parseFlexibleNumber(v2)
                                const m3 = parseFlexibleNumber(vextra)
                                const val1N = parseCurrency(vvalor1)
                                const val2N = parseCurrency(vvalor2)
                                const val3N = parseCurrency(vvalor3)
                                if (realVal != null) {
                                  if (found.tipo === 'crescente') {
                                    if (!Number.isNaN(m1) && realVal >= m1 && !Number.isNaN(val1N)) computedFinal = String(val1N)
                                    else if (!Number.isNaN(m2) && realVal >= m2 && realVal < m1 && !Number.isNaN(val2N)) computedFinal = String(val2N)
                                    else if (!Number.isNaN(m3) && realVal >= m3 && realVal < m2 && !Number.isNaN(val3N)) computedFinal = String(val3N)
                                  } else if (found.tipo === 'decrescente') {
                                    if (!Number.isNaN(m1) && realVal <= m1 && !Number.isNaN(val1N)) computedFinal = String(val1N)
                                    else if (!Number.isNaN(m2) && realVal > m1 && realVal <= m2 && !Number.isNaN(val2N)) computedFinal = String(val2N)
                                    else if (!Number.isNaN(m3) && realVal > m2 && realVal <= m3 && !Number.isNaN(val3N)) computedFinal = String(val3N)
                                  } else if (found.tipo === 'tempo') {
                                    // Para tempo: funciona como crescente - só ganha valor se real >= meta
                                    if (!Number.isNaN(m1) && realVal >= m1 && !Number.isNaN(val1N)) computedFinal = String(val1N)
                                    else if (!Number.isNaN(m2) && realVal >= m2 && realVal < m1 && !Number.isNaN(val2N)) computedFinal = String(val2N)
                                    else if (!Number.isNaN(m3) && realVal >= m3 && realVal < m2 && !Number.isNaN(val3N)) computedFinal = String(val3N)
                                    else computedFinal = '0' // Se não atingiu nenhuma meta, recebe 0
                                  }
                                }
                                // Always send an explicit valor_final: if no faixa matched, default to '0'
                                payload.valor_final = String(computedFinal ?? '0')

                                const resp = await fetch(`${BACKEND}/api/valores`, {
                                  method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify(payload)
                                })
                                if (resp.status === 401) { localStorage.removeItem('authUser'); window.location.href = '/login'; return }
                                const txt = await resp.text()
                                let json = null
                                try { json = JSON.parse(txt) } catch { json = { ok: resp.ok } }
                                if (!resp.ok || json?.ok === false) {
                                  const msg = (json && json.error) ? json.error : 'Erro ao salvar valores'
                                  alert(msg)
                                } else {
                                  // include the values we just saved so the table shows them immediately
                                  const newItem: MinhaVarItem = {
                                    codigo: found.codigo,
                                    meta: found.meta ?? null,
                                    tipo: found.tipo,
                                    meta1: String(v1),
                                    valor: vvalor1 ?? null,
                                    valor_final: String(computedFinal ?? '0'),
                                  }
                                  // include meta_extra locally when decrescente and provided
                                  if (isDec && v2) newItem.meta_extra = String(v2)
                                  // include meta2 locally when crescente
                                  if (!isDec && v2 !== '') newItem.meta2 = String(v2)
                                  // include additional valor2/valor3 when provided
                                  if (vvalor2 != null) newItem.valor2 = String(vvalor2)
                                  if (vvalor3 != null) newItem.valor3 = String(vvalor3)
                                  setMinhaVar((prev) => {
                                    const exists = prev.find((x) => x.codigo === found.codigo)
                                    if (exists) {
                                      return prev.map((x) => x.codigo === found.codigo ? { ...x, ...newItem } : x)
                                    }
                                    return [...prev, newItem]
                                  })
                                  // Refresh persisted valores from server to ensure all fields (valor2/valor3/meta2/meta_extra)
                                  // are in sync and appear immediately (fixes needing F5 to see secondary columns).
                                  try {
                                    const baseUrl = readOnly && userId ? `${BACKEND}/api/valores?usuario_id=${userId}` : `${BACKEND}/api/valores`
                                    const res2 = await fetch(baseUrl, { credentials: 'include' })
                                    if (res2.status === 401) { localStorage.removeItem('authUser'); window.location.href = '/login'; return }
                                    const json2 = await res2.json() as { ok?: boolean; valores?: Array<Record<string, unknown>>; usuarioNome?: string | null }
                                    if (json2 && json2.ok !== false) {
                                      if (readOnly && json2.usuarioNome) setOtherUserName(json2.usuarioNome)
                                      const vals = (json2.valores || []).map((r) => {
                                        const found = (indicadoresApi || []).find((i) => i.codigo === r.indicador)
                                        return {
                                          id: ((r as Record<string, unknown>)['id'] as number) ?? null,
                                          codigo: r.indicador,
                                          meta: found?.meta ?? null,
                                          tipo: found?.tipo ?? null,
                                          tipo_valor: found?.tipo_valor ?? null,
                                          meta1: r.meta1 ?? null,
                                          meta2: r.meta2 ?? null,
                                          meta_extra: r.meta_extra ?? r.meta3 ?? null,
                                          valor: r.valor ?? null,
                                          valor2: r.valor2 ?? null,
                                          valor3: r.valor3 ?? null,
                                          valor_final: r.valor_final ?? null,
                                          realAtual: ((r as Record<string, unknown>)['realAtual'] as number | null) ?? null,
                                        } as MinhaVarItem
                                      })
                                      const byCode = new Map<string, MinhaVarItem>()
                                      for (const v of vals) if (!byCode.has(v.codigo)) byCode.set(v.codigo, v)
                                      setMinhaVar(Array.from(byCode.values()))
                                    }
                                  } catch (err) {
                                    // ignore refresh errors; the local merge above already shows the primary values
                                    try { console.warn('failed refresh valores after save', err) } catch { /* ignore */ }
                                  }
                                  setAddCodigo('')
                                  setAddMeta1('')
                                  setAddMeta2('')
                                  setAddMetaExtra('')
                                  setAddOpen(false)
                                }
                              } catch (err) {
                                console.error(err)
                                alert('Falha ao salvar valores no servidor')
                              }
                            }
                          }}
                          style={{ display: 'grid', gap: 12, padding: '8px 0' }}
                        >
                          <div style={{ display: 'grid', gap: 6 }}>
                            <label style={{ fontSize: 13, color: '#374151', fontWeight: 600 }}>Indicador</label>
                            {(() => {
                              const currentRole = (authUser?.acesso || '').toString().trim().toLowerCase()
                              const mySetorName = authUser?.setor || null
                              let available = (indicadoresApi || []).filter((i) => !minhaVar.some((v) => v.codigo === i.codigo))
                              // Restrição frontend: usuários que não são admin/gerencial só veem indicadores do próprio setor ou sem setor definido
                              if (!(currentRole === 'admin' || currentRole === 'gerencial')) {
                                available = available.filter((i) => {
                                  // permitir indicadores sem setor (globais) ou do mesmo setor do usuário
                                  if (!i.setor || i.setor === '' || mySetorName == null) return Boolean(!i.setor || i.setor === '')
                                  return i.setor === mySetorName
                                })
                              }
                              if (!available || available.length === 0) {
                                return (
                                  <div style={{ padding: 10, color: '#6b7280', fontSize: 13 }}>
                                    Nenhum indicador disponível para adicionar neste usuário (verifique o setor ou peça ao admin).
                                  </div>
                                )
                              }
                              return (
                                <select
                                  value={addCodigo}
                                  onChange={(e) => setAddCodigo(e.target.value)}
                                  style={{ padding: '10px 12px', border: '1px solid #e5e7eb', borderRadius: 10, minWidth: isMobile ? 'auto' : 260 }}
                                >
                                  <option value="">Selecionar...</option>
                                  {available.map((i) => (
                                    <option key={i.codigo} value={i.codigo}>
                                      {isMobile ? formatCodigo(i.codigo) : `${formatCodigo(i.codigo)}${i.setor ? ` — ${i.setor}` : ''}`}
                                    </option>
                                  ))}
                                </select>
                              )
                            })()}
                          </div>
                            {
                            (() => {
                              const found = (indicadoresApi || []).find((i) => i.codigo === addCodigo)
                              if (!found) return null
                              // debug logs removed
                              if (found.tipo === 'tempo') {
                                // For tempo indicators show a single monetary input labelled with the tempo meta
                                return (
                                  <div style={{ display: 'grid', gap: 12 }}>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                                      <div style={{ display: 'grid', gap: 6 }}>
                                        <label style={{ fontSize: 13, color: '#374151', fontWeight: 700 }}>{`$ a receber caso bata a meta de ${formatCodigo(found.codigo)} de (${formatMeta(found.meta, 'tempo', found.tipo_valor ?? null)})`}</label>
                                        <input inputMode="decimal" value={addValor1} onChange={(e) => setAddValor1(e.target.value)} placeholder="Ex.: 200.00" style={{ padding: '10px 12px', border: '1px solid #e5e7eb', borderRadius: 10, minWidth: 200 }} />
                                        <div style={{ fontSize: 12, color: '#6b7280' }}>Valor monetário a receber para o indicador do tipo tempo.</div>
                                      </div>
                                    </div>
                                  </div>
                                )
                              }
                              if (found.tipo === 'crescente') {
                                return (
                                  <div style={{ display: 'grid', gap: 12 }}>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                                      <div style={{ display: 'grid', gap: 6 }}>
                                        <label style={{ fontSize: 13, color: '#374151', fontWeight: 700 }}>{`$ a receber caso (${formatRawMetaWithUnit(addMeta1 || (found.meta ?? null), found.tipo_valor ?? null)})`}</label>
                                        <input inputMode="decimal" value={addValor1} onChange={(e) => setAddValor1(e.target.value)} placeholder="Ex.: 200.00" style={{ padding: '10px 12px', border: '1px solid #e5e7eb', borderRadius: 10, minWidth: 200 }} />
                                        <div style={{ fontSize: 12, color: '#6b7280' }}>Valor monetário a receber caso atinja a primeira meta.</div>
                                      </div>
                                      { (addMeta2 && String(addMeta2).trim() !== '') && (
                                        <div style={{ display: 'grid', gap: 6 }}>
                                          <label style={{ fontSize: 13, color: '#374151', fontWeight: 700 }}>{`$ a receber caso (${formatRawMetaWithUnit(addMeta2, found.tipo_valor ?? null)})`}</label>
                                          <input inputMode="decimal" value={addValor2} onChange={(e) => setAddValor2(e.target.value)} placeholder="Ex.: 150.00" style={{ padding: '10px 12px', border: '1px solid #e5e7eb', borderRadius: 10, minWidth: 200 }} />
                                          <div style={{ fontSize: 12, color: '#6b7280' }}>Valor monetário a receber para a segunda faixa.</div>
                                        </div>
                                      )}
                                      { (addMetaExtra && String(addMetaExtra).trim() !== '') && (
                                        <div style={{ display: 'grid', gap: 6 }}>
                                          <label style={{ fontSize: 13, color: '#374151', fontWeight: 700 }}>{`$ a receber caso (${formatRawMetaWithUnit(addMetaExtra, found.tipo_valor ?? null)})`}</label>
                                          <input inputMode="decimal" value={addValor3} onChange={(e) => setAddValor3(e.target.value)} placeholder="Ex.: 100.00" style={{ padding: '10px 12px', border: '1px solid #e5e7eb', borderRadius: 10, minWidth: 200 }} />
                                          <div style={{ fontSize: 12, color: '#6b7280' }}>Valor monetário a receber para a terceira faixa.</div>
                                        </div>
                                      )}
                                    </div>
                                    <div style={{ marginTop: 4, padding: 10, background: '#f8fafc', border: '1px solid #e6eef6', borderRadius: 8 }}>
                                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Pré-visualização de faixas</div>
                                      <div style={{ fontSize: 13, color: '#111827' }}>{formatFaixas(addMeta1, addMeta2, addMetaExtra, found.tipo)}</div>
                                    </div>
                                  </div>
                                )
                              }
                              if (found.tipo === 'decrescente') {
                                return (
                                  <div style={{ display: 'grid', gap: 12 }}>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                                      <div style={{ display: 'grid', gap: 6 }}>
                                        <label style={{ fontSize: 13, color: '#374151', fontWeight: 700 }}>{`$ a receber caso (${formatRawMetaWithUnit(addMeta1 || (found.meta ?? null), found.tipo_valor ?? null)})`}</label>
                                        <input inputMode="decimal" value={addValor1} onChange={(e) => setAddValor1(e.target.value)} placeholder="Ex.: 200.00" style={{ padding: '10px 12px', border: '1px solid #e5e7eb', borderRadius: 10, minWidth: 200 }} />
                                        <div style={{ fontSize: 12, color: '#6b7280' }}>Valor monetário a receber quando o real estiver dentro da primeira faixa ({'<= meta'}).</div>
                                      </div>
                                      { (addMeta2 && String(addMeta2).trim() !== '') && (
                                        <div style={{ display: 'grid', gap: 6 }}>
                                          <label style={{ fontSize: 13, color: '#374151', fontWeight: 700 }}>{`$ a receber caso (${formatRawMetaWithUnit(addMeta2, found.tipo_valor ?? null)})`}</label>
                                          <input inputMode="decimal" value={addValor2} onChange={(e) => setAddValor2(e.target.value)} placeholder="Ex.: 150.00" style={{ padding: '10px 12px', border: '1px solid #e5e7eb', borderRadius: 10, minWidth: 200 }} />
                                          <div style={{ fontSize: 12, color: '#6b7280' }}>Valor monetário a receber para a segunda faixa (entre meta1 e meta2).</div>
                                        </div>
                                      )}
                                      { (addMetaExtra && String(addMetaExtra).trim() !== '') && (
                                        <div style={{ display: 'grid', gap: 6 }}>
                                          <label style={{ fontSize: 13, color: '#374151', fontWeight: 700 }}>{`$ a receber caso (${formatRawMetaWithUnit(addMetaExtra, found.tipo_valor ?? null)})`}</label>
                                          <input inputMode="decimal" value={addValor3} onChange={(e) => setAddValor3(e.target.value)} placeholder="Ex.: 100.00" style={{ padding: '10px 12px', border: '1px solid #e5e7eb', borderRadius: 10, minWidth: 200 }} />
                                          <div style={{ fontSize: 12, color: '#6b7280' }}>Valor monetário a receber para a terceira faixa (entre meta2 e meta_extra).</div>
                                        </div>
                                      )}
                                    </div>
                                    <div style={{ marginTop: 4, padding: 10, background: '#f8fafc', border: '1px solid #e6eef6', borderRadius: 8 }}>
                                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Pré-visualização de faixas</div>
                                      <div style={{ fontSize: 13, color: '#111827' }}>{formatFaixas(addMeta1, undefined, addMeta2, found.tipo)}</div>
                                    </div>
                                  </div>
                                )
                              }
                              return null
                            })()
                          }
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                            <button type="button" className={`${styles.addButton} ${styles.cancelButton}`} style={{ padding: '8px 12px', background: '#f3f4f6', color: '#374151' }} onClick={() => { setAddCodigo(''); setAddOpen(false) }}>Cancelar</button>
                            {(() => {
                              const rv = addCodigo ? (realAtual[addCodigo] ?? realAtual[sanitizeCodigo(addCodigo)]) : undefined
                              const disabled = !addCodigo || !realLoaded || (realLoaded && rv == null)
                              return (
                                <button
                                  type="submit"
                                  className={styles.addButton}
                                  disabled={disabled}
                                  title={disabled ? `Importe o REAL para ${formatCodigo(addCodigo || '')} no painel de admin para habilitar.` : undefined}
                                  style={{ padding: '8px 14px', opacity: disabled ? 0.6 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}
                                >
                                  Adicionar
                                </button>
                              )
                            })()}
                          </div>
                        </form>
                      </DialogContent>
                      </Dialog>
                    </div>
                  )}
                {readOnly && (
                  <div style={{ marginTop: 8, padding: '10px 12px', background: '#f3f4f6', borderRadius: 8, fontSize: 13, color: '#374151', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <span>Visualizando variável do usuário {otherUserName || userId}. (Somente leitura)</span>
                    {onBack && (
                      <button
                        type="button"
                        onClick={onBack}
                        style={{
                          padding: '6px 12px',
                          background: 'white',
                          border: '1px solid #d1d5db',
                          borderRadius: 6,
                          fontSize: 12,
                          cursor: 'pointer'
                        }}
                      >Voltar</button>
                    )}
                  </div>
                )}
              </div>
              {/* Mostrar layout mesmo sem indicadores */}
              <>
                    <div className={styles.cardsGrid}>
                      <div className={styles.filterButtons}>
                        <button
                          type="button"
                          onClick={() => setFilterMode('all')}
                          className={`${styles.filterBtn} ${filterMode === 'all' ? styles.filterBtnActive : ''}`}
                        >
                          Todos
                        </button>
                        <button
                          type="button"
                          onClick={() => setFilterMode((m) => m === 'batidas' ? 'all' : 'batidas')}
                          className={`${styles.filterBtn} ${filterMode === 'batidas' ? styles.filterBtnActive : ''}`}
                        >
                          Metas Batidas
                        </button>
                        <button
                          type="button"
                          onClick={() => setFilterMode((m) => m === 'nao-batidas' ? 'all' : 'nao-batidas')}
                          className={`${styles.filterBtn} ${filterMode === 'nao-batidas' ? styles.filterBtnActive : ''}`}
                        >
                          Não Batidas
                        </button>
                      </div>
                    {minhaVar.length === 0 && (
                      <div className="p-6 border-dashed border-gray-300 rounded-lg bg-gray-50 grid gap-2 place-items-center">
                        <div className="text-lg font-semibold text-gray-700">Nenhum indicador adicionado</div>
                        <div className="text-sm text-gray-500 text-center max-w-xs">{readOnly ? 'Este usuário ainda não configurou indicadores.' : 'Use o botão acima para adicionar seu primeiro indicador.'}</div>
                      </div>
                    )}

                    {filteredMinhaVar.map((it) => {
                      const hasMeta2 = it.meta2 != null && String(it.meta2).trim() !== ''
                      const hasMeta3 = it.meta_extra != null && String(it.meta_extra).trim() !== ''
                      const valor1Num = parseCurrency(it.valor)
                      const valor2Num = parseCurrency(it.valor2)
                      const valor3Num = parseCurrency(it.valor3)
                      const showCol2 = it.tipo !== 'tempo' && hasMeta2
                      const showCol3 = it.tipo !== 'tempo' && hasMeta3

                      const toNumberMeta = (metaVal: string | number | null): number => {
                        if (metaVal == null) return 0
                        const s = String(metaVal).trim()
                        if (!s) return 0
                        if (s.includes(':')) {
                          const parts = s.split(':').map((p) => Number(p))
                          if (parts.length >= 2 && parts.every((n) => Number.isFinite(n))) {
                            return (parts[0] || 0) * 60 + (parts[1] || 0)
                          }
                        }
                        const hourMatch = s.match(/(\d+)h/)
                        const minuteMatch = s.match(/(\d+)m/)
                        if (hourMatch || minuteMatch) {
                          const hours = hourMatch ? parseInt(hourMatch[1], 10) : 0
                          const minutes = minuteMatch ? parseInt(minuteMatch[1], 10) : 0
                          return hours * 60 + minutes
                        }
                        const cleaned = s.replace(/\./g, '').replace(',', '.')
                        const n = Number(cleaned)
                        return Number.isFinite(n) ? (n > 0 && n <= 1 ? n * 100 : n) : 0
                      }

                      const metaValue = it.tipo === 'tempo' ? toNumberMeta(it.meta1 ?? it.meta) : toNumberMeta(it.meta1 ?? it.meta)
                      const cumprimentoPercentual = (it.realAtual != null && metaValue > 0) ? Math.min((it.realAtual / metaValue) * 100, 100) : 0
                      const batido = cumprimentoPercentual >= 100

                      // Determine which faixa (index) matched based on REAL and metas.
                      const realValForMatch = it.realAtual != null ? Number(it.realAtual) : NaN
                      const m1 = parseFlexibleNumber(it.meta1 ?? it.meta)
                      const m2 = parseFlexibleNumber(it.meta2)
                      const m3 = parseFlexibleNumber(it.meta_extra)
                      let matchedIndex = -1
                      if (!Number.isNaN(realValForMatch)) {
                        if (it.tipo === 'crescente' || it.tipo === 'tempo') {
                          if (!Number.isNaN(m1) && realValForMatch >= m1) matchedIndex = 0
                          else if (!Number.isNaN(m2) && realValForMatch >= m2 && realValForMatch < m1) matchedIndex = 1
                          else if (!Number.isNaN(m3) && realValForMatch >= m3 && realValForMatch < m2) matchedIndex = 2
                        } else if (it.tipo === 'decrescente') {
                          if (!Number.isNaN(m1) && realValForMatch <= m1) matchedIndex = 0
                          else if (!Number.isNaN(m2) && realValForMatch > m1 && realValForMatch <= m2) matchedIndex = 1
                          else if (!Number.isNaN(m3) && realValForMatch > m2 && realValForMatch <= m3) matchedIndex = 2
                        }
                      }

                      return (
                        <div key={it.codigo} className={styles.indicatorCard}>
                          <div className={styles.indicatorHeader}>
                            <div className={styles.indicatorHeaderLeft}>
                              <div className={styles.indicatorIcon}>
                                {batido ? <TrendingUp className={styles.indicatorIcon} /> : <TrendingDown className={styles.indicatorIcon} />}
                              </div>
                              <h3 className={styles.indicatorTitle}>{formatCodigo(it.codigo)}</h3>
                            </div>
                            <div className={styles.indicatorHeaderRight}>
                              <span className={`${styles.statusPill} ${batido ? styles.statusOk : styles.statusBad}`}>
                                {batido ? 'Meta Batida' : 'Abaixo da Meta'}
                              </span>
                              {!readOnly && (
                                <button
                                  type="button"
                                  title="Remover indicador"
                                  onClick={async (e) => {
                                    e.stopPropagation()
                                    if (!it.id) {
                                      alert('Não é possível remover este indicador (identificador ausente).')
                                      return
                                    }
                                    const ok = confirm(`Remover o indicador ${formatCodigo(it.codigo)} da sua variável?`)
                                    if (!ok) return
                                    try {
                                      const resp = await fetch(`${BACKEND}/api/valores/${it.id}`, { method: 'DELETE', credentials: 'include' })
                                      if (resp.status === 401) { localStorage.removeItem('authUser'); window.location.href = '/login'; return }
                                      const json = await resp.json().catch(() => null)
                                      if (!resp.ok || json?.ok === false) {
                                        alert(json?.error || 'Erro ao remover indicador')
                                        return
                                      }
                                      setMinhaVar((prev) => prev.filter((x) => x.id !== it.id))
                                    } catch (err) {
                                      console.error('failed delete', err)
                                      alert('Falha ao remover indicador')
                                    }
                                  }}
                                  className={styles.trashBtn}
                                >
                                  <Trash className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                          <div style={{ overflowX: 'auto' }}>
                            <table className={styles.indicatorTable}>
                              <thead>
                                <tr>
                                  <th>META</th>
                                  <th>REAL</th>
                                  <th>PERFORMANCE</th>
                                  <th colSpan={2}>VALORES A RECEBER</th>
                                </tr>
                              </thead>
                              <tbody>
                                <tr>
                                  <td>
                                    <p>{formatMeta(it.meta, it.tipo, it.tipo_valor ?? null)}</p>
                                  </td>
                                  <td>
                                    <p style={{ color: batido ? '#065f46' : '#991b1b' }}>{it.realAtual != null ? formatRealImported(it.realAtual, it.tipo_valor ?? null, it.tipo) : '-'}</p>
                                  </td>
                                  <td>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: batido ? '#065f46' : '#991b1b' }}>
                                      {batido ? (<><ArrowUp size={16} /><span>{cumprimentoPercentual.toFixed(1)}%</span></>) : (<><ArrowDown size={16} /><span>{cumprimentoPercentual.toFixed(1)}%</span></>)}
                                    </div>
                                  </td>
                                  <td colSpan={2}>
                                    <div style={{ display: 'grid', gap: 6 }}>
                                      {it.valor != null && String(it.valor).trim() !== '' && (
                                        <div className={matchedIndex === 0 ? styles.valuePillActive : styles.valuePill}>
                                          <span>
                                            {matchedIndex === 0 ? `Você recebeu R$ ${parseCurrency(it.valor_final ?? it.valor ?? null).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `Você receberá R$ ${valor1Num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ao bater a meta de ${formatRawMetaWithUnit(it.meta1 ?? it.meta, it.tipo_valor ?? null)}`}
                                          </span>
                                        </div>
                                      )}
                                      {showCol2 && it.valor2 != null && String(it.valor2).trim() !== '' && (
                                        <div className={matchedIndex === 1 ? styles.valuePillActive : styles.valuePill}>
                                          <span>
                                            {matchedIndex === 1 ? `Você recebeu R$ ${valor2Num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `Você receberá R$ ${valor2Num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ao bater a meta de ${formatRawMetaWithUnit(it.meta2, it.tipo_valor ?? null)}`}
                                          </span>
                                        </div>
                                      )}
                                      {showCol3 && it.valor3 != null && String(it.valor3).trim() !== '' && (
                                        <div className={matchedIndex === 2 ? styles.valuePillActive : styles.valuePill}>
                                          <span>
                                            {matchedIndex === 2 ? `Você recebeu R$ ${valor3Num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `Você receberá R$ ${valor3Num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ao bater a meta de ${formatRawMetaWithUnit(it.meta_extra, it.tipo_valor ?? null)}`}
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function formatCodigo(codigo: string) {
  const s = (codigo || '').toString().trim()
  if (!s) return '-'
  return s.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())
}

function formatMeta(meta: number | string | null, tipo: IndicadorApi['tipo'], tipo_valor?: 'porcentagem'|'monetario'|'numerico'|null) {
  if (meta == null) return '-'
  // tempo: keep HH:MM:SS or minutes -> render as `Hh Mm`
  if (tipo === 'tempo') {
    if (typeof meta === 'string') {
      const parts = String(meta).split(':').map((p) => Number(p))
      if (parts.length >= 2 && parts.every((n) => Number.isFinite(n))) {
        const h = parts[0]
        const m = parts[1]
        return `${h}h ${m}m`
      }
      return String(meta)
    }
    if (typeof meta === 'number' && Number.isFinite(meta)) {
      const h = Math.floor(meta / 60)
      const m = meta % 60
      return `${h}h ${m}m`
    }
    return '-'
  }

  // For non-tempo metas, display the raw DB value (preserve '.' decimal separator) with unit
  const s = String(meta)
  if (!s) return '-'
  if (tipo_valor === 'porcentagem') return `${s}%`
  if (tipo_valor === 'monetario') return `R$ ${s}`
  return s
}

// Display the raw REAL value as imported, but append unit/format based on tipo_valor
function formatRealImported(value: number | string | null | undefined, tipo_valor?: 'porcentagem'|'monetario'|'numerico'|null, tipo?: IndicadorApi['tipo']) {
  if (value == null) return '-'
  // tempo: keep HH:MM:SS or minutes -> render as `Hh Mm`
  if (tipo === 'tempo') {
    if (typeof value === 'string') {
      const parts = String(value).split(':').map((p) => Number(p))
      if (parts.length >= 2 && parts.every((n) => Number.isFinite(n))) {
        const h = parts[0]
        const m = parts[1]
        return `${h}h ${m}m`
      }
      return String(value)
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      const h = Math.floor(value / 60)
      const m = value % 60
      return `${h}h ${m}m`
    }
    return '-'
  }

  // For porcentagem: show the raw value exactly as imported and append '%'
  if (tipo_valor === 'porcentagem') {
    return `${String(value)}%`
  }

  // For monetario: if it's a number, format as BRL; if string, preserve but ensure R$
  if (tipo_valor === 'monetario') {
    if (typeof value === 'number' && Number.isFinite(value)) {
      try {
        return 'R$ ' + new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
      } catch {
        return 'R$ ' + String(value)
      }
    }
    const s = String(value).trim()
    if (!s) return '-'
    if (/^R\$/.test(s)) return s
    return 'R$ ' + s
  }

  // numeric or unknown: show raw value as-is
  return String(value)
}

// formatReal no longer used; keep for reference or remove to silence linter

function formatFaixas(meta1?: string, meta2?: string, meta_extra?: string | null, tipo?: IndicadorApi['tipo']) {
  const a = meta1 == null ? '' : String(meta1).trim()
  const b = meta2 == null ? '' : String(meta2).trim()
  const c = meta_extra == null ? '' : String(meta_extra).trim()
  if (!a || !b) return '-'
  if (tipo === 'crescente') {
    const part1 = `>= ${a}`
    const part2 = `${b}–${a}`
    const part3 = c ? `${c}–${b}` : null
    return part3 ? `${part1} | ${part2} | ${part3}` : `${part1} | ${part2}`
  }
  if (tipo === 'decrescente') {
    // For decrescente, smaller is better: green <= a, yellow a–b, red b–c, gray > c
    const part1 = `<= ${a}`
    const part2 = `${a}–${b}`
    const part3 = c ? `${b}–${c}` : null
    return part3 ? `${part1} | ${part2} | ${part3}` : `${part1} | ${part2}`
  }
  return '-'
}

// renderFaixasBar removed: faixa column was removed from the table per user request.

function UsuariosBySetor({ onOpenUser }: { onOpenUser?: (id: number) => void }) {
  const PAGE_SIZE = 12
  const [setores, setSetores] = React.useState<Array<{ id: number; nome: string }>>([])
  const [usuarios, setUsuarios] = React.useState<Array<{ id: number; nome: string; cpf: string; setor?: string | null; setor_id?: number | null; situacao?: string | null }>>([])
  const [selected, setSelected] = React.useState<number | 'all'>('all')
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [query, setQuery] = React.useState('')
  const [userQuery, setUserQuery] = React.useState('')
  const [isMobile, setIsMobile] = React.useState(false)
  const [page, setPage] = React.useState(1)
  // auth info
  const me = React.useMemo(() => {
    try { return JSON.parse(localStorage.getItem('authUser') || 'null')?.user || null } catch { return null }
  }, [])
  const rawRole = (me?.acesso || '').toString()
  const myRole = rawRole.trim().toLowerCase()
  const mySetorId = me?.setor_id != null ? Number(me.setor_id) : null

  const loadUsuarios = React.useCallback(async (setorId: number | 'all') => {
    try {
      setLoading(true)
      setError(null)
      // Restrição: supervisor/normal sempre força seu setor
      const effectiveSetor = (myRole === 'supervisor' || myRole === 'normal' || myRole === 'coordenador') && Number.isFinite(mySetorId)
        ? Number(mySetorId)
        : setorId
      const qs = effectiveSetor === 'all' ? 'setor_id=all' : `setor_id=${effectiveSetor}`
      const cacheKey = `usuariosCache_setor_${effectiveSetor}`
      const cached = readCache(cacheKey)
      if (cached && (Date.now() - cached.ts) < CACHE_TTL_MS) {
        setUsuarios(cached.data || [])
        setPage(1)
        return
      }
      if (cached && cached.data) setUsuarios(cached.data || [])
      const res = await fetch(`${BACKEND}/api/usuarios?${qs}`, { credentials: 'include' })
      if (res.status === 401) {
        localStorage.removeItem('authUser')
        window.location.href = '/login'
        return
      }
      const json = await res.json()
      setUsuarios(json.usuarios || [])
      setPage(1)
      try { writeCache(cacheKey, json.usuarios || []) } catch { /* ignore */ }
    } catch {
      setError('Falha ao carregar usuários')
    } finally {
      setLoading(false)
    }
  }, [myRole, mySetorId])

  
  React.useEffect(() => {
    ;(async () => {
      try {
        setError(null)
        const cacheKey = 'setoresCache_v1'
        const cached = readCache(cacheKey)
        if (cached && (Date.now() - cached.ts) < CACHE_TTL_MS) {
          let list: Array<{ id: number; nome: string }> = cached.data || []
          // Restrição: supervisor/normal só veem seu setor
          if ((myRole === 'supervisor' || myRole === 'normal' || myRole === 'coordenador') && Number.isFinite(mySetorId)) {
            list = list.filter((s: { id: number }) => Number(s.id) === Number(mySetorId))
            setSelected(Number(mySetorId))
            // carrega imediatamente seu setor (duplicando lógica para evitar dependência circular do hook)
            try {
              setLoading(true)
              await loadUsuarios(Number(mySetorId))
            } catch {
              setError('Falha ao carregar usuários')
            } finally {
              setLoading(false)
            }
          }
          setSetores(list)
          return
        }

        const res = await fetch(`${BACKEND}/api/setores`, { credentials: 'include' })
        if (res.status === 401) {
          localStorage.removeItem('authUser')
          window.location.href = '/login'
          return
        }
        const json = await res.json()
        let list: Array<{ id: number; nome: string }> = json.setores || []
        // Restrição: supervisor/normal só veem seu setor
        if ((myRole === 'supervisor' || myRole === 'normal' || myRole === 'coordenador') && Number.isFinite(mySetorId)) {
          list = list.filter((s: { id: number }) => Number(s.id) === Number(mySetorId))
          setSelected(Number(mySetorId))
          // carrega imediatamente seu setor (duplicando lógica para evitar dependência circular do hook)
          try {
            setLoading(true)
            await loadUsuarios(Number(mySetorId))
          } catch {
            setError('Falha ao carregar usuários')
          } finally {
            setLoading(false)
          }
        }
        setSetores(list)
        try { writeCache(cacheKey, list) } catch { /* ignore */ }
      } catch {
        setError('Falha ao carregar setores')
      }
    })()
  }, [myRole, mySetorId, loadUsuarios])

  React.useEffect(() => {
    loadUsuarios('all')
  }, [loadUsuarios])

  React.useEffect(() => {
    const m = window.matchMedia('(max-width: 768px)')
    const handler = (ev: MediaQueryListEvent | MediaQueryList) => setIsMobile('matches' in ev ? ev.matches : (ev as MediaQueryList).matches)
    setIsMobile(m.matches)
    if (m.addEventListener) m.addEventListener('change', handler as EventListener)
    else m.addListener(handler as unknown as (this: MediaQueryList, ev: MediaQueryListEvent) => void)
    return () => {
      if (m.removeEventListener) m.removeEventListener('change', handler as EventListener)
      else m.removeListener(handler as unknown as (this: MediaQueryList, ev: MediaQueryListEvent) => void)
    }
  }, [])

  const setoresFiltrados = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return setores
    return setores.filter((s) => s.nome.toLowerCase().includes(q))
  }, [query, setores])

  const selectedLabel = React.useMemo(() => {
    if (selected === 'all') return 'Todos os usuários'
    const s = setores.find((x) => x.id === selected)
    return s ? `Setor: ${s.nome}` : 'Usuários'
  }, [selected, setores])

  const formatCPF = (cpf: unknown) => {
    if (cpf === null || cpf === undefined) return '-'
    const raw = typeof cpf === 'string' || typeof cpf === 'number' ? String(cpf) : ''
    const digitsOnly = raw.replace(/\D/g, '')
    if (!digitsOnly) return '-'
    const padded = digitsOnly.padStart(11, '0').slice(-11)
    return padded.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
  }

  const getSituacaoLabel = (situacao?: string | null) => {
    const s = (situacao || '').toString().trim().toLowerCase()
    if (!s) return '-'
    if (s.startsWith('ativ')) return 'Ativo'
    if (s.startsWith('inad') || s.startsWith('inati') || s.includes('nao') || s.includes('não')) return 'Inativo'
    // fallback: show capitalized original
    return s.charAt(0).toUpperCase() + s.slice(1)
  }

  const usuariosFiltrados = React.useMemo(() => {
    const q = userQuery.trim()
    if (!q) return usuarios
    const qLower = q.toLowerCase()
    const qDigits = q.replace(/\D/g, '')
    return usuarios.filter((u) => {
      const nomeOk = (u.nome || '').toLowerCase().includes(qLower)
      const cpfDigits = String(u.cpf ?? '').replace(/\D/g, '')
      const cpfOk = qDigits ? cpfDigits.includes(qDigits) : false
      return nomeOk || cpfOk
    })
  }, [usuarios, userQuery])

  React.useEffect(() => {
    setPage(1)
  }, [userQuery])

  const totalPages = React.useMemo(() => {
    return Math.max(1, Math.ceil(usuariosFiltrados.length / PAGE_SIZE))
  }, [usuariosFiltrados.length])

  const paginatedUsers = React.useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return usuariosFiltrados.slice(start, start + PAGE_SIZE)
  }, [usuariosFiltrados, page])

  const fromIdx = usuariosFiltrados.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const toIdx = Math.min(usuariosFiltrados.length, page * PAGE_SIZE)

  const goToPage = (p: number) => {
    const next = Math.max(1, Math.min(totalPages, p))
    setPage(next)
  }

  return (
    <div className={`${styles.tableCard} ${styles.usersLayout}`}>
      <div className={styles.usersSidebar}>
        <div style={{ padding: 12, borderBottom: '1px solid #e5e7eb' }}>
          <div className={styles.brandHeading} style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.6, color: '#6b7280', marginBottom: 8 }}>
            Setores
          </div>
          <div style={{ position: 'relative' }}>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar setores"
              aria-label="Filtrar setores"
              style={{ width: '100%', padding: '8px 28px 8px 32px', borderRadius: 8, border: '1px solid #e5e7eb', outline: 'none' }}
            />
            <Search size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
          </div>
          {!(myRole === 'supervisor' || myRole === 'normal' || myRole === 'coordenador') && (
            <div style={{ marginTop: 10 }}>
              <button
                onClick={() => { setSelected('all'); loadUsuarios('all') }}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '8px 12px', borderRadius: 8, border: '1px solid transparent',
                  background: selected === 'all' ? '#f3f4f6' : 'transparent',
                  color: '#111827', cursor: 'pointer'
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Users size={16} /> Todos
                </span>
                {selected === 'all' && (
                  <span style={{ fontSize: 12, background: '#f3f4f6', border: '1px solid #e5e7eb', borderRadius: 999, padding: '2px 6px', color: '#374151' }}>
                    {usuarios.length}
                  </span>
                )}
              </button>
            </div>
          )}
        </div>
        <div style={{ padding: 12, display: 'grid', gap: 6, overflowY: 'auto' }}>
          {setoresFiltrados.map((s) => {
            const isSel = selected === s.id
            return (
              <button
                key={s.id}
                onClick={() => { setSelected(s.id); loadUsuarios(s.id) }}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '8px 12px', borderRadius: 8, border: '1px solid transparent',
                  background: isSel ? '#f3f4f6' : 'transparent',
                  color: '#111827', cursor: 'pointer'
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 8, height: 8, borderRadius: 999, background: isSel ? '#111827' : '#d1d5db', display: 'inline-block' }} />
                  <span className={styles.setorFilterName}>{s.nome}</span>
                </span>
                {isSel ? <ChevronRight size={16} color="#9ca3af" /> : <span style={{ width: 16 }} />}
              </button>
            )
          })}
          {setoresFiltrados.length === 0 && (
            <div style={{ color: '#6b7280', fontSize: 12, padding: '4px 6px' }}>Nenhum setor encontrado</div>
          )}
        </div>
      </div>
      <div className={styles.usersMain}>
        {/* Mobile-only dropdown for setores (desktop keeps the left sidebar) */}
        <div className={styles.mobileSetorWrap}>
          <label className={styles.mobileSetorLabel}>Filtrar por setor</label>
          <select
            className={styles.mobileSetorSelect}
            value={selected}
            onChange={(e) => {
              const v = e.target.value
              if (v === 'all') {
                setSelected('all')
                loadUsuarios('all')
              } else {
                const n = Number(v)
                setSelected(n)
                loadUsuarios(n)
              }
            }}
            aria-label="Selecionar setor"
          >
            <option value="all">Todos os setores</option>
            {setores.map((s) => (
              <option key={s.id} value={String(s.id)}>{s.nome}</option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h3 className={styles.brandHeading} style={{ margin: 0, fontSize: 16 }}>{selectedLabel}</h3>
            <span style={{ fontSize: 12, background: '#f3f4f6', border: '1px solid #e5e7eb', borderRadius: 999, padding: '2px 6px', color: '#374151' }}>
              {usuariosFiltrados.length}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '0 0 auto' }}>
              <div className={styles.searchWrap} style={{ width: 'min(100%, 320px)' }}>
                <input
                  className={`${styles.searchInput} ${isMobile ? styles.searchInputMobileBg : ''}`}
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder={isMobile ? 'Buscar' : 'Buscar por nome ou CPF'}
                  aria-label={isMobile ? 'Buscar' : 'Buscar por nome ou CPF'}
                />
                {!isMobile && (
                  <Search
                    className={styles.searchIcon}
                    size={16}
                    color="#9ca3af"
                    style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
                  />
                )}
              </div>
            {selected !== 'all' && (
              <button
                onClick={() => { setSelected('all'); loadUsuarios('all') }}
                style={{
                  padding: '6px 10px', borderRadius: 8, border: '1px solid #e5e7eb', cursor: 'pointer', background: 'white'
                }}
              >
                Limpar filtro
              </button>
            )}
          </div>
        </div>
        {error && <div style={{ color: '#b91c1c', marginBottom: 8 }}>{error}</div>}
        {loading ? (
          <div style={{ display: 'grid', gap: 8 }}>
            {[...Array(5)].map((_, i) => (
              <div key={i} style={{ height: 36, background: '#f3f4f6', borderRadius: 6, animation: 'pulse 1.5s ease-in-out infinite' }} />
            ))}
          </div>
        ) : (
          <>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Nome</th>
                <th>CPF</th>
                <th>Setor</th>
                <th>Situação</th>
              </tr>
            </thead>
            <tbody>
              {paginatedUsers.map((u) => {
                // Regra de abertura:
                // admin/gerencial: qualquer
                // supervisor: qualquer usuário listado (backend já restringe ao próprio setor)
                // coordenador: somente mesmo setor
                // normal: nunca
                const canOpen = myRole === 'admin' || myRole === 'gerencial' || myRole === 'supervisor' || myRole === 'coordenador'
                const allowClick = Boolean(onOpenUser) && canOpen
                const onRowClick = () => { if (allowClick) onOpenUser!(u.id) }
                return (
                  <tr key={u.id} onClick={onRowClick} style={{ cursor: allowClick ? 'pointer' : 'default', opacity: (!allowClick && myRole !== 'normal') ? 0.9 : 1 }}>
                  <td>{u.nome}</td>
                  <td>{formatCPF(u.cpf)}</td>
                  <td>{u.setor || '-'}</td>
                  <td>
                    {(() => {
                      const label = getSituacaoLabel(u.situacao)
                      const isActive = label.toLowerCase().startsWith('ativo')
                      return (
                        <span className={`${styles.badge} ${isActive ? styles.badgeSuccess : styles.badgeError}`}>{label}</span>
                      )
                    })()}
                  </td>
                </tr>
                )
              })}
              {usuariosFiltrados.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ color: '#6b7280', fontSize: 14 }}>Nenhum usuário encontrado.</td>
                </tr>
              )}
            </tbody>
          </table>
          {usuariosFiltrados.length > 0 && (
            <div className={styles.paginationBar} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
              <div className={styles.paginationInfo} style={{ fontSize: 12, color: '#6b7280' }}>
                Mostrando {fromIdx}–{toIdx} de {usuariosFiltrados.length}
              </div>
              <div className={styles.paginationControls} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  onClick={() => goToPage(page - 1)}
                  disabled={page <= 1}
                  style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #e5e7eb', background: 'white', cursor: page <= 1 ? 'not-allowed' : 'pointer', opacity: page <= 1 ? 0.6 : 1 }}
                >
                  Anterior
                </button>
                {(() => {
                  const maxAround = 2
                  const start = Math.max(1, page - maxAround)
                  const end = Math.min(totalPages, page + maxAround)
                  const items = [] as React.ReactNode[]
                  if (start > 1) {
                    items.push(
                      <button key={1} onClick={() => goToPage(1)} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #e5e7eb', background: page === 1 ? '#f3f4f6' : 'white', cursor: 'pointer' }}>1</button>
                    )
                    if (start > 2) items.push(<span key="start-ellipsis" style={{ padding: '0 4px', color: '#9ca3af' }}>…</span>)
                  }
                  for (let p = start; p <= end; p++) {
                    items.push(
                      <button key={p} onClick={() => goToPage(p)} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #e5e7eb', background: page === p ? '#f3f4f6' : 'white', cursor: 'pointer' }}>{p}</button>
                    )
                  }
                  if (end < totalPages) {
                    if (end < totalPages - 1) items.push(<span key="end-ellipsis" style={{ padding: '0 4px', color: '#9ca3af' }}>…</span>)
                    items.push(
                      <button key={totalPages} onClick={() => goToPage(totalPages)} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #e5e7eb', background: page === totalPages ? '#f3f4f6' : 'white', cursor: 'pointer' }}>{totalPages}</button>
                    )
                  }
                  return items
                })()}
                <button
                  onClick={() => goToPage(page + 1)}
                  disabled={page >= totalPages}
                  style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #e5e7eb', background: 'white', cursor: page >= totalPages ? 'not-allowed' : 'pointer', opacity: page >= totalPages ? 0.6 : 1 }}
                >
                  Próximo
                </button>
              </div>
            </div>
          )}
          </>
        )}
      </div>
    </div>
  )
}
