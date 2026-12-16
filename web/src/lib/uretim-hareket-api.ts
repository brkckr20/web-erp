'use client'

import { api } from './api'

export interface UretimHareket {
  id: number
  siparisNo: string
  modelKod: string
  modelAd: string | null
  renkAd: string
  beden: string
  rotaKod: string | null
  rotaOperasyonId: number | null
  islemKod: string
  islemAd: string
  yon: string
  miktar: number
  kalite: string
  birimFiyat: number | null
  dovizCinsi: string
  dovizKuru: number | null
  cariKod: string | null
  cariAd: string | null
  tarih: string
  aciklama: string | null
  barkod: string | null
  kayitYapan: string | null
  createdAt: string
  updatedAt: string
}

export type UretimHareketForm = Omit<UretimHareket, 'id' | 'createdAt' | 'updatedAt'>

export interface HizmetAdayi extends UretimHareket {
  bagliMiktar: number
  kalan: number
  hizmetMalzemeId: number | null
  hizmetMalzemeKod: string | null
  hizmetMalzemeAd: string | null
  kdv: number
  kdvDahil: boolean
  /** Sipariş kaleminin ilk rengi (kumaş grup renk sırasına göre). */
  ilkRenk: string
  oneriAciklama: string
}

export const uretimHareketApi = {
  list: (params?: { siparisNo?: string; baslangic?: string; bitis?: string }) => {
    const qs = new URLSearchParams()
    if (params?.siparisNo) qs.set('siparisNo', params.siparisNo)
    if (params?.baslangic) qs.set('baslangic', params.baslangic)
    if (params?.bitis) qs.set('bitis', params.bitis)
    const q = qs.toString()
    return api.get<UretimHareket[]>(`/uretim-hareket${q ? `?${q}` : ''}`)
  },
  hizmetAdaylari: (yon: 'gidis' | 'gelis', cariHesapId: number) =>
    api.get<HizmetAdayi[]>(
      `/uretim-hareket/hizmet-adaylari?yon=${encodeURIComponent(yon)}&cariHesapId=${cariHesapId}`,
    ),
  get: (id: number) => api.get<UretimHareket>(`/uretim-hareket/${id}`),
  create: (data: UretimHareketForm) => api.post<UretimHareket>('/uretim-hareket', data),
  topluOlustur: (kayitlar: UretimHareketForm[]) =>
    api.post<UretimHareket[]>('/uretim-hareket/toplu', { kayitlar }),
  update: (id: number, data: UretimHareketForm) => api.put<UretimHareket>(`/uretim-hareket/${id}`, data),
  remove: (id: number) => api.delete<void>(`/uretim-hareket/${id}`),
}
