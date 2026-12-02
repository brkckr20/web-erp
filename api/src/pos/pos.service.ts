import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { IrsaliyeService } from '../irsaliye/irsaliye.service'
import { CariHesapFisService } from '../cari-hesap-fis/cari-hesap-fis.service'
import { ParametreService } from '../parametre/parametre.service'
import { PosSatisDto } from './dto/pos-satis.dto'

const POS_TIP = '121'
const para = (v: number) => Math.round((Number(v) + Number.EPSILON) * 100) / 100

@Injectable()
export class PosService {
  constructor(
    private prisma: PrismaService,
    private irsaliyeler: IrsaliyeService,
    private cariFisleri: CariHesapFisService,
    private parametreler: ParametreService,
  ) {}

  async ayarlar() {
    const [kasaP, cariP] = await Promise.all([
      this.parametreler.findOne('pos', 'kasaKodu'),
      this.parametreler.findOne('pos', 'varsayilanCari'),
    ])
    const kasaKodu = kasaP?.deger?.trim() || null
    const varsayilanCari = cariP?.deger?.trim() || null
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
    return { kasaKodu, kasa, varsayilanCari, cari }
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

  /** Barkod / malzeme kodu / PLU ile ürün arar; geçerli satış fiyatını döndürür. */
  async barkodAra(kod: string) {
    const aranan = (kod ?? '').trim()
    if (!aranan) throw new BadRequestException('Barkod boş')
    const malzeme = await this.prisma.malzeme.findFirst({
      where: {
        kullanimda: true,
        OR: [{ barkod: aranan }, { kod: aranan }, { pluKodu: aranan }],
      },
      select: { id: true, kod: true, ad: true, barkod: true, pluKodu: true, hesapBirimi: true },
    })
    if (!malzeme) throw new NotFoundException(`Barkod/kod bulunamadı: ${aranan}`)
    const fiyat = await this.gecerliFiyat(malzeme.id)
    return {
      ...malzeme,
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
  async satisOlustur(dto: PosSatisDto) {
    if (!dto.kalemler?.length) throw new BadRequestException('Sepet boş')
    if (!dto.odemeler?.length) throw new BadRequestException('En az bir ödeme girilmelidir')

    const ayar = await this.ayarlar()

    const cariKodu = (dto.cariHesapKodu ?? '').trim() || ayar.varsayilanCari
    if (!cariKodu) throw new BadRequestException('Cari seçilmedi — POS varsayılan cari parametresini tanımlayın')
    const cari = await this.prisma.cariHesap.findUnique({ where: { kod: cariKodu } })
    if (!cari || !cari.kullanimda) throw new BadRequestException(`Cari bulunamadı veya pasif: ${cariKodu}`)

    const sekiller = await this.prisma.odemeSekli.findMany({
      where: { id: { in: dto.odemeler.map((o) => Number(o.odemeSekliId)) } },
    })
    const sekilMap = new Map(sekiller.map((s) => [s.id, s] as const))

    let toplamKur = 0
    const kalemler: { malzemeId: number; miktar: Prisma.Decimal; birimFiyat: Prisma.Decimal }[] = []
    for (const k of dto.kalemler) {
      const miktar = Number(k.miktar)
      if (!Number.isFinite(miktar) || miktar <= 0) throw new BadRequestException('Ürün miktarı geçersiz')
      const malzeme = await this.prisma.malzeme.findUnique({
        where: { id: Number(k.malzemeId) },
        select: { id: true, kullanimda: true },
      })
      if (!malzeme || !malzeme.kullanimda) throw new BadRequestException('Ürün bulunamadı veya pasif')
      let birim =
        k.birimFiyat === undefined || k.birimFiyat === null || String(k.birimFiyat).trim() === ''
          ? null
          : Number(k.birimFiyat)
      if (birim == null || !Number.isFinite(birim)) {
        const fiyat = await this.gecerliFiyat(malzeme.id)
        birim = fiyat?.fiyat != null ? Number(fiyat.fiyat) : 0
      }
      if (!Number.isFinite(birim) || birim < 0) throw new BadRequestException('Birim fiyat geçersiz')
      toplamKur = Math.round(toplamKur + Math.round(miktar * birim * 100))
      kalemler.push({ malzemeId: malzeme.id, miktar: new Prisma.Decimal(miktar), birimFiyat: new Prisma.Decimal(birim) })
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
