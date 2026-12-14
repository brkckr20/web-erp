export class PosKalemDto {
  malzemeId: number
  miktar: number | string
  birimFiyat?: number | string | null
  iskontoTutari?: number | string | null
  aciklama?: string | null
  renkId?: number | null
  beden?: string | null
  barkod?: string | null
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
  terminalId?: number | null
}

export class PosDegisimDto {
  iadeKalemler: { kaynakIrsaliyeKalemId: number; miktar: number | string }[]
  yeniKalemler: PosKalemDto[]
  terminalId?: number | null
}

export class PosTerminalDto {
  kod?: string
  ad: string
  depoId?: number | null
  kasaKodu?: string | null
  varsayilanCari?: string | null
  aktif?: boolean
  sira?: number
}
