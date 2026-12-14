'use client'

import { api } from './api'

export interface DepoBazliStokSatir {
  depoKod: string
  depoAd: string
  malzemeKod: string
  malzemeAd: string
  brutKg: number
  kg: number
  brutMt: number
  mt: number
  adet: number
}

export const depoBazliStokApi = {
  list: () => api.get<DepoBazliStokSatir[]>('/rapor/depo-bazli-stok'),
}

export interface DepoStokDetaySatir {
  depoKod: string
  depoAd: string
  malzemeKod: string
  malzemeAd: string
  kg: number
  mt: number
  adet: number
  renkKod: string | null
  renkAd: string | null
  siparisNo: string | null
  partiNo: string | null
  /** Mamul varyant barkodu (malzeme+renk+beden). */
  barkod: string | null
  /** Barkoda bagli beden (irsaliye kalemi ebadı). */
  beden: string | null
}

export const depoStokDetayApi = {
  list: () => api.get<DepoStokDetaySatir[]>('/rapor/depo-stok-detay'),
}

export interface DepoBarkodSatir {
  depoKod: string
  depoAd: string
  malzemeKod: string
  malzemeAd: string
  varyant1RenkId?: number | null
  renkKod: string | null
  renkAd: string | null
  varyant2RenkId?: number | null
  varyant2RenkKod?: string | null
  varyant2RenkAd?: string | null
  boyahaneRenkId?: number | null
  boyahaneRenkKod?: string | null
  boyahaneRenkAd?: string | null
  partiNo: string | null
  barkod: string | null
  topNo: number | null
  kg: number
  mt: number
  adet: number
  fisNo: string
  /** Barkodun ana birimi: metraj varsa mt, yoksa kg, yoksa adet. */
  birim: 'mt' | 'kg' | 'adet'
  /** Barkodun ilk miktarı (ana birimde). */
  toplam: number
  /** Çıkışlarda kullanıldıktan sonra kalan miktar (ana birimde). */
  kalan: number
}

export const depoBarkodApi = {
  list: (depoKod: string) => api.get<DepoBarkodSatir[]>(`/rapor/depo-barkod-stok/${encodeURIComponent(depoKod)}`),
  listAll: () => api.get<DepoBarkodSatir[]>(`/rapor/depo-barkod-stok`),
}
