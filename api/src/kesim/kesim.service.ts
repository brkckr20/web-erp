import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateKesimDto, UpdateKesimDto } from './dto/create-kesim.dto'
import { KesimIslemTopluDto } from './dto/kesim-islem.dto'

const KALITE_TIPLERI = ['Sağlam', '2. Kalite', 'Defolu', 'Diğer']

function normKod(v?: string | null): string {
  return (v ?? '').trim().toLocaleUpperCase('tr-TR')
}

@Injectable()
export class KesimService {
  constructor(private prisma: PrismaService) {}

  async findAll(siparisNo?: string) {
    const liste = await this.prisma.kesim.findMany({
      where: siparisNo ? { siparisNo } : undefined,
      orderBy: [{ tarih: 'desc' }, { id: 'desc' }],
    })
    const cariler = await this.cariHarita(liste.map((k) => k.cariHesapId))
    const siparisNolar = [...new Set(liste.map((k) => k.siparisNo))]
    const hareketler = siparisNolar.length > 0
      ? await this.prisma.uretimHareket.findMany({
          where: { siparisNo: { in: siparisNolar }, yon: 'gidis' },
          select: { siparisNo: true, modelKod: true, renkAd: true, beden: true, islemKod: true, islemAd: true },
          orderBy: { id: 'asc' },
        })
      : []
    const gonderimMap = new Map<string, { islemKod: string; islemAd: string }[]>()
    for (const h of hareketler) {
      const key = this.kesimAnahtar(h)
      const mevcut = gonderimMap.get(key) ?? []
      if (!mevcut.some((x) => x.islemKod === h.islemKod)) {
        mevcut.push({ islemKod: h.islemKod, islemAd: h.islemAd })
      }
      gonderimMap.set(key, mevcut)
    }
    return liste.map((k) => ({
      ...k,
      cariKod: k.cariHesapId != null ? cariler.get(k.cariHesapId)?.kod ?? null : null,
      cariAd: k.cariHesapId != null ? cariler.get(k.cariHesapId)?.ad ?? null : null,
      gonderimIslemleri: gonderimMap.get(this.kesimAnahtar(k)) ?? [],
    }))
  }

  private kesimAnahtar(k: { siparisNo: string; modelKod: string; renkAd: string; beden: string }): string {
    return `${k.siparisNo}|${k.modelKod}|${k.renkAd}|${k.beden}`
  }

  // CariHesap'ta FK relasyonu yok (kesim_kaynak_* deseni gibi) — ad/kod toplu çözülür.
  private async cariHarita(idler: (number | null)[]): Promise<Map<number, { kod: string; ad: string }>> {
    const ids = [...new Set(idler.filter((x): x is number => x != null))]
    if (ids.length === 0) return new Map()
    const cariler = await this.prisma.cariHesap.findMany({
      where: { id: { in: ids } },
      select: { id: true, kod: true, ad: true },
    })
    return new Map(cariler.map((c) => [c.id, { kod: c.kod, ad: c.ad }]))
  }

  async findOne(id: number) {
    const kesim = await this.prisma.kesim.findUnique({ where: { id } })
    if (!kesim) throw new NotFoundException('Kesim kaydı bulunamadı')
    return kesim
  }

  create(dto: CreateKesimDto) {
    if (!dto?.siparisNo || !dto?.modelKod || !dto?.renkAd || !dto?.beden) {
      throw new BadRequestException('Sipariş, model, renk ve beden zorunludur')
    }
    return this.prisma.kesim.create({ data: this.toData(dto) })
  }

  async topluOlustur(kayitlar: CreateKesimDto[]) {
    const gecerli = (kayitlar ?? []).filter((k) => k?.siparisNo && k?.modelKod && k?.renkAd && k?.beden)
    if (gecerli.length === 0) throw new BadRequestException('Kesim kaydı girilmelidir')
    return this.prisma.$transaction(gecerli.map((k) => this.prisma.kesim.create({ data: this.toData(k) })))
  }

  async update(id: number, dto: UpdateKesimDto) {
    await this.findOne(id)
    return this.prisma.kesim.update({ where: { id }, data: this.toData(dto) })
  }

  async remove(id: number) {
    await this.findOne(id)
    return this.prisma.kesim.delete({ where: { id } })
  }

