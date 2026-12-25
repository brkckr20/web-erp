import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { randomUUID } from 'crypto'
import { PrismaService } from '../prisma/prisma.service'
import { stokTipiTamamlandi } from '../irsaliye/irsaliye.service'
import { CreateFaturaDto } from './dto/create-fatura.dto'
import { UpdateFaturaDto } from './dto/create-fatura.dto'
import { hizmetBelgeBaglantisiniYaz } from '../uretim-hareket/hizmet-baglanti'
import { E_FATURA_GONDERILDI } from './e-fatura.service'

function padNo(n: number): string {
  return n.toString().padStart(8, '0')
}

const FATURA_BORC_TIPLERI = new Set(['120', '121', '138', '126', '192', '8', '125', '123', '122', '124', '133', '139', '127'])
const FATURA_ALACAK_TIPLERI = new Set(['2', '3', '4', '12', '23', '1', '22', '7', '9', '92', '11', '107'])
const FATURA_CARI_HAREKET_ATLA = new Set(['134', '5', '6'])
const KUR_FARKI_TIPLERI = new Set(['107', '127'])
const ALINAN_KAYNAK_TIPLERI = new Set(['1', '5', '6', '7', '9', '11', '22', '92', '122', '124', '133', '139'])
const VERILEN_KAYNAK_TIPLERI = new Set(['2', '3', '4', '8', '12', '23', '120', '121', '123', '125', '126', '134', '138', '192'])
const ALINAN_KUR_FARKI_TIPI = '107'
const VERILEN_KUR_FARKI_TIPI = '127'
const TL_KODLARI = new Set(['', 'TL', 'TRY'])

