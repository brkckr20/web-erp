import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateKasaBankaHesapDto } from './dto/create-kasa-banka-hesap.dto'
import { UpdateKasaBankaHesapDto } from './dto/update-kasa-banka-hesap.dto'

const TIPLER = ['kasa', 'banka']
/** Hareketlerde gösterilecek kaynak belge etiketleri (mahsup fişi `kaynakTuru`). */
const KAYNAK_ETIKETLERI: Record<string, string> = {
  FATURA: 'Fatura',
  BANKA_FIS: 'Banka Fişi',
  CARI_HESAP_FIS: 'Cari Hesap Fişi',
}

@Injectable()
export class KasaBankaHesapService {
  constructor(private prisma: PrismaService) {}

  async findAll(tip?: string) {
    const hesaplar = await this.prisma.kasaBankaHesap.findMany({
      where: tip ? { tip } : undefined,
      orderBy: { kod: 'asc' },
    })
    return this.bakiyeEkle(hesaplar)
  }

  /** Kasa/banka hesabının (bağlı muhasebe hesabı üzerindeki) güncel bakiyesi: borç - alacak. */
  async findOne(id: number) {
    const hesap = await this.prisma.kasaBankaHesap.findUnique({ where: { id } })
    if (!hesap) throw new NotFoundException('Kasa/banka hesabı bulunamadı')
    const [liste] = await this.bakiyeEkle([hesap])
    return liste
  }

  async findByKod(kod: string) {
    const hesap = await this.prisma.kasaBankaHesap.findUnique({ where: { kod } })
    if (!hesap) throw new NotFoundException('Kasa/banka hesabı bulunamadı')
    const [liste] = await this.bakiyeEkle([hesap])
    return liste
  }

  /** Hesabın hareket defteri: bağlı muhasebe hesabının (GL) tüm fiş satırları. */
  async hareketler(id: number, baslangic?: string, bitis?: string) {
    const kart = await this.prisma.kasaBankaHesap.findUnique({ where: { id } })
    if (!kart) throw new NotFoundException('Kasa/banka hesabı bulunamadı')
    const hesapKodu = kart.muhasebeHesapKodu?.trim() || null

    const temel = { hesap: { id: kart.id, kod: kart.kod, ad: kart.ad, muhasebeHesapKodu: hesapKodu } }
    if (!hesapKodu) {
      return { ...temel, bakiyeKaynagi: 'baglantisiyok', devir: { borc: 0, alacak: 0 }, satirlar: [], toplam: { borc: 0, alacak: 0 }, bakiye: 0 }
    }

    const bas = this.gunBaslangici(baslangic)
    const bit = this.gunBitisi(bitis)
    const tarihAraligi: Prisma.DateTimeFilter = {}
    if (bas) tarihAraligi.gte = bas
    if (bit) tarihAraligi.lte = bit

    const where: Prisma.MuhasebeFisSatirWhereInput = {
      hesapKodu,
      ...(bas || bit ? { fis: { fisTarihi: tarihAraligi } } : {}),
    }

    const [devir, kayitlar] = await Promise.all([
      bas
        ? this.prisma.muhasebeFisSatir.aggregate({
            where: { hesapKodu, fis: { fisTarihi: { lt: bas } } },
            _sum: { borc: true, alacak: true },
          })
        : null,
      this.prisma.muhasebeFisSatir.findMany({
        where,
        include: {
          fis: {
            select: {
              id: true,
              fisTipi: true,
              fisNo: true,
              fisTarihi: true,
              belgeNo: true,
              aciklama: true,
              kaynakTuru: true,
              kaynakId: true,
            },
          },
        },
        orderBy: { id: 'asc' },
      }),
    ])

    // Cari hesap fişi kaynaklı satırlarda virman (tip 5) ayrı etiketle gösterilir.
    const cariFisIds = [
      ...new Set(
        kayitlar
          .filter((s) => s.fis.kaynakTuru === 'CARI_HESAP_FIS' && s.fis.kaynakId != null)
          .map((s) => s.fis.kaynakId as number),
      ),
    ]
    const virmanIds = cariFisIds.length
      ? new Set(
          (
            await this.prisma.cariHesapFis.findMany({
              where: { id: { in: cariFisIds }, fisTipi: '5' },
              select: { id: true },
            })
          ).map((f) => f.id),
        )
      : new Set<number>()

    kayitlar.sort((a, b) => {
      const ta = a.fis.fisTarihi.getTime()
      const tb = b.fis.fisTarihi.getTime()
      if (ta !== tb) return ta - tb
      if (a.fis.fisNo !== b.fis.fisNo) return a.fis.fisNo - b.fis.fisNo
      return a.id - b.id
    })

    const devirBorc = this.para(devir?._sum.borc)
    const devirAlacak = this.para(devir?._sum.alacak)
    let bakiyeKurus = Math.round(devirBorc * 100) - Math.round(devirAlacak * 100)

    const satirlar = kayitlar.map((s) => {
      const borc = this.para(s.borc)
      const alacak = this.para(s.alacak)
      bakiyeKurus += Math.round(borc * 100) - Math.round(alacak * 100)
      return {
        id: s.id,
        fisId: s.fis.id,
        tarih: s.fis.fisTarihi,
        fisTipi: s.fis.fisTipi,
        fisNo: s.fis.fisNo,
        belgeNo: s.belgeNo ?? s.fis.belgeNo,
        aciklama: s.aciklama ?? s.fis.aciklama,
        cariHesapId: s.cariHesapId,
        kaynakTuru: s.fis.kaynakTuru,
        kaynakEtiketi: this.kaynakEtiketi(s.fis, virmanIds),
        doviz: s.doviz,
        dovizKuru: s.dovizKuru == null ? null : Number(s.dovizKuru),
        borc,
        alacak,
        bakiye: bakiyeKurus / 100,
      }
    })

    return {
      ...temel,
      bakiyeKaynagi: 'muhasebe',
      devir: { borc: devirBorc, alacak: devirAlacak },
      satirlar,
      toplam: {
        borc: this.para(satirlar.reduce((a, s) => a + s.borc, 0)),
        alacak: this.para(satirlar.reduce((a, s) => a + s.alacak, 0)),
      },
      bakiye: bakiyeKurus / 100,
    }
  }

