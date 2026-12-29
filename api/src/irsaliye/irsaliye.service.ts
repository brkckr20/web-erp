import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common'
import { randomUUID } from 'crypto'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateIrsaliyeDto } from './dto/create-irsaliye.dto'
import { UpdateIrsaliyeDto } from './dto/create-irsaliye.dto'
import { CreateIrsaliyeKalemDto } from './dto/create-irsaliye.dto'
import { belgeHizmetYonu, hizmetBelgeBaglantisiniYaz, siparisIlkRenkHaritasi } from '../uretim-hareket/hizmet-baglanti'

function padIrsaliyeNo(n: number): string {
  return n.toString().padStart(8, '0')
}

// Stoku oynatan tipler: fiş oluştuğu anda tamamlanmış sayılır (Depo Bazlı Stok
// yalnızca tamamlandi=1 sayar). Manuel kart bunu frontend'de basar; otomatik
// yollar (201/202'den irsaliye, fatura otomatik irsaliyesi) buradan beslenir.
export const STOK_TAMAMLANDI_TIPLERI = [
  '1', '2', '3', '4', '5', '8', '9', '11', '12',
  '120', '121', '122', '123', '124', '134',
]

export function stokTipiTamamlandi(irsaliyeTipi: any): boolean {
  return STOK_TAMAMLANDI_TIPLERI.includes(String(irsaliyeTipi ?? ''))
}

// Faturadan otomatik oluşan irsaliyeler (faturaId dolu) fatura kaydıyla bağlantılıdır;
// irsaliye ekranından silinemez/değiştirilemez, işlem fatura kartından yapılır.
function faturadanOlusanIrsaliyeEngeli(
  fis: { faturaId?: number | null; faturaNo?: string | null },
  islem: 'silinemez' | 'değiştirilemez',
): string {
  const no = fis.faturaNo ? ` (Fatura No: ${fis.faturaNo})` : ''
  return islem === 'silinemez'
    ? `Bu irsaliye faturadan otomatik oluşturuldu${no}. Faturadan oluşan irsaliye silinemez; silmek için fatura kaydını silin.`
    : `Bu irsaliye faturadan otomatik oluşturuldu${no}. Faturadan oluşan irsaliye değiştirilemez; işlemi fatura kartından yapın.`
}

// Fason fire'ı kalemin ölçü birimine göre brüt − net'ten hesaplanır (Decimal(18,4)).
// İstemciden gelen fire değeri yok sayılır; fire her kayıtta yeniden yazılır.
// kg tarafı brut_agirlik − net_agirlik, mt tarafı brut_metre − net_metre.
// Adet (veya ölçü birimi boş) ölçüsünde fire tutulmaz -> null.
// Giden (brüt) kalemde fire anlamsızdır: henüz dönen mal yoktur, fire ancak
// fason GİRİŞ kaleminde (11) net girildiğinde oluşur -> net yoksa null.
function fireHesapla(k: any): Prisma.Decimal | null {
  const birim = String(k.olcuBirimi ?? '').toLowerCase()
  let brut: any
  let net: any
  if (birim === 'brutkg' || birim === 'kg') {
    brut = k.brutAgirlik
    net = k.netAgirlik
  } else if (birim === 'brutmt' || birim === 'mt') {
    brut = k.brutMetre
    net = k.netMetre
  } else {
    return null
  }
  // Net miktar girilmemişse fire hesaplanamaz (giden kalem, taslak fiş vb.)
  if (net == null || net === '' || net === 0) return null
  if (brut == null || brut === '') return null
  return new Prisma.Decimal(brut).minus(new Prisma.Decimal(net))
}

// Kalem verisini yazmaya hazırlar: ilişki alanlarını temizler, fire'ı hesaplar.
function kalemDataHazirla(k: any): any {
  const { id: _id, malzeme: _malzeme, irsaliye: _irsaliye, fire: _fire, tahsisler: _tahsisler, stokTahsisleri: _stokTahsisleri, islemler: _islemler, prosesler: _prosesler, barkodDetaylari: _barkodDetaylari, uretimHareketId: _uh, uretimHareketBelgeleri: _uhb, ...rest } = k
  return { ...rest, fire: fireHesapla(k) }
}

const TL_KODLARI = new Set(['', 'TL', 'TRY'])

// Döviz başlığı: TL ise kur temizlenir; dövizliyse kur > 0 zorunludur.
// Alanları taşımayan kısmi güncellemelerde mevcut değer korunur.
function dovizAlanlariniIsle(data: any, mevcut?: any) {
  if (!('dovizCinsi' in data) && !('dovizKuru' in data)) return
  const cinsiGelen = 'dovizCinsi' in data
    ? String(data.dovizCinsi ?? '').trim().toUpperCase() || null
    : undefined
  const kurGelen = 'dovizKuru' in data ? Number(data.dovizKuru) || 0 : undefined
  const cinsi = cinsiGelen !== undefined
    ? cinsiGelen
    : String(mevcut?.dovizCinsi ?? '').trim().toUpperCase() || null
  if (!cinsi || TL_KODLARI.has(cinsi)) {
    if (cinsiGelen === null && kurGelen != null && kurGelen > 0)
      throw new BadRequestException('Dövizli irsaliye için döviz cinsi seçilmelidir')
    data.dovizCinsi = cinsi && TL_KODLARI.has(cinsi) ? 'TL' : null
    data.dovizKuru = null
    return
  }
  const kur = kurGelen !== undefined ? kurGelen : Number(mevcut?.dovizKuru) || 0
  if (!(kur > 0)) throw new BadRequestException('Dövizli irsaliye için döviz kuru giriniz')
  data.dovizCinsi = cinsi
  data.dovizKuru = new Prisma.Decimal(kur).toDecimalPlaces(6)
}

const kalemInclude = {
  malzeme: true,
  varyant1Renk: true,
  varyant2Renk: true,
  boyahaneRenk: true,
  tahsisler: true,
  // Serbest ham stoktan sipariş kalemine yapılan elle tahsisler (Tahsis Detayları).
  stokTahsisleri: true,
  islemler: { include: { islem: true } },
  barkodDetaylari: { orderBy: [{ sira: 'asc' as const }, { id: 'asc' as const }] },
  uretimHareketBelgeleri: { include: { uretimHareket: true } },
}

// 134-Fasona Çıkış: tek satırın altındaki ham barkod/top detaylarını yazar.
// Dizi gelmediyse mevcut detaylara dokunulmaz (eski çok satırlı kayıtlar korunur).
async function barkodDetaylariniYaz(tx: any, irsaliyeKalemId: number, detaylar: any[] | undefined) {
  if (!Array.isArray(detaylar)) return
  await tx.irsaliyeKalemBarkod.deleteMany({ where: { irsaliyeKalemId } })
  const dec = (v: any) => (v == null || v === '' ? null : new Prisma.Decimal(Number(v) || 0))
  let sira = 0
  for (const d of detaylar) {
    sira += 1
    await tx.irsaliyeKalemBarkod.create({
      data: {
        irsaliyeKalemId,
        sira: d?.sira != null ? Number(d.sira) : sira,
        barkod: d?.barkod != null ? String(d.barkod).slice(0, 100) : null,
        partiNo: d?.partiNo != null ? String(d.partiNo).slice(0, 100) : null,
        topNo: d?.topNo != null ? Number(d.topNo) : null,
        kg: dec(d?.kg),
        mt: dec(d?.mt),
        adet: dec(d?.adet),
        miktar: dec(d?.miktar),
        birim: d?.birim != null ? String(d.birim).slice(0, 20) : null,
        kkFisNo: d?.kkFisNo != null ? String(d.kkFisNo).slice(0, 100) : null,
        isEmriNo: d?.isEmriNo != null ? String(d.isEmriNo).slice(0, 100) : null,
      },
    })
  }
}

