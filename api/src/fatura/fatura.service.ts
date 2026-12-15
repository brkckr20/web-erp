import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { randomUUID } from 'crypto'
import { PrismaService } from '../prisma/prisma.service'
import { stokTipiTamamlandi } from '../irsaliye/irsaliye.service'
import { CreateFaturaDto } from './dto/create-fatura.dto'
import { UpdateFaturaDto } from './dto/create-fatura.dto'
import { hizmetBelgeBaglantisiniYaz } from '../uretim-hareket/hizmet-baglanti'

function padNo(n: number): string {
  return n.toString().padStart(8, '0')
}

const FATURA_BORC_TIPLERI = new Set(['120', '121', '138', '126', '192', '8', '125', '123', '122', '124', '133', '139'])
const FATURA_ALACAK_TIPLERI = new Set(['2', '3', '4', '12', '23', '1', '22', '7', '9', '92', '11'])
const FATURA_CARI_HAREKET_ATLA = new Set(['134', '5', '6'])

// İrsaliyeden gelen kalemde miktar tarafı kilitlidir: malzeme + miktar alanları
// her kayıtta kaynak irsaliye kaleminden kopyalanır, istemci değeri yok sayılır.
// Fiyat tarafı (birimFiyat/doviz/kdv/satirTutari) faturaya özeldir, istemciden alınır.
const KALEM_INCLUDE = {
  malzeme: true,
  irsaliyeKalem: true,
  varyant1Renk: true,
  varyant2Renk: true,
  boyahaneRenk: true,
  uretimHareketBelgeleri: true,
} as const

const FATURA_INCLUDE = {
  cariHesap: true,
  depo: true,
  fasonTipi: true,
  kalemler: { include: KALEM_INCLUDE },
} as const

@Injectable()
export class FaturaService {
  constructor(private prisma: PrismaService) {}

  async nextFaturaNo(faturaTipi: string): Promise<{ faturaNo: string }> {
    const last = await this.prisma.fatura.findFirst({
      where: { faturaTipi },
      orderBy: { faturaNo: 'desc' },
      select: { faturaNo: true },
    })
    let next = 1
    if (last?.faturaNo) {
      const parsed = parseInt(last.faturaNo, 10)
      if (!isNaN(parsed)) next = parsed + 1
    }
    return { faturaNo: padNo(next) }
  }

  findAll(faturaTipi?: string) {
    const where: any = {}
    if (faturaTipi) {
      const tipler = faturaTipi.split(',').map((t) => t.trim())
      where.faturaTipi = { in: tipler }
    }
    return this.prisma.fatura.findMany({
      where,
      orderBy: [{ faturaTipi: 'asc' }, { faturaNo: 'desc' }],
      include: FATURA_INCLUDE,
    })
  }

  async findOne(id: number) {
    const fatura = await this.prisma.fatura.findUnique({
      where: { id },
      include: FATURA_INCLUDE,
    })
    if (!fatura) throw new NotFoundException('Fatura bulunamadı')
    return this.withIrsaliyeler(this.prisma, fatura)
  }

  // İrsaliye kartındaki "Fatura : <no>" rozetinden fatura açmak için (tip+no unique).
  async findByNo(faturaTipi: string, faturaNo: string) {
    const fatura = await this.prisma.fatura.findUnique({
      where: { faturaTipi_faturaNo: { faturaTipi, faturaNo } },
      include: FATURA_INCLUDE,
    })
    if (!fatura) throw new NotFoundException('Fatura bulunamadı')
    return this.withIrsaliyeler(this.prisma, fatura)
  }

  // Fatura kartındaki "Entegrasyon Bilgileri" kutusu için: faturaya bağlı irsaliyeler ve muhasebe fişi.
  private async withIrsaliyeler(client: any, fatura: any) {
    const [irsaliyeler, muhasebeFis] = await Promise.all([
      client.irsaliye.findMany({
        where: { faturaId: fatura.id },
        select: { id: true, irsaliyeTipi: true, irsaliyeNo: true },
        orderBy: { irsaliyeNo: 'asc' },
      }),
      client.muhasebeFis.findFirst({
        where: { kaynakTuru: 'FATURA', kaynakId: fatura.id },
        select: { id: true, fisTipi: true, fisNo: true, fisTarihi: true },
      }),
    ])
    return { ...fatura, irsaliyeler, muhasebeFis }
  }

  // Otomatik irsaliye dahil: tipin son nosundan +1 (8 haneli, irsaliye ile aynı kural).
  private async nextIrsaliyeNo(tx: any, irsaliyeTipi: string): Promise<string> {
    const last = await tx.irsaliye.findFirst({
      where: { irsaliyeTipi, irsaliyeNo: { not: null } },
      orderBy: { irsaliyeNo: 'desc' },
      select: { irsaliyeNo: true },
    })
    let next = 1
    if (last?.irsaliyeNo) {
      const parsed = parseInt(last.irsaliyeNo, 10)
      if (!isNaN(parsed)) next = parsed + 1
    }
    return padNo(next)
  }

