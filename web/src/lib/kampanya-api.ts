'use client'

// Kampanya tanımları — UI fazı. Depolama şimdilik tarayıcıda (localStorage);
// backend `/kampanya` endpoint'leri kurgulandığında bu modül HTTP istemcisine döner.
//decimal standardı notu: DB'de yuzdeOrani/iskonto Decimal(18,4), tutarlar Decimal(18,2) olarak tutulacak.

export type KampanyaTipi = 'yuzde' | 'tutar' | 'xAlYOde'

export const KAMPANYA_TIP_AD: Record<KampanyaTipi, string> = {
  yuzde: 'Yüzde İndirim',
  tutar: 'Sepet Tutar İndirimi',
  xAlYOde: 'Al / Öde',
}

export interface Kampanya {
  id: number
  kod: string
  ad: string
  tip: KampanyaTipi
  yuzdeOrani: number | null
  indirimTutari: number | null
  alimAdedi: number | null
  odemeAdedi: number | null
  minSepetTutari: number | null
  baslangic: string | null
  bitis: string | null
  sira: number
  aktif: boolean
  aciklama: string | null
  kampanyaGruplari: string[]
}

export interface KampanyaKayit {
  ad: string
  tip: KampanyaTipi
  yuzdeOrani?: number | null
  indirimTutari?: number | null
  alimAdedi?: number | null
  odemeAdedi?: number | null
  minSepetTutari?: number | null
  baslangic?: string | null
  bitis?: string | null
  sira?: number
  aktif?: boolean
  aciklama?: string | null
  kampanyaGruplari?: string[]
}

const DEPANAHTAR = 'demo.kampanya-tanimlari'

const toKod = (n: number) => `KMP${String(n).padStart(8, '0')}`

function ornekKampanyalar(): Kampanya[] {
  return [
    {
      id: 1,
      kod: toKod(1),
      ad: '%10 Sepet indirimi',
      tip: 'yuzde',
      yuzdeOrani: 10,
      indirimTutari: null,
      alimAdedi: null,
      odemeAdedi: null,
      minSepetTutari: null,
      baslangic: null,
      bitis: null,
      sira: 1,
      aktif: true,
      aciklama: 'Tüm ürünlerde %10 (demo kayıt)',
      kampanyaGruplari: [],
    },
    {
      id: 2,
      kod: toKod(2),
      ad: '3 Al 2 Öde',
      tip: 'xAlYOde',
      yuzdeOrani: null,
      indirimTutari: null,
      alimAdedi: 3,
      odemeAdedi: 2,
      minSepetTutari: null,
      baslangic: null,
      bitis: null,
      sira: 2,
      aktif: true,
      aciklama: 'Kapsamdaki üründen 3 alan 2 öder (demo kayıt)',
      kampanyaGruplari: [],
    },
  ]
}

function oku(): Kampanya[] {
  if (typeof window === 'undefined') return []
  try {
    const ham = window.localStorage.getItem(DEPANAHTAR)
    if (ham) return JSON.parse(ham) as Kampanya[]
  } catch {
    // bozuk kayıt → yeniden kur
  }
  const ornekler = ornekKampanyalar()
  yaz(ornekler)
  return ornekler
}

function yaz(liste: Kampanya[]) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(DEPANAHTAR, JSON.stringify(liste))
}

const ertele = <T,>(deger: T) => new Promise<T>((r) => setTimeout(() => r(deger), 80))

