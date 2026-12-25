'use client'

import { api } from './api'

export interface Ulke {
  id: number
  kod: string
  ad: string
  dili: string | null
  telefonKodu: string | null
  abUyesi: boolean
  kullanimda: boolean
}

export const ulkeApi = {
  list: (kullanimda?: boolean) =>
    api.get<Ulke[]>(`/ulke${kullanimda === undefined ? '' : `?kullanimda=${kullanimda}`}`),
  create: (data: { kod: string; ad: string; dili?: string | null; telefonKodu?: string | null; abUyesi?: boolean; kullanimda?: boolean }) =>
    api.post<Ulke>('/ulke', data),
  update: (id: number, data: { kod?: string; ad?: string; dili?: string | null; telefonKodu?: string | null; abUyesi?: boolean; kullanimda?: boolean }) =>
    api.put<Ulke>(`/ulke/${id}`, data),
  remove: (id: number) => api.delete<void>(`/ulke/${id}`),
}