// Kalem satırına seçilen prosesleri yazar (aynı transaction içinde).
// Silinmiş kartların id'leri atlanır (bayat seçim FK patlatmasın).
async function islemleriYaz(tx: any, irsaliyeKalemId: number, prosesler: { islemId: number; sira?: number }[] | undefined) {
  if (!Array.isArray(prosesler) || prosesler.length === 0) return
  const adaylar = [...new Set(prosesler.map((p) => Number(p?.islemId)).filter((n) => Number.isFinite(n) && n > 0))]
  if (adaylar.length === 0) return
  const mevcutKartlar = await tx.islem.findMany({ where: { id: { in: adaylar } }, select: { id: true } })
  const gecerli = new Set((mevcutKartlar as { id: number }[]).map((r) => r.id))
  const gorulen = new Set<number>()
  let sira = 0
  for (const p of prosesler) {
    const islemId = Number(p?.islemId)
    if (!gecerli.has(islemId) || gorulen.has(islemId)) continue
    gorulen.add(islemId)
    sira += 1
    await tx.irsaliyeKalemIslem.create({ data: { irsaliyeKalemId, islemId, sira: p?.sira ?? sira } })
  }
}

// Kalem satırına bağlı tahsis dağılımını yazar (aynı transaction içinde).
async function tahsisleriYaz(tx: any, irsaliyeKalemId: number, tahsisler: any[] | undefined) {
  if (!Array.isArray(tahsisler) || tahsisler.length === 0) return
  for (const t of tahsisler) {
    const miktar = Number(t.miktar) || 0
    if (!miktar) continue
    await tx.irsaliyeKalemTahsis.create({
      data: {
        irsaliyeKalemId,
        siparisKalemId: t.siparisKalemId ?? null,
        siparisNo: t.siparisNo ?? null,
        modelKod: t.modelKod ?? null,
        miktar: new Prisma.Decimal(miktar),
      },
    })
  }
}

function kalemMiktar134(k: any): number {
  const birim = String(k?.olcuBirimi ?? '').toLowerCase()
  if (birim === 'kg' || birim === 'brutkg') return Number(k?.brutAgirlik) || Number(k?.netAgirlik) || Number(k?.miktar) || 0
  if (birim === 'adet') return Number(k?.adet) || Number(k?.miktar) || 0
  return Number(k?.brutMetre) || Number(k?.netMetre) || Number(k?.miktar) || 0
}

async function otomatik134TahsisHazirla(tx: any, k: any): Promise<any[] | undefined> {
  // Hizmet satırı stok/tedarik ihtiyacı taşımaz; tahsis üretilmez.
  if (String(k?.tip ?? '') === 'Hizmet') return undefined
  const mevcut = Array.isArray(k?.tahsisler) ? k.tahsisler.filter((t: any) => Number(t?.miktar) > 0) : []
  const miktar = kalemMiktar134(k)
  if (mevcut.length > 0) {
    const toplamMevcut = mevcut.reduce((s: number, t: any) => s + (Number(t?.miktar) || 0), 0)
    const fark = Math.abs(toplamMevcut - miktar)
    // Miktar aynıysa bile tek-hedef/tam-kapsam eski kaydı renge göre daraltmak için yeniden hesapla.
    if (fark > 0.0001) {
      // Miktar değiştiyse (134'te manuel tahsis yok) yeniden dağıt.
    }
  }
  if (k?.malzemeId == null) return undefined
  if (!(miktar > 0)) return undefined

  let hedefRenkId: number | null = k?.varyant1RenkId ?? null
  if (hedefRenkId == null && k?.kaynakKalemId != null) {
    const kaynak = await tx.irsaliyeKalem.findUnique({
      where: { id: Number(k.kaynakKalemId) },
      select: { varyant1RenkId: true },
    })
    hedefRenkId = kaynak?.varyant1RenkId ?? null
  }

  const siparisKalemIds = [
    ...new Set(
      [
        k?.siparisKalemId,
        ...mevcut.map((t: any) => t?.siparisKalemId),
      ].filter((v: any): v is number => v != null && Number.isFinite(Number(v))).map((v: any) => Number(v)),
    ),
  ]

  let adaylar = siparisKalemIds.length > 0
    ? await tx.tedarikIhtiyac.findMany({
        where: { malzemeId: k.malzemeId, siparisKalemId: { in: siparisKalemIds } },
        select: { siparisKalemId: true, netMiktar: true, birim: true, renkId: true, malzemeId: true },
      })
    : []

  if (adaylar.length === 0) {
    const where: any = { malzemeId: k.malzemeId }
    if (hedefRenkId != null) where.renkId = hedefRenkId
    adaylar = await tx.tedarikIhtiyac.findMany({
      where,
      select: { siparisKalemId: true, netMiktar: true, birim: true, renkId: true, malzemeId: true },
    })
  }

  if (hedefRenkId != null) {
    const renkAdaylari = adaylar.filter((r: any) => r.renkId === hedefRenkId)
    if (renkAdaylari.length > 0) adaylar = renkAdaylari
  }

  if (adaylar.length === 0) return undefined

  const birim = String(k?.olcuBirimi ?? '').toLowerCase()
  const birimUygun = (b: string | null | undefined) => {
    const x = String(b ?? '').toLowerCase()
    if (birim === 'kg' || birim === 'brutkg') return x.includes('kg')
    if (birim === 'adet') return x.includes('adet')
    return !x.includes('kg') && !x.includes('adet')
  }
  const secilen = adaylar.some((r: any) => birimUygun(r.birim)) ? adaylar.filter((r: any) => birimUygun(r.birim)) : adaylar

  const byKey = new Map<string, { siparisKalemId: number; gereken: number }>()
  for (const r of secilen) {
    const key = `${r.siparisKalemId}:${r.renkId ?? 0}`
    const g = byKey.get(key) ?? { siparisKalemId: r.siparisKalemId, gereken: 0 }
    g.gereken += Number(r.netMiktar) || 0
    byKey.set(key, g)
  }
  const hedefler = [...byKey.values()].filter((h) => h.siparisKalemId != null && h.gereken > 0)
  if (hedefler.length === 0) return undefined

  const toplam = hedefler.reduce((s, h) => s + h.gereken, 0)
  if (!(toplam > 0)) return undefined

  const kalemIds = [...new Set(hedefler.map((h) => h.siparisKalemId))]
  const siparisKalemler = await tx.siparisKalem.findMany({
    where: { id: { in: kalemIds } },
    select: { id: true, siparis: { select: { siparisNo: true } }, malzeme: { select: { kod: true } } },
  })
  const skMap = new Map<number, any>(siparisKalemler.map((s: any) => [s.id, s]))

  const yuvarla = (n: number) => Math.round(n * 10000) / 10000
  let kalan = yuvarla(miktar)
  const sonuc = hedefler.map((h, idx) => {
    const pay = idx === hedefler.length - 1 ? kalan : yuvarla((miktar * h.gereken) / toplam)
    kalan = yuvarla(kalan - pay)
    const sk = skMap.get(h.siparisKalemId)
    return {
      siparisKalemId: h.siparisKalemId,
      siparisNo: sk?.siparis?.siparisNo ?? null,
      modelKod: sk?.malzeme?.kod ?? null,
      miktar: pay,
    }
  }).filter((t) => Number(t.miktar) > 0)

  return sonuc.length > 0 ? sonuc : undefined
}

