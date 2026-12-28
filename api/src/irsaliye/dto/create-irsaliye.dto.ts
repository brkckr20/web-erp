export class CreateIrsaliyeKalemDto {
  id?: number
  irsaliyeId?: number
  malzemeId?: number
  tip?: string
  takipNo?: string
  partiNo?: string
  brutAgirlik?: number
  netAgirlik?: number
  brutMetre?: number
  netMetre?: number
  adet?: number
  olcuBirimi?: string
  miktar?: number
  birimFiyat?: number
  doviz?: string
  kdv?: number
  kdvDahil?: boolean
  iskontoOrani?: number
  iskontoTutari?: number
  satirTutari?: number
  /** Satırın döviz cinsinden toplam tutarı (KDV dahil); satirTutari her zaman TL'dir. */
  dovizTutari?: number | null
  aciklama?: string
  uuid?: string
  siparisKalemId?: number | null
  kaynakKalemId?: number | null
  istenenGram?: number | null
  ebat?: string | null
  topSayisi?: number | null
  varyant1RenkId?: number
  bedenId?: number | null
  /** Kalite kontrol gerekmez mi? (11-Fasondan Giriş). true ise kalem kalite bekleyen listesine girmez. */
  kaliteYapilmayacak?: boolean
  boyahaneRenkId?: number | null
  sanalAgirlik?: number | null
  sanalMetre?: number | null
  sanalAdet?: number | null
  sanalTopSayisi?: number | null
  kkBarkodVar?: boolean | null
  varyant2RenkId?: number
  /** 134-Fasona Çıkış: tek satırın altındaki ham barkod/top detayları. */
  barkodDetaylari?: CreateIrsaliyeKalemBarkodDto[]
  tahsisler?: CreateIrsaliyeKalemTahsisDto[]
  /** Satıra seçilen prosesler (İşlem id + sıra). */
  prosesler?: { islemId: number; sira?: number }[]
  /** Hizmet satırı: kaynak üretim hareketi (kalan takibi için bağlantı). */
  uretimHareketId?: number | null
}

export class CreateIrsaliyeKalemBarkodDto {
  barkod?: string
  partiNo?: string
  topNo?: number | null
  kg?: number
  mt?: number
  adet?: number
  miktar?: number
  birim?: string
  sira?: number
  /** 10-Üretim fişinde barkodun geldiği KK fişi ve iş emri. */
  kkFisNo?: string | null
  isEmriNo?: string | null
}

export class CreateIrsaliyeKalemTahsisDto {
  siparisKalemId?: number | null
  siparisNo?: string
  modelKod?: string
  miktar: number
}

export class UpdateIrsaliyeKalemDto extends CreateIrsaliyeKalemDto {}

export class CreateIrsaliyeDto {
  irsaliyeNo?: string
  irsaliyeTipi: string
  irsaliyeTarihi?: string
  aciklama?: string
  faturaNo?: string
  faturaTarihi?: string
  talimatId?: number | null
  sevkNo?: string
  sevkTarihi?: string
  terminTarihi?: string | null
  onaylandi?: boolean
  tamamlandi?: boolean
  kayitYapan?: string
  kayitTarihi?: string
  guncelleyen?: string
  guncellemeTarihi?: string
  cariHesapId?: number
  depoId?: number
  fasonTipiId?: number
  yetkili?: string
  dovizCinsi?: string | null
  dovizKuru?: number | null
  eIrsaliyeDurum?: string
  ettnNo?: string
  eIrsaliyeNo?: string
  xsltDosyaAdi?: string
  nakliyeciId?: number | null
  nakliyeciUnvan?: string
  nakliyeciAd?: string
  nakliyeciSoyad?: string
  nakliyeciTc?: string
  nakliyeciPlaka?: string
  kalemler?: CreateIrsaliyeKalemDto[]
}

export class UpdateIrsaliyeDto extends CreateIrsaliyeDto {}
