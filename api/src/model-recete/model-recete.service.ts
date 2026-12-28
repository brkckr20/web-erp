import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateReceteDto } from './dto/create-recete.dto'
import { UpdateReceteDto } from './dto/update-recete.dto'
import { CreateKalemDto } from './dto/create-kalem.dto'
import { UpdateKalemDto } from './dto/update-kalem.dto'
import { CreateOlcuDto } from './dto/create-olcu.dto'
import { UpdateOlcuDto } from './dto/update-olcu.dto'

const AKSESUAR_RENK_VARYANT_MESAJI =
  'Aksesuar reçete satırında renk seçimi yapıldığı için Varyant-1 (kumaş grubu) seçimi zorunludur. Lütfen Varyant-1 alanını seçin veya renk seçimini kaldırın.'

type KalemBosKontrol = {
  malzemeId?: number | null
  suslemeId?: number | null
  birimFiyat?: unknown
  dovizCinsi?: string | null
  aciklama?: string | null
  islem?: string | null
  variant1?: string | null
  variant2?: string | null
  suslemeSecimi?: string | null
  malzemeOzellik?: string | null
  kesilecek?: boolean | null
  anaKumas?: string | null
  tedarikHesaplanmayacak?: boolean | null
  miktarBolen?: boolean | null
  renkSecimleri?: unknown[]
  kullanimYerleri?: unknown[]
  olculer?: unknown[]
}

function kalemBosMu(k: KalemBosKontrol): boolean {
  const metinVar = [
    k.aciklama, k.islem, k.variant1, k.variant2, k.suslemeSecimi,
    k.malzemeOzellik, k.anaKumas, k.dovizCinsi,
  ].some((v) => !!(v ?? '').trim())
  return (
    !k.malzemeId &&
    !k.suslemeId &&
    k.birimFiyat == null &&
    !metinVar &&
    !k.kesilecek &&
    !k.tedarikHesaplanmayacak &&
    !k.miktarBolen &&
    (k.renkSecimleri?.length ?? 0) === 0 &&
    (k.kullanimYerleri?.length ?? 0) === 0 &&
    (k.olculer?.length ?? 0) === 0
  )
}

@Injectable()
export class ModelReceteService {
  constructor(private prisma: PrismaService) {}

  async findByMalzeme(malzemeId: number) {
    const recete = await this.prisma.modelRecete.findFirst({
      where: { malzemeId },
      include: {
        kalemler: {
          include: {
            malzeme: { include: { maliyetGrup: { select: { kod: true, ad: true, tur: true } } } },
            susleme: { select: { id: true, kod: true, ad: true, birimFiyat: true, dovizCinsi: true, maliyetGrupKodu: true, maliyetGrup: { select: { kod: true, ad: true } } } },
            renkSecimleri: { include: { renk: true } },
            kullanimYerleri: { select: { islemKod: true } },
            olculer: {
              include: { beden: true },
              orderBy: { beden: { sira: 'asc' } },
            },
          },
          orderBy: { sira: 'asc' },
        },
      },
    })
    if (!recete) {
      const created = await this.prisma.modelRecete.create({
        data: { malzemeId },
        include: { kalemler: { include: { malzeme: { include: { maliyetGrup: { select: { kod: true, ad: true, tur: true } } } }, susleme: { select: { id: true, kod: true, ad: true, birimFiyat: true, dovizCinsi: true, maliyetGrupKodu: true, maliyetGrup: { select: { kod: true, ad: true } } } }, renkSecimleri: { include: { renk: true } }, kullanimYerleri: { select: { islemKod: true } }, olculer: { include: { beden: true } } } } },
      })
      return { ...created, kalemler: created.kalemler.filter((k) => !kalemBosMu(k)) }
    }
    return { ...recete, kalemler: recete.kalemler.filter((k) => !kalemBosMu(k)) }
  }

