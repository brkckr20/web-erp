import { api } from './api'

export interface Susleme {
  id: number
  kod: string
  ad: string
  musteriCariId: number | null
  musteriCari?: { id: number; kod: string; ad: string } | null
  maliyetGrupKodu: string | null
  maliyetGrup?: { kod: string; ad: string } | null
  vurusSayisi4mm: number | null
  vurusSayisi: number | null
  hedefVurusSayisi: number | null
  birimFiyat: number | null
  dovizCinsi: string | null
  kesimFiyat: number | null
  aplika1: string | null
  aplika2: string | null
  aplika3: string | null
  aplika4: string | null
  aplika5: string | null
  aplika6: string | null
  aplika7: string | null
  aplika8: string | null
  aplika9: string | null
  aplika10: string | null
  aciklama: string | null
  kullanimda: boolean
  createdAt: string
  updatedAt: string
}

export type CreateSusleme = Omit<Susleme, 'id' | 'musteriCari' | 'createdAt' | 'updatedAt'>
export type UpdateSusleme = Partial<CreateSusleme>

export const suslemeApi = {
  list: (q?: string) => api.get<Susleme[]>(`/susleme${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  get: (id: number) => api.get<Susleme>(`/susleme/${id}`),
  create: (dto: CreateSusleme) => api.post<Susleme>('/susleme', dto),
  update: (id: number, dto: UpdateSusleme) => api.put<Susleme>(`/susleme/${id}`, dto),
  remove: (id: number) => api.delete<void>(`/susleme/${id}`),
}
