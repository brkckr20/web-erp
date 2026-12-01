import { CreateNakliyeciDto } from './create-nakliyeci.dto'

export class UpdateNakliyeciDto {
  kod?: string
  ad?: string
  unvan?: string | null
  vergiDairesi?: string | null
  vergiNo?: string | null
  telefon?: string | null
  eposta?: string | null
  yetkili?: string | null
  adres?: string | null
  il?: string | null
  ilce?: string | null
  aciklama?: string | null
  aktifMi?: boolean
  plakalar?: string[]
}