// Bu kalemlerden türetilmiş irsaliye kalemleri (kaynak_kalem_id ile bağlı).
// Skaler FK olduğu için silme öncesi elle kontrol edilir; aksi halde bağ boşa düşer.
async function turetilmisKalemler(tx: Prisma.TransactionClient, kaynakKalemIds: number[]) {
  if (kaynakKalemIds.length === 0) return []
  return tx.irsaliyeKalem.findMany({
    where: { kaynakKalemId: { in: kaynakKalemIds } },
    select: {
      id: true,
      kaynakKalemId: true,
      irsaliye: { select: { id: true, irsaliyeNo: true, irsaliyeTipi: true } },
    },
  })
}

function turetilmisEtiket(
  rows: { irsaliye: { id: number; irsaliyeNo: string | null; irsaliyeTipi: string } }[],
): string {
  return [
    ...new Set(
      rows.map(
        (r) => `${r.irsaliye.irsaliyeTipi}-${r.irsaliye.irsaliyeNo ?? `#${r.irsaliye.id}`}`,
      ),
    ),
  ].join(', ')
}

@Injectable()
export class IrsaliyeService {
  constructor(private prisma: PrismaService) {}

  // Hizmet kalemlerine sipariş kaleminin "ilk rengini" ekler (SiparisRenk sırasına
  // göre). Model/Beden/Sipariş No canlı uretimHareket ilişkisinden, renk ise sipariş
  // kaleminin ilk renginden gelir (KesimKarti/UretimHareketGirisi konvansiyonu).
  private async kalemlerIlkRenkEkle<T extends { uretimHareketBelgeleri?: any[] }>(
    kalemler: T[],
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<(T & { ilkRenk: string })[]> {
    const nolar = kalemler
      .flatMap((k) => (k.uretimHareketBelgeleri ?? []).map((b: any) => b.uretimHareket?.siparisNo as string | undefined))
      .filter((s): s is string => !!s)
    const map = await siparisIlkRenkHaritasi(client, nolar)
    return kalemler.map((k) => {
      const uh = (k.uretimHareketBelgeleri ?? [])
        .map((b: any) => b.uretimHareket)
        .find((h: any) => h?.siparisNo && h?.modelKod)
      const ilkRenk = uh ? map.get(`${uh.siparisNo}||${uh.modelKod}`) ?? '' : ''
      return { ...k, ilkRenk }
    })
  }

  async nextIrsaliyeNo(irsaliyeTipi: string): Promise<{ irsaliyeNo: string }> {
    const last = await this.prisma.irsaliye.findFirst({
      where: { irsaliyeTipi },
      orderBy: { irsaliyeNo: 'desc' },
      select: { irsaliyeNo: true },
    })
    let next = 1
    if (last?.irsaliyeNo) {
      const parsed = parseInt(last.irsaliyeNo, 10)
      if (!isNaN(parsed)) next = parsed + 1
    }
    return { irsaliyeNo: padIrsaliyeNo(next) }
  }

  findAll(irsaliyeTipi?: string) {
    const where: any = {}
    if (irsaliyeTipi) {
      const tipler = irsaliyeTipi.split(',').map((t) => t.trim())
      where.irsaliyeTipi = { in: tipler }
    }
    return this.prisma.irsaliye.findMany({
      where,
      orderBy: [{ irsaliyeTipi: 'asc' }, { irsaliyeNo: 'desc' }],
      include: {
        cariHesap: true,
        depo: true,
        fasonTipi: true,
        nakliyeci: true,
        kalemler: { include: kalemInclude },
      },
    })
  }

  // e-İrsaliye listesi: tüm modüllerdeki (malzeme fişleri + satış irsaliyeleri)
  // e-İrsaliye oluşturulmuş kayıtlar. Ekran yalnızca belge başlığını gösterir,
  // kalemler taşınmaz.
  eIrsaliyeListesi() {
    return this.prisma.irsaliye.findMany({
      where: { eIrsaliyeNo: { not: null } },
      orderBy: [{ eIrsaliyeNo: 'desc' }],
      select: {
        id: true,
        irsaliyeNo: true,
        irsaliyeTipi: true,
        irsaliyeTarihi: true,
        kayitYapan: true,
        eIrsaliyeNo: true,
        eIrsaliyeDurum: true,
        ettnNo: true,
        xsltDosyaAdi: true,
        cariHesap: { select: { kod: true, ad: true } },
        depo: { select: { kod: true } },
      },
    })
  }

  async findOne(id: number) {
    const irsaliye = await this.prisma.irsaliye.findUnique({
      where: { id },
      include: {
        cariHesap: true,
        depo: true,
        fasonTipi: true,
        nakliyeci: true,
        kalemler: { include: kalemInclude },
      },
    })
    if (!irsaliye) throw new NotFoundException('İrsaliye bulunamadı')
    const kalemIds = irsaliye.kalemler.map((k) => k.id)
    const bagliGiris = kalemIds.length
      ? await this.prisma.irsaliyeKalem.findMany({
          where: { kaynakKalemId: { in: kalemIds } },
          select: { kaynakKalemId: true, irsaliye: { select: { id: true, irsaliyeNo: true, irsaliyeTipi: true } } },
        })
      : []
    const map = new Map<number, { id: number; irsaliyeNo: string | null; irsaliyeTipi: string }[]>()
    for (const b of bagliGiris) {
      if (b.kaynakKalemId == null) continue
      const arr = map.get(b.kaynakKalemId) ?? []
      if (!arr.some((x) => x.id === b.irsaliye.id)) arr.push(b.irsaliye)
      map.set(b.kaynakKalemId, arr)
    }
    const kalemlerHam = irsaliye.kalemler.map((k) => ({ ...k, bagliGirisIrsaliyeleri: map.get(k.id) ?? [] }))
    const kalemler = await this.kalemlerIlkRenkEkle(kalemlerHam)
    return { ...irsaliye, kalemler }
  }

  /**
   * Tamamlanmış 10-Üretim fişi satırlarını ilgili sipariş kalemine bağlar.
   * Satırın barkodu (takipNo) KK kalemine, oradan KK iş emrine ve sipariş numarasına
   * çözülür. Siparişte o malzemeye düşen TEK sipariş kalemi varsa satır doğrudan
   * siparis_kalem_id ile bağlanır; Kumaş Planlama bu satırı "Ham Stok" sayar.
   * Aday kalemler tedarik_ihtiyac'tan gelir: siparis_kalem.malzeme_id MODEL
   * malzemesidir, kumaş satırını tutmaz.
   * Birden fazla eşleşme varsa miktar, aday kalemlerin açık ihtiyacına oransal
   * stok_tahsis kayıtlarına bölünür (fazla dahil tamamı dağıtılır; maliyet izi korunur).
   * Zaten bağlı ve malzemesi tutan satırlar korunur.
   */
  async sipariseTahsisEt(
    tx: Prisma.TransactionClient,
    irsaliyeId: number,
    varsayilanIsEmriId?: number | null,
  ): Promise<{ baglanan: number; belirsiz: number; dagitilan: number }> {
    const sonuc = { baglanan: 0, belirsiz: 0, dagitilan: 0 }
    const fis = await tx.irsaliye.findUnique({
      where: { id: irsaliyeId },
      select: {
        irsaliyeTipi: true,
        tamamlandi: true,
        kalemler: {
          select: {
            id: true, malzemeId: true, takipNo: true, siparisKalemId: true, bedenId: true,
            olcuBirimi: true, miktar: true, netMetre: true, brutMetre: true, netAgirlik: true, brutAgirlik: true, adet: true,
          },
        },
      },
    })
    if (!fis || fis.irsaliyeTipi !== '10' || !fis.tamamlandi || fis.kalemler.length === 0) return sonuc

    const sayi = (v: unknown) => (v == null ? 0 : Number(v) || 0)
    const yuvarla = (n: number) => Math.round(n * 1e6) / 1e6
    const kalemMiktar = (k: any) => {
      const mt = yuvarla(sayi(k.netMetre) || sayi(k.brutMetre))
      if (mt > 0) return { miktar: mt, birim: 'MT' as const }
      const b = String(k.olcuBirimi ?? '').toLowerCase()
      if (b.includes('adet')) {
        const adet = yuvarla(sayi(k.adet) || sayi(k.miktar))
        return { miktar: adet, birim: 'ADET' as const }
      }
      const kg = yuvarla(sayi(k.netAgirlik) || sayi(k.brutAgirlik) || sayi(k.miktar))
      if (kg > 0) return { miktar: kg, birim: 'KG' as const }
      const adet = yuvarla(sayi(k.adet) || sayi(k.miktar))
      return { miktar: adet, birim: 'ADET' as const }
    }

    // Mevcut bağlar: siparişi de taşınır, satırın malzemesi değişmişse bağ tazelenir.
    const bagliIds = [
      ...new Set(fis.kalemler.map((k) => k.siparisKalemId).filter((v): v is number => v != null)),
    ]
    const baglilar = bagliIds.length
      ? await tx.siparisKalem.findMany({
          where: { id: { in: bagliIds } },
          select: { id: true, siparisId: true },
        })
      : []
    const bagliMap = new Map(baglilar.map((k) => [k.id, k]))

    // Barkod → KK iş emri (aynı barkod birden fazla KK'da olsa en yenisi geçerli).
    // 134 tek satırında barkodlar alt tablodadır; onların da iş emri bağı kurulur.
    const kalemBarkodlari = new Map<number, string[]>()
    for (const k of fis.kalemler as any[]) {
      const liste = (k.barkodDetaylari ?? [])
        .map((b: any) => String(b?.barkod ?? '').trim())
        .filter((b: string) => b !== '')
      if (liste.length > 0) kalemBarkodlari.set(k.id, liste)
    }
    const barkodlar = [
      ...new Set(
        [
          ...fis.kalemler.map((k) => k.takipNo),
          ...[...kalemBarkodlari.values()].flat(),
        ].filter((b): b is string => !!b && b.trim() !== ''),
      ),
    ]
    const kkKalemler = barkodlar.length
      ? await tx.kaliteKontrolKalem.findMany({
          where: { barkod: { in: barkodlar } },
          select: {
            barkod: true,
            isEmriNo: true,
            fis: { select: { isEmriId: true, isEmriNo: true } },
          },
          orderBy: { id: 'desc' },
        })
      : []
    const barkodIsEmri = new Map<string, { id: number | null; no: string | null }>()
    for (const k of kkKalemler) {
      if (!k.barkod || barkodIsEmri.has(k.barkod)) continue
      barkodIsEmri.set(k.barkod, {
        id: k.fis?.isEmriId ?? null,
        // Fiş seviyesinde iş emri yoksa satırdaki iş emri no'su kullanılır.
        no: k.fis?.isEmriNo ?? k.isEmriNo ?? null,
      })
    }

    const siparisNoOnbellek = new Map<string, string | null>()
    const siparisNoBul = async (isEmriId: number | null, isEmriNo: string | null) => {
      const anahtar = isEmriId != null ? `id:${isEmriId}` : isEmriNo ? `no:${isEmriNo}` : ''
      if (!anahtar) return null
      if (siparisNoOnbellek.has(anahtar)) return siparisNoOnbellek.get(anahtar)!
      const ie =
        isEmriId != null
          ? await tx.isEmri.findUnique({ where: { id: isEmriId }, select: { siparisNo: true } })
          : await tx.isEmri.findUnique({ where: { isEmriNo: isEmriNo! }, select: { siparisNo: true } })
      const siparisNo = ie?.siparisNo ?? null
      siparisNoOnbellek.set(anahtar, siparisNo)
      return siparisNo
    }

    const siparisIdOnbellek = new Map<string, number | null>()
    const siparisIdBul = async (siparisNo: string) => {
      if (siparisIdOnbellek.has(siparisNo)) return siparisIdOnbellek.get(siparisNo)!
      const s = await tx.siparis.findUnique({ where: { siparisNo }, select: { id: true } })
      const id = s?.id ?? null
      siparisIdOnbellek.set(siparisNo, id)
      return id
    }

    // Kumaş ihtiyacı sipariş kalemi + malzeme eşleşmesini verir. siparis_kalem.malzeme_id
    // model malzemesi olduğu için oradan aranmaz.
    const kalemOnbellek = new Map<string, number[]>()
    const adayKalemler = async (siparisId: number, malzemeId: number) => {
      const anahtar = `${siparisId}:${malzemeId}`
      const onbellek = kalemOnbellek.get(anahtar)
      if (onbellek) return onbellek
      const rows = await tx.tedarikIhtiyac.findMany({
        where: { siparisId, malzemeId },
        select: { siparisKalemId: true },
      })
      const adaylar = [...new Set(rows.map((r) => r.siparisKalemId))]
      kalemOnbellek.set(anahtar, adaylar)
      return adaylar
    }

    const acikDagitimHedefleri = async (
      siparisId: number,
      malzemeId: number,
      adayKalemIds: number[],
      birim: 'KG' | 'MT' | 'ADET',
    ) => {
      const rows = await tx.tedarikIhtiyac.findMany({
        where: { siparisId, malzemeId, siparisKalemId: { in: adayKalemIds } },
        select: { siparisKalemId: true, netMiktar: true, birim: true, malzemeKod: true, renkId: true },
      })
      const birimUygun = (b: string | null | undefined) => {
        const x = String(b ?? '').toLowerCase()
        if (birim === 'KG') return x.includes('kg')
        if (birim === 'ADET') return x.includes('adet')
        return !x.includes('kg') && !x.includes('adet')
      }
      const secilenRows = rows.some((r) => birimUygun(r.birim)) ? rows.filter((r) => birimUygun(r.birim)) : rows
      // Renk bazında dağıt: planlama tahsisi siparisKalem+malzeme+renkId ile okur.
      const byRenk = new Map<string, { siparisKalemId: number; renkId: number | null; gereken: number }>()
      for (const r of secilenRows) {
        const key = `${r.siparisKalemId}:${r.renkId ?? 0}`
        const g = byRenk.get(key) ?? { siparisKalemId: r.siparisKalemId, renkId: r.renkId ?? null, gereken: 0 }
        g.gereken = yuvarla(g.gereken + sayi(r.netMiktar))
        if (g.renkId == null && r.renkId != null) g.renkId = r.renkId
        byRenk.set(key, g)
      }
      const siparisKalemler = await tx.siparisKalem.findMany({
        where: { id: { in: adayKalemIds } },
        select: { id: true, siparis: { select: { siparisNo: true } }, malzeme: { select: { kod: true } } },
      })
      const skMap = new Map(siparisKalemler.map((s) => [s.id, s]))
      const hedefler: { siparisKalemId: number; siparisNo: string | null; modelKod: string | null; renkId: number | null; gereken: number; acik: number }[] = []
      for (const kalemId of adayKalemIds) {
        for (const [key, g] of byRenk.entries()) {
          if (!key.startsWith(`${kalemId}:`)) continue
          const gereken = yuvarla(g.gereken)
          if (gereken <= 0) continue
          const tahsisAgg = await tx.stokTahsis.aggregate({
            where: { siparisKalemId: kalemId, malzemeId, renkId: g.renkId ?? undefined },
            _sum: { miktar: true },
          })
          const tahsisli = yuvarla(sayi(tahsisAgg._sum.miktar))
          const acik = yuvarla(Math.max(0, gereken - tahsisli))
          const sk = skMap.get(kalemId)
          hedefler.push({ siparisKalemId: kalemId, siparisNo: sk?.siparis?.siparisNo ?? null, modelKod: sk?.malzeme?.kod ?? null, renkId: g.renkId, gereken, acik })
        }
      }
      return hedefler
    }

    for (const k of fis.kalemler) {
      if (k.malzemeId == null) continue

      // Bağlı kalem hâlâ bu malzemenin ihtiyacındaysa dokunulmaz.
      const mevcut = k.siparisKalemId != null ? bagliMap.get(k.siparisKalemId) : null
      if (mevcut && (await adayKalemler(mevcut.siparisId, k.malzemeId)).includes(mevcut.id)) continue

      const kkBarkodu =
        k.takipNo ??
        kalemBarkodlari.get(k.id)?.find((b) => barkodIsEmri.has(b)) ??
        null
      const kkIsEmri = kkBarkodu ? barkodIsEmri.get(kkBarkodu) : undefined
      const siparisNo =
        (await siparisNoBul(kkIsEmri?.id ?? null, kkIsEmri?.no ?? null)) ??
        (await siparisNoBul(varsayilanIsEmriId ?? null, null))
      const siparisId = siparisNo ? await siparisIdBul(siparisNo) : null
      const adaylar = siparisId != null ? await adayKalemler(siparisId, k.malzemeId) : []

      if (adaylar.length === 1) {
        if (k.siparisKalemId !== adaylar[0]) {
          await tx.irsaliyeKalem.update({ where: { id: k.id }, data: { siparisKalemId: adaylar[0] } })
        }
        sonuc.baglanan += 1
      } else if (adaylar.length > 1) {
        // Birden fazla aday: tek siparisKalemId'ye bağlanamaz; miktarı oransal stok_tahsis'e böl.
        if (k.siparisKalemId != null) {
          await tx.irsaliyeKalem.update({ where: { id: k.id }, data: { siparisKalemId: null } })
        }
        const mevcutTahsis = await tx.stokTahsis.count({ where: { irsaliyeKalemId: k.id } })
        if (mevcutTahsis > 0) {
          sonuc.dagitilan += 1
          continue
        }
        const km = kalemMiktar(k)
        const hedefler = await acikDagitimHedefleri(siparisId!, k.malzemeId, adaylar, km.birim)
        const bazToplam = hedefler.reduce((s, h) => s + (h.acik > 0 ? h.acik : h.gereken), 0)
        if (km.miktar > 0 && bazToplam > 0 && hedefler.length > 0) {
          let kalan = km.miktar
          for (let i = 0; i < hedefler.length; i++) {
            const h = hedefler[i]
            const agirlik = h.acik > 0 ? h.acik : h.gereken
            const pay = i === hedefler.length - 1 ? kalan : yuvarla((km.miktar * agirlik) / bazToplam)
            kalan = yuvarla(kalan - pay)
            if (pay <= 0) continue
            await tx.stokTahsis.create({
              data: {
                irsaliyeKalemId: k.id,
                siparisKalemId: h.siparisKalemId,
                malzemeId: k.malzemeId,
                renkId: h.renkId,
                bedenId: k.bedenId ?? null,
                siparisNo: h.siparisNo,
                modelKod: h.modelKod,
                miktar: new Prisma.Decimal(pay),
              },
            })
          }
          sonuc.baglanan += 1
          sonuc.dagitilan += 1
        } else {
          sonuc.belirsiz += 1
        }
      } else if (k.siparisKalemId != null) {
        await tx.irsaliyeKalem.update({ where: { id: k.id }, data: { siparisKalemId: null } })
      }
    }
    return sonuc
  }

  async create(dto: CreateIrsaliyeDto) {
    const data: any = { ...dto }
    // 201'de onay yalnızca yetkili onay uç noktasından verilir; kaydet onayı değiştiremez.
    if (data.irsaliyeTipi === '201') delete data.onaylandi
    delete data.onaylayan
    delete data.onayTarihi
    // Otomatik oluşan stok fişleri taslak kalmasın ( örn. 201'den Mal Alım ).
    if (data.tamamlandi !== true && stokTipiTamamlandi(data.irsaliyeTipi)) data.tamamlandi = true
    dovizAlanlariniIsle(data)
    if (dto.irsaliyeTarihi) data.irsaliyeTarihi = new Date(dto.irsaliyeTarihi)
    if (dto.faturaTarihi) data.faturaTarihi = new Date(dto.faturaTarihi)
    if (dto.sevkTarihi) data.sevkTarihi = new Date(dto.sevkTarihi)
    if (dto.terminTarihi) data.terminTarihi = new Date(dto.terminTarihi)
    if (dto.kayitTarihi) data.kayitTarihi = new Date(dto.kayitTarihi)
    if (dto.guncellemeTarihi) data.guncellemeTarihi = new Date(dto.guncellemeTarihi)
    delete data.kalemler

    return this.prisma.$transaction(async (tx) => {
      const irsaliye = await tx.irsaliye.create({ data })
      const belgeCari = await tx.cariHesap.findUnique({
        where: { id: irsaliye.cariHesapId ?? -1 },
        select: { kod: true },
      })
      const cariKod = belgeCari?.kod ?? null
      const hizmetYon = belgeHizmetYonu(irsaliye.irsaliyeTipi)
      if (dto.kalemler && dto.kalemler.length > 0) {
        for (const k of dto.kalemler) {
          const kalemData = kalemDataHazirla(k)
          const tahsisler = irsaliye.irsaliyeTipi === '134' ? await otomatik134TahsisHazirla(tx, k) : (k as any).tahsisler
          if (irsaliye.irsaliyeTipi === '134' && (!kalemData.siparisKalemId || kalemData.siparisKalemId == null) && Array.isArray(tahsisler) && tahsisler.length === 1) {
            kalemData.siparisKalemId = tahsisler[0].siparisKalemId ?? null
          }
          const kalem = await tx.irsaliyeKalem.create({
            data: { ...kalemData, irsaliyeId: irsaliye.id, uuid: kalemData.uuid ?? randomUUID() } as any,
          })
          await tahsisleriYaz(tx, kalem.id, tahsisler)
          await islemleriYaz(tx, kalem.id, (k as any).prosesler)
          await barkodDetaylariniYaz(tx, kalem.id, (k as any).barkodDetaylari)
          if ((k as any).uretimHareketId != null) {
            await hizmetBelgeBaglantisiniYaz(tx, {
              kalem: k,
              irsaliyeKalemId: kalem.id,
              yon: hizmetYon,
              cariKod,
            })
          }
        }
      }
      const olusan = await tx.irsaliye.findUnique({
        where: { id: irsaliye.id },
        include: {
          cariHesap: true,
          depo: true,
          fasonTipi: true,
          nakliyeci: true,
          kalemler: { include: kalemInclude },
        },
      })
      if (!olusan) return olusan
      const tahsis = await this.sipariseTahsisEt(tx, olusan.id)
      const kalemlerEkli = await this.kalemlerIlkRenkEkle(olusan.kalemler, tx)
      return { ...olusan, kalemler: kalemlerEkli, tahsis }
    })
  }

  async update(id: number, dto: UpdateIrsaliyeDto) {
    const mevcut = await this.findOne(id)
    if (mevcut.faturaId != null) {
      throw new BadRequestException(faturadanOlusanIrsaliyeEngeli(mevcut, 'değiştirilemez'))
    }
    const data: any = { ...dto }
    // 201 onaylı sipariş: satır silme/ekleme ve mikroitar/ölçü değişikliği kapalı,
    // diğer alanlar (fiyat/KDV/iskonto/döviz/açıklama/varyant vb.) düzenlenebilir.
    // Sunucu miktar alanlarını payload'dan düşürerek DB'deki değerleri korur.
    const satirKilitli = mevcut.irsaliyeTipi === '201' && mevcut.onaylandi
    if (satirKilitli && Array.isArray((dto as any).kalemler)) {
      const mevcutKalemler = await this.prisma.irsaliyeKalem.findMany({
        where: { irsaliyeId: id },
        select: { id: true, uuid: true },
      })
      const mevcutUuid = new Set(
        mevcutKalemler.map((k) => k.uuid).filter((x): x is string => Boolean(x)),
      )
      const gelenKalemler = (dto as any).kalemler as any[]
      const gelenUuidler = gelenKalemler.map((k) => (k?.uuid as string | null) ?? null)
      const uyumsuz =
        mevcutKalemler.length !== mevcutUuid.size ||
        gelenKalemler.length !== mevcutUuid.size ||
        gelenUuidler.some((u) => !u || !mevcutUuid.has(u)) ||
        new Set(gelenUuidler).size !== gelenUuidler.length
      if (uyumsuz) {
        throw new BadRequestException(
          'Onaylı siparişte satır eklenemez/silinemez. Miktar dışı alanları düzenleyebilirsiniz.',
        )
      }
    }
    const MIKTAR_KORUNAN_FIELDS = [
      'brutAgirlik',
      'netAgirlik',
      'brutMetre',
      'netMetre',
      'adet',
      'miktar',
      'olcuBirimi',
      'fire',
    ] as const
    // 201'de kaydet, onay bilgisini (ve onaylayan/tarihi) ezmez.
    if (mevcut.irsaliyeTipi === '201') delete data.onaylandi
    delete data.onaylayan
    delete data.onayTarihi
    if (dto.irsaliyeTarihi) data.irsaliyeTarihi = new Date(dto.irsaliyeTarihi)
    if (dto.faturaTarihi) data.faturaTarihi = new Date(dto.faturaTarihi)
    if (dto.sevkTarihi) data.sevkTarihi = new Date(dto.sevkTarihi)
    if (dto.terminTarihi) data.terminTarihi = new Date(dto.terminTarihi)
    if (dto.kayitTarihi) data.kayitTarihi = new Date(dto.kayitTarihi)
    if (dto.guncellemeTarihi) data.guncellemeTarihi = new Date(dto.guncellemeTarihi)
    dovizAlanlariniIsle(data, mevcut)
    const kalemler = (dto as any).kalemler
    delete data.kalemler

    const cariHesapId = data.cariHesapId
    const depoId = data.depoId
    const fasonTipiId = data.fasonTipiId
    delete data.cariHesapId
    delete data.depoId
    delete data.fasonTipiId

    data.cariHesap = cariHesapId ? { connect: { id: cariHesapId } } : { disconnect: true }
    data.depo = depoId ? { connect: { id: depoId } } : { disconnect: true }
    data.fasonTipi = fasonTipiId ? { connect: { id: fasonTipiId } } : { disconnect: true }
    // Nakliyeci yalnızca gönderildiğinde dokunulur; alanı taşımayan kısmi
    // güncellemeler mevcut bağı koparmasın.
    if ('nakliyeciId' in dto) {
      data.nakliyeci = dto.nakliyeciId ? { connect: { id: dto.nakliyeciId } } : { disconnect: true }
      delete data.nakliyeciId
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.irsaliye.update({ where: { id }, data })
      const guncelCari = await tx.irsaliye.findUnique({
        where: { id },
        select: { cariHesap: { select: { kod: true } } },
      })
      const cariKod = guncelCari?.cariHesap?.kod ?? null
      const hizmetYon = belgeHizmetYonu(mevcut.irsaliyeTipi)
      if (Array.isArray(kalemler)) {
        // Kalemler YERİNDE güncellenir (id korunur). Eski davranış (delete + yeniden
        // create) kalem id'lerini her kayıtta değiştiriyordu → fatura_kalem ve
        // kalite_kontrol_kalem gibi FK'lar bozuluyordu. Eşleştirme uuid üzerinden.
        const eskiler = await tx.irsaliyeKalem.findMany({
          where: { irsaliyeId: id },
          select: {
            id: true,
            uuid: true,
            uretimHareketBelgeleri: { select: { id: true, uretimHareketId: true, miktar: true } },
          },
        })
        const eskiByUuid = new Map<
          string,
          { id: number; uuid: string | null; uretimHareketBelgeleri: { id: number; uretimHareketId: number; miktar: number }[] }
        >()
        for (const e of eskiler) if (e.uuid) eskiByUuid.set(e.uuid, e)

        const korunanKalemIds: number[] = []
        for (const k of kalemler) {
          const uuid = (k as any).uuid ?? null
          const eski = uuid ? eskiByUuid.get(uuid) : null
          const kalemData = kalemDataHazirla(k)
          if (satirKilitli) {
            for (const f of MIKTAR_KORUNAN_FIELDS) delete kalemData[f]
          }
          const tahsisler = mevcut.irsaliyeTipi === '134' ? await otomatik134TahsisHazirla(tx, k) : (k as any).tahsisler
          if (mevcut.irsaliyeTipi === '134' && (!kalemData.siparisKalemId || kalemData.siparisKalemId == null) && Array.isArray(tahsisler) && tahsisler.length === 1) {
            kalemData.siparisKalemId = tahsisler[0].siparisKalemId ?? null
          }
          if (eski) {
            await tx.irsaliyeKalem.update({
              where: { id: eski.id },
              data: { ...kalemData, irsaliyeId: id, uuid: eski.uuid } as any,
            })
            await tx.irsaliyeKalemTahsis.deleteMany({ where: { irsaliyeKalemId: eski.id } })
            await tx.irsaliyeKalemIslem.deleteMany({ where: { irsaliyeKalemId: eski.id } })
            await tahsisleriYaz(tx, eski.id, tahsisler)
            await islemleriYaz(tx, eski.id, (k as any).prosesler)
            await barkodDetaylariniYaz(tx, eski.id, (k as any).barkodDetaylari)
            if ((k as any).uretimHareketId !== undefined || eski.uretimHareketBelgeleri.length > 0) {
              await hizmetBelgeBaglantisiniYaz(tx, {
                kalem: k,
                mevcutBelgeler: eski.uretimHareketBelgeleri,
                irsaliyeKalemId: eski.id,
                yon: hizmetYon,
                cariKod,
              })
            }
            korunanKalemIds.push(eski.id)
          } else {
            const kalem = await tx.irsaliyeKalem.create({
              data: { ...kalemData, irsaliyeId: id, uuid: kalemData.uuid ?? randomUUID() } as any,
            })
            await tahsisleriYaz(tx, kalem.id, tahsisler)
            await islemleriYaz(tx, kalem.id, (k as any).prosesler)
            await barkodDetaylariniYaz(tx, kalem.id, (k as any).barkodDetaylari)
            if ((k as any).uretimHareketId != null) {
              await hizmetBelgeBaglantisiniYaz(tx, {
                kalem: k,
                irsaliyeKalemId: kalem.id,
                yon: hizmetYon,
                cariKod,
              })
            }
            korunanKalemIds.push(kalem.id)
          }
        }

        // Payload'da olmayan kalemler silinir. Silinen kalem KK'ya veya faturaya
        // bağlıysa engellenir (FK ihlali yerine okunabilir uyarı).
        const silinecekler = eskiler.filter((e) => !korunanKalemIds.includes(e.id))
        if (silinecekler.length > 0) {
          const silinecekIdler = silinecekler.map((e) => e.id)
          const bagliKK = await tx.kaliteKontrolKalem.findMany({
            where: { irsaliyeKalemId: { in: silinecekIdler } },
            select: { id: true, barkod: true, fis: { select: { fisNo: true } } },
          })
          if (bagliKK.length > 0) {
            const fisNolar = [...new Set(bagliKK.map((b) => b.fis.fisNo))].join(', ')
            throw new BadRequestException(
              `Bu kalemler kalite kontrol girişlerine bağlı (KK Fiş No: ${fisNolar}). ` +
                'Önce kalite kontrol kaydını silin.',
            )
          }
          const bagliFatura = await tx.faturaKalem.findMany({
            where: { irsaliyeKalemId: { in: silinecekIdler } },
            select: { fatura: { select: { faturaNo: true } } },
          })
          if (bagliFatura.length > 0) {
            const faturaNolar = [...new Set(bagliFatura.map((b) => b.fatura.faturaNo))].join(', ')
            throw new BadRequestException(
              `Bu kalemler faturaya bağlı (Fatura No: ${faturaNolar}). ` +
                'Önce faturayı silin veya irsaliye bağlantısını kaldırın.',
            )
          }
          const turetilmis = await turetilmisKalemler(tx, silinecekIdler)
          if (turetilmis.length > 0) {
            throw new BadRequestException(
              `Bu kalemlerden türetilmiş irsaliye var (${turetilmisEtiket(turetilmis)}). ` +
                'Önce bağlı irsaliyeyi silin veya bu kalemleri koruyun.',
            )
          }
          await tx.uretimHareketBelge.deleteMany({ where: { irsaliyeKalemId: { in: silinecekIdler } } })
          await tx.irsaliyeKalemTahsis.deleteMany({ where: { irsaliyeKalemId: { in: silinecekIdler } } })
          await tx.irsaliyeKalemIslem.deleteMany({ where: { irsaliyeKalemId: { in: silinecekIdler } } })
          await tx.irsaliyeKalem.deleteMany({ where: { id: { in: silinecekIdler } } })
        }
      }
      const guncel = await tx.irsaliye.findUnique({
        where: { id },
        include: {
          cariHesap: true,
          depo: true,
          fasonTipi: true,
          nakliyeci: true,
          kalemler: { include: kalemInclude },
        },
      })
      if (!guncel) return guncel
      const tahsis = await this.sipariseTahsisEt(tx, guncel.id)
      const kalemlerEkli = await this.kalemlerIlkRenkEkle(guncel.kalemler, tx)
      return { ...guncel, kalemler: kalemlerEkli, tahsis }
    })
  }

