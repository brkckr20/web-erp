'use client'

import { api } from './api'

export interface BarkodRaporuSatir {
  siparisNo: string
  modelAd: string
  sticker1: string
  sticker2: string
  sticker3: string
  sticker4: string
  sticker5: string
  sticker6: string
  sticker7: string
  sticker8: string
  sticker9: string
  sticker10: string
  renkBedenAciklama: string
  varyant1Kod: string
  varyant1Ad: string
  beden: string
  barkod: string
  adet: number
}

export const barkodRaporuApi = {
  list: () => api.get<BarkodRaporuSatir[]>('/rapor/barkod-raporu'),
}
