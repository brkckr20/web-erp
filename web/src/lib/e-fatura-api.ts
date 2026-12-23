'use client'

import { api } from './api'

export interface EFaturaLog {
  id: number
  islem: string
  durum: string | null
  ettnNo: string | null
  eFaturaNo: string | null
  mesaj: string | null
  kullaniciAd: string | null
  createdAt: string
}

export interface EFaturaTasarim {
  ad: string
  xsltDosyaAdi: string
  varsayilan: boolean
}

export interface EFaturaPayload {
  fis: {
    id: number
    fisNo: string | null
    fisTipi: string
    tarih: string | null
    cariKod: string | null
    cariAd: string | null
    depo: string | null
    dovizCinsi: string | null
    dovizKuru: number | null
  }
  eFatura: {
    durum: string | null
    ettnNo: string | null
    eFaturaNo: string | null
    eFaturaTuru: string | null
    xsltDosyaAdi: string | null
    xml: string | null
  }
  loglar: EFaturaLog[]
  tasarimlar: EFaturaTasarim[]
  varsayilanXslt: string | null
}

export const eFaturaApi = {
  get: (fisId: number) => api.get<EFaturaPayload>(`/fatura/${fisId}/e-fatura`),
  olustur: (fisId: number, body?: { xsltDosyaAdi?: string; seriId?: number; yenile?: boolean }) =>
    api.post<EFaturaPayload>(`/fatura/${fisId}/e-fatura/olustur`, body ?? {}),
  gonder: (fisId: number) => api.post<EFaturaPayload>(`/fatura/${fisId}/e-fatura/gonder`),
  iptal: (fisId: number) => api.post<EFaturaPayload>(`/fatura/${fisId}/e-fatura/iptal`),
  belgeNoSifirla: (fisId: number) =>
    api.post<EFaturaPayload>(`/fatura/${fisId}/e-fatura/belge-no-sifirla`),
  tasarimSec: (fisId: number, xsltDosyaAdi: string) =>
    api.put<EFaturaPayload>(`/fatura/${fisId}/e-fatura/tasarim`, { xsltDosyaAdi }),
}
