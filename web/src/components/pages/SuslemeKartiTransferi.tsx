'use client'

import ExcelTransferEkrani from './ExcelTransferEkrani'
import { suslemeTransferApi } from '@/lib/susleme-transfer-api'

const APLIKALAR = Array.from({ length: 10 }, (_, i) => `aplika${i + 1}`)

const ALANLAR = [
  { anahtar: 'kod', etiket: 'Kod', zorunlu: true },
  { anahtar: 'ad', etiket: 'Ad', zorunlu: true },
  { anahtar: 'musteriCariKodu', etiket: 'Müşteri Cari Kodu' },
  { anahtar: 'maliyetGrupKodu', etiket: 'Maliyet Grubu Kodu' },
  { anahtar: 'vurusSayisi4mm', etiket: '4mm Vuruş' },
  { anahtar: 'vurusSayisi', etiket: 'Vuruş' },
  { anahtar: 'hedefVurusSayisi', etiket: 'Hedef Vuruş' },
  { anahtar: 'birimFiyat', etiket: 'Birim Fiyat' },
  { anahtar: 'dovizCinsi', etiket: 'Döviz' },
  { anahtar: 'kesimFiyat', etiket: 'Kesim Fiyat' },
  ...APLIKALAR.map((a, i) => ({ anahtar: a, etiket: `Aplika-${i + 1}` })),
  { anahtar: 'aciklama', etiket: 'Açıklama' },
  { anahtar: 'kullanimda', etiket: 'Kullanımda' },
]

const SABLON_SIRASI = [
  'kod',
  'ad',
  'musteriCariKodu',
  'maliyetGrupKodu',
  'vurusSayisi4mm',
  'vurusSayisi',
  'hedefVurusSayisi',
  'birimFiyat',
  'dovizCinsi',
  'kesimFiyat',
  ...APLIKALAR,
  'aciklama',
  'kullanimda',
] as const

const SABLON_BASLIKLAR: Record<string, string> = {
  kod: 'Kod',
  ad: 'Ad',
  musteriCariKodu: 'Müşteri Cari Kodu',
  maliyetGrupKodu: 'Maliyet Grubu Kodu',
  vurusSayisi4mm: '4mm Vuruş',
  vurusSayisi: 'Vuruş',
  hedefVurusSayisi: 'Hedef Vuruş',
  birimFiyat: 'Birim Fiyat',
  dovizCinsi: 'Döviz',
  kesimFiyat: 'Kesim Fiyat',
  ...Object.fromEntries(APLIKALAR.map((a, i) => [a, `Aplika-${i + 1}`])),
  aciklama: 'Açıklama',
  kullanimda: 'Kullanımda',
}

const SABLON_ORNEK = [
  'NAK001',
  'Göğüs Nakışı',
  'CARI01',
  'NAK01',
  6000,
  6141,
  7000,
  12.5,
  'TRY',
  3.25,
  'Kırmızı iplik',
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  'Örnek açıklama',
  1,
]

export default function SuslemeKartiTransferi() {
  return (
    <ExcelTransferEkrani
      alanlar={ALANLAR}
      sablonSira={SABLON_SIRASI}
      sablonBasliklar={SABLON_BASLIKLAR}
      sablonOrnek={SABLON_ORNEK}
      sablonDosyaAdi="nakis-karti-sablonu.xlsx"
      importFonksiyon={suslemeTransferApi.import}
    />
  )
}
