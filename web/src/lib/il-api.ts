'use client'

import { api } from './api'

export interface Il {
  id: number
  ulkeId: number
  plaka: number | null
  ad: string
  kullanimda: boolean
  ulke?: { id: number; ad: string; kod: string }
}

export interface Ilce {
  id: number
  ilId: number
  ad: string
  kullanimda: boolean
  il?: { id: number; ad: string; ulke?: { ad: string; kod: string } }
}

export const ilApi = {
  list: (kullanimda?: boolean, ulkeId?: number) => {
    const params: string[] = []
    if (kullanimda !== undefined) params.push(`kullanimda=${kullanimda}`)
    if (ulkeId !== undefined) params.push(`ulkeId=${ulkeId}`)
    return api.get<Il[]>(`/il${params.length ? `?${params.join('&')}` : ''}`)
  },
  create: (data: { ulkeId: number; ad: string; plaka?: number | null; kullanimda?: boolean }) => api.post<Il>('/il', data),
  update: (id: number, data: { ulkeId?: number; ad?: string; plaka?: number | null; kullanimda?: boolean }) => api.put<Il>(`/il/${id}`, data),
  remove: (id: number) => api.delete<void>(`/il/${id}`),
}

export const ilceApi = {
  list: (ilId?: number, kullanimda?: boolean) => {
    const params: string[] = []
    if (ilId !== undefined) params.push(`ilId=${ilId}`)
    if (kullanimda !== undefined) params.push(`kullanimda=${kullanimda}`)
    return api.get<Ilce[]>(`/ilce${params.length ? `?${params.join('&')}` : ''}`)
  },
  create: (data: { ilId: number; ad: string; kullanimda?: boolean }) => api.post<Ilce>('/ilce', data),
  update: (id: number, data: { ilId?: number; ad?: string; kullanimda?: boolean }) => api.put<Ilce>(`/ilce/${id}`, data),
  remove: (id: number) => api.delete<void>(`/ilce/${id}`),
}
