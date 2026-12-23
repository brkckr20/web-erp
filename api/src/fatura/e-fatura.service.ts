import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { randomUUID } from 'crypto'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'

// e-Fatura / e-Arşiv yalnız satış faturalarında (120-Toptan, 121-Perakende) düzenlenir.
const SATIS_FATURA_TIPLERI = new Set(['120', '121'])

const BELGE_TURU = 'E_FATURA'
const VARSAYILAN_XSLT = 'IhracatFaturasi.xslt'
const DURUM_OLUSTURULDU = 'Dosya Oluşturuldu'
export const E_FATURA_GONDERILDI = 'Dosya Gönderildi'
const DURUM_GONDERILDI = E_FATURA_GONDERILDI
const DURUM_IPTAL = 'İptal'
const TUR_E_FATURA = 'E_FATURA'
const TUR_E_ARSIV = 'E_ARSIV'

interface AktifKullanici {
  id: number
  kod: string
  ad: string
}

// XML 1.0'da geçersiz kontrol karakterlerini atar, metni kaçışlar.
function x(v: unknown): string {
  if (v == null) return ''
  return String(v)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function tarihMetni(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const g = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${g}`
}

function saatMetni(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
}

function sayiYaz(v: unknown): string {
  const n = Number(v)
  if (!Number.isFinite(n) || n === 0) return '0'
  return String(Number(n.toFixed(4)))
}

function paraYaz(v: Prisma.Decimal): string {
  return v.toDecimalPlaces(2).toFixed(2)
}

function sifir(): Prisma.Decimal {
  return new Prisma.Decimal(0)
}

function enAzSifir(d: Prisma.Decimal): Prisma.Decimal {
  return d.lt(0) ? sifir() : d
}

// Ölçü birimi kodu UBL'de UN/ECE birim listesiyle taşınır.
function birimKodu(birim: string): string {
  const b = birim.toLowerCase()
  if (b.includes('kg')) return 'KGM'
  if (b.includes('mt')) return 'MTR'
  if (b.includes('ton') || b === 't') return 'TNE'
  return 'C62'
}

function adresXml(adres: any, ulkeVarsayilan = 'Türkiye'): string {
  if (!adres) return ''
  const sokak = [adres.adres1 ?? adres.adres, adres.adres2].filter(Boolean).join(' ')
  const sehir = adres.sehir ?? adres.il ?? ''
  return [
    '      <cac:PostalAddress>',
    sokak ? `        <cbc:StreetName>${x(sokak)}</cbc:StreetName>` : null,
    adres.ilce ? `        <cbc:CitySubdivisionName>${x(adres.ilce)}</cbc:CitySubdivisionName>` : null,
    `        <cbc:CityName>${x(sehir)}</cbc:CityName>`,
    adres.postaKodu ? `        <cbc:PostalZone>${x(adres.postaKodu)}</cbc:PostalZone>` : null,
    '        <cac:Country>',
    `          <cbc:Name>${x(adres.ulke || ulkeVarsayilan)}</cbc:Name>`,
    '        </cac:Country>',
    '      </cac:PostalAddress>',
  ]
    .filter(Boolean)
    .join('\n')
}

function vergiKimligi(vergiNo?: string | null): string | null {
  const no = String(vergiNo ?? '').trim()
  if (!no) return null
  const sema = no.length === 11 ? 'TCKN' : 'VKN'
  return [
    '      <cac:PartyIdentification>',
    `        <cbc:ID schemeID="${sema}">${x(no)}</cbc:ID>`,
    '      </cac:PartyIdentification>',
  ].join('\n')
}

function partiXml(
  etiket: 'AccountingSupplierParty' | 'AccountingCustomerParty',
  taraf: { unvan: string; vergiNo?: string | null; vergiDairesi?: string | null; adres?: any },
): string {
  return [
    `  <cac:${etiket}>`,
    '    <cac:Party>',
    vergiKimligi(taraf.vergiNo),
    taraf.unvan
      ? ['      <cac:PartyName>', `        <cbc:Name>${x(taraf.unvan)}</cbc:Name>`, '      </cac:PartyName>'].join('\n')
      : null,
    adresXml(taraf.adres),
    '      <cac:PartyTaxScheme>',
    taraf.vergiDairesi ? `        <cbc:RegistrationName>${x(taraf.vergiDairesi)}</cbc:RegistrationName>` : null,
    '        <cac:TaxScheme>',
    `          <cbc:Name>${x(taraf.vergiDairesi || 'Vergi Dairesi')}</cbc:Name>`,
    '        </cac:TaxScheme>',
    '      </cac:PartyTaxScheme>',
    '      <cac:PartyLegalEntity>',
    `        <cbc:RegistrationName>${x(taraf.unvan)}</cbc:RegistrationName>`,
    '      </cac:PartyLegalEntity>',
    '    </cac:Party>',
    `  </cac:${etiket}>`,
  ]
    .filter(Boolean)
    .join('\n')
}

function kalemMiktar(k: any): { miktar: number; birim: string } {
  const birim = String(k.olcuBirimi ?? '').toLowerCase()
  const m = Number(k.miktar ?? 0)
  if (m > 0) return { miktar: m, birim }
  if (birim.includes('kg')) return { miktar: Number(k.netAgirlik) || Number(k.brutAgirlik) || 0, birim }
  if (birim.includes('mt')) return { miktar: Number(k.netMetre) || Number(k.brutMetre) || 0, birim }
  if (birim.includes('adet') || birim === 'ad') return { miktar: Number(k.adet) || 0, birim: 'adet' }
  return {
    miktar: Number(k.adet) || Number(k.netAgirlik) || Number(k.netMetre) || Number(k.brutAgirlik) || Number(k.brutMetre) || 0,
    birim,
  }
}

// Satır hesabı istemciyle aynı kuralı izler: iskonto matrahtan düşülür;
// kdvDahil=true ise fiyat KDV dahildir, iskonto sonrası KDV ayrıştırılır.
function satirHesapla(k: any, miktar: number): { matrah: Prisma.Decimal; kdv: Prisma.Decimal; oran: Prisma.Decimal } {
  const miktarDec = new Prisma.Decimal(miktar)
  const birimFiyat = new Prisma.Decimal(Number(k.birimFiyat ?? 0) || 0)
  const oran = new Prisma.Decimal(Number(k.kdv ?? 0) || 0)
  const iskonto = new Prisma.Decimal(Number(k.iskontoTutari ?? 0) || 0)
  const brut = miktarDec.mul(birimFiyat)
  let matrah: Prisma.Decimal
  let kdv: Prisma.Decimal
  if (k.kdvDahil === true) {
    const netDahil = enAzSifir(brut.sub(iskonto))
    matrah = netDahil.div(new Prisma.Decimal(1).add(oran.div(100)))
    kdv = netDahil.sub(matrah)
  } else {
    matrah = enAzSifir(brut.sub(iskonto))
    kdv = matrah.mul(oran).div(100)
  }
  return {
    matrah: matrah.toDecimalPlaces(2),
    kdv: kdv.toDecimalPlaces(2),
    oran: oran.toDecimalPlaces(2),
  }
}

// UBL-TR Invoice-2 (e-Fatura / e-Arşiv) belgesi. Simülasyon olduğu için imza
// (UBLExtensions / cac:Signature) eklenmez; şema yapısı korunur.
function xmlOlustur(params: {
  fatura: any
  sirket: any
  cari: any
  eFaturaNo: string
  ettn: string
  eFaturaTuru: string
  olusturma: Date
}): string {
  const { fatura, sirket, cari, eFaturaNo, ettn, eFaturaTuru, olusturma } = params
  const sirketAdres = sirket?.adresler?.[0]
  const cariAdres = cari?.adresler?.find((a: any) => a.varsayilan) ?? cari?.adresler?.[0]
  const sirketUnvan = sirket?.ad || ''
  const cariUnvan = cari?.ticariUnvani || cari?.ad || ''

  const dovizHam = String(fatura.dovizCinsi ?? '').trim().toUpperCase()
  const paraBirimi = !dovizHam || dovizHam === 'TL' || dovizHam === 'TRY' ? 'TRY' : dovizHam
  const kur = Number(fatura.dovizKuru ?? 0)

  const kalemler = Array.isArray(fatura.kalemler) ? fatura.kalemler : []
  const satirlar: string[] = []
  const kdvGruplari = new Map<string, { oran: Prisma.Decimal; matrah: Prisma.Decimal; kdv: Prisma.Decimal }>()
  let toplamMatrah = sifir()
  let toplamKdv = sifir()
  let toplamIskonto = sifir()

  kalemler.forEach((k: any, i: number) => {
    const { miktar, birim } = kalemMiktar(k)
    const { matrah, kdv, oran } = satirHesapla(k, miktar)
    const iskonto = new Prisma.Decimal(Number(k.iskontoTutari ?? 0) || 0)
    toplamMatrah = toplamMatrah.add(matrah)
    toplamKdv = toplamKdv.add(kdv)
    toplamIskonto = toplamIskonto.add(iskonto)

    const grupKey = oran.toString()
    const grup = kdvGruplari.get(grupKey) ?? { oran, matrah: sifir(), kdv: sifir() }
    grup.matrah = grup.matrah.add(matrah)
    grup.kdv = grup.kdv.add(kdv)
    kdvGruplari.set(grupKey, grup)

    const renk = k.varyant1Renk
    const renkBilgi = renk ? `Renk: ${renk.kod}${renk.ad ? ' - ' + renk.ad : ''}` : ''
    const aciklama = [k.aciklama, renkBilgi].filter(Boolean).join(' | ')
    const ad = k.malzeme?.ad || k.verilenHizmet?.ad || 'Kalem'
    const kod = k.malzeme?.kod || k.verilenHizmet?.kod || null
    const birimFiyatNet = miktar > 0 ? matrah.div(new Prisma.Decimal(miktar)) : sifir()

    satirlar.push(
      [
        '  <cac:InvoiceLine>',
        `    <cbc:ID>${i + 1}</cbc:ID>`,
        k.takipNo || k.partiNo ? `    <cbc:Note>${x(k.takipNo || k.partiNo)}</cbc:Note>` : null,
        `    <cbc:InvoicedQuantity unitCode="${birimKodu(birim)}">${sayiYaz(miktar)}</cbc:InvoicedQuantity>`,
        `    <cbc:LineExtensionAmount currencyID="${x(paraBirimi)}">${paraYaz(matrah)}</cbc:LineExtensionAmount>`,
        '    <cac:TaxTotal>',
        `      <cbc:TaxAmount currencyID="${x(paraBirimi)}">${paraYaz(kdv)}</cbc:TaxAmount>`,
        '      <cac:TaxSubtotal>',
        `        <cbc:TaxableAmount currencyID="${x(paraBirimi)}">${paraYaz(matrah)}</cbc:TaxableAmount>`,
        `        <cbc:TaxAmount currencyID="${x(paraBirimi)}">${paraYaz(kdv)}</cbc:TaxAmount>`,
        `        <cbc:Percent>${sayiYaz(oran)}</cbc:Percent>`,
        '        <cac:TaxCategory>',
        '          <cac:TaxScheme>',
        '            <cbc:Name>KDV</cbc:Name>',
        '            <cbc:TaxTypeCode>0015</cbc:TaxTypeCode>',
        '          </cac:TaxScheme>',
        '        </cac:TaxCategory>',
        '      </cac:TaxSubtotal>',
        '    </cac:TaxTotal>',
        '    <cac:Item>',
        `      <cbc:Name>${x(ad)}</cbc:Name>`,
        aciklama ? `      <cbc:Description>${x(aciklama)}</cbc:Description>` : null,
        kod
          ? [
              '      <cac:SellersItemIdentification>',
              `        <cbc:ID>${x(kod)}</cbc:ID>`,
              '      </cac:SellersItemIdentification>',
            ].join('\n')
          : null,
        '    </cac:Item>',
        '    <cac:Price>',
        `      <cbc:PriceAmount currencyID="${x(paraBirimi)}">${sayiYaz(birimFiyatNet)}</cbc:PriceAmount>`,
        '    </cac:Price>',
        '  </cac:InvoiceLine>',
      ]
        .filter(Boolean)
        .join('\n'),
    )
  })

  const kdvAltToplamlari = Array.from(kdvGruplari.values()).map((g) =>
    [
      '    <cac:TaxSubtotal>',
      `      <cbc:TaxableAmount currencyID="${x(paraBirimi)}">${paraYaz(g.matrah)}</cbc:TaxableAmount>`,
      `      <cbc:TaxAmount currencyID="${x(paraBirimi)}">${paraYaz(g.kdv)}</cbc:TaxAmount>`,
      `      <cbc:Percent>${sayiYaz(g.oran)}</cbc:Percent>`,
      '      <cac:TaxCategory>',
      '        <cac:TaxScheme>',
      '          <cbc:Name>KDV</cbc:Name>',
      '          <cbc:TaxTypeCode>0015</cbc:TaxTypeCode>',
      '        </cac:TaxScheme>',
      '      </cac:TaxCategory>',
      '    </cac:TaxSubtotal>',
    ].join('\n'),
  )

  const toplamKdvDahil = toplamMatrah.add(toplamKdv)

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"',
    '  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"',
    '  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">',
    '  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>',
    '  <cbc:CustomizationID>TR1.2</cbc:CustomizationID>',
    `  <cbc:ProfileID>${eFaturaTuru === TUR_E_FATURA ? 'TEMELFATURA' : 'EARSIVFATURA'}</cbc:ProfileID>`,
    `  <cbc:ID>${x(eFaturaNo)}</cbc:ID>`,
    '  <cbc:CopyIndicator>false</cbc:CopyIndicator>',
    `  <cbc:UUID>${x(ettn)}</cbc:UUID>`,
    `  <cbc:IssueDate>${tarihMetni(olusturma)}</cbc:IssueDate>`,
    `  <cbc:IssueTime>${saatMetni(olusturma)}</cbc:IssueTime>`,
    '  <cbc:InvoiceTypeCode>SATIS</cbc:InvoiceTypeCode>',
    fatura.aciklama ? `  <cbc:Note>${x(fatura.aciklama)}</cbc:Note>` : null,
    `  <cbc:DocumentCurrencyCode>${x(paraBirimi)}</cbc:DocumentCurrencyCode>`,
    `  <cbc:LineCountNumeric>${kalemler.length}</cbc:LineCountNumeric>`,
    fatura.sevkNo
      ? [
          '  <cac:OrderReference>',
          `    <cbc:ID>${x(fatura.sevkNo)}</cbc:ID>`,
          '  </cac:OrderReference>',
        ].join('\n')
      : null,
    partiXml('AccountingSupplierParty', {
      unvan: sirketUnvan,
      vergiNo: sirket?.vergiNo,
      vergiDairesi: sirket?.vergiDairesi,
      adres: sirketAdres,
    }),
    partiXml('AccountingCustomerParty', {
      unvan: cariUnvan,
      vergiNo: cari?.vergiNo,
      vergiDairesi: cari?.vergiDairesi,
      adres: cariAdres,
    }),
    paraBirimi !== 'TRY' && kur > 0
      ? [
          '  <cac:PricingExchangeRate>',
          `    <cbc:SourceCurrencyCode>${x(paraBirimi)}</cbc:SourceCurrencyCode>`,
          '    <cbc:TargetCurrencyCode>TRY</cbc:TargetCurrencyCode>',
          `    <cbc:CalculationRate>${sayiYaz(kur)}</cbc:CalculationRate>`,
          '  </cac:PricingExchangeRate>',
        ].join('\n')
      : null,
    '  <cac:TaxTotal>',
    `    <cbc:TaxAmount currencyID="${x(paraBirimi)}">${paraYaz(toplamKdv)}</cbc:TaxAmount>`,
    ...kdvAltToplamlari,
    '  </cac:TaxTotal>',
    '  <cac:LegalMonetaryTotal>',
    `    <cbc:LineExtensionAmount currencyID="${x(paraBirimi)}">${paraYaz(toplamMatrah)}</cbc:LineExtensionAmount>`,
    `    <cbc:TaxExclusiveAmount currencyID="${x(paraBirimi)}">${paraYaz(toplamMatrah)}</cbc:TaxExclusiveAmount>`,
    `    <cbc:TaxInclusiveAmount currencyID="${x(paraBirimi)}">${paraYaz(toplamKdvDahil)}</cbc:TaxInclusiveAmount>`,
    toplamIskonto.gt(0)
      ? `    <cbc:AllowanceTotalAmount currencyID="${x(paraBirimi)}">${paraYaz(toplamIskonto)}</cbc:AllowanceTotalAmount>`
      : null,
    `    <cbc:PayableAmount currencyID="${x(paraBirimi)}">${paraYaz(toplamKdvDahil)}</cbc:PayableAmount>`,
    '  </cac:LegalMonetaryTotal>',
    ...satirlar,
    '</Invoice>',
  ]
    .filter(Boolean)
    .join('\n')
}

@Injectable()
export class EFaturaService {
  constructor(private prisma: PrismaService) {}

  private async kullaniciLog(kullanici: AktifKullanici): Promise<string> {
    return `${kullanici.kod} - ${kullanici.ad}`
  }

  private async eFaturaTasarimlari(kullaniciId?: number) {
    if (!kullaniciId) return []
    const tasarimlar = await this.prisma.kullaniciTasarim.findMany({
      where: { kullaniciId, aktif: true, belgeTuru: BELGE_TURU },
      select: { ad: true, xsltDosyaAdi: true, varsayilan: true, sira: true },
    })
    return [...tasarimlar].sort(
      (a, b) =>
        Number(b.varsayilan) - Number(a.varsayilan) ||
        a.sira - b.sira ||
        a.ad.localeCompare(b.ad, 'tr'),
    )
  }

  private async varsayilanXslt(kullaniciId: number): Promise<string> {
    const tasarimlar = await this.eFaturaTasarimlari(kullaniciId)
    return tasarimlar[0]?.xsltDosyaAdi || VARSAYILAN_XSLT
  }

  // Numara: seri(3) + yıl(4) + 9 haneli sıra = 16 hane. Sayaç seri başına
  // atomik artar; yıl değişince 1'den başlar.
  private async numaraAl(tx: any, seriId: number, seri: string, yil: number): Promise<string> {
    const rows = await tx.$queryRaw`
      UPDATE [dbo].[kullanici_seri]
      SET [son_sira] = CASE WHEN [son_yil] = ${yil} THEN [son_sira] + 1 ELSE 1 END,
          [son_yil] = ${yil},
          [updated_at] = SYSUTCDATETIME()
      OUTPUT INSERTED.[son_sira] AS [son_sira]
      WHERE [id] = ${seriId}
    `
    const sonSira = Number((rows as any[])?.[0]?.son_sira ?? 0)
    if (!sonSira) throw new BadRequestException('e-Fatura numarası üretilemedi')
    if (sonSira > 999999999) throw new BadRequestException('Seri numaratörü sınırına ulaştı')
    return `${seri}${yil}${String(sonSira).padStart(9, '0')}`
  }

  private async faturaYukle(id: number) {
    const fatura = await this.prisma.fatura.findUnique({
      where: { id },
      include: {
        cariHesap: { include: { adresler: { orderBy: [{ varsayilan: 'desc' }, { kod: 'asc' }] } } },
        depo: true,
        kalemler: {
          include: {
            malzeme: true,
            verilenHizmet: true,
            varyant1Renk: true,
            boyahaneRenk: true,
          },
        },
      },
    })
    if (!fatura) throw new NotFoundException('Fatura bulunamadı')
    return fatura
  }

  async olustur(
    fisId: number,
    kullanici: AktifKullanici,
    body: { xsltDosyaAdi?: string; seriId?: number; yenile?: boolean },
  ) {
    const fatura = await this.faturaYukle(fisId)
    if (!SATIS_FATURA_TIPLERI.has(String(fatura.faturaTipi))) {
      throw new BadRequestException('e-Fatura yalnız 120-Toptan Satış ve 121-Perakende Satış faturalarında oluşturulur')
    }

    // yenile=true: gönderilmemiş belge, aynı belge no ve ETTN korunarak güncel faturadan üretilir.
    // İptal edilmiş belge yok sayılır: oluşturma yeni belge no ve ETTN alır.
    const yenile = body?.yenile === true
    const iptalEdilmis = fatura.eFaturaDurum === DURUM_IPTAL
    if (fatura.eFaturaNo && !yenile && !iptalEdilmis) {
      throw new BadRequestException(`Bu fatura için e-Fatura zaten oluşturulmuş: ${fatura.eFaturaNo}`)
    }
    if (fatura.eFaturaNo && fatura.eFaturaDurum === DURUM_GONDERILDI) {
      throw new BadRequestException(
        'Gönderilmiş e-Fatura yeniden oluşturulamaz; belgenin içeriği değiştirilemez',
      )
    }
    const mevcutNo = iptalEdilmis ? null : fatura.eFaturaNo
    if (!fatura.cariHesapId || !fatura.cariHesap) {
      throw new BadRequestException('Faturada cari hesap seçili değil')
    }
    if (!fatura.kalemler.length) {
      throw new BadRequestException('Faturada e-Faturaya aktarılacak kalem yok')
    }

    const seri = mevcutNo
      ? null
      : await this.prisma.kullaniciSeri.findFirst({
          where: {
            kullaniciId: kullanici.id,
            belgeTuru: BELGE_TURU,
            aktif: true,
            ...(body?.seriId ? { id: Number(body.seriId) } : {}),
          },
          orderBy: { seri: 'asc' },
        })
    if (!mevcutNo && !seri) {
      throw new BadRequestException(
        'Kullanıcıya e-Fatura serisi tanımlı değil. Kullanıcı kartındaki e-Belge Serileri bölümünden seri atayın.',
      )
    }

    const xslt =
      String(body?.xsltDosyaAdi ?? '').trim() ||
      fatura.xsltDosyaAdi ||
      (await this.varsayilanXslt(kullanici.id))

    const sirket = await this.prisma.sirket.findFirst({
      include: { adresler: { orderBy: [{ sira: 'asc' }, { id: 'asc' }], take: 1 } },
    })
    const eFaturaEtiketi = String(sirket?.eFaturaEtiketi ?? '').trim()
    const eFaturaTuru = eFaturaEtiketi ? TUR_E_FATURA : TUR_E_ARSIV

    const faturaTarihi = new Date(fatura.faturaTarihi)
    const yil = faturaTarihi.getFullYear()
    const kayitAni = new Date(fatura.createdAt)
    const olusturma = new Date(
      faturaTarihi.getFullYear(),
      faturaTarihi.getMonth(),
      faturaTarihi.getDate(),
      kayitAni.getHours(),
      kayitAni.getMinutes(),
      kayitAni.getSeconds(),
    )
    const kullaniciAd = await this.kullaniciLog(kullanici)

    const sonuc = await this.prisma.$transaction(async (tx) => {
      let eFaturaNo: string
      let ettn: string
      if (mevcutNo) {
        eFaturaNo = mevcutNo
        ettn = fatura.ettnNo || randomUUID()
      } else {
        eFaturaNo = await this.numaraAl(tx, seri!.id, seri!.seri, yil)
        ettn = randomUUID()
      }
      const xml = xmlOlustur({
        fatura,
        sirket,
        cari: fatura.cariHesap,
        eFaturaNo,
        ettn,
        eFaturaTuru,
        olusturma,
      })

      const yazilan = await tx.fatura.updateMany({
        where: mevcutNo
          ? { id: fisId, eFaturaNo: mevcutNo }
          : iptalEdilmis
            ? { id: fisId, eFaturaNo: fatura.eFaturaNo, eFaturaDurum: DURUM_IPTAL }
            : { id: fisId, eFaturaNo: null },
        data: {
          eFaturaDurum: DURUM_OLUSTURULDU,
          ettnNo: ettn,
          eFaturaNo,
          eFaturaTuru,
          xsltDosyaAdi: xslt,
          eFaturaXml: xml,
        },
      })
      if (yazilan.count === 0) {
        throw new BadRequestException(
          mevcutNo || iptalEdilmis
            ? 'e-Fatura bu sırada başka bir kullanıcı tarafından değiştirildi, listeyi yenileyip tekrar deneyin'
            : 'Bu fatura için e-Fatura başka bir kullanıcı tarafından oluşturulmuş',
        )
      }

      await tx.eFaturaLog.create({
        data: {
          faturaId: fisId,
          islem: mevcutNo ? 'YENIDEN_OLUSTUR' : 'OLUSTUR',
          durum: DURUM_OLUSTURULDU,
          ettnNo: ettn,
          eFaturaNo,
          mesaj: mevcutNo
            ? 'e-Fatura güncel fatura bilgileriyle yeniden üretildi (aynı belge no ve ETTN)'
            : iptalEdilmis
              ? 'İptal edilen e-Fatura yerine yeni belge no ve ETTN ile oluşturuldu (simülasyon)'
              : `${eFaturaTuru === TUR_E_FATURA ? 'e-Fatura' : 'e-Arşiv'} dosyası oluşturuldu (simülasyon)`,
          kullaniciId: kullanici.id,
          kullaniciAd,
        },
      })

      return { eFaturaNo }
    })

    if (!sonuc.eFaturaNo) throw new BadRequestException('e-Fatura numarası üretilemedi')
    return this.payload(fisId, kullanici.id)
  }

  // Belge no'su seri + yıl(4) + 9 hane sıra'dır. Aynı seri/yılda bu numaradan
  // küçük ve hâlâ gönderilmemiş bir belge varsa onun numarasını döndürür.
  private async bekleyenOncekiBelge(eFaturaNo: string): Promise<string | null> {
    if (!/^\d{13}$/.test(eFaturaNo.slice(-13))) return null
    const onek = eFaturaNo.slice(0, -13)
    const yil = eFaturaNo.slice(-13, -9)
    if (!onek) return null
    const adaylar = await this.prisma.fatura.findMany({
      where: { eFaturaDurum: DURUM_OLUSTURULDU, eFaturaNo: { not: null } },
      select: { eFaturaNo: true },
    })
    return (
      adaylar
        .map((a) => a.eFaturaNo as string)
        .filter(
          (no) =>
            no.length === eFaturaNo.length &&
            no.startsWith(onek) &&
            no.slice(-13, -9) === yil &&
            no < eFaturaNo,
        )
        .sort()[0] ?? null
    )
  }

  async gonder(fisId: number, kullanici: AktifKullanici) {
    const fatura = await this.prisma.fatura.findUnique({
      where: { id: fisId },
      select: { id: true, eFaturaNo: true, eFaturaDurum: true, ettnNo: true },
    })
    if (!fatura) throw new NotFoundException('Fatura bulunamadı')
    if (!fatura.eFaturaNo) throw new BadRequestException('Önce e-Fatura oluşturulmalı')
    if (fatura.eFaturaDurum === DURUM_IPTAL) {
      throw new BadRequestException('İptal edilmiş e-Fatura gönderilemez; önce yeniden oluşturun')
    }
    if (fatura.eFaturaDurum === DURUM_GONDERILDI) {
      throw new BadRequestException('e-Fatura zaten gönderildi')
    }
    const onceki = await this.bekleyenOncekiBelge(fatura.eFaturaNo)
    if (onceki) {
      throw new BadRequestException(
        `Sıralı gönderim: önce ${onceki} numaralı e-Fatura gönderilmeli. ` +
          'Göndermek istemiyorsanız o belgeyi boşa düşürün.',
      )
    }

    const kullaniciAd = await this.kullaniciLog(kullanici)
    await this.prisma.$transaction([
      this.prisma.fatura.update({
        where: { id: fisId },
        data: { eFaturaDurum: DURUM_GONDERILDI },
      }),
      this.prisma.eFaturaLog.create({
        data: {
          faturaId: fisId,
          islem: 'GONDER',
          durum: DURUM_GONDERILDI,
          ettnNo: fatura.ettnNo,
          eFaturaNo: fatura.eFaturaNo,
          mesaj: 'Dosya gönderildi (simülasyon)',
          kullaniciId: kullanici.id,
          kullaniciAd,
        },
      }),
    ])

    return this.payload(fisId, kullanici.id)
  }

  // İptal edilen belge silinmez: durum 'İptal' olur; belge no ve ETTN listede iz
  // olarak kalır, XML temizlenir. Sayaç geri alınmaz; yeniden oluşturma yeni
  // belge no ve ETTN alır. Simülasyonda gönderilmiş belge de iptal edilebilir.
  async iptal(fisId: number, kullanici: AktifKullanici) {
    const fatura = await this.prisma.fatura.findUnique({
      where: { id: fisId },
      select: { id: true, eFaturaNo: true, eFaturaDurum: true, ettnNo: true },
    })
    if (!fatura) throw new NotFoundException('Fatura bulunamadı')
    if (!fatura.eFaturaNo) throw new BadRequestException('Bu faturada iptal edilecek e-Fatura yok')
    if (fatura.eFaturaDurum !== DURUM_OLUSTURULDU && fatura.eFaturaDurum !== DURUM_GONDERILDI) {
      throw new BadRequestException('e-Fatura bu durumda iptal edilemez')
    }

    const eFaturaNo = fatura.eFaturaNo
    const ettnNo = fatura.ettnNo
    const kullaniciAd = await this.kullaniciLog(kullanici)

    await this.prisma.$transaction(async (tx) => {
      const yazilan = await tx.fatura.updateMany({
        where: { id: fisId, eFaturaNo, eFaturaDurum: fatura.eFaturaDurum },
        data: {
          eFaturaDurum: DURUM_IPTAL,
          eFaturaXml: null,
        },
      })
      if (yazilan.count === 0) {
        throw new BadRequestException(
          'e-Fatura bu sırada başka bir kullanıcı tarafından değiştirildi, listeyi yenileyip tekrar deneyin',
        )
      }

      await tx.eFaturaLog.create({
        data: {
          faturaId: fisId,
          islem: 'IPTAL',
          durum: DURUM_IPTAL,
          ettnNo,
          eFaturaNo,
          mesaj:
            fatura.eFaturaDurum === DURUM_GONDERILDI
              ? 'Gönderilmiş e-Fatura iptal edildi; belge İptal durumunda listede kalır'
              : 'e-Fatura iptal edildi; belge İptal durumunda listede kalır',
          kullaniciId: kullanici.id,
          kullaniciAd,
        },
      })
    })

    return this.payload(fisId, kullanici.id)
  }

  // Gönderilmemiş belgenin numarası yalnız sayaçtaki son numara ise geri alınır:
  // numara bir sonraki belgede yeniden kullanılır. Sonraki numaralarda belge varsa
  // sayaç geri alınamaz (numaralar çakışır).
  async belgeNoSifirla(fisId: number, kullanici: AktifKullanici) {
    const fatura = await this.prisma.fatura.findUnique({
      where: { id: fisId },
      select: { id: true, eFaturaNo: true, eFaturaDurum: true, ettnNo: true },
    })
    if (!fatura) throw new NotFoundException('Fatura bulunamadı')
    if (!fatura.eFaturaNo) throw new BadRequestException('Bu faturada sıfırlanacak e-Fatura yok')
    if (fatura.eFaturaDurum !== DURUM_OLUSTURULDU) {
      throw new BadRequestException(
        'Yalnızca gönderilmemiş (Dosya Oluşturuldu) belgenin numarası sıfırlanabilir',
      )
    }

    const no = fatura.eFaturaNo
    if (!/^\d{13}$/.test(no.slice(-13))) {
      throw new BadRequestException('Belge no biçimi çözümlenemedi')
    }
    const seri = no.slice(0, -13)
    const yil = Number(no.slice(-13, -9))
    const sira = Number(no.slice(-9))

    const seriKaydi = await this.prisma.kullaniciSeri.findFirst({
      where: { belgeTuru: BELGE_TURU, seri },
      select: { id: true, sonSira: true, sonYil: true },
    })
    if (!seriKaydi) throw new BadRequestException('Belge no serisi bulunamadı')
    if (seriKaydi.sonYil !== yil || seriKaydi.sonSira !== sira) {
      throw new BadRequestException(
        'Bu numaradan sonra kullanılmış belge var; yalnızca sayaçtaki son numara sıfırlanabilir',
      )
    }

    const ettnNo = fatura.ettnNo
    const kullaniciAd = await this.kullaniciLog(kullanici)

    await this.prisma.$transaction(async (tx) => {
      const yazilan = await tx.fatura.updateMany({
        where: { id: fisId, eFaturaNo: no, eFaturaDurum: DURUM_OLUSTURULDU },
        data: { eFaturaNo: null, ettnNo: null, eFaturaDurum: null, eFaturaXml: null },
      })
      if (yazilan.count === 0) {
        throw new BadRequestException(
          'e-Fatura bu sırada başka bir kullanıcı tarafından değiştirildi, listeyi yenileyip tekrar deneyin',
        )
      }

      const sayac = await tx.kullaniciSeri.updateMany({
        where: { id: seriKaydi.id, sonYil: yil, sonSira: sira },
        data: { sonSira: { decrement: 1 } },
      })
      if (sayac.count === 0) {
        throw new BadRequestException(
          'Sayaç bu sırada değişti; listeyi yenileyip tekrar deneyin',
        )
      }

      await tx.eFaturaLog.create({
        data: {
          faturaId: fisId,
          islem: 'BELGE_NO_SIFIRLA',
          durum: null,
          ettnNo,
          eFaturaNo: no,
          mesaj: `${no} numaralı gönderilmemiş belgenin numarası sıfırlandı; sayaç geri alındı, bir sonraki belgede kullanılacak`,
          kullaniciId: kullanici.id,
          kullaniciAd,
        },
      })
    })

    return this.payload(fisId, kullanici.id)
  }

  // Modal seçili tasarımı değiştirdiğinde faturadaki XSLT adı güncellenir.
  // XML saklandığı için görüntü yalnızca tarayıcıda yeniden dönüştürülür.
  async tasarimSec(fisId: number, kullaniciId: number, xsltDosyaAdi: string) {
    const ad = String(xsltDosyaAdi ?? '').trim()
    if (!ad) throw new BadRequestException('XSLT dosya adı zorunludur')
    if (ad.length > 200) throw new BadRequestException('XSLT dosya adı en fazla 200 karakter olabilir')
    const fatura = await this.prisma.fatura.findUnique({
      where: { id: fisId },
      select: { id: true, eFaturaNo: true },
    })
    if (!fatura) throw new NotFoundException('Fatura bulunamadı')
    if (!fatura.eFaturaNo) throw new BadRequestException('Önce e-Fatura oluşturulmalı')
    await this.prisma.fatura.update({ where: { id: fisId }, data: { xsltDosyaAdi: ad } })
    return this.payload(fisId, kullaniciId, { xsltDosyaAdi: ad })
  }

  async payload(fisId: number, kullaniciId?: number, override?: { xsltDosyaAdi: string }) {
    const fatura = await this.prisma.fatura.findUnique({
      where: { id: fisId },
      select: {
        id: true,
        faturaNo: true,
        faturaTipi: true,
        faturaTarihi: true,
        dovizCinsi: true,
        dovizKuru: true,
        cariHesap: { select: { kod: true, ad: true } },
        depo: { select: { kod: true, ad: true } },
        eFaturaDurum: true,
        ettnNo: true,
        eFaturaNo: true,
        eFaturaTuru: true,
        xsltDosyaAdi: true,
        eFaturaXml: true,
        eFaturaLoglari: { orderBy: { createdAt: 'desc' } },
      },
    })
    if (!fatura) throw new NotFoundException('Fatura bulunamadı')

    const tasarimlar = await this.eFaturaTasarimlari(kullaniciId)
    const tasarimListesi = tasarimlar.map((t) => ({
      ad: t.ad,
      xsltDosyaAdi: t.xsltDosyaAdi,
      varsayilan: t.varsayilan,
    }))
    if (!tasarimListesi.some((t) => t.xsltDosyaAdi === VARSAYILAN_XSLT)) {
      tasarimListesi.push({
        ad: 'Ihracat Faturası (Yerleşik)',
        xsltDosyaAdi: VARSAYILAN_XSLT,
        varsayilan: tasarimListesi.length === 0,
      })
    }

    return {
      fis: {
        id: fatura.id,
        fisNo: fatura.faturaNo,
        fisTipi: fatura.faturaTipi,
        tarih: fatura.faturaTarihi,
        cariKod: fatura.cariHesap?.kod ?? null,
        cariAd: fatura.cariHesap?.ad ?? null,
        depo: fatura.depo ? `${fatura.depo.kod} - ${fatura.depo.ad}` : null,
        dovizCinsi: fatura.dovizCinsi,
        dovizKuru: fatura.dovizKuru,
      },
      eFatura: {
        durum: fatura.eFaturaDurum,
        ettnNo: fatura.ettnNo,
        eFaturaNo: fatura.eFaturaNo,
        eFaturaTuru: fatura.eFaturaTuru,
        xsltDosyaAdi:
          override?.xsltDosyaAdi ??
          (fatura.eFaturaNo ? fatura.xsltDosyaAdi : (tasarimListesi[0]?.xsltDosyaAdi ?? fatura.xsltDosyaAdi)),
        xml: fatura.eFaturaXml,
      },
      loglar: fatura.eFaturaLoglari,
      tasarimlar: tasarimListesi,
      varsayilanXslt: tasarimListesi[0]?.xsltDosyaAdi ?? null,
    }
  }
}
