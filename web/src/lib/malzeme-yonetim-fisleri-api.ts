'use client'

import { api } from './api'

export interface MalzemeYonetimFisi {
  id: number
  irsaliyeNo: string
  irsaliyeTipi: string
  irsaliyeTarihi: string | null
  aciklama: string | null
  faturaNo: string | null
  faturaTarihi: string | null
  sevkNo: string | null
  sevkTarihi: string | null
  onaylandi: boolean
  tamamlandi: boolean
  kayitYapan: string | null
  kayitTarihi: string | null
  guncelleyen: string | null
  guncellemeTarihi: string | null
  cariHesapId: number | null
  depoId: number | null
  eIrsaliyeDurum: string | null
  ettnNo: string | null
  eIrsaliyeNo: string | null
  xsltDosyaAdi: string | null
  nakliyeciId: number | null
  nakliyeciUnvan: string | null
  nakliyeciAd: string | null
  nakliyeciSoyad: string | null
  nakliyeciTc: string | null
  nakliyeciPlaka: string | null
  cariHesap?: { id: number; kod: string; ad: string } | null
  depo?: { id: number; kod: string; ad: string } | null
  nakliyeci?: { id: number; unvan: string } | null
  kalemler?: MalzemeYonetimFisiKalem[]
  /** 10-Üretim fişi kaydında sunucunun otomatik sipariş tahsisi özeti. */
  tahsis?: { baglanan: number; belirsiz: number }
}

export interface MalzemeYonetimFisiBarkodDetay {
  id: number
  irsaliyeKalemId: number
  sira: number | null
  barkod: string | null
  partiNo: string | null
  topNo: number | null
  kg: number | null
  mt: number | null
  adet: number | null
  miktar: number | null
  birim: string | null
  kkFisNo: string | null
  isEmriNo: string | null
}

export interface MalzemeYonetimFisiKalem {
  id: number
  irsaliyeId: number
  malzemeId: number | null
  tip: string | null
  takipNo: string | null
  partiNo: string | null
  brutAgirlik: number | null
  netAgirlik: number | null
  brutMetre: number | null
  netMetre: number | null
  adet: number | null
  olcuBirimi: string | null
  miktar: number | null
  birimFiyat: number | null
  doviz: string | null
  kdv: number | null
  satirTutari: number | null
  aciklama: string | null
  uuid: string | null
  varyant1RenkId: number | null
  varyant2RenkId: number | null
  boyahaneRenkId?: number | null
  bedenId?: number | null
  malzeme?: { id: number; kod: string; ad: string; tip?: number | null } | null
  varyant1Renk?: { id: number; kod: string; ad: string } | null
  varyant2Renk?: { id: number; kod: string; ad: string } | null
  boyahaneRenk?: { id: number; kod: string; ad: string } | null
  beden?: { id: number; kod: string } | null
  /** 134/10 tek satır + alt tablo barkod detayları. */
  barkodDetaylari?: MalzemeYonetimFisiBarkodDetay[]
}

export type MalzemeYonetimFisiFormData = Omit<MalzemeYonetimFisi, 'id' | 'kalemler'>

const MALZEME_YONETIM_TIPLERI = '10,16,17,18,20,40,99,101,130,131,132,135,136,137,140'

export const malzemeYonetimFisleriApi = {
  nextIrsaliyeNo: (irsaliyeTipi: string) =>
    api.get<{ irsaliyeNo: string }>(`/irsaliye/next-irsaliye-no?irsaliyeTipi=${encodeURIComponent(irsaliyeTipi)}`),
  list: () => api.get<MalzemeYonetimFisi[]>(`/irsaliye?irsaliyeTipi=${MALZEME_YONETIM_TIPLERI}`),
  get: (id: number) => api.get<MalzemeYonetimFisi>(`/irsaliye/${id}`),
  create: (data: MalzemeYonetimFisiFormData) => api.post<MalzemeYonetimFisi>('/irsaliye', data),
  update: (id: number, data: Partial<MalzemeYonetimFisiFormData>) =>
    api.put<MalzemeYonetimFisi>(`/irsaliye/${id}`, data),
  remove: (id: number) => api.delete<void>(`/irsaliye/${id}`),
}
