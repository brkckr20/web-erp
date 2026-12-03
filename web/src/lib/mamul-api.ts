'use client'

import { api } from './api'

export interface MamulVaryantDto {
  renkId: number
  bedenId: number
  fiyat?: number | null
  barkod?: string | null
}

export interface KaydetMamulDto {
  id?: number
  kod?: string
  ad: string
  kategori?: string | null
  sezon?: string | null
  markaId?: number | null
  kdvGenel?: string | null
  kampanyaGrubu?: string | null
  aciklama?: string | null
  varyantlar: MamulVaryantDto[]
}

export interface MamulVaryant {
  malzemeId: number
  kod: string
  ad: string
  renk: string | null
  renkId: number | null
  ebat: string | null
  bedenId: number | null
  barkod: string | null
  kullanimda: boolean
  fiyat: string | null
  dovizCinsi: string
}

export interface MamulDetay {
  id: number
  kod: string
  ad: string
  kategori: string | null
  sezon: string | null
  markaId: number | null
  kdvGenel: string | null
  kampanyaGrubu: string | null
  aciklama: string | null
  kullanimda: boolean
  varyantlar: MamulVaryant[]
}

export interface MamulListeSatiri {
  id: number
  kod: string
  ad: string
  kategori: string | null
  sezon: string | null
  markaId: number | null
  markaAdi: string | null
  kdvGenel: string | null
  kampanyaGrubu: string | null
  kullanimda: boolean
  varyantSayisi: number
}

export const mamulApi = {
  list: (q?: string) => api.get<MamulListeSatiri[]>(q ? `/mamul?q=${encodeURIComponent(q)}` : '/mamul'),
  onerilenKod: () => api.get<{ kod: string }>('/mamul/onerilen-kod'),
  detay: (id: number) => api.get<MamulDetay>(`/mamul/${id}`),
  kaydet: (dto: KaydetMamulDto) => api.post<MamulDetay>('/mamul', dto),
  pasifeAl: (id: number) => api.delete<{ ok: boolean; mesaj: string }>(`/mamul/${id}`),
}
