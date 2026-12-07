'use client'

import { api } from './api'

export interface PosTerminal {
  id: number
  kod: string
  ad: string
  depoId: number | null
  kasaKodu: string | null
  varsayilanCari: string | null
  aktif: boolean
  sira: number
  depo?: { id: number; kod: string; ad: string } | null
}

export interface PosTerminalKayit {
  kod?: string
  ad: string
  depoId?: number | null
  kasaKodu?: string | null
  varsayilanCari?: string | null
  aktif?: boolean
  sira?: number
}

export interface PosAyar {
  kasaKodu: string | null
  kasa: { id: number; kod: string; ad: string; muhasebeHesapKodu: string | null } | null
  varsayilanCari: string | null
  cari: { id: number; kod: string; ad: string } | null
  terminal: { id: number; kod: string; ad: string } | null
  depoId: number | null
  depo: { id: number; kod: string; ad: string } | null
}

export interface PosUrun {
  id: number
  kod: string
  ad: string
  barkod: string | null
  pluKodu: string | null
  hesapBirimi: string | null
  kampanyaGrubu?: string | null
  renk: string | null
  renkId?: number | null
  renkHex: string | null
  ebat: string | null
  kategori: string | null
  sezon: string | null
  ozelKod: string | null
  mamul: { kod: string; ad: string } | null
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
  kalemler: { malzemeId: number; miktar: number; birimFiyat?: number | null; iskontoTutari?: number | null; renkId?: number | null; beden?: string | null }[]
  odemeler: { odemeSekliId: number; tutar: number }[]
  aciklama?: string | null
  terminalId?: number | null
}

export const posApi = {
  ayarlar: (terminalId?: number) => api.get<PosAyar>(`/pos/ayarlar${terminalId ? `?terminalId=${terminalId}` : ''}`),
  barkodAra: (kod: string) => api.get<PosUrun>(`/pos/barkod/${encodeURIComponent(kod)}`),
  tarihce: (cariId: number) => api.get<PosTarihceSatiri[]>(`/pos/tarihce/${cariId}`),
  satis: (payload: PosSatisPayload) => api.post<PosSatisSonuc>('/pos/satis', payload),
  terminaller: (aktifMi = false) => api.get<PosTerminal[]>(`/pos/terminaller${aktifMi ? '?aktif=1' : ''}`),
  terminalKaydet: (dto: PosTerminalKayit, id?: number) =>
    id ? api.put<PosTerminal>(`/pos/terminal/${id}`, dto) : api.post<PosTerminal>('/pos/terminal', dto),
  terminalSil: (id: number) => api.delete<{ ok: boolean; mesaj: string }>(`/pos/terminal/${id}`),
}
