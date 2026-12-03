import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { KaydetMamulDto, MamulVaryantDto } from './dto/kaydet-mamul.dto'

/** Malzeme.tip: 7 = Mamül (üst kart), 1 = Genel (satılabilir varyant). */
export const TIP_MAMUL = 7
const TIP_SATILIK = 1

const sfx = (s: string) => (s ?? '').toUpperCase().replace(/[^A-Z0-9._-]/g, '').slice(0, 12)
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

    const sayilar = await this.prisma.malzeme.groupBy({
      by: ['ozelKod'],
      where: { ozelKod: { in: mamuller.map((m) => m.kod) }, tip: TIP_SATILIK, kullanimda: true },
      _count: { _all: true },
    })
    const adet = new Map(sayilar.map((s) => [s.ozelKod, s._count._all]))
    const markalar = await this.prisma.marka.findMany({ select: { id: true, ad: true } })
    const markaAdi = new Map(markalar.map((m) => [m.id, m.ad]))
    return mamuller.map((m) => ({
      ...m,
      varyantSayisi: adet.get(m.kod) ?? 0,
      markaAdi: m.markaId ? markaAdi.get(m.markaId) ?? null : null,
    }))
  }

  async detail(id: number) {
    const mamul = await this.prisma.malzeme.findFirst({ where: { id, tip: TIP_MAMUL } })
    if (!mamul) throw new NotFoundException('Mamül bulunamadı')

    const varyantlar = await this.prisma.malzeme.findMany({
      where: { ozelKod: mamul.kod, tip: TIP_SATILIK },
      orderBy: { kod: 'asc' },
    })
    const fiyatlar = await this.gecerliFiyatHaritasi(varyantlar.map((v) => v.id))

    const bedenKodlar = [...new Set(varyantlar.map((v) => v.ebat).filter((x): x is string => !!x))]
    const bedens = await this.prisma.beden.findMany({ where: { kod: { in: bedenKodlar } } })
    const bedenIdByKod = new Map(bedens.map((b) => [b.kod, b.id]))

    const renkAdlar = [...new Set(varyantlar.map((v) => v.renk).filter((x): x is string => !!x))]
    const renkRows = await this.prisma.renk.findMany({ where: { ad: { in: renkAdlar } }, orderBy: { kod: 'asc' } })
    const renkIdByAd = new Map<string, number>()
    for (const r of renkRows) if (!renkIdByAd.has(r.ad)) renkIdByAd.set(r.ad, r.id)

    return {
      ...mamul,
      varyantlar: varyantlar.map((v) => ({
        malzemeId: v.id,
        kod: v.kod,
        ad: v.ad,
        renk: v.renk,
        renkId: v.renk ? renkIdByAd.get(v.renk) ?? null : null,
        ebat: v.ebat,
        bedenId: v.ebat ? bedenIdByKod.get(v.ebat) ?? null : null,
        barkod: v.barkod,
        kullanimda: v.kullanimda,
        fiyat: fiyatlar.get(v.id)?.fiyat ?? null,
        dovizCinsi: fiyatlar.get(v.id)?.dovizCinsi ?? 'TRY',
      })),
    }
  }

  private gecerliFiyatHaritasi(malzemeIds: number[]) {
    if (malzemeIds.length === 0) return Promise.resolve(new Map<number, { fiyat: any; dovizCinsi: string }>())
    const bugun = new Date()
    return this.prisma.malzemeFiyat
      .findMany({
        where: {
          malzemeId: { in: malzemeIds },
          kullanimda: true,
          fiyat: { not: null },
          AND: [
            { OR: [{ baslangic: null }, { baslangic: { lte: bugun } }] },
            { OR: [{ bitis: null }, { bitis: { gte: bugun } }] },
          ],
        },
        orderBy: [{ tarih: 'desc' }, { id: 'desc' }],
        select: { malzemeId: true, fiyat: true, dovizCinsi: true },
      })
      .then((rows) => {
        const map = new Map<number, { fiyat: any; dovizCinsi: string }>()
        for (const f of rows) if (!map.has(f.malzemeId)) map.set(f.malzemeId, { fiyat: f.fiyat, dovizCinsi: f.dovizCinsi ?? 'TRY' })
        return map
      })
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
    const hucreMap = new Map<string, MamulVaryantDto>()
    for (const c of gelen) {
      const key = `${c.renkId}|${c.bedenId}`
      if (!hucreMap.has(key)) hucreMap.set(key, c)
    }
    const cells = [...hucreMap.values()]

    const renkIds = [...new Set(cells.map((c) => c.renkId))]
    const bedenIds = [...new Set(cells.map((c) => c.bedenId))]
    const renkler = await this.prisma.renk.findMany({ where: { id: { in: renkIds } } })
    const bedens = await this.prisma.beden.findMany({ where: { id: { in: bedenIds } }, orderBy: { sira: 'asc' } })
    const renkMap = new Map(renkler.map((r) => [r.id, r]))
    const bedenMap = new Map(bedens.map((b) => [b.id, b]))
    for (const r of renkIds)
      if (!renkMap.get(r)) throw new BadRequestException(`Renk kaydı bulunamadı (id=${r}). Önce renk kartını açın.`)
    for (const b of bedenIds)
      if (!bedenMap.get(b)) throw new BadRequestException(`Beden kaydı bulunamadı (id=${b}). Önce beden tanımını açın.`)

    const plan: { cell: MamulVaryantDto; renk: (typeof renkler)[number]; beden: (typeof bedens)[number]; targetKod: string }[] = []
    const hedefSeen = new Set<string>()
    for (const cell of cells) {
      const renk = renkMap.get(cell.renkId)!
      const beden = bedenMap.get(cell.bedenId)!
      const targetKod = `${kod}.${sfx(renk.kod)}.${sfx(beden.kod)}`
      if (targetKod.length > 50) {
        throw new BadRequestException(`Varyant kodu 50 karakteri aşıyor: "${targetKod}". Mamül/renk kodunu kısaltın.`)
      }
      if (hedefSeen.has(targetKod)) {
        throw new BadRequestException(`Renk kodları çakışıyor: "${targetKod}" iki farklı hücreye denk geliyor.`)
      }
      hedefSeen.add(targetKod)
      plan.push({ cell, renk, beden, targetKod })
    }

    const aile = await this.prisma.malzeme.findMany({ where: { ozelKod: kod, tip: TIP_SATILIK } })
    const hedefler = plan.map((p) => p.targetKod)
    if (hedefler.length > 0) {
      const carpan = await this.prisma.malzeme.findMany({
        where: { kod: { in: hedefler } },
        select: { kod: true, ozelKod: true },
      })
      const dis = carpan.find((m) => m.ozelKod !== kod)
      if (dis) throw new BadRequestException(`"${dis.kod}" kodu başka bir kayda ait, varyant üretilemiyor.`)
    }

    const alanlar = {
      ad,
      kategori: dto.kategori?.trim() || null,
      sezon: dto.sezon?.trim() || null,
      markaId: dto.markaId ?? null,
      kdvGenel: dto.kdvGenel ?? null,
      kampanyaGrubu: dto.kampanyaGrubu?.trim() || null,
      aciklama: dto.aciklama?.trim() || null,
      tip: TIP_MAMUL,
      kullanimda: true,
    }

    return await this.prisma
      .$transaction(
        async (tx) => {
          let mamulId: number
          if (dto.id) {
            const mevcut = await tx.malzeme.findFirst({ where: { id: dto.id, tip: TIP_MAMUL }, select: { kod: true } })
            if (!mevcut) throw new NotFoundException('Mamül bulunamadı')
            await tx.malzeme.update({ where: { id: dto.id }, data: { ...alanlar, kod } })
            mamulId = dto.id
            if (mevcut.kod !== kod) {
              await tx.malzeme.updateMany({ where: { ozelKod: mevcut.kod, tip: TIP_SATILIK }, data: { ozelKod: kod } })
            }
          } else {
            const yeni = await tx.malzeme.create({ data: { ...alanlar, kod, kayitYapan: dto.kayitYapan ?? null } })
            mamulId = yeni.id
          }

          const byKod = new Map(aile.map((v) => [v.kod, v]))
          for (const p of plan) {
            const mevcutVar = byKod.get(p.targetKod)
            const gosterimAdi = `${ad} ${p.renk.ad} ${p.beden.kod}`.slice(0, 200)
            const ortak = {
              ad: gosterimAdi,
              kullanimda: true,
              tip: TIP_SATILIK,
              ozelKod: kod,
              renk: p.renk.ad,
              ebat: p.beden.kod,
              kategori: alanlar.kategori,
              sezon: alanlar.sezon,
              markaId: alanlar.markaId,
              kdvGenel: alanlar.kdvGenel,
              kampanyaGrubu: alanlar.kampanyaGrubu,
            }
            const girilenBarkod = (p.cell.barkod ?? '').trim()
            let malzemeId: number
            if (mevcutVar) {
              const data: any = { ...ortak }
              if (girilenBarkod) data.barkod = girilenBarkod
              await tx.malzeme.update({ where: { id: mevcutVar.id }, data })
              malzemeId = mevcutVar.id
            } else {
              const yeni = await tx.malzeme.create({
                data: { ...ortak, kod: p.targetKod, hesapBirimi: 'Adet', barkod: girilenBarkod || p.targetKod },
              })
              malzemeId = yeni.id
            }
            await tx.malzemeBeden.upsert({
              where: { malzemeId_bedenId: { malzemeId, bedenId: p.beden.id } },
              update: {},
              create: { malzemeId, bedenId: p.beden.id },
            })

            const fiyat = sayi(p.cell.fiyat)
            if (fiyat != null && fiyat >= 0) {
              const aktif = await tx.malzemeFiyat.findFirst({
                where: { malzemeId, kullanimda: true },
                orderBy: [{ tarih: 'desc' }, { id: 'desc' }],
                select: { id: true },
              })
              if (aktif) {
                await tx.malzemeFiyat.update({ where: { id: aktif.id }, data: { fiyat, tarih: new Date() } })
              } else {
                await tx.malzemeFiyat.create({ data: { malzemeId, fiyat, dovizCinsi: 'TRY', tarih: new Date(), kullanimda: true } })
              }
            }
          }

          const hedefKodSet = new Set(hedefler)
          for (const v of aile) {
            if (!hedefKodSet.has(v.kod) && v.kullanimda) {
              await tx.malzeme.update({ where: { id: v.id }, data: { kullanimda: false } })
            }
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
    await this.prisma.$transaction([
      this.prisma.malzeme.update({ where: { id }, data: { kullanimda: false } }),
      this.prisma.malzeme.updateMany({ where: { ozelKod: mamul.kod, tip: TIP_SATILIK }, data: { kullanimda: false } }),
    ])
    return { ok: true, kod: mamul.kod, mesaj: 'Mamül ve varyantları pasife alındı' }
  }
}
