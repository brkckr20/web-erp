'use client'

import { api } from './api'

export interface Islem {
  id: number
  kod: string
  ad: string
  birim: string | null
  sira: number
  aktif: boolean
  /** 1 = genel, 2 = boyahane prosesi (Proses Tanımları). */
  tip: number
  /** Varsayılan proses: 202/134 Prosesler modalında boş satıra seçili gelir. */
  varsayilan?: boolean
  /** Alınan hizmet kartı (Malzeme.tip=6); doluysa işlem hizmet operasyonudur. */
  hizmetMalzemeId?: number | null
  hizmetMalzeme?: { id: number; kod: string; ad: string } | null
}
export interface CreateIslem {
  kod?: string
  ad: string
  birim?: string | null
  sira?: number
  aktif?: boolean
  tip?: number
  varsayilan?: boolean
  hizmetMalzemeId?: number | null
}

// Kart ekranlarında kullanılan ad.
export type IslemKarti = Islem

export const islemApi = {
  list: (tip?: number | null) =>
    api.get<Islem[]>(tip ? `/islem?tip=${tip}` : '/islem'),
  get: (id: number) => api.get<Islem>(`/islem/${id}`),
  create: (data: CreateIslem) => api.post<Islem>('/islem', data),
  update: (id: number, data: Partial<CreateIslem>) => api.put<Islem>(`/islem/${id}`, data),
  remove: (id: number) => api.delete<void>(`/islem/${id}`),
}
