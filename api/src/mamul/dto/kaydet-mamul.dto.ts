export class MamulVaryantDto {
  renkId: number
  bedenId: number
  fiyat?: number | string | null
  barkod?: string | null
}

export class KaydetMamulDto {
  id?: number
  kod?: string
  ad: string
  kategori?: string | null
  sezon?: string | null
  markaId?: number | null
  kdvGenel?: string | null
  kampanyaGrubu?: string | null
  aciklama?: string | null
  kayitYapan?: string | null
  varyantlar: MamulVaryantDto[]
  renkSira?: number[]
  bedenSira?: number[]
}
