import { api } from './api'

export interface BarkodEkstresiSatir {
  tarih: string
  irsaliyeId: number
  irsaliyeTipi: string
  fasonTipiAd?: string | null
  irsaliyeNo: string
  depoKod: string | null
  depoAd: string | null
  cariAd: string | null
  malzemeKod: string | null
  malzemeAd: string | null
  renkKod: string | null
  renkAd: string | null
  partiNo: string | null
  brutKg: number
  kg: number
  brutMt: number
  mt: number
  adet: number
  olcuBirimi: string | null
  aciklama: string | null
  yon: 'Giriş' | 'Çıkış'
  miktar: number
  bakiye: number
}

export const barkodEkstresiApi = {
  list: (barkod: string) =>
    api.get<BarkodEkstresiSatir[]>(`/rapor/barkod-ekstresi/${encodeURIComponent(barkod)}`),
}