  async setOnay(id: number, onaylandi: boolean, kullanici?: { kod?: string | null; ad?: string | null }) {
    const fis = await this.findOne(id)
    if (fis.irsaliyeTipi !== '201') throw new BadRequestException('Yalnızca 201-Satın Alma Siparişi onaylanabilir')
    const onaylayan = onaylandi
      ? [kullanici?.kod, kullanici?.ad].filter(Boolean).join(' - ') || null
      : null
    return this.prisma.irsaliye.update({
      where: { id },
      data: {
        onaylandi,
        onaylayan,
        onayTarihi: onaylandi ? new Date() : null,
        // Onay kalkınca Teslim Alındı da düşer (Onaysız'a döner).
        tamamlandi: onaylandi ? fis.tamamlandi : false,
        guncellemeTarihi: new Date(),
      },
    })
  }

  async setTamamlandi(id: number, tamamlandi: boolean) {
    const fis = await this.findOne(id)
    if (fis.irsaliyeTipi !== '201') throw new BadRequestException('Yalnızca 201-Satın Alma Siparişi tamamlandı olarak işaretlenebilir')
    if (tamamlandi && !fis.onaylandi) throw new BadRequestException('Onaysız sipariş tamamlandı olarak işaretlenemez')
    return this.prisma.irsaliye.update({
      where: { id },
      data: { tamamlandi, guncellemeTarihi: new Date() },
    })
  }

