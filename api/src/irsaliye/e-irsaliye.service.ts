import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { randomUUID } from 'crypto'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'

// e-İrsaliye oluşturulabilen tipler: depo çıkış fişleri + satış irsaliyelerinin
// tamamı (iade, konsinye, fason ve hizmet tipleri dahil).
const CIKIS_TIPLERI = new Set(['130', '131', '132', '135', '136', '137', '140', '99'])
const SATIS_TIPLERI = new Set(['2', '3', '4', '8', '12', '23', '120', '121', '123', '125', '126', '134', '138', '192'])
const E_IRSALIYE_TIPLERI = new Set([...CIKIS_TIPLERI, ...SATIS_TIPLERI])

const BELGE_TURU = 'E_IRSALIYE'
const VARSAYILAN_XSLT = 'Default.xslt'
const DURUM_OLUSTURULDU = 'Dosya Oluşturuldu'
const DURUM_GONDERILDI = 'Dosya Gönderildi'
const DURUM_IPTAL = 'İptal'

type TasarimKapsami = {
  irsaliyeTipi: string | null
  fasonTipiId: number | null
}

// Fiş tipi + fason alt tipi için yerleşik (kod içi) varsayılan tasarım eşlemesi.
// Kullanıcı kartında eşleşen tasarım tanımlı değilse devreye girer.
const YERLESIK_TASARIM_ESLEMESI: { irsaliyeTipi: string; fasonTipiAd: string; xsltDosyaAdi: string }[] = [
  { irsaliyeTipi: '134', fasonTipiAd: 'işletme', xsltDosyaAdi: '134-isletme-default.xslt' },
]

function yerlesikTasarim(fis: {
  irsaliyeTipi: string
  fasonTipi?: { ad: string | null } | null
}): string | null {
  const altTip = String(fis.fasonTipi?.ad ?? '').trim().toLocaleLowerCase('tr-TR')
  const kural = YERLESIK_TASARIM_ESLEMESI.find(
    (k) => k.irsaliyeTipi === String(fis.irsaliyeTipi) && k.fasonTipiAd === altTip,
  )
  return kural?.xsltDosyaAdi ?? null
}

function tasarimKapsamSkoru(t: TasarimKapsami): number {
  return (t.irsaliyeTipi ? 2 : 0) + (t.fasonTipiId != null ? 1 : 0)
}

function tasarimSirala<T extends TasarimKapsami & { varsayilan: boolean; sira: number; ad: string }>(liste: T[]): T[] {
  return [...liste].sort(
    (a, b) =>
      tasarimKapsamSkoru(b) - tasarimKapsamSkoru(a) ||
      Number(b.varsayilan) - Number(a.varsayilan) ||
      a.sira - b.sira ||
      a.ad.localeCompare(b.ad, 'tr'),
  )
}

function tasarimKapsamFiltresi(
  kullaniciId: number,
  fis: { irsaliyeTipi: string; fasonTipiId: number | null },
): Prisma.KullaniciTasarimWhereInput {
  return {
    kullaniciId,
    aktif: true,
    AND: [
      { OR: [{ irsaliyeTipi: null }, { irsaliyeTipi: String(fis.irsaliyeTipi) }] },
      { OR: [{ fasonTipiId: null }, ...(fis.fasonTipiId != null ? [{ fasonTipiId: fis.fasonTipiId }] : [])] },
    ],
  }
}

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
  return String(Math.round(n * 10000) / 10000)
}

// İlk dolu/geçerli sayıyı döner; boş ya da 0 ise null (satırda '-' gösterilir).
function ilkSayi(...degerler: unknown[]): number | null {
  for (const d of degerler) {
    if (d === null || d === undefined || String(d).trim() === '') continue
    const n = Number(d)
    if (Number.isFinite(n) && n !== 0) return n
  }
  return null
}

// Kalem bazlı ek alanlar UBL'de AdditionalItemIdentification ile taşınır;
// XSLT şablonları cbc:ID/@schemeID üzerinden okur.
function ekKimlik(sema: string, deger: unknown): string | null {
  if (deger === null || deger === undefined) return null
  const metin = String(deger).trim()
  if (!metin) return null
  return [
    '          <cac:AdditionalItemIdentification>',
    `            <cbc:ID schemeID="${sema}">${x(metin)}</cbc:ID>`,
    '          </cac:AdditionalItemIdentification>',
  ].join('\n')
}

// Ölçü birimi kodu UBL'de UN/ECE birim listesiyle taşınır.
function birimKodu(birim: string): string {
  const b = birim.toLowerCase()
  if (b.includes('kg')) return 'KGM'
  if (b.includes('mt')) return 'MTR'
  if (b.includes('ton') || b === 't') return 'TNE'
  return 'C62'
}

// Kalemin e-İrsaliyedeki miktarı: hesap birimi neyse o ölçü, yoksa ilk dolu ölçü.
function kalemMiktar(k: any): { miktar: number; birim: string } {
  const birim = String(k.olcuBirimi ?? '').toLowerCase()
  if (birim.includes('kg')) {
    return { miktar: Number(k.netAgirlik) || Number(k.brutAgirlik) || 0, birim }
  }
  if (birim.includes('mt')) {
    return { miktar: Number(k.netMetre) || Number(k.brutMetre) || 0, birim }
  }
  if (birim.includes('adet') || birim === 'ad') {
    return { miktar: Number(k.adet) || Number(k.miktar) || 0, birim: 'adet' }
  }
  const miktar = Number(k.netAgirlik) || Number(k.netMetre) || Number(k.adet) || Number(k.miktar) || 0
  return { miktar, birim }
}

