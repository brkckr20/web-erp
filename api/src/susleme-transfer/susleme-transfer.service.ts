import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

export interface TransferSatir {
  kod?: string
  ad?: string
  musteriCariKodu?: string | null
  maliyetGrupKodu?: string | null
  vurusSayisi4mm?: number | string | null
  vurusSayisi?: number | string | null
  hedefVurusSayisi?: number | string | null
  birimFiyat?: number | string | null
  dovizCinsi?: string | null
  kesimFiyat?: number | string | null
  aplika1?: string | null
  aplika2?: string | null
  aplika3?: string | null
  aplika4?: string | null
  aplika5?: string | null
  aplika6?: string | null
  aplika7?: string | null
  aplika8?: string | null
  aplika9?: string | null
  aplika10?: string | null
  aciklama?: string | null
  kullanimda?: boolean | string | number | null
}

export interface TransferAtlanan {
  kod: string
  neden: string
}

export interface TransferSonuc {
  toplam: number
  eklenen: number
  atlanan: TransferAtlanan[]
}

const APLIKA_ALANLARI = Array.from({ length: 10 }, (_, i) => `aplika${i + 1}`)

@Injectable()
export class SuslemeTransferService {
  constructor(private prisma: PrismaService) {}

  private bosla(v: unknown): string | null {
    if (v == null) return null
    if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') return null
    const s = String(v).trim()
    return s === '' ? null : s
  }

  private sayiCoz(v: unknown): number | null | undefined {
    if (v == null) return undefined
    if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') return undefined
    const t = String(v).trim().replace(/\s/g, '')
    if (t === '') return undefined
    const hasComma = t.includes(',')
    const hasDot = t.includes('.')
    let n: number
    if (hasComma && hasDot) n = Number(t.replace(/\./g, '').replace(',', '.'))
    else if (hasComma) n = Number(t.replace(',', '.'))
    else n = Number(t)
    return Number.isFinite(n) ? n : undefined
  }

  private boolCoz(v: unknown): boolean {
    if (v == null) return true
    if (typeof v === 'boolean') return v
    const s = String(v).trim().toLocaleLowerCase('tr-TR')
    if (['0', 'false', 'hayır', 'hayir', 'h', 'yok', 'pasif'].includes(s)) return false
    return true
  }

  private normalize(satir: TransferSatir): { veri: Record<string, unknown> | null; neden?: string } {
    const kod = this.bosla(satir.kod)
    const ad = this.bosla(satir.ad)
    if (!kod) return { veri: null, neden: 'Kod boş' }
    if (!ad) return { veri: null, neden: 'Ad boş' }

    const veri: Record<string, unknown> = {
      kod,
      ad,
      musteriCariKodu: this.bosla(satir.musteriCariKodu),
      maliyetGrupKodu: this.bosla(satir.maliyetGrupKodu),
      dovizCinsi: this.bosla(satir.dovizCinsi),
      aciklama: this.bosla(satir.aciklama),
      kullanimda: this.boolCoz(satir.kullanimda),
    }

    const tamsayilar: [string, unknown][] = [
      ['vurusSayisi4mm', satir.vurusSayisi4mm],
      ['vurusSayisi', satir.vurusSayisi],
      ['hedefVurusSayisi', satir.hedefVurusSayisi],
    ]
    for (const [anahtar, deger] of tamsayilar) {
      if (deger == null || String(deger).trim() === '') continue
      const n = this.sayiCoz(deger)
      if (n == null) return { veri: null, neden: `${anahtar} sayı olmalı` }
      veri[anahtar] = Math.trunc(n)
    }

    const ondaliklar: [string, unknown][] = [
      ['birimFiyat', satir.birimFiyat],
      ['kesimFiyat', satir.kesimFiyat],
    ]
    for (const [anahtar, deger] of ondaliklar) {
      if (deger == null || String(deger).trim() === '') continue
      const n = this.sayiCoz(deger)
      if (n == null) return { veri: null, neden: `${anahtar} sayı olmalı` }
      veri[anahtar] = n
    }

    for (const anahtar of APLIKA_ALANLARI) {
      veri[anahtar] = this.bosla(satir[anahtar as keyof TransferSatir])
    }

    return { veri }
  }