  async kaynakSiparisler(id: number) {
    const fis = await this.findOne(id)
    const kaynakKalemIds = fis.kalemler.map((k) => k.kaynakKalemId).filter((v): v is number => v != null)
    if (kaynakKalemIds.length === 0) return []
    const kaynakKalemler = await this.prisma.irsaliyeKalem.findMany({
      where: { id: { in: kaynakKalemIds } },
      select: { irsaliye: { select: { id: true, irsaliyeNo: true, irsaliyeTipi: true, tamamlandi: true } } },
    })
    const map = new Map<number, { id: number; irsaliyeNo: string | null; irsaliyeTipi: string; tamamlandi: boolean }>()
    for (const k of kaynakKalemler) {
      if (k.irsaliye.irsaliyeTipi === '201') map.set(k.irsaliye.id, k.irsaliye)
    }
    return [...map.values()]
  }

  // Onaylı 201'ler yalnız "Onaylı Sil" izni olan rollerce silinebilir (ekran.satinalma.satinalma-siparis.onayliSil).
  async remove(id: number, onayliSilIzni = false) {
    const fis = await this.findOne(id)
    if (fis.faturaId != null) {
      throw new BadRequestException(faturadanOlusanIrsaliyeEngeli(fis, 'silinemez'))
    }
    if (fis.irsaliyeTipi === '201' && fis.onaylandi && !onayliSilIzni) {
      throw new ForbiddenException('Onaylı satın alma siparişini yalnızca "Onaylı Sil" yetkisi olan roller silebilir.')
    }
    return this.prisma.$transaction(async (tx) => {
      // Bu fişten türetilmiş irsaliyeler varsa silme engellenir (kaynak_kalem_id boşa düşmesin).
      const turetilmis = await turetilmisKalemler(tx, fis.kalemler.map((k) => k.id))
      if (turetilmis.length > 0) {
        throw new BadRequestException(
          `Bu fişten türetilmiş irsaliye var (${turetilmisEtiket(turetilmis)}). ` +
            'Önce bağlı irsaliyeyi silin.',
        )
      }
      // Kalite kontrol girişine bağlı kalemler varsa silme engellenir (uyarı).
      const bagliKK = await tx.kaliteKontrolKalem.findMany({
        where: { irsaliyeKalem: { irsaliyeId: id } },
        select: { id: true, barkod: true, fis: { select: { fisNo: true } } },
      })
      if (bagliKK.length > 0) {
        const fisNolar = [...new Set(bagliKK.map((b) => b.fis.fisNo))].join(', ')
        throw new BadRequestException(
          `Bu fiş kalite kontrol girişlerine bağlı (KK Fiş No: ${fisNolar}). ` +
            'Önce kalite kontrol kaydını silin.',
        )
      }
      // İrsaliyeden üretilen faturalar (fatura_kalem.irsaliye_kalem_id) silmeyi engeller.
      const bagliFatura = await tx.faturaKalem.findMany({
        where: { irsaliyeKalem: { irsaliyeId: id } },
        select: { fatura: { select: { faturaNo: true } } },
      })
      if (bagliFatura.length > 0) {
        const faturaNolar = [...new Set(bagliFatura.map((b) => b.fatura.faturaNo))].join(', ')
        throw new BadRequestException(
          `Bu fiş faturaya bağlı (Fatura No: ${faturaNolar}). ` +
            'Önce faturayı silin veya irsaliye bağlantısını kaldırın.',
        )
      }
      const kalemIds = fis.kalemler.map((k) => k.id)
      if (kalemIds.length > 0) {
        await tx.uretimHareketBelge.deleteMany({ where: { irsaliyeKalemId: { in: kalemIds } } })
      }
      await tx.irsaliyeKalem.deleteMany({ where: { irsaliyeId: id } })
      return tx.irsaliye.delete({ where: { id } })
    })
  }