  async islemleriGonder(dto: KesimIslemTopluDto) {
    const cariKod = (dto?.cariKod ?? '').trim()
    if (!cariKod) throw new BadRequestException('Cari hesap seçilmelidir')
    const satirlar = dto?.satirlar ?? []
    if (satirlar.length === 0) throw new BadRequestException('En az bir kesim satırı seçilmelidir')

    const cari = await this.prisma.cariHesap.findUnique({
      where: { kod: cariKod },
      select: { kod: true, ad: true },
    })
    if (!cari) throw new BadRequestException(`Cari hesap bulunamadı: ${cariKod}`)

    const kesimIds = [...new Set(satirlar.map((s) => Number(s.kesimId)).filter((id) => Number.isFinite(id)))]
    const kesimler = await this.prisma.kesim.findMany({ where: { id: { in: kesimIds } } })
    const kesimMap = new Map(kesimler.map((k) => [k.id, k]))

    const modelKodlari = [...new Set(kesimler.map((k) => k.modelKod))]
    const modeller = await this.prisma.malzeme.findMany({
      where: { kod: { in: modelKodlari } },
      select: { kod: true, ad: true, operasyonKodu: true },
    })
    const modelMap = new Map(modeller.map((m) => [m.kod, m]))

    const rotaKodlari = [...new Set(
      modeller.map((m) => m.operasyonKodu?.trim()).filter((x): x is string => !!x),
    )]
    const rotalar = await this.prisma.rota.findMany({
      where: { kod: { in: rotaKodlari } },
      include: { operasyonlar: true },
    })
    const rotaMap = new Map(rotalar.map((r) => [r.kod, r]))

    const tarih = dto.tarih ? new Date(dto.tarih) : new Date()
    const aciklama = dto.aciklama?.trim() ? dto.aciklama.trim() : null
    const kayitlar: {
      data: {
        siparisNo: string
        modelKod: string
        modelAd: string | null
        renkAd: string
        beden: string
        rotaKod: string
        rotaOperasyonId: number
        islemKod: string
        islemAd: string
        yon: string
        miktar: number
        kalite: string
        birimFiyat: number | null
        dovizCinsi: string
        dovizKuru: number
        cariKod: string
        cariAd: string
        tarih: Date
        aciklama: string | null
        barkod: string
        kayitYapan: string | null
        olusturanKullanici: number | null
      }
      anahtar: string
      aciklama: string
    }[] = []
    const planlanan = new Set<string>()

    for (const satir of satirlar) {
      const kesim = kesimMap.get(Number(satir.kesimId))
      if (!kesim) throw new BadRequestException(`Kesim kaydı bulunamadı: ${satir.kesimId}`)
      const operasyonKod = (satir.operasyonKod ?? '').trim()
      if (!operasyonKod) throw new BadRequestException('Operasyon seçilmelidir')

      const model = modelMap.get(kesim.modelKod)
      const rotaKod = model?.operasyonKodu?.trim()
      if (!rotaKod) throw new BadRequestException(`${kesim.modelKod} modeli için rota tanımlı değil`)
      const rota = rotaMap.get(rotaKod)
      if (!rota) throw new BadRequestException(`Rota bulunamadı: ${rotaKod}`)
      const operasyon = rota.operasyonlar.find((o) => normKod(o.operasyonKodu) === normKod(operasyonKod))
      if (!operasyon) {
        throw new BadRequestException(`${kesim.modelKod} rotasında ${operasyonKod} operasyonu bulunamadı`)
      }
      if (normKod(operasyon.operasyonKodu) === 'KESIM') {
        throw new BadRequestException('KESIM operasyonu için işlem oluşturulamaz')
      }

      const kaliteler = (satir.kaliteler ?? [])
        .map((k) => ({ kalite: (k.kalite ?? '').trim(), miktar: Math.trunc(Number(k.miktar) || 0) }))
        .filter((k) => k.miktar > 0)
      if (kaliteler.length === 0) continue
      for (const k of kaliteler) {
        if (!KALITE_TIPLERI.includes(k.kalite)) {
          throw new BadRequestException(`Geçersiz kalite tipi: ${k.kalite}`)
        }
      }
      const toplam = kaliteler.reduce((s, k) => s + k.miktar, 0)
      if (toplam > kesim.kesilenMiktar) {
        throw new BadRequestException(
          `${kesim.siparisNo} / ${kesim.modelKod} / ${kesim.renkAd} / ${kesim.beden}: toplam ${toplam}, kesilen ${kesim.kesilenMiktar} adedi aşıyor`,
        )
      }

      const islemKod = operasyon.operasyonKodu.trim()
      const islemAd = operasyon.operasyonAdi?.trim() || islemKod
      const barkod = `${kesim.siparisNo}-${kesim.modelKod}-${kesim.renkAd}`.replace(/\s+/g, '')
      for (const k of kaliteler) {
        const anahtar = [kesim.siparisNo, kesim.modelKod, kesim.renkAd, kesim.beden, rota.kod, islemKod, cari.kod, k.kalite].join('|')
        if (planlanan.has(anahtar)) {
          throw new BadRequestException(
            `${kesim.siparisNo} / ${kesim.modelKod} / ${kesim.renkAd} / ${kesim.beden} — ${islemAd} (${k.kalite}) aynı istekte mükerrer`,
          )
        }
        planlanan.add(anahtar)
        kayitlar.push({
          anahtar,
          aciklama: `${kesim.siparisNo} / ${kesim.modelKod} / ${kesim.renkAd} / ${kesim.beden} — ${islemAd} (${k.kalite}) gidişi zaten kayıtlı`,
          data: {
            siparisNo: kesim.siparisNo,
            modelKod: kesim.modelKod,
            modelAd: kesim.modelAd || model?.ad || null,
            renkAd: kesim.renkAd,
            beden: kesim.beden,
            rotaKod: rota.kod,
            rotaOperasyonId: operasyon.id,
            islemKod,
            islemAd,
            yon: 'gidis',
            miktar: k.miktar,
            kalite: k.kalite,
            birimFiyat: operasyon.birimFiyat == null ? null : Number(operasyon.birimFiyat),
            dovizCinsi: 'TL',
            dovizKuru: 1,
            cariKod: cari.kod,
            cariAd: cari.ad,
            tarih,
            aciklama,
            barkod,
            kayitYapan: dto.kayitYapan ?? null,
            olusturanKullanici: dto.olusturanKullanici ?? null,
          },
        })
      }
    }

    if (kayitlar.length === 0) throw new BadRequestException('En az bir kalite adedi girilmelidir')

    const siparisNolar = [...new Set(kesimler.map((k) => k.siparisNo))]
    const mevcutlar = await this.prisma.uretimHareket.findMany({
      where: { siparisNo: { in: siparisNolar }, yon: 'gidis', cariKod: cari.kod },
      select: { siparisNo: true, modelKod: true, renkAd: true, beden: true, rotaKod: true, islemKod: true, cariKod: true, kalite: true },
    })
    const mevcutSet = new Set(mevcutlar.map((h) => [
      h.siparisNo, h.modelKod, h.renkAd, h.beden, h.rotaKod ?? '', h.islemKod, h.cariKod ?? '', h.kalite,
    ].join('|')))
    for (const k of kayitlar) {
      if (mevcutSet.has(k.anahtar)) throw new BadRequestException(k.aciklama)
    }

    const created = await this.prisma.$transaction(
      kayitlar.map((k) => this.prisma.uretimHareket.create({ data: k.data })),
    )
    return { olusturulan: created.length, satirlar: created }
  }

