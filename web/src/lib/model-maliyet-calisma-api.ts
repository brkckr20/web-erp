import { api } from './api'

export interface ModelMaliyetHamMadde {
  id?: number
  calismaId?: number
  grupKodu?: string | null
  grupAdi?: string | null
  malzemeId?: number | null
  malzeme?: { id: number; tip: number; hesapBirimi?: string | null } | null
  malzemeKodu?: string | null
  malzemeAdi?: string | null
  tur?: string | null
  kg?: number | string | null
  mt?: number | string | null
  adet?: number | string | null
  hesapBirimi?: string | null
  birimFiyat?: number | string
  dovizCinsi?: string
  dovizKuru?: number | string
  miktarBolenAktif?: boolean
  miktarBolen?: number | string
  satirTutari?: number | string
  sira?: number
}

export interface ModelMaliyetIscilik {
  id?: number
  calismaId?: number
  grupKodu?: string | null
  grupAdi?: string | null
  aciklama?: string | null
  adet?: number | string
  birimFiyat?: number | string
  dovizCinsi?: string
  dovizKuru?: number | string
  satirTutari?: number | string
  suslemeKodu?: string | null
  sira?: number
}

export interface ModelMaliyetGenelGider {
  id?: number
  calismaId?: number
  grupKodu?: string | null
  grupAdi?: string | null
  aciklama?: string | null
  miktar?: number | string
  birimFiyat?: number | string
  dovizCinsi?: string
  dovizKuru?: number | string
  satirTutari?: number | string
  sira?: number
}

export interface ModelMaliyetCalisma {
  id: number
  maliyetNo: string
  tarih: string
  modelId: number
  model?: { id: number; kod: string; ad: string; ureticiFirmaKodu?: string | null }
  cariHesapId?: number | null
  cariHesap?: { id: number; kod: string; ad: string } | null
  dovizCinsi: string
  dovizKuru: number | string
  verilenFiyat: number | string
  verilenFiyatTL: number | string
  ozelKod?: string | null
  erisimKodu?: string | null
  aciklama?: string | null
  urunGrami?: number | string | null
  uretimSuresi?: number | string | null
  uretimMaliyeti?: number | string | null
  bedenMaliyetOzeti?: string | null
  hamMaddeler?: ModelMaliyetHamMadde[]
  iscilikler?: ModelMaliyetIscilik[]
  genelGiderler?: ModelMaliyetGenelGider[]
  createdAt?: string
  updatedAt?: string
}

export type ModelMaliyetCalismaForm = Omit<ModelMaliyetCalisma, 'id' | 'model' | 'cariHesap' | 'createdAt' | 'updatedAt'>

export const modelMaliyetCalismaApi = {
  list: () => api.get<ModelMaliyetCalisma[]>('/model-maliyet-calisma'),
  get: (id: number) => api.get<ModelMaliyetCalisma>(`/model-maliyet-calisma/${id}`),
  nextNo: () => api.get<{ maliyetNo: string } | string>('/model-maliyet-calisma/next-no'),
  create: (data: ModelMaliyetCalismaForm) => api.post<ModelMaliyetCalisma>('/model-maliyet-calisma', data),
  update: (id: number, data: ModelMaliyetCalismaForm) => api.put<ModelMaliyetCalisma>(`/model-maliyet-calisma/${id}`, data),
  remove: (id: number) => api.delete<void>(`/model-maliyet-calisma/${id}`),
}
