export class KullaniciSeriDto {
  id?: number
  belgeTuru: string
  seri: string
  aktif?: boolean
}

export class KullaniciTasarimDto {
  ad: string
  xsltDosyaAdi: string
  belgeTuru?: string | null
  irsaliyeTipi?: string | null
  fasonTipiId?: number | null
  varsayilan?: boolean
  sira?: number
  aktif?: boolean
}

export class KullaniciDepoDto {
  depoId: number
  varsayilan?: boolean
}

export class CreateKullaniciDto {
  kod: string
  ad: string
  durum?: boolean
  girisKodu?: string
  sifre?: string
  kullaniciRolu?: string
  cariHesapKodu?: string
  yetkiliAdi?: string
  kasaKodu?: string
  posTerminalId?: number | null
  departmanKodu?: string
  personelKodu?: string
  masrafYeri?: string
  masrafYeriId?: number | null
  dilOndegeri?: string
  ozelKod?: string
  aciklama?: string
  kullaniciTipi?: string
  satisElemani?: boolean
  mobilKullanici?: boolean
  hizmetSunucusu?: boolean
  seriler?: KullaniciSeriDto[]
  tasarimlar?: KullaniciTasarimDto[]
  depolar?: KullaniciDepoDto[]
  rolIdler?: number[]
}
