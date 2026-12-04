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
  renkSira?: number[]
  bedenSira?: number[]
}

export interface MamulVaryant {
  id: number
  kod: string
  ad: string
  renk: string | null
  renkId: number | null
  renkHex?: string | null
  ebat: string | null
  beden?: string | null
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
  varyantSira?: { renkler?: number[]; bedenler?: number[] } | null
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
  barkodUret: (onek: string, adet: number) =>
    api.get<{ barkodlar: string[]; baslangic: number }>(`/mamul/barkod-uret?onek=${encodeURIComponent(onek)}&adet=${adet}`),
  pasifeAl: (id: number) => api.delete<{ ok: boolean; mesaj: string }>(`/mamul/${id}`),
  sil: (id: number) => api.delete<{ ok: boolean; kod: string; mesaj: string }>(`/mamul/${id}/fiziksel`),
}
