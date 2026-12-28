'use client'

import { api } from './api'

export interface Malzeme {
  id: number
  kod: string
  ad: string
  ozelKod?: string | null
  aciklama?: string | null
  kullanimda: boolean
  tip: number
  malzemeTuru: string | null
  tipi: string | null
  kategori: string | null
  pluKodu: string | null
  rafOmru: number | null
  rafOmruBirim: string | null
  sezon: string | null
  markaId: number | null
  model: string | null
  musteriTemsilcisi?: string | null
  kdvGenel: string | null
  kdvPerakende: string | null
  kdvToptan: string | null
  kdvPSatisIade: string | null
  kdvTSatisIade: string | null
  ekVergiTanimi: string | null
  tevkifatSatinAlmaPay: number | null
  tevkifatSatinAlmaPayda: number | null
  tevkifatSatisPay: number | null
  tevkifatSatisPayda: number | null
  kullanimYeri: string | null
  takipSekli: string | null
  ureticiFirmaKodu: string | null
  ureticiUrunKodu: string | null
  isoDokumanNo: string | null
  gtipNo: string | null
  webSayfasi: string | null
  kampanyaGrubu: string | null
  grupId: number | null
  maliyetGrupKodu?: string | null
  fiyatGrubu: string | null
  operasyonKodu: string | null
  kumasTuruId: number | null
  kumasTuru?: { id: number; ad: string } | null
  numaratorId: number | null
  // Beden bazlı takip: etiket vb. malzemelerde stok/ihtiyaç malzeme + beden üzerinden tutulur; renk kullanılmaz.
  bedenTakip?: boolean | null
  numarator?: { id: number; ad: string; onEk: string } | null
  cinsi: string | null
  grm2: number | null
  ebat: string | null
  en: number | null
  boy: number | null
  ozellik3: string | null
  ozellik4: string | null
  derece: string | null
  enOlcu: string | null
  boyOlcu: string | null
  kapak: string | null
  micron: string | null
  iplikBoyali: boolean | null
  ormeTipi: string | null
  kumasUretimTipi: string | null
  hesapBirimi: string | null
  kdvDahil: boolean | null
  barkod: string | null
  iplikNoId: number | null
  iplikCinsiId: number | null
  organik: boolean | null
  iplikKompozisyonId: number | null
  cariAdi?: string | null
  ureticiFirma?: { id: number; kod: string; ad: string } | null
  kayitYapan?: string | null
  createdAt?: string
  updatedAt?: string
}

export type MalzemeFormData = Omit<Malzeme, 'id' | 'kumasTuru'>

export interface MalzemeStickerSablonSatir {
  bedenId: number
  sira: number
  deger?: string | null
}

export const malzemeApi = {
  list: (tip?: number) => {
    const params = tip != null ? `?tip=${tip}` : ''
    return api.get<Malzeme[]>(`/malzeme${params}`)
  },
  get: (id: number) => api.get<Malzeme>(`/malzeme/${id}`),
  getByKod: (kod: string) => api.get<Malzeme>(`/malzeme/kod/${encodeURIComponent(kod)}`),
  nextKod: (numaratorId: number) => api.get<{ kod: string }>(`/malzeme/next-kod/${numaratorId}`),
  create: (data: MalzemeFormData) => api.post<Malzeme>('/malzeme', data),
  update: (id: number, data: Partial<MalzemeFormData>) => api.put<Malzeme>(`/malzeme/${id}`, data),
  delete: (id: number) => api.delete<void>(`/malzeme/${id}`),
  kopyala: (id: number, data: { kod: string; ad: string }) => api.post<Malzeme>(`/malzeme/${id}/kopyala`, data),
  getStickerSablon: (id: number) => api.get<MalzemeStickerSablonSatir[]>(`/malzeme/${id}/sticker-sablon`),
  saveStickerSablon: (id: number, items: MalzemeStickerSablonSatir[]) =>
    api.put<{ ok: boolean }>(`/malzeme/${id}/sticker-sablon`, { items }),
}