  // İrsaliye kalemlerinden snapshot satır üretir (miktar tarafı kaynaktan).
  // FaturaKalem'de olmayan irsaliye-özel alanlar (sipariş bağı, kaynak izi,
  // fire, kumaş bilgileri) ayıklanır; sipariş izi irsaliyeKalemId üzerinden JOIN'lenir.
  private snapshotKalem(kaynak: any, fiyatOverride?: any) {
    const { id: _id, irsaliyeId: _irsaliyeId, irsaliye: _irsaliye, malzeme: _malzeme, varyant1Renk: _v1, varyant2Renk: _v2, boyahaneRenk: _br, faturaKalemleri: _fk, createdAt: _c, updatedAt: _u, fire: _fire, siparisKalemId: _sk, kaynakKalemId: _kk, kaynakIrsaliyeKalemId: _kik, istenenGram: _ig, istenenEn: _ie, kaliteYapilmayacak: _ky, ebat: _eb, topSayisi: _ts, sanalAgirlik: _sa, sanalMetre: _sm, sanalAdet: _sad, sanalTopSayisi: _sts, kkBarkodVar: _kkb, uretimHareketBelgeleri: _uhb, uretimHareketId: _uh, ...miktar } = kaynak
    return {
      ...miktar,
      irsaliyeKalemId: kaynak.id,
      birimFiyat: fiyatOverride?.birimFiyat ?? kaynak.birimFiyat,
      doviz: fiyatOverride?.doviz ?? kaynak.doviz,
      kdv: fiyatOverride?.kdv ?? kaynak.kdv,
      kdvDahil: fiyatOverride?.kdvDahil ?? kaynak.kdvDahil,
      iskontoOrani: fiyatOverride?.iskontoOrani ?? kaynak.iskontoOrani,
      iskontoTutari: fiyatOverride?.iskontoTutari ?? kaynak.iskontoTutari,
      satirTutari: fiyatOverride?.satirTutari ?? kaynak.satirTutari,
      uuid: randomUUID(),
    }
  }

  async create(dto: CreateFaturaDto) {
    this.dogrulaCariHesap(dto.faturaTipi, dto.cariHesapId)
    await this.kontrolCariRisk(dto.faturaTipi, dto.cariHesapId, dto.kalemler ?? [])
    const data: any = { ...dto }
    await this.resolveMasrafYeri(this.prisma, data)
    if (dto.faturaTarihi) data.faturaTarihi = new Date(dto.faturaTarihi)
    if (dto.sevkTarihi) data.sevkTarihi = new Date(dto.sevkTarihi)
    if (dto.kayitTarihi) data.kayitTarihi = new Date(dto.kayitTarihi)
    if (dto.guncellemeTarihi) data.guncellemeTarihi = new Date(dto.guncellemeTarihi)
    const kalemler = dto.kalemler ?? []
    const irsaliyeIds = dto.irsaliyeIds ?? []
    delete data.kalemler
    delete data.irsaliyeIds

    return this.prisma.$transaction(async (tx) => {
      const fatura = await tx.fatura.create({ data })
      const faturaCari = fatura.cariHesapId
        ? await tx.cariHesap.findUnique({ where: { id: fatura.cariHesapId }, select: { kod: true } })
        : null
      const cariKod = faturaCari?.kod ?? null

      // 1) Fatura kartından çoklu irsaliye bağlama: kalemler snapshot alınır.
      if (irsaliyeIds.length > 0) {
        const kaynaklar = await tx.irsaliyeKalem.findMany({
          where: { irsaliyeId: { in: irsaliyeIds } },
        })
        // Aynı irsaliye ikinci faturaya bağlanamaz (kısmi fatura askıda).
        const bagli = await tx.faturaKalem.findMany({
          where: { irsaliyeKalemId: { in: kaynaklar.map((k) => k.id) } },
          select: { irsaliyeKalemId: true },
        })
        if (bagli.length > 0)
          throw new BadRequestException('Seçilen irsaliyelerden bazıları zaten faturaya bağlı')
        for (const kaynak of kaynaklar) {
          await tx.faturaKalem.create({ data: { ...this.snapshotKalem(kaynak), faturaId: fatura.id } as any })
        }
        await tx.irsaliye.updateMany({
          where: { id: { in: irsaliyeIds } },
          data: { faturaNo: fatura.faturaNo, faturaTarihi: fatura.faturaTarihi },
        })
      }

      // 2) Kalemler: irsaliye bağlantılı olanlarda miktar tarafı kaynaktan kopyalanır.
      for (const k of kalemler) {
        let kalemData: any = { ...k }
        delete kalemData.id
        delete kalemData.fatura
        delete kalemData.malzeme
        delete kalemData.uretimHareketId
        delete kalemData.uretimHareketBelgeleri
        if (k.irsaliyeKalemId && (k as any).uretimHareketId != null) {
          throw new BadRequestException('İrsaliye bağlantılı fatura kaleminde üretim hareketi bağlantısı kullanılamaz')
        }
        if (k.irsaliyeKalemId) {
          const kaynak = await tx.irsaliyeKalem.findUnique({ where: { id: k.irsaliyeKalemId } })
          if (!kaynak) throw new BadRequestException(`İrsaliye kalemi bulunamadı: ${k.irsaliyeKalemId}`)
          const kullanim = await tx.faturaKalem.findFirst({ where: { irsaliyeKalemId: k.irsaliyeKalemId } })
          if (kullanim) throw new BadRequestException('Bu irsaliye kalemi zaten faturaya bağlı')
          kalemData = this.snapshotKalem(kaynak, k)
          const irs = await tx.irsaliye.findUnique({ where: { id: kaynak.irsaliyeId }, select: { id: true, faturaNo: true } })
          if (irs && !irs.faturaNo) {
            await tx.irsaliye.update({
              where: { id: irs.id },
              data: { faturaNo: fatura.faturaNo, faturaTarihi: fatura.faturaTarihi },
            })
          }
        } else {
          kalemData.uuid = kalemData.uuid ?? randomUUID()
        }
        const olusan = await tx.faturaKalem.create({ data: { ...kalemData, faturaId: fatura.id } as any })
        if ((k as any).uretimHareketId != null) {
          await hizmetBelgeBaglantisiniYaz(tx, {
            kalem: k,
            faturaKalemId: olusan.id,
            yon: 'gelis',
            cariKod,
          })
        }
      }

      // 3) Direkt fatura (irsaliye bağlantısı yok): aynı tip + alt tipte otomatik irsaliye oluşur.
      //    No, tipin son nosundan alınır (normal irsaliye gibi); faturadan geldiği faturaId'den belli olur.
      //    Stoku oynatan taraf bu irsaliyedir.
      const baglantiVar = irsaliyeIds.length > 0 || kalemler.some((k) => k.irsaliyeKalemId)
      if (!baglantiVar && kalemler.length > 0) {
        const otoKalemler = kalemler.map((k: any) => {
          const { id: _id, irsaliyeKalemId: _ik, faturaId: _f, uuid: _u, malzeme: _m, uretimHareketId: _uh, uretimHareketBelgeleri: _uhb, ...rest } = k
          return { ...rest, uuid: randomUUID() }
        })
        await tx.irsaliye.create({
          data: {
            irsaliyeNo: await this.nextIrsaliyeNo(tx, fatura.faturaTipi),
            irsaliyeTipi: fatura.faturaTipi,
            irsaliyeTarihi: fatura.faturaTarihi,
            faturaNo: fatura.faturaNo,
            faturaTarihi: fatura.faturaTarihi,
            faturaId: fatura.id,
            sevkNo: fatura.sevkNo,
            sevkTarihi: fatura.sevkTarihi,
            aciklama: fatura.aciklama,
            ...(fatura.cariHesapId ? { cariHesap: { connect: { id: fatura.cariHesapId } } } : {}),
            ...(fatura.depoId ? { depo: { connect: { id: fatura.depoId } } } : {}),
            ...(fatura.fasonTipiId ? { fasonTipi: { connect: { id: fatura.fasonTipiId } } } : {}),
            kayitYapan: fatura.kayitYapan,
            // Direkt faturadan doğan stok fişi de tamamlanmış sayılır.
            tamamlandi: stokTipiTamamlandi(fatura.faturaTipi),
            kalemler: { create: otoKalemler as any },
          } as any,
        })
      }

      await this.syncCariHareket(tx, fatura.id)
      const kayit = await tx.fatura.findUnique({ where: { id: fatura.id }, include: FATURA_INCLUDE })
      return this.withIrsaliyeler(tx, kayit)
    })
  }