// İrsaliyeden gelen kalemde miktar tarafı kilitlidir: malzeme + miktar alanları
// her kayıtta kaynak irsaliye kaleminden kopyalanır, istemci değeri yok sayılır.
// Fiyat tarafı (birimFiyat/doviz/kdv/satirTutari) faturaya özeldir, istemciden alınır.
const KALEM_INCLUDE = {
  malzeme: true,
  verilenHizmet: true,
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
  kaynakFatura: { select: { id: true, faturaNo: true, faturaTipi: true, dovizCinsi: true, dovizKuru: true, faturaTarihi: true } },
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
      dovizTutari: fiyatOverride?.dovizTutari ?? kaynak.dovizTutari,
      uuid: randomUUID(),
    }
  }

  private sayi(v: any): number {
    if (v == null || v === '') return 0
    const n = Number(typeof v === 'string' ? v.replace(',', '.') : v)
    return Number.isFinite(n) ? n : 0
  }

  private dovizKoduNormalize(v: any): string | null {
    const s = String(v ?? '').trim().toUpperCase()
    return s || null
  }

  private kurTarihiDate(v: any): Date | null {
    if (!v) return null
    if (typeof v === 'string') {
      const iso = v.slice(0, 10)
      const d = new Date(`${iso}T00:00:00.000Z`)
      return isNaN(d.getTime()) ? null : d
    }
    const d = v instanceof Date ? v : new Date(v)
    if (isNaN(d.getTime())) return null
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  }

  private async dovizKuruBul(tx: any, cinsi: string, tarih: Date | null, _alinan: boolean): Promise<Prisma.Decimal | null> {
    const kayit = await tx.dovizKuru.findFirst({
      where: { dovizKodu: cinsi, ...(tarih ? { tarih: { lte: tarih } } : {}) },
      orderBy: { tarih: 'desc' },
    })
    if (!kayit) return null
    const deger = kayit.satisKuru ?? kayit.alisKuru
    if (deger == null || !(Number(deger) > 0)) return null
    return new Prisma.Decimal(deger).toDecimalPlaces(6)
  }

  private kaynakMatrahVeKdv(kalemler: any[]): { matrahDoviz: Prisma.Decimal; kdvOrani: number } {
    let matrah = new Prisma.Decimal(0)
    let kdv = new Prisma.Decimal(0)
    for (const k of kalemler ?? []) {
      const tutar = new Prisma.Decimal(Number(k.satirTutari ?? 0))
      if (tutar.lte(0)) continue
      const oran = new Prisma.Decimal(Number(k.kdv ?? 0))
      if (k.kdvDahil === true && oran.gt(0)) {
        const m = tutar.div(new Prisma.Decimal(1).add(oran.div(100)))
        matrah = matrah.add(m)
        kdv = kdv.add(tutar.sub(m))
      } else {
        matrah = matrah.add(tutar)
        kdv = kdv.add(tutar.mul(oran).div(100))
      }
    }
    matrah = matrah.toDecimalPlaces(2)
    const oranToplam = matrah.gt(0) ? kdv.div(matrah).mul(100).toDecimalPlaces(2) : new Prisma.Decimal(0)
    return { matrahDoviz: matrah, kdvOrani: Number(oranToplam) }
  }

  // Kur farkı faturası: kaynak faturadan matrah/kur/KDV miras alınır, tek hizmet satırı sunucuda üretilir.
  private async kurFarkiHazirla(
    tx: any,
    faturaTipi: string,
    data: any,
    gelenKalemler: any[],
    faturaTarihi: any,
    haricId?: number,
  ): Promise<any[]> {
    const alinan = faturaTipi === ALINAN_KUR_FARKI_TIPI
    const kaynakId = Number(data.kaynakFaturaId)
    if (!kaynakId) throw new BadRequestException('Kur farkı faturası için kaynak fatura seçilmelidir')
    if (haricId && kaynakId === haricId) throw new BadRequestException('Fatura kendisine kaynak olamaz')
    const kaynak = await tx.fatura.findUnique({ where: { id: kaynakId }, include: { kalemler: true } })
    if (!kaynak) throw new BadRequestException('Kaynak fatura bulunamadı')
    if (KUR_FARKI_TIPLERI.has(kaynak.faturaTipi))
      throw new BadRequestException('Kur farkı faturası başka bir kur farkı faturasına kaynak olamaz')
    const uygunKaynak = alinan ? ALINAN_KAYNAK_TIPLERI.has(kaynak.faturaTipi) : VERILEN_KAYNAK_TIPLERI.has(kaynak.faturaTipi)
    if (!uygunKaynak)
      throw new BadRequestException(
        alinan
          ? 'Alınan kur farkı faturası yalnız alış faturalarına kesilebilir'
          : 'Verilen kur farkı faturası yalnız satış faturalarına kesilebilir',
      )
    if (!kaynak.cariHesapId) throw new BadRequestException('Kaynak faturada cari hesap yok')
    const kaynakCinsi = this.dovizKoduNormalize(kaynak.dovizCinsi)
    const kaynakKur = this.sayi(kaynak.dovizKuru)
    if (!kaynakCinsi || TL_KODLARI.has(kaynakCinsi) || !(kaynakKur > 0))
      throw new BadRequestException('Kur farkı faturası yalnız dövizli (kur bilgisi olan) faturaya kesilebilir')
    const ayni = await tx.fatura.findFirst({
      where: { kaynakFaturaId: kaynak.id, ...(haricId ? { id: { not: haricId } } : {}) },
      select: { faturaNo: true },
    })
    if (ayni) throw new BadRequestException(`Bu faturaya zaten kur farkı faturası kesilmiş: ${ayni.faturaNo}`)
    const cariGelen = data.cariHesapId != null ? Number(data.cariHesapId) : null
    if (cariGelen != null && cariGelen !== kaynak.cariHesapId)
      throw new BadRequestException('Kur farkı faturası kaynak faturayla aynı cari hesaba kesilmelidir')
    data.cariHesapId = kaynak.cariHesapId

    data.faturaTarihi = data.faturaTarihi ?? this.kurTarihiDate(faturaTarihi) ?? new Date()
    const kurTarihiGirilen = this.kurTarihiDate(data.kurTarihi)
    const faturaTarihiDate = this.kurTarihiDate(data.faturaTarihi)!
    let kurTarihi = kurTarihiGirilen ?? faturaTarihiDate
    let yeniKur = this.sayi(data.dovizKuru)
    if (!(yeniKur > 0)) {
      if (!kurTarihiGirilen) {
        kurTarihi = new Date(faturaTarihiDate)
        kurTarihi.setUTCDate(kurTarihi.getUTCDate() - 1)
      }
      const bulunan = await this.dovizKuruBul(tx, kaynakCinsi, kurTarihi, alinan)
      if (bulunan) yeniKur = Number(bulunan)
    }
    if (!(yeniKur > 0))
      throw new BadRequestException(`Kur bulunamadı (${kaynakCinsi} / ${kurTarihi.toISOString().slice(0, 10)}). Kur bilgisini elle giriniz.`)
    const yeniKurDec = new Prisma.Decimal(yeniKur).toDecimalPlaces(6)
    const kaynakKurDec = new Prisma.Decimal(kaynakKur).toDecimalPlaces(6)
    const { matrahDoviz, kdvOrani } = this.kaynakMatrahVeKdv(kaynak.kalemler ?? [])
    if (matrahDoviz.lte(0)) throw new BadRequestException('Kaynak faturada matrah bulunamadı')
    const farkMatrah = matrahDoviz.mul(yeniKurDec.sub(kaynakKurDec)).toDecimalPlaces(2)
    if (farkMatrah.lte(0))
      throw new BadRequestException('Kur farkı negatif veya sıfır. Bu durum için iade faturası kullanılmalıdır.')
    const kdvOraniDec = new Prisma.Decimal(kdvOrani).toDecimalPlaces(2)
    const kdvTutar = farkMatrah.mul(kdvOraniDec).div(100).toDecimalPlaces(2)
    const brut = farkMatrah.add(kdvTutar).toDecimalPlaces(2)

    const ilk = gelenKalemler?.[0] as any
    if (!ilk) throw new BadRequestException('Kur farkı faturası için hizmet kartı seçilmelidir')
    const kalem: any = {
      ...(ilk.id ? { id: ilk.id } : {}),
      ...(ilk.uuid ? { uuid: ilk.uuid } : {}),
      tip: 'Hizmet',
      takipNo: null,
      brutAgirlik: null,
      netAgirlik: null,
      brutMetre: null,
      netMetre: null,
      adet: 1,
      olcuBirimi: 'adet',
      miktar: new Prisma.Decimal(1),
      birimFiyat: brut,
      kdv: kdvOraniDec,
      kdvDahil: true,
      iskontoOrani: new Prisma.Decimal(0),
      iskontoTutari: new Prisma.Decimal(0),
      satirTutari: brut,
      dovizTutari: brut,
      doviz: 'TL',
      aciklama: ilk.aciklama || null,
      varyant1RenkId: null,
      varyant2RenkId: null,
      boyahaneRenkId: null,
    }
    if (alinan) {
      const malzemeId = Number(ilk.malzemeId)
      if (!malzemeId) throw new BadRequestException('Alınan hizmet kartı seçilmelidir')
      const hizmet = await tx.malzeme.findUnique({ where: { id: malzemeId }, select: { id: true, tip: true, ad: true } })
      if (!hizmet || hizmet.tip !== 6)
        throw new BadRequestException('Alınan kur farkı faturasında yalnız alınan hizmet kartı kullanılabilir')
      kalem.malzemeId = hizmet.id
      kalem.verilenHizmetId = null
      kalem.aciklama = kalem.aciklama || `Kur farkı: ${hizmet.ad} (${kaynak.faturaNo})`
    } else {
      const verilenHizmetId = Number(ilk.verilenHizmetId)
      if (!verilenHizmetId) throw new BadRequestException('Verilen hizmet kartı seçilmelidir')
      const hizmet = await tx.verilenHizmet.findUnique({ where: { id: verilenHizmetId }, select: { id: true, ad: true } })
      if (!hizmet) throw new BadRequestException('Verilen hizmet kartı bulunamadı')
      kalem.malzemeId = null
      kalem.verilenHizmetId = hizmet.id
      kalem.aciklama = kalem.aciklama || `Kur farkı: ${hizmet.ad} (${kaynak.faturaNo})`
    }

    data.kaynakFaturaId = kaynak.id
    data.dovizCinsi = kaynakCinsi
    data.dovizKuru = yeniKurDec
    data.kurTarihi = kurTarihi
    data.kaynakMatrahDoviz = matrahDoviz
    data.kaynakKur = kaynakKurDec
    data.yeniKur = yeniKurDec
    return [kalem]
  }

  // Normal fatura: döviz cinsi girildiyse kur zorunlu; TL ise kur/tarih temizlenir.
  private async dovizAlanlariniIsle(
    tx: any,
    faturaTipi: string,
    data: any,
    faturaTarihi: any,
    _haricId?: number,
    mevcut?: any,
  ) {
    if ('kaynakFaturaId' in data && data.kaynakFaturaId != null)
      throw new BadRequestException('Kaynak fatura yalnız kur farkı faturalarında kullanılabilir')
    if ('kaynakFaturaId' in data) data.kaynakFaturaId = null
    const cinsiVar = 'dovizCinsi' in data
    const kurVar = 'dovizKuru' in data
    const tarihVar = 'kurTarihi' in data
    if (!cinsiVar && !kurVar && !tarihVar) return
    const cinsiGelen = cinsiVar ? this.dovizKoduNormalize(data.dovizCinsi) : undefined
    const kurGelen = kurVar ? this.sayi(data.dovizKuru) : undefined
    if (tarihVar) data.kurTarihi = this.kurTarihiDate(data.kurTarihi)
    const cinsi = cinsiGelen !== undefined ? cinsiGelen : (this.dovizKoduNormalize(mevcut?.dovizCinsi) ?? null)
    if (!cinsi || TL_KODLARI.has(cinsi)) {
      if (cinsiGelen === null && kurGelen != null && kurGelen > 0)
        throw new BadRequestException('Dövizli fatura için döviz cinsi seçilmelidir')
      data.dovizCinsi = cinsi && TL_KODLARI.has(cinsi) ? 'TL' : null
      data.dovizKuru = null
      data.kurTarihi = null
      return
    }
    const kur = kurGelen !== undefined ? kurGelen : this.sayi(mevcut?.dovizKuru)
    if (!(kur > 0)) throw new BadRequestException('Dövizli fatura için kur giriniz')
    data.dovizCinsi = cinsi
    data.dovizKuru = new Prisma.Decimal(kur).toDecimalPlaces(6)
    if (!tarihVar && (!mevcut || (!mevcut.kurTarihi && kurGelen !== undefined))) {
      const baz = this.kurTarihiDate(faturaTarihi) ?? this.kurTarihiDate(new Date())!
      baz.setUTCDate(baz.getUTCDate() - 1)
      data.kurTarihi = baz
    }
  }

  async create(dto: CreateFaturaDto) {
    const data: any = { ...dto }
    if (dto.faturaTarihi) data.faturaTarihi = new Date(dto.faturaTarihi)
    if (dto.sevkTarihi) data.sevkTarihi = new Date(dto.sevkTarihi)
    if (dto.kayitTarihi) data.kayitTarihi = new Date(dto.kayitTarihi)
    if (dto.guncellemeTarihi) data.guncellemeTarihi = new Date(dto.guncellemeTarihi)
    await this.resolveMasrafYeri(this.prisma, data)
    let kalemler: any[] = dto.kalemler ?? []
    const irsaliyeIds = dto.irsaliyeIds ?? []
    delete data.kalemler
    delete data.irsaliyeIds
    if (KUR_FARKI_TIPLERI.has(dto.faturaTipi)) {
      kalemler = await this.kurFarkiHazirla(this.prisma, dto.faturaTipi, data, kalemler, data.faturaTarihi)
    } else {
      await this.dovizAlanlariniIsle(this.prisma, dto.faturaTipi, data, data.faturaTarihi, undefined, undefined)
    }
    this.dogrulaCariHesap(dto.faturaTipi, data.cariHesapId)
    if (!KUR_FARKI_TIPLERI.has(dto.faturaTipi)) {
      await this.kontrolCariRisk(dto.faturaTipi, data.cariHesapId, kalemler)
    }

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
        delete kalemData.verilenHizmet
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
          const { id: _id, irsaliyeKalemId: _ik, faturaId: _f, uuid: _u, malzeme: _m, verilenHizmet: _vh, verilenHizmetId: _vhid, uretimHareketId: _uh, uretimHareketBelgeleri: _uhb, ...rest } = k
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
            dovizCinsi: fatura.dovizCinsi,
            dovizKuru: fatura.dovizKuru,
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
    if (mevcut.eFaturaDurum === E_FATURA_GONDERILDI) {
      throw new BadRequestException('Gönderilmiş e-Faturası bulunan fatura güncellenemez')
    }
    const faturaTipi = dto.faturaTipi ?? mevcut.faturaTipi
    const cariHesapIdGelen = dto.cariHesapId ?? mevcut.cariHesapId
    this.dogrulaCariHesap(faturaTipi, cariHesapIdGelen)
    if (!KUR_FARKI_TIPLERI.has(faturaTipi)) {
      const kontrolKalemler = (dto as any).kalemler ?? (mevcut as any).kalemler ?? []
      await this.kontrolCariRisk(faturaTipi, cariHesapIdGelen, kontrolKalemler, id)
    }
    const data: any = { ...dto }
    if (dto.faturaTarihi) data.faturaTarihi = new Date(dto.faturaTarihi)
    if (dto.sevkTarihi) data.sevkTarihi = new Date(dto.sevkTarihi)
    if (dto.kayitTarihi) data.kayitTarihi = new Date(dto.kayitTarihi)
    if (dto.guncellemeTarihi) data.guncellemeTarihi = new Date(dto.guncellemeTarihi)
    let kalemler: any[] | undefined = (dto as any).kalemler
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
      const etkinTarih = data.faturaTarihi ?? mevcut.faturaTarihi
      if (KUR_FARKI_TIPLERI.has(faturaTipi)) {
        if (data.kaynakFaturaId == null) data.kaynakFaturaId = (mevcut as any).kaynakFaturaId ?? null
        const gelen = kalemler ?? (mevcut as any).kalemler?.map((k: any) => ({
          id: k.id,
          uuid: k.uuid,
          malzemeId: k.malzemeId,
          verilenHizmetId: k.verilenHizmetId,
        })) ?? []
        kalemler = await this.kurFarkiHazirla(tx, faturaTipi, data, gelen, etkinTarih, id)
      } else {
        await this.dovizAlanlariniIsle(tx, faturaTipi, data, etkinTarih, id, mevcut)
      }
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
          delete kalemData.verilenHizmet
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
    const mevcut = await this.findOne(id)
    if (mevcut.eFaturaDurum === E_FATURA_GONDERILDI) {
      throw new BadRequestException('Gönderilmiş e-Faturası bulunan fatura silinemez')
    }
    const bagliKurFarki = await this.prisma.fatura.findFirst({
      where: { kaynakFaturaId: id },
      select: { faturaNo: true },
    })
    if (bagliKurFarki) {
      throw new BadRequestException(`Bu faturaya bağlı kur farkı faturası var (${bagliKurFarki.faturaNo}); önce onu silin`)
    }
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
    const kurFarki = KUR_FARKI_TIPLERI.has(fatura.faturaTipi)
    const cariTip = yon === 'BORC' ? 'CARI_BORC' : 'CARI_ALACAK'
    const karsiTip = this.faturaKarsiHesapTipi(fatura.faturaTipi)
    const cariHesapKodu = this.cozEntegrasyonHesapKodu(kurallar, cariTip, fatura.faturaTipi, fatura.depoId, fatura.fasonTipiId ?? null, null) ?? await this.faturaCariHesapKodu(tx, fatura)

    const kdvGruplari = this.hesaplaKdvGruplari(fatura.kalemler ?? [])
    const toplamKdv = kdvGruplari.reduce((acc, g) => acc.add(g.tutar), new Prisma.Decimal(0)).toDecimalPlaces(2)
    const matrah = toplam.sub(toplamKdv).toDecimalPlaces(2)

    const dovizKodHam = this.dovizKoduNormalize(fatura.dovizCinsi)
    const dovizKod = dovizKodHam && !TL_KODLARI.has(dovizKodHam) ? dovizKodHam : null
    const dovizKuruVal = dovizKod && this.sayi(fatura.dovizKuru) > 0 ? new Prisma.Decimal(fatura.dovizKuru).toDecimalPlaces(6) : null
    const dovizTutariVal = dovizKuruVal ? toplam.div(dovizKuruVal).toDecimalPlaces(2) : null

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
        doviz: dovizKod,
        dovizKuru: dovizKuruVal,
        dovizTutari: dovizTutariVal,
        borc: cariBorc,
        alacak: cariAlacak,
      },
    ]

    let karsiHesapKodu: string
    let karsiHesapAdi: string
    if (kurFarki) {
      karsiHesapKodu = this.cozEntegrasyonHesapKodu(kurallar, 'KUR_FARKI', fatura.faturaTipi, fatura.depoId, fatura.fasonTipiId ?? null, null)
        ?? await this.varsayilanHesapKodu(tx, [yon === 'ALACAK' ? '656' : '646'])
        ?? (yon === 'ALACAK' ? '656' : '646')
      karsiHesapAdi = yon === 'ALACAK' ? 'Kur Farkı Zararı' : 'Kur Farkı Kazancı'
    } else {
      karsiHesapKodu = this.cozEntegrasyonHesapKodu(kurallar, karsiTip, fatura.faturaTipi, fatura.depoId, fatura.fasonTipiId ?? null, null) ?? await this.faturaKarsiHesapKodu(tx, fatura.faturaTipi)
      karsiHesapAdi = this.faturaKarsiHesapAdi(fatura.faturaTipi)
    }
    satirlar.push({
      hesapKodu: karsiHesapKodu,
      hesapAdi: karsiHesapAdi,
      cariHesapId: null,
      ozelKod: null,
      aciklama: fatura.aciklama ?? null,
      vadeTarihi: fatura.faturaTarihi ?? null,
      miktar: null,
      belgeNo: fatura.faturaNo ?? null,
      doviz: dovizKod,
      dovizKuru: dovizKuruVal,
      dovizTutari: null,
      borc: yon === 'ALACAK' ? matrah : new Prisma.Decimal(0),
      alacak: yon === 'BORC' ? matrah : new Prisma.Decimal(0),
    })

    for (const g of kdvGruplari) {
      if (g.tutar.lte(0)) continue
      const kdvTip = yon === 'ALACAK' ? 'INDIRILECEK_KDV' : 'HESAPLANAN_KDV'
      const kdvKok = yon === 'ALACAK' ? '191' : '391'
      const kdvBorcTaraf = yon === 'ALACAK'
      const kdvHesap = this.cozEntegrasyonHesapKodu(kurallar, kdvTip, fatura.faturaTipi, fatura.depoId, fatura.fasonTipiId ?? null, g.oran)
        ?? await this.varsayilanHesapKodu(tx, [kdvKok])
        ?? kdvKok
      satirlar.push({
        hesapKodu: kdvHesap,
        hesapAdi: kdvBorcTaraf ? `İndirilecek KDV %${g.oran}` : `Hesaplanan KDV %${g.oran}`,
        cariHesapId: null,
        ozelKod: null,
        aciklama: fatura.aciklama ?? null,
        vadeTarihi: fatura.faturaTarihi ?? null,
        miktar: null,
        belgeNo: fatura.faturaNo ?? null,
        doviz: dovizKod,
        dovizKuru: dovizKuruVal,
        dovizTutari: null,
        borc: kdvBorcTaraf ? g.tutar : new Prisma.Decimal(0),
        alacak: kdvBorcTaraf ? new Prisma.Decimal(0) : g.tutar,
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
    if (['1', '22', '7', '9', '92', '11', '107'].includes(faturaTipi)) return 'ALIS'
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