function adresXml(adres: any, ulkeVarsayilan = 'Türkiye'): string {
  if (!adres) return ''
  const sokak = [adres.adres1, adres.adres2].filter(Boolean).join(' ')
  return [
    '        <cac:PostalAddress>',
    sokak ? `          <cbc:StreetName>${x(sokak)}</cbc:StreetName>` : null,
    adres.ilce ? `          <cbc:CitySubdivisionName>${x(adres.ilce)}</cbc:CitySubdivisionName>` : null,
    `          <cbc:CityName>${x(adres.sehir || '')}</cbc:CityName>`,
    adres.postaKodu ? `          <cbc:PostalZone>${x(adres.postaKodu)}</cbc:PostalZone>` : null,
    '          <cac:Country>',
    `            <cbc:Name>${x(adres.ulke || ulkeVarsayilan)}</cbc:Name>`,
    '          </cac:Country>',
    '        </cac:PostalAddress>',
  ]
    .filter(Boolean)
    .join('\n')
}

function vergiKimligi(vergiNo?: string | null): string {
  const no = String(vergiNo ?? '').trim()
  if (!no) return ''
  const sema = no.length === 11 ? 'TCKN' : 'VKN'
  return [
    '        <cac:PartyIdentification>',
    `          <cbc:ID schemeID="${sema}">${x(no)}</cbc:ID>`,
    '        </cac:PartyIdentification>',
  ].join('\n')
}

