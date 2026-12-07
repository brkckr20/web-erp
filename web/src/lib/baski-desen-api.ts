'use client'

import { api } from './api'

export interface BaskiDesen {
  id: number
  kod: string
  ad: string
  kullanimda: boolean
}

export type CreateBaskiDesen = Omit<BaskiDesen, 'id'>
export type UpdateBaskiDesen = Partial<CreateBaskiDesen>

export const baskiDesenApi = {
  list: () => api.get<BaskiDesen[]>('/baski-desen'),
  getById: (id: number) => api.get<BaskiDesen>(`/baski-desen/${id}`),
  create: (dto: CreateBaskiDesen) => api.post<BaskiDesen>('/baski-desen', dto),
  update: (id: number, dto: UpdateBaskiDesen) => api.put<BaskiDesen>(`/baski-desen/${id}`, dto),
  remove: (id: number) => api.delete<void>(`/baski-desen/${id}`),
}
