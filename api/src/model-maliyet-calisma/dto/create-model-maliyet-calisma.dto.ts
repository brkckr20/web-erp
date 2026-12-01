export class HamMaddeSatirDto {
  grupKodu?: string | null
  grupAdi?: string | null
  malzemeId?: number | null
  malzemeKodu?: string | null
  malzemeAdi?: string | null
  tur?: string | null
  kg?: number | null
  mt?: number | null
  adet?: number | null
  hesapBirimi?: string | null
  birimFiyat?: number
  dovizCinsi?: string
  dovizKuru?: number
  miktarBolenAktif?: boolean
  miktarBolen?: number
  satirTutari?: number
  sira?: number
}

export class IscilikSatirDto {
  grupKodu?: string | null
  grupAdi?: string | null
  aciklama?: string | null
  adet?: number
  birimFiyat?: number
  dovizCinsi?: string
  dovizKuru?: number
  satirTutari?: number
  suslemeKodu?: string | null
  sira?: number
}

export class GenelGiderSatirDto {
  grupKodu?: string | null
  grupAdi?: string | null
  aciklama?: string | null
  miktar?: number
  birimFiyat?: number
  dovizCinsi?: string
  dovizKuru?: number
  satirTutari?: number
  sira?: number
}

export class CreateModelMaliyetCalismaDto {
  maliyetNo?: string
  tarih: string
  modelId: number
  cariHesapId?: number | null
  dovizCinsi?: string
  dovizKuru?: number
  verilenFiyat?: number
  verilenFiyatTL?: number
  ozelKod?: string | null
  erisimKodu?: string | null
  aciklama?: string | null
  urunGrami?: number | null
  uretimSuresi?: number | null
  uretimMaliyeti?: number | null
  bedenMaliyetOzeti?: string | null
  hamMaddeler?: HamMaddeSatirDto[]
  iscilikler?: IscilikSatirDto[]
  genelGiderler?: GenelGiderSatirDto[]
}
