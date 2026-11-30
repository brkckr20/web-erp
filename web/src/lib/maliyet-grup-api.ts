'use client'

import { api } from './api'

export interface MaliyetGrup {
  id: number
  kod: string
  ad: string
  tur: string
  kullanimda: boolean
  createdAt: string
  updatedAt: string
}

export type MaliyetGrupFormData = Omit<MaliyetGrup, 'id' | 'createdAt' | 'updatedAt'>

export const MALIYET_GRUP_TURLERI = [
  { value: 'iplik', label: 'İplik' },
  { value: 'aksesuar', label: 'Aksesuar' },
  { value: 'kumas', label: 'Kumaş' },
  { value: 'iscilik', label: 'İşçilik' },
  { value: 'genel_gider', label: 'Genel Gider' },
  { value: 'diger', label: 'Diğer' },
]

export const maliyetGrupTurAdi = (tur?: string | null) =>
  MALIYET_GRUP_TURLERI.find((t) => t.value === tur)?.label ?? ''

export const maliyetGrupApi = {
  list: (tur?: string | string[]) => {
    const value = Array.isArray(tur) ? tur.join(',') : tur
    return api.get<MaliyetGrup[]>(value ? `/maliyet-grup?tur=${encodeURIComponent(value)}` : '/maliyet-grup')
  },
  get: (id: number) => api.get<MaliyetGrup>(`/maliyet-grup/${id}`),
  getByKod: (kod: string) => api.get<MaliyetGrup>(`/maliyet-grup/kod/${encodeURIComponent(kod)}`),
  create: (data: MaliyetGrupFormData) => api.post<MaliyetGrup>('/maliyet-grup', data),
  update: (id: number, data: Partial<MaliyetGrupFormData>) => api.put<MaliyetGrup>(`/maliyet-grup/${id}`, data),
  delete: (id: number) => api.delete<void>(`/maliyet-grup/${id}`),
}