  findKalemler(irsaliyeId: number) {
    return this.prisma.irsaliyeKalem.findMany({
      where: { irsaliyeId },
      include: { malzeme: true },
    })
  }

  async createKalem(dto: CreateIrsaliyeKalemDto) {
    return this.prisma.$transaction(async (tx) => {
      let fis: any = null
      if (dto.irsaliyeId) {
        fis = await tx.irsaliye.findUnique({
          where: { id: dto.irsaliyeId },
          select: {
            irsaliyeTipi: true,
            onaylandi: true,
            faturaId: true,
            faturaNo: true,
            cariHesap: { select: { kod: true } },
          },
        })
        if (fis?.faturaId != null) {
          throw new BadRequestException(faturadanOlusanIrsaliyeEngeli(fis, 'değiştirilemez'))
        }
        if (fis?.irsaliyeTipi === '201' && fis.onaylandi) {
          throw new BadRequestException('Onaylı siparişin satırları değiştirilemez. Önce onayı kaldırın.')
        }
      }
      const kalem = await tx.irsaliyeKalem.create({ data: kalemDataHazirla(dto) as any })
      await islemleriYaz(tx, kalem.id, (dto as any).prosesler)
      await barkodDetaylariniYaz(tx, kalem.id, (dto as any).barkodDetaylari)
      if (dto.uretimHareketId != null && fis) {
        await hizmetBelgeBaglantisiniYaz(tx, {
          kalem: dto,
          irsaliyeKalemId: kalem.id,
          yon: belgeHizmetYonu(fis.irsaliyeTipi),
          cariKod: fis.cariHesap?.kod ?? null,
        })
      }
      return kalem
    })
  }