  async findKullanimByMalzeme(malzemeId: number) {
    const kalemler = await this.prisma.receteKalem.findMany({
      where: { malzemeId },
      include: {
        recete: { include: { malzeme: { select: { id: true, kod: true, ad: true } } } },
        kullanimYerleri: { select: { islemKod: true } },
        olculer: { select: { miktar: true } },
      },
      orderBy: [{ recete: { malzeme: { kod: 'asc' } } }, { sira: 'asc' }],
    })
    return kalemler.map((k) => ({
      kalemId: k.id,
      receteId: k.receteId,
      modelId: k.recete?.malzeme?.id ?? null,
      modelKod: k.recete?.malzeme?.kod ?? '',
      modelAd: k.recete?.malzeme?.ad ?? '',
      tip: k.tip,
      islem: k.islem,
      aciklama: k.aciklama,
      kullanimYeri: k.kullanimYerleri.map((y) => y.islemKod).join(', ') || null,
      miktar: k.olculer.length ? k.olculer.reduce((s, o) => s + Number(o.miktar ?? 0), 0) : null,
      olcuSayisi: k.olculer.length,
    }))
  }

  async findOne(id: number) {
    const r = await this.prisma.modelRecete.findUnique({
      where: { id },
      include: {
        kalemler: {
          include: {
            malzeme: true,
            susleme: { select: { id: true, kod: true, ad: true, birimFiyat: true, dovizCinsi: true, maliyetGrupKodu: true, maliyetGrup: { select: { kod: true, ad: true } } } },
            renkSecimleri: { include: { renk: true } },
            kullanimYerleri: { select: { islemKod: true } },
            olculer: {
              include: { beden: true },
              orderBy: { beden: { sira: 'asc' } },
            },
          },
          orderBy: { sira: 'asc' },
        },
      },
    })
    if (!r) throw new NotFoundException('Reçete bulunamadı')
    return { ...r, kalemler: r.kalemler.filter((k) => !kalemBosMu(k)) }
  }

  async createKalem(receteId: number, dto: CreateKalemDto) {
    const maxSira = await this.prisma.receteKalem.findFirst({
      where: { receteId },
      orderBy: { sira: 'desc' },
      select: { sira: true },
    })
    const renkIds = [...new Set((dto.renkIds ?? []).filter((id) => Number.isFinite(id)))]
    if (dto.tip === 4 && renkIds.length > 0 && !String(dto.variant1 ?? '').trim()) {
      throw new BadRequestException(AKSESUAR_RENK_VARYANT_MESAJI)
    }
    const kullanimKodlari = [...new Set((dto.kullanimYeriKodlari ?? []).map((k) => k.trim()).filter(Boolean))]
    return this.prisma.receteKalem.create({
      data: {
        receteId,
        sira: (maxSira?.sira ?? 0) + 1,
        tip: dto.tip ?? null,
        malzemeId: dto.malzemeId ?? null,
        suslemeId: dto.suslemeId ?? null,
        birimFiyat: dto.birimFiyat ?? null,
        dovizCinsi: dto.dovizCinsi ?? null,
        aciklama: dto.aciklama ?? null,
        islem: dto.islem ?? null,
        variant1: dto.variant1 ?? null,
        variant2: dto.variant2 ?? null,
        suslemeSecimi: dto.suslemeSecimi ?? null,
        malzemeOzellik: dto.malzemeOzellik ?? null,
        kesilecek: dto.kesilecek ?? null,
        anaKumas: dto.anaKumas ?? null,
        tedarikHesaplanmayacak: dto.tedarikHesaplanmayacak ?? null,
        miktarBolen: dto.miktarBolen ?? null,
        ...(renkIds.length ? { renkSecimleri: { create: renkIds.map((renkId) => ({ renkId })) } } : {}),
        ...(kullanimKodlari.length ? { kullanimYerleri: { create: kullanimKodlari.map((islemKod) => ({ islemKod })) } } : {}),
      },
      include: { malzeme: true, susleme: { select: { id: true, kod: true, ad: true, birimFiyat: true, dovizCinsi: true, maliyetGrupKodu: true, maliyetGrup: { select: { kod: true, ad: true } } } }, renkSecimleri: { include: { renk: true } }, kullanimYerleri: { select: { islemKod: true } }, olculer: { include: { beden: true } } },
    })
  }

