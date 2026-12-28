'use client'

import { api } from './api'

export interface ModelRenkKumasGrup {
  id: number
  kumasGrupId: number
  renkId: number | null
  desenId: number | null
  renk?: { id: number; kod: string; ad: string; renk?: string | null } | null
  desen?: { id: number; kod: string; ad: string; renk?: string | null } | null
}

export interface ModelRenkSticker {
  sira: number
  deger: string | null
}

export interface ModelRenkBeden {
  id: number
  bedenId: number
  aciklama: string | null
  barkod: string | null
  stickerler: ModelRenkSticker[]
}

export interface ModelRenkKayit {
  id: number
  malzemeId: number
  sira: number
  kumasGruplari: ModelRenkKumasGrup[]
  bedenler: ModelRenkBeden[]
}

export interface ModelRenkKaydetKumasGrup {
  kumasGrupId: number
  renkId: number | null
  desenId: number | null
}

export interface ModelRenkKaydetBeden {
  bedenId: number
  aciklama?: string | null
  barkod?: string | null
  stickerler?: { sira: number; deger?: string | null }[]
}

export interface ModelRenkKaydetSatir {
  kumasGruplari: ModelRenkKaydetKumasGrup[]
  bedenler: ModelRenkKaydetBeden[]
}

export const modelRenkApi = {
  getByMalzeme: (malzemeId: number) => api.get<ModelRenkKayit[]>(`/model-renk?malzemeId=${malzemeId}`),
  kaydet: (data: { malzemeId: number; renkler: ModelRenkKaydetSatir[] }) =>
    api.put<ModelRenkKayit[]>('/model-renk', data),
}