  async updateKalem(id: number, dto: CreateIrsaliyeKalemDto) {
    return this.prisma.$transaction(async (tx) => {
      const mevcut = await tx.irsaliyeKalem.findUnique({
        where: { id },
        select: {
          irsaliye: {
            select: {
              irsaliyeTipi: true,
              onaylandi: true,
              faturaId: true,
              faturaNo: true,
              cariHesap: { select: { kod: true } },
            },
          },
          uretimHareketBelgeleri: { select: { id: true, uretimHareketId: true, miktar: true } },
        },
      })
      if (mevcut?.irsaliye?.faturaId != null) {
        throw new BadRequestException(faturadanOlusanIrsaliyeEngeli(mevcut.irsaliye, 'değiştirilemez'))
      }
      if (mevcut?.irsaliye?.irsaliyeTipi === '201' && mevcut.irsaliye.onaylandi) {
        throw new BadRequestException('Onaylı siparişin satırları değiştirilemez. Önce onayı kaldırın.')
      }
      const kalem = await tx.irsaliyeKalem.update({ where: { id }, data: kalemDataHazirla(dto) as any })
      if (Array.isArray((dto as any).prosesler)) {
        await tx.irsaliyeKalemIslem.deleteMany({ where: { irsaliyeKalemId: id } })
        await islemleriYaz(tx, id, (dto as any).prosesler)
      }
      await barkodDetaylariniYaz(tx, id, (dto as any).barkodDetaylari)
      if (dto.uretimHareketId !== undefined || (mevcut?.uretimHareketBelgeleri.length ?? 0) > 0) {
        await hizmetBelgeBaglantisiniYaz(tx, {
          kalem: dto,
          mevcutBelgeler: mevcut?.uretimHareketBelgeleri,
          irsaliyeKalemId: id,
          yon: belgeHizmetYonu(mevcut?.irsaliye.irsaliyeTipi),
          cariKod: mevcut?.irsaliye.cariHesap?.kod ?? null,
        })
      }
      return kalem
    })
  }

