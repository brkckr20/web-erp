import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { KaydetMamulDto } from './dto/kaydet-mamul.dto'

/** Malzeme.tip: 7 = Mamül (üst kart). Varyantlar artık malzeme değil, MamulVaryant satırıdır. */
export const TIP_MAMUL = 7

const sayi = (v: unknown): number | null => {
  if (v == null || String(v).trim() === '') return null
  const n = Number(String(v).replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

@Injectable()
export class MamulService {
  constructor(private prisma: PrismaService) {}

  async list(q?: string, markaId?: number) {
    const where: any = { tip: TIP_MAMUL }
    if (markaId) where.markaId = markaId
    if (q && q.trim()) {
      where.OR = [
        { kod: { contains: q.trim(), mode: 'insensitive' } },
        { ad: { contains: q.trim(), mode: 'insensitive' } },
      ]
    }
    const mamuller = await this.prisma.malzeme.findMany({ where, orderBy: { kod: 'asc' } })
    if (mamuller.length === 0) return []

    const sayilar = await this.prisma.mamulVaryant.groupBy({
      by: ['mamulId'],
      where: { mamulId: { in: mamuller.map((m) => m.id) } },
      _count: { _all: true },
    })
    const adet = new Map(sayilar.map((s) => [s.mamulId, s._count._all]))
    const markalar = await this.prisma.marka.findMany({ select: { id: true, ad: true } })
    const markaAdi = new Map(markalar.map((m) => [m.id, m.ad]))
    return mamuller.map((m) => ({
      ...m,
      varyantSayisi: adet.get(m.id) ?? 0,
      markaAdi: m.markaId ? markaAdi.get(m.markaId) ?? null : null,
    }))
  }

  async detail(id: number) {
    const mamul = await this.prisma.malzeme.findFirst({ where: { id, tip: TIP_MAMUL } })
    if (!mamul) throw new NotFoundException('Mamül bulunamadı')

    const varyantlar = await this.prisma.mamulVaryant.findMany({
      where: { mamulId: id },
      include: { renk: true, beden: true },
      orderBy: [{ renk: { kod: 'asc' } }, { beden: { sira: 'asc' } }],
    })

    let varyantSira: { renkler?: number[]; bedenler?: number[] } | null = null
    try {
      if (mamul.varyantSira) varyantSira = JSON.parse(mamul.varyantSira)
    } catch {
      varyantSira = null
    }

    return {
      ...mamul,
      varyantSira,
      varyantlar: varyantlar.map((v) => ({
        id: v.id,
        kod: `${mamul.kod}.${v.renk.kod}.${v.beden.kod}`,
        ad: `${mamul.ad} ${v.renk.ad} ${v.beden.kod}`,
        renk: v.renk.ad,
        renkHex: v.renk.renk,
        renkId: v.renkId,
        ebat: v.beden.kod,
        beden: v.beden.kod,
        bedenId: v.bedenId,
        barkod: v.barkod,
        kullanimda: mamul.kullanimda,
        fiyat: v.fiyat,
        dovizCinsi: 'TRY',
      })),
    }
  }

  async onerilenKod() {
    const kayitlar = await this.prisma.malzeme.findMany({
      where: { kod: { startsWith: 'MAM' } },
      select: { kod: true },
    })
    let enBuyuk = 0
    for (const k of kayitlar) {
      const n = parseInt(k.kod.replace(/^MAM/, ''), 10)
      if (Number.isFinite(n) && n > enBuyuk) enBuyuk = n
    }
    return { kod: `MAM${String(enBuyuk + 1).padStart(5, '0')}` }
  }

  async barkodUret(onek: string, adet = 1) {
    const onekT = (onek ?? '').trim().toUpperCase()
    if (!onekT) throw new BadRequestException('Barkod öneki zorunludur')
    if (!/^[A-Z][A-Z0-9._-]{0,9}$/.test(onekT)) {
      throw new BadRequestException('Önek harfle başlamalı ve en fazla 10 karakter olmalıdır (örn: JRN)')
    }
    const n = Math.min(500, Math.max(1, Math.floor(Number(adet) || 1)))

    const [malzemeKayitlari, varyantKayitlari] = await Promise.all([
      this.prisma.malzeme.findMany({
        where: { OR: [{ barkod: { startsWith: onekT } }, { barkod: { startsWith: onekT.toLowerCase() } }] },
        select: { barkod: true },
      }),
      this.prisma.mamulVaryant.findMany({
        where: { barkod: { startsWith: onekT } },
        select: { barkod: true },
      }),
    ])
    const desen = new RegExp(`^${onekT.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d+)$`, 'i')
    let en = 0
    for (const k of [...malzemeKayitlari, ...varyantKayitlari]) {
      const m = k.barkod?.match(desen)
      if (m) {
        const v = parseInt(m[1], 10)
        if (Number.isFinite(v) && v > en) en = v
      }
    }
    const genislik = Math.max(4, String(en + n).length)
    const barkodlar: string[] = []
    for (let i = 1; i <= n; i++) barkodlar.push(`${onekT}${String(en + i).padStart(genislik, '0')}`)
    return { barkodlar, baslangic: en + 1 }
  }

  async kaydet(dto: KaydetMamulDto) {
    const ad = (dto.ad ?? '').trim()
    if (!ad) throw new BadRequestException('Mamül adı zorunludur')

    let kod = (dto.kod ?? '').trim().toUpperCase()
    if (!kod) {
      const dolular = await this.prisma.malzeme.findMany({ where: { kod: { startsWith: 'MAM' } }, select: { kod: true } })
      const nolar = new Set<number>()
      let en = 0
      for (const k of dolular) {
        const n = parseInt(k.kod.slice(3), 10)
        if (Number.isFinite(n)) {
          nolar.add(n)
          if (n > en) en = n
        }
      }
      let n = en + 1
      while (nolar.has(n) && n < en + 1000) n++
      kod = `MAM${String(n).padStart(5, '0')}`
    }
    if (kod.length > 24) throw new BadRequestException('Mamül kodu en fazla 24 karakter olabilir')

    const kayitliKod = await this.prisma.malzeme.findUnique({ where: { kod }, select: { id: true, tip: true } })
    if (kayitliKod && (kayitliKod.tip !== TIP_MAMUL || kayitliKod.id !== dto.id)) {
      throw new BadRequestException(`"${kod}" kodu başka bir kartta kullanılıyor`)
    }

    // Hücreleri tekilleştir (aynı renk-beden iki kez gelmesin).
    const gelen = (dto.varyantlar ?? []).filter((c) => c && c.renkId != null && c.bedenId != null)
    const hucreMap = new Map<string, (typeof gelen)[number]>()
    for (const c of gelen) {
      const key = `${c.renkId}|${c.bedenId}`
      if (!hucreMap.has(key)) hucreMap.set(key, c)
    }
    const cells = [...hucreMap.values()]

    const renkIds = [...new Set(cells.map((c) => c.renkId))]
    const bedenIds = [...new Set(cells.map((c) => c.bedenId))]
    const [renkler, bedens] = await Promise.all([
      this.prisma.renk.findMany({ where: { id: { in: renkIds } } }),
      this.prisma.beden.findMany({ where: { id: { in: bedenIds } } }),
    ])
    const renkMap = new Map(renkler.map((r) => [r.id, r]))
    const bedenMap = new Map(bedens.map((b) => [b.id, b]))
    for (const r of renkIds)
      if (!renkMap.get(r)) throw new BadRequestException(`Renk kaydı bulunamadı (id=${r}). Önce renk kartını açın.`)
    for (const b of bedenIds)
      if (!bedenMap.get(b)) throw new BadRequestException(`Beden kaydı bulunamadı (id=${b}). Önce beden tanımını açın.`)

    const alanlar = {
      ad,
      kategori: dto.kategori?.trim() || null,
      sezon: dto.sezon?.trim() || null,
      markaId: dto.markaId ?? null,
      kdvGenel: dto.kdvGenel ?? null,
      kampanyaGrubu: dto.kampanyaGrubu?.trim() || null,
      aciklama: dto.aciklama?.trim() || null,
      varyantSira:
        dto.renkSira || dto.bedenSira
          ? JSON.stringify({ renkler: dto.renkSira ?? [], bedenler: dto.bedenSira ?? [] })
          : undefined,
      tip: TIP_MAMUL,
      kullanimda: true,
      // Mamül adetle satılır: POS satırının hesap birimi buradan gelir.
      hesapBirimi: 'Adet',
    }

    return await this.prisma
      .$transaction(
        async (tx) => {
          let mamulId: number
          if (dto.id) {
            const mevcut = await tx.malzeme.findFirst({ where: { id: dto.id, tip: TIP_MAMUL }, select: { id: true } })
            if (!mevcut) throw new NotFoundException('Mamül bulunamadı')
            await tx.malzeme.update({ where: { id: dto.id }, data: { ...alanlar, kod } })
            mamulId = dto.id
          } else {
            const yeni = await tx.malzeme.create({ data: { ...alanlar, kod, kayitYapan: dto.kayitYapan ?? null } })
            mamulId = yeni.id
          }

          // Barkod çakışmaları: önce kart içinde, sonra diğer kartlarda ve malzeme kayıtlarında.
          const kullanilanBarkod = new Set<string>()
          const gecenBarkodlar: string[] = []
          for (const c of cells) {
            const gb = (c.barkod ?? '').trim()
            if (!gb) continue
            if (kullanilanBarkod.has(gb)) throw new BadRequestException(`"${gb}" barkodu bu kartta iki hücrede kullanılmış`)
            kullanilanBarkod.add(gb)
            gecenBarkodlar.push(gb)
          }
          if (gecenBarkodlar.length > 0) {
            const carpanVaryant = await tx.mamulVaryant.findFirst({
              where: { barkod: { in: gecenBarkodlar }, mamulId: { not: mamulId } },
              select: { barkod: true, mamul: { select: { kod: true, ad: true } } },
            })
            if (carpanVaryant)
              throw new BadRequestException(
                `Barkod "${carpanVaryant.barkod}" başka mamülde kullanılıyor: ${carpanVaryant.mamul.kod} - ${carpanVaryant.mamul.ad}`,
              )
            const carpanMalzeme = await tx.malzeme.findFirst({
              where: { barkod: { in: gecenBarkodlar } },
              select: { kod: true, ad: true, barkod: true },
            })
            if (carpanMalzeme)
              throw new BadRequestException(`Barkod "${carpanMalzeme.barkod ?? ''}" malzeme kartında kullanılıyor: ${carpanMalzeme.kod} - ${carpanMalzeme.ad}`)
          }

          for (const c of cells) {
            const fiyat = sayi(c.fiyat)
            if (fiyat != null && fiyat < 0) throw new BadRequestException('Fiyat negatif olamaz')
            const gb = (c.barkod ?? '').trim() || null
            await tx.mamulVaryant.upsert({
              where: { mamulId_renkId_bedenId: { mamulId, renkId: c.renkId, bedenId: c.bedenId } },
              update: { fiyat, barkod: gb },
              create: { mamulId, renkId: c.renkId, bedenId: c.bedenId, fiyat, barkod: gb },
            })
          }

          // Karttan çıkarılan kombinasyonları sil.
          if (cells.length > 0) {
            await tx.mamulVaryant.deleteMany({
              where: { mamulId, NOT: { OR: cells.map((c) => ({ renkId: c.renkId, bedenId: c.bedenId })) } },
            })
          } else {
            await tx.mamulVaryant.deleteMany({ where: { mamulId } })
          }

          return mamulId
        },
        { timeout: 60000 },
      )
      .then((mamulId) => this.detail(mamulId))
  }

  async remove(id: number) {
    const mamul = await this.prisma.malzeme.findFirst({ where: { id, tip: TIP_MAMUL } })
    if (!mamul) throw new NotFoundException('Mamül bulunamadı')
    await this.prisma.malzeme.update({ where: { id }, data: { kullanimda: false } })
    return { ok: true, kod: mamul.kod, mesaj: 'Mamül pasife alındı' }
  }

  async fizikselSil(id: number) {
    const mamul = await this.prisma.malzeme.findFirst({ where: { id, tip: TIP_MAMUL }, select: { id: true, kod: true } })
    if (!mamul) throw new NotFoundException('Mamül bulunamadı')

    const varyantAdedi = await this.prisma.mamulVaryant.count({ where: { mamulId: id } })

    const kontroller: [string, Promise<number>][] = [
      ['sipariş', this.prisma.siparisKalem.count({ where: { malzemeId: mamul.id } })],
      ['irsaliye', this.prisma.irsaliyeKalem.count({ where: { malzemeId: mamul.id } })],
      ['fatura', this.prisma.faturaKalem.count({ where: { malzemeId: mamul.id } })],
      ['iş emri', this.prisma.isEmriKalem.count({ where: { malzemeId: mamul.id } })],
      ['kalite kontrol', this.prisma.kaliteKontrolKalem.count({ where: { malzemeId: mamul.id } })],
      ['reçete', this.prisma.receteKalem.count({ where: { malzemeId: mamul.id } })],
      ['maliyet çalışması', this.prisma.modelMaliyetHamMadde.count({ where: { malzemeId: mamul.id } })],
    ]
    for (const [alan, adetP] of kontroller) {
      const n = await adetP
      if (n > 0) {
        throw new BadRequestException(
          `"${mamul.kod}" ${n} ${alan} kaydında kullanılıyor; fiziksel silinemez. Lütfen pasife alın.`,
        )
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.mamulVaryant.deleteMany({ where: { mamulId: mamul.id } })
      await tx.malzeme.delete({ where: { id: mamul.id } })
    })
    return { ok: true, kod: mamul.kod, mesaj: `"${mamul.kod}" ve ${varyantAdedi} varyant kalıcı olarak silindi` }
  }
}