// UBL-TR DespatchAdvice (e-İrsaliye) belgesi. Simülasyon olduğu için imza
// (UBLExtensions / cac:Signature) eklenmez; şema yapısı korunur.
function xmlOlustur(params: {
  fis: any
  sirket: any
  cari: any
  eIrsaliyeNo: string
  ettn: string
  olusturma: Date
}): string {
  const { fis, sirket, cari, eIrsaliyeNo, ettn, olusturma } = params
  const sirketAdres = sirket?.adresler?.[0]
  const cariAdres = cari?.adresler?.find((a: any) => a.varsayilan) ?? cari?.adresler?.[0]
  const satirlar: string[] = []
  const kalemler = Array.isArray(fis.kalemler) ? fis.kalemler : []
  const dovizCinsi = String(fis?.dovizCinsi || 'TL').toUpperCase()
  const dovizKuru = Number(fis?.dovizKuru || 0)
  const paraBirimi = dovizCinsi && dovizCinsi !== 'TL' ? dovizCinsi : 'TRY'


  // 140 (Üretime Çıkış) için aynı mal/hizmet + order no + boyahane renk no satırlarını kümüle et.
  const kumuleKalemler: any[] = []
  const kumuleIndex = new Map<string, any>()
  for (const k of kalemler) {
    const key = fis.irsaliyeTipi === '140'
      ? [
          k.malzemeId ?? k.malzeme?.id ?? '',
          k.malzeme?.kod ?? '',
          k.siparis?.siparisNo ?? '',
          k.boyahaneRenk?.kod ?? k.boyahaneRenkId ?? '',
        ].join('|')
      : null
    if (key && kumuleIndex.has(key)) {
      const t = kumuleIndex.get(key)
      for (const alan of ['netAgirlik', 'brutAgirlik', 'netMetre', 'brutMetre', 'adet', 'miktar', 'topSayisi'] as const) {
        const v = Number((k as any)[alan])
        if (!Number.isNaN(v) && (k as any)[alan] != null) (t as any)[alan] = (Number((t as any)[alan]) || 0) + v
      }
      // top sayısı yoksa kümüle satır sayısı kadar say
      if ((t as any).topSayisi == null && (k as any).topSayisi == null) (t as any).__topAdet = ((t as any).__topAdet || 1) + 1
      continue
    }
    const kk = { ...k }
    if (key) kumuleIndex.set(key, kk)
    kumuleKalemler.push(kk)
  }

  kumuleKalemler.forEach((k: any, i: number) => {
    const { miktar, birim } = kalemMiktar(k)
    const renk = k.varyant1Renk
    const renkBilgi = renk ? `Renk: ${renk.kod}${renk.ad ? ' - ' + renk.ad : ''}` : ''
    const aciklama = [k.aciklama, renkBilgi].filter(Boolean).join(' | ')
    // Hizmet (üretim işçilik) satırlarında model/varyant/beden bağlı üretim hareketinden gelir.
    const hareketler = (Array.isArray(k.uretimHareketBelgeleri) ? k.uretimHareketBelgeleri : [])
      .map((b: any) => b.uretimHareket)
      .filter(Boolean)
    const hareketDegeri = (alan: string): string | null => {
      const degerler = [
        ...new Set(hareketler.map((h: any) => String(h?.[alan] ?? '').trim()).filter(Boolean)),
      ]
      return degerler.length ? degerler.join(', ') : null
    }
    const satirDoviz = String(k.doviz ?? dovizCinsi ?? 'TL').toUpperCase()
    const satirParaBirimi = satirDoviz && satirDoviz !== 'TL' ? satirDoviz : 'TRY'
    const birimFiyat = Number(k.birimFiyat || 0)
    const satirTutarKaynagi = Number(k.dovizTutari ?? 0)
    const satirTutar = satirTutarKaynagi > 0
      ? Math.round(satirTutarKaynagi * 100) / 100
      : Math.round(miktar * birimFiyat * 100) / 100
    satirlar.push(
      [
        '  <cac:DespatchLine>',
        `    <cbc:ID>${i + 1}</cbc:ID>`,
        (k.takipNo || k.partiNo) ? `    <cbc:Note>${x(k.takipNo || k.partiNo)}</cbc:Note>` : null,
        `    <cbc:DeliveredQuantity unitCode="${birimKodu(birim)}">${sayiYaz(miktar)}</cbc:DeliveredQuantity>`,
        '    <cac:OrderLine>',
        '      <cac:LineItem>',
        k.malzeme?.kod ? `        <cbc:ID>${x(k.malzeme.kod)}</cbc:ID>` : null,
        `        <cbc:Quantity unitCode="${birimKodu(birim)}">${sayiYaz(miktar)}</cbc:Quantity>`,
        satirTutar > 0 ? `        <cbc:LineExtensionAmount currencyID="${satirParaBirimi}">${sayiYaz(satirTutar)}</cbc:LineExtensionAmount>` : null,
        '        <cac:Item>',
        `          <cbc:Name>${x(k.malzeme?.ad || k.malzeme?.kod || 'Malzeme')}</cbc:Name>`,
        aciklama ? `          <cbc:Description>${x(aciklama)}</cbc:Description>` : null,
        k.malzeme?.kod
          ? [
              '          <cac:SellersItemIdentification>',
              `            <cbc:ID>${x(k.malzeme.kod)}</cbc:ID>`,
              '          </cac:SellersItemIdentification>',
            ].join('\n')
          : null,
        renk
          ? [
              '          <cac:AdditionalItemIdentification>',
              `            <cbc:ID schemeID="RENK">${x(renk.kod)}</cbc:ID>`,
              '          </cac:AdditionalItemIdentification>',
            ].join('\n')
          : null,
        ekKimlik('SIPARIS_NO', k.siparis?.siparisNo),
        ekKimlik('MUSTERI_SIPARIS_NO', k.siparis?.musteriOrderNo),
        ekKimlik('MODEL', hareketDegeri('modelKod')),
        ekKimlik('MODEL_AD', hareketDegeri('modelAd')),
        ekKimlik('VARYANT', hareketDegeri('renkAd')),
        ekKimlik('BEDEN', hareketDegeri('beden')),
        ekKimlik('BOYAHANE_RENK', k.boyahaneRenk?.kod),
        ekKimlik('BOYAHANE_RENK_AD', k.boyahaneRenk?.ad),
        ekKimlik('KG', ilkSayi(k.netAgirlik, k.brutAgirlik)),
        ekKimlik('MT', ilkSayi(k.netMetre, k.brutMetre)),
        ekKimlik('ADET', ilkSayi(k.adet)),
        ekKimlik('TOP', ilkSayi(k.topSayisi ?? (k as any).__topAdet ?? (k.takipNo ? 1 : null))),
          birimFiyat > 0
            ? [
                '          <cac:BasePrice>',
                `            <cbc:PriceAmount currencyID="${satirParaBirimi}">${sayiYaz(birimFiyat)}</cbc:PriceAmount>`,
                '          </cac:BasePrice>',
              ].join('\n')
            : null,
        '        </cac:Item>',
        '      </cac:LineItem>',
        '    </cac:OrderLine>',
        '  </cac:DespatchLine>',
      ]
        .filter(Boolean)
        .join('\n'),
    )
  })

  const nakliyeciVar = Boolean(fis.nakliyeciId || fis.nakliyeciUnvan || fis.nakliyeciPlaka)
  const shipment = nakliyeciVar
    ? [
        '  <cac:Shipment>',
        '    <cbc:ID>1</cbc:ID>',
        '    <cbc:ShippingPriorityLevelCode>1</cbc:ShippingPriorityLevelCode>',
        '    <cac:ShipmentStage>',
        '      <cbc:TransportModeCode>1</cbc:TransportModeCode>',
        '      <cac:CarrierParty>',
        fis.nakliyeciUnvan
          ? [
              '        <cac:PartyName>',
              `          <cbc:Name>${x(fis.nakliyeciUnvan)}</cbc:Name>`,
              '        </cac:PartyName>',
            ].join('\n')
          : null,
        fis.nakliyeciAd || fis.nakliyeciSoyad
          ? [
              '        <cac:Person>',
              fis.nakliyeciAd ? `          <cbc:FirstName>${x(fis.nakliyeciAd)}</cbc:FirstName>` : null,
              fis.nakliyeciSoyad ? `          <cbc:FamilyName>${x(fis.nakliyeciSoyad)}</cbc:FamilyName>` : null,
              fis.nakliyeciTc ? `          <cbc:NationalID>${x(fis.nakliyeciTc)}</cbc:NationalID>` : null,
              '        </cac:Person>',
            ]
              .filter(Boolean)
              .join('\n')
          : null,
        '      </cac:CarrierParty>',
        fis.nakliyeciPlaka
          ? [
              '      <cac:TransportMeans>',
              '        <cac:RoadTransport>',
              `          <cbc:LicensePlateID>${x(fis.nakliyeciPlaka)}</cbc:LicensePlateID>`,
              '        </cac:RoadTransport>',
              '      </cac:TransportMeans>',
            ].join('\n')
          : null,
        '    </cac:ShipmentStage>',
        '  </cac:Shipment>',
      ]
        .filter(Boolean)
        .join('\n')
    : null

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<DespatchAdvice xmlns="urn:oasis:names:specification:ubl:schema:xsd:DespatchAdvice-2"',
    '  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"',
    '  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">',
    '  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>',
    '  <cbc:CustomizationID>TR1.2</cbc:CustomizationID>',
    '  <cbc:ProfileID>TEMELIRSALIYE</cbc:ProfileID>',
    `  <cbc:ID>${x(eIrsaliyeNo)}</cbc:ID>`,
    '  <cbc:CopyIndicator>false</cbc:CopyIndicator>',
    `  <cbc:UUID>${x(ettn)}</cbc:UUID>`,
    `  <cbc:IssueDate>${tarihMetni(olusturma)}</cbc:IssueDate>`,
    `  <cbc:IssueTime>${saatMetni(olusturma)}</cbc:IssueTime>`,
    '  <cbc:DespatchAdviceTypeCode>SEVK</cbc:DespatchAdviceTypeCode>',
    fis.aciklama ? `  <cbc:Note>${x(fis.aciklama)}</cbc:Note>` : null,
    `  <cbc:LineCountNumeric>${kumuleKalemler.length}</cbc:LineCountNumeric>`,
    `  <cbc:DocumentCurrencyCode>${paraBirimi}</cbc:DocumentCurrencyCode>`,
    paraBirimi !== 'TRY' && dovizKuru > 0
      ? [
          '  <cac:PricingExchangeRate>',
          `    <cbc:SourceCurrencyCode>${paraBirimi}</cbc:SourceCurrencyCode>`,
          '    <cbc:TargetCurrencyCode>TRY</cbc:TargetCurrencyCode>',
          `    <cbc:CalculationRate>${sayiYaz(dovizKuru)}</cbc:CalculationRate>`,
          `    <cbc:Date>${tarihMetni(fis.kurTarihi ? new Date(fis.kurTarihi) : fis.irsaliyeTarihi ? new Date(fis.irsaliyeTarihi) : olusturma)}</cbc:Date>`,
          '  </cac:PricingExchangeRate>',
        ].join('\n')
      : null,
    fis.sevkNo
      ? [
          '  <cac:OrderReference>',
          `    <cbc:ID>${x(fis.sevkNo)}</cbc:ID>`,
          '  </cac:OrderReference>',
        ].join('\n')
      : null,
    '  <cac:DespatchSupplierParty>',
    '    <cac:Party>',
    vergiKimligi(sirket?.vergiNo),
    sirket?.ad
      ? [
          '      <cac:PartyName>',
          `        <cbc:Name>${x(sirket.ad)}</cbc:Name>`,
          '      </cac:PartyName>',
        ].join('\n')
      : null,
    '      <cac:PartyLegalEntity>',
    `        <cbc:RegistrationName>${x(sirket?.ad || '')}</cbc:RegistrationName>`,
    sirketAdres ? adresXml(sirketAdres) : null,
    '      </cac:PartyLegalEntity>',
    '    </cac:Party>',
    '  </cac:DespatchSupplierParty>',
    '  <cac:DeliveryCustomerParty>',
    '    <cac:Party>',
    vergiKimligi(cari?.vergiNo),
    cari?.ad
      ? [
          '      <cac:PartyName>',
          `        <cbc:Name>${x(cari.ad)}</cbc:Name>`,
          '      </cac:PartyName>',
        ].join('\n')
      : null,
    '      <cac:PartyLegalEntity>',
    `        <cbc:RegistrationName>${x(cari?.ticariUnvani || cari?.ad || '')}</cbc:RegistrationName>`,
    cariAdres ? adresXml(cariAdres) : null,
    '      </cac:PartyLegalEntity>',
    '    </cac:Party>',
    '  </cac:DeliveryCustomerParty>',
    shipment,
    ...satirlar,
    '</DespatchAdvice>',
  ]
    .filter(Boolean)
    .join('\n')
}

