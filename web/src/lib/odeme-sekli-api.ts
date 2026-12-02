'use client'

import { api } from './api'

export interface OdemeSekli {
  id: number
  kod: string
  ad: string
  erisimKodu: string | null
  ozelKod: string | null
  hesapKodu: string | null
  kasaTipi: boolean
  sira: number
  kullanimda: boolean
  aciklama: string | null
}

export interface OdemeSekliFormData {
  kod: string
  ad: string
  erisimKodu?: string | null
  ozelKod?: string | null
  hesapKodu?: string | null
  kasaTipi?: boolean
  sira?: number
  kullanimda?: boolean
  aciklama?: string | null
}

export const odemeSekliApi = {
  list: (kullanimda?: boolean) =>
    api.get<OdemeSekli[]>(`/odeme-sekli${kullanimda === undefined ? '' : `?kullanimda=${kullanimda}`}`),
  getById: (id: number) => api.get<OdemeSekli>(`/odeme-sekli/${id}`),
  getByKod: (kod: string) => api.get<OdemeSekli>(`/odeme-sekli/by-kod/${encodeURIComponent(kod)}`),
  create: (data: OdemeSekliFormData) => api.post<OdemeSekli>('/odeme-sekli', data),
  update: (id: number, data: OdemeSekliFormData) => api.put<OdemeSekli>(`/odeme-sekli/${id}`, data),
  remove: (id: number) => api.delete(`/odeme-sekli/${id}`),
}
