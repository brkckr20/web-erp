import { BadRequestException } from '@nestjs/common'
import { Prisma } from '@prisma/client'

export type HizmetYon = 'gidis' | 'gelis'

export function normKod(v?: string | null): string {
  return (v ?? '').trim().toLocaleUpperCase('tr-TR')
}

export function kdvOraniCoz(kdvGenel?: string | null): number {
  const raw = String(kdvGenel ?? '').replace('%', '').replace(',', '.').trim()
  const n = Number(raw)
  return Number.isFinite(n) ? n : 0
}

export async function hizmetIslemMap(tx: Prisma.TransactionClient) {
  const islemler = await tx.islem.findMany({
    where: { hizmetMalzemeId: { not: null } },
    select: {
      id: true,
      kod: true,
      ad: true,
      tip: true,
      hizmetMalzemeId: true,
      hizmetMalzeme: { select: { id: true, kod: true, ad: true, kdvGenel: true, kdvDahil: true } },
    },
    orderBy: [{ tip: 'asc' }, { id: 'asc' }],
  })
  const map = new Map<string, (typeof islemler)[number]>()
  for (const i of islemler) {
    const key = normKod(i.kod)
    if (!map.has(key)) map.set(key, i)
  }
  return map
}

export function hizmetKalemMiktar(k: any): number {
  return Math.trunc(Number(k?.adet) || Number(k?.miktar) || 0)
}

export function belgeHizmetYonu(irsaliyeTipi?: string | null, yon?: HizmetYon | null): HizmetYon | null {
  if (yon) return yon
  if (irsaliyeTipi === '134') return 'gidis'
  if (irsaliyeTipi === '11') return 'gelis'
  return null
}

// Kalem satırındaki geçici `uretimHareketId` alanına göre bağlantıyı yazar/temizler.
// - undefined: alan gönderilmemiş → mevcut bağ korunur (miktar değiştiyse güncellenir)
// - null: bağlantı kaldırılır
// - sayı: bağlantı (yeniden) yazılır; kalan kontrolü yapılır
export async function hizmetBelgeBaglantisiniYaz(
  tx: Prisma.TransactionClient,
  params: {
    kalem: any
    mevcutBelgeler?: { id: number; uretimHareketId: number; miktar: number }[]
    irsaliyeKalemId?: number | null
    faturaKalemId?: number | null
    yon?: HizmetYon | null
    cariKod?: string | null
    islemMap?: Map<string, any>
  },
) {
  const { irsaliyeKalemId = null, faturaKalemId = null } = params
  const hedefWhere =
    irsaliyeKalemId != null ? { irsaliyeKalemId } : faturaKalemId != null ? { faturaKalemId } : null
  if (!hedefWhere) return

  const belgeler =
    params.mevcutBelgeler ??
    (await tx.uretimHareketBelge.findMany({
      where: hedefWhere,
      select: { id: true, uretimHareketId: true, miktar: true },
    }))
  const rawId = params.kalem?.uretimHareketId

  if (rawId === undefined) {
    if (belgeler.length === 0) return
    const miktar = hizmetKalemMiktar(params.kalem)
    if (!(miktar > 0)) return
    const ilk = belgeler[0]
    const toplamMevcut = belgeler.reduce((s, b) => s + (Number(b.miktar) || 0), 0)
    if (toplamMevcut === miktar && belgeler.length === 1) return
    await hizmetBaglantiDogrula(tx, {
      uretimHareketId: ilk.uretimHareketId,
      miktar,
      yon: params.yon,
      cariKod: params.cariKod,
      haricIrsaliyeKalemId: irsaliyeKalemId,
      haricFaturaKalemId: faturaKalemId,
      islemMap: params.islemMap,
    })
    await tx.uretimHareketBelge.deleteMany({ where: hedefWhere })
    await tx.uretimHareketBelge.create({
      data: { uretimHareketId: ilk.uretimHareketId, miktar, ...hedefWhere },
    })
    return
  }

  if (rawId == null) {
    if (belgeler.length > 0) await tx.uretimHareketBelge.deleteMany({ where: hedefWhere })
    return
  }

  const uretimHareketId = Number(rawId)
  if (!Number.isFinite(uretimHareketId) || uretimHareketId <= 0) {
    throw new BadRequestException('Geçersiz üretim hareketi bağlantısı')
  }
  if (String(params.kalem?.tip ?? '') !== 'Hizmet') {
    throw new BadRequestException('Üretim hareketi bağlantısı yalnızca Hizmet tipindeki satırda kullanılabilir')
  }
  const miktar = hizmetKalemMiktar(params.kalem)
  await hizmetBaglantiDogrula(tx, {
    uretimHareketId,
    miktar,
    yon: params.yon,
    cariKod: params.cariKod,
    haricIrsaliyeKalemId: irsaliyeKalemId,
    haricFaturaKalemId: faturaKalemId,
    islemMap: params.islemMap,
  })
  await tx.uretimHareketBelge.deleteMany({ where: hedefWhere })
  await tx.uretimHareketBelge.create({
    data: { uretimHareketId, miktar, ...hedefWhere },
  })
}

