import { Settings, Download } from 'lucide-react'
import styles from './AdminPage.module.css'
import ImportUsersPage from './ImportUsersPage'
import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog'
import BACKEND from '../lib/backend'

export default function AdminPage() {
  // Create indicator form state

  // BACKEND is imported from src/lib/backend which resolves VITE_BACKEND_URL or
  // infers the backend host from the page origin (useful for LAN/dev access).

  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<'crescente'|'decrescente'|'tempo'>('crescente')
  const [tipoValor, setTipoValor] = useState<'porcentagem'|'monetario'|'numerico'>('porcentagem')
  const [metaPercentStr, setMetaPercentStr] = useState<string>('')
  const [metaExtraStr, setMetaExtraStr] = useState<string>('')
  const [meta2Str, setMeta2Str] = useState<string>('')
  const [meta3Str, setMeta3Str] = useState<string>('')
  const [meta2HoursStr, setMeta2HoursStr] = useState<string>('')
  const [meta2MinutesStr, setMeta2MinutesStr] = useState<string>('')
  const [meta3HoursStr, setMeta3HoursStr] = useState<string>('')
  const [meta3MinutesStr, setMeta3MinutesStr] = useState<string>('')
  const [hoursStr, setHoursStr] = useState<string>('')
  const [minutesStr, setMinutesStr] = useState<string>('')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [setores, setSetores] = useState<Array<{ id: number; nome: string }>>([])
  const [setoresSelecionados, setSetoresSelecionados] = useState<string[]>([])

  // Single-user add state
  const [usuarioNome, setUsuarioNome] = useState<string>('')
  const [usuarioCpf, setUsuarioCpf] = useState<string>('')
  const [usuarioSenha, setUsuarioSenha] = useState<string>('')
  const [usuarioSetor, setUsuarioSetor] = useState<string>('')
  const [usuarioSubmitting, setUsuarioSubmitting] = useState<boolean>(false)
  const [usuarioMessage, setUsuarioMessage] = useState<string | null>(null)
  const [usuarioError, setUsuarioError] = useState<string | null>(null)
  // admin dialog mode: 'single' (add one user) or 'batch' (import file)
  const [adminMode, setAdminMode] = useState<'single'|'batch'>('single')

  // State for REAL import (file-based)
  const [realAnoStr, setRealAnoStr] = useState<string>(String(new Date().getFullYear()))
  const [realSubmitting, setRealSubmitting] = useState<boolean>(false)
  const [realMessage, setRealMessage] = useState<string | null>(null)
  const [realError, setRealError] = useState<string | null>(null)
  const [realFile, setRealFile] = useState<File | null>(null)
  const [indicadores, setIndicadores] = useState<Array<{ codigo: string; tipo: string | null }>>([])

  // Preview not shown anymore; keep sanitize function for input and backend alignment

  function sanitizeCodigo(input: string, opts?: { trimEdges?: boolean }): string {
    const s = (input || '').toString()
    if (!s) return ''
    try {
      let k = s.normalize('NFD').replace(/\p{Diacritic}/gu, '')
      k = k.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]+/g, '_')
      k = k.replace(/_+/g, '_')
      if (opts?.trimEdges) k = k.replace(/^_+|_+$/g, '')
      return k.toLowerCase()
    } catch {
      // Fallback if unicode regex unsupported
      let k = s.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]+/g, '_').replace(/_+/g, '_')
      if (opts?.trimEdges) k = k.replace(/^_+|_+$/g, '')
      return k.toLowerCase()
    }
  }

  function parseLocalizedNumber(input: string): number | null {
    if (input == null) return null
    const s = String(input).toString().trim()
    if (!s) return null
    // Remove thousand separators (.) and replace decimal comma with dot
      const normalized = s.replace(/\./g, '').replace(/,/g, '.').replace(/,/g, '.')
    const n = Number(normalized)
    if (!Number.isFinite(n)) return null
    return n
  }

  // (audit viewer removed from frontend)

  // Load indicadores for REAL import selection
  if (typeof window !== 'undefined' && indicadores.length === 0) {
    fetch(`${BACKEND}/api/indicadores`, { credentials: 'include' })
      .then(async (r) => {
        if (r.status === 401) { localStorage.removeItem('authUser'); window.location.href = '/login'; return null }
        const t = await r.text(); try { return JSON.parse(t) } catch { return { ok: false } }
      })
      .then((json: unknown) => {
        const obj = json as { ok?: boolean; indicadores?: Array<{ codigo: string; tipo: string | null }> }
        if (obj && obj.ok !== false && Array.isArray(obj.indicadores)) setIndicadores(obj.indicadores)
      })
      .catch(() => {})
  }

  // Load setores on mount
  if (typeof window !== 'undefined' && setores.length === 0) {
    // Avoid duplicate fetches during HMR: simple guard by length
    fetch(`${BACKEND}/api/setores`, { credentials: 'include' })
      .then(async (r) => {
        if (r.status === 401) { localStorage.removeItem('authUser'); window.location.href = '/login'; return null }
        const t = await r.text(); try { return JSON.parse(t) } catch { return { ok: false } }
      })
      .then((json: unknown) => {
        const obj = json as { ok?: boolean; setores?: Array<{ id: number; nome: string }> }
        if (obj && obj.ok && Array.isArray(obj.setores)) setSetores(obj.setores)
      })
      .catch(() => {})
  }

  const resetFieldsByTipo = (t: typeof tipo) => {
    // For creation: crescente meta is locked to 100
    if (t === 'crescente') { setMetaPercentStr('100'); setMeta2Str(''); setMeta3Str(''); setHoursStr(''); setMinutesStr('') }
    // decrescente: leave meta empty so user fills the desired threshold (avoid pre-filling 100 which confuses users)
    if (t === 'decrescente') { setMetaPercentStr(''); setMetaExtraStr(''); setMeta2Str(''); setMeta3Str(''); setHoursStr(''); setMinutesStr('') }
    if (t === 'tempo') { setMetaPercentStr(''); setMetaExtraStr(''); setMeta2Str(''); setMeta3Str(''); setMeta2HoursStr(''); setMeta2MinutesStr(''); setMeta3HoursStr(''); setMeta3MinutesStr(''); setHoursStr('1'); setMinutesStr('0') }
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null); setMessage(null)
      if (!nome.trim()) { setError('Informe o nome do indicador'); return }
  if (!setoresSelecionados || setoresSelecionados.length === 0) { setError('Selecione ao menos um setor'); return }
    if (tipo === 'crescente') {
      const v = parseLocalizedNumber(metaPercentStr)
      if (v == null || v < 0) { setError('Meta inválida (número >= 0)'); return }
    }
    if (tipo === 'decrescente') {
      const v = parseLocalizedNumber(metaPercentStr)
      if (v == null || v < 0) { setError('Meta inválida (número >= 0)'); return }
    }
    if (tipo === 'tempo') {
      const h = Number(hoursStr) || 0
      const m = Number(minutesStr) || 0
      if (h < 0 || m < 0 || m > 59) { setError('Tempo inválido (horas >= 0, minutos 0-59)'); return }
      // validate optional meta2/meta3 hour/min inputs
      if (meta2HoursStr || meta2MinutesStr) {
        const h2 = Number(meta2HoursStr) || 0
        const m2 = Number(meta2MinutesStr) || 0
        if (h2 < 0 || m2 < 0 || m2 > 59) { setError('Meta 2 inválida (horas >= 0, minutos 0-59)'); return }
      }
      if (meta3HoursStr || meta3MinutesStr) {
        const h3 = Number(meta3HoursStr) || 0
        const m3 = Number(meta3MinutesStr) || 0
        if (h3 < 0 || m3 < 0 || m3 > 59) { setError('Meta 3 inválida (horas >= 0, minutos 0-59)'); return }
      }
    }
    // decrescente: meta value handled by editable input (metaPercentStr)
  setSubmitting(true)
    try {
    // join selected setores with semicolon as requested
    const payload: Record<string, unknown> = { nome, tipo, setor: (setoresSelecionados || []).join(';'), tipo_valor: tipoValor }
    if (tipo === 'crescente') payload.metaPercent = parseLocalizedNumber(metaPercentStr)
  if (tipo === 'tempo') { payload.hours = Number(hoursStr) || 0; payload.minutes = Number(minutesStr) || 0 }
  // decrescente: send editable metaPercent and optional meta_extra
  if (tipo === 'decrescente') {
    payload.metaPercent = parseLocalizedNumber(metaPercentStr)
    if (metaExtraStr) payload.meta_extra = parseLocalizedNumber(metaExtraStr)
  }
  // send secondary metas when provided
  if (tipo === 'tempo') {
    // combine hours/minutes into total minutes for meta2/meta3
    if (meta2HoursStr || meta2MinutesStr) {
      const mh = Number(meta2HoursStr) || 0
      const mm = Number(meta2MinutesStr) || 0
      payload.meta2 = mh * 60 + mm
    }
    if (meta3HoursStr || meta3MinutesStr) {
      const mh = Number(meta3HoursStr) || 0
      const mm = Number(meta3MinutesStr) || 0
      payload.meta3 = mh * 60 + mm
    }
  } else {
    if (meta2Str) payload.meta2 = parseLocalizedNumber(meta2Str)
    if (meta3Str) payload.meta3 = parseLocalizedNumber(meta3Str)
  }

      const res = await fetch(`${BACKEND}/api/indicadores`, {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
      })
      if (res.status === 401) {
        localStorage.removeItem('authUser'); window.location.href = '/login'; return
      }
      const text = await res.text()
  type CreateIndicatorResponse = { ok: boolean; indicador?: { nome: string; codigo: string }; error?: string }
  let json: CreateIndicatorResponse
  try { json = JSON.parse(text) as CreateIndicatorResponse } catch { throw new Error(text || 'Erro ao criar indicador') }
  if (!res.ok || !json.ok) throw new Error(json.error || 'Erro ao criar indicador')
  setMessage(`Indicador criado: ${json.indicador?.nome} (código ${json.indicador?.codigo})`)
      // Optional: clear
      // setNome(''); setMetaPercent('' as any); setHours('' as any); setMinutes('' as any)
    } catch (err) {
      const msg = (err instanceof Error) ? err.message : String(err)
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const onSubmitReal = async (e: React.FormEvent) => {
    e.preventDefault()
    setRealError(null); setRealMessage(null)
    const ano = Number(realAnoStr)
    if (!Number.isInteger(ano) || ano < 2000 || ano > 2100) { setRealError('Ano inválido (2000-2100)'); return }
    // bulk import: indicator is determined by CSV header columns, no single indicador selection required
    if (!realFile) { setRealError('Selecione um arquivo CSV ou XLSX'); return }
    setRealSubmitting(true)
    try {
      const form = new FormData()
      form.append('file', realFile)
      form.append('ano', String(ano))
      const res = await fetch(`${BACKEND}/api/indicadores/real/upload`, { method: 'POST', credentials: 'include', body: form })
      if (res.status === 401) { localStorage.removeItem('authUser'); window.location.href = '/login'; return }
      const text = await res.text()
      let json = null
      try { json = JSON.parse(text) } catch { json = null }
      if (!res.ok || (json && json.ok === false)) throw new Error((json && json.error) ? json.error : text || 'Erro ao importar valores')
      // Provide a generic success message; bulk uploads may return indicators/rows summary
      if (json && json.indicators) setRealMessage(`Importados ${json.indicators} indicadores (${json.rows || 0} linhas)`) 
      else if (json && json.indicador) setRealMessage(`Valores reais importados para ${json.indicador} (${json.ano})`)
      else setRealMessage('Importação concluída com sucesso')
      setRealFile(null)
    } catch (err) {
      const msg = (err instanceof Error) ? err.message : String(err)
      setRealError(msg)
    } finally {
      setRealSubmitting(false)
    }
  }
  

  const downloadUsersTemplateCsv = () => {
    const header = 'nome,cpf,setor,senha\n'
    const example = 'João Silva,12345678901,Operações,senha123\n'
    const content = header + example
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'template_usuarios.csv'
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  const onSubmitUsuario = async (e: React.FormEvent) => {
    e.preventDefault()
    setUsuarioError(null); setUsuarioMessage(null)
    if (!usuarioNome.trim()) { setUsuarioError('Informe o nome do usuário'); return }
    if (!usuarioCpf.trim()) { setUsuarioError('Informe o CPF do usuário'); return }
    setUsuarioSubmitting(true)
    try {
      // Normalize CPF to digits only
      const cpfDigits = (usuarioCpf || '').toString().replace(/\D+/g, '')
      const payload: Record<string, unknown> = { nome: usuarioNome.trim(), cpf: cpfDigits }
      // If password provided use it, otherwise generate: first 4 digits of CPF (pad left) + '@gd'
      if (usuarioSenha) {
        payload.senha = usuarioSenha
      } else {
        const first4 = (cpfDigits || '').slice(0, 4).padStart(4, '0')
        const gen = `${first4}@gd`
        payload.senha = gen
        // show generated password on success message later
  // attach generated password in a private field so we can show it in the UI (not sent to server)
  ;(payload as unknown as { __generatedSenha?: string }).__generatedSenha = gen
      }
      if (usuarioSetor) payload.setor = usuarioSetor
      const res = await fetch(`${BACKEND}/api/usuarios`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      if (res.status === 401) { localStorage.removeItem('authUser'); window.location.href = '/login'; return }
  const text = await res.text()
  let json: { ok?: boolean; usuario?: { nome?: string }; error?: string } | null = null
  try { json = JSON.parse(text) as { ok?: boolean; usuario?: { nome?: string }; error?: string } } catch { throw new Error(text || 'Erro ao criar usuário') }
  if (!res.ok || json?.ok === false) throw new Error(json?.error || 'Erro ao criar usuário')
  // If we generated a password include it in the message so the admin can note it
  const generated = (payload as unknown as { __generatedSenha?: string }).__generatedSenha as string | undefined
  setUsuarioMessage(`Usuário criado: ${json?.usuario?.nome || usuarioNome}${generated ? ' — senha gerada: ' + generated : ''}`)
      // clear form
      setUsuarioNome(''); setUsuarioCpf(''); setUsuarioSenha(''); setUsuarioSetor('')
      // refresh setores list
      fetch(`${BACKEND}/api/setores`, { credentials: 'include' })
        .then(async (r) => { const t = await r.text(); try { return JSON.parse(t) } catch { return null } })
        .then((obj: unknown) => {
          const o = obj as { ok?: boolean; setores?: Array<{ id: number; nome: string }> } | null
          if (o && o.ok && Array.isArray(o.setores)) setSetores(o.setores)
        })
        .catch(() => {})
    } catch (err) {
      const msg = (err instanceof Error) ? err.message : String(err)
      setUsuarioError(msg)
    } finally { setUsuarioSubmitting(false) }
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleContainer}>
          <div className={styles.iconWrapper}><Settings size={28} /></div>
          <div>
            <h1 className={styles.title}>Painel Administrativo</h1>
            <p className={styles.description}>Gerencie usuários, setores e indicadores do sistema</p>
          </div>
        </div>
      </div>

      <div className={styles.content}>
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <h3 className={styles.sectionTitle}>Indicadores</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <Dialog>
                <DialogTrigger asChild>
                  <button type="button" className={styles.addButton} style={{ padding: '8px 12px' }}>Novo indicador</button>
                </DialogTrigger>
                <DialogContent className={styles.modalContent} style={{ maxWidth: 920 }}>
                  <DialogHeader>
                    <DialogTitle className={styles.modalTitle}>Criar indicador</DialogTitle>
                    <DialogDescription className={styles.modalDescription}>Preencha os campos abaixo para criar um novo indicador.</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={onSubmit} className={styles.modalBody} style={{ display: 'grid', gap: 10 }}>
                    <div style={{ display: 'grid', gap: 4 }}>
                      <label style={{ fontSize: 12, color: '#374151' }}>Nome do indicador</label>
                      <input value={nome} onChange={(e) => setNome(sanitizeCodigo(e.target.value, { trimEdges: false }))} placeholder="Ex.: taxa_de_conversao" style={{ padding: '6px 10px', border: '1px solid #e5e7eb', borderRadius: 8 }} />
                      <div style={{ fontSize: 11, color: '#6b7280' }}>
                        Observação: espaços viram “_” e acentos/caracteres especiais são normalizados automaticamente.
                      </div>
                    </div>

                    <div style={{ display: 'grid', gap: 4 }}>
                      <label style={{ fontSize: 12, color: '#374151' }}>Setor (segure Ctrl para selecionar mais de um)</label>
                      <select multiple value={setoresSelecionados} onChange={(e) => {
                        const opts = Array.from(e.target.selectedOptions || []).map((o) => o.value)
                        setSetoresSelecionados(opts)
                      }} style={{ padding: '6px 10px', border: '1px solid #e5e7eb', borderRadius: 8, maxWidth: 280, height: 120 }}>
                        {setores.map((s) => (
                          <option key={s.id} value={s.nome}>{s.nome}</option>
                        ))}
                      </select>
                    </div>

                    <div style={{ display: 'grid', gap: 4 }}>
                      <label style={{ fontSize: 12, color: '#374151' }}>Tipo do indicador</label>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {(['crescente','decrescente','tempo'] as const).map((t) => (
                          <label key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid #e5e7eb', borderRadius: 8, padding: '4px 8px', cursor: 'pointer' }}>
                            <input type="radio" name="tipo" value={t} checked={tipo===t} onChange={() => { setTipo(t); resetFieldsByTipo(t) }} /> {t}
                          </label>
                        ))}
                      </div>
                    </div>

                    <div style={{ display: 'grid', gap: 4 }}>
                      <label style={{ fontSize: 12, color: '#374151' }}>Tipo do valor</label>
                      <div style={{ maxWidth: 320 }}>
                        <select value={tipoValor} onChange={(e) => setTipoValor(e.target.value as 'porcentagem'|'monetario'|'numerico')} style={{ padding: '6px 10px', border: '1px solid #e5e7eb', borderRadius: 8 }}>
                          <option value="porcentagem">Porcentagem (%)</option>
                          <option value="monetario">Monetário (R$)</option>
                          <option value="numerico">Numérico</option>
                        </select>
                      </div>
                    </div>

                    {tipo === 'crescente' && (
                      <div style={{ display: 'grid', gap: 8 }}>
                        <label style={{ fontSize: 12, color: '#374151' }}>
                          {tipoValor === 'porcentagem' ? 'Meta (percentual 0-100%)' : tipoValor === 'monetario' ? 'Meta (monetário)' : 'Meta (numérico)'}
                        </label>
                        {/* Layout: mostrar meta principal (travada) ao lado das metas opcionais para criação compacta */}
                        <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr 1fr', gap: 8, alignItems: 'start' }}>
                          <div style={{ display: 'grid', gap: 4 }}>
                            <div style={{ position: 'relative' }}>
                                <div style={{ position: 'relative' }}>
                                  {tipoValor === 'monetario' && <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }}>R$</span>}
                                  <input
                                    type="text"
                                    value={metaPercentStr}
                                    onChange={(e) => setMetaPercentStr(e.target.value)}
                                    placeholder="100"
                                    style={{ padding: '6px 10px', paddingLeft: tipoValor === 'monetario' ? 44 : 10, paddingRight: 36, border: '1px solid #e5e7eb', borderRadius: 8, width: '100%' }}
                                  />
                                  {tipoValor === 'porcentagem' && <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }}>%</span>}
                                </div>
                            </div>
                            <div style={{ fontSize: 11, color: '#6b7280' }}>Meta padrão <strong>100%</strong> para indicadores do tipo <strong>crescente</strong>, mas você pode alterá-la aqui.</div>
                          </div>

                          <div style={{ position: 'relative' }}>
                            {tipoValor === 'monetario' && <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }}>R$</span>}
                            <input type="text" value={meta2Str} onChange={(e) => setMeta2Str(e.target.value)} placeholder="Meta 2 (opcional)" style={{ padding: '6px 10px', paddingLeft: tipoValor === 'monetario' ? 44 : 10, paddingRight: 36, border: '1px solid #e5e7eb', borderRadius: 8, width: '100%' }} />
                            {tipoValor === 'porcentagem' && <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }}>%</span>}
                          </div>

                          <div style={{ position: 'relative' }}>
                            {tipoValor === 'monetario' && <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }}>R$</span>}
                            <input type="text" value={meta3Str} onChange={(e) => setMeta3Str(e.target.value)} placeholder="Meta 3 (opcional)" style={{ padding: '6px 10px', paddingLeft: tipoValor === 'monetario' ? 44 : 10, paddingRight: 36, border: '1px solid #e5e7eb', borderRadius: 8, width: '100%' }} />
                            {tipoValor === 'porcentagem' && <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }}>%</span>}
                          </div>
                        </div>
                        <div style={{ fontSize: 11, color: '#6b7280', gridColumn: '1 / -1', marginTop: 6 }}>
                          Meta 2 / Meta 3 (opcionais): faixas percentuais secundárias para definir níveis intermediários de atingimento.
                          Ex.: use <strong>80</strong> e <strong>60</strong> para criar as faixas 100% (total), 80% e 60% — deixe em branco caso não precise de faixas adicionais.
                        </div>
                      </div>
                    )}

                    {tipo === 'decrescente' && (
                      <div style={{ display: 'grid', gap: 8 }}>
                        <label style={{ fontSize: 12, color: '#374151' }}>
                          {tipoValor === 'porcentagem' ? 'Meta (%)' : tipoValor === 'monetario' ? 'Meta (monetário)' : 'Meta (numérico)'}
                        </label>
                        {/* Layout: meta principal + duas metas opcionais lado-a-lado */}
                        <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr 1fr', gap: 8, alignItems: 'start' }}>
                          <div style={{ position: 'relative' }}>
                            {tipoValor === 'monetario' && <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }}>R$</span>}
                            <input
                              type="text"
                              value={metaPercentStr}
                              onChange={(e) => setMetaPercentStr(e.target.value)}
                              placeholder="Ex.: 3"
                              style={{ padding: '6px 10px', paddingLeft: tipoValor === 'monetario' ? 44 : 10, paddingRight: 36, border: '1px solid #e5e7eb', borderRadius: 8, width: '100%' }}
                            />
                            {tipoValor === 'porcentagem' && <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }}>%</span>}
                          </div>

                          <div style={{ position: 'relative' }}>
                            {tipoValor === 'monetario' && <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }}>R$</span>}
                            <input type="text" value={meta2Str} onChange={(e) => setMeta2Str(e.target.value)} placeholder="Meta 2 (opcional)" style={{ padding: '6px 10px', paddingLeft: tipoValor === 'monetario' ? 44 : 10, paddingRight: 36, border: '1px solid #e5e7eb', borderRadius: 8, width: '100%' }} />
                            {tipoValor === 'porcentagem' && <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }}>%</span>}
                          </div>

                          <div style={{ position: 'relative' }}>
                            {tipoValor === 'monetario' && <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }}>R$</span>}
                            <input type="text" value={meta3Str} onChange={(e) => setMeta3Str(e.target.value)} placeholder="Meta 3 (opcional)" style={{ padding: '6px 10px', paddingLeft: tipoValor === 'monetario' ? 44 : 10, paddingRight: 36, border: '1px solid #e5e7eb', borderRadius: 8, width: '100%' }} />
                            {tipoValor === 'porcentagem' && <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }}>%</span>}
                          </div>
                        </div>

                        
                        <div style={{ fontSize: 11, color: '#6b7280', gridColumn: '1 / -1', marginTop: 6 }}>
                          Indicadores <strong>decrescentes</strong> — como funcionam: nesses indicadores, valores menores indicam melhor desempenho (ex.: taxa de erro, tempo). Defina as metas como percentuais onde <strong>Meta 1</strong> é o limite para receber 100% do valor a receber; <strong>Meta 2</strong> e <strong>Meta 3</strong> são limites progressivamente piores.
                          Exemplo prático: Meta1 = <strong>3%</strong>, Meta2 = <strong>5%</strong>, Meta3 = <strong>7%</strong>.
                          - Se o valor real for &le; 3% → recebe 100% do valor a receber.
                          - Se o valor real estiver &gt; 3% e &le; 5% → recebe o valor configurado para a segunda faixa.
                          - Se estiver &gt; 5% e &le; 7% → recebe o valor da terceira faixa.
                          - Se for maior que a última meta → não recebe.
                          Dica: insira as metas em ordem crescente de percentual (ex.: 3, 5, 7). Deixe Meta 2 / Meta 3 em branco caso não queira faixas adicionais.
                        </div>
                      </div>
                    )}

                    {tipo === 'tempo' && (
                      <div style={{ display: 'grid', gap: 4 }}>
                        <label style={{ fontSize: 12, color: '#374151' }}>Meta de tempo</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <input type="number" min={0} value={hoursStr} onChange={(e) => setHoursStr(e.target.value)} placeholder="Horas" style={{ padding: '6px 10px', border: '1px solid #e5e7eb', borderRadius: 8, width: 100 }} />
                          <span>h</span>
                          <input type="number" min={0} max={59} value={minutesStr} onChange={(e) => setMinutesStr(e.target.value)} placeholder="Minutos" style={{ padding: '6px 10px', border: '1px solid #e5e7eb', borderRadius: 8, width: 100 }} />
                          <span>m</span>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
                          <div>
                            <label style={{ fontSize: 12, color: '#374151' }}>Meta 2 (hh:mm) <span style={{ fontSize: 11, color: '#6b7280' }}>(opcional)</span></label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <input type="number" min={0} value={meta2HoursStr} onChange={(e) => setMeta2HoursStr(e.target.value)} placeholder="Horas" style={{ padding: '6px 10px', border: '1px solid #e5e7eb', borderRadius: 8, width: 100 }} />
                              <span>h</span>
                              <input type="number" min={0} max={59} value={meta2MinutesStr} onChange={(e) => setMeta2MinutesStr(e.target.value)} placeholder="Minutos" style={{ padding: '6px 10px', border: '1px solid #e5e7eb', borderRadius: 8, width: 100 }} />
                              <span>m</span>
                            </div>
                          </div>
                          <div>
                            <label style={{ fontSize: 12, color: '#374151' }}>Meta 3 (hh:mm) <span style={{ fontSize: 11, color: '#6b7280' }}>(opcional)</span></label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <input type="number" min={0} value={meta3HoursStr} onChange={(e) => setMeta3HoursStr(e.target.value)} placeholder="Horas" style={{ padding: '6px 10px', border: '1px solid #e5e7eb', borderRadius: 8, width: 100 }} />
                              <span>h</span>
                              <input type="number" min={0} max={59} value={meta3MinutesStr} onChange={(e) => setMeta3MinutesStr(e.target.value)} placeholder="Minutos" style={{ padding: '6px 10px', border: '1px solid #e5e7eb', borderRadius: 8, width: 100 }} />
                              <span>m</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {error && <div style={{ color: '#b91c1c' }}>{error}</div>}
                    {message && <div style={{ color: '#065f46' }}>{message}</div>}

                    <div>
                      <button type="submit" className={styles.addButton} disabled={submitting} style={{ padding: '8px 16px' }}>
                        {submitting ? 'Salvando...' : 'Criar indicador'}
                      </button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>

              <Dialog>
                <DialogTrigger asChild>
                  <button type="button" className={styles.addButton} style={{ padding: '8px 12px' }}>Adicionar REAL</button>
                </DialogTrigger>
                <DialogContent className={styles.modalContent}>
                  <DialogHeader>
                    <DialogTitle className={styles.modalTitle}>Importar valores reais</DialogTitle>
                    <DialogDescription className={styles.modalDescription}>Informe o ano, selecione o indicador e envie o arquivo (12 linhas = jan..dez). Sem cabeçalho.</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={onSubmitReal} className={styles.modalBody} style={{ display: 'grid', gap: 10 }}>
                    <div style={{ display: 'grid', gap: 4 }}>
                      <label style={{ fontSize: 12, color: '#374151' }}>Ano</label>
                      <input type="number" min={2000} max={2100} value={realAnoStr} onChange={(e) => setRealAnoStr(e.target.value)} style={{ padding: '6px 10px', border: '1px solid #e5e7eb', borderRadius: 8, maxWidth: 140 }} />
                    </div>
                    <div style={{ display: 'grid', gap: 4 }}>
                      <label style={{ fontSize: 12, color: '#374151' }}>Formato esperado</label>
                      <div style={{ fontSize: 12, color: '#6b7280' }}>Arquivo em formato largo (linha por mês) com cabeçalho: <code style={{ fontFamily: 'monospace' }}>meses;anos;indicador1;indicador2;...</code>. Meses devem ser nomes (JANEIRO..DEZEMBRO) ou números 1-12. O backend substituirá valores existentes para o mesmo ano/mês.</div>
                    </div>
                    <div style={{ display: 'grid', gap: 6 }}>
                      <label style={{ fontSize: 12, fontWeight: 600, color: '#374151' }}>Arquivo (CSV ou XLSX)</label>
                      {/* Hidden native input for better styling control */}
                      <input
                        id="realFileInput"
                        type="file"
                        accept=".csv, .xlsx"
                        onChange={(e) => setRealFile(e.target.files && e.target.files[0] ? e.target.files[0] : null)}
                        style={{ display: 'none' }}
                      />
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => document.getElementById('realFileInput')?.click()}
                          className={styles.addButton}
                          style={{ padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 6 }}
                        >
                          📁 Escolher arquivo
                        </button>
                        <span style={{ fontSize: 11, color: '#6b7280', maxWidth: 260, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {realFile ? realFile.name : 'Nenhum arquivo selecionado'}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: '#6b7280', marginTop: -2 }}>
                        Aceita .csv ou .xlsx (12 linhas = jan..dez)
                      </div>
                      <div style={{ marginTop: 8 }}>
                        <button type="button" onClick={async () => {
                          try {
                            const r = await fetch(`${BACKEND}/api/indicadores/real/template`, { credentials: 'include' })
                            if (!r.ok) throw new Error('Não foi possível baixar o template')
                            const blob = await r.blob()
                            const url = URL.createObjectURL(blob)
                            const a = document.createElement('a')
                            a.href = url
                            a.download = 'template_indicadores_real.csv'
                            document.body.appendChild(a)
                            a.click()
                            a.remove()
                            URL.revokeObjectURL(url)
                          } catch (err) {
                            setRealError((err instanceof Error) ? err.message : String(err))
                          }
                        }} className={styles.addButton} style={{ padding: '6px 10px', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                          <Download size={14} /> Baixar template CSV (exemplo)
                        </button>
                        <div style={{ marginTop: 8, fontSize: 11, color: '#6b7280' }}>O arquivo de exemplo contém as colunas <code style={{ fontFamily: 'monospace' }}>meses;anos;[todos os códigos de indicador]</code> com 12 linhas (Janeiro..Dezembro).</div>
                      </div>
                    </div>
                    {realError && <div style={{ color: '#b91c1c', fontSize: 13 }}>{realError}</div>}
                    {realMessage && <div style={{ color: '#065f46', fontSize: 13 }}>✅ {realMessage}</div>}
                    <div>
                      <button
                        type="submit"
                        className={styles.addButton}
                        disabled={realSubmitting}
                        style={{ padding: '8px 16px' }}
                      >
                        {realSubmitting ? 'Importando...' : 'Importar reais'}
                      </button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>

            </div>
          </div>
          <div style={{ padding: 12 }}>
            <p style={{ margin: 0, fontSize: 13, color: '#6b7280' }}>Gerencie indicadores: crie novos indicadores ou importe valores reais para um indicador existente.</p>
          </div>
        </div>
        <div className={styles.sectionCard}>
          <Dialog>
            <div className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>Ações Administrativas</h3>
              <div>
                <DialogTrigger asChild>
                  <button type="button" className={styles.addButton} style={{ padding: '8px 16px' }}>Gerenciar usuários</button>
                </DialogTrigger>
              </div>
            </div>
            <div style={{ padding: 12 }}>
              <p style={{ margin: 0, fontSize: 13, color: '#6b7280' }}>Gerencie usuários: importe um arquivo CSV/XLSX ou crie um usuário único.</p>
            </div>

            <DialogContent className={styles.modalContent}>
              <DialogHeader>
                <DialogTitle className={styles.modalTitle}>Ações Administrativas</DialogTitle>
                <DialogDescription className={styles.modalDescription}>Escolha um modo e execute a operação desejada.</DialogDescription>
              </DialogHeader>

              <div className={styles.modalBody} style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setAdminMode('single')}
                    className={`${styles.toggleBtn} ${adminMode === 'single' ? styles.toggleBtnActive : ''}`}
                  >
                    Adicionar usuário
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminMode('batch')}
                    className={`${styles.toggleBtn} ${adminMode === 'batch' ? styles.toggleBtnActive : ''}`}
                  >
                    Importar em lote
                  </button>
                </div>

                {adminMode === 'single' ? (
                  <form onSubmit={onSubmitUsuario} style={{ display: 'grid', gap: 10 }}>
                    <div style={{ display: 'grid', gap: 4 }}>
                      <label style={{ fontSize: 12, color: '#374151' }}>Nome</label>
                      <input value={usuarioNome} onChange={(e) => setUsuarioNome(e.target.value)} placeholder="Nome completo" style={{ padding: '6px 10px', border: '1px solid #e5e7eb', borderRadius: 8 }} />
                    </div>
                    <div style={{ display: 'grid', gap: 4 }}>
                      <label style={{ fontSize: 12, color: '#374151' }}>CPF</label>
                      <input value={usuarioCpf} onChange={(e) => setUsuarioCpf(e.target.value)} placeholder="Somente números" style={{ padding: '6px 10px', border: '1px solid #e5e7eb', borderRadius: 8 }} />
                    </div>
                    <div style={{ display: 'grid', gap: 4 }}>
                      <label style={{ fontSize: 12, color: '#374151' }}>Senha (opcional)</label>
                      <input value={usuarioSenha} onChange={(e) => setUsuarioSenha(e.target.value)} placeholder="Deixe vazio para gerar" style={{ padding: '6px 10px', border: '1px solid #e5e7eb', borderRadius: 8 }} />
                      <div style={{ fontSize: 12, color: '#6b7280' }}>
                        Se deixar vazio, uma senha será gerada automaticamente no formato: <strong>primeiros 4 dígitos do CPF (com zeros à esquerda) + '@gd'</strong>. Ex.: <code style={{ fontFamily: 'monospace' }}>0291@gd</code>.
                        Guarde essa senha — o sistema não mostrará novamente.
                      </div>
                    </div>
                    <div style={{ display: 'grid', gap: 4 }}>
                      <label style={{ fontSize: 12, color: '#374151' }}>Setor</label>
                      <select value={usuarioSetor} onChange={(e) => setUsuarioSetor(e.target.value)} style={{ padding: '6px 10px', border: '1px solid #e5e7eb', borderRadius: 8, maxWidth: 320 }}>
                        <option value="">Selecione ou digite um setor</option>
                        {setores.map((s) => (
                          <option key={s.id} value={s.nome}>{s.nome}</option>
                        ))}
                      </select>
                    </div>
                    {usuarioError && <div style={{ color: '#b91c1c' }}>{usuarioError}</div>}
                    {usuarioMessage && <div style={{ color: '#065f46' }}>{usuarioMessage}</div>}
                    <div>
                      <button type="submit" className={styles.addButton} disabled={usuarioSubmitting} style={{ padding: '8px 16px' }}>
                        {usuarioSubmitting ? 'Salvando...' : 'Criar usuário'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div style={{ paddingTop: 4, display: 'grid', gap: 10 }}>
                    <div style={{ background: '#f8fafc', border: '1px solid #e6eef6', padding: 12, borderRadius: 8 }}>
                      <strong>Como importar (CSV ou XLSX)</strong>
                      <div style={{ fontSize: 13, color: '#374151', marginTop: 6 }}>
                        O arquivo deve conter uma linha por usuário. Colunas esperadas (recomendado usar cabeçalho):
                        <ul style={{ margin: '6px 0 0 18px' }}>
                          <li><strong>nome</strong> — nome completo</li>
                          <li><strong>cpf</strong> — apenas dígitos, usado para deduplicar (obrigatório)</li>
                          <li><strong>setor</strong> — nome do setor (será criado se não existir)</li>
                          <li><strong>senha</strong> — opcional; se ausente, será gerada automaticamente como: primeiros 4 dígitos do CPF (com zeros à esquerda) + <code style={{ fontFamily: 'monospace' }}>'@gd'</code>. Ex.: <code style={{ fontFamily: 'monospace' }}>0291@gd</code></li>
                        </ul>
                        Aceitamos CSV (vírgula separador) ou XLSX. Se for CSV, prefira UTF-8; também aceitamos ISO-8859-1. Não inclua formatação nas células (apenas valores).
                      </div>
                      <div style={{ marginTop: 8, display: 'flex', gap: 8, alignItems: 'center' }}>
                        <button type="button" onClick={downloadUsersTemplateCsv} className={styles.addButton} style={{ padding: '6px 10px' }}>
                          <Download size={14} /> Baixar template CSV (exemplo)
                        </button>
                        <span style={{ fontSize: 12, color: '#6b7280' }}>Exemplo abaixo:</span>
                      </div>
                      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8, fontSize: 13 }}>
                        <thead>
                          <tr style={{ background: '#f1f5f9' }}>
                            <th style={{ textAlign: 'left', padding: '8px 10px', border: '1px solid #e6eef6' }}>nome</th>
                            <th style={{ textAlign: 'left', padding: '8px 10px', border: '1px solid #e6eef6' }}>cpf</th>
                            <th style={{ textAlign: 'left', padding: '8px 10px', border: '1px solid #e6eef6' }}>setor</th>
                            <th style={{ textAlign: 'left', padding: '8px 10px', border: '1px solid #e6eef6' }}>senha</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td style={{ padding: '8px 10px', border: '1px solid #e6eef6' }}>João Silva</td>
                            <td style={{ padding: '8px 10px', border: '1px solid #e6eef6', fontFamily: 'monospace' }}>12345678901</td>
                            <td style={{ padding: '8px 10px', border: '1px solid #e6eef6' }}>Operações</td>
                            <td style={{ padding: '8px 10px', border: '1px solid #e6eef6' }}>senha123</td>
                          </tr>
                          <tr>
                            <td style={{ padding: '8px 10px', border: '1px solid #e6eef6' }}>Maria Souza</td>
                            <td style={{ padding: '8px 10px', border: '1px solid #e6eef6', fontFamily: 'monospace' }}>10987654321</td>
                            <td style={{ padding: '8px 10px', border: '1px solid #e6eef6' }}>Comercial</td>
                            <td style={{ padding: '8px 10px', border: '1px solid #e6eef6' }}></td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                    <div>
                      <ImportUsersPage compact />
                    </div>
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>
          {/* Audit viewer removed as requested */}
        </div>

        {/* duplicate REAL upload card removed — actions moved into the Indicadores section above */}
      </div>
    </div>
  )
}