  private toData(dto: CreateKesimDto) {
    return {
      siparisNo: dto.siparisNo,
      modelKod: dto.modelKod,
      modelAd: dto.modelAd ?? null,
      renkAd: dto.renkAd,
      beden: dto.beden,
      planlananMiktar: Math.trunc(Number(dto.planlananMiktar) || 0),
      kesilenMiktar: Math.trunc(Number(dto.kesilenMiktar) || 0),
      fireMiktar: Number(dto.fireMiktar) || 0,
      kumasAd: dto.kumasAd ?? null,
      kumasRenk: dto.kumasRenk ?? null,
      gerekliMiktar: Number(dto.gerekliMiktar) || 0,
      brutMiktar: Number(dto.brutMiktar) || 0,
      kumasMiktar: Number(dto.kumasMiktar) || 0,
      birimTuketim: Number(dto.birimTuketim) || 0,
      beklenenAdet: Math.trunc(Number(dto.beklenenAdet) || 0),
      kalanMT: Number(dto.kalanMT) || 0,
      fireOrani: Number(dto.fireOrani) || 0,
      iadeTalep: !!dto.iadeTalep,
      tarih: dto.tarih ? new Date(dto.tarih) : new Date(),
      durum: dto.durum || 'KESILDI',
      kaynakFisId: dto.kaynakFisId ?? null,
      kaynakFisNo: dto.kaynakFisNo ?? null,
      kaynakKalemId: dto.kaynakKalemId ?? null,
      manuelFire: !!dto.manuelFire,
      cariHesapId: dto.cariHesapId ?? null,
      olusturanKullanici: dto.olusturanKullanici ?? null,
    }
  }
}
