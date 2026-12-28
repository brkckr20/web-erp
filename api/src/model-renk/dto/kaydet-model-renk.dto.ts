export class ModelRenkKumasGrupDto {
  kumasGrupId: number
  renkId?: number | null
  desenId?: number | null
}

export class ModelRenkStickerDto {
  sira: number
  deger?: string | null
}

export class ModelRenkBedenDto {
  bedenId: number
  aciklama?: string | null
  barkod?: string | null
  stickerler?: ModelRenkStickerDto[]
}

export class ModelRenkSatirDto {
  kumasGruplari?: ModelRenkKumasGrupDto[]
  bedenler?: ModelRenkBedenDto[]
}

export class KaydetModelRenkDto {
  malzemeId: number
  renkler: ModelRenkSatirDto[]
}
