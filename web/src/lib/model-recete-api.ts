'use client'

import { api } from './api'

export interface ReceteOlcu {
  id: number
  kalemId: number
  bedenId: number
  metraj: number | null
  en: number | null
  boy: number | null
  miktar: number | null
  beden?: { id: number; kod: string; sira: number }
}

export interface ReceteKalem {
  id: number
  receteId: number
  sira: number
  tip: number | null
  malzemeId: number | null
  suslemeId: number | null
  birimFiyat: number | null
  dovizCinsi: string | null
  aciklama: string | null
  islem: string | null
  variant1: string | null
  variant2: string | null
  suslemeSecimi: string | null
  malzemeOzellik: string | null
  kesilecek: boolean | null
  anaKumas: string | null
  tedarikHesaplanmayacak: boolean | null
  miktarBolen: boolean | null
  malzeme?: { id: number; kod: string; ad: string; tip: number; hesapBirimi?: string | null; maliyetGrupKodu?: string | null; maliyetGrup?: { kod: string; ad: string; tur: string } | null }
  susleme?: { id: number; kod: string; ad: string; birimFiyat?: number | null; dovizCinsi?: string | null; maliyetGrupKodu?: string | null; maliyetGrup?: { kod: string; ad: string } | null } | null
  renkSecimleri?: { id: number; renkId: number; renk?: { id: number; kod: string; ad: string } | null }[]
  kullanimYerleri?: { islemKod: string }[]
  olculer: ReceteOlcu[]
}

export interface ModelRecete {
  id: number
  malzemeId: number
  aciklama: string | null
  kalemler: ReceteKalem[]
}

export interface ReceteKullanim {
  kalemId: number
  receteId: number
  modelId: number | null
  modelKod: string
  modelAd: string
  tip: number | null
  islem: string | null
  aciklama: string | null
  kullanimYeri: string | null
  miktar: number | null
  olcuSayisi: number
}

export interface CreateKalem {
  receteId: number
  tip?: number
  malzemeId?: number
  suslemeId?: number | null
  birimFiyat?: number
  dovizCinsi?: string
  aciklama?: string
  islem?: string
  variant1?: string
  variant2?: string
  suslemeSecimi?: string
  malzemeOzellik?: string
  kesilecek?: boolean
  anaKumas?: string
  tedarikHesaplanmayacak?: boolean
  kullanimYeriKodlari?: string[]
  miktarBolen?: boolean
  renkIds?: number[] | null
}

export interface CreateOlcu {
  kalemId: number
  bedenId: number
  metraj?: number
  en?: number
  boy?: number
  miktar?: number
}

export const modelReceteApi = {
  getByMalzeme: (malzemeId: number) => api.get<ModelRecete>(`/model-recete?malzemeId=${malzemeId}`),
  get: (id: number) => api.get<ModelRecete>(`/model-recete/${id}`),
  getKullanim: (malzemeId: number) => api.get<ReceteKullanim[]>(`/model-recete/kullanim/${malzemeId}`),
  createKalem: (data: CreateKalem) => api.post<ReceteKalem>('/model-recete/kalem', data),
  updateKalem: (id: number, data: Partial<CreateKalem>) => api.put<ReceteKalem>(`/model-recete/kalem/${id}`, data),
  deleteKalem: (id: number) => api.delete<void>(`/model-recete/kalem/${id}`),
  upsertOlcu: (data: CreateOlcu) => api.post<ReceteOlcu>('/model-recete/olcu', data),
  deleteOlcu: (id: number) => api.delete<void>(`/model-recete/olcu/${id}`),
}
