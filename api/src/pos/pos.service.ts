import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { IrsaliyeService } from '../irsaliye/irsaliye.service'
import { CariHesapFisService } from '../cari-hesap-fis/cari-hesap-fis.service'
import { ParametreService } from '../parametre/parametre.service'
import { PosSatisDto, PosTerminalDto } from './dto/pos-satis.dto'

const POS_TIP = '121'
const para = (v: number) => Math.round((Number(v) + Number.EPSILON) * 100) / 100
/** Malzeme.kdvGenel "%20" gibi metinler de tutabiliyor; sayısal oranı döndürür. */
const kdvOrani = (v: unknown): number | null => {
  const n = parseFloat(String(v ?? '').replace(/\s|%/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

@Injectable()
export class PosService {
  constructor(
    private prisma: PrismaService,
    private irsaliyeler: IrsaliyeService,
    private cariFisleri: CariHesapFisService,
    private parametreler: ParametreService,
  ) {}

  /**
   * Terminal çözümleme zinciri:
   * 1) açıkça istenen terminal  2) giriş yapan kullanıcının bağlı terminali  3) ilk aktif terminal.
   * Böylece lokasyon, oturum token'ındaki kullanıcıdan otomatik anlaşılır.
   */
  private terminalCoz(terminalId?: number, kullaniciId?: number) {
    return (async () => {
      if (terminalId) {
        return this.prisma.posTerminal.findFirst({
          where: { id: terminalId, aktif: true },
          include: { depo: { select: { id: true, kod: true, ad: true } } },
        })
      }
      if (kullaniciId) {
        const kullanici = await this.prisma.kullanici.findUnique({
          where: { id: kullaniciId },
          select: { posTerminalId: true },
        })
        if (kullanici?.posTerminalId) {
          const t = await this.prisma.posTerminal.findFirst({
            where: { id: kullanici.posTerminalId, aktif: true },
            include: { depo: { select: { id: true, kod: true, ad: true } } },
          })
          if (t) return t
        }
      }
      return this.prisma.posTerminal.findFirst({
        where: { aktif: true },
        orderBy: [{ sira: 'asc' }, { kod: 'asc' }],
        include: { depo: { select: { id: true, kod: true, ad: true } } },
      })
    })()
  }

  async ayarlar(terminalId?: number, kullaniciId?: number) {
    const terminal = await this.terminalCoz(terminalId, kullaniciId)
    const [kasaP, cariP] = await Promise.all([
      this.parametreler.findOne('pos', 'kasaKodu'),
      this.parametreler.findOne('pos', 'varsayilanCari'),
    ])
    // Terminal kendi kasa/carisini taşıyorsa geneli (parametre) ezer.
    const kasaKodu = terminal?.kasaKodu?.trim() || kasaP?.deger?.trim() || null
    const varsayilanCari = terminal?.varsayilanCari?.trim() || cariP?.deger?.trim() || null
    const [kasa, cari] = await Promise.all([
      kasaKodu
        ? this.prisma.kasaBankaHesap.findUnique({
            where: { kod: kasaKodu },
            select: { id: true, kod: true, ad: true, muhasebeHesapKodu: true },
          })
        : Promise.resolve(null),
      varsayilanCari
        ? this.prisma.cariHesap.findUnique({
            where: { kod: varsayilanCari },
            select: { id: true, kod: true, ad: true },
          })
        : Promise.resolve(null),
    ])
    return {
      kasaKodu,
      kasa,
      varsayilanCari,
      cari,
      terminal: terminal ? { id: terminal.id, kod: terminal.kod, ad: terminal.ad } : null,
      depoId: terminal?.depoId ?? null,
      depo: terminal?.depo ?? null,
    }
  }

  async terminaller(aktifMi = false) {
    return this.prisma.posTerminal.findMany({
      where: aktifMi ? { aktif: true } : undefined,
      orderBy: [{ sira: 'asc' }, { kod: 'asc' }],
      include: { depo: { select: { id: true, kod: true, ad: true } } },
    })
  }

  async terminalKaydet(dto: PosTerminalDto, id?: number) {
    const ad = (dto.ad ?? '').trim()
    if (!ad) throw new BadRequestException('Terminal adı zorunludur')
    let kod = (dto.kod ?? '').trim().toUpperCase()
    if (!kod) {
      const rows = await this.prisma.posTerminal.findMany({ where: { kod: { startsWith: 'PTS' } }, select: { kod: true } })
      let en = 0
      for (const r of rows) {
        const n = parseInt(r.kod.slice(3), 10)
        if (Number.isFinite(n) && n > en) en = n
      }
      kod = `PTS${String(en + 1).padStart(2, '0')}`
    }
    const carpan = await this.prisma.posTerminal.findUnique({ where: { kod } })
    if (carpan && carpan.id !== id) throw new BadRequestException(`"${kod}" kodu başka terminalde kullanılıyor`)
    if (dto.depoId != null) {
      const depo = await this.prisma.depo.findUnique({ where: { id: Number(dto.depoId) }, select: { id: true } })
      if (!depo) throw new BadRequestException('Seçilen depo bulunamadı')
    }
    const kasaKodu = (dto.kasaKodu ?? '').trim() || null
    if (kasaKodu) {
      const kasa = await this.prisma.kasaBankaHesap.findUnique({ where: { kod: kasaKodu }, select: { id: true } })
      if (!kasa) throw new BadRequestException(`Kasa bulunamadı: ${kasaKodu}`)
    }
    const data = {
      kod,
      ad,
      depoId: dto.depoId != null ? Number(dto.depoId) : null,
      kasaKodu,
      varsayilanCari: (dto.varsayilanCari ?? '').trim() || null,
      aktif: dto.aktif ?? true,
      sira: Number(dto.sira) || 0,
    }
    if (id) {
      const mevcut = await this.prisma.posTerminal.findUnique({ where: { id } })
      if (!mevcut) throw new NotFoundException('Terminal bulunamadı')
      return this.prisma.posTerminal.update({ where: { id }, data })
    }
    return this.prisma.posTerminal.create({ data })
  }

  async terminalSil(id: number) {
    const terminal = await this.prisma.posTerminal.findUnique({ where: { id } })
    if (!terminal) throw new NotFoundException('Terminal bulunamadı')
    await this.prisma.posTerminal.delete({ where: { id } })
    return { ok: true, mesaj: `"${terminal.ad}" silindi` }
  }

  private gecerliFiyat(malzemeId: number) {
    const bugun = new Date()
    return this.prisma.malzemeFiyat.findFirst({
      where: {
        malzemeId,
        kullanimda: true,
        fiyat: { not: null },
        AND: [
          { OR: [{ baslangic: null }, { baslangic: { lte: bugun } }] },
          { OR: [{ bitis: null }, { bitis: { gte: bugun } }] },
        ],
      },
      orderBy: [{ tarih: 'desc' }, { id: 'desc' }],
      select: { fiyat: true, dovizCinsi: true },
    })
  }

  /** Barkod / malzeme kodu / PLU ile ürün arar; geçerli satış fiyatını ve varyant bilgisini döndürür. */
  async barkodAra(kod: string) {
    const aranan = (kod ?? '').trim()
    if (!aranan) throw new BadRequestException('Barkod boş')

    // 1) Mamül varyant barkodu: okuma ana mamül kartına satır olarak yazılır, renk/beden/varyant fiyatı taşınır.
    const varyant = await this.prisma.mamulVaryant.findFirst({
      where: { barkod: aranan, mamul: { kullanimda: true, tip: 7 } },
      include: {
        mamul: { select: { id: true, kod: true, ad: true, hesapBirimi: true, kategori: true, sezon: true, kampanyaGrubu: true } },
        renk: true,
        beden: true,
      },
    })
    if (varyant) {
      let fiyat = varyant.fiyat != null ? Number(varyant.fiyat) : null
      if (fiyat == null) {
        const aileFiyat = await this.gecerliFiyat(varyant.mamul.id)
        fiyat = aileFiyat?.fiyat != null ? Number(aileFiyat.fiyat) : null
      }
      return {
        id: varyant.mamul.id,
        kod: varyant.mamul.kod,
        ad: varyant.mamul.ad,
        barkod: varyant.barkod,
        pluKodu: null as string | null,
        hesapBirimi: varyant.mamul.hesapBirimi,
        kampanyaGrubu: varyant.mamul.kampanyaGrubu as string | null,
        renk: varyant.renk.ad,
        renkId: varyant.renkId,
        renkHex: varyant.renk.renk,
        ebat: varyant.beden.kod,
        kategori: varyant.mamul.kategori,
        sezon: varyant.mamul.sezon,
        ozelKod: null as string | null,
        mamul: null as { kod: string; ad: string } | null,
        fiyat,
        doviz: 'TRY',
      }
    }

    // 2) düz malzeme: tam barkod > malzeme kodu > PLU.
    const bul = (where: Record<string, unknown>) =>
      this.prisma.malzeme.findFirst({
        where: { kullanimda: true, ...where },
        orderBy: { id: 'asc' },
        select: { id: true, kod: true, ad: true, barkod: true, pluKodu: true, hesapBirimi: true, renk: true, ebat: true, kategori: true, sezon: true, ozelKod: true, kampanyaGrubu: true },
      })
    const malzeme = (await bul({ barkod: aranan })) ?? (await bul({ kod: aranan })) ?? (await bul({ pluKodu: aranan }))
    if (!malzeme) throw new NotFoundException(`Barkod/kod bulunamadı: ${aranan}`)
    const [fiyat, renkKayit] = await Promise.all([
      this.gecerliFiyat(malzeme.id),
      malzeme.renk
        ? this.prisma.renk.findFirst({ where: { ad: malzeme.renk }, orderBy: { kod: 'asc' }, select: { renk: true } })
        : Promise.resolve(null),
    ])
    return {
      ...malzeme,
      renkId: null as number | null,
      renkHex: renkKayit?.renk ?? null,
      fiyat: fiyat?.fiyat == null ? null : Number(fiyat.fiyat),
      doviz: fiyat?.dovizCinsi ?? 'TRY',
    }
  }

  /** Carinin POS (121) satış geçmişi. */
  async tarihce(cariId: number) {
    const irsaliyeler = await this.prisma.irsaliye.findMany({
      where: { irsaliyeTipi: POS_TIP, cariHesapId: cariId },
      include: { kalemler: { select: { miktar: true, birimFiyat: true } } },
      orderBy: [{ irsaliyeTarihi: 'desc' }, { id: 'desc' }],
      take: 200,
    })
    return irsaliyeler.map((i) => ({
      id: i.id,
      irsaliyeNo: i.irsaliyeNo,
      irsaliyeTarihi: i.irsaliyeTarihi,
      kalemSayisi: i.kalemler.length,
      toplam: para(i.kalemler.reduce((a, s) => a + Number(s.miktar ?? 0) * Number(s.birimFiyat ?? 0), 0)),
    }))
  }

  /** POS satışı: 121 perakende satış irsaliyesi + ödeme kırılımlı nakit tahsilat fişi (tip 2). */
  async satisOlustur(dto: PosSatisDto, kullaniciId?: number) {
    if (!dto.kalemler?.length) throw new BadRequestException('Sepet boş')
    if (!dto.odemeler?.length) throw new BadRequestException('En az bir ödeme girilmelidir')

    const ayar = await this.ayarlar(dto.terminalId ?? undefined, kullaniciId)

    const cariKodu = (dto.cariHesapKodu ?? '').trim() || ayar.varsayilanCari
    if (!cariKodu) throw new BadRequestException('Cari seçilmedi — POS varsayılan cari parametresini tanımlayın')
    const cari = await this.prisma.cariHesap.findUnique({ where: { kod: cariKodu } })
    if (!cari || !cari.kullanimda) throw new BadRequestException(`Cari bulunamadı veya pasif: ${cariKodu}`)

    const sekiller = await this.prisma.odemeSekli.findMany({
      where: { id: { in: dto.odemeler.map((o) => Number(o.odemeSekliId)) } },
    })
    const sekilMap = new Map(sekiller.map((s) => [s.id, s] as const))

    let toplamKur = 0
    const kalemler: {
      malzemeId: number
      miktar: Prisma.Decimal
      birimFiyat: Prisma.Decimal
      varyant1RenkId: number | null
      ebat: string | null
      adet: number | null
      olcuBirimi: string | null
      kdv: number | null
      kdvDahil: boolean | null
      satirTutari: Prisma.Decimal
      iskontoTutari: Prisma.Decimal
    }[] = []
    for (const k of dto.kalemler) {
      const miktar = Number(k.miktar)
      if (!Number.isFinite(miktar) || miktar <= 0) throw new BadRequestException('Ürün miktarı geçersiz')
      const malzeme = await this.prisma.malzeme.findUnique({
        where: { id: Number(k.malzemeId) },
        select: { id: true, kullanimda: true, hesapBirimi: true, kdvGenel: true },
      })
      if (!malzeme || !malzeme.kullanimda) throw new BadRequestException('Ürün bulunamadı veya pasif')
      let renkId: number | null = null
      if (k.renkId != null && Number.isFinite(Number(k.renkId))) {
        const renk = await this.prisma.renk.findUnique({ where: { id: Number(k.renkId) }, select: { id: true } })
        if (!renk) throw new BadRequestException(`Renk kaydı bulunamadı (id=${k.renkId})`)
        renkId = renk.id
      }
      let birim =
        k.birimFiyat === undefined || k.birimFiyat === null || String(k.birimFiyat).trim() === ''
          ? null
          : Number(k.birimFiyat)
      if (birim == null || !Number.isFinite(birim)) {
        const fiyat = await this.gecerliFiyat(malzeme.id)
        birim = fiyat?.fiyat != null ? Number(fiyat.fiyat) : 0
      }
      if (!Number.isFinite(birim) || birim < 0) throw new BadRequestException('Birim fiyat geçersiz')

      // Satır iskontosu (₺): KDV dahil brütten düşülür, satır tutarı ve sepet neti buna göre hesaplanır.
      const brutKurus = Math.round(miktar * birim * 100)
      let iskontoKurus = 0
      if (k.iskontoTutari != null && String(k.iskontoTutari).trim() !== '') {
        const isk = Number(k.iskontoTutari)
        if (!Number.isFinite(isk) || isk < 0) throw new BadRequestException('Satır iskontosu geçersiz')
        iskontoKurus = Math.round(isk * 100)
        if (iskontoKurus > brutKurus) iskontoKurus = brutKurus
      }
      const netKurus = brutKurus - iskontoKurus
      toplamKur += netKurus
      const olcuBirimi = (malzeme.hesapBirimi ?? '').trim() || 'Adet'
      kalemler.push({
        malzemeId: malzeme.id,
        miktar: new Prisma.Decimal(miktar),
        birimFiyat: new Prisma.Decimal(birim),
        varyant1RenkId: renkId,
        ebat: (k.beden ?? '').trim().slice(0, 100) || null,
        adet: Number.isFinite(miktar) && miktar === Math.round(miktar) ? Math.round(miktar) : null,
        olcuBirimi: olcuBirimi.slice(0, 20),
        kdv: kdvOrani(malzeme.kdvGenel),
        // Perakende satış fiyatları KDV dahil kabul edilir; iskonto düşülmüş net üzerinden KDV üretilir.
        kdvDahil: true,
        iskontoTutari: new Prisma.Decimal(iskontoKurus / 100),
        satirTutari: new Prisma.Decimal(netKurus / 100),
      })
    }

    let odemeKur = 0
    const odemeSatirlari: { sekilAd: string; gl: string; tutar: number }[] = []
    for (const o of dto.odemeler) {
      const tutar = Number(o.tutar)
      if (!Number.isFinite(tutar) || tutar <= 0) throw new BadRequestException('Ödeme tutarı geçersiz')
      const sekil = sekilMap.get(Number(o.odemeSekliId))
      if (!sekil || !sekil.kullanimda) throw new BadRequestException('Ödeme şekli bulunamadı veya pasif')
      let gl: string | null = null
      if (sekil.kasaTipi) {
        if (!ayar.kasa?.muhasebeHesapKodu)
          throw new BadRequestException('POS Kasa parametresi tanımlı değil (Muhasebe Parametreleri → POS)')
        gl = ayar.kasa.muhasebeHesapKodu
      } else if (sekil.hesapKodu) {
        gl = sekil.hesapKodu
      }
      if (!gl) throw new BadRequestException(`Ödeme şeklinin tahsilat hesabı tanımlı değil: ${sekil.ad}`)
      odemeKur = Math.round(odemeKur + Math.round(tutar * 100))
      odemeSatirlari.push({ sekilAd: sekil.ad, gl, tutar: tutarKurus(tutar) })
    }
    if (odemeKur !== toplamKur)
      throw new BadRequestException(
        `Ödeme toplamı (${para(odemeKur / 100)}) ile sepet toplamı (${para(toplamKur / 100)}) eşit değil`,
      )

    for (let deneme = 0; deneme < 5; deneme++) {
      const { irsaliyeNo } = await this.irsaliyeler.nextIrsaliyeNo(POS_TIP)
      const irsaliye = await this.prisma.irsaliye
        .create({
          data: {
            irsaliyeTipi: POS_TIP,
            irsaliyeNo,
            irsaliyeTarihi: new Date(),
            aciklama: String(dto.aciklama ?? '').trim() || `POS Satış ${irsaliyeNo}`,
            tamamlandi: true,
            kayitYapan: 'POS',
            kayitTarihi: new Date(),
            cariHesapId: cari.id,
            depoId: ayar.depoId ?? null,
            kalemler: {
              createMany: {
                data: kalemler.map((k) => ({ ...k, doviz: 'TRY' })),
              },
            },
          },
          select: { id: true, irsaliyeNo: true },
        })
        .catch((e: unknown) => {
          if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return null
          throw e
        })
      if (!irsaliye) continue

      let fisId: number
      try {
        const fis = await this.cariFisleri.create({
          fisTipi: '2',
          fisTarihi: new Date().toISOString(),
          belgeNo: irsaliye.irsaliyeNo,
          dovizCinsi: 'TRY',
          dovizKuru: 1,
          aciklama: `POS Satış ${irsaliye.irsaliyeNo}`,
          hareketler: odemeSatirlari.map((o) => ({
            cariHesapId: cari.id,
            hesapKodu: o.gl,
            alacak: o.tutar,
            doviz: 'TRY',
            dovizKuru: 1,
            aciklama: `${o.sekilAd} tahsilatı`,
          })),
        } as any)
        if (!fis) throw new Error('Tahsilat fişi oluşturulamadı')
        fisId = fis.id
      } catch (e) {
        await this.prisma.irsaliye.delete({ where: { id: irsaliye.id } }).catch(() => undefined)
        throw e
      }

      return { irsaliyeId: irsaliye.id, irsaliyeNo: irsaliye.irsaliyeNo, toplam: para(toplamKur / 100), fisId }
    }
    throw new BadRequestException('İrsaliye numarası üretilemedi, tekrar deneyin')
  }
}

function tutarKurus(v: number) {
  return Math.round(v * 100) / 100
}
