import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateModelMaliyetCalismaDto, HamMaddeSatirDto, IscilikSatirDto, GenelGiderSatirDto } from './dto/create-model-maliyet-calisma.dto'
import { UpdateModelMaliyetCalismaDto } from './dto/update-model-maliyet-calisma.dto'

const INCLUDE = {
  model: { select: { id: true, kod: true, ad: true, ureticiFirmaKodu: true } },
  cariHesap: { select: { id: true, kod: true, ad: true } },
  hamMaddeler: {
    orderBy: { sira: 'asc' as const },
    include: { malzeme: { select: { id: true, tip: true, hesapBirimi: true } } },
  },
  iscilikler: { orderBy: { sira: 'asc' as const } },
  genelGiderler: { orderBy: { sira: 'asc' as const } },
}

const dec = (v: unknown, d = 0) => {
  if (v == null || v === '') return new Prisma.Decimal(d)
  const n = Number(v)
  return new Prisma.Decimal(Number.isFinite(n) ? n : d)
}
const decNull = (v: unknown) => {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? new Prisma.Decimal(n) : null
}
const int = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.trunc(n) : 0
}

function hamMaddeSatir(s: HamMaddeSatirDto, sira: number) {
  const bolenAktif = !!s.miktarBolenAktif
  const bolenRaw = Number(s.miktarBolen)
  const bolen = bolenAktif && Number.isFinite(bolenRaw) && bolenRaw > 0 ? bolenRaw : 1
  return {
    grupKodu: s.grupKodu ?? null,
    grupAdi: s.grupAdi ?? null,
    malzemeId: s.malzemeId ?? null,
    malzemeKodu: s.malzemeKodu ?? null,
    malzemeAdi: s.malzemeAdi ?? null,
    tur: s.tur ?? null,
    kg: decNull(s.kg),
    mt: decNull(s.mt),
    adet: decNull(s.adet),
    hesapBirimi: s.hesapBirimi ?? null,
    birimFiyat: dec(s.birimFiyat),
    dovizCinsi: s.dovizCinsi || 'TRY',
    dovizKuru: dec(s.dovizKuru, 1),
    miktarBolenAktif: bolenAktif,
    miktarBolen: dec(bolen, 1),
    satirTutari: dec(s.satirTutari),
    sira,
  }
}
function iscilikSatir(s: IscilikSatirDto, sira: number) {
  return {
    grupKodu: s.grupKodu ?? null,
    grupAdi: s.grupAdi ?? null,
    aciklama: s.aciklama ?? null,
    adet: dec(s.adet, 1),
    birimFiyat: dec(s.birimFiyat),
    dovizCinsi: s.dovizCinsi || 'TRY',
    dovizKuru: dec(s.dovizKuru, 1),
    satirTutari: dec(s.satirTutari),
    suslemeKodu: s.suslemeKodu ?? null,
    sira,
  }
}
function genelGiderSatir(s: GenelGiderSatirDto, sira: number) {
  return {
    grupKodu: s.grupKodu ?? null,
    grupAdi: s.grupAdi ?? null,
    aciklama: s.aciklama ?? null,
    miktar: dec(s.miktar),
    birimFiyat: dec(s.birimFiyat),
    dovizCinsi: s.dovizCinsi || 'TRY',
    dovizKuru: dec(s.dovizKuru, 1),
    satirTutari: dec(s.satirTutari),
    sira,
  }
}

@Injectable()
export class ModelMaliyetCalismaService {
  constructor(private prisma: PrismaService) {}

  // Önizleme numara yakmaz: DB'deki mevcut en büyük maliyetNo'dan hesaplanır,
  // numarator.sonNo yalnızca create'te güncellenir (sipariş deseni, mantik.md)
  private async aktifNumarator() {
    return this.prisma.numarator.findFirst({ where: { tip: 'maliyet', kullanimda: true }, orderBy: { id: 'asc' } })
  }

  private seriNo(maliyetNo: string | null | undefined): number | null {
    const m = String(maliyetNo ?? '').match(/(\d+)\s*$/)
    return m ? parseInt(m[1], 10) : null
  }

  async nextNo() {
    const num = await this.aktifNumarator()
    const onEk = num?.onEk ?? ''
    const son = await this.prisma.modelMaliyetCalisma.findFirst({
      where: onEk ? { maliyetNo: { startsWith: onEk } } : undefined,
      orderBy: { maliyetNo: 'desc' },
      select: { maliyetNo: true },
    })
    // Bu ön ekte kayıt yoksa 1'den başla (sonNo'ya bakma; hepsi silinmişse baştan başlar)
    const yeniNo = (this.seriNo(son?.maliyetNo) ?? 0) + 1
    return `${onEk}${String(yeniNo).padStart(8, '0')}`
  }

  findAll() {
    return this.prisma.modelMaliyetCalisma.findMany({
      orderBy: { id: 'desc' },
      include: INCLUDE,
    })
  }