@Injectable()
export class EIrsaliyeService {
  constructor(private prisma: PrismaService) {}

  private async kullaniciLog(kullanici: AktifKullanici): Promise<string> {
    return `${kullanici.kod} - ${kullanici.ad}`
  }

  private async varsayilanXslt(
    kullaniciId: number,
    fis: { irsaliyeTipi: string; fasonTipiId: number | null; fasonTipi?: { ad: string | null } | null },
  ): Promise<string> {
    const tasarimlar = await this.prisma.kullaniciTasarim.findMany({
      where: tasarimKapsamFiltresi(kullaniciId, fis),
      select: { irsaliyeTipi: true, fasonTipiId: true, varsayilan: true, sira: true, ad: true, xsltDosyaAdi: true },
    })
    if (tasarimlar.length > 0) return tasarimSirala(tasarimlar)[0].xsltDosyaAdi
    return yerlesikTasarim(fis) || VARSAYILAN_XSLT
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
    if (!sonSira) throw new BadRequestException('e-İrsaliye numarası üretilemedi')
    if (sonSira > 999999999) throw new BadRequestException('Seri numaratörü sınırına ulaştı')
    return `${seri}${yil}${String(sonSira).padStart(9, '0')}`
  }

  private async fisYukle(id: number) {
    const fis = await this.prisma.irsaliye.findUnique({
      where: { id },
      include: {
        cariHesap: { include: { adresler: { orderBy: [{ varsayilan: 'desc' }, { kod: 'asc' }] } } },
        depo: true,
        nakliyeci: true,
        fasonTipi: { select: { ad: true } },
        kalemler: {
          include: {
            malzeme: true,
            varyant1Renk: true,
            varyant2Renk: true,
            boyahaneRenk: true,
            barkodDetaylari: true,
            uretimHareketBelgeleri: {
              include: {
                uretimHareket: { select: { modelKod: true, modelAd: true, renkAd: true, beden: true } },
              },
            },
          },
        },
      },
    })
    if (!fis) throw new NotFoundException('İrsaliye bulunamadı')

    // Sipariş no ve müşteri sipariş no kalemden skaler siparisKalemId ile bağlıdır.
    const siparisKalemIds = [...new Set(fis.kalemler.map((k) => k.siparisKalemId).filter((v): v is number => v != null))]
    const siparisler = siparisKalemIds.length
      ? await this.prisma.siparisKalem.findMany({
          where: { id: { in: siparisKalemIds } },
          select: { id: true, siparis: { select: { siparisNo: true, musteriOrderNo: true } } },
        })
      : []
    const siparisByKalem = new Map(siparisler.map((s) => [s.id, s.siparis]))
    for (const k of fis.kalemler) {
      ;(k as any).siparis = k.siparisKalemId != null ? siparisByKalem.get(k.siparisKalemId) ?? null : null
    }

    // Sipariş kalemi doğrudan bağlı değilse (örn. 140 barkodla seçilmiş satır),
    // barkod (takip_no veya 134 alt tablo barkodu) üzerinden KK -> iş emri -> sipariş no'yu bul.
    const kalemBarkodlari = (k: any): string[] => [
      k.takipNo ? String(k.takipNo) : '',
      ...((k.barkodDetaylari ?? []) as any[]).map((b) => (b?.barkod ? String(b.barkod) : '')),
    ].filter(Boolean)
    const eksik = fis.kalemler.filter((k: any) => !k.siparis && kalemBarkodlari(k).length > 0)
    if (eksik.length > 0) {
      const barkodlar = [...new Set(eksik.flatMap((k: any) => kalemBarkodlari(k)))]
      if (barkodlar.length > 0) {
        const kkRows = await this.prisma.$queryRaw<{ barkod: string; siparisNo: string | null; musteriOrderNo: string | null }[]>`
          SELECT
            kk.barkod AS barkod,
            COALESCE(ie.siparis_no, s2.siparis_no) AS siparisNo,
            COALESCE(ie.musteri_siparis_no, s2.musteri_order_no) AS musteriOrderNo
          FROM kalite_kontrol_kalem kk
          LEFT JOIN is_emri ie ON ie.is_emri_no = kk.is_emri_no
          LEFT JOIN irsaliye_kalem ik ON ik.id = kk.irsaliye_kalem_id
          LEFT JOIN siparis_kalem sk ON sk.id = ik.siparis_kalem_id
          LEFT JOIN siparis s2 ON s2.id = sk.siparis_id
          WHERE kk.barkod IN (${Prisma.join(barkodlar)})
        `
        const sipByBarkod = new Map(kkRows.filter((r) => r.siparisNo).map((r) => [r.barkod, { siparisNo: r.siparisNo, musteriOrderNo: r.musteriOrderNo }]))
        for (const k of fis.kalemler as any[]) {
          if (!k.siparis) {
            const barkod = kalemBarkodlari(k).find((b) => sipByBarkod.has(b))
            const s = barkod ? sipByBarkod.get(barkod) : null
            if (s) k.siparis = s
          }
        }
      }
    }
    return fis
  }