  async update(id: number, dto: UpdateFaturaDto) {
    const mevcut = await this.findOne(id)
    const faturaTipi = dto.faturaTipi ?? mevcut.faturaTipi
    const cariHesapIdGelen = dto.cariHesapId ?? mevcut.cariHesapId
    this.dogrulaCariHesap(faturaTipi, cariHesapIdGelen)
    const kontrolKalemler = (dto as any).kalemler ?? (mevcut as any).kalemler ?? []
    await this.kontrolCariRisk(faturaTipi, cariHesapIdGelen, kontrolKalemler, id)
    const data: any = { ...dto }
    if (dto.faturaTarihi) data.faturaTarihi = new Date(dto.faturaTarihi)
    if (dto.sevkTarihi) data.sevkTarihi = new Date(dto.sevkTarihi)
    if (dto.kayitTarihi) data.kayitTarihi = new Date(dto.kayitTarihi)
    if (dto.guncellemeTarihi) data.guncellemeTarihi = new Date(dto.guncellemeTarihi)
    const kalemler = (dto as any).kalemler
    delete data.kalemler
    delete data.irsaliyeIds

    // cari/depo/fason FK'ları scalar olarak bırakılır (unchecked update). Relation
    // connect/disconnect kullanılırsa Prisma "checked" input'a geçer ve masrafYeriId
    // scalar FK'sı "Unknown argument" ile reddedilir. Boş değer null gönderilerek
    // bağ koparılır. DTO'da olmayan alanlar zaten data'ya girmez (değişmez).
    if ('cariHesapId' in dto) data.cariHesapId = dto.cariHesapId ?? null
    if ('depoId' in dto) data.depoId = dto.depoId ?? null
    if ('fasonTipiId' in dto) data.fasonTipiId = dto.fasonTipiId ?? null
    await this.resolveMasrafYeri(this.prisma, data)

    return this.prisma.$transaction(async (tx) => {
      await tx.fatura.update({ where: { id }, data })
      const guncelFaturaCari = await tx.fatura.findUnique({
        where: { id },
        select: { cariHesap: { select: { kod: true } } },
      })
      const cariKod = guncelFaturaCari?.cariHesap?.kod ?? null
      if (Array.isArray(kalemler)) {
        const mevcut = await tx.faturaKalem.findMany({
          where: { faturaId: id },
          select: {
            id: true,
            irsaliyeKalemId: true,
            uretimHareketBelgeleri: { select: { id: true, uretimHareketId: true, miktar: true } },
          },
        })
        const mevcutById = new Map(mevcut.map((m) => [m.id, m]))
        const gelenIds = new Set<number>()

        for (const k of kalemler) {
          const kalemId = typeof k.id === 'number' ? k.id : null
          let eskiBelgeler: { id: number; uretimHareketId: number; miktar: number }[] = []
          if (kalemId) {
            const eskiKalem = mevcutById.get(kalemId)
            if (!eskiKalem) {
              throw new BadRequestException(`Fatura kalemi bulunamadı: ${kalemId}`)
            }
            eskiBelgeler = eskiKalem.uretimHareketBelgeleri
            gelenIds.add(kalemId)
          }

          let kalemData: any = { ...k }
          delete kalemData.id
          delete kalemData.fatura
          delete kalemData.malzeme
          delete kalemData.faturaId
          delete kalemData.uretimHareketId
          delete kalemData.uretimHareketBelgeleri

          if (k.irsaliyeKalemId && (k as any).uretimHareketId != null) {
            throw new BadRequestException('İrsaliye bağlantılı fatura kaleminde üretim hareketi bağlantısı kullanılamaz')
          }

          if (k.irsaliyeKalemId) {
            const kaynak = await tx.irsaliyeKalem.findUnique({ where: { id: k.irsaliyeKalemId } })
            if (!kaynak) throw new BadRequestException(`İrsaliye kalemi bulunamadı: ${k.irsaliyeKalemId}`)
            const baskaKullanim = await tx.faturaKalem.findFirst({
              where: { irsaliyeKalemId: k.irsaliyeKalemId, faturaId: { not: id } },
              select: { id: true },
            })
            if (baskaKullanim) throw new BadRequestException('Bu irsaliye kalemi zaten faturaya bağlı')
            kalemData = this.snapshotKalem(kaynak, k)
            const irs = await tx.irsaliye.findUnique({ where: { id: kaynak.irsaliyeId }, select: { id: true, faturaNo: true } })
            if (irs && !irs.faturaNo) {
              const guncelFatura = await tx.fatura.findUnique({ where: { id }, select: { faturaNo: true, faturaTarihi: true } })
              await tx.irsaliye.update({
                where: { id: irs.id },
                data: { faturaNo: guncelFatura?.faturaNo, faturaTarihi: guncelFatura?.faturaTarihi },
              })
            }
          } else {
            kalemData.uuid = kalemData.uuid ?? randomUUID()
          }

          let hedefFaturaKalemId: number
          if (kalemId) {
            await tx.faturaKalem.update({ where: { id: kalemId }, data: kalemData as any })
            hedefFaturaKalemId = kalemId
          } else {
            const olusan = await tx.faturaKalem.create({ data: { ...kalemData, faturaId: id } as any })
            gelenIds.add(olusan.id)
            hedefFaturaKalemId = olusan.id
          }

          if (k.irsaliyeKalemId) {
            if (eskiBelgeler.length > 0) {
              await tx.uretimHareketBelge.deleteMany({ where: { faturaKalemId: hedefFaturaKalemId } })
            }
          } else if ((k as any).uretimHareketId !== undefined || eskiBelgeler.length > 0) {
            await hizmetBelgeBaglantisiniYaz(tx, {
              kalem: k,
              mevcutBelgeler: eskiBelgeler,
              faturaKalemId: hedefFaturaKalemId,
              yon: 'gelis',
              cariKod,
            })
          }
        }

        const silinecekler = mevcut.filter((m) => !gelenIds.has(m.id))
        if (silinecekler.length > 0) {
          const silinecekIrsaliyeKalemIds = silinecekler
            .map((m) => m.irsaliyeKalemId)
            .filter((x): x is number => x != null)
          const silinecekFaturaKalemIds = silinecekler.map((m) => m.id)
          await tx.uretimHareketBelge.deleteMany({ where: { faturaKalemId: { in: silinecekFaturaKalemIds } } })
          await tx.faturaKalem.deleteMany({ where: { id: { in: silinecekFaturaKalemIds } } })
          if (silinecekIrsaliyeKalemIds.length > 0) {
            const etkilenenKalemler = await tx.irsaliyeKalem.findMany({
              where: { id: { in: silinecekIrsaliyeKalemIds } },
              select: { irsaliyeId: true },
            })
            const etkilenenIrsaliyeIds = [...new Set(etkilenenKalemler.map((k) => k.irsaliyeId))]
            for (const irsId of etkilenenIrsaliyeIds) {
              const kalan = await tx.faturaKalem.count({
                where: { faturaId: id, irsaliyeKalem: { irsaliyeId: irsId } },
              })
              if (kalan === 0) {
                await tx.irsaliye.update({
                  where: { id: irsId },
                  data: { faturaNo: null, faturaTarihi: null },
                })
              }
            }
          }
        }
      }
      await this.syncCariHareket(tx, id)
      const kayit = await tx.fatura.findUnique({ where: { id }, include: FATURA_INCLUDE })
      return this.withIrsaliyeler(tx, kayit)
    })
  }

