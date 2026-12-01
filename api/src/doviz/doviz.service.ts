import { Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { ParametreService } from '../parametre/parametre.service'
import { CreateDovizDto } from './dto/create-doviz.dto'
import { UpdateDovizDto } from './dto/update-doviz.dto'

type TcmbKur = {
  kod: string
  alis: number | null
  satis: number | null
  efektifAlis: number | null
  efektifSatis: number | null
}

@Injectable()
export class DovizService {
  constructor(private prisma: PrismaService, private parametre: ParametreService) {}

  findAll() {
    return this.prisma.doviz.findMany({ orderBy: { sira: 'asc' } })
  }

  async findOne(kod: string) {
    const doviz = await this.prisma.doviz.findUnique({ where: { kod } })
    if (!doviz) throw new NotFoundException('Döviz bulunamadı')
    return doviz
  }

  create(dto: CreateDovizDto) {
    return this.prisma.doviz.create({ data: dto })
  }

  async update(kod: string, dto: UpdateDovizDto) {
    await this.findOne(kod)
    return this.prisma.doviz.update({ where: { kod }, data: dto })
  }

  async remove(kod: string) {
    await this.findOne(kod)
    return this.prisma.doviz.delete({ where: { kod } })
  }

  // @db.Date kolonu: timezone kaymasini onlemek icin UTC gece yarisi kullanilir
  private tarihBasla(tarih: string) {
    return new Date(`${tarih}T00:00:00.000Z`)
  }

  private tarihBitis(tarih: string) {
    return new Date(`${tarih}T23:59:59.999Z`)
  }

  private kurSatir(d: { kod: string; ad: string }, k: any) {
    return {
      dovizKodu: d.kod,
      dovizAd: d.ad,
      alisKuru: k ? Number(k.alisKuru) : null,
      satisKuru: k ? Number(k.satisKuru) : null,
      efektifAlis: k?.efektifAlis != null ? Number(k.efektifAlis) : null,
      efektifSatis: k?.efektifSatis != null ? Number(k.efektifSatis) : null,
      tarih: k?.tarih ?? null,
    }
  }

  private parseTcmbSayi(v: string | undefined) {
    if (!v) return null
    const n = Number(String(v).replace(',', '.'))
    return Number.isFinite(n) && n > 0 ? n : null
  }

  private parseTcmbTarih(xml: string) {
    const m = xml.match(/Tarih="(\d{2})\.(\d{2})\.(\d{4})"/i)
    if (!m) return null
    return `${m[3]}-${m[2]}-${m[1]}`
  }

  private parseTcmbXml(xml: string): TcmbKur[] {
    const out: TcmbKur[] = []
    const re = /<Currency\b[^>]*CurrencyCode="([^"]+)"[^>]*>([\s\S]*?)<\/Currency>/gi
    let m: RegExpExecArray | null
    while ((m = re.exec(xml))) {
      const kod = m[1]
      const body = m[2]
      const alis = this.parseTcmbSayi(body.match(/<ForexBuying>([^<]*)<\/ForexBuying>/i)?.[1])
      const satis = this.parseTcmbSayi(body.match(/<ForexSelling>([^<]*)<\/ForexSelling>/i)?.[1])
      const efektifAlis = this.parseTcmbSayi(body.match(/<BanknoteBuying>([^<]*)<\/BanknoteBuying>/i)?.[1])
      const efektifSatis = this.parseTcmbSayi(body.match(/<BanknoteSelling>([^<]*)<\/BanknoteSelling>/i)?.[1])
      if (alis != null || satis != null || efektifAlis != null || efektifSatis != null) {
        out.push({ kod, alis, satis, efektifAlis, efektifSatis })
      }
    }
    return out
  }

  private async fetchTcmbKurlar(tarih: string) {
    const bugun = new Date().toISOString().slice(0, 10)
    const url =
      tarih >= bugun
        ? 'https://www.tcmb.gov.tr/kurlar/today.xml'
        : `https://www.tcmb.gov.tr/kurlar/${tarih.slice(0, 4)}${tarih.slice(5, 7)}/${tarih.slice(8, 10)}${tarih.slice(5, 7)}${tarih.slice(0, 4)}.xml`
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return null
    const xml = await res.text()
    const kurTarihi = this.parseTcmbTarih(xml) ?? tarih
    return { kurTarihi, kurlar: this.parseTcmbXml(xml) }
  }

  private async kurKaydet(kurTarihi: string, kurlar: TcmbKur[]) {
    if (kurlar.length === 0) return
    const mevcut = await this.prisma.doviz.findMany({ select: { kod: true } })
    const kodlar = new Set(mevcut.map((d) => d.kod))
    const tarih = this.tarihBasla(kurTarihi)
    for (const k of kurlar) {
      if (!kodlar.has(k.kod)) continue
      const alis = k.alis ?? k.satis ?? k.efektifAlis ?? k.efektifSatis
      const satis = k.satis ?? k.alis ?? k.efektifSatis ?? k.efektifAlis
      if (alis == null || satis == null) continue
      await this.prisma.dovizKuru.upsert({
        where: { tarih_dovizKodu: { tarih, dovizKodu: k.kod } },
        update: {
          alisKuru: new Prisma.Decimal(alis),
          satisKuru: new Prisma.Decimal(satis),
          efektifAlis: k.efektifAlis == null ? null : new Prisma.Decimal(k.efektifAlis),
          efektifSatis: k.efektifSatis == null ? null : new Prisma.Decimal(k.efektifSatis),
        },
        create: {
          tarih,
          dovizKodu: k.kod,
          alisKuru: new Prisma.Decimal(alis),
          satisKuru: new Prisma.Decimal(satis),
          efektifAlis: k.efektifAlis == null ? null : new Prisma.Decimal(k.efektifAlis),
          efektifSatis: k.efektifSatis == null ? null : new Prisma.Decimal(k.efektifSatis),
        },
      })
    }
  }

  private async kurKaynak() {
    const p = await this.parametre.findOne('doviz', 'kurKaynak').catch(() => null)
    return p?.deger === 'manuel' ? 'manuel' : 'tcmb'
  }

  private async tcmbdenKurAl(tarih: string) {
    if ((await this.kurKaynak()) !== 'tcmb') return null
    try {
      const tcmb = await this.fetchTcmbKurlar(tarih)
      if (!tcmb) return null
      await this.kurKaydet(tcmb.kurTarihi, tcmb.kurlar)
      return tcmb.kurTarihi
    } catch {
      return null
    }
  }

  async findLatestKurlar() {
    const dovizler = await this.prisma.doviz.findMany({
      where: { kullanimda: true },
      orderBy: { sira: 'asc' },
    })

    const results: any[] = []
    let eksikVar = false
    for (const d of dovizler) {
      const sonKur = await this.prisma.dovizKuru.findFirst({
        where: { dovizKodu: d.kod },
        orderBy: { tarih: 'desc' },
      })
      if (!sonKur) eksikVar = true
      results.push(this.kurSatir(d, sonKur))
    }

    if (eksikVar) {
      const bugun = new Date().toISOString().slice(0, 10)
      const alinan = await this.tcmbdenKurAl(bugun)
      if (alinan) return this.findLatestKurlarDb(dovizler)
    }
    return results
  }

  private async findLatestKurlarDb(dovizler: { kod: string; ad: string }[]) {
    const results: any[] = []
    for (const d of dovizler) {
      const sonKur = await this.prisma.dovizKuru.findFirst({
        where: { dovizKodu: d.kod },
        orderBy: { tarih: 'desc' },
      })
      results.push(this.kurSatir(d, sonKur))
    }
    return results
  }

  async findByTarih(tarih: string) {
    const dovizler = await this.prisma.doviz.findMany({
      where: { kullanimda: true },
      orderBy: { sira: 'asc' },
    })

    const basla = this.tarihBasla(tarih)
    const bitis = this.tarihBitis(tarih)
    let kurlar = await this.prisma.dovizKuru.findMany({
      where: { tarih: { gte: basla, lte: bitis } },
    })

    if (kurlar.length === 0) {
      const alinan = await this.tcmbdenKurAl(tarih)
      if (alinan) {
        kurlar = await this.prisma.dovizKuru.findMany({
          where: { tarih: { gte: this.tarihBasla(alinan), lte: this.tarihBitis(alinan) } },
        })
      }
    }

    const kurMap = new Map(kurlar.map((k) => [k.dovizKodu, k]))
    const results: any[] = []
    for (const d of dovizler) {
      let k = kurMap.get(d.kod) ?? null
      if (!k) {
        k = await this.prisma.dovizKuru.findFirst({
          where: { dovizKodu: d.kod, tarih: { lte: bitis } },
          orderBy: { tarih: 'desc' },
        })
      }
      results.push(this.kurSatir(d, k))
    }
    return results
  }
}