  async findOne(id: number) {
    const row = await this.prisma.modelMaliyetCalisma.findUnique({ where: { id }, include: INCLUDE })
    if (!row) throw new NotFoundException('Maliyet çalışması bulunamadı')
    return row
  }

  private async validate(dto: CreateModelMaliyetCalismaDto | UpdateModelMaliyetCalismaDto) {
    const model = await this.prisma.malzeme.findUnique({ where: { id: dto.modelId }, select: { id: true, tip: true } })
    if (!model) throw new BadRequestException('Model bulunamadı')
    if (model.tip !== 5) throw new BadRequestException('Seçilen malzeme model tipinde olmalı')
    if (dto.cariHesapId) {
      const cari = await this.prisma.cariHesap.findUnique({ where: { id: dto.cariHesapId }, select: { id: true } })
      if (!cari) throw new BadRequestException('Cari hesap bulunamadı')
    }
  }

  async create(dto: CreateModelMaliyetCalismaDto) {
    await this.validate(dto)
    const maliyetNo = (dto.maliyetNo || await this.nextNo()).trim()
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.modelMaliyetCalisma.create({
        data: {
          maliyetNo,
          tarih: new Date(dto.tarih),
          modelId: dto.modelId,
          cariHesapId: dto.cariHesapId ?? null,
          dovizCinsi: dto.dovizCinsi || 'TRY',
          dovizKuru: dec(dto.dovizKuru, 1),
          verilenFiyat: dec(dto.verilenFiyat),
          verilenFiyatTL: dec(dto.verilenFiyatTL),
          ozelKod: dto.ozelKod ?? null,
          erisimKodu: dto.erisimKodu ?? null,
          aciklama: dto.aciklama ?? null,
          urunGrami: decNull(dto.urunGrami),
          uretimSuresi: decNull(dto.uretimSuresi),
          uretimMaliyeti: decNull(dto.uretimMaliyeti),
          bedenMaliyetOzeti: dto.bedenMaliyetOzeti ?? null,
          hamMaddeler: { create: (dto.hamMaddeler ?? []).map((s, i) => hamMaddeSatir(s, i)) },
          iscilikler: { create: (dto.iscilikler ?? []).map((s, i) => iscilikSatir(s, i)) },
          genelGiderler: { create: (dto.genelGiderler ?? []).map((s, i) => genelGiderSatir(s, i)) },
        },
        include: INCLUDE,
      })
      const num = await tx.numarator.findFirst({ where: { tip: 'maliyet', kullanimda: true }, orderBy: { id: 'asc' } })
      const kullanilan = this.seriNo(maliyetNo)
      if (num && kullanilan !== null && kullanilan > num.sonNo) {
        await tx.numarator.update({ where: { id: num.id }, data: { sonNo: kullanilan } })
      }
      return row
    })
  }

  async update(id: number, dto: UpdateModelMaliyetCalismaDto) {
    await this.findOne(id)
    await this.validate(dto)
    return this.prisma.$transaction(async (tx) => {
      await tx.modelMaliyetHamMadde.deleteMany({ where: { calismaId: id } })
      await tx.modelMaliyetIscilik.deleteMany({ where: { calismaId: id } })
      await tx.modelMaliyetGenelGider.deleteMany({ where: { calismaId: id } })
      return tx.modelMaliyetCalisma.update({
        where: { id },
        data: {
          maliyetNo: dto.maliyetNo?.trim() || undefined,
          tarih: new Date(dto.tarih),
          modelId: dto.modelId,
          cariHesapId: dto.cariHesapId ?? null,
          dovizCinsi: dto.dovizCinsi || 'TRY',
          dovizKuru: dec(dto.dovizKuru, 1),
          verilenFiyat: dec(dto.verilenFiyat),
          verilenFiyatTL: dec(dto.verilenFiyatTL),
          ozelKod: dto.ozelKod ?? null,
          erisimKodu: dto.erisimKodu ?? null,
          aciklama: dto.aciklama ?? null,
          urunGrami: decNull(dto.urunGrami),
          uretimSuresi: decNull(dto.uretimSuresi),
          uretimMaliyeti: decNull(dto.uretimMaliyeti),
          bedenMaliyetOzeti: dto.bedenMaliyetOzeti,
          hamMaddeler: { create: (dto.hamMaddeler ?? []).map((s, i) => hamMaddeSatir(s, i)) },
          iscilikler: { create: (dto.iscilikler ?? []).map((s, i) => iscilikSatir(s, i)) },
          genelGiderler: { create: (dto.genelGiderler ?? []).map((s, i) => genelGiderSatir(s, i)) },
        },
        include: INCLUDE,
      })
    })
  }

  async remove(id: number) {
    await this.findOne(id)
    return this.prisma.modelMaliyetCalisma.delete({ where: { id } })
  }
}