export const kampanyaApi = {
  list: (): Promise<Kampanya[]> => ertele(oku()),

  kaydet: (dto: KampanyaKayit, id?: number): Promise<Kampanya> => {
    const liste = oku()
    if (id) {
      const mevcut = liste.find((k) => k.id === id)
      if (!mevcut) throw new Error('Kampanya bulunamadı')
      Object.assign(mevcut, dto)
      yaz(liste)
      return ertele(mevcut)
    }
    const yeni: Kampanya = {
      id: Math.max(0, ...liste.map((k) => k.id)) + 1,
      kod: toKod(Math.max(0, ...liste.map((k) => k.id)) + 1),
      ad: dto.ad,
      tip: dto.tip,
      yuzdeOrani: dto.yuzdeOrani ?? null,
      indirimTutari: dto.indirimTutari ?? null,
      alimAdedi: dto.alimAdedi ?? null,
      odemeAdedi: dto.odemeAdedi ?? null,
      minSepetTutari: dto.minSepetTutari ?? null,
      baslangic: dto.baslangic ?? null,
      bitis: dto.bitis ?? null,
      sira: dto.sira ?? 0,
      aktif: dto.aktif ?? true,
      aciklama: dto.aciklama ?? null,
      kampanyaGruplari: dto.kampanyaGruplari ?? [],
    }
    liste.push(yeni)
    yaz(liste)
    return ertele(yeni)
  },

  sil: (id: number): Promise<{ ok: boolean; mesaj: string }> => {
    const liste = oku()
    const t = liste.find((k) => k.id === id)
    if (!t) throw new Error('Kampanya bulunamadı')
    yaz(liste.filter((k) => k.id !== id))
    return ertele({ ok: true, mesaj: `"${t.ad}" silindi` })
  },
}

// ---------------------------------------------------------------------------
// POS ön izleme motoru (UI). Nihai kaynak sunucu olacak; kural: aktif + tarihli
// kampanyalar öncelik (sıra) ile ÜST ÜSTE uygulanır (ör. önce %20, kalan fiyat
// üzerinden 3 Al 2 Öde en düşük fiyatlı birime).
// ---------------------------------------------------------------------------

export interface KampanyaSepetSatiri {
  key: string
  malzemeId: number
  kod?: string
  ad?: string
  kampanyaGrubu?: string | null
  miktar: number
  birimFiyat: number
}

export interface KampanyaUygulananSatir {
  key: string
  tutar: number
}

export interface KampanyaUygulama {
  kampanyaId: number
  kampanyaKod: string
  kampanyaAd: string
  tip: KampanyaTipi
  toplamIndirim: number
  satirlar: KampanyaUygulananSatir[]
}

export interface KampanyaIzlemeUrun {
  key: string
  kod: string
  ad: string
  adet: number
  indirim: number
}

export interface KampanyaIzleme {
  kampanyaId: number
  kampanyaKod: string
  kampanyaAd: string
  tip: KampanyaTipi
  uygulandi: boolean
  toplamIndirim: number
  urunler: KampanyaIzlemeUrun[]
  // X Al Y Öde için kapsam içindeki birim ilerlemesi
  ilerleme: { okunan: number; grup: number; kalan: number; tamamlananGrup: number } | null
  // Sepet tutarı tipi için eşik durumu
  esik: { tutar: number; min: number; asildi: boolean } | null
}

export interface KampanyaHesapSonucu {
  toplamIndirim: number
  uygulamalar: KampanyaUygulama[]
  izlemeler: KampanyaIzleme[]
}

const para2 = (n: number) => Math.round(n * 100) / 100

export function kampanyaGecerliMi(k: Kampanya, tarih: Date): boolean {
  if (!k.aktif) return false
  const gun = new Date(tarih.getFullYear(), tarih.getMonth(), tarih.getDate()).getTime()
  if (k.baslangic && new Date(k.baslangic).getTime() > gun) return false
  if (k.bitis && new Date(k.bitis).getTime() < gun) return false
  return true
}

function kapsamdami(k: Kampanya, satir: KampanyaSepetSatiri): boolean {
  if (!k.kampanyaGruplari.length) return true
  const grup = (satir.kampanyaGrubu ?? '').trim().toLocaleLowerCase('tr')
  return !!grup && k.kampanyaGruplari.some((g) => g.trim().toLocaleLowerCase('tr') === grup)
}

