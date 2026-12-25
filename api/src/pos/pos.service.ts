import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { IrsaliyeService } from '../irsaliye/irsaliye.service'
import { CariHesapFisService } from '../cari-hesap-fis/cari-hesap-fis.service'
import { ParametreService } from '../parametre/parametre.service'
import { PosSatisDto, PosTerminalDto, PosDegisimDto } from './dto/pos-satis.dto'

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
        mamul: { select: { id: true, kod: true, ad: true, hesapBirimi: true, kategori: true, sezon: true, kampanyaGrubu: true, kdvGenel: true } },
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
        kdv: kdvOrani(varyant.mamul.kdvGenel) as number | null,
      }
    }

    // 2) düz malzeme: tam barkod > malzeme kodu > PLU.
    const bul = (where: Record<string, unknown>) =>
      this.prisma.malzeme.findFirst({
        where: { kullanimda: true, ...where },
        orderBy: { id: 'asc' },
        select: { id: true, kod: true, ad: true, barkod: true, pluKodu: true, hesapBirimi: true, renk: true, ebat: true, kategori: true, sezon: true, ozelKod: true, kampanyaGrubu: true, kdvGenel: true },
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
      kdv: kdvOrani(malzeme.kdvGenel) as number | null,
    }
  }

  /** Carinin POS (121) satış geçmişi. */
  async tarihce(cariId: number, tarih?: string) {
    const where: Prisma.IrsaliyeWhereInput = { irsaliyeTipi: POS_TIP, cariHesapId: cariId }
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((tarih ?? '').trim())
    if (m) {
      const start = new Date(+m[1], +m[2] - 1, +m[3], 0, 0, 0, 0)
      const end = new Date(+m[1], +m[2] - 1, +m[3] + 1, 0, 0, 0, 0)
      where.irsaliyeTarihi = { gte: start, lt: end }
    }
    const irsaliyeler = await this.prisma.irsaliye.findMany({
      where,
      include: { kalemler: { select: { id: true, miktar: true, satirTutari: true } } },
      orderBy: [{ irsaliyeTarihi: 'desc' }, { id: 'desc' }],
      take: 200,
    })
    const ids = irsaliyeler.map((i) => i.id)
    const iadeler = ids.length
      ? await this.prisma.irsaliye.findMany({
          where: { irsaliyeTipi: '2', kaynakIrsaliyeId: { in: ids } },
          select: { id: true, irsaliyeNo: true, kaynakIrsaliyeId: true, kalemler: { select: { kaynakIrsaliyeKalemId: true, satirTutari: true, miktar: true } } },
        })
      : []
    const iadeTutar = new Map<number, number>()
    const sonIadeNo = new Map<number, string | null>()
    for (const i of iadeler) {
      const kid = i.kaynakIrsaliyeId
      if (kid == null) continue
      sonIadeNo.set(kid, i.irsaliyeNo ?? sonIadeNo.get(kid) ?? null)
      const t = i.kalemler.reduce((a, k) => a + Number(k.satirTutari ?? 0), 0)
      iadeTutar.set(kid, para((iadeTutar.get(kid) ?? 0) + t))
    }
    return irsaliyeler.map((i) => {
      const toplam = para(i.kalemler.reduce((a, s) => a + Number(s.satirTutari ?? 0), 0))
      const iade = para(iadeTutar.get(i.id) ?? 0)
      const kalan = para(Math.max(0, toplam - iade))
      const durum = iade <= 0 ? 'SATIS' : kalan <= 0.01 ? 'IPTAL' : 'KISMI'
      return {
        id: i.id,
        irsaliyeNo: i.irsaliyeNo,
        irsaliyeTarihi: i.irsaliyeTarihi,
        kalemSayisi: i.kalemler.length,
        toplam,
        iadeToplam: iade,
        kalanTutar: kalan,
        durum,
        iptalEdildi: durum === 'IPTAL',
        iadeIrsaliyeNo: sonIadeNo.get(i.id) ?? null,
      }
    })
  }

  private async satisKaynakHazirla(irsaliyeId: number) {
    const kaynak = await this.prisma.irsaliye.findUnique({
      where: { id: irsaliyeId },
      include: {
        kalemler: {
          include: { malzeme: { select: { kod: true, ad: true, barkod: true } }, varyant1Renk: { select: { ad: true } } },
          orderBy: { id: 'asc' },
        },
      },
    })
    if (!kaynak || kaynak.irsaliyeTipi !== POS_TIP) throw new NotFoundException('POS satışı bulunamadı')
    if (!kaynak.cariHesapId) throw new BadRequestException('Satışın cari hesabı yok, iade edilemez')

    const iadeIrsaliyeler = await this.prisma.irsaliye.findMany({
      where: { irsaliyeTipi: '2', kaynakIrsaliyeId: kaynak.id },
      include: { kalemler: { select: { kaynakIrsaliyeKalemId: true, miktar: true, satirTutari: true } } },
    })
    const iadeMiktar = new Map<number, number>()
    const iadeTutar = new Map<number, number>()
    for (const iade of iadeIrsaliyeler) {
      for (const k of iade.kalemler) {
        const kid = k.kaynakIrsaliyeKalemId
        if (kid == null) continue
        iadeMiktar.set(kid, para((iadeMiktar.get(kid) ?? 0) + Number(k.miktar ?? 0)))
        iadeTutar.set(kid, para((iadeTutar.get(kid) ?? 0) + Number(k.satirTutari ?? 0)))
      }
    }

    const mamulIds = [...new Set(kaynak.kalemler.map((k) => k.malzemeId).filter((x): x is number => x != null))]
    const varyantlar = mamulIds.length
      ? await this.prisma.mamulVaryant.findMany({
          where: { mamulId: { in: mamulIds } },
          include: { renk: { select: { ad: true } }, beden: { select: { kod: true } } },
        })
      : []
    const barkodBul = (k: (typeof kaynak.kalemler)[number]) => {
      const renk = k.varyant1Renk?.ad ?? null
      const beden = k.ebat ?? null
      const eslesen = varyantlar.find((v) =>
        v.mamulId === k.malzemeId
        && (renk ? v.renk.ad === renk : true)
        && (beden ? v.beden.kod === beden : true)
        && !!v.barkod,
      )
      return eslesen?.barkod ?? k.malzeme?.barkod ?? k.malzeme?.kod ?? ''
    }

    const kalemler = kaynak.kalemler.map((k) => {
      const satilan = para(Number(k.miktar ?? 0))
      const iadeEdilen = para(iadeMiktar.get(k.id) ?? 0)
      const kalan = para(Math.max(0, satilan - iadeEdilen))
      const satirTutar = para(Number(k.satirTutari ?? 0))
      const iadeEdilenTutar = para(iadeTutar.get(k.id) ?? 0)
      return {
        id: k.id,
        malzemeId: k.malzemeId,
        barkod: barkodBul(k),
        kod: k.malzeme?.kod ?? '',
        ad: k.malzeme?.ad ?? '',
        renk: k.varyant1Renk?.ad ?? null,
        beden: k.ebat ?? null,
        miktar: satilan,
        birimFiyat: para(Number(k.birimFiyat ?? 0)),
        iskontoTutari: para(Number(k.iskontoTutari ?? 0)),
        satirTutari: satirTutar,
        iadeEdilenMiktar: iadeEdilen,
        iadeEdilenTutar,
        kalanMiktar: kalan,
        kalanTutar: para(Math.max(0, satirTutar - iadeEdilenTutar)),
      }
    })

    const toplam = para(kalemler.reduce((a, k) => a + k.satirTutari, 0))
    const iadeToplam = para(kalemler.reduce((a, k) => a + k.iadeEdilenTutar, 0))
    const kalanTutar = para(Math.max(0, toplam - iadeToplam))
    const durum = kalanTutar <= 0 && toplam > 0 ? 'IPTAL' : iadeToplam > 0 ? 'KISMI' : 'SATIS'
    return { kaynak, kalemler, iadeIrsaliyeler, toplam, iadeToplam, kalanTutar, durum }
  }

  async satisIadeDetay(irsaliyeId: number) {
    const h = await this.satisKaynakHazirla(irsaliyeId)
    return {
      id: h.kaynak.id,
      irsaliyeNo: h.kaynak.irsaliyeNo,
      irsaliyeTarihi: h.kaynak.irsaliyeTarihi,
      cariHesapId: h.kaynak.cariHesapId,
      durum: h.durum,
      toplam: h.toplam,
      iadeToplam: h.iadeToplam,
      kalanTutar: h.kalanTutar,
      kalemler: h.kalemler,
    }
  }

  /** POS satışı tam iptali: kalan tüm kalemleri iade eder. */
  async satisIptal(irsaliyeId: number) {
    const h = await this.satisKaynakHazirla(irsaliyeId)
    const kalemler = h.kalemler.filter((k) => k.kalanMiktar > 0).map((k) => ({ kaynakIrsaliyeKalemId: k.id, miktar: k.kalanMiktar }))
    if (kalemler.length === 0) throw new BadRequestException('Bu satış zaten tamamen iade edilmiş')
    return this.satisIade(irsaliyeId, { kalemler })
  }

  /** POS satışı kısmi/tam iade: seçilen kalem miktarları için ters irsaliye (2) + ters tahsilat (1). */
  async satisIade(irsaliyeId: number, dto: { kalemler: { kaynakIrsaliyeKalemId: number; miktar: number | string }[] }) {
    if (!dto?.kalemler?.length) throw new BadRequestException('İade edilecek kalem seçilmelidir')

    const kaynak = await this.prisma.irsaliye.findUnique({
      where: { id: irsaliyeId },
      include: { kalemler: { orderBy: { id: 'asc' } } },
    })
    if (!kaynak || kaynak.irsaliyeTipi !== POS_TIP) throw new NotFoundException('POS satışı bulunamadı')
    if (!kaynak.cariHesapId) throw new BadRequestException('Satışın cari hesabı yok, iade edilemez')

    const iadeIrsaliyeler = await this.prisma.irsaliye.findMany({
      where: { irsaliyeTipi: '2', kaynakIrsaliyeId: kaynak.id },
      include: { kalemler: { select: { kaynakIrsaliyeKalemId: true, miktar: true, satirTutari: true } } },
    })
    const iadeMiktar = new Map<number, number>()
    const iadeTutar = new Map<number, number>()
    for (const iade of iadeIrsaliyeler) {
      for (const k of iade.kalemler) {
        const kid = k.kaynakIrsaliyeKalemId
        if (kid == null) continue
        iadeMiktar.set(kid, para((iadeMiktar.get(kid) ?? 0) + Number(k.miktar ?? 0)))
        iadeTutar.set(kid, para((iadeTutar.get(kid) ?? 0) + Number(k.satirTutari ?? 0)))
      }
    }

    const istenecek = new Map<number, number>()
    for (const satir of dto.kalemler) {
      const kid = Number(satir.kaynakIrsaliyeKalemId)
      const miktar = para(Number(satir.miktar))
      if (!Number.isFinite(kid) || kid <= 0) throw new BadRequestException('Geçersiz iade kalemi')
      if (!Number.isFinite(miktar) || miktar <= 0) throw new BadRequestException('İade miktarı geçersiz')
      istenecek.set(kid, para((istenecek.get(kid) ?? 0) + miktar))
    }

    const iadeKalemler: { kaynak: (typeof kaynak.kalemler)[number]; miktar: number; satirTutari: number; iskontoTutari: number }[] = []
    let iadeToplamKurus = 0
    let kalanKurusToplam = 0
    for (const k of kaynak.kalemler) {
      const satilan = para(Number(k.miktar ?? 0))
      const donen = para(iadeMiktar.get(k.id) ?? 0)
      const kalan = para(Math.max(0, satilan - donen))
      const satirTutar = para(Number(k.satirTutari ?? 0))
      const donenTutar = para(iadeTutar.get(k.id) ?? 0)
      const kalanTutar = para(Math.max(0, satirTutar - donenTutar))
      kalanKurusToplam += Math.round(kalanTutar * 100)

      const istenen = para(istenecek.get(k.id) ?? 0)
      if (istenen <= 0) continue
      if (istenen - kalan > 0.0001) throw new BadRequestException(`İade miktarı kalan miktarı aşıyor (kalem #${k.id})`)

      const tamMi = Math.abs(istenen - kalan) <= 0.0001
      const istenenKurusTutar = tamMi
        ? Math.round(kalanTutar * 100)
        : Math.min(Math.round(kalanTutar * 100), Math.round((satirTutar * (istenen / satilan)) * 100))
      const kaynakIskonto = para(Number(k.iskontoTutari ?? 0))
      const iskontoKurus = tamMi
        ? Math.round(kaynakIskonto * (kalan / satilan) * 100) // yaklaşık; tam iade kalanını götürür
        : Math.round((kaynakIskonto * (istenen / satilan)) * 100)

      iadeToplamKurus += istenenKurusTutar
      iadeKalemler.push({
        kaynak: k,
        miktar: istenen,
        satirTutari: para(istenenKurusTutar / 100),
        iskontoTutari: para(Math.max(0, iskontoKurus) / 100),
      })
      istenecek.delete(k.id)
    }
    if (istenecek.size > 0) throw new BadRequestException('İade kalemi satışta bulunamadı')
    if (iadeKalemler.length === 0) throw new BadRequestException('İade edilecek kalem seçilmelidir')
    if (iadeToplamKurus <= 0) throw new BadRequestException('İade tutarı geçersiz')

    const tahsilat = await this.prisma.cariHesapFis.findFirst({
      where: {
        fisTipi: '2',
        OR: [
          { kaynakIrsaliyeId: kaynak.id },
          ...(kaynak.irsaliyeNo ? [{ belgeNo: kaynak.irsaliyeNo }] : []),
        ],
      },
      include: { hareketler: { orderBy: { id: 'asc' } } },
      orderBy: [{ kaynakIrsaliyeId: 'desc' }, { id: 'desc' }],
    })
    if (!tahsilat || tahsilat.hareketler.length === 0) {
      throw new BadRequestException('Satışa ait tahsilat fişi bulunamadı')
    }
    const tahsilatCariOk = tahsilat.hareketler.every((h) => h.cariHesapId === kaynak.cariHesapId)
    if (!tahsilatCariOk) throw new BadRequestException('Tahsilat fişi satış carisiyle uyuşmuyor')

    const toplamTahsilatKurus = tahsilat.hareketler.reduce((a, h) => a + Math.round(Number(h.alacak ?? 0) * 100), 0)
    if (toplamTahsilatKurus <= 0) throw new BadRequestException('Tahsilat fişi tutarı geçersiz')
    const oncekiIadeTutarKurus = [...iadeTutar.values()].reduce((a, v) => a + Math.round(v * 100), 0)
    if (oncekiIadeTutarKurus + iadeToplamKurus - toplamTahsilatKurus > 1) {
      throw new BadRequestException('İade tutarı satış toplamını aşıyor')
    }

    let dagitilan = 0
    const iadeHareketler = tahsilat.hareketler
      .map((h, idx) => {
        const alacakKurus = Math.round(Number(h.alacak ?? 0) * 100)
        const pay = idx === tahsilat.hareketler.length - 1
          ? iadeToplamKurus - dagitilan
          : Math.min(alacakKurus, Math.round((alacakKurus * iadeToplamKurus) / toplamTahsilatKurus))
        dagitilan += pay
        return { h, tutar: para(pay / 100) }
      })
      .filter((x) => x.tutar > 0)
    if (iadeHareketler.length === 0) throw new BadRequestException('İade ödeme tutarı hesaplanamadı')

    for (let deneme = 0; deneme < 5; deneme++) {
      const { irsaliyeNo } = await this.irsaliyeler.nextIrsaliyeNo('2')
      try {
        return await this.prisma.$transaction(async (tx) => {
          const iadeIrsaliye = await tx.irsaliye.create({
            data: {
              irsaliyeTipi: '2',
              irsaliyeNo,
              irsaliyeTarihi: new Date(),
              aciklama: `POS İade - ${kaynak.irsaliyeNo ?? kaynak.id}`,
              tamamlandi: true,
              kayitYapan: 'POS',
              kayitTarihi: new Date(),
              cariHesapId: kaynak.cariHesapId,
              depoId: kaynak.depoId ?? null,
              kaynakIrsaliyeId: kaynak.id,
              kalemler: {
                createMany: {
                  data: iadeKalemler.map((x) => ({
                    malzemeId: x.kaynak.malzemeId,
                    miktar: new Prisma.Decimal(x.miktar),
                    birimFiyat: x.kaynak.birimFiyat ?? undefined,
                    satirTutari: new Prisma.Decimal(x.satirTutari),
                    dovizTutari: new Prisma.Decimal(x.satirTutari),
                    iskontoTutari: new Prisma.Decimal(x.iskontoTutari),
                    iskontoOrani: x.kaynak.iskontoOrani ?? undefined,
                    varyant1RenkId: x.kaynak.varyant1RenkId ?? null,
                    ebat: x.kaynak.ebat ?? null,
                    adet: Number.isFinite(x.miktar) && x.miktar === Math.round(x.miktar) ? Math.round(x.miktar) : null,
                    olcuBirimi: x.kaynak.olcuBirimi ?? null,
                    kdv: x.kaynak.kdv ?? null,
                    kdvDahil: x.kaynak.kdvDahil ?? null,
                    doviz: x.kaynak.doviz ?? 'TRY',
                    aciklama: x.kaynak.aciklama ?? null,
                    kaynakIrsaliyeKalemId: x.kaynak.id,
                  })),
                },
              },
            },
            select: { id: true, irsaliyeNo: true },
          })

          const son = await tx.cariHesapFis.findFirst({
            where: { fisTipi: '1' },
            orderBy: { fisNo: 'desc' },
            select: { fisNo: true },
          })
          const hareketData = iadeHareketler.map(({ h, tutar }) => ({
            cariHesapId: h.cariHesapId,
            ozelKod: h.ozelKod,
            hesapKodu: h.hesapKodu,
            hesapAdi: h.hesapAdi,
            aciklama: `POS İade - ${kaynak.irsaliyeNo ?? kaynak.id}`,
            vadeTarihi: h.vadeTarihi,
            belgeNo: kaynak.irsaliyeNo,
            borc: new Prisma.Decimal(tutar),
            alacak: new Prisma.Decimal(0),
            doviz: h.doviz,
            dovizKuru: h.dovizKuru,
            borcYerel: new Prisma.Decimal(tutar).mul(h.dovizKuru ?? new Prisma.Decimal(1)).toDecimalPlaces(2),
            alacakYerel: new Prisma.Decimal(0),
            belgeTuru: h.belgeTuru,
            belgeId: h.belgeId,
            kontrol: h.kontrol,
          }))
          const fis = await tx.cariHesapFis.create({
            data: {
              fisTipi: '1',
              fisNo: (son?.fisNo ?? 0) + 1,
              fisTarihi: new Date(),
              belgeNo: kaynak.irsaliyeNo,
              dovizCinsi: tahsilat.dovizCinsi ?? 'TRY',
              dovizKuru: tahsilat.dovizKuru ?? new Prisma.Decimal(1),
              kurTarihi: tahsilat.kurTarihi,
              masrafYeriId: tahsilat.masrafYeriId,
              masrafYeri: tahsilat.masrafYeri,
              kaynakIrsaliyeId: iadeIrsaliye.id,
              aciklama: `POS İade - ${kaynak.irsaliyeNo ?? kaynak.id}`,
              hareketler: { createMany: { data: hareketData } },
            },
            select: { id: true },
          })
          await this.cariFisleri.syncMuhasebeFis(tx, fis.id)

          const kalanKurus = kalanKurusToplam - iadeToplamKurus
          return {
            iadeIrsaliyeId: iadeIrsaliye.id,
            iadeIrsaliyeNo: iadeIrsaliye.irsaliyeNo,
            fisId: fis.id,
            iadeToplam: para(iadeToplamKurus / 100),
            kalanTutar: para(Math.max(0, kalanKurus / 100)),
            durum: kalanKurus <= 1 ? 'IPTAL' : 'KISMI',
          }
        })
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') continue
        throw e
      }
    }
    throw new BadRequestException('İade irsaliye numarası üretilemedi, tekrar deneyin')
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
      takipNo: string | null
      miktar: Prisma.Decimal
      birimFiyat: Prisma.Decimal
      varyant1RenkId: number | null
      ebat: string | null
      adet: number | null
      olcuBirimi: string | null
      kdv: number | null
      kdvDahil: boolean | null
      satirTutari: Prisma.Decimal
      dovizTutari: Prisma.Decimal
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
        takipNo: String(k.barkod ?? '').trim().slice(0, 100) || null,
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
        dovizTutari: new Prisma.Decimal(netKurus / 100),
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
          kaynakIrsaliyeId: irsaliye.id,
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

  /**
   * POS değişim: seçilen satırların iadesi (2) + yeni ürünlerin satışı (121) tek akışta.
   * Fiyat farkı kasaya yansır: pozitifse nakit tahsilat (2), negatifse nakit iade (1) fişi;
   * fark yoksa kasa fişi üretilmez. İade kuralları satisIade ile birebir aynıdır.
   */
  async satisDegisim(irsaliyeId: number, dto: PosDegisimDto, kullaniciId?: number) {
    if (!dto?.iadeKalemler?.length) throw new BadRequestException('İade edilecek kalem seçilmelidir')
    if (!dto?.yeniKalemler?.length) throw new BadRequestException('Değişim için yeni ürün eklenmelidir')

    const kaynak = await this.prisma.irsaliye.findUnique({
      where: { id: irsaliyeId },
      include: { kalemler: { orderBy: { id: 'asc' } } },
    })
    if (!kaynak || kaynak.irsaliyeTipi !== POS_TIP) throw new NotFoundException('POS satışı bulunamadı')
    if (!kaynak.cariHesapId) throw new BadRequestException('Satışın cari hesabı yok, değişim yapılamaz')

    const iadeIrsaliyeler = await this.prisma.irsaliye.findMany({
      where: { irsaliyeTipi: '2', kaynakIrsaliyeId: kaynak.id },
      include: { kalemler: { select: { kaynakIrsaliyeKalemId: true, miktar: true, satirTutari: true } } },
    })
    const iadeMiktar = new Map<number, number>()
    const iadeTutar = new Map<number, number>()
    for (const iade of iadeIrsaliyeler) {
      for (const k of iade.kalemler) {
        const kid = k.kaynakIrsaliyeKalemId
        if (kid == null) continue
        iadeMiktar.set(kid, para((iadeMiktar.get(kid) ?? 0) + Number(k.miktar ?? 0)))
        iadeTutar.set(kid, para((iadeTutar.get(kid) ?? 0) + Number(k.satirTutari ?? 0)))
      }
    }

    const istenecek = new Map<number, number>()
    for (const satir of dto.iadeKalemler) {
      const kid = Number(satir.kaynakIrsaliyeKalemId)
      const miktar = para(Number(satir.miktar))
      if (!Number.isFinite(kid) || kid <= 0) throw new BadRequestException('Geçersiz iade kalemi')
      if (!Number.isFinite(miktar) || miktar <= 0) throw new BadRequestException('İade miktarı geçersiz')
      istenecek.set(kid, para((istenecek.get(kid) ?? 0) + miktar))
    }

    const iadeKalemler: { kaynak: (typeof kaynak.kalemler)[number]; miktar: number; satirTutari: number; iskontoTutari: number }[] = []
    let iadeToplamKurus = 0
    for (const k of kaynak.kalemler) {
      const satilan = para(Number(k.miktar ?? 0))
      const donen = para(iadeMiktar.get(k.id) ?? 0)
      const kalan = para(Math.max(0, satilan - donen))
      const satirTutar = para(Number(k.satirTutari ?? 0))
      const donenTutar = para(iadeTutar.get(k.id) ?? 0)
      const kalanTutar = para(Math.max(0, satirTutar - donenTutar))

      const istenen = para(istenecek.get(k.id) ?? 0)
      if (istenen <= 0) continue
      if (istenen - kalan > 0.0001) throw new BadRequestException(`İade miktarı kalan miktarı aşıyor (kalem #${k.id})`)

      const tamMi = Math.abs(istenen - kalan) <= 0.0001
      const istenenKurusTutar = tamMi
        ? Math.round(kalanTutar * 100)
        : Math.min(Math.round(kalanTutar * 100), Math.round((satirTutar * (istenen / satilan)) * 100))
      const kaynakIskonto = para(Number(k.iskontoTutari ?? 0))
      const iskontoKurus = tamMi
        ? Math.round(kaynakIskonto * (kalan / satilan) * 100)
        : Math.round((kaynakIskonto * (istenen / satilan)) * 100)

      iadeToplamKurus += istenenKurusTutar
      iadeKalemler.push({
        kaynak: k,
        miktar: istenen,
        satirTutari: para(istenenKurusTutar / 100),
        iskontoTutari: para(Math.max(0, iskontoKurus) / 100),
      })
      istenecek.delete(k.id)
    }
    if (istenecek.size > 0) throw new BadRequestException('İade kalemi satışta bulunamadı')
    if (iadeKalemler.length === 0) throw new BadRequestException('İade edilecek kalem seçilmelidir')
    if (iadeToplamKurus <= 0) throw new BadRequestException('İade tutarı geçersiz')

    // Yeni ürün satırları — satisOlustur ile aynı matemati̇k; cari satışın carisi̇dir.
    const ayar = await this.ayarlar(dto.terminalId ?? undefined, kullaniciId)
    let yeniToplamKurus = 0
    const yeniKalemler: {
      malzemeId: number
      takipNo: string | null
      miktar: Prisma.Decimal
      birimFiyat: Prisma.Decimal
      varyant1RenkId: number | null
      ebat: string | null
      adet: number | null
      olcuBirimi: string | null
      kdv: number | null
      kdvDahil: boolean | null
      satirTutari: Prisma.Decimal
      dovizTutari: Prisma.Decimal
      iskontoTutari: Prisma.Decimal
    }[] = []
    for (const k of dto.yeniKalemler) {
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
      const netKurus = Math.round(miktar * birim * 100)
      yeniToplamKurus += netKurus
      const olcuBirimi = (malzeme.hesapBirimi ?? '').trim() || 'Adet'
      yeniKalemler.push({
        malzemeId: malzeme.id,
        takipNo: String(k.barkod ?? '').trim().slice(0, 100) || null,
        miktar: new Prisma.Decimal(miktar),
        birimFiyat: new Prisma.Decimal(birim),
        varyant1RenkId: renkId,
        ebat: (k.beden ?? '').trim().slice(0, 100) || null,
        adet: Number.isFinite(miktar) && miktar === Math.round(miktar) ? Math.round(miktar) : null,
        olcuBirimi: olcuBirimi.slice(0, 20),
        kdv: kdvOrani(malzeme.kdvGenel),
        kdvDahil: true,
        iskontoTutari: new Prisma.Decimal(0),
        satirTutari: new Prisma.Decimal(netKurus / 100),
        dovizTutari: new Prisma.Decimal(netKurus / 100),
      })
    }

    const farkKurus = yeniToplamKurus - iadeToplamKurus
    const kasaGl = ayar.kasa?.muhasebeHesapKodu?.trim() || null
    if (farkKurus !== 0 && !kasaGl)
      throw new BadRequestException('POS Kasa parametresi tanımlı değil (Muhasebe Parametreleri → POS)')

    for (let deneme = 0; deneme < 5; deneme++) {
      const { irsaliyeNo: iadeNo } = await this.irsaliyeler.nextIrsaliyeNo('2')
      const { irsaliyeNo: satisNo } = await this.irsaliyeler.nextIrsaliyeNo(POS_TIP)
      try {
        const cift = await this.prisma.$transaction(async (tx) => {
          const iadeIrsaliye = await tx.irsaliye.create({
            data: {
              irsaliyeTipi: '2',
              irsaliyeNo: iadeNo,
              irsaliyeTarihi: new Date(),
              aciklama: `POS Değişim İadesi - ${kaynak.irsaliyeNo ?? kaynak.id}`,
              tamamlandi: true,
              kayitYapan: 'POS',
              kayitTarihi: new Date(),
              cariHesapId: kaynak.cariHesapId,
              depoId: kaynak.depoId ?? null,
              kaynakIrsaliyeId: kaynak.id,
              kalemler: {
                createMany: {
                  data: iadeKalemler.map((x) => ({
                    malzemeId: x.kaynak.malzemeId,
                    miktar: new Prisma.Decimal(x.miktar),
                    birimFiyat: x.kaynak.birimFiyat ?? undefined,
                    satirTutari: new Prisma.Decimal(x.satirTutari),
                    dovizTutari: new Prisma.Decimal(x.satirTutari),
                    iskontoTutari: new Prisma.Decimal(x.iskontoTutari),
                    iskontoOrani: x.kaynak.iskontoOrani ?? undefined,
                    varyant1RenkId: x.kaynak.varyant1RenkId ?? null,
                    ebat: x.kaynak.ebat ?? null,
                    adet: Number.isFinite(x.miktar) && x.miktar === Math.round(x.miktar) ? Math.round(x.miktar) : null,
                    olcuBirimi: x.kaynak.olcuBirimi ?? null,
                    kdv: x.kaynak.kdv ?? null,
                    kdvDahil: x.kaynak.kdvDahil ?? null,
                    doviz: x.kaynak.doviz ?? 'TRY',
                    aciklama: x.kaynak.aciklama ?? null,
                    kaynakIrsaliyeKalemId: x.kaynak.id,
                  })),
                },
              },
            },
            select: { id: true, irsaliyeNo: true },
          })
          const yeniSatis = await tx.irsaliye.create({
            data: {
              irsaliyeTipi: POS_TIP,
              irsaliyeNo: satisNo,
              irsaliyeTarihi: new Date(),
              aciklama: `POS Değişim Satışı (dönüş: ${kaynak.irsaliyeNo ?? kaynak.id})`,
              tamamlandi: true,
              kayitYapan: 'POS',
              kayitTarihi: new Date(),
              cariHesapId: kaynak.cariHesapId,
              depoId: kaynak.depoId ?? ayar.depoId ?? null,
              kalemler: {
                createMany: {
                  data: yeniKalemler.map((k) => ({ ...k, doviz: 'TRY' })),
                },
              },
            },
            select: { id: true, irsaliyeNo: true },
          })
          return { iadeIrsaliye, yeniSatis }
        })

        let fisId: number | null = null
        try {
          if (farkKurus > 0) {
            const fis = await this.cariFisleri.create({
              fisTipi: '2',
              fisTarihi: new Date().toISOString(),
              belgeNo: cift.yeniSatis.irsaliyeNo,
              dovizCinsi: 'TRY',
              dovizKuru: 1,
              kaynakIrsaliyeId: cift.yeniSatis.id,
              aciklama: `POS Değişim fark tahsilatı - ${kaynak.irsaliyeNo ?? kaynak.id}`,
              hareketler: [
                {
                  cariHesapId: kaynak.cariHesapId,
                  hesapKodu: kasaGl,
                  hesapAdi: ayar.kasa?.ad ?? 'Kasa',
                  alacak: tutarKurus(farkKurus / 100),
                  doviz: 'TRY',
                  dovizKuru: 1,
                  aciklama: 'Değişim fark tahsilatı (nakit)',
                },
              ],
            } as any)
            if (!fis) throw new Error('Fark tahsilat fişi oluşturulamadı')
            fisId = fis.id
          } else if (farkKurus < 0) {
            const fis = await this.cariFisleri.create({
              fisTipi: '1',
              fisTarihi: new Date().toISOString(),
              belgeNo: kaynak.irsaliyeNo,
              dovizCinsi: 'TRY',
              dovizKuru: 1,
              kaynakIrsaliyeId: cift.iadeIrsaliye.id,
              aciklama: `POS Değişim nakit iadesi - ${kaynak.irsaliyeNo ?? kaynak.id}`,
              hareketler: [
                {
                  cariHesapId: kaynak.cariHesapId,
                  hesapKodu: kasaGl,
                  hesapAdi: ayar.kasa?.ad ?? 'Kasa',
                  borc: tutarKurus(-farkKurus / 100),
                  alacak: 0,
                  doviz: 'TRY',
                  dovizKuru: 1,
                  aciklama: 'Değişim fark iadesi (nakit)',
                },
              ],
            } as any)
            if (!fis) throw new Error('Fark iade fişi oluşturulamadı')
            fisId = fis.id
          }
        } catch (e) {
          // Kasa fişi üretilemezse çift belgeler geri alınır (nakit hareketi olmadan satış/iade kalmaz).
          await this.prisma.irsaliye.delete({ where: { id: cift.yeniSatis.id } }).catch(() => undefined)
          await this.prisma.irsaliye.delete({ where: { id: cift.iadeIrsaliye.id } }).catch(() => undefined)
          throw e
        }

        return {
          iadeIrsaliyeId: cift.iadeIrsaliye.id,
          iadeIrsaliyeNo: cift.iadeIrsaliye.irsaliyeNo,
          yeniIrsaliyeId: cift.yeniSatis.id,
          yeniIrsaliyeNo: cift.yeniSatis.irsaliyeNo,
          fisId,
          iadeToplam: para(iadeToplamKurus / 100),
          yeniToplam: para(yeniToplamKurus / 100),
          fark: para(farkKurus / 100),
        }
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') continue
        throw e
      }
    }
    throw new BadRequestException('Değişim belgeleri numaralandırılamadı, tekrar deneyin')
  }
}

function tutarKurus(v: number) {
  return Math.round(v * 100) / 100
}
