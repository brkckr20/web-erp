'use client'

import { api } from './api'

export interface Il {
  id: number
  ad: string
  kullanimda: boolean
}

export interface Ilce {
  id: number
  ilId: number
  ad: string
  kullanimda: boolean
  il?: { id: number; ad: string }
}

export const ilApi = {
  list: (kullanimda?: boolean) =>
    api.get<Il[]>(`/il${kullanimda === undefined ? '' : `?kullanimda=${kullanimda}`}`),
  create: (data: { id: number; ad: string; kullanimda?: boolean }) => api.post<Il>('/il', data),
  update: (id: number, data: { ad?: string; kullanimda?: boolean }) => api.put<Il>(`/il/${id}`, data),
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