  async remove(id: number) {
    await this.findOne(id)
    return this.prisma.$transaction(async (tx) => {
      // Bağlı irsaliyelerin referansını temizlemeden önce kalem bağlarını topla.
      const bagliKalemler = await tx.faturaKalem.findMany({
        where: { faturaId: id, irsaliyeKalemId: { not: null } },
        select: { irsaliyeKalemId: true },
      })
      const bagliIrsaliyeKalemIds = bagliKalemler.map((k) => k.irsaliyeKalemId as number)
      let bagliIrsaliyeIds: number[] = []
      if (bagliIrsaliyeKalemIds.length > 0) {
        const kalemler = await tx.irsaliyeKalem.findMany({
          where: { id: { in: bagliIrsaliyeKalemIds } },
          select: { irsaliyeId: true },
        })
        bagliIrsaliyeIds = [...new Set(kalemler.map((k) => k.irsaliyeId))]
      }
      const faturaKalemIds = (await tx.faturaKalem.findMany({ where: { faturaId: id }, select: { id: true } })).map((k) => k.id)
      if (faturaKalemIds.length > 0) {
        await tx.uretimHareketBelge.deleteMany({ where: { faturaKalemId: { in: faturaKalemIds } } })
      }
      await tx.faturaKalem.deleteMany({ where: { faturaId: id } })
      // Sadece otomatik oluşan irsaliyeler silinir (faturaId işaretli).
      const oto = await tx.irsaliye.findMany({ where: { faturaId: id }, select: { id: true } })
      const otoIds = oto.map((o) => o.id)
      if (otoIds.length > 0) {
        await tx.uretimHareketBelge.deleteMany({ where: { irsaliyeKalem: { irsaliyeId: { in: otoIds } } } })
        await tx.irsaliyeKalem.deleteMany({ where: { irsaliyeId: { in: otoIds } } })
        await tx.irsaliye.deleteMany({ where: { id: { in: otoIds } } })
      }
      // İrsaliyeden oluşan faturalarda bağlı irsaliyelerin fatura referansı temizlenir.
      if (bagliIrsaliyeIds.length > 0) {
        await tx.irsaliye.updateMany({
          where: { id: { in: bagliIrsaliyeIds } },
          data: { faturaNo: null, faturaTarihi: null },
        })
      }
      await tx.muhasebeFis.deleteMany({ where: { kaynakTuru: 'FATURA', kaynakId: id } })
      const fisIds = (await tx.cariHesapHareket.findMany({
        where: { belgeTuru: 'FATURA', belgeId: id },
        select: { fisId: true },
      })).map((h: any) => h.fisId).filter((x: any): x is number => x != null)
      if (fisIds.length > 0) await tx.cariHesapFis.deleteMany({ where: { id: { in: fisIds } } }).catch(() => null)
      await tx.cariHesapHareket.deleteMany({ where: { belgeTuru: 'FATURA', belgeId: id } })
      return tx.fatura.delete({ where: { id } })
    })
  }

