'use client'

import { api } from './api'

export interface KesimGonderimIslem {
  islemKod: string
  islemAd: string
}

export interface Kesim {
  id: number
  siparisNo: string
  modelKod: string
  modelAd: string | null
  renkAd: string
  beden: string
  planlananMiktar: number
  kesilenMiktar: number
  fireMiktar: number
  kumasAd: string | null
  kumasRenk: string | null
  gerekliMiktar: number
  brutMiktar: number
  kumasMiktar: number
  birimTuketim: number
  beklenenAdet: number
  kalanMT: number
  fireOrani: number
  iadeTalep: boolean
  tarih: string
  durum: string
  kaynakFisId: number | null
  kaynakFisNo: string | null
  kaynakKalemId: number | null
  manuelFire: boolean
  cariHesapId: number | null
  cariKod?: string | null
  cariAd?: string | null
  gonderimIslemleri?: KesimGonderimIslem[]
  createdAt: string
  updatedAt: string
}

export type KesimForm = Omit<Kesim, 'id' | 'createdAt' | 'updatedAt' | 'gonderimIslemleri'>

export interface KesimIslemKalite {
  kalite: string
  miktar: number
}

export interface KesimIslemSatir {
  kesimId: number
  operasyonKod: string
  kaliteler: KesimIslemKalite[]
}

export interface KesimIslemPayload {
  cariKod: string
  cariAd?: string | null
  tarih?: string
  aciklama?: string | null
  kayitYapan?: string | null
  olusturanKullanici?: number | null
  satirlar: KesimIslemSatir[]
}

export const kesimApi = {
  list: (siparisNo?: string) =>
    api.get<Kesim[]>(`/kesim${siparisNo ? `?siparisNo=${encodeURIComponent(siparisNo)}` : ''}`),
  get: (id: number) => api.get<Kesim>(`/kesim/${id}`),
  create: (data: KesimForm) => api.post<Kesim>('/kesim', data),
  topluOlustur: (kayitlar: KesimForm[]) => api.post<Kesim[]>('/kesim/toplu', { kayitlar }),
  islemleriGonder: (data: KesimIslemPayload) => api.post<{ olusturulan: number }>('/kesim/islemler', data),
  update: (id: number, data: KesimForm) => api.put<Kesim>(`/kesim/${id}`, data),
  remove: (id: number) => api.delete<void>(`/kesim/${id}`),
}
