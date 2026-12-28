'use client'

import { api } from './api'

export interface FaturaMuhasebeFis {
  id: number
  fisTipi: string
  fisNo: number
  fisTarihi: string | null
}

export interface Fatura {
  id: number
  faturaNo: string
  faturaTipi: string
  faturaTarihi: string | null
  aciklama: string | null
  sevkNo: string | null
  sevkTarihi: string | null
  yetkili: string | null
  kayitYapan: string | null
  kayitTarihi: string | null
  guncelleyen: string | null
  guncellemeTarihi: string | null
  cariHesapId: number | null
  depoId: number | null
  fasonTipiId: number | null
  masrafYeri?: string | null
  dovizCinsi?: string | null
  dovizKuru?: number | null
  kurTarihi?: string | null
  kaynakFaturaId?: number | null
  kaynakMatrahDoviz?: number | null
  kaynakKur?: number | null
  yeniKur?: number | null
  kaynakFatura?: {
    id: number
    faturaNo: string
    faturaTipi: string
    dovizCinsi: string | null
    dovizKuru: number | null
    faturaTarihi: string | null
  } | null
  cariHesap?: { id: number; kod: string; ad: string } | null
  depo?: { id: number; kod: string; ad: string } | null
  fasonTipi?: { id: number; ad: string } | null
  kalemler?: FaturaKalem[]
  irsaliyeler?: { id: number; irsaliyeTipi: string; irsaliyeNo: string | null }[]
  muhasebeFis?: FaturaMuhasebeFis | null
  eFaturaDurum?: string | null
  ettnNo?: string | null
  eFaturaNo?: string | null
  eFaturaTuru?: string | null
  xsltDosyaAdi?: string | null
}

export interface FaturaKalem {
  id?: number
  faturaId?: number
  /** Doluysa irsaliyeden snapshot: miktar tarafı kilitli, sunucu kaynaktan kopyalar. */
  irsaliyeKalemId?: number | null
  /** Hizmet satırının bağlandığı üretim hareketi (yalnızca tip=Hizmet). */
  uretimHareketId?: number | null
  malzemeId: number | null
  verilenHizmetId?: number | null
  tip?: string | null
  takipNo?: string | null
  brutAgirlik?: number | null
  netAgirlik?: number | null
  brutMetre?: number | null
  netMetre?: number | null
  adet?: number | null
  olcuBirimi?: string | null
  miktar?: number | null
  birimFiyat?: number | null
  doviz?: string | null
  kdv?: number | null
  /** Fiyat KDV dahil mi girildi? (iskonto matraha göre uygulanır) */
  kdvDahil?: boolean | null
  /** Satır iskontosu: oran (%) ve/veya tutar (₺). */
  iskontoOrani?: number | null
  iskontoTutari?: number | null
  satirTutari?: number | null
  /** Satırın döviz cinsinden toplam tutarı (KDV dahil); satirTutari her zaman TL'dir. */
  dovizTutari?: number | null
  aciklama?: string | null
  uuid?: string | null
  boyahaneRenkId?: number | null
  bedenId?: number | null
  varyant1RenkId?: number | null
  varyant2RenkId?: number | null
  varyant1Renk?: { id: number; kod: string; ad: string } | null
  varyant2Renk?: { id: number; kod: string; ad: string } | null
  boyahaneRenk?: { id: number; kod: string; ad: string } | null
  beden?: { id: number; kod: string } | null
  malzeme?: { id: number; kod: string; ad: string; tip?: number; barkod?: string | null } | null
  verilenHizmet?: { id: number; kod: string; ad: string } | null
}

export type FaturaFormData = Omit<Fatura, 'id' | 'kalemler'>

export const faturaApi = {
  nextFaturaNo: (faturaTipi: string) =>
    api.get<{ faturaNo: string }>(`/fatura/next-fatura-no?faturaTipi=${encodeURIComponent(faturaTipi)}`),
  list: (faturaTipi?: string) =>
    api.get<Fatura[]>(faturaTipi ? `/fatura?faturaTipi=${encodeURIComponent(faturaTipi)}` : '/fatura'),
  get: (id: number) => api.get<Fatura>(`/fatura/${id}`),
  byNo: (faturaTipi: string, faturaNo: string) =>
    api.get<Fatura>(`/fatura/by-no?faturaTipi=${encodeURIComponent(faturaTipi)}&faturaNo=${encodeURIComponent(faturaNo)}`),
  create: (data: FaturaFormData & { kalemler?: FaturaKalem[]; irsaliyeIds?: number[] }) =>
    api.post<Fatura>('/fatura', data),
  update: (id: number, data: Partial<FaturaFormData> & { kalemler?: FaturaKalem[] }) =>
    api.put<Fatura>(`/fatura/${id}`, data),
  remove: (id: number) => api.delete<void>(`/fatura/${id}`),
  baglanabilirIrsaliyeler: (cariHesapId?: number) =>
    api.get<import('./irsaliye-api').Irsaliye[]>(
      cariHesapId ? `/fatura/baglanabilir-irsaliyeler?cariHesapId=${cariHesapId}` : '/fatura/baglanabilir-irsaliyeler',
    ),
}
