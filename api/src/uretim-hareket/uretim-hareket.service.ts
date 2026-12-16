import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma, type UretimHareket } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateUretimHareketDto, UpdateUretimHareketDto } from './dto/create-uretim-hareket.dto'
import { hizmetIslemMap, kdvOraniCoz, normKod, siparisIlkRenkHaritasi } from './hizmet-baglanti'

const PARAMETRE_GRUP = 'siparis'
const PARAMETRE_ANAHTAR = 'uretimHareketLimitKontrol'

interface HareketData {
  siparisNo: string
  modelKod: string
  modelAd: string | null
  renkAd: string
  beden: string
  rotaKod: string | null
  rotaOperasyonId: number | null
  islemKod: string
  islemAd: string
  yon: string
  miktar: number
  kalite: string
  birimFiyat: number | null
  dovizCinsi: string
  dovizKuru: number | null
  cariKod: string | null
  cariAd: string | null
  tarih: Date
  aciklama: string | null
  barkod: string | null
  kayitYapan: string | null
  olusturanKullanici: number | null
}

interface HareketSatiri {
  islemKod: string
  yon: string
  miktar: number
  cariKod: string | null
}

function yonOf(v?: string | null): 'gidis' | 'gelis' {
  return v === 'gelis' ? 'gelis' : 'gidis'
}

function gecerliTarih(deger?: string): Date | undefined {
  if (!deger) return undefined
  const tarih = new Date(deger)
  return Number.isNaN(tarih.getTime()) ? undefined : tarih
}

@Injectable()
export class UretimHareketService {
  constructor(private prisma: PrismaService) {}

  findAll(siparisNo?: string, baslangic?: string, bitis?: string) {
    const where: Prisma.UretimHareketWhereInput = {}
    if (siparisNo) where.siparisNo = siparisNo
    const gte = gecerliTarih(baslangic)
    const lte = gecerliTarih(bitis)
    if (gte || lte) where.tarih = { ...(gte ? { gte } : {}), ...(lte ? { lte } : {}) }
    return this.prisma.uretimHareket.findMany({
      where: Object.keys(where).length ? where : undefined,
      orderBy: [{ tarih: 'desc' }, { id: 'desc' }],
    })
  }

  async findOne(id: number) {
    const hareket = await this.prisma.uretimHareket.findUnique({ where: { id } })
    if (!hareket) throw new NotFoundException('Üretim hareketi bulunamadı')
    return hareket
  }

  async create(dto: CreateUretimHareketDto) {
    if (!dto?.siparisNo || !dto?.modelKod || !dto?.islemKod) {
      throw new BadRequestException('Sipariş, model ve işlem zorunludur')
    }
    const data = this.toData(dto)
    return this.prisma.$transaction(async (tx) => {
      await this.kontrolEt(tx, [data], null)
      return tx.uretimHareket.create({ data })
    })
  }

  async topluOlustur(kayitlar: CreateUretimHareketDto[]) {
    const gecerli = (kayitlar ?? []).filter((k) => k?.siparisNo && k?.modelKod && k?.islemKod)
    if (gecerli.length === 0) throw new BadRequestException('Hareket kaydı girilmelidir')
    const dataList = gecerli.map((k) => this.toData(k))
    return this.prisma.$transaction(async (tx) => {
      await this.kontrolEt(tx, dataList, null)
      const created: UretimHareket[] = []
      for (const data of dataList) {
        created.push(await tx.uretimHareket.create({ data }))
      }
      return created
    })
  }

  async update(id: number, dto: UpdateUretimHareketDto) {
    return this.prisma.$transaction(async (tx) => {
      const mevcut = await tx.uretimHareket.findUnique({ where: { id } })
      if (!mevcut) throw new NotFoundException('Üretim hareketi bulunamadı')
      const data = this.toData(dto)
      const bagliBelgeler = await tx.uretimHareketBelge.aggregate({
        where: { uretimHareketId: id },
        _sum: { miktar: true },
      })
      const bagliMiktar = Number(bagliBelgeler._sum.miktar ?? 0)
      if (bagliMiktar > 0 && data.miktar < bagliMiktar) {
        throw new BadRequestException(
          `Bu üretim hareketine bağlı ${bagliMiktar} adet belge var. Miktar bundan küçük olamaz.`,
        )
      }
      await this.kontrolEt(tx, [data], id)
      return tx.uretimHareket.update({ where: { id }, data })
    })
  }