  async removeKalem(id: number) {
    return this.prisma.$transaction(async (tx) => {
      const mevcut = await tx.irsaliyeKalem.findUnique({
        where: { id },
        select: {
          irsaliye: { select: { irsaliyeTipi: true, onaylandi: true, faturaId: true, faturaNo: true } },
        },
      })
      if (mevcut?.irsaliye?.faturaId != null) {
        throw new BadRequestException(faturadanOlusanIrsaliyeEngeli(mevcut.irsaliye, 'değiştirilemez'))
      }
      if (mevcut?.irsaliye?.irsaliyeTipi === '201' && mevcut.irsaliye.onaylandi) {
        throw new BadRequestException('Onaylı siparişin satırları değiştirilemez. Önce onayı kaldırın.')
      }
      const turetilmis = await turetilmisKalemler(tx, [id])
      if (turetilmis.length > 0) {
        throw new BadRequestException(
          `Bu kalemden türetilmiş irsaliye var (${turetilmisEtiket(turetilmis)}). ` +
            'Önce bağlı irsaliyeyi silin.',
        )
      }
      const bagliKK = await tx.kaliteKontrolKalem.findMany({
        where: { irsaliyeKalemId: id },
        select: { fis: { select: { fisNo: true } } },
      })
      if (bagliKK.length > 0) {
        const fisNolar = [...new Set(bagliKK.map((b) => b.fis.fisNo))].join(', ')
        throw new BadRequestException(
          `Bu kalem kalite kontrol girişlerine bağlı (KK Fiş No: ${fisNolar}). ` +
            'Önce kalite kontrol kaydını silin.',
        )
      }
      const bagliFatura = await tx.faturaKalem.findMany({
        where: { irsaliyeKalemId: id },
        select: { fatura: { select: { faturaNo: true } } },
      })
      if (bagliFatura.length > 0) {
        const faturaNolar = [...new Set(bagliFatura.map((b) => b.fatura.faturaNo))].join(', ')
        throw new BadRequestException(
          `Bu kalem faturaya bağlı (Fatura No: ${faturaNolar}). ` +
            'Önce faturayı silin veya irsaliye bağlantısını kaldırın.',
        )
      }
      await tx.uretimHareketBelge.deleteMany({ where: { irsaliyeKalemId: id } })
      return tx.irsaliyeKalem.delete({ where: { id } })
    })
  }
}