  private async bakiyeEkle<T extends { id: number; muhasebeHesapKodu: string | null }>(
    hesaplar: T[],
  ): Promise<(T & { bakiye: number | null })[]> {
    const kodlar = [...new Set(hesaplar.map((h) => h.muhasebeHesapKodu?.trim()).filter(Boolean) as string[])]
    const toplamlar = kodlar.length
      ? await this.prisma.muhasebeFisSatir.groupBy({
          by: ['hesapKodu'],
          where: { hesapKodu: { in: kodlar } },
          _sum: { borc: true, alacak: true },
        })
      : []
    const bakiyeMap = new Map(
      toplamlar.map((t) => [t.hesapKodu, (t._sum.borc?.toNumber() ?? 0) - (t._sum.alacak?.toNumber() ?? 0)]),
    )
    return hesaplar.map((h) => ({
      ...h,
      bakiye: h.muhasebeHesapKodu ? bakiyeMap.get(h.muhasebeHesapKodu.trim()) ?? 0 : null,
    }))
  }

  private kaynakEtiketi(
    fis: { kaynakTuru: string | null; kaynakId: number | null },
    virmanIds: Set<number>,
  ) {
    if (!fis.kaynakTuru) return 'Manuel Fiş'
    if (fis.kaynakTuru === 'CARI_HESAP_FIS' && fis.kaynakId != null && virmanIds.has(fis.kaynakId))
      return 'Virman Fişi'
    return KAYNAK_ETIKETLERI[fis.kaynakTuru] ?? fis.kaynakTuru
  }

  private para(v: unknown) {
    const n = Number(v ?? 0)
    return Math.round((isNaN(n) ? 0 : n) * 100) / 100
  }

  private gunBaslangici(v?: string) {
    const d = this.tarihOku(v)
    if (d) d.setHours(0, 0, 0, 0)
    return d
  }