  async remove(id: number) {
    await this.findOne(id)
    const bagli = await this.prisma.uretimHareketBelge.count({ where: { uretimHareketId: id } })
    if (bagli > 0) {
      throw new BadRequestException(
        'Bu üretim hareketine bağlı irsaliye/fatura kalemleri var. Önce bağlı belgeleri silin.',
      )
    }
    return this.prisma.uretimHareket.delete({ where: { id } })
  }

  // Hizmet operasyonu sevki/gelen fiş modalı için adaylar:
  // yön + cari eşleşen, işlemi hizmet kartlı (Islem.hizmetMalzemeId dolu), kalanı > 0 hareketler.
  async hizmetAdaylari(yonRaw?: string, cariHesapIdRaw?: string) {
    const yon: 'gidis' | 'gelis' = yonRaw === 'gelis' ? 'gelis' : 'gidis'
    const cariHesapId = Number(cariHesapIdRaw)
    if (!Number.isFinite(cariHesapId) || cariHesapId <= 0) {
      throw new BadRequestException('Cari hesap seçilmelidir')
    }
    const cari = await this.prisma.cariHesap.findUnique({
      where: { id: cariHesapId },
      select: { id: true, kod: true },
    })
    if (!cari) throw new BadRequestException('Cari hesap bulunamadı')

    const islemMap = await hizmetIslemMap(this.prisma)
    if (islemMap.size === 0) return []

    const hareketler = await this.prisma.uretimHareket.findMany({
      where: { yon, cariKod: cari.kod },
      orderBy: [{ tarih: 'desc' }, { id: 'desc' }],
    })
    const adaylar = hareketler.filter((h) => islemMap.has(normKod(h.islemKod)))
    if (adaylar.length === 0) return []

    // Sipariş kaleminin ilk rengi (siparisNo + modelKod eşleşmesiyle).
    const ilkRenkMap = await siparisIlkRenkHaritasi(this.prisma, adaylar.map((h) => h.siparisNo))

    const ids = adaylar.map((h) => h.id)
    const baglilar = await this.prisma.uretimHareketBelge.groupBy({
      by: ['uretimHareketId'],
      where: { uretimHareketId: { in: ids } },
      _sum: { miktar: true },
    })
    const bagliMap = new Map(baglilar.map((b) => [b.uretimHareketId, Number(b._sum.miktar ?? 0)]))

    const ropIds = [...new Set(adaylar.map((h) => h.rotaOperasyonId).filter((v): v is number => v != null))]
    const ropFiyatMap = new Map<number, number | null>()
    if (ropIds.length > 0) {
      const roplar = await this.prisma.rotaOperasyon.findMany({
        where: { id: { in: ropIds } },
        select: { id: true, birimFiyat: true },
      })
      for (const rop of roplar) ropFiyatMap.set(rop.id, rop.birimFiyat == null ? null : Number(rop.birimFiyat))
    }

    const sonuc: Record<string, unknown>[] = []
    for (const h of adaylar) {
      const bagli = bagliMap.get(h.id) ?? 0
      const kalan = Math.max(0, h.miktar - bagli)
      if (kalan <= 0) continue
      const islem = islemMap.get(normKod(h.islemKod))!
      const hm = islem.hizmetMalzeme
      const ropFiyat = h.rotaOperasyonId != null ? ropFiyatMap.get(h.rotaOperasyonId) : null
      const birimFiyat = ropFiyat ?? (h.birimFiyat == null ? null : Number(h.birimFiyat))
      sonuc.push({
        ...h,
        birimFiyat,
        dovizKuru: h.dovizKuru == null ? null : Number(h.dovizKuru),
        bagliMiktar: bagli,
        kalan,
        hizmetMalzemeId: hm?.id ?? islem.hizmetMalzemeId,
        hizmetMalzemeKod: hm?.kod ?? null,
        hizmetMalzemeAd: hm?.ad ?? null,
        kdv: kdvOraniCoz(hm?.kdvGenel),
        kdvDahil: hm?.kdvDahil ?? false,
        ilkRenk: ilkRenkMap.get(`${h.siparisNo}||${h.modelKod}`) ?? '',
        oneriAciklama: `${h.siparisNo} / ${h.modelKod} / ${h.renkAd} / ${h.beden} — ${h.islemAd} (${h.kalite})`,
      })
    }
    return sonuc
  }

