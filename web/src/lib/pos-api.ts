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
  /** KDV oranı (malzeme/mamül kartındaki kdvGenel; %20 gibi sayısal değer). */
  kdv?: number | null
}

export interface PosTarihceSatiri {
  id: number
  irsaliyeNo: string | null
  irsaliyeTarihi: string
  kalemSayisi: number
  toplam: number
  iadeToplam?: number
  kalanTutar?: number
  durum?: 'SATIS' | 'KISMI' | 'IPTAL'
  iptalEdildi?: boolean
  iadeIrsaliyeNo?: string | null
}

export interface PosIptalSonuc {
  iadeIrsaliyeId: number
  iadeIrsaliyeNo: string | null
  fisId: number
  iadeToplam?: number
  kalanTutar?: number
  durum?: 'KISMI' | 'IPTAL' | 'SATIS'
}

export interface PosIadeDetayKalem {
  id: number
  malzemeId: number | null
  barkod?: string | null
  kod: string
  ad: string
  renk: string | null
  beden: string | null
  miktar: number
  birimFiyat: number
  iskontoTutari: number
  satirTutari: number
  iadeEdilenMiktar: number
  iadeEdilenTutar: number
  kalanMiktar: number
  kalanTutar: number
}

export interface PosIadeDetay {
  id: number
  irsaliyeNo: string | null
  irsaliyeTarihi: string
  cariHesapId: number | null
  durum: 'SATIS' | 'KISMI' | 'IPTAL'
  toplam: number
  iadeToplam: number
  kalanTutar: number
  kalemler: PosIadeDetayKalem[]
}

export interface PosSatisSonuc {
  irsaliyeId: number
  irsaliyeNo: string
  toplam: number
  fisId: number
}

export interface PosSatisPayload {
  cariHesapKodu?: string | null
  kalemler: { malzemeId: number; miktar: number; birimFiyat?: number | null; iskontoTutari?: number | null; renkId?: number | null; beden?: string | null; barkod?: string | null }[]
  odemeler: { odemeSekliId: number; tutar: number }[]
  aciklama?: string | null
  terminalId?: number | null
}

export const posApi = {
  ayarlar: (terminalId?: number) => api.get<PosAyar>(`/pos/ayarlar${terminalId ? `?terminalId=${terminalId}` : ''}`),
  barkodAra: (kod: string) => api.get<PosUrun>(`/pos/barkod/${encodeURIComponent(kod)}`),
  tarihce: (cariId: number, tarih?: string) => api.get<PosTarihceSatiri[]>(`/pos/tarihce/${cariId}${tarih ? `?tarih=${encodeURIComponent(tarih)}` : ''}`),
  satis: (payload: PosSatisPayload) => api.post<PosSatisSonuc>('/pos/satis', payload),
  satisIadeDetay: (id: number) => api.get<PosIadeDetay>(`/pos/satis/${id}/iade-detay`),
  satisIade: (id: number, kalemler: { kaynakIrsaliyeKalemId: number; miktar: number }[]) =>
    api.post<PosIptalSonuc>(`/pos/satis/${id}/iade`, { kalemler }),
  satisDegisim: (
    id: number,
    payload: {
      iadeKalemler: { kaynakIrsaliyeKalemId: number; miktar: number }[]
      yeniKalemler: { malzemeId: number; miktar: number; birimFiyat?: number | null; barkod?: string | null; renkId?: number | null; beden?: string | null }[]
      terminalId?: number | null
    },
  ) =>
    api.post<{
      iadeIrsaliyeId: number
      iadeIrsaliyeNo: string | null
      yeniIrsaliyeId: number
      yeniIrsaliyeNo: string | null
      fisId: number | null
      iadeToplam: number
      yeniToplam: number
      fark: number
    }>(`/pos/satis/${id}/degisim`, payload),
  satisIptal: (id: number) => api.post<PosIptalSonuc>(`/pos/satis/${id}/iptal`, {}),
  terminaller: (aktifMi = false) => api.get<PosTerminal[]>(`/pos/terminaller${aktifMi ? '?aktif=1' : ''}`),
  terminalKaydet: (dto: PosTerminalKayit, id?: number) =>
    id ? api.put<PosTerminal>(`/pos/terminal/${id}`, dto) : api.post<PosTerminal>('/pos/terminal', dto),
  terminalSil: (id: number) => api.delete<{ ok: boolean; mesaj: string }>(`/pos/terminal/${id}`),
}