  private gunBitisi(v?: string) {
    const d = this.tarihOku(v)
    if (d) d.setHours(23, 59, 59, 999)
    return d
  }

  /** YYYY-MM-DD biçimini yerel saatte okur (UTC kaymasını önler). */
  private tarihOku(v?: string) {
    if (!v) return null
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v)
    const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(v)
    return isNaN(d.getTime()) ? null : d
  }

  async create(dto: CreateKasaBankaHesapDto) {
    if (!dto.kod?.trim()) throw new BadRequestException('Kod zorunludur')
    if (!dto.ad?.trim()) throw new BadRequestException('Ad zorunludur')
    if (!TIPLER.includes(dto.tip)) throw new BadRequestException('Geçersiz hesap tipi')
    const data: any = { ...dto, kod: dto.kod.trim(), ad: dto.ad.trim() }
    await this.dogrulaMuhasebeHesap(this.prisma, data)
    await this.resolveMasrafYeri(this.prisma, data)
    try {
      return await this.prisma.kasaBankaHesap.create({ data })
    } catch (e) {
      this.kodHatasiniCevir(e)
      throw e
    }
  }

  async update(id: number, dto: UpdateKasaBankaHesapDto) {
    await this.findOne(id)
    if (dto.tip && !TIPLER.includes(dto.tip)) throw new BadRequestException('Geçersiz hesap tipi')
    const data: any = { ...dto, kod: dto.kod?.trim(), ad: dto.ad?.trim() }
    await this.dogrulaMuhasebeHesap(this.prisma, data)
    await this.resolveMasrafYeri(this.prisma, data)
    try {
      return await this.prisma.kasaBankaHesap.update({ where: { id }, data })
    } catch (e) {
      this.kodHatasiniCevir(e)
      throw e
    }
  }

  /** Bağlı muhasebe hesabı hesap planında varsa kod+ada sabitlenir; boşsa null'a çekilir. */
  private async dogrulaMuhasebeHesap(db: any, data: any) {
    if (!('muhasebeHesapKodu' in data)) return
    const kod = ((data.muhasebeHesapKodu ?? '')?.toString().trim() || null) as string | null
    if (!kod) {
      data.muhasebeHesapKodu = null
      return
    }
    const hesap = await db.muhasebeHesap.findUnique({ where: { kod }, select: { kod: true } })
    if (!hesap) throw new BadRequestException(`Hesap planında bulunamadı: ${kod}`)
    data.muhasebeHesapKodu = hesap.kod
  }

  private async resolveMasrafYeri(db: any, data: any) {
    const hasId = 'masrafYeriId' in data
    const hasKod = 'masrafYeriKodu' in data
    if (!hasId && !hasKod) return
    const id = hasId ? (data.masrafYeriId ?? null) : null
    const kod = hasKod ? ((data.masrafYeriKodu ?? '')?.toString().trim() || null) : null
    delete data.masrafYeriId
    if (id != null) {
      const kayit = await db.masrafYeri.findUnique({ where: { id: Number(id) } })
      if (!kayit) throw new BadRequestException('Masraf yeri bulunamadı')
      if (!kayit.kullanimda) throw new BadRequestException('Masraf yeri pasif')
      data.masrafYeriId = kayit.id
      data.masrafYeriKodu = kayit.kod
      return
    }
    if (kod) {
      const kayit = await db.masrafYeri.findUnique({ where: { kod } })
      if (!kayit) throw new BadRequestException('Masraf yeri bulunamadı')
      if (!kayit.kullanimda) throw new BadRequestException('Masraf yeri pasif')
      data.masrafYeriId = kayit.id
      data.masrafYeriKodu = kayit.kod
      return
    }
    data.masrafYeriId = null
    data.masrafYeriKodu = null
  }

  async remove(id: number) {
    await this.findOne(id)
    return this.prisma.kasaBankaHesap.delete({ where: { id } })
  }

  private kodHatasiniCevir(e: unknown) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      throw new BadRequestException('Bu kod zaten kullanılıyor')
    }
  }
}