  // Fatura kartından bağlanabilir irsaliyeler: otomatik oluşanlar hariç,
  // hiçbir kalemi faturaya bağlı olmayanlar.
  baglanabilirIrsaliyeler(cariHesapId?: number) {
    return this.prisma.irsaliye.findMany({
      where: {
        ...(cariHesapId ? { cariHesapId } : {}),
        faturaId: null,
        kalemler: { none: { faturaKalemleri: { some: {} } } },
      },
      orderBy: [{ irsaliyeTarihi: 'desc' }],
      include: { cariHesap: true, depo: true, kalemler: { include: { malzeme: true } } },
    })
  }

  private dogrulaCariHesap(faturaTipi: string, cariHesapId?: number | null) {
    if (FATURA_CARI_HAREKET_ATLA.has(faturaTipi)) return
    if (!cariHesapId) throw new BadRequestException('Cari hesap seçilmelidir')
  }

  private async resolveMasrafYeri(db: any, data: any) {
    const hasId = 'masrafYeriId' in data
    const hasKod = 'masrafYeri' in data
    if (!hasId && !hasKod) return
    const id = hasId ? (data.masrafYeriId ?? null) : null
    const kod = hasKod ? ((data.masrafYeri ?? '')?.toString().trim() || null) : null
    delete data.masrafYeriId
    if (id != null) {
      const kayit = await db.masrafYeri.findUnique({ where: { id: Number(id) } })
      if (!kayit) throw new BadRequestException('Masraf yeri bulunamadı')
      if (!kayit.kullanimda) throw new BadRequestException('Masraf yeri pasif')
      data.masrafYeriId = kayit.id
      data.masrafYeri = kayit.kod
      return
    }
    if (kod) {
      const kayit = await db.masrafYeri.findUnique({ where: { kod } })
      if (!kayit) throw new BadRequestException('Masraf yeri bulunamadı')
      if (!kayit.kullanimda) throw new BadRequestException('Masraf yeri pasif')
      data.masrafYeriId = kayit.id
      data.masrafYeri = kayit.kod
      return
    }
    data.masrafYeriId = null
    data.masrafYeri = null
  }

