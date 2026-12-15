export class KesimIslemKaliteDto {
  kalite: string
  miktar: number
}

export class KesimIslemSatirDto {
  kesimId: number
  operasyonKod: string
  kaliteler: KesimIslemKaliteDto[]
}

export class KesimIslemTopluDto {
  cariKod: string
  cariAd?: string | null
  tarih?: string | null
  aciklama?: string | null
  kayitYapan?: string | null
  olusturanKullanici?: number | null
  satirlar: KesimIslemSatirDto[]
}
