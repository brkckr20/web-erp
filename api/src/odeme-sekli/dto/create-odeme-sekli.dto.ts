export class CreateOdemeSekliDto {
  kod: string
  ad: string
  erisimKodu?: string | null
  ozelKod?: string | null
  hesapKodu?: string | null
  kasaTipi?: boolean
  sira?: number
  kullanimda?: boolean
  aciklama?: string | null
}