export async function hizmetBaglantiDogrula(
  tx: Prisma.TransactionClient,
  params: {
    uretimHareketId: number
    miktar: number
    yon?: HizmetYon | null
    cariKod?: string | null
    haricIrsaliyeKalemId?: number | null
    haricFaturaKalemId?: number | null
    islemMap?: Map<string, any>
  },
) {
  const { uretimHareketId } = params
  const miktar = Math.trunc(Number(params.miktar) || 0)
  if (!(miktar > 0)) throw new BadRequestException('Hizmet sevki için miktar 0 olamaz')
  const hareket = await tx.uretimHareket.findUnique({ where: { id: uretimHareketId } })
  if (!hareket) throw new BadRequestException(`Üretim hareketi bulunamadı: ${uretimHareketId}`)
  if (params.yon && hareket.yon !== params.yon) {
    throw new BadRequestException(
      `Üretim hareketi yönü belgeyle uyumsuz (hareket: ${hareket.yon}, beklenen: ${params.yon})`,
    )
  }
  const islemMap = params.islemMap ?? (await hizmetIslemMap(tx))
  if (!islemMap.has(normKod(hareket.islemKod))) {
    throw new BadRequestException(
      `${hareket.islemKod} işlemi hizmet operasyonu değil (İşlem Kartları'nda Alınan Hizmet Kartı tanımlı değil)`,
    )
  }
  if (params.cariKod && normKod(hareket.cariKod) !== normKod(params.cariKod)) {
    throw new BadRequestException(
      `Üretim hareketi carisi belge carisiyle uyuşmuyor (${hareket.cariKod ?? '-'} / ${params.cariKod})`,
    )
  }
  const belgeler = await tx.uretimHareketBelge.findMany({
    where: { uretimHareketId },
    select: { miktar: true, irsaliyeKalemId: true, faturaKalemId: true },
  })
  const bagli = belgeler
    .filter(
      (b) =>
        !(params.haricIrsaliyeKalemId != null && b.irsaliyeKalemId === params.haricIrsaliyeKalemId) &&
        !(params.haricFaturaKalemId != null && b.faturaKalemId === params.haricFaturaKalemId),
    )
    .reduce((s, b) => s + (Number(b.miktar) || 0), 0)
  const kalan = Math.max(0, hareket.miktar - bagli)
  if (miktar > kalan) {
    throw new BadRequestException(
      `${hareket.siparisNo} / ${hareket.modelKod} / ${hareket.renkAd} / ${hareket.beden} — ${hareket.islemAd} için kalan ${kalan} adet; istenen ${miktar} adet`,
    )
  }
  return { hareket, kalan }
}

// Bir sipariş kaleminin "ilk rengi": sipariş renk satırları sıra ile gelir
// (SiparisRenk.sira asc); ilk rengin ilk kumaş grubundaki renk. KesimKarti ve
// UretimHareketGirisi'ndeki normalizeSiparis konvansiyonuyla birebir aynıdır.
// Anahtar: `${siparisNo}||${modelKod}`. Kod yoksa kumaş grubu kodu, o da yoksa boş.
export async function siparisIlkRenkHaritasi(
  client: Prisma.TransactionClient,
  siparisNolar: (string | null | undefined)[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  const nolar = [...new Set(siparisNolar.filter((s): s is string => !!s))]
  if (nolar.length === 0) return map
  const siparisler = await client.siparis.findMany({
    where: { siparisNo: { in: nolar } },
    select: {
      siparisNo: true,
      kalemler: {
        orderBy: { sira: 'asc' },
        select: {
          malzeme: { select: { kod: true } },
          renkler: {
            orderBy: { sira: 'asc' },
            select: {
              kumasGruplari: {
                select: { renk: { select: { kod: true, ad: true } }, kumasGrup: { select: { kod: true } } },
              },
            },
          },
        },
      },
    },
  })
  for (const s of siparisler) {
    for (const k of s.kalemler) {
      const modelKod = k.malzeme?.kod
      if (!modelKod) continue
      const ilkGrup = k.renkler[0]?.kumasGruplari[0]
      const renkKod = ilkGrup?.renk?.kod ?? ilkGrup?.kumasGrup?.kod ?? ''
      const renkAd = ilkGrup?.renk?.ad ?? ''
      const deger = renkKod ? `${renkKod} - ${renkAd}`.replace(/ - $/, '') : renkAd
      map.set(`${s.siparisNo}||${modelKod}`, deger)
    }
  }
  return map
}