  private async kontrolEt(tx: Prisma.TransactionClient, kayitlar: HareketData[], haricId: number | null) {
    const parametre = await tx.parametre.findUnique({
      where: { grup_anahtar: { grup: PARAMETRE_GRUP, anahtar: PARAMETRE_ANAHTAR } },
      select: { deger: true },
    })
    if (parametre?.deger !== 'true') return

    const planlanan: HareketData[] = []
    for (const data of kayitlar) {
      await this.kayitKontrolEt(tx, data, haricId, planlanan)
      planlanan.push(data)
    }
  }

  private async kayitKontrolEt(
    tx: Prisma.TransactionClient,
    data: HareketData,
    haricId: number | null,
    planlanan: HareketData[],
  ) {
    const islemKod = normKod(data.islemKod)
    const yon = yonOf(data.yon)
    const miktar = Math.trunc(Number(data.miktar) || 0)

    const dbKayitlar = await tx.uretimHareket.findMany({
      where: {
        siparisNo: data.siparisNo,
        modelKod: data.modelKod,
        renkAd: data.renkAd,
        beden: data.beden,
      },
      select: { id: true, islemKod: true, yon: true, miktar: true, cariKod: true },
    })
    const kayitlar: HareketSatiri[] = [
      ...dbKayitlar
        .filter((h) => h.id !== haricId)
        .map((h) => ({ islemKod: h.islemKod, yon: h.yon, miktar: h.miktar, cariKod: h.cariKod })),
      ...planlanan
        .filter(
          (h) =>
            h.siparisNo === data.siparisNo &&
            h.modelKod === data.modelKod &&
            h.renkAd === data.renkAd &&
            h.beden === data.beden,
        )
        .map((h) => ({
          islemKod: h.islemKod,
          yon: h.yon,
          miktar: Math.trunc(Number(h.miktar) || 0),
          cariKod: h.cariKod,
        })),
    ]
    const ayniIslem = (h: HareketSatiri) => normKod(h.islemKod) === islemKod

    if (yon === 'gelis') {
      const ilgili = kayitlar.filter((h) => ayniIslem(h))
      const giden = ilgili.filter((h) => yonOf(h.yon) === 'gidis').reduce((s, h) => s + h.miktar, 0)
      const gelen = ilgili.filter((h) => yonOf(h.yon) === 'gelis').reduce((s, h) => s + h.miktar, 0)
      const kalan = Math.max(0, giden - gelen)
      if (miktar > kalan) {
        throw new BadRequestException(
          `${data.beden} bedeni için ${data.islemAd} gelen miktarı giden miktarını aşıyor — kalan: ${kalan} adet`,
        )
      }
    }

    if (yon === 'gidis' && islemKod !== 'KESIM') {
      const onceki = await this.oncekiAsamaMiktar(tx, data, haricId, planlanan)
      const mevcutGiden = kayitlar
        .filter((h) => ayniIslem(h) && yonOf(h.yon) === 'gidis')
        .reduce((s, h) => s + h.miktar, 0)
      const kalan = Math.max(0, onceki.miktar - mevcutGiden)
      if (miktar > kalan) {
        throw new BadRequestException(
          `${data.beden} bedeni için ${data.islemAd} giden miktarı ${onceki.kaynak} miktarını aşıyor — kalan: ${kalan} adet`,
        )
      }
    }
  }

