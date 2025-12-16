export type AdminLogPayload = {
  action: string
  details?: Record<string, unknown> | null
}

export async function logAdminEvent(backendBaseUrl: string, action: string, details?: Record<string, unknown> | null) {
  try {
    await fetch(`${backendBaseUrl}/api/admin-logs`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, details: details || null } as AdminLogPayload),
    })
  } catch (err) {
    // Swallow errors to avoid impacting UX; optionally log in dev
    if (import.meta?.env?.DEV) {
      console.warn('[monitor] failed to send admin log', err)
    }
  }
}
