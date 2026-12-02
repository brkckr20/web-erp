import { api } from './api'

export type KasaBankaTipi = 'kasa' | 'banka'

export interface KasaBankaHesap {
  id: number
  kod: string
  ad: string
  tip: KasaBankaTipi
  dovizKodu: string | null
  isYeriKodu: string | null
  muhasebeHesapKodu: string | null
  masrafYeriKodu: string | null
  bankaAdi: string | null
  anaBankaKodu: string | null
  subeKodu: string | null
  subeAdi: string | null
  swiftKodu: string | null
  ilgiliKisi: string | null
  erisimKodu: string | null
  ozelKod: string | null
  kullanimda: boolean
  aciklama: string | null
  /** Bağlı muhasebe hesabının güncel bakiyesi (borç - alacak); bağlantı yoksa null. */
  bakiye?: number | null
}

export interface CreateKasaBankaHesap {
  kod: string
  ad: string
  tip: KasaBankaTipi
  dovizKodu?: string
  isYeriKodu?: string
  muhasebeHesapKodu?: string | null
  masrafYeriKodu?: string
  bankaAdi?: string
  anaBankaKodu?: string
  subeKodu?: string
  subeAdi?: string
  swiftKodu?: string
  ilgiliKisi?: string
  erisimKodu?: string
  ozelKod?: string
  kullanimda?: boolean
  aciklama?: string
}

export type UpdateKasaBankaHesap = Partial<CreateKasaBankaHesap>

export interface KasaBankaHareketSatir {
  id: number
  fisId: number
  tarih: string
  fisTipi: string
  fisNo: number
  belgeNo: string | null
  aciklama: string | null
  cariHesapId: number | null
  kaynakTuru: string | null
  kaynakEtiketi: string
  doviz: string | null
  dovizKuru: number | null
  borc: number
  alacak: number
  bakiye: number
}

export interface KasaBankaHareketler {
  hesap: { id: number; kod: string; ad: string; muhasebeHesapKodu: string | null }
  bakiyeKaynagi: 'muhasebe' | 'baglantisiyok'
  devir: { borc: number; alacak: number }
  satirlar: KasaBankaHareketSatir[]
  toplam: { borc: number; alacak: number }
  bakiye: number
}

export const kasaBankaHesapApi = {
  list: (tip?: KasaBankaTipi) =>
    api.get<KasaBankaHesap[]>(tip ? `/kasa-banka-hesap?tip=${tip}` : '/kasa-banka-hesap'),
  getById: (id: number) => api.get<KasaBankaHesap>(`/kasa-banka-hesap/${id}`),
  getByKod: (kod: string) =>
    api.get<KasaBankaHesap>(`/kasa-banka-hesap/by-kod/${encodeURIComponent(kod)}`),
  hareketler: (id: number, baslangic?: string, bitis?: string) => {
    const params: string[] = []
    if (baslangic) params.push(`baslangic=${baslangic}`)
    if (bitis) params.push(`bitis=${bitis}`)
    return api.get<KasaBankaHareketler>(`/kasa-banka-hesap/${id}/hareketler${params.length ? `?${params.join('&')}` : ''}`)
  },
  create: (dto: CreateKasaBankaHesap) => api.post<KasaBankaHesap>('/kasa-banka-hesap', dto),
  update: (id: number, dto: UpdateKasaBankaHesap) =>
    api.put<KasaBankaHesap>(`/kasa-banka-hesap/${id}`, dto),
  remove: (id: number) => api.delete<void>(`/kasa-banka-hesap/${id}`),
}