  private async kontrolCariRisk(faturaTipi: string, cariHesapId: number | null | undefined, kalemler: any[], haricFaturaId?: number) {
    if (!cariHesapId || FATURA_CARI_HAREKET_ATLA.has(faturaTipi)) return
    const [riskParam, vadeParam, cari] = await Promise.all([
      this.prisma.parametre.findUnique({ where: { grup_anahtar: { grup: 'cari', anahtar: 'riskLimitKontrol' } } }),
      this.prisma.parametre.findUnique({ where: { grup_anahtar: { grup: 'cari', anahtar: 'vadeKontrol' } } }),
      this.prisma.cariHesap.findUnique({ where: { id: cariHesapId }, select: { riskLimiti: true, ad: true, kod: true } }),
    ])
    const riskKontrol = riskParam?.deger || 'uyar'
    const vadeKontrol = vadeParam?.deger || 'uyar'

    // Risk limiti: cari borç bakiyesi + bu faturanın borç etkisi
    if (riskKontrol !== 'izin' && cari?.riskLimiti != null) {
      const limit = new Prisma.Decimal(cari.riskLimiti as any)
      if (limit.gt(0)) {
        const bakiye = await this.prisma.muhasebeFisSatir.aggregate({
          where: { cariHesapId },
          _sum: { borc: true, alacak: true },
        })
        const mevcutBorc = new Prisma.Decimal(bakiye._sum.borc ?? 0).sub(new Prisma.Decimal(bakiye._sum.alacak ?? 0))
        let buFaturaEtkisi = new Prisma.Decimal(0)
        const yon = this.faturaCariYonu(faturaTipi)
        const tutar = (kalemler ?? []).reduce((acc: Prisma.Decimal, k: any) => acc.add(new Prisma.Decimal(Number(k?.satirTutari ?? 0))), new Prisma.Decimal(0))
        if (yon === 'BORC') buFaturaEtkisi = tutar
        else if (yon === 'ALACAK') buFaturaEtkisi = tutar.neg()
        // update'de eski fatura etkisini düş: mevcut mahsup fiş zaten bakiyede; en basit yol haric tutmamak, ama çift sayım olur.
        // Basit yaklaşım: update'te mevcut fatura'nın cari satırını bakiyeden düş.
        let eskiEtki = new Prisma.Decimal(0)
        if (haricFaturaId) {
          const eski = await this.prisma.muhasebeFisSatir.aggregate({
            where: { cariHesapId, fis: { kaynakTuru: 'FATURA', kaynakId: haricFaturaId } },
            _sum: { borc: true, alacak: true },
          })
          eskiEtki = new Prisma.Decimal(eski._sum.borc ?? 0).sub(new Prisma.Decimal(eski._sum.alacak ?? 0))
        }
        const yeniBakiye = mevcutBorc.sub(eskiEtki).add(buFaturaEtkisi)
        if (yeniBakiye.gt(limit)) {
          const msg = `Cari risk limiti aşıldı (${cari.kod} - ${cari.ad}). Limit: ${limit.toFixed(2)}, Bakiye: ${yeniBakiye.toFixed(2)}`
          if (riskKontrol === 'engelle') throw new BadRequestException(msg)
          throw new BadRequestException(`UYARI: ${msg}. Kayda devam için Muhasebe Parametreleri > Cari Kontroller'den "Risk limiti aşımı"nı İzin Ver yapın.`)
        }
      }
    }

    // Vade kontrolü: vadesi geçmiş açık borç var mı?
    if (vadeKontrol !== 'izin') {
      const bugun = new Date(); bugun.setHours(0, 0, 0, 0)
      const gecmis = await this.prisma.muhasebeFisSatir.findFirst({
        where: {
          cariHesapId,
          vadeTarihi: { lt: bugun },
          OR: [{ borc: { gt: 0 } }],
        },
        select: { id: true },
        orderBy: { vadeTarihi: 'asc' },
      })
      // Basit kontrol: vadesi geçmiş borç satırı var ve cari borç bakiyesi > 0
      if (gecmis) {
        const bakiye = await this.prisma.muhasebeFisSatir.aggregate({
          where: { cariHesapId },
          _sum: { borc: true, alacak: true },
        })
        const borcBakiye = new Prisma.Decimal(bakiye._sum.borc ?? 0).sub(new Prisma.Decimal(bakiye._sum.alacak ?? 0))
        if (borcBakiye.gt(0)) {
          const msg = `Carinin vadesi geçmiş açık borcu var (${cari?.kod ?? ''} - ${cari?.ad ?? ''})`
          if (vadeKontrol === 'engelle') throw new BadRequestException(msg)
          throw new BadRequestException(`UYARI: ${msg}. Kayda devam için Muhasebe Parametreleri > Cari Kontroller'den "Vadesi geçmiş borç"ü İzin Ver yapın.`)
        }
      }
    }
  }

  private faturaCariYonu(faturaTipi: string): 'BORC' | 'ALACAK' | null {
    if (FATURA_CARI_HAREKET_ATLA.has(faturaTipi)) return null
    if (FATURA_BORC_TIPLERI.has(faturaTipi)) return 'BORC'
    if (FATURA_ALACAK_TIPLERI.has(faturaTipi)) return 'ALACAK'
    return null
  }

