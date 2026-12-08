'use client'

import ExcelTransferEkrani from './ExcelTransferEkrani'
import { baskiDesenTransferApi } from '@/lib/baski-desen-transfer-api'

const ALANLAR = [
  { anahtar: 'kod', etiket: 'Kod', zorunlu: true },
  { anahtar: 'ad', etiket: 'Ad', zorunlu: true },
  { anahtar: 'aciklama', etiket: 'Açıklama' },
  { anahtar: 'renk', etiket: 'Renk' },
  { anahtar: 'cariKodu', etiket: 'Cari Kodu' },
  { anahtar: 'talepTarihi', etiket: 'Talep Tarihi' },
  { anahtar: 'okeyTarihi', etiket: 'Okey Tarihi' },
  { anahtar: 'fiyat', etiket: 'Fiyat' },
  { anahtar: 'dovizCinsi', etiket: 'Döviz Cinsi' },
  { anahtar: 'kullanimda', etiket: 'Kullanımda' },
]

const SABLON_SIRASI = [
  'kod',
  'ad',
  'aciklama',
  'renk',
  'cariKodu',
  'talepTarihi',
  'okeyTarihi',
  'fiyat',
  'dovizCinsi',
  'kullanimda',
] as const

const SABLON_BASLIKLAR = {
  kod: 'Kod',
  ad: 'Ad',
  aciklama: 'Açıklama',
  renk: 'Renk',
  cariKodu: 'Cari Kodu',
  talepTarihi: 'Talep Tarihi',
  okeyTarihi: 'Okey Tarihi',
  fiyat: 'Fiyat',
  dovizCinsi: 'Döviz Cinsi',
  kullanimda: 'Kullanımda',
}

const SABLON_ORNEK = [
  'D0001',
  'Örnek Desen',
  'Açıklama',
  '#FF0000',
  '',
  '2026-01-01',
  '',
  12.5,
  'TRY',
  'Evet',
]

export default function BaskiDesenKartiTransferi() {
  return (
    <ExcelTransferEkrani
      alanlar={ALANLAR}
      sablonSira={SABLON_SIRASI}
      sablonBasliklar={SABLON_BASLIKLAR}
      sablonOrnek={SABLON_ORNEK}
      sablonDosyaAdi="baski-desen-sablonu.xlsx"
      importFonksiyon={baskiDesenTransferApi.import}
    />
  )
}
