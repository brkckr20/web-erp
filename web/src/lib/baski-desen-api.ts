'use client'

import { api } from './api'

export interface BaskiDesen {
  id: number
  kod: string
  ad: string
  aciklama?: string | null
  renk?: string | null
  cariKodu?: string | null
  cariAdi?: string | null
  talepTarihi?: string | null
  okeyTarihi?: string | null
  fiyat?: number | string | null
  dovizCinsi?: string | null
  kullanimda: boolean
}

export type CreateBaskiDesen = Omit<BaskiDesen, 'id' | 'cariAdi'>
export type UpdateBaskiDesen = Partial<CreateBaskiDesen>

export const baskiDesenApi = {
  list: () => api.get<BaskiDesen[]>('/baski-desen'),
  getById: (id: number) => api.get<BaskiDesen>(`/baski-desen/${id}`),
  create: (dto: CreateBaskiDesen) => api.post<BaskiDesen>('/baski-desen', dto),
  update: (id: number, dto: UpdateBaskiDesen) => api.put<BaskiDesen>(`/baski-desen/${id}`, dto),
  remove: (id: number) => api.delete<void>(`/baski-desen/${id}`),
}
