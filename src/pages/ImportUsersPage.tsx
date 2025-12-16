import React, { useEffect, useRef, useState } from 'react'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/card'
import { Progress } from '../components/ui/progress'
import { Badge } from '../components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog'

type JobResult = {
  insertedCount?: number
  skippedExisting?: number
}

type JobStatus = {
  id?: string
  status: 'queued' | 'running' | 'done' | 'failed' | 'completed'
  progress?: number
  logs?: string[]
  result?: JobResult
  error?: string
  createdAt?: string
}

import BACKEND from '../lib/backend'

type ImportUsersProps = { compact?: boolean }

export default function ImportUsersPage({ compact = false }: ImportUsersProps) {
  const [file, setFile] = useState<File | null>(null)
  const [jobId, setJobId] = useState<string | null>(null)
  const [status, setStatus] = useState<JobStatus | null>(null)
  const [loading, setLoading] = useState(false)
  const pollingRef = useRef<number | null>(null)
  const [open, setOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    return () => {
      if (pollingRef.current) window.clearInterval(pollingRef.current)
    }
  }, [])

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files && e.target.files[0]
    setFile(f || null)
  }

  const startPolling = (id: string) => {
    setJobId(id)
    setStatus({ status: 'queued' })
    pollingRef.current = window.setInterval(async () => {
      try {
        const res = await fetch(`${BACKEND}/api/jobs/${id}`, { credentials: 'include' })
        if (res.status === 401) {
          if (pollingRef.current) {
            window.clearInterval(pollingRef.current)
            pollingRef.current = null
          }
          localStorage.removeItem('authUser')
          window.location.href = '/login'
          return
        }
        if (!res.ok) throw new Error('Failed to fetch job')
        const json = await res.json()
        setStatus(json.job as JobStatus)
        if (json.job.status === 'done' || json.job.status === 'completed' || json.job.status === 'failed') {
          if (pollingRef.current) {
            window.clearInterval(pollingRef.current)
            pollingRef.current = null
          }
          setLoading(false)
        }
      } catch (err) {
        console.error(err)
      }
    }, 1000)
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) return alert('Selecione um arquivo CSV ou XLSX')
    setLoading(true)
    const fd = new FormData()
    fd.append('file', file)
    try {
      const res = await fetch(`${BACKEND}/api/users/import`, { method: 'POST', body: fd, credentials: 'include' })
      if (res.status === 401) {
        localStorage.removeItem('authUser')
        window.location.href = '/login'
        return
      }
      if (!res.ok) {
        const text = await res.text()
        throw new Error(text || 'Erro no upload')
      }
      const json = await res.json()
      if (json.jobId) {
        startPolling(json.jobId)
      }
      else {
        setLoading(false)
        alert('Resposta inesperada do servidor')
      }
    } catch (err: unknown) {
      setLoading(false)
      const message = err instanceof Error ? err.message : String(err)
      alert('Erro: ' + message)
    }
  }

  const brandPrimaryButtonStyle: React.CSSProperties = {
    background: 'linear-gradient(135deg, #FFD100 0%, #FFC000 100%)',
    color: '#003D7A',
    border: 'none',
    borderRadius: 10,
    padding: '10px 18px',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  }

  const brandOutlineButtonStyle: React.CSSProperties = {
    background: '#ffffff',
    color: '#003D7A',
    border: '1px solid #e5e7eb',
    borderRadius: 10,
    padding: '10px 18px',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  }

  const Form = (
    <form onSubmit={onSubmit} style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <input ref={fileInputRef} type="file" accept=".csv,.xlsx,.xls,text/csv" onChange={onFileChange} style={{ display: 'none' }} />
      <button type="button" onClick={() => fileInputRef.current?.click()} style={brandOutlineButtonStyle}>Escolher arquivo</button>
      <span style={{ color: '#6b7280', fontSize: 13 }}>{file ? file.name : 'Nenhum arquivo selecionado'}</span>
      <button type="submit" disabled={!file || loading} style={{ ...brandPrimaryButtonStyle, opacity: (!file || loading) ? 0.6 : 1 }}>
        {loading ? 'Enviando...' : 'Enviar'}
      </button>
      {(status?.status === 'done' || status?.status === 'completed' || status?.status === 'failed') && (
        <button type="button" onClick={() => { setFile(null); setJobId(null); setStatus(null) }} style={brandOutlineButtonStyle}>Nova importação</button>
      )}
    </form>
  )

  const ProgressBlock = jobId && (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
          <span>Progresso</span>
          <Badge variant={status?.status === 'failed' ? 'destructive' : status?.status === 'done' || status?.status === 'completed' ? 'default' : 'secondary'}>
            {status?.status}
          </Badge>
        </div>
        <div style={{ fontSize: 12, color: '#6b7280' }}>ID: {jobId}</div>
      </div>
      <div style={{ display: 'grid', gap: 8 }}>
        <Progress value={typeof status?.progress === 'number' ? status.progress : 0} />
        <div style={{ display: 'flex', gap: 16 }}>
          <div style={{ fontSize: 12, color: '#6b7280' }}>Inseridos: <strong>{status?.result?.insertedCount ?? 0}</strong></div>
          <div style={{ fontSize: 12, color: '#6b7280' }}>Ignorados: <strong>{status?.result?.skippedExisting ?? 0}</strong></div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <button type="button" style={brandOutlineButtonStyle}>Ver detalhes</button>
            </DialogTrigger>
            <DialogContent style={{ borderTop: '3px solid #003D7A', borderRadius: 12 }}>
              <DialogHeader>
                <DialogTitle>Detalhes da importação</DialogTitle>
                <DialogDescription>Logs e andamento do processamento do arquivo enviado.</DialogDescription>
              </DialogHeader>
              <div style={{ background: '#0b1221', color: '#e5e7eb', padding: 12, borderRadius: 8, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace', fontSize: 13, lineHeight: 1.5, maxHeight: 300, overflow: 'auto' }}>
                {(status?.logs && status.logs.length > 0) ? (
                  <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
                    {status.logs.map((line: string, idx: number) => (
                      <div key={idx}>
                        <span style={{ color: '#9ca3af' }}>{line}</span>
                      </div>
                    ))}
                  </pre>
                ) : (
                  <pre style={{ margin: 0, color: '#9ca3af' }}>Aguardando logs...</pre>
                )}
              </div>
            </DialogContent>
          </Dialog>
        </div>
        {status?.status === 'failed' && status?.error && (
          <div style={{ color: '#b91c1c' }}>Erro: {status.error}</div>
        )}
      </div>
    </div>
  )

  if (compact) {
    return (
      <div style={{ display: 'grid', gap: 12 }}>
        {Form}
        {ProgressBlock}
      </div>
    )
  }

  return (
    <div style={{ padding: 24, display: 'grid', gap: 16, maxWidth: 800, margin: '0 auto' }}>
      <Card>
        <CardHeader>
          <CardTitle>Importar usuários</CardTitle>
        </CardHeader>
        <CardContent>
          {Form}
        </CardContent>
      </Card>

      {jobId && (
        <Card>
          <CardHeader style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <CardTitle style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>Progresso</span>
              <Badge variant={status?.status === 'failed' ? 'destructive' : status?.status === 'done' || status?.status === 'completed' ? 'default' : 'secondary'}>
                {status?.status}
              </Badge>
            </CardTitle>
            <div style={{ fontSize: 12, color: '#6b7280' }}>ID: {jobId}</div>
          </CardHeader>
          <CardContent>
            {/* Reuse same block in non-compact card */}
            {ProgressBlock}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
