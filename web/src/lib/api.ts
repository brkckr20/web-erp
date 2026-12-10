'use client'

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

function getToken(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem('token') || sessionStorage.getItem('token')
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  const isFormData = options?.body instanceof FormData
  if (!isFormData) {
    headers['Content-Type'] = 'application/json'
  }
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { ...headers, ...options?.headers as Record<string, string> },
    ...options,
  })
  if (!res.ok) {
    if (res.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token')
        localStorage.removeItem('kullanici')
        sessionStorage.removeItem('token')
        sessionStorage.removeItem('kullanici')
        window.location.reload()
      }
    }
    if (res.status === 403) {
      // API guard'ı tüm redlerde aynı metni döndürsün diye gövde yok sayılır.
      throw new Error('Bu işlem için yetkiniz yok.')
    }
    const body = await res.text()
    let msg = body || `HTTP ${res.status}`
    try {
      const j = JSON.parse(body)
      if (typeof j?.message === 'string') msg = j.message
      else if (Array.isArray(j?.message)) msg = j.message.join(', ')
    } catch {}
    throw new Error(msg)
  }
  return res.json()
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body == null ? undefined : JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) => request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) => request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  upload: <T>(path: string, formData: FormData) => {
    const headers: Record<string, string> = {}
    const token = getToken()
    if (token) headers['Authorization'] = `Bearer ${token}`
    return request<T>(path, { method: 'POST', body: formData, headers })
  },
}
