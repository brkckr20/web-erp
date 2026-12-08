import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

export interface TransferSatir {
  kod?: string
  ad?: string
  aciklama?: string | null
  renk?: string | null
  cariKodu?: string | null
  talepTarihi?: string | number | null
  okeyTarihi?: string | number | null
  fiyat?: number | string | null
  dovizCinsi?: string | null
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

@Injectable()
export class BaskiDesenTransferService {
  constructor(private prisma: PrismaService) {}

  private bosla(v: unknown): string | null {
    if (v == null) return null
    if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') return null
    const s = String(v).trim()
    return s === '' ? null : s
  }

  private kodKey(kod: string): string {
    return kod.toLocaleUpperCase('tr-TR')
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

  private tarihCoz(v: unknown): Date | null | undefined {
    if (v == null) return undefined
    if (v instanceof Date && !Number.isNaN(v.getTime())) return v
    if (typeof v === 'number' && Number.isFinite(v)) {
      const d = new Date((v - 25569) * 86400 * 1000)
      return Number.isNaN(d.getTime()) ? undefined : d
    }
    if (typeof v !== 'string') return undefined
    const t = v.trim()
    if (t === '') return undefined
    const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (iso) {
      const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
      return Number.isNaN(d.getTime()) ? undefined : d
    }
    const tr = t.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/)
    if (tr) {
      const d = new Date(Number(tr[3]), Number(tr[2]) - 1, Number(tr[1]))
      return Number.isNaN(d.getTime()) ? undefined : d
    }
    const d = new Date(t)
    return Number.isNaN(d.getTime()) ? undefined : d
  }

  private boolCoz(v: unknown): boolean | undefined {
    if (v == null) return undefined
    if (typeof v === 'boolean') return v
    if (typeof v === 'number') return v !== 0
    if (typeof v !== 'string') return undefined
    const t = v.trim().toLowerCase()
    if (t === '') return undefined
    if (['1', 'true', 'evet', 'aktif', 'e', 'yes'].includes(t)) return true
    if (['0', 'false', 'hayir', 'hayır', 'pasif', 'h', 'no'].includes(t)) return false
    return undefined
  }

  private normalize(satir: TransferSatir): { veri: Record<string, unknown> | null; neden?: string } {
    const kod = this.bosla(satir.kod)
    const ad = this.bosla(satir.ad)
    if (!kod) return { veri: null, neden: 'Kod boş' }
    if (!ad) return { veri: null, neden: 'Ad boş' }

    const fiyat = this.sayiCoz(satir.fiyat)
    if (satir.fiyat != null && String(satir.fiyat).trim() !== '' && fiyat == null) {
      return { veri: null, neden: 'Fiyat sayı olmalı' }
    }

    const talepTarihi = this.tarihCoz(satir.talepTarihi)
    if (satir.talepTarihi != null && String(satir.talepTarihi).trim() !== '' && talepTarihi === undefined) {
      return { veri: null, neden: 'Talep tarihi geçersiz' }
    }
    const okeyTarihi = this.tarihCoz(satir.okeyTarihi)
    if (satir.okeyTarihi != null && String(satir.okeyTarihi).trim() !== '' && okeyTarihi === undefined) {
      return { veri: null, neden: 'Okey tarihi geçersiz' }
    }

    const kullanimda = this.boolCoz(satir.kullanimda)
    if (satir.kullanimda != null && String(satir.kullanimda).trim() !== '' && kullanimda === undefined) {
      return { veri: null, neden: 'Kullanımda değeri geçersiz' }
    }

    const veri: Record<string, unknown> = {
      kod,
      ad,
      aciklama: this.bosla(satir.aciklama),
      renk: this.bosla(satir.renk),
      cariKodu: this.bosla(satir.cariKodu),
      dovizCinsi: this.bosla(satir.dovizCinsi),
    }
    if (talepTarihi !== undefined) veri.talepTarihi = talepTarihi
    if (okeyTarihi !== undefined) veri.okeyTarihi = okeyTarihi
    if (fiyat != null) veri.fiyat = fiyat
    if (kullanimda !== undefined) veri.kullanimda = kullanimda
    return { veri }
  }

  async importDesenler(satirlar: TransferSatir[]): Promise<TransferSonuc> {
    const atlanan: TransferAtlanan[] = []
    const gecerli: Record<string, unknown>[] = []
    const gorulenKod = new Set<string>()

    for (const satir of satirlar) {
      const { veri, neden } = this.normalize(satir)
      const kod = veri?.kod as string
      if (!veri) {
        atlanan.push({ kod: (this.bosla(satir.kod) ?? '') || '(boş)', neden: neden ?? 'Geçersiz satır' })
        continue
      }
      const key = this.kodKey(kod)
      if (gorulenKod.has(key)) {
        atlanan.push({ kod, neden: 'Excel içinde tekrar eden kod' })
        continue
      }
      gorulenKod.add(key)
      gecerli.push(veri)
    }

    if (gecerli.length === 0) {
      return { toplam: satirlar.length, eklenen: 0, atlanan }
    }

    const kodlar = gecerli.map((v) => v.kod as string)
    const mevcutKodSet = new Set<string>()
    for (let i = 0; i < kodlar.length; i += 1000) {
      const parca = kodlar.slice(i, i + 1000)
      const rows = await this.prisma.baskiDesen.findMany({
        where: { kod: { in: parca } },
        select: { kod: true },
      })
      for (const r of rows) mevcutKodSet.add(this.kodKey(r.kod))
    }

    const cariKodlar = [...new Set(gecerli.map((v) => v.cariKodu as string | null).filter((c): c is string => !!c))]
    const mevcutCariler = new Set<string>()
    for (let i = 0; i < cariKodlar.length; i += 1000) {
      const parca = cariKodlar.slice(i, i + 1000)
      if (parca.length === 0) break
      const cariler = await this.prisma.cariHesap.findMany({
        where: { kod: { in: parca } },
        select: { kod: true },
      })
      for (const c of cariler) mevcutCariler.add(c.kod)
    }

    const eklenecek: Record<string, unknown>[] = []
    for (const veri of gecerli) {
      const kod = veri.kod as string
      const cariKodu = veri.cariKodu as string | null
      if (mevcutKodSet.has(this.kodKey(kod))) {
        atlanan.push({ kod, neden: 'Sistemde zaten kayıtlı' })
        continue
      }
      if (cariKodu && !mevcutCariler.has(cariKodu)) {
        atlanan.push({ kod, neden: `Cari hesap bulunamadı: ${cariKodu}` })
        continue
      }
      eklenecek.push(veri)
    }

    let eklenen = 0
    if (eklenecek.length > 0) {
      try {
        for (let i = 0; i < eklenecek.length; i += 500) {
          const parca = eklenecek.slice(i, i + 500)
          const sonuc = await this.prisma.baskiDesen.createMany({ data: parca as never[] })
          eklenen += sonuc.count
        }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Bilinmeyen hata'
        atlanan.push({ kod: '-', neden: `Veritabanı hatası: ${msg}` })
      }
    }

    return { toplam: satirlar.length, eklenen, atlanan }
  }
}
