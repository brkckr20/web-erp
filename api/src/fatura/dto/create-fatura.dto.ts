export class CreateFaturaKalemDto {
  id?: number
  faturaId?: number
  // Doluysa: irsaliyeden snapshot — miktar alanları sunucuda kaynaktan kopyalanır, istemci değeri yok sayılır.
  irsaliyeKalemId?: number | null
  malzemeId?: number
  verilenHizmetId?: number
  tip?: string
  takipNo?: string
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
  varyant1RenkId?: number
  bedenId?: number | null
  varyant2RenkId?: number
  boyahaneRenkId?: number | null
  /** Hizmet satırı: kaynak üretim hareketi (kalan takibi için bağlantı). */
  uretimHareketId?: number | null
}

export class UpdateFaturaKalemDto extends CreateFaturaKalemDto {}

export class CreateFaturaDto {
  faturaNo?: string
  faturaTipi: string
  faturaTarihi?: string
  aciklama?: string
  sevkNo?: string
  sevkTarihi?: string
  yetkili?: string
  kayitYapan?: string
  kayitTarihi?: string
  guncelleyen?: string
  guncellemeTarihi?: string
  cariHesapId?: number
  depoId?: number
  fasonTipiId?: number
  masrafYeri?: string
  masrafYeriId?: number | null
  dovizCinsi?: string | null
  dovizKuru?: number | null
  kurTarihi?: string | null
  kaynakFaturaId?: number | null
  kalemler?: CreateFaturaKalemDto[]
  // Fatura kartından çoklu irsaliye bağlama: bu irsaliyelerin kalemleri snapshot alınır.
  irsaliyeIds?: number[]
}

export class UpdateFaturaDto extends CreateFaturaDto {}