  async olustur(
    fisId: number,
    kullanici: AktifKullanici,
    body: { xsltDosyaAdi?: string; seriId?: number; yenile?: boolean },
  ) {
    const fis = await this.fisYukle(fisId)
    if (!E_IRSALIYE_TIPLERI.has(String(fis.irsaliyeTipi))) {
      throw new BadRequestException('e-İrsaliye bu fiş tipinde oluşturulmaz')
    }
    const temiz = (v: unknown) => String(v ?? '').trim().replace(/\s+/g, ' ')
    const anlamsiz = (v: string) => !!v && /^[.\-_/]+$/.test(v)
    const nakliyeciUnvan = temiz((fis as any).nakliyeciUnvan)
    const nakliyeciAd = temiz((fis as any).nakliyeciAd)
    const nakliyeciSoyad = temiz((fis as any).nakliyeciSoyad)
    const nakliyeciTc = temiz((fis as any).nakliyeciTc)
    const plaka = temiz((fis as any).nakliyeciPlaka).toUpperCase().replace(/\s+/g, '')
    if ([nakliyeciUnvan, nakliyeciAd, nakliyeciSoyad, nakliyeciTc, plaka].some(anlamsiz)) {
      throw new BadRequestException('Nakliyeci bilgileri geçersiz (nokta/tire gibi değerler kullanılamaz)')
    }
    if (!plaka) {
      throw new BadRequestException('Nakliyeci plakası zorunludur')
    }
    if (!/^(0[1-9]|[1-7][0-9]|8[01])[A-Z]{1,3}[0-9]{2,5}$/.test(plaka)) {
      throw new BadRequestException('Nakliyeci plakası geçersiz. Örnek format: 20ABC123 (boşluksuz)')
    }
    if (!/^[1-9][0-9]{10}$/.test(nakliyeciTc)) {
      throw new BadRequestException('Nakliyeci TC kimlik no zorunludur ve 11 hane olmalı')
    }
    if (!nakliyeciUnvan && !(nakliyeciAd && nakliyeciSoyad)) {
      throw new BadRequestException('Nakliyeci unvanı veya ad-soyad zorunludur')
    }
    // yenile=true: gönderilmemiş belge, aynı belge no ve ETTN korunarak güncel fişten üretilir.
    // İptal edilmiş belge yok sayılır: oluşturma yeni belge no ve ETTN alır.
    const yenile = body?.yenile === true
    const iptalEdilmis = fis.eIrsaliyeDurum === DURUM_IPTAL
    if (fis.eIrsaliyeNo && !yenile && !iptalEdilmis) {
      throw new BadRequestException(`Bu fiş için e-İrsaliye zaten oluşturulmuş: ${fis.eIrsaliyeNo}`)
    }
    if (fis.eIrsaliyeNo && fis.eIrsaliyeDurum === DURUM_GONDERILDI) {
      throw new BadRequestException(
        'Gönderilmiş e-İrsaliye yeniden oluşturulamaz; belgenin içeriği değiştirilemez',
      )
    }
    const mevcutNo = iptalEdilmis ? null : fis.eIrsaliyeNo
    if (!fis.cariHesapId || !fis.cariHesap) {
      throw new BadRequestException('Fişte cari hesap seçili değil')
    }
    if (!fis.kalemler.length) {
      throw new BadRequestException('Fişte e-İrsaliyeye aktarılacak kalem yok')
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
        'Kullanıcıya e-İrsaliye serisi tanımlı değil. Kullanıcı kartındaki e-Belge Serileri bölümünden seri atayın.',
      )
    }

