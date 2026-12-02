export class PosKalemDto {
  malzemeId: number
  miktar: number | string
  birimFiyat?: number | string | null
  aciklama?: string | null
}

export class PosOdemeDto {
  odemeSekliId: number
  tutar: number | string
}

export class PosSatisDto {
  cariHesapKodu?: string | null
  kalemler: PosKalemDto[]
  odemeler: PosOdemeDto[]
  aciklama?: string | null
}
