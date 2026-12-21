export class CreateVerilenHizmetDto {
  kod: string
  ad: string
  erisimKodu?: string | null
  ozelKod?: string | null
  aciklama?: string | null
  kullanimda?: boolean
}