    // Belge henüz oluşturulmadıysa fişte kalmış eski XSLT adı yerine kapsama
    // uygun varsayılan tasarım kullanılır; oluşturulmuş belgede kayıtlı tasarım korunur.
    const secilen = String(body?.xsltDosyaAdi ?? '').trim()
    const xslt =
      secilen ||
      (!fis.eIrsaliyeNo ? await this.varsayilanXslt(kullanici.id, fis) : '') ||
      fis.xsltDosyaAdi ||
      (await this.varsayilanXslt(kullanici.id, fis))

    const sirket = await this.prisma.sirket.findFirst({
      include: { adresler: { orderBy: [{ sira: 'asc' }, { id: 'asc' }], take: 1 } },
    })

    const yil = new Date(fis.irsaliyeTarihi).getFullYear()
    // Belge tarihi/saati fişin ilk kayıt anıdır; e-İrsaliye sonradan üretilse
    // ya da yeniden oluşturulsa da değişmez.
    const olusturma = fis.createdAt
    const kullaniciAd = await this.kullaniciLog(kullanici)

    const sonuc = await this.prisma.$transaction(async (tx) => {
      let eIrsaliyeNo: string
      let ettn: string
      if (mevcutNo) {
        eIrsaliyeNo = mevcutNo
        ettn = fis.ettnNo || randomUUID()
      } else {
        eIrsaliyeNo = await this.numaraAl(tx, seri!.id, seri!.seri, yil)
        ettn = randomUUID()
      }
      const xml = xmlOlustur({ fis, sirket, cari: fis.cariHesap, eIrsaliyeNo, ettn, olusturma })

      const yazilan = await tx.irsaliye.updateMany({
        where: mevcutNo
          ? { id: fisId, eIrsaliyeNo: mevcutNo }
          : iptalEdilmis
            ? { id: fisId, eIrsaliyeNo: fis.eIrsaliyeNo, eIrsaliyeDurum: DURUM_IPTAL }
            : { id: fisId, eIrsaliyeNo: null },
        data: {
          eIrsaliyeDurum: DURUM_OLUSTURULDU,
          ettnNo: ettn,
          eIrsaliyeNo,
          xsltDosyaAdi: xslt,
          eIrsaliyeXml: xml,
        },
      })
      if (yazilan.count === 0) {
        throw new BadRequestException(
          mevcutNo || iptalEdilmis
            ? 'e-İrsaliye bu sırada başka bir kullanıcı tarafından değiştirildi, listeyi yenileyip tekrar deneyin'
            : 'Bu fiş için e-İrsaliye başka bir kullanıcı tarafından oluşturulmuş',
        )
      }

      await tx.eIrsaliyeLog.create({
        data: {
          irsaliyeId: fisId,
          islem: mevcutNo ? 'YENIDEN_OLUSTUR' : 'OLUSTUR',
          durum: DURUM_OLUSTURULDU,
          ettnNo: ettn,
          eIrsaliyeNo,
          mesaj: mevcutNo
            ? 'e-İrsaliye güncel fiş bilgileriyle yeniden üretildi (aynı belge no ve ETTN)'
            : iptalEdilmis
              ? 'İptal edilen e-İrsaliye yerine yeni belge no ve ETTN ile oluşturuldu (simülasyon)'
              : 'e-İrsaliye dosyası oluşturuldu (simülasyon)',
          kullaniciId: kullanici.id,
          kullaniciAd,
        },
      })

      return { eIrsaliyeNo }
    })

