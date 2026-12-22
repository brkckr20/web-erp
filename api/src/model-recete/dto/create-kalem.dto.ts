export class CreateKalemDto {
  receteId: number
  tip?: number
  malzemeId?: number
  suslemeId?: number | null
  birimFiyat?: number
  dovizCinsi?: string
  aciklama?: string
  islem?: string
  variant1?: string
  variant2?: string
  suslemeSecimi?: string
  malzemeOzellik?: string
  kesilecek?: boolean
  anaKumas?: string
  tedarikHesaplanmayacak?: boolean
  kullanimYeriKodlari?: string[]
  miktarBolen?: boolean
  renkIds?: number[] | null
}