  private async syncCariHareket(tx: any, faturaId: number) {
    const fatura = await tx.fatura.findUnique({
      where: { id: faturaId },
      include: {
        cariHesap: { select: { id: true, kod: true, ad: true, musteriHesapKodu: true, saticiHesapKodu: true } },
        kalemler: { select: { satirTutari: true, kdv: true, kdvDahil: true } },
      },
    })
    if (!fatura) return

    const yon = this.faturaCariYonu(fatura.faturaTipi)
    const mevcutFis = await tx.muhasebeFis.findFirst({
      where: { kaynakTuru: 'FATURA', kaynakId: faturaId },
      select: { id: true },
    })
    // Eski B/CariHesapFis otomatik kaydı varsa temizle
    const eskiHareket = await tx.cariHesapHareket.findFirst({
      where: { belgeTuru: 'FATURA', belgeId: faturaId },
      select: { id: true, fisId: true },
    })
    if (eskiHareket) await this.silOtomatikFis(tx, eskiHareket)

    if (!yon) {
      if (mevcutFis) await tx.muhasebeFis.delete({ where: { id: mevcutFis.id } })
      return
    }

    if (!fatura.cariHesapId) throw new BadRequestException('Cari hesap seçilmelidir')

    const toplam = fatura.kalemler
      .reduce((acc: Prisma.Decimal, k: any) => acc.add(new Prisma.Decimal(Number(k.satirTutari ?? 0))), new Prisma.Decimal(0))
      .toDecimalPlaces(2)

    const kurallar = await tx.muhasebeEntegrasyonTanimi.findMany({ where: { aktif: true } })
    const cariTip = yon === 'BORC' ? 'CARI_BORC' : 'CARI_ALACAK'
    const karsiTip = this.faturaKarsiHesapTipi(fatura.faturaTipi)
    const cariHesapKodu = this.cozEntegrasyonHesapKodu(kurallar, cariTip, fatura.faturaTipi, fatura.depoId, fatura.fasonTipiId ?? null, null) ?? await this.faturaCariHesapKodu(tx, fatura)

    const kdvGruplari = this.hesaplaKdvGruplari(fatura.kalemler ?? [])
    const toplamKdv = kdvGruplari.reduce((acc, g) => acc.add(g.tutar), new Prisma.Decimal(0)).toDecimalPlaces(2)
    const matrah = toplam.sub(toplamKdv).toDecimalPlaces(2)

    const cariBorc = yon === 'BORC' ? toplam : new Prisma.Decimal(0)
    const cariAlacak = yon === 'ALACAK' ? toplam : new Prisma.Decimal(0)
    const satirlar: any[] = [
      {
        hesapKodu: cariHesapKodu,
        hesapAdi: fatura.cariHesap?.ad ?? null,
        cariHesapId: fatura.cariHesapId,
        ozelKod: null,
        aciklama: fatura.aciklama ?? null,
        vadeTarihi: fatura.sevkTarihi ?? fatura.faturaTarihi ?? null,
        miktar: null,
        belgeNo: fatura.faturaNo ?? null,
        doviz: null,
        dovizKuru: null,
        dovizTutari: null,
        borc: cariBorc,
        alacak: cariAlacak,
      },
    ]

    const karsiHesapKodu = this.cozEntegrasyonHesapKodu(kurallar, karsiTip, fatura.faturaTipi, fatura.depoId, fatura.fasonTipiId ?? null, null) ?? await this.faturaKarsiHesapKodu(tx, fatura.faturaTipi)
    satirlar.push({
      hesapKodu: karsiHesapKodu,
      hesapAdi: this.faturaKarsiHesapAdi(fatura.faturaTipi),
      cariHesapId: null,
      ozelKod: null,
      aciklama: fatura.aciklama ?? null,
      vadeTarihi: fatura.faturaTarihi ?? null,
      miktar: null,
      belgeNo: fatura.faturaNo ?? null,
      doviz: null,
      dovizKuru: null,
      dovizTutari: null,
      borc: yon === 'ALACAK' ? matrah : new Prisma.Decimal(0),
      alacak: yon === 'BORC' ? matrah : new Prisma.Decimal(0),
    })

    for (const g of kdvGruplari) {
      if (g.tutar.lte(0)) continue
      const kdvTip = yon === 'ALACAK' ? 'INDIRILECEK_KDV' : 'HESAPLANAN_KDV'
      const kdvHesap = this.cozEntegrasyonHesapKodu(kurallar, kdvTip, fatura.faturaTipi, fatura.depoId, fatura.fasonTipiId ?? null, g.oran)
        ?? await this.varsayilanHesapKodu(tx, [yon === 'ALACAK' ? '191' : '391'])
        ?? (yon === 'ALACAK' ? '191' : '391')
      satirlar.push({
        hesapKodu: kdvHesap,
        hesapAdi: yon === 'ALACAK' ? `İndirilecek KDV %${g.oran}` : `Hesaplanan KDV %${g.oran}`,
        cariHesapId: null,
        ozelKod: null,
        aciklama: fatura.aciklama ?? null,
        vadeTarihi: fatura.faturaTarihi ?? null,
        miktar: null,
        belgeNo: fatura.faturaNo ?? null,
        doviz: null,
        dovizKuru: null,
        dovizTutari: null,
        borc: yon === 'ALACAK' ? g.tutar : new Prisma.Decimal(0),
        alacak: yon === 'BORC' ? g.tutar : new Prisma.Decimal(0),
      })
    }

    // Satırlarda sabit etiket yerine hesap planındaki gerçek hesap adını kullan.
    const hesapKodlari = Array.from(new Set(satirlar.map((s) => s.hesapKodu).filter((k: string) => !!k)))
    if (hesapKodlari.length) {
      const hesapKartlari = await tx.muhasebeHesap.findMany({
        where: { kod: { in: hesapKodlari } },
        select: { kod: true, ad: true },
      })
      const adMap = new Map<string, string>(hesapKartlari.map((h: { kod: string; ad: string }) => [h.kod, h.ad]))
      for (const s of satirlar) {
        const ad = adMap.get(s.hesapKodu)
        if (ad) s.hesapAdi = ad
      }
    }

    const fisData = {
      fisTarihi: fatura.faturaTarihi ?? new Date(),
      belgeNo: fatura.faturaNo ?? null,
      k: '0',
      ozelKod: this.faturaOzelKod(fatura.faturaTipi),
      erisimKodu: null,
      aciklama: fatura.aciklama ?? `${fatura.faturaNo ?? ''} nolu faturadan otomatik oluştu`,
      kaynakTuru: 'FATURA',
      kaynakId: faturaId,
      fasonTipiId: fatura.fasonTipiId ?? null,
      masrafYeri: fatura.masrafYeri ?? null,
      masrafYeriId: fatura.masrafYeriId ?? null,
    }

    if (mevcutFis) {
      await tx.muhasebeFis.update({ where: { id: mevcutFis.id }, data: fisData })
      await tx.muhasebeFisSatir.deleteMany({ where: { fisId: mevcutFis.id } })
      await tx.muhasebeFisSatir.createMany({ data: satirlar.map((s) => ({ ...s, fisId: mevcutFis.id })) })
      return
    }

    for (let deneme = 0; deneme < 5; deneme++) {
      try {
        const son = await tx.muhasebeFis.findFirst({ where: { fisTipi: '1' }, orderBy: { fisNo: 'desc' }, select: { fisNo: true } })
        await tx.muhasebeFis.create({
          data: { fisTipi: '1', fisNo: (son?.fisNo ?? 0) + 1, ...fisData, satirlar: { create: satirlar } },
        })
        return
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') continue
        throw e
      }
    }
    throw new BadRequestException('Otomatik mahsup fiş numarası üretilemedi')
  }