  async updateKalem(id: number, dto: UpdateKalemDto) {
    const mevcut = await this.prisma.receteKalem.findUnique({
      where: { id },
      select: { tip: true, variant1: true, renkSecimleri: { select: { renkId: true } } },
    })
    if (!mevcut) throw new NotFoundException('Reçete kalemi bulunamadı')
    const renkIds = dto.renkIds === undefined ? undefined : [...new Set((dto.renkIds ?? []).filter((v) => Number.isFinite(v)))]
    const etkinRenkIds = renkIds ?? mevcut.renkSecimleri.map((r) => r.renkId)
    const etkinVariant1 = dto.variant1 !== undefined ? dto.variant1 : mevcut.variant1
    if (mevcut.tip === 4 && etkinRenkIds.length > 0 && !String(etkinVariant1 ?? '').trim()) {
      throw new BadRequestException(AKSESUAR_RENK_VARYANT_MESAJI)
    }
    const kullanimKodlari = dto.kullanimYeriKodlari === undefined ? undefined : [...new Set(dto.kullanimYeriKodlari.map((k) => k.trim()).filter(Boolean))]
    return this.prisma.receteKalem.update({
      where: { id },
      data: {
        malzemeId: dto.malzemeId,
        suslemeId: dto.suslemeId,
        birimFiyat: dto.birimFiyat,
        dovizCinsi: dto.dovizCinsi,
        aciklama: dto.aciklama,
        sira: dto.sira,
        islem: dto.islem,
        variant1: dto.variant1,
        variant2: dto.variant2,
        suslemeSecimi: dto.suslemeSecimi,
        malzemeOzellik: dto.malzemeOzellik,
        kesilecek: dto.kesilecek,
        anaKumas: dto.anaKumas,
        tedarikHesaplanmayacak: dto.tedarikHesaplanmayacak,
        miktarBolen: dto.miktarBolen,
        ...(renkIds !== undefined
          ? { renkSecimleri: { deleteMany: {}, ...(renkIds.length ? { create: renkIds.map((renkId) => ({ renkId })) } : {}) } }
          : {}),
        ...(kullanimKodlari !== undefined
          ? { kullanimYerleri: { deleteMany: {}, ...(kullanimKodlari.length ? { create: kullanimKodlari.map((islemKod) => ({ islemKod })) } : {}) } }
          : {}),
      },
      include: { malzeme: true, susleme: { select: { id: true, kod: true, ad: true, birimFiyat: true, dovizCinsi: true, maliyetGrupKodu: true, maliyetGrup: { select: { kod: true, ad: true } } } }, renkSecimleri: { include: { renk: true } }, kullanimYerleri: { select: { islemKod: true } }, olculer: { include: { beden: true } } },
    })
  }

  async removeKalem(id: number) {
    return this.prisma.receteKalem.delete({ where: { id } })
  }

  async upsertOlcu(kalemId: number, dto: CreateOlcuDto) {
    return this.prisma.receteOlcu.upsert({
      where: { kalemId_bedenId: { kalemId, bedenId: dto.bedenId } },
      create: {
        kalemId,
        bedenId: dto.bedenId,
        metraj: dto.metraj ?? null,
        en: dto.en ?? null,
        boy: dto.boy ?? null,
        miktar: dto.miktar ?? null,
      },
      update: {
        metraj: dto.metraj,
        en: dto.en,
        boy: dto.boy,
        miktar: dto.miktar,
      },
      include: { beden: true },
    })
  }

  async removeOlcu(id: number) {
    return this.prisma.receteOlcu.delete({ where: { id } })
  }
}
