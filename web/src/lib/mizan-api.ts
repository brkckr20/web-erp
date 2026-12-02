'use client'

import { api } from './api'

export interface MizanSatiri {
  hesapKodu: string
  hesapAdi: string
  acilisBorc: number
  acilisAlacak: number
  borc: number
  alacak: number
  kapanisBorc: number
  kapanisAlacak: number
}

export interface MizanToplam {
  acilisBorc: number
  acilisAlacak: number
  borc: number
  alacak: number
  kapanisBorc: number
  kapanisAlacak: number
}

export interface MizanRapor {
  satirlar: MizanSatiri[]
  toplam: MizanToplam
}

export interface MuavinSatiri {
  id: number
  fisId?: number
  tarih: string
  fisTipi: string | null
  fisNo: number | null
  belgeNo?: string | null
  aciklama: string
  karsi: string
  borc: number
  alacak: number
  bakiye: number
}

export interface MuavinRapor {
  hesap: { kod: string; ad: string }
  devir: { borc: number; alacak: number }
  satirlar: MuavinSatiri[]
  toplam: { borc: number; alacak: number }
  bakiye: number
}

const qs = (giris: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(giris)) if (v !== undefined && v !== '') p.set(k, String(v))
  const s = p.toString()
  return s ? `?${s}` : ''
}

export interface GunlukKasaSatiri {
  kartId?: number
  kod: string
  ad: string
  tip: string
  muhasebeHesapKodu?: string
  acilis: number
  giris: number
  cikis: number
  virmanGiris: number
  virmanCikis: number
  kapanis: number
}

export interface GunlukKasaRapor {
  tarih: string
  satirlar: GunlukKasaSatiri[]
  toplam: GunlukKasaSatiri
}

export const mizanApi = {
  mizan: (params: { baslangic?: string; bitis?: string; derinlik?: number }) =>
    api.get<MizanRapor>(`/rapor/mizan${qs({ baslangic: params.baslangic, bitis: params.bitis, derinlik: params.derinlik })}`),
  muavin: (params: { hesapKodu: string; baslangic?: string; bitis?: string }) =>
    api.get<MuavinRapor>(`/rapor/muavin${qs({ hesapKodu: params.hesapKodu, baslangic: params.baslangic, bitis: params.bitis })}`),
  gunlukKasa: (params: { tarih?: string }) =>
    api.get<GunlukKasaRapor>(`/rapor/gunluk-kasa${qs({ tarih: params.tarih })}`),
}