  async importSuslemeler(satirlar: TransferSatir[]): Promise<TransferSonuc> {
    const atlanan: TransferAtlanan[] = []
    const gecerli: Record<string, unknown>[] = []
    const gorulenKod = new Set<string>()

    for (const satir of satirlar) {
      const { veri, neden } = this.normalize(satir)
      if (!veri) {
        atlanan.push({ kod: this.bosla(satir.kod) ?? '(boş)', neden: neden ?? 'Geçersiz satır' })
        continue
      }
      const kod = veri.kod as string
      if (gorulenKod.has(kod)) {
        atlanan.push({ kod, neden: 'Excel içinde tekrar eden kod' })
        continue
      }
      gorulenKod.add(kod)
      gecerli.push(veri)
    }

    if (gecerli.length === 0) return { toplam: satirlar.length, eklenen: 0, atlanan }

    const cariKodlar = [...new Set(gecerli.map((v) => v.musteriCariKodu as string | null).filter((c): c is string => !!c))]
    const cariMap = new Map<string, number>()
    // `in` listesi MSSQL parametre limitine takılmasın
    for (let i = 0; i < cariKodlar.length; i += 1000) {
      const parca = cariKodlar.slice(i, i + 1000)
      const cariler = await this.prisma.cariHesap.findMany({
        where: { kod: { in: parca } },
        select: { id: true, kod: true },
      })
      for (const c of cariler) cariMap.set(c.kod, c.id)
    }

    const grupKodlar = [...new Set(gecerli.map((v) => v.maliyetGrupKodu as string | null).filter((c): c is string => !!c))]
    const grupSet = new Set<string>()
    for (let i = 0; i < grupKodlar.length; i += 1000) {
      const parca = grupKodlar.slice(i, i + 1000)
      const gruplar = await this.prisma.maliyetGrup.findMany({ where: { kod: { in: parca } }, select: { kod: true } })
      for (const g of gruplar) grupSet.add(g.kod)
    }

    const mevcutKodlar = new Set<string>()
    for (let i = 0; i < gecerli.length; i += 1000) {
      const parca = gecerli.slice(i, i + 1000).map((v) => v.kod as string)
      const rows = await this.prisma.susleme.findMany({ where: { kod: { in: parca } }, select: { kod: true } })
      for (const r of rows) mevcutKodlar.add(r.kod)
    }

    const eklenecek: Record<string, unknown>[] = []
    for (const veri of gecerli) {
      const kod = veri.kod as string
      const cariKodu = veri.musteriCariKodu as string | null
      const grupKodu = veri.maliyetGrupKodu as string | null
      if (mevcutKodlar.has(kod)) {
        atlanan.push({ kod, neden: 'Sistemde zaten kayıtlı' })
        continue
      }
      if (cariKodu && !cariMap.has(cariKodu)) {
        atlanan.push({ kod, neden: `Cari hesap bulunamadı: ${cariKodu}` })
        continue
      }
      if (grupKodu && !grupSet.has(grupKodu)) {
        atlanan.push({ kod, neden: `Maliyet grubu bulunamadı: ${grupKodu}` })
        continue
      }
      const kalan = { ...veri }
      delete kalan.musteriCariKodu
      eklenecek.push({ ...kalan, musteriCariId: cariKodu ? cariMap.get(cariKodu) : null })
    }

    let eklenen = 0
    if (eklenecek.length > 0) {
      try {
        // Kolon sayısı × satır MSSQL 2100 parametre limitini aşmasın
        for (let i = 0; i < eklenecek.length; i += 100) {
          const parca = eklenecek.slice(i, i + 100)
          const sonuc = await this.prisma.susleme.createMany({ data: parca as never[] })
          eklenen += sonuc.count
        }
      } catch {
        atlanan.push({ kod: '-', neden: 'Veritabanı hatası, bazı satırlar eklenemedi' })
      }
    }

    return { toplam: satirlar.length, eklenen, atlanan }
  }
}