    if (!sonuc.eIrsaliyeNo) throw new BadRequestException('e-İrsaliye numarası üretilemedi')
    return this.payload(fisId, kullanici.id)
  }

  // Belge no'su seri + yıl(4) + 9 hane sıra'dır. Aynı seri/yılda bu numaradan
  // küçük ve hâlâ gönderilmemiş bir belge varsa onun numarasını döndürür.
  // İptal edilen belgelerin durumu 'İptal' olduğu için engel oluşturmaz.
  private async bekleyenOncekiBelge(eIrsaliyeNo: string): Promise<string | null> {
    if (!/^\d{13}$/.test(eIrsaliyeNo.slice(-13))) return null
    const onek = eIrsaliyeNo.slice(0, -13)
    const yil = eIrsaliyeNo.slice(-13, -9)
    if (!onek) return null
    const adaylar = await this.prisma.irsaliye.findMany({
      where: { eIrsaliyeDurum: DURUM_OLUSTURULDU, eIrsaliyeNo: { not: null } },
      select: { eIrsaliyeNo: true },
    })
    return (
      adaylar
        .map((a) => a.eIrsaliyeNo as string)
        .filter(
          (no) =>
            no.length === eIrsaliyeNo.length &&
            no.startsWith(onek) &&
            no.slice(-13, -9) === yil &&
            no < eIrsaliyeNo,
        )
        .sort()[0] ?? null
    )
  }

  async gonder(fisId: number, kullanici: AktifKullanici) {
    const fis = await this.prisma.irsaliye.findUnique({
      where: { id: fisId },
      select: { id: true, eIrsaliyeNo: true, eIrsaliyeDurum: true, ettnNo: true },
    })
    if (!fis) throw new NotFoundException('İrsaliye bulunamadı')
    if (!fis.eIrsaliyeNo) throw new BadRequestException('Önce e-İrsaliye oluşturulmalı')
    if (fis.eIrsaliyeDurum === DURUM_IPTAL) {
      throw new BadRequestException('İptal edilmiş e-İrsaliye gönderilemez; önce yeniden oluşturun')
    }
    if (fis.eIrsaliyeDurum === DURUM_GONDERILDI) {
      throw new BadRequestException('e-İrsaliye zaten gönderildi')
    }
    const onceki = await this.bekleyenOncekiBelge(fis.eIrsaliyeNo)
    if (onceki) {
      throw new BadRequestException(
        `Sıralı gönderim: önce ${onceki} numaralı e-İrsaliye gönderilmeli. ` +
          'Göndermek istemiyorsanız o belgeyi boşa düşürün.',
      )
    }

    const kullaniciAd = await this.kullaniciLog(kullanici)
    await this.prisma.$transaction([
      this.prisma.irsaliye.update({
        where: { id: fisId },
        data: { eIrsaliyeDurum: DURUM_GONDERILDI },
      }),
      this.prisma.eIrsaliyeLog.create({
        data: {
          irsaliyeId: fisId,
          islem: 'GONDER',
          durum: DURUM_GONDERILDI,
          ettnNo: fis.ettnNo,
          eIrsaliyeNo: fis.eIrsaliyeNo,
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
    const fis = await this.prisma.irsaliye.findUnique({
      where: { id: fisId },
      select: { id: true, eIrsaliyeNo: true, eIrsaliyeDurum: true, ettnNo: true },
    })
    if (!fis) throw new NotFoundException('İrsaliye bulunamadı')
    if (!fis.eIrsaliyeNo) throw new BadRequestException('Bu fişte iptal edilecek e-İrsaliye yok')
    if (fis.eIrsaliyeDurum !== DURUM_OLUSTURULDU && fis.eIrsaliyeDurum !== DURUM_GONDERILDI) {
      throw new BadRequestException('e-İrsaliye bu durumda iptal edilemez')
    }

    const eIrsaliyeNo = fis.eIrsaliyeNo
    const ettnNo = fis.ettnNo
    const kullaniciAd = await this.kullaniciLog(kullanici)

    await this.prisma.$transaction(async (tx) => {
      const yazilan = await tx.irsaliye.updateMany({
        where: { id: fisId, eIrsaliyeNo, eIrsaliyeDurum: fis.eIrsaliyeDurum },
        data: {
          eIrsaliyeDurum: DURUM_IPTAL,
          eIrsaliyeXml: null,
        },
      })
      if (yazilan.count === 0) {
        throw new BadRequestException(
          'e-İrsaliye bu sırada başka bir kullanıcı tarafından değiştirildi, listeyi yenileyip tekrar deneyin',
        )
      }

      await tx.eIrsaliyeLog.create({
        data: {
          irsaliyeId: fisId,
          islem: 'IPTAL',
          durum: DURUM_IPTAL,
          ettnNo,
          eIrsaliyeNo,
          mesaj:
            fis.eIrsaliyeDurum === DURUM_GONDERILDI
              ? 'Gönderilmiş e-İrsaliye iptal edildi; belge İptal durumunda listede kalır'
              : 'e-İrsaliye iptal edildi; belge İptal durumunda listede kalır',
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
    const fis = await this.prisma.irsaliye.findUnique({
      where: { id: fisId },
      select: { id: true, eIrsaliyeNo: true, eIrsaliyeDurum: true, ettnNo: true },
    })
    if (!fis) throw new NotFoundException('İrsaliye bulunamadı')
    if (!fis.eIrsaliyeNo) throw new BadRequestException('Bu fişte sıfırlanacak e-İrsaliye yok')
    if (fis.eIrsaliyeDurum !== DURUM_OLUSTURULDU) {
      throw new BadRequestException(
        'Yalnızca gönderilmemiş (Dosya Oluşturuldu) belgenin numarası sıfırlanabilir',
      )
    }

    const no = fis.eIrsaliyeNo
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

    const ettnNo = fis.ettnNo
    const kullaniciAd = await this.kullaniciLog(kullanici)

    await this.prisma.$transaction(async (tx) => {
      const yazilan = await tx.irsaliye.updateMany({
        where: { id: fisId, eIrsaliyeNo: no, eIrsaliyeDurum: DURUM_OLUSTURULDU },
        data: { eIrsaliyeNo: null, ettnNo: null, eIrsaliyeDurum: null, eIrsaliyeXml: null },
      })
      if (yazilan.count === 0) {
        throw new BadRequestException(
          'e-İrsaliye bu sırada başka bir kullanıcı tarafından değiştirildi, listeyi yenileyip tekrar deneyin',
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

      await tx.eIrsaliyeLog.create({
        data: {
          irsaliyeId: fisId,
          islem: 'BELGE_NO_SIFIRLA',
          durum: null,
          ettnNo,
          eIrsaliyeNo: no,
          mesaj: `${no} numaralı gönderilmemiş belgenin numarası sıfırlandı; sayaç geri alındı, bir sonraki belgede kullanılacak`,
          kullaniciId: kullanici.id,
          kullaniciAd,
        },
      })
    })

    return this.payload(fisId, kullanici.id)
  }

  // Modal seçili tasarımı değiştirdiğinde fişteki XSLT adı güncellenir.
  // XML saklandığı için görüntü yalnızca tarayıcıda yeniden dönüştürülür.
  async tasarimSec(fisId: number, kullaniciId: number, xsltDosyaAdi: string) {
    const ad = String(xsltDosyaAdi ?? '').trim()
    if (!ad) throw new BadRequestException('XSLT dosya adı zorunludur')
    if (ad.length > 200) throw new BadRequestException('XSLT dosya adı en fazla 200 karakter olabilir')
    const fis = await this.prisma.irsaliye.findUnique({ where: { id: fisId }, select: { id: true, eIrsaliyeNo: true } })
    if (!fis) throw new NotFoundException('İrsaliye bulunamadı')
    if (!fis.eIrsaliyeNo) throw new BadRequestException('Önce e-İrsaliye oluşturulmalı')
    await this.prisma.irsaliye.update({ where: { id: fisId }, data: { xsltDosyaAdi: ad } })
    return this.payload(fisId, kullaniciId, { xsltDosyaAdi: ad })
  }

  async payload(fisId: number, kullaniciId?: number, override?: { xsltDosyaAdi: string }) {
    const fis = await this.prisma.irsaliye.findUnique({
      where: { id: fisId },
      select: {
        id: true,
        irsaliyeNo: true,
        irsaliyeTipi: true,
        irsaliyeTarihi: true,
        cariHesap: { select: { kod: true, ad: true } },
        depo: { select: { kod: true, ad: true } },
        fasonTipiId: true,
        fasonTipi: { select: { ad: true } },
        nakliyeciUnvan: true,
        nakliyeciPlaka: true,
        eIrsaliyeDurum: true,
        ettnNo: true,
        eIrsaliyeNo: true,
        xsltDosyaAdi: true,
        eIrsaliyeXml: true,
        eIrsaliyeLoglari: { orderBy: { createdAt: 'desc' } },
      },
    })
    if (!fis) throw new NotFoundException('İrsaliye bulunamadı')

    const tasarimlar = kullaniciId
      ? await this.prisma.kullaniciTasarim.findMany({
          where: tasarimKapsamFiltresi(kullaniciId, fis),
          select: {
            ad: true,
            xsltDosyaAdi: true,
            varsayilan: true,
            irsaliyeTipi: true,
            fasonTipiId: true,
            sira: true,
          },
        })
      : []

    const tasarimListesi = tasarimSirala(tasarimlar).map((t) => ({
      ad: t.ad,
      xsltDosyaAdi: t.xsltDosyaAdi,
      varsayilan: t.varsayilan,
    }))
    const yerlesik = yerlesikTasarim(fis)
    if (yerlesik && !tasarimListesi.some((t) => t.xsltDosyaAdi === yerlesik)) {
      tasarimListesi.push({
        ad: `${fis.fasonTipi?.ad?.trim() || 'Yerleşik'} (Yerleşik)`,
        xsltDosyaAdi: yerlesik,
        varsayilan: tasarimListesi.length === 0,
      })
    }

    return {
      fis: {
        id: fis.id,
        fisNo: fis.irsaliyeNo,
        fisTipi: fis.irsaliyeTipi,
        tarih: fis.irsaliyeTarihi,
        cariKod: fis.cariHesap?.kod ?? null,
        cariAd: fis.cariHesap?.ad ?? null,
        depo: fis.depo ? `${fis.depo.kod} - ${fis.depo.ad}` : null,
        nakliyeci: [fis.nakliyeciUnvan, fis.nakliyeciPlaka].filter(Boolean).join(' / ') || null,
      },
      eIrsaliye: {
        durum: fis.eIrsaliyeDurum,
        ettnNo: fis.ettnNo,
        eIrsaliyeNo: fis.eIrsaliyeNo,
        xsltDosyaAdi:
          override?.xsltDosyaAdi ??
          (fis.eIrsaliyeNo ? fis.xsltDosyaAdi : (tasarimListesi[0]?.xsltDosyaAdi ?? fis.xsltDosyaAdi)),
        xml: fis.eIrsaliyeXml,
      },
      loglar: fis.eIrsaliyeLoglari,
      tasarimlar: tasarimListesi,
      varsayilanXslt: tasarimListesi[0]?.xsltDosyaAdi ?? null,
    }
  }
}
