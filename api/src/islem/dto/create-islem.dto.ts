export class CreateIslemDto {
  kod?: string
  ad: string
  birim?: string | null
  sira?: number
  aktif?: boolean
  tip?: number
  varsayilan?: boolean
  hizmetMalzemeId?: number | null
}
