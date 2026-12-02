'use client'

import { api } from './api'

export interface PosAyar {
  kasaKodu: string | null
  kasa: { id: number; kod: string; ad: string; muhasebeHesapKodu: string | null } | null
  varsayilanCari: string | null
  cari: { id: number; kod: string; ad: string } | null
}

export interface PosUrun {
  id: number
  kod: string
  ad: string
  barkod: string | null
  pluKodu: string | null
  hesapBirimi: string | null
  fiyat: number | null
  doviz: string
}

export interface PosTarihceSatiri {
  id: number
  irsaliyeNo: string | null
  irsaliyeTarihi: string
  kalemSayisi: number
  toplam: number
}

export interface PosSatisSonuc {
  irsaliyeId: number
  irsaliyeNo: string
  toplam: number
  fisId: number
}

export interface PosSatisPayload {
  cariHesapKodu?: string | null
  kalemler: { malzemeId: number; miktar: number; birimFiyat?: number | null }[]
  odemeler: { odemeSekliId: number; tutar: number }[]
  aciklama?: string | null
}

export const posApi = {
  ayarlar: () => api.get<PosAyar>('/pos/ayarlar'),
  barkodAra: (kod: string) => api.get<PosUrun>(`/pos/barkod/${encodeURIComponent(kod)}`),
  tarihce: (cariId: number) => api.get<PosTarihceSatiri[]>(`/pos/tarihce/${cariId}`),
  satis: (payload: PosSatisPayload) => api.post<PosSatisSonuc>('/pos/satis', payload),
}