export function kampanyaHesapla(sepet: KampanyaSepetSatiri[], kampanyalar: Kampanya[], tarih = new Date()): KampanyaHesapSonucu {
  const birimNet = new Map<string, number>()
  sepet.forEach((s) => birimNet.set(s.key, s.birimFiyat))

  const adaylar = kampanyalar
    .filter((k) => kampanyaGecerliMi(k, tarih) && sepet.some((s) => kapsamdami(k, s)))
    .sort((a, b) => a.sira - b.sira || a.id - b.id)

  const uygulamalar: KampanyaUygulama[] = []
  const izlemeler: KampanyaIzleme[] = []

  for (const k of adaylar) {
    const kapsam = sepet.filter((s) => kapsamdami(k, s))
    const satirIndirim = new Map<string, number>()
    let ilerleme: KampanyaIzleme['ilerleme'] = null
    let esik: KampanyaIzleme['esik'] = null

    if (k.tip === 'yuzde' && k.yuzdeOrani) {
      for (const s of kapsam) {
        const tutar = para2(birimNet.get(s.key)! * s.miktar * (k.yuzdeOrani / 100))
        if (tutar > 0) satirIndirim.set(s.key, tutar)
      }
    } else if (k.tip === 'tutar' && k.indirimTutari) {
      const araToplam = kapsam.reduce((a, s) => a + birimNet.get(s.key)! * s.miktar, 0)
      const min = k.minSepetTutari ?? 0
      esik = { tutar: para2(araToplam), min, asildi: araToplam >= min && araToplam > 0 }
      if (araToplam >= min && araToplam > 0) {
        const indirilecek = Math.min(k.indirimTutari, araToplam)
        let kalanTutar = indirilecek
        kapsam.forEach((s, i) => {
          const net = birimNet.get(s.key)! * s.miktar
          const pay = i === kapsam.length - 1 ? kalanTutar : para2((net / araToplam) * indirilecek)
          if (pay > 0) satirIndirim.set(s.key, pay)
          kalanTutar = para2(kalanTutar - pay)
        })
      }
    } else if (k.tip === 'xAlYOde' && k.alimAdedi && k.odemeAdedi && k.alimAdedi > k.odemeAdedi) {
      const birimler: { key: string; net: number }[] = []
      kapsam.forEach((s) => {
        for (let i = 0; i < Math.floor(s.miktar); i++) birimler.push({ key: s.key, net: birimNet.get(s.key)! })
      })
      const okunan = birimler.length
      const grup = k.alimAdedi
      ilerleme = {
        okunan,
        grup,
        kalan: (grup - (okunan % grup)) % grup,
        tamamlananGrup: Math.floor(okunan / grup),
      }
      birimler.sort((a, b) => b.net - a.net)
      const bedava = Math.floor(okunan / grup) * (k.alimAdedi - k.odemeAdedi)
      for (let i = 0; i < bedava; i++) {
        const u = birimler[Math.min(grup * (i + 1), birimler.length) - 1]
        const tutar = para2(u.net)
        if (tutar > 0) satirIndirim.set(u.key, para2((satirIndirim.get(u.key) ?? 0) + tutar))
      }
    }

    const tutarli = [...satirIndirim.entries()].filter(([, t]) => t > 0)
    const toplamIndirim = para2(tutarli.reduce((a, [, t]) => a + t, 0))

    izlemeler.push({
      kampanyaId: k.id,
      kampanyaKod: k.kod,
      kampanyaAd: k.ad,
      tip: k.tip,
      uygulandi: toplamIndirim > 0,
      toplamIndirim,
      urunler: kapsam.map((s) => ({
        key: s.key,
        kod: s.kod ?? '',
        ad: s.ad ?? '',
        adet: s.miktar,
        indirim: para2(satirIndirim.get(s.key) ?? 0),
      })),
      ilerleme,
      esik,
    })

    if (!tutarli.length) continue

    tutarli.forEach(([key, t]) => {
      const s = sepet.find((x) => x.key === key)!
      const birim = t / s.miktar
      birimNet.set(key, Math.max(0, para2(birimNet.get(key)! - birim)))
    })
    uygulamalar.push({
      kampanyaId: k.id,
      kampanyaKod: k.kod,
      kampanyaAd: k.ad,
      tip: k.tip,
      toplamIndirim,
      satirlar: tutarli.map(([key, tutar]) => ({ key, tutar })),
    })
  }

  return {
    toplamIndirim: para2(uygulamalar.reduce((a, u) => a + u.toplamIndirim, 0)),
    uygulamalar,
    izlemeler,
  }
}