  private async oncekiAsamaMiktar(
    tx: Prisma.TransactionClient,
    data: HareketData,
    haricId: number | null,
    planlanan: HareketData[],
  ): Promise<{ miktar: number; kaynak: string }> {
    const operasyonAlanlari = { id: true, sira: true, operasyonKodu: true, operasyonAdi: true } as const
    type RotaBilgi = {
      operasyonlar: { id: number; sira: number; operasyonKodu: string; operasyonAdi: string | null }[]
    }

    let rota: RotaBilgi | null = null
    if (data.rotaKod) {
      rota = await tx.rota.findUnique({
        where: { kod: data.rotaKod },
        select: { operasyonlar: { select: operasyonAlanlari } },
      })
    }
    if (!rota && data.rotaOperasyonId != null) {
      const ro = await tx.rotaOperasyon.findUnique({
        where: { id: data.rotaOperasyonId },
        select: {
          rota: {
            select: { operasyonlar: { select: operasyonAlanlari } },
          },
        },
      })
      rota = ro?.rota ?? null
    }
    if (!rota) {
      const model = await tx.malzeme.findUnique({ where: { kod: data.modelKod }, select: { operasyonKodu: true } })
      const rotaKod = model?.operasyonKodu?.trim()
      if (rotaKod) {
        rota = await tx.rota.findUnique({
          where: { kod: rotaKod },
          select: { operasyonlar: { select: operasyonAlanlari } },
        })
      }
    }

    const operasyonlar = rota?.operasyonlar
      ? [...rota.operasyonlar].sort((a, b) => a.sira - b.sira || a.id - b.id)
      : []
    const islemKod = normKod(data.islemKod)
    let seciliIndex = data.rotaOperasyonId != null
      ? operasyonlar.findIndex((o) => o.id === data.rotaOperasyonId)
      : -1
    if (seciliIndex < 0) {
      seciliIndex = operasyonlar.findIndex((o) => normKod(o.operasyonKodu) === islemKod)
    }

    let oncekiOp: (typeof operasyonlar)[number] | null = null
    if (seciliIndex >= 0) {
      for (let i = seciliIndex - 1; i >= 0; i--) {
        if (normKod(operasyonlar[i].operasyonKodu) !== 'KESIM') {
          oncekiOp = operasyonlar[i]
          break
        }
      }
    }

    if (oncekiOp) {
      const prevKod = normKod(oncekiOp.operasyonKodu)
      const dbGelenler = await tx.uretimHareket.findMany({
        where: {
          siparisNo: data.siparisNo,
          modelKod: data.modelKod,
          renkAd: data.renkAd,
          beden: data.beden,
          yon: 'gelis',
        },
        select: { id: true, islemKod: true, miktar: true },
      })
      const dbMiktar = dbGelenler
        .filter((h) => h.id !== haricId && normKod(h.islemKod) === prevKod)
        .reduce((s, h) => s + h.miktar, 0)
      const planlananMiktar = planlanan
        .filter(
          (h) =>
            h.siparisNo === data.siparisNo &&
            h.modelKod === data.modelKod &&
            h.renkAd === data.renkAd &&
            h.beden === data.beden &&
            yonOf(h.yon) === 'gelis' &&
            normKod(h.islemKod) === prevKod,
        )
        .reduce((s, h) => s + Math.trunc(Number(h.miktar) || 0), 0)
      return {
        miktar: dbMiktar + planlananMiktar,
        kaynak: oncekiOp.operasyonAdi?.trim() || oncekiOp.operasyonKodu,
      }
    }

    const kesimler = await tx.kesim.findMany({
      where: {
        siparisNo: data.siparisNo,
        modelKod: data.modelKod,
        renkAd: data.renkAd,
        beden: data.beden,
      },
      select: { kesilenMiktar: true },
    })
    return {
      miktar: kesimler.reduce((s, k) => s + k.kesilenMiktar, 0),
      kaynak: 'kesim',
    }
  }

  private toData(dto: CreateUretimHareketDto): HareketData {
    return {
      siparisNo: dto.siparisNo,
      modelKod: dto.modelKod,
      modelAd: dto.modelAd ?? null,
      renkAd: dto.renkAd || '-',
      beden: dto.beden || '-',
      rotaKod: dto.rotaKod ?? null,
      rotaOperasyonId: dto.rotaOperasyonId ?? null,
      islemKod: dto.islemKod,
      islemAd: dto.islemAd || dto.islemKod,
      yon: dto.yon === 'gelis' ? 'gelis' : 'gidis',
      miktar: Math.trunc(Number(dto.miktar) || 0),
      kalite: dto.kalite || 'Sağlam',
      birimFiyat: dto.birimFiyat == null ? null : Number(dto.birimFiyat),
      dovizCinsi: dto.dovizCinsi || 'TL',
      dovizKuru: dto.dovizKuru == null ? null : Number(dto.dovizKuru),
      cariKod: dto.cariKod ?? null,
      cariAd: dto.cariAd ?? null,
      tarih: dto.tarih ? new Date(dto.tarih) : new Date(),
      aciklama: dto.aciklama ?? null,
      barkod: dto.barkod ?? null,
      kayitYapan: dto.kayitYapan ?? null,
      olusturanKullanici: dto.olusturanKullanici ?? null,
    }
  }
}