  private async silOtomatikFis(tx: any, hareket: { id: number; fisId: number | null }) {
    if (hareket.fisId) {
      await tx.cariHesapFis.delete({ where: { id: hareket.fisId } }).catch(() => null)
      return
    }
    await tx.cariHesapHareket.delete({ where: { id: hareket.id } }).catch(() => null)
  }

  private faturaOzelKod(faturaTipi: string) {
    if (['1', '22', '7', '9', '92', '11'].includes(faturaTipi)) return 'ALIS'
    if (['122', '124', '133', '139'].includes(faturaTipi)) return 'ALIS_IADE'
    if (['2', '3', '4', '12', '23'].includes(faturaTipi)) return 'SATIS_IADE'
    return 'SATIS'
  }

  private async faturaCariHesapKodu(tx: any, fatura: any) {
    const yon = this.faturaCariYonu(fatura.faturaTipi)
    const kartKodu = yon === 'BORC' ? fatura.cariHesap?.musteriHesapKodu : fatura.cariHesap?.saticiHesapKodu
    if (kartKodu) return kartKodu
    const kokKod = yon === 'BORC' ? '120' : '320'
    return (await this.varsayilanHesapKodu(tx, [kokKod])) ?? kokKod
  }

  // Kural eşleşmezse hesap planındaki gerçek kök hesabı kullan (uydurma 153.00.0000 gibi kodlar yazılmasın).
  private async varsayilanHesapKodu(tx: any, prefixler: string[]) {
    for (const prefix of prefixler) {
      const hesap = await tx.muhasebeHesap.findFirst({
        where: { kod: { startsWith: prefix } },
        orderBy: { kod: 'asc' },
        select: { kod: true },
      })
      if (hesap?.kod) return hesap.kod as string
    }
    return null
  }

  private async faturaKarsiHesapKodu(tx: any, faturaTipi: string) {
    const alis = ['1', '22', '7', '9', '92', '11', '122', '124', '133', '139'].includes(faturaTipi)
    const kokKod = alis ? '153' : '600'
    return (await this.varsayilanHesapKodu(tx, [kokKod])) ?? kokKod
  }

  private faturaKarsiHesapAdi(faturaTipi: string) {
    if (['1', '22', '7', '9', '92', '11'].includes(faturaTipi)) return 'Alış/Ticari Mallar'
    if (['122', '124', '133', '139'].includes(faturaTipi)) return 'Alış İade'
    if (['2', '3', '4', '12', '23'].includes(faturaTipi)) return 'Satış İade'
    return 'Satış Geliri'
  }

  private faturaKarsiHesapTipi(faturaTipi: string) {
    if (['1', '22', '7', '9', '92', '11'].includes(faturaTipi)) return 'ALIS_GIDER'
    if (['122', '124', '133', '139'].includes(faturaTipi)) return 'ALIS_IADE'
    if (['2', '3', '4', '12', '23'].includes(faturaTipi)) return 'SATIS_IADE'
    return 'SATIS_GELIR'
  }

  private cozEntegrasyonHesapKodu(
    kurallar: any[],
    hesapTipi: string,
    faturaTipi: string | null,
    depoId: number | null,
    fasonTipiId: number | null,
    kdvOrani: number | null,
  ) {
    const adaylar = kurallar.filter((k) =>
      k.hesapTipi === hesapTipi
      && (k.faturaTipi == null || k.faturaTipi === faturaTipi)
      && (k.depoId == null || k.depoId === depoId)
      && (k.fasonTipiId == null || k.fasonTipiId === fasonTipiId)
      && (k.kdvOrani == null || Number(k.kdvOrani) === Number(kdvOrani)))
    if (!adaylar.length) return null
    const skor = (k: any) => (k.faturaTipi ? 8 : 0) + (k.fasonTipiId ? 4 : 0) + (k.depoId ? 2 : 0) + (k.kdvOrani != null ? 1 : 0)
    adaylar.sort((a, b) => skor(b) - skor(a) || (a.sira ?? 0) - (b.sira ?? 0))
    return adaylar[0].hesapKodu || null
  }

  private hesaplaKdvGruplari(kalemler: any[]) {
    const map = new Map<number, Prisma.Decimal>()
    for (const k of kalemler) {
      const oran = Number(k.kdv ?? 0)
      const satirTutari = new Prisma.Decimal(Number(k.satirTutari ?? 0))
      if (!oran || satirTutari.lte(0)) continue
      const kdvDahil = k.kdvDahil === true
      const kdvTutar = kdvDahil
        ? satirTutari.sub(satirTutari.div(new Prisma.Decimal(1).add(new Prisma.Decimal(oran).div(100))))
        : satirTutari.mul(new Prisma.Decimal(oran).div(100))
      const yuvarli = kdvTutar.toDecimalPlaces(2)
      map.set(oran, (map.get(oran) ?? new Prisma.Decimal(0)).add(yuvarli))
    }
    return Array.from(map.entries()).map(([oran, tutar]) => ({ oran, tutar: tutar.toDecimalPlaces(2) }))
  }
}
