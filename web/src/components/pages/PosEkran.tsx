'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { App, Button, DatePicker, Input, InputNumber, Modal, Spin, Table } from 'antd'
import dayjs from 'dayjs'
import type { InputRef } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { CheckCircleFilled, CheckCircleOutlined, CrownFilled, DeleteOutlined, EnvironmentOutlined, PhoneOutlined, PlusOutlined, RollbackOutlined, TagOutlined, UserOutlined, WalletOutlined } from '@ant-design/icons'
import { cariHesapApi, type CariHesap, type CariHesapAdres } from '@/lib/cari-hesap-api'
import { malzemeApi, type Malzeme } from '@/lib/malzeme-api'
import { odemeSekliApi, type OdemeSekli } from '@/lib/odeme-sekli-api'
import { posApi, type PosAyar, type PosTarihceSatiri, type PosUrun } from '@/lib/pos-api'
import { KAMPANYA_TIP_AD, kampanyaApi, kampanyaHesapla, type Kampanya, type KampanyaIzleme } from '@/lib/kampanya-api'
import { depoBazliStokApi, type DepoBazliStokSatir } from '@/lib/depo-bazli-stok-api'
import CariHesapKarti from './CariHesapKarti'

const para = (v: number) => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v || 0)
const fmtTutar = (v: number) => String(Math.max(0, Math.round((v + Number.EPSILON) * 100) / 100)).replace('.', ',')

interface SepetSatir {
  key: string
  malzemeId: number
  kod: string
  ad: string
  miktar: number
  birimFiyat: number
  kampanyaGrubu?: string | null
  barkod?: string | null
  renk?: string | null
  renkId?: number | null
  renkHex?: string | null
  ebat?: string | null
  mamulKod?: string | null
  kdv?: number | null
}

let kalemSayac = 0
let odemeKalemSayac = 0
let dgKalemSayac = 0

interface DegSimSatir {
  key: string
  malzemeId: number
  kod: string
  ad: string
  miktar: number
  birimFiyat: number
  barkod?: string | null
  renk?: string | null
  renkId?: number | null
  ebat?: string | null
}

const kur = (v: number) => Math.round(v * 100)
// Sunucudaki kdvOrani ile birebir: malzeme kartındaki serbest metni sayıya çevirir ("20 %", "8,10" → 8.10).
const kdvOraniniCoz = (v: unknown): number | null => {
  const n = parseFloat(String(v ?? '').replace(/\s|%/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}
const brutKurusu = (liste: SepetSatir[]) => liste.reduce((a, s) => a + kur(s.miktar * s.birimFiyat), 0)
// Sunucu matematiği ile birebir: satır kuru bazında net = brüt − min(iskonto, brüt).
const netKurusHesapla = (liste: SepetSatir[], isk: Map<string, number>) =>
  liste.reduce((a, s) => {
    const brut = kur(s.miktar * s.birimFiyat)
    return a + brut - Math.min(kur(isk.get(s.key) ?? 0), brut)
  }, 0)

interface Props {
  onOpenCariKarti?: (kod: string) => void
}

export default function PosEkran({ onOpenCariKarti }: Props) {
  const { message, modal } = App.useApp()
  const [ayar, setAyar] = useState<PosAyar | null>(null)
  const [sekiller, setSekiller] = useState<OdemeSekli[]>([])
  const [kampanyalar, setKampanyalar] = useState<Kampanya[]>([])
  const [cari, setCari] = useState<CariHesap | null>(null)
  const [cariAdres, setCariAdres] = useState<CariHesapAdres | null>(null)

  const [barkod, setBarkod] = useState('')
  const [sonOkuma, setSonOkuma] = useState<PosUrun | null>(null)
  const [sonOkumaKaynak, setSonOkumaKaynak] = useState<'okuma' | 'satir'>('okuma')
  const [seciliSatirKey, setSeciliSatirKey] = useState<string | null>(null)
  const [sepet, setSepet] = useState<SepetSatir[]>([])

  const [odemeler, setOdemeler] = useState<{ key: string; odemeSekliId: number; tutar: number }[]>([])

  const [saving, setSaving] = useState(false)
  const [musteriModal, setMusteriModal] = useState(false)
  const [urunModal, setUrunModal] = useState(false)
  const [stokModal, setStokModal] = useState(false)
  const [tarihceModal, setTarihceModal] = useState(false)
  const [yeniCariModal, setYeniCariModal] = useState(false)
  const [yeniCariKod, setYeniCariKod] = useState('PM00000001')
  const [santral, setSantral] = useState<{ key: string; tip: 'miktar' | 'fiyat'; deger: string } | null>(null)

  const acYeniCariModal = async () => {
    let kod = 'PM00000001'
    try {
      const liste = await cariHesapApi.list('PM', 1, 500)
      const maks = liste.reduce((m, c) => {
        const eslesme = /^PM(\d{8})$/.exec(c.kod ?? '')
        return eslesme ? Math.max(m, Number(eslesme[1])) : m
      }, 0)
      if (maks > 0) kod = `PM${String(maks + 1).padStart(8, '0')}`
    } catch {
      /* üreteç başarısızsa ilk numaradan başla */
    }
    setYeniCariKod(kod)
    setYeniCariModal(true)
  }

  const barkodRef = useRef<InputRef>(null)

  const brutKurus = useMemo(() => brutKurusu(sepet), [sepet])
  const toplam = brutKurus / 100
  const odenen = useMemo(() => odemeler.reduce((a, o) => a + o.tutar, 0), [odemeler])
  const sadakatPuani = 0

  const [uygulananKampanyaIds, setUygulananKampanyaIds] = useState<number[]>([])
  const [kampanyaModali, setKampanyaModali] = useState<{ id: number; uygulandiMi: boolean; izleme: KampanyaIzleme } | null>(null)

  const sepetKampanyaSatirlari = useMemo(
    () => sepet.map((s) => ({ key: s.key, malzemeId: s.malzemeId, kod: s.kod, ad: s.ad, kampanyaGrubu: s.kampanyaGrubu, miktar: s.miktar, birimFiyat: s.birimFiyat })),
    [sepet],
  )

  // Takip: okutulan ürünlerdeki POTANSIYEL kampanyalar (panel kartları buna dayanır).
  const takipOzeti = useMemo(() => kampanyaHesapla(sepetKampanyaSatirlari, kampanyalar), [sepetKampanyaSatirlari, kampanyalar])

  // Uygulanan: yalnızca kullanıcının onayladığı kampanyalar sepet tutarlarına işlenir.
  const uygulananOzet = useMemo(
    () => kampanyaHesapla(sepetKampanyaSatirlari, kampanyalar.filter((k) => uygulananKampanyaIds.includes(k.id))),
    [sepetKampanyaSatirlari, kampanyalar, uygulananKampanyaIds],
  )

  // Onay bekleyen her kampanya için "uygulananlar + bu kampanya" yığınındaki ön izleme.
  const onizlemeHaritasi = useMemo(() => {
    const m = new Map<number, KampanyaIzleme | null>()
    const temel = kampanyalar.filter((k) => uygulananKampanyaIds.includes(k.id))
    takipOzeti.izlemeler
      .filter((iz) => !uygulananKampanyaIds.includes(iz.kampanyaId))
      .forEach((iz) => {
        const k = kampanyalar.find((x) => x.id === iz.kampanyaId)
        if (!k) return
        const sonuc = kampanyaHesapla(sepetKampanyaSatirlari, [...temel, k])
        m.set(iz.kampanyaId, sonuc.izlemeler.find((z) => z.kampanyaId === k.id) ?? null)
      })
    return m
  }, [takipOzeti, kampanyalar, uygulananKampanyaIds, sepetKampanyaSatirlari])

  const satirKampanya = useMemo(() => {
    const m = new Map<string, { ad: string; tutar: number }[]>()
    uygulananOzet.izlemeler.forEach((iz) =>
      iz.urunler.forEach((u) => {
        if (u.indirim > 0) m.set(u.key, [...(m.get(u.key) ?? []), { ad: iz.kampanyaAd, tutar: u.indirim }])
      }),
    )
    return m
  }, [uygulananOzet])

  const iskRowTl = useMemo(() => {
    const m = new Map<string, number>()
    satirKampanya.forEach((liste, key) => m.set(key, liste.reduce((a, x) => a + x.tutar, 0)))
    return m
  }, [satirKampanya])

  const netKurus = useMemo(() => netKurusHesapla(sepet, iskRowTl), [sepet, iskRowTl])
  const netToplam = netKurus / 100

  // Onaylanan kampanya iskontosu tahsilata dahildir; sunucu ödemeyi netle doğrular ve satır iskonto yazar.
  const indirim = Math.round((toplam - netToplam) * 100) / 100
  const kalan = Math.round(netKurus - odemeler.reduce((a, o) => a + kur(o.tutar), 0)) / 100
  const genelToplam = netToplam
  // KDV kırılımı: satır netleri (kampanya iskontosu düşülmüş) ürünün gerçek KDV
  // oranına göre gruplanır; fiyatlar KDV dahil olduğundan oran matraha çevrilir.
  const kdvGruplari = useMemo(() => {
    const gruplar = new Map<number | null, number>()
    sepet.forEach((s) => {
      const brut = kur(s.miktar * s.birimFiyat)
      const net = brut - Math.min(kur(iskRowTl.get(s.key) ?? 0), brut)
      const oran = s.kdv ?? null
      gruplar.set(oran, (gruplar.get(oran) ?? 0) + net)
    })
    return [...gruplar.entries()]
      .filter(([, kurus]) => kurus > 0)
      .sort((a, b) => (a[0] ?? -1) - (b[0] ?? -1))
      .map(([oran, kurus]) => {
        const tl = kurus / 100
        const kdv = oran == null ? null : Math.round((tl - tl / (1 + oran / 100)) * 100) / 100
        return { oran, matrah: Math.round((tl - (kdv ?? 0)) * 100) / 100, kdv }
      })
  }, [sepet, iskRowTl])
  const odenecek = Math.round((genelToplam - odenen) * 100) / 100

  // Hesap makinesi varsayılanı: net − ödenen (sepet değişimi ve kampanya onay/geri alma sonrası).
  const kampanyaIskMap = (liste: SepetSatir[], ids: number[]) => {
    const ozet = kampanyaHesapla(
      liste.map((s) => ({ key: s.key, malzemeId: s.malzemeId, kod: s.kod, ad: s.ad, kampanyaGrubu: s.kampanyaGrubu, miktar: s.miktar, birimFiyat: s.birimFiyat })),
      kampanyalar.filter((k) => ids.includes(k.id)),
    )
    const m = new Map<string, number>()
    ozet.izlemeler.forEach((iz) =>
      iz.urunler.forEach((u) => {
        if (u.indirim > 0) m.set(u.key, (m.get(u.key) ?? 0) + u.indirim)
      }),
    )
    return m
  }
  const hesapVarsayilan = (liste: SepetSatir[], ids: number[], odenenListe: { tutar: number }[]) =>
    fmtTutar(Math.max(0, (netKurusHesapla(liste, kampanyaIskMap(liste, ids)) - odenenListe.reduce((a, o) => a + kur(o.tutar), 0)) / 100))

  const kampanyaTikla = (izleme: KampanyaIzleme) => {
    const uygulandiMi = uygulananKampanyaIds.includes(izleme.kampanyaId)
    const anlik = uygulandiMi
      ? uygulananOzet.izlemeler.find((z) => z.kampanyaId === izleme.kampanyaId) ?? izleme
      : onizlemeHaritasi.get(izleme.kampanyaId) ?? izleme
    if (!uygulandiMi && !anlik.uygulandi) {
      message.info('Kampanya şartları henüz sağlanmadı')
      return
    }
    setKampanyaModali({ id: izleme.kampanyaId, uygulandiMi, izleme: anlik })
  }

  const kampanyaUygula = () => {
    if (!kampanyaModali) return
    const yeniIds = [...uygulananKampanyaIds, kampanyaModali.id]
    setUygulananKampanyaIds(yeniIds)
    message.success(`"${kampanyaModali.izleme.kampanyaAd}" uygulandı — −${para(kampanyaModali.izleme.toplamIndirim)} ₺`)
    const netYeni = netKurusHesapla(sepet, kampanyaIskMap(sepet, yeniIds))
    setHesapDeger(fmtTutar(Math.max(0, (netYeni - odemeler.reduce((a, o) => a + kur(o.tutar), 0)) / 100)))
    setKampanyaModali(null)
  }

  const kampanyaKaldir = () => {
    if (!kampanyaModali) return
    const yeniIds = uygulananKampanyaIds.filter((x) => x !== kampanyaModali.id)
    setUygulananKampanyaIds(yeniIds)
    message.info(`"${kampanyaModali.izleme.kampanyaAd}" kaldırıldı`)
    const netYeni = netKurusHesapla(sepet, kampanyaIskMap(sepet, yeniIds))
    setHesapDeger(fmtTutar(Math.max(0, (netYeni - odemeler.reduce((a, o) => a + kur(o.tutar), 0)) / 100)))
    setKampanyaModali(null)
  }

  useEffect(() => {
    // Lokasyon sunucu tarafında çözülür: giriş yapan kullanıcının bağlı POS terminali.
    posApi
      .ayarlar()
      .then(async (a) => {
        setAyar(a)
        if (a.cari) {
          try {
            const c = await cariHesapApi.getByKod(a.cari.kod)
            setCari(c)
            setCariAdres((await cariHesapApi.adresList(c.id).catch(() => []))[0] ?? null)
          } catch {
            /* kart yüklenemezse id/kod yeterli */
          }
        }
      })
      .catch(() => message.warning('POS ayarları alınamadı'))
    odemeSekliApi
      .list(true)
      .then((l) => setSekiller(l))
      .catch(() => setSekiller([]))
    kampanyaApi
      .list()
      .then((l) => setKampanyalar(l))
      .catch(() => setKampanyalar([]))
  }, [message])

  useEffect(() => {
    barkodRef.current?.focus()
  }, [barkod, sepet.length])

  const [sonOdemeSekilId, setSonOdemeSekilId] = useState<number | null>(null)
  const [hesapDeger, setHesapDeger] = useState('')


  const sepeteEkle = (m: {
    id: number
    kod: string
    ad: string
    fiyat?: number | null
    kampanyaGrubu?: string | null
    barkod?: string | null
    renk?: string | null
    renkId?: number | null
    renkHex?: string | null
    ebat?: string | null
    mamul?: { kod: string; ad: string } | null
    kdv?: number | null
  }) => {
    // Aynı ürünün farklı renk/bedenleri AYNI sepette ayrı satır kalır (beden bazlı satış raporu için).
    const mevcut = sepet.find(
      (s) =>
        s.malzemeId === m.id &&
        (s.renk ?? null) === (m.renk ?? null) &&
        (s.ebat ?? null) === (m.ebat ?? null),
    )
    const yeni = mevcut
      ? sepet.map((s) => (s === mevcut ? { ...s, miktar: s.miktar + 1, kdv: s.kdv ?? m.kdv ?? null } : s))
      : [
          ...sepet,
          {
            key: `k${++kalemSayac}`,
            malzemeId: m.id,
            kod: m.kod,
            ad: m.ad,
            miktar: 1,
            birimFiyat: m.fiyat ?? 0,
            kampanyaGrubu: m.kampanyaGrubu ?? null,
            barkod: m.barkod ?? null,
            renk: m.renk ?? null,
            renkId: m.renkId ?? null,
            renkHex: m.renkHex ?? null,
            ebat: m.ebat ?? null,
            mamulKod: m.mamul?.kod ?? null,
            kdv: m.kdv ?? null,
          },
        ]
    setSepet(yeni)
    setHesapDeger(hesapVarsayilan(yeni, uygulananKampanyaIds, odemeler))
  }

  const barkodOkut = async (ham: string) => {
    const kod = (ham ?? '').trim().toUpperCase()
    setBarkod('')
    if (!kod) return
    try {
      const urun = await posApi.barkodAra(kod)
      setSonOkuma(urun)
      setSonOkumaKaynak('okuma')
      setSeciliSatirKey(null)
      sepeteEkle(urun)
      if (urun.fiyat == null) message.warning(`${urun.kod} için satış fiyatı tanımlı değil — fiyatı elle girin`)
    } catch (e) {
      message.error((e as Error)?.message ?? 'Barkod bulunamadı')
      setSonOkuma(null)
    }
    setTimeout(() => barkodRef.current?.focus(), 0)
  }

  // Sepet satırına tıklanınca bilgi paneli o satırın ürününe döner (taze bilgi için sunucudan sorulur).
  const satirSec = async (s: SepetSatir) => {
    setSeciliSatirKey(s.key)
    try {
      const urun = await posApi.barkodAra(s.barkod || s.kod)
      setSonOkuma(urun)
      setSonOkumaKaynak('satir')
    } catch {
      setSonOkuma({ id: s.malzemeId, kod: s.kod, ad: s.ad, barkod: s.barkod ?? null, pluKodu: null, hesapBirimi: null, renk: s.renk ?? null, renkHex: s.renkHex ?? null, ebat: s.ebat ?? null, kategori: null, sezon: null, ozelKod: null, mamul: s.mamulKod ? { kod: s.mamulKod, ad: '' } : null, fiyat: s.birimFiyat, doviz: 'TRY' })
      setSonOkumaKaynak('satir')
    }
    barkodRef.current?.focus()
  }

  const satirSil = (key: string) => {
    const yeni = sepet.filter((s) => s.key !== key)
    setSepet(yeni)
    if (seciliSatirKey === key) {
      setSeciliSatirKey(null)
      setSonOkuma(null)
    }
    setHesapDeger(hesapVarsayilan(yeni, uygulananKampanyaIds, odemeler))
  }

  const santralTus = (t: string) =>
    setSantral((p) => {
      if (!p) return p
      if (t === 'C') return { ...p, deger: '' }
      if (t === '⌫') return { ...p, deger: p.deger.slice(0, -1) }
      if (t === ',') return p.tip === 'miktar' || p.deger.includes(',') ? p : { ...p, deger: p.deger + ',' }
      return p.deger.length >= 12 ? p : { ...p, deger: p.deger + t }
    })

  const santralKaydet = () => {
    if (!santral) return
    let yeni = sepet
    if (santral.tip === 'miktar') {
      const miktar = Math.max(1, Math.floor(Number(santral.deger || '1')) || 1)
      yeni = sepet.map((x) => (x.key === santral.key ? { ...x, miktar } : x))
    } else {
      const birimFiyat = Number(santral.deger.replace(',', '.'))
      if (!Number.isFinite(birimFiyat) || birimFiyat < 0) {
        message.warning('Geçerli bir fiyat girin')
        return
      }
      yeni = sepet.map((x) => (x.key === santral.key ? { ...x, birimFiyat: Math.round(birimFiyat * 100) / 100 } : x))
    }
    setSepet(yeni)
    setHesapDeger(hesapVarsayilan(yeni, uygulananKampanyaIds, odemeler))
    setSantral(null)
    setTimeout(() => barkodRef.current?.focus(), 0)
  }

  useEffect(() => {
    if (!santral) return
    const tuşla = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault()
        santralTus(e.key)
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        santralTus('⌫')
      } else if (e.key === ',' || e.key === '.') {
        if (!e.repeat) santralTus(',')
      } else if (e.key === 'Enter') {
        e.preventDefault()
        santralKaydet()
      } else if (e.key === 'Escape') {
        setSantral(null)
      }
    }
    window.addEventListener('keydown', tuşla)
    return () => window.removeEventListener('keydown', tuşla)
  })

  const hesapTus = (t: string) =>
    setHesapDeger((d) => {
      if (t === 'C') return ''
      if (t === '⌫') return d.slice(0, -1)
      if (t === ',') return d.includes(',') ? d : `${d || '0'},`
      return (d + t).slice(0, 12)
    })

  const hesapTutar = () => (hesapDeger ? Number(hesapDeger.replace(',', '.')) : Math.max(0, kalan))

  const odemeOnaysiz = (liste: typeof odemeler) => Math.round(netKurus - liste.reduce((a, o) => a + kur(o.tutar), 0)) / 100

  /** Ödeme yöntemine tıklanınca: ekrandaki tutarla (değişmediyse kalanla) ödeme ekler; kapanış SATIŞ butonuyla yapılır. */
  const odemeEkle = (sekilId: number, tutarOverride?: number) => {
    const tutar = tutarOverride ?? hesapTutar()
    if (!sepet.length) {
      message.warning('Önce ürün ekleyin')
      return
    }
    if (!Number.isFinite(tutar) || tutar <= 0) {
      message.warning('Ödeme tutarı girin')
      return
    }
    if (tutar > kalan + 0.001) {
      message.warning(`Kalandan fazla ödeme girilemez (kalan: ${para(Math.max(0, kalan))})`)
      return
    }
    const yeniOdemeler = [...odemeler, { key: `o${++odemeKalemSayac}`, odemeSekliId: sekilId, tutar: Math.round(tutar * 100) / 100 }]
    setOdemeler(yeniOdemeler)
    setSonOdemeSekilId(sekilId)
    const kalanYeni = odemeOnaysiz(yeniOdemeler)
    setHesapDeger(fmtTutar(kalanYeni))
    barkodRef.current?.focus()
  }

  const yeniSatis = () => {
    setSepet([])
    setOdemeler([])
    setUygulananKampanyaIds([])
    setSonOkuma(null)
    setSonOdemeSekilId(null)
    setHesapDeger('')
    barkodRef.current?.focus()
  }

  const silOdeme = (key: string) => {
    const yeni = odemeler.filter((o) => o.key !== key)
    setOdemeler(yeni)
    setHesapDeger(fmtTutar(odemeOnaysiz(yeni)))
  }

  const satisiGonder = async (odemelerList?: typeof odemeler) => {
    const liste = odemelerList ?? odemeler
    if (!sepet.length) {
      message.warning('Sepet boş')
      return
    }
    const kalanT = odemeOnaysiz(liste)
    if (kalanT !== 0) {
      message.warning(`Ödeme ile sepet eşit değil — kalan: ${para(kalanT)}`)
      return
    }
    const hedefCari = ayar?.varsayilanCari ?? cari?.kod ?? null
    if (!cari?.kod && !hedefCari) {
      message.warning('Cari seçilmedi (varsayılan cari de tanımlı değil)')
      return
    }
    setSaving(true)
    try {
      const sonuc = await posApi.satis({
        cariHesapKodu: cari?.kod ?? hedefCari,
        kalemler: sepet.map((s) => {
          const isk = Math.round((iskRowTl.get(s.key) ?? 0) * 100) / 100
          return { malzemeId: s.malzemeId, miktar: s.miktar, birimFiyat: s.birimFiyat, iskontoTutari: isk > 0 ? isk : null, renkId: s.renkId ?? null, beden: s.ebat ?? null, barkod: s.barkod ?? null }
        }),
        odemeler: liste.map((o) => ({ odemeSekliId: o.odemeSekliId, tutar: o.tutar })),
      })
      message.success(`Satış tamam — İrsaliye No: ${sonuc.irsaliyeNo} (${para(sonuc.toplam)} ₺)`)
      setSepet([])
      setOdemeler([])
      setUygulananKampanyaIds([])
      setSonOkuma(null)
      setSonOdemeSekilId(null)
      setHesapDeger('')
    } catch (e) {
      message.error((e as Error)?.message ?? 'Satış kaydedilemedi')
    } finally {
      setSaving(false)
    }
  }

  const satisiTamamla = () => satisiGonder()

  // ————— Müşteri modalı —————
  const [cariListe, setCariListe] = useState<CariHesap[]>([])
  const [cariArama, setCariArama] = useState('')
  const aramaRef = useRef<InputRef>(null)
  const acMusteriModal = async (arama = '', araModu = false) => {
    setMusteriModal(true)
    if (araModu) setTimeout(() => aramaRef.current?.focus(), 100)
    try {
      setCariListe(await cariHesapApi.list(arama ? encodeURIComponent(arama) : undefined, 1, 200))
    } catch {
      setCariListe([])
    }
  }
  useEffect(() => {
    if (!musteriModal) return
    const t = setTimeout(() => {
      acMusteriModal(cariArama)
    }, 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cariArama])
  const cariSec = async (kayit: CariHesap) => {
    try {
      const c = await cariHesapApi.getByKod(kayit.kod)
      setCari(c)
      setCariAdres((await cariHesapApi.adresList(c.id).catch(() => []))[0] ?? null)
    } catch {
      setCari(kayit)
      setCariAdres(null)
    }
    setMusteriModal(false)
    barkodRef.current?.focus()
  }

  // ————— Ürün modalı —————
  const [malzemeler, setMalzemeler] = useState<Malzeme[]>([])
  const [urunArama, setUrunArama] = useState('')
  const acUrunModal = async () => {
    setUrunModal(true)
    if (malzemeler.length) return
    try {
      setMalzemeler(await malzemeApi.list())
    } catch {
      setMalzemeler([])
    }
  }
  const filtreliMalzemeler = useMemo(() => {
    const t = urunArama.toLocaleLowerCase('tr-TR')
    if (!t) return malzemeler.slice(0, 200)
    return malzemeler
      .filter((m) => `${m.kod} ${m.ad}`.toLocaleLowerCase('tr-TR').includes(t))
      .slice(0, 200)
  }, [malzemeler, urunArama])

  // ————— Stok modalı —————
  const [stokSatirlari, setStokSatirlari] = useState<DepoBazliStokSatir[]>([])
  const [stokMalzeme, setStokMalzeme] = useState<string>('')
  const acStokModal = async () => {
    setStokModal(true)
    setStokMalzeme(sepet[sepet.length - 1]?.kod ?? sonOkuma?.kod ?? '')
    if (!stokSatirlari.length) {
      try {
        setStokSatirlari(await depoBazliStokApi.list())
      } catch {
        setStokSatirlari([])
      }
    }
  }
  const filtreliStok = useMemo(() => {
    const t = stokMalzeme.trim().toLocaleLowerCase('tr-TR')
    if (!t) return stokSatirlari
    return stokSatirlari.filter(
      (s) => s.malzemeKod.toLocaleLowerCase('tr-TR').includes(t) || s.malzemeAd.toLocaleLowerCase('tr-TR').includes(t),
    )
  }, [stokSatirlari, stokMalzeme])

  // ————— Tarihçe / iade modalı —————
  const [tarihce, setTarihce] = useState<PosTarihceSatiri[]>([])
  const [tarihceTarih, setTarihceTarih] = useState(dayjs())
  const [tarihceYukleniyor, setTarihceYukleniyor] = useState(false)
  const [iadeModal, setIadeModal] = useState<{ acik: boolean; yukleniyor: boolean; gonderiliyor: boolean; detay: import('@/lib/pos-api').PosIadeDetay | null; miktarlar: Record<number, number> }>({ acik: false, yukleniyor: false, gonderiliyor: false, detay: null, miktarlar: {} })
  const [dgSepet, setDgSepet] = useState<DegSimSatir[]>([])
  const [dgKod, setDgKod] = useState('')
  const [dgEkleniyor, setDgEkleniyor] = useState(false)
  const tarihceYukle = async (tarih = tarihceTarih) => {
    if (!cari?.id) {
      message.warning('Önce müşteri seçin')
      return
    }
    setTarihceYukleniyor(true)
    try {
      setTarihce(await posApi.tarihce(cari.id, tarih.format('YYYY-MM-DD')))
    } catch {
      setTarihce([])
    } finally {
      setTarihceYukleniyor(false)
    }
  }
  const acTarihceModal = async () => {
    if (!cari?.id) {
      message.warning('Önce müşteri seçin')
      return
    }
    const bugun = dayjs()
    setTarihceTarih(bugun)
    setTarihceModal(true)
    await tarihceYukle(bugun)
  }
  const iadeAc = async (satir: PosTarihceSatiri) => {
    setDgSepet([])
    setDgKod('')
    setIadeModal({ acik: true, yukleniyor: true, gonderiliyor: false, detay: null, miktarlar: {} })
    try {
      const detay = await posApi.satisIadeDetay(satir.id)
      const miktarlar: Record<number, number> = {}
      detay.kalemler.forEach((k) => { miktarlar[k.id] = 0 })
      setIadeModal({ acik: true, yukleniyor: false, gonderiliyor: false, detay, miktarlar })
    } catch (e) {
      message.error((e as Error)?.message ?? 'İade detayı alınamadı')
      setIadeModal((s) => ({ ...s, acik: false, yukleniyor: false }))
    }
  }
  const dgUrunEkle = async () => {
    const kod = dgKod.trim().toUpperCase()
    if (!kod) return
    setDgEkleniyor(true)
    try {
      const urun = await posApi.barkodAra(kod)
      setDgSepet((p) => {
        const ayni = p.find(
          (x) => x.malzemeId === urun.id && (x.renk ?? null) === (urun.renk ?? null) && (x.ebat ?? null) === (urun.ebat ?? null),
        )
        if (ayni) return p.map((x) => (x === ayni ? { ...x, miktar: x.miktar + 1 } : x))
        return [
          ...p,
          {
            key: `dg${++dgKalemSayac}`,
            malzemeId: urun.id,
            kod: urun.kod,
            ad: urun.ad,
            miktar: 1,
            birimFiyat: urun.fiyat ?? 0,
            barkod: urun.barkod ?? null,
            renk: urun.renk ?? null,
            renkId: urun.renkId ?? null,
            ebat: urun.ebat ?? null,
          },
        ]
      })
      setDgKod('')
      if (urun.fiyat == null) message.warning(`${urun.kod} için fiyat tanımsız — listeden girin`)
    } catch (e) {
      message.error((e as Error)?.message ?? 'Ürün bulunamadı')
    } finally {
      setDgEkleniyor(false)
    }
  }

  // Sunucu iade matematiğiyle birebir ön izleme: tam satırda kalan tutar, kısmide oransal.
  const dgIadeTahmini = useMemo(() => {
    const d = iadeModal.detay
    if (!d) return 0
    let kurus = 0
    d.kalemler.forEach((k) => {
      const x = Number(iadeModal.miktarlar[k.id] ?? 0)
      if (x <= 0) return
      const tam = Math.abs(x - k.kalanMiktar) <= 0.0001
      const t = tam ? k.kalanTutar : Math.min(k.kalanTutar, (k.satirTutari * x) / (k.miktar || 1))
      kurus += Math.round(t * 100)
    })
    return kurus / 100
  }, [iadeModal.detay, iadeModal.miktarlar])
  const dgYeniTutar = useMemo(() => dgSepet.reduce((a, s) => a + Math.round(s.miktar * s.birimFiyat * 100), 0) / 100, [dgSepet])
  const dgFark = Math.round(dgYeniTutar * 100 - Math.round(dgIadeTahmini * 100)) / 100

  const iadeGonder = async () => {
    const d = iadeModal.detay
    if (!d) return
    const kalemler = d.kalemler
      .map((k) => ({ kaynakIrsaliyeKalemId: k.id, miktar: Number(iadeModal.miktarlar[k.id] ?? 0) }))
      .filter((k) => k.miktar > 0)
    if (!kalemler.length) {
      message.warning('İade miktarı girin')
      return
    }
    setIadeModal((s) => ({ ...s, gonderiliyor: true }))
    try {
      if (dgSepet.length > 0) {
        const sonuc = await posApi.satisDegisim(d.id, {
          iadeKalemler: kalemler,
          yeniKalemler: dgSepet.map((s) => ({ malzemeId: s.malzemeId, miktar: s.miktar, birimFiyat: s.birimFiyat, barkod: s.barkod ?? null, renkId: s.renkId ?? null, beden: s.ebat ?? null })),
        })
        await tarihceYukle().catch(() => {})
        const fark = sonuc.fark ?? 0
        message.success(
          `Değişim tamam — İade ${sonuc.iadeIrsaliyeNo}, Yeni Satış ${sonuc.yeniIrsaliyeNo}` +
            (fark > 0 ? ` · Kasadan tahsil: ${para(fark)} ₺` : fark < 0 ? ` · Müşteriye nakit iade: ${para(Math.abs(fark))} ₺` : ' · Fark yok'),
        )
        setIadeModal({ acik: false, yukleniyor: false, gonderiliyor: false, detay: null, miktarlar: {} })
        setDgSepet([])
        setDgKod('')
        return
      }
      const sonuc = await posApi.satisIade(d.id, kalemler)
      message.success(`İade alındı — ${sonuc.iadeIrsaliyeNo ?? sonuc.iadeIrsaliyeId} (${para(sonuc.iadeToplam ?? 0)} ₺)`)
      setIadeModal({ acik: false, yukleniyor: false, gonderiliyor: false, detay: null, miktarlar: {} })
      if (cari?.id) setTarihce(await posApi.tarihce(cari.id))
    } catch (e) {
      message.error((e as Error)?.message ?? 'İade kaydedilemedi')
      setIadeModal((s) => ({ ...s, gonderiliyor: false }))
    }
  }

  const dgKalemSil = (key: string) => setDgSepet((p) => p.filter((x) => x.key !== key))
  const dgMiktarDegis = (key: string, miktar: number) =>
    setDgSepet((p) => p.map((x) => (x.key === key ? { ...x, miktar: Math.max(0, miktar) } : x)))
  const dgFiyatDegis = (key: string, fiyat: number) =>
    setDgSepet((p) => p.map((x) => (x.key === key ? { ...x, birimFiyat: Math.max(0, fiyat) } : x)))

  const panelSinif = '!bg-white !border !border-gray-200 !rounded-sm !flex !flex-col !overflow-hidden'
  const ustBar = '!flex !flex-wrap !items-center !gap-1 !p-1.5 !border-b !border-gray-200 !flex-shrink-0'

  return (
    <div className="!h-full !flex !flex-col !gap-2 !p-2">
      <Spin
        spinning={saving}
        rootClassName="!flex-1 !min-h-0 !flex !flex-col [&_.ant-spin-container]:!flex-1 [&_.ant-spin-container]:!min-h-0 [&_.ant-spin-container]:!flex [&_.ant-spin-container]:!flex-col [&_.ant-spin-container]:!gap-2"
      >
      {/* Satır 1 */}
      <div className="!flex !gap-2" style={{ height: '50%', minHeight: 0 }}>
        {/* Kolon 1: Müşteri */}
        <div className={panelSinif} style={{ width: '30%', minWidth: 280 }}>
          <div className={ustBar}>
            <Button size="small" className="!text-[11px] !h-7" onClick={acYeniCariModal}>Yeni Müşteri</Button>
            <Button size="small" className="!text-[11px] !h-7" onClick={() => acMusteriModal(cari?.ad ?? '')}>Değiştir</Button>
            <Button size="small" type="primary" className="!text-[11px] !h-7" onClick={() => acMusteriModal('', true)}>Müşteri Ara</Button>
            <Button size="small" className="!text-[11px] !h-7" onClick={() => acMusteriModal('')}>Liste</Button>
            <Button size="small" className="!text-[11px] !h-7" onClick={acTarihceModal}>Tarihçe</Button>
          </div>
          <div className="!p-2.5 !flex !flex-col !gap-2.5 !min-h-0 !overflow-auto">
            {cari ? (
              <>
                <div className="!flex !items-center !gap-3 !p-3 !rounded-md !border !border-amber-200 !bg-gradient-to-br !from-amber-50 !via-white !to-white shadow-sm">
                  <div className="!w-12 !h-12 !rounded-full !flex !items-center !justify-center !flex-shrink-0 !text-[18px] !font-extrabold !text-white !bg-gradient-to-br !from-amber-400 !to-orange-600 shadow">
                    {(cari.ad ?? '').trim().charAt(0).toLocaleUpperCase('tr-TR') || <UserOutlined />}
                  </div>
                  <div className="!min-w-0 !flex-1">
                    <div className="!text-[16px] !font-bold !text-gray-900 !leading-tight !truncate" title={cari.ad}>{cari.ad}</div>
                    <div className="!flex !flex-col !items-start !gap-1 !mt-1.5">
                      <a
                        className="!inline-flex !items-center !px-2.5 !py-0.5 !rounded-full !bg-amber-100 !text-[#b45309] !text-[11px] !font-bold !no-underline hover:!bg-amber-200 !cursor-pointer !tracking-wide"
                        onClick={() => onOpenCariKarti?.(cari.kod)}
                      >
                        {cari.kod}
                      </a>
                      <span className="!inline-flex !items-center !gap-1 !px-2.5 !py-0.5 !rounded-full !bg-gray-100 !text-gray-600 !text-[11px] !font-medium" title={cariAdres?.telefon ?? undefined}>
                        <PhoneOutlined /> {cariAdres?.telefon ?? '—'}
                      </span>
                      <span
                        className="!inline-flex !items-center !gap-1 !px-2.5 !py-0.5 !rounded-full !bg-gray-100 !text-gray-600 !text-[11px] !font-medium !max-w-full"
                        title={[cariAdres?.adres1, cariAdres?.adres2].filter(Boolean).join(' · ') || undefined}
                      >
                        <EnvironmentOutlined className="!flex-shrink-0" />
                        <span className="!truncate !max-w-[200px]">{[cariAdres?.adres1, cariAdres?.adres2].filter(Boolean).join(' · ') || '—'}</span>
                      </span>
                    </div>
                  </div>
                </div>
                <div>
                  <span className="!inline-flex !items-center !gap-1.5 !px-3 !py-1 !rounded-full !text-[11px] !font-bold !text-amber-900 !bg-gradient-to-r !from-amber-300 !to-yellow-400 shadow-sm !tracking-wide">
                    <CrownFilled /> SADAKAT: {sadakatPuani.toLocaleString('tr-TR')} PUAN
                  </span>
                </div>
              </>
            ) : (
              <div className="!flex !flex-col !items-center !justify-center !gap-2 !py-6 !text-center">
                <div className="!w-12 !h-12 !rounded-full !bg-gray-100 !flex !items-center !justify-center">
                  <UserOutlined className="!text-[20px] !text-gray-300" />
                </div>
                <div className="!text-[12px] !text-gray-400">
                  Müşteri seçilmedi
                  <div className="!text-[11px] !mt-1">Satış varsayılan cariye işlenir: <b>{ayar?.varsayilanCari ?? '(tanımsız)'}</b></div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Kolon 2: Barkod / ürün */}
        <div className={panelSinif} style={{ width: '30%', minWidth: 280 }}>
          <div className={ustBar}>
            <Button size="small" className="!text-[11px] !h-7" onClick={acStokModal}>Stok Durumu</Button>
            <Button size="small" className="!text-[11px] !h-7" onClick={acUrunModal}>Ürün Listesi</Button>
            <span className="!ml-auto !inline-flex !items-center !gap-1.5 !px-2 !py-0.5 !rounded-full !bg-green-50 !border !border-green-200" title="ÖKC bağlantısı başarılı">
              <span className="relative !inline-flex !w-2.5 !h-2.5">
                <span className="animate-ping !absolute !inset-0 !rounded-full !bg-green-400 !opacity-75" />
                <span className="relative !inline-flex !w-2.5 !h-2.5 !rounded-full !bg-green-500" />
              </span>
              <span className="!text-[10px] !font-bold !text-green-700 !uppercase !tracking-wider">ÖKC</span>
            </span>
          </div>
          <div className="!p-2 !flex !flex-col !gap-2">
            {(ayar?.terminal || ayar?.depo) && (
              <div className="!flex !items-center !gap-1.5 !flex-wrap">
                {ayar?.terminal && (
                  <span
                    className="!inline-flex !items-center !gap-1 !px-2 !py-0.5 !rounded-full !bg-emerald-50 !border !border-emerald-200 !text-[11px] !font-bold !text-emerald-700"
                    title={`Terminal: ${ayar.terminal.kod}`}
                  >
                    🧾 {ayar.terminal.ad}
                  </span>
                )}
                {ayar?.depo && (
                  <span className="!inline-flex !items-center !gap-1 !px-2 !py-0.5 !rounded-full !bg-sky-50 !border !border-sky-200 !text-[11px] !font-bold !text-sky-700">
                    📦 Depo: {ayar.depo.ad}
                  </span>
                )}
              </div>
            )}
            <Input
              ref={barkodRef}
              size="large"
              value={barkod}
              onChange={(e) => setBarkod(e.target.value.toUpperCase())}
              onPressEnter={() => barkodOkut(barkod)}
              placeholder="Barkod okutun veya kod yazıp Enter..."
              className="!text-[15px] !font-semibold !tracking-wide !bg-amber-50/70 [&_input]:!bg-transparent [&_input]:!text-[15px] [&_input]:!font-semibold"
              allowClear
            />
            {sonOkuma ? (
              <div className="!border !border-amber-200 !bg-amber-50 !rounded-sm !p-2">
                <div className="!text-[14px] !font-bold">{sonOkuma.kod}</div>
                <div className="!text-[12px] !text-[#374151]">{sonOkuma.ad}</div>
                <div className="!mt-1.5 !flex !flex-wrap !gap-1 !items-center">
                  {sonOkuma.barkod && (
                    <span className="!inline-flex !items-center !gap-1 !px-1.5 !py-0.5 !rounded-full !bg-white !border !border-amber-300 !text-[10px] !font-semibold !text-[#92400e] !tabular-nums">
                      Barkod: {sonOkuma.barkod}
                    </span>
                  )}
                  {sonOkuma.mamul && (
                    <span className="!inline-flex !items-center !px-1.5 !py-0.5 !rounded-full !bg-white !border !border-amber-200 !text-[10px] !text-[#374151]" title={sonOkuma.mamul.ad}>
                      Mamül: {sonOkuma.mamul.kod}
                    </span>
                  )}
                  {sonOkuma.renk && (
                    <span className="!inline-flex !items-center !gap-1 !px-1.5 !py-0.5 !rounded-full !bg-white !border !border-amber-200 !text-[10px] !text-[#374151]">
                      {sonOkuma.renkHex && <span className="!inline-block !w-2.5 !h-2.5 !rounded-full !border !border-gray-300" style={{ background: sonOkuma.renkHex }} />}
                      Renk: {sonOkuma.renk}
                    </span>
                  )}
                  {sonOkuma.ebat && (
                    <span className="!inline-flex !items-center !px-1.5 !py-0.5 !rounded-full !bg-white !border !border-amber-200 !text-[10px] !text-[#374151]">
                      Beden: {sonOkuma.ebat}
                    </span>
                  )}
                  {sonOkuma.kategori && (
                    <span className="!inline-flex !items-center !px-1.5 !py-0.5 !rounded-full !bg-white !border !border-amber-200 !text-[10px] !text-[#374151]">{sonOkuma.kategori}</span>
                  )}
                  {sonOkuma.sezon && (
                    <span className="!inline-flex !items-center !px-1.5 !py-0.5 !rounded-full !bg-white !border !border-amber-200 !text-[10px] !text-[#374151]">{sonOkuma.sezon}</span>
                  )}
                  {sonOkuma.hesapBirimi && (
                    <span className="!inline-flex !items-center !px-1.5 !py-0.5 !rounded-full !bg-white !border !border-amber-200 !text-[10px] !text-[#9ca3af]">{sonOkuma.hesapBirimi}</span>
                  )}
                </div>
                <div className={`!mt-1.5 !text-[13px] !font-bold !tabular-nums ${sonOkuma.fiyat == null ? '!text-red-500' : '!text-gray-800'}`}>
                  {sonOkuma.fiyat != null ? `${para(sonOkuma.fiyat)} ₺` : 'Satış fiyatı tanımlı değil'}
                </div>
                <div className="!text-[10px] !text-[#9ca3af] !mt-1">
                  {sonOkumaKaynak === 'satir' ? 'Sepet satırı seçildi — bilgi için satıra tıklayın' : 'Sepete eklendi — miktar artırmak için tekrar okutun'}
                </div>
              </div>
            ) : (
              <div className="!text-[11px] !text-[#9ca3af]">Okutulan ürünün kodu, adı ve varyant bilgileri burada görünür.</div>
            )}
          </div>
        </div>

        {/* Kolon 3: Sepet */}
        <div className={panelSinif} style={{ width: '40%', minWidth: 360 }}>
          <div className={`${ustBar} !justify-between`}>
            <span className="!text-[10px] !font-bold !uppercase !text-[#333]">Satır Listesi</span>
          </div>
          <div className="!flex-1 !min-h-0 !overflow-auto !p-1.5 !space-y-1.5">
            {sepet.length === 0 ? (
              <div className="!p-3 !text-[12px] !text-[#9ca3af]">Barkod okutarak veya Ürün Listesi&apos;nden ürün ekleyin.</div>
            ) : (
              sepet.map((s) => (
                <div
                  key={s.key}
                  onClick={() => satirSec(s)}
                  className={`cursor-pointer !px-2.5 !py-2 !rounded-md !border !transition-shadow !flex !items-center !gap-2 ${
                    seciliSatirKey === s.key
                      ? '!border-amber-400 !bg-amber-50/60 !shadow-sm'
                      : '!border-gray-200 !bg-white hover:!border-amber-300 hover:!shadow-sm'
                  }`}
                >
                  <div className="!min-w-0 !flex-1 !flex !flex-col">
                    <div className="!text-[12px] !font-semibold !text-gray-800 !truncate" title={s.ad}>{s.ad}</div>
                    {(s.renk || s.ebat || s.mamulKod) && (
                      <div className="!inline-flex !items-center !gap-1.5 !text-[10px] !text-gray-400 !truncate">
                        {s.renkHex && <span className="!inline-block !w-2 !h-2 !rounded-full !border !border-gray-300 !flex-shrink-0" style={{ background: s.renkHex }} />}
                        {[s.mamulKod, s.renk, s.ebat].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </div>
                  <button
                    className="!cursor-pointer !min-w-[38px] !h-7 !px-1.5 !rounded !border !border-gray-300 !bg-white hover:!border-amber-400 hover:!bg-amber-50 !text-[13px] !font-bold !tabular-nums !flex-shrink-0"
                    title="Miktarı değiştirmek için tıklayın"
                    onClick={() => setSantral({ key: s.key, tip: 'miktar', deger: String(s.miktar) })}
                  >
                    {s.miktar}
                  </button>
                  <span className="!text-[11px] !text-gray-400 !flex-shrink-0">×</span>
                  <button
                    className="!cursor-pointer !min-w-[86px] !h-7 !px-1.5 !text-right !rounded !border !border-gray-300 !bg-white hover:!border-amber-400 hover:!bg-amber-50 !text-[13px] !font-semibold !tabular-nums !flex-shrink-0"
                    title={(() => {
                      const ind = Math.round((satirKampanya.get(s.key) ?? []).reduce((a, k) => a + k.tutar, 0) * 100) / 100
                      return ind > 0
                        ? `Fiyatı değiştirmek için tıklayın — kampanya sonrası birim: ${para(Math.max(0, s.birimFiyat - ind / s.miktar))} ₺`
                        : 'Fiyatı değiştirmek için tıklayın'
                    })()}
                    onClick={() => setSantral({ key: s.key, tip: 'fiyat', deger: String(s.birimFiyat).replace('.', ',') })}
                  >
                    {para(s.birimFiyat)}
                  </button>
                  {(() => {
                    const kirilim = satirKampanya.get(s.key) ?? []
                    const brut = s.miktar * s.birimFiyat
                    const ind = Math.round(kirilim.reduce((a, k) => a + k.tutar, 0) * 100) / 100
                    if (ind <= 0) {
                      return (
                        <span className="!inline-flex !items-center !px-2.5 !py-1 !rounded-full !bg-green-100 !text-green-800 !text-[13px] !font-bold !tabular-nums !flex-shrink-0">
                          {para(brut)} ₺
                        </span>
                      )
                    }
                    return (
                      <span
                        className="!flex !flex-col !items-end !gap-0.5 !flex-shrink-0 !min-w-[96px]"
                        title={kirilim.map((k) => `${k.ad}: −${para(k.tutar)} ₺`).join('\n')}
                      >
                        <span className="!inline-flex !items-center !px-2.5 !py-1 !rounded-full !bg-green-100 !text-green-800 !text-[13px] !font-bold !tabular-nums">
                          {para(Math.max(0, brut - ind))} ₺
                        </span>
                        <span className="!inline-flex !items-center !gap-1 !text-[10px] !leading-none">
                          <span className="!text-[#9ca3af] !line-through !tabular-nums">{para(brut)}</span>
                          <span className="!text-green-700 !font-bold !tabular-nums">−{para(ind)} ₺</span>
                        </span>
                      </span>
                    )
                  })()}
                  <Button
                    danger
                    type="text"
                    title="Satırı sil"
                    onClick={() => satirSil(s.key)}
                    className="!flex-shrink-0 [&_.anticon]:!text-[14px]"
                    icon={<DeleteOutlined />}
                  />
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Satır 2: kampanyalar + ödeme yöntemleri + işlemler */}
      <div className="!flex !gap-2" style={{ flex: '1 1 50%', minHeight: 0 }}>
        {/* Kampanyalar */}
        <div className={panelSinif} style={{ width: '13%', minWidth: 150 }}>
          <div className={ustBar}>
            <TagOutlined className="!text-amber-500" />
            <span className="!text-[10px] !font-bold !uppercase !text-[#333]">Kampanyalar</span>
          </div>
          <div className="!p-2 !flex !flex-col !gap-1.5 !overflow-auto !min-h-0">
            {(() => {
              const izlemeler = takipOzeti.izlemeler
              if (!izlemeler.length) {
                return (
                  <div className="!text-[11px] !text-[#9ca3af]">
                    {sepet.length === 0 ? (
                      <>Ürün okutun —<br />kampanyalar okuttukça burada görünür.</>
                    ) : (
                      'Okutulan ürünlerde kampanya yok.'
                    )}
                  </div>
                )
              }
              return izlemeler.map((iz) => {
                const k = kampanyalar.find((x) => x.id === iz.kampanyaId)
                const detay = !k
                  ? ''
                  : k.tip === 'yuzde'
                    ? `%${k.yuzdeOrani ?? 0}`
                    : k.tip === 'tutar'
                      ? `${para(k.indirimTutari ?? 0)} ₺${k.minSepetTutari ? ` (min ${para(k.minSepetTutari)} ₺)` : ''}`
                      : `${k.alimAdedi} Al ${k.odemeAdedi} Öde`
                const uygulandiMi = uygulananKampanyaIds.includes(iz.kampanyaId)
                const aktif = uygulananOzet.izlemeler.find((z) => z.kampanyaId === iz.kampanyaId)
                const potansiyel = onizlemeHaritasi.get(iz.kampanyaId) ?? null
                const calisiyor = uygulandiMi && !!aktif?.uygulandi
                const hazir = !uygulandiMi && !!potansiyel?.uygulandi
                const tiklanabilir = uygulandiMi || hazir
                return (
                  <div
                    key={iz.kampanyaId}
                    onClick={() => tiklanabilir && kampanyaTikla(iz)}
                    className={`!p-2 !rounded-md !border !transition-colors ${
                      calisiyor
                        ? '!border-green-400 !bg-green-50/80'
                        : uygulandiMi
                          ? '!border-amber-300 !bg-amber-50/70'
                          : hazir
                            ? '!border-amber-300 !bg-amber-50 !cursor-pointer hover:!border-amber-500 hover:!shadow-sm'
                            : '!border-gray-200 !bg-gray-50'
                    }`}
                    title={tiklanabilir ? (uygulandiMi ? 'Uygulamayı gör / kaldır' : 'Uygulamak için tıkla') : iz.kampanyaKod}
                  >
                    <div className="!flex !items-start !justify-between !gap-1">
                      <div className="!text-[11px] !font-bold !text-gray-700 !leading-tight !truncate" title={iz.kampanyaAd}>{iz.kampanyaAd}</div>
                      {calisiyor && <span className="!text-[11px] !font-extrabold !text-green-700 !tabular-nums !flex-shrink-0">−{para(aktif!.toplamIndirim)} ₺</span>}
                      {hazir && (
                        <span className="!text-[11px] !font-bold !text-amber-600 !tabular-nums !flex-shrink-0" title="Onaylayınca uygulanacak">−{para(potansiyel!.toplamIndirim)} ₺</span>
                      )}
                      {uygulandiMi && !calisiyor && (
                        <span className="!text-[10px] !font-bold !text-amber-600 !uppercase !tracking-wide !flex-shrink-0">durdu</span>
                      )}
                    </div>
                    <div className="!text-[10px] !text-gray-500 !mt-0.5">{detay || KAMPANYA_TIP_AD[iz.tip]}</div>
                    {iz.urunler.slice(0, 3).map((u) => {
                      const aInd = calisiyor ? (aktif?.urunler.find((a) => a.key === u.key)?.indirim ?? 0) : 0
                      return (
                        <div key={u.key} className="!text-[10px] !flex !justify-between !gap-1 !mt-0.5">
                          <span className="!truncate !text-gray-500" title={u.ad || u.kod}>
                            {u.ad || u.kod} <span className="!font-bold">×{u.adet}</span>
                          </span>
                          {aInd > 0 && <span className="!text-green-700 !font-semibold !tabular-nums !flex-shrink-0">−{para(aInd)} ₺</span>}
                        </div>
                      )
                    })}
                    {iz.urunler.length > 3 && <div className="!text-[10px] !text-gray-400">+{iz.urunler.length - 3} ürün daha</div>}
                    {!calisiyor && iz.ilerleme && iz.ilerleme.okunan > 0 && (
                      <div className="!text-[10px] !font-semibold !mt-1">
                        {iz.ilerleme.kalan > 0 ? (
                          <span className="!text-amber-700">
                            {iz.ilerleme.okunan}/{iz.ilerleme.grup} ürün — hak için {iz.ilerleme.kalan} ürün daha
                          </span>
                        ) : (
                          <span className="!text-green-700">{iz.ilerleme.tamamlananGrup}. hak tamamlandı ✓</span>
                        )}
                      </div>
                    )}
                    {!calisiyor && iz.esik && !iz.esik.asildi && iz.esik.min > 0 && (
                      <div className="!text-[10px] !text-amber-700 !font-semibold !mt-1">
                        Eşik: {para(iz.esik.tutar)} / {para(iz.esik.min)} ₺
                      </div>
                    )}
                    {hazir && <div className="!text-[10px] !font-bold !text-amber-700 !uppercase !tracking-wide !mt-1">▶ Uygulamak için tıkla</div>}
                    {calisiyor && <div className="!text-[10px] !font-bold !text-green-700 !mt-1">Uygulandı — görmek/kaldırmak için tıkla</div>}
                    {uygulandiMi && !calisiyor && <div className="!text-[10px] !font-semibold !text-amber-700 !mt-1">Şartlar şu an sağlanmıyor — kaldırmak için tıkla</div>}
                  </div>
                )
              })
            })()}
            {indirim > 0 && (
              <div className="!mt-auto !pt-1 !border-t !border-green-200 !text-[11px] !font-bold !text-green-700 !flex !justify-between">
                <span>Uygulanan indirim</span>
                <span className="!tabular-nums">−{para(indirim)} ₺</span>
              </div>
            )}
          </div>
        </div>

        {/* Ödeme yöntemleri */}
        <div className={panelSinif} style={{ flex: '1 1 0%', minWidth: 260 }}>
          <div className={`${ustBar} !justify-between`}>
            <div className="!flex !items-center !gap-2">
              <WalletOutlined className="!text-amber-500" />
              <span className="!text-[10px] !font-bold !uppercase !text-[#333]">Ödeme Yöntemleri</span>
            </div>
            <span className="!text-[11px] !text-gray-600">
              Toplam: <b className="!tabular-nums">{para(toplam)}</b>
              {indirim > 0 && (
                <span title="Onaylanan kampanya iskontosu — tahsilat net üzerinden alınır"> · Kampanya: <b className="!tabular-nums !text-green-700">−{para(indirim)}</b></span>
              )}
              {' · '}Ödenen: <b className="!tabular-nums">{para(odenen)}</b> · Kalan:{' '}
              <b className={`!tabular-nums ${kalan > 0 ? '!text-red-600' : '!text-green-700'}`}>{para(Math.max(0, kalan))}</b>
            </span>
          </div>
          <div className="!flex !flex-col !flex-1 !min-h-0">
            <div className="!flex !flex-1 !min-h-0">
              {/* Sol: yöntem seçimi */}
              <div className="!w-1/2 !p-2 !overflow-auto !grid !grid-cols-2 !gap-2 !content-start !min-h-0 !border-r !border-gray-100">
                {sekiller.length === 0 && <div className="!col-span-2 !text-[11px] !text-[#9ca3af]">Tanımlı ödeme şekli yok — Muhasebe → Tanımlamalar → Ödeme Şekilleri.</div>}
                {sekiller.map((sk) => (
                  <button
                    key={sk.id}
                    onClick={() => odemeEkle(sk.id)}
                    className={`!px-2.5 !py-2 !rounded-lg !border-2 !bg-white hover:!shadow-md !transition-all !cursor-pointer !min-h-[48px] !flex !items-center !justify-between !gap-1 ${
                      sonOdemeSekilId === sk.id ? '!border-green-600 !bg-green-50/70' : '!border-gray-200 hover:!border-green-400'
                    }`}
                    title="Girilen tutarla (boşsa kalanla) ödeme ekler"
                  >
                    <span className={`!text-[12px] !font-bold !truncate ${sonOdemeSekilId === sk.id ? '!text-green-700' : '!text-gray-800'}`}>{sk.ad}</span>
                    {sonOdemeSekilId === sk.id && <CheckCircleFilled className="!text-green-600 !flex-shrink-0" />}
                  </button>
                ))}
              </div>
              {/* Sağ: hesap makinası */}
              <div className="!w-1/2 !p-2 !flex !flex-col !gap-1.5 !min-h-0 !overflow-auto">
                <div className="!flex !items-center !gap-1">
                  <div className="!flex-1 !text-right !text-[16px] !font-bold !tabular-nums !px-2 !py-2 !bg-amber-50 !border !border-amber-200 !rounded-md !truncate" title="Tutar gir, sonra ödeme yöntemine tıkla">
                    {hesapDeger || '0'} <span className="!text-[10px] !font-normal !text-gray-400">₺</span>
                  </div>
                  <Button className="!h-[42px] !px-2.5 !font-bold !text-red-500" onClick={() => hesapTus('C')} title="Temizle">C</Button>
                </div>
                <div className="!grid !grid-cols-3 !gap-1.5 !mt-1">
                  {['7', '8', '9', '4', '5', '6', '1', '2', '3', ',', '0', '⌫'].map((t) => (
                    <Button key={t} onClick={() => hesapTus(t)} className="!h-[42px] !text-[16px] !font-bold">
                      {t}
                    </Button>
                  ))}
                </div>
                <div className="!text-[10px] !text-gray-400 !text-center !mt-auto">Tutarı yaz → ödeme yöntemine tıkla</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tutarlar */}
        <div className={panelSinif} style={{ width: '18%', minWidth: 220 }}>
          <div className={ustBar}>
            <span className="!text-[10px] !font-bold !uppercase !text-[#333]">Tutarlar</span>
          </div>
          <div className="!p-3 !flex !flex-col !gap-2 !flex-1 !min-h-0">
            <div className="!flex !items-center !justify-between !text-[12px] !text-gray-600">
              <span>Toplam Tutar</span>
              <b className="!tabular-nums">{para(toplam)} ₺</b>
            </div>
            {indirim > 0 && (
              <div className="!flex !items-center !justify-between !text-[12px] !text-green-700">
                <span title="Onaylanan kampanya iskontosu — tahsilat net üzerinden alınır">Kampanya indirimi</span>
                <b className="!tabular-nums">-{para(indirim)} ₺</b>
              </div>
            )}
            {kdvGruplari.map((g) => (
              <div key={g.oran ?? 'tan'} className="!flex !items-center !justify-between !text-[11px] !text-gray-400">
                <span title={`Matrah: ${para(g.matrah)} ₺`}>KDV (dahil, {g.oran == null ? 'oran yok' : `%${g.oran}`})</span>
                <span className="!tabular-nums">{g.kdv == null ? '—' : `${para(g.kdv)} ₺`}</span>
              </div>
            ))}
            <div className="!border-t !border-gray-200 !pt-2 !flex !flex-col !gap-2">
              <div className="!flex !items-center !justify-between !text-[13px] !font-bold !text-gray-800">
                <span className="!uppercase !tracking-wide">Genel Toplam</span>
                <span className="!tabular-nums !text-[15px]">{para(genelToplam)} ₺</span>
              </div>
              <div className="!flex !items-center !justify-between">
                <span className="!text-[12px] !font-bold !uppercase !tracking-wide !text-gray-600">Ödenecek</span>
                <span className={`!tabular-nums !text-[17px] !font-extrabold ${odenecek > 0 ? '!text-red-600' : '!text-green-600'}`}>{para(Math.max(0, odenecek))} ₺</span>
              </div>
            </div>
            {odemeler.length > 0 && (
              <div className="!flex !flex-col !gap-1 !border-t !border-gray-100 !pt-2">
                {odemeler.map((o) => (
                  <div key={o.key} className="!flex !items-center !justify-between !text-[11px] !text-green-700">
                    <span className="!inline-flex !items-center !gap-1.5">
                      {sekiller.find((s) => s.id === o.odemeSekliId)?.ad ?? '?'} ile
                      <button className="!cursor-pointer !border-0 !bg-transparent !text-gray-300 hover:!text-red-500 !p-0 !text-[10px]" title="Ödemeyi sil" onClick={() => silOdeme(o.key)}>
                        ✕
                      </button>
                    </span>
                    <b className="!tabular-nums">{para(o.tutar)} ₺</b>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* İşlemler */}
        <div className={panelSinif} style={{ width: '18%', minWidth: 220 }}>
          <div className={ustBar}>
            <span className="!text-[10px] !font-bold !uppercase !text-[#333]">İşlemler</span>
          </div>
          <div className="!p-2 !flex-1 !min-h-0 !grid !grid-cols-2 !grid-rows-2 !gap-2 [&>.ant-btn]:!h-full [&>.ant-btn]:!whitespace-normal">
            <Button size="large" icon={<PlusOutlined />} onClick={yeniSatis} className="!flex !flex-col !gap-1 !text-[12px] !font-bold">
              Yeni Satış
            </Button>
            <Button size="large" icon={<RollbackOutlined />} onClick={acTarihceModal} className="!flex !flex-col !gap-1 !text-[12px] !font-bold">
              İade
            </Button>
            <Button
              size="large"
              type="primary"
              icon={<CheckCircleOutlined />}
              loading={saving}
              disabled={!sepet.length || kalan !== 0}
              onClick={satisiTamamla}
              className="!flex !flex-col !gap-1 !text-[13px] !font-bold !bg-green-600 !border-green-600 hover:!bg-green-700 hover:!border-green-700 !col-span-2"
            >
              SATIŞ
            </Button>
          </div>
        </div>
      </div>
      </Spin>

      {/* Müşteri modalı */}
      <Modal open={musteriModal} title="Müşteri Ara / Liste" onCancel={() => setMusteriModal(false)} footer={null} width={640} destroyOnHidden>
        <Input.Search ref={aramaRef} placeholder="Kod veya ada göre ara" value={cariArama} onChange={(e) => setCariArama(e.target.value)} className="!mb-2" />
        <Table
          size="small"
          rowKey="id"
          dataSource={cariListe}
          pagination={{ pageSize: 8, showSizeChanger: false }}
          columns={
            [
              { title: 'Kod', dataIndex: 'kod', width: 130 },
              { title: 'Ad', dataIndex: 'ad' },
              { title: 'Telefon', dataIndex: 'telefon', width: 130 },
              {
                title: '',
                key: 'sec',
                width: 70,
                render: (_: unknown, r: CariHesap) => <Button size="small" type="primary" onClick={() => cariSec(r)}>Seç</Button>,
              },
            ] as ColumnsType<CariHesap>
          }
          onRow={(r) => ({ onDoubleClick: () => cariSec(r), style: { cursor: 'pointer' } })}
        />
      </Modal>

      {/* Yeni müşteri (cari kartı) modalı */}
      <Modal
        open={yeniCariModal}
        title="Yeni Müşteri — Cari Hesap Kartı"
        onCancel={() => setYeniCariModal(false)}
        footer={<Button onClick={() => setYeniCariModal(false)}>Kapat</Button>}
        width={980}
        destroyOnHidden
        styles={{ body: { height: '72vh', overflow: 'hidden', padding: 8 } }}
      >
        <CariHesapKarti
          isNew
          varsayilanKod={yeniCariKod}
          varsayilanCariTipi="Müşteri"
          onSaved={(k) => cariSec(k)}
        />
      </Modal>

      {/* Miktar / fiyat tuş takımı */}
      <Modal
        open={!!santral}
        title={santral?.tip === 'miktar' ? 'Miktar Gir' : 'Birim Fiyat Gir (₺)'}
        onCancel={() => setSantral(null)}
        footer={
          <div className="!flex !justify-between">
            <Button onClick={() => setSantral(null)}>İptal</Button>
            <Button type="primary" onClick={santralKaydet}>Tamam</Button>
          </div>
        }
        width={300}
        destroyOnHidden
      >
        <div className="!text-center !text-[26px] !font-bold !tabular-nums !py-2.5 !mb-3 !bg-amber-50 !border !border-amber-200 !rounded-md">
          {santral?.deger || '0'}
        </div>
        <div className="!grid !grid-cols-3 !gap-1.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'].map((t) => (
            <Button
              key={t}
              size="large"
              disabled={t === ',' && santral?.tip === 'miktar'}
              onClick={() => santralTus(t)}
              className={t === '⌫' ? '!bg-red-50 !border-red-200' : undefined}
              style={{ fontSize: 18, fontWeight: 700 }}
            >
              {t}
            </Button>
          ))}
        </div>
        <div className="!text-[10px] !text-gray-400 !text-center !mt-2">Klavyeden de yazabilirsiniz — Enter: tamam, Esc: iptal</div>
      </Modal>

      {/* Ürün modalı */}
      <Modal open={urunModal} title="Ürün Listesi" onCancel={() => setUrunModal(false)} footer={null} width={680} destroyOnHidden>
        <Input.Search placeholder="Kod veya ada göre ara" value={urunArama} onChange={(e) => setUrunArama(e.target.value)} className="!mb-2" />
        <Table
          size="small"
          rowKey="id"
          dataSource={filtreliMalzemeler}
          pagination={{ pageSize: 8, showSizeChanger: false }}
          columns={
            [
              { title: 'Kod', dataIndex: 'kod', width: 150 },
              { title: 'Ad', dataIndex: 'ad', ellipsis: true },
              {
                title: '',
                key: 'ek',
                width: 90,
                render: (_: unknown, m: Malzeme) => (
                  <Button size="small" onClick={() => sepeteEkle({ id: m.id, kod: m.kod, ad: m.ad, fiyat: null, kampanyaGrubu: m.kampanyaGrubu, kdv: kdvOraniniCoz(m.kdvGenel) })}>Sepete Ekle</Button>
                ),
              },
            ] as ColumnsType<Malzeme>
          }
          onRow={(m) => ({ onDoubleClick: () => sepeteEkle({ id: m.id, kod: m.kod, ad: m.ad, fiyat: null, kampanyaGrubu: m.kampanyaGrubu, kdv: kdvOraniniCoz(m.kdvGenel) }) })}
        />
      </Modal>

      {/* Kampanya önizleme / onay modalı */}
      <Modal
        open={!!kampanyaModali}
        title={kampanyaModali ? `${kampanyaModali.uygulandiMi ? 'Uygulanmış Kampanya' : 'Kampanya Uygulama Önizleme'}` : ''}
        onCancel={() => setKampanyaModali(null)}
        width={520}
        destroyOnHidden
        footer={
          kampanyaModali?.uygulandiMi
            ? [
                <Button key="v" onClick={() => setKampanyaModali(null)}>Kapat</Button>,
                <Button key="k" danger type="primary" onClick={kampanyaKaldir}>Kampanyayı Kaldır</Button>,
              ]
            : [
                <Button key="v" onClick={() => setKampanyaModali(null)}>Vazgeç</Button>,
                <Button key="t" type="primary" onClick={kampanyaUygula}>Tamam, Uygula</Button>,
              ]
        }
      >
        {kampanyaModali &&
          (() => {
            const iz = kampanyaModali.izleme
            const k = kampanyalar.find((x) => x.id === kampanyaModali.id)
            const kural = !k
              ? iz.kampanyaAd
              : k.tip === 'yuzde'
                ? `Kapsamdaki ürünlere %${k.yuzdeOrani ?? 0} indirim uygulanacak.`
                : k.tip === 'tutar'
                  ? `Sepet toplamuna ${para(k.indirimTutari ?? 0)} ₺ indirim${k.minSepetTutari ? ` (min. ${para(k.minSepetTutari)} ₺ sepet)` : ''} uygulanacak.`
                  : `${k.alimAdedi} Al ${k.odemeAdedi} Öde — ${iz.ilerleme?.tamamlananGrup ?? 0} hak kazanıldı${iz.ilerleme && iz.ilerleme.kalan > 0 ? `, sonraki hak için ${iz.ilerleme.kalan} ürün daha` : ''}.`
            return (
              <div className="!flex !flex-col !gap-3 !pt-1">
                <div className="!text-[12px] !text-gray-600 !bg-amber-50/70 !border !border-amber-100 !rounded !p-2.5">
                  <b>{iz.kampanyaAd}</b> <span className="!text-gray-400">({iz.kampanyaKod})</span>
                  <div className="!mt-0.5">{kural}</div>
                </div>
                <div className="!border !border-gray-200 !rounded !overflow-hidden">
                  <div className="!grid !grid-cols-[1fr_auto_auto] !gap-2 !bg-gray-50 !px-3 !py-1.5 !text-[11px] !font-bold !text-gray-500 !uppercase !tracking-wide">
                    <span>Ürün</span>
                    <span className="!text-right">Miktar</span>
                    <span className="!text-right !w-24">İndirim</span>
                  </div>
                  <div className="!max-h-[240px] !overflow-auto">
                    {iz.urunler.map((u) => (
                      <div key={u.key} className="!grid !grid-cols-[1fr_auto_auto] !gap-2 !px-3 !py-1.5 !text-[12px] !border-t !border-gray-100 !items-center">
                        <span className="!truncate" title={u.ad || u.kod}>
                          {u.ad || u.kod} {u.kod && <span className="!text-gray-400 !text-[11px]">({u.kod})</span>}
                        </span>
                        <span className="!text-right !tabular-nums !font-semibold">{u.adet}</span>
                        <span className="!text-right !tabular-nums !w-24 !font-semibold !text-green-700">{u.indirim > 0 ? `−${para(u.indirim)} ₺` : '—'}</span>
                      </div>
                    ))}
                  </div>
                  <div className="!grid !grid-cols-[1fr_auto_auto] !gap-2 !px-3 !py-2 !text-[12px] !border-t !border-gray-200 !bg-green-50/60 !font-bold !items-center">
                    <span>Toplam indirim</span>
                    <span />
                    <span className="!text-right !tabular-nums !w-24 !text-green-700">−{para(iz.toplamIndirim)} ₺</span>
                  </div>
                </div>
                {!kampanyaModali.uygulandiMi && (
                  <div className="!text-[11px] !text-gray-400">“Tamam, Uygula” ile bu indirim sepetteki yukarıdaki ürünlere işlenir. Sepet değişirse tutar güncellenir.</div>
                )}
              </div>
            )
          })()}
      </Modal>

      {/* Stok modalı */}
      <Modal open={stokModal} title="Stok Durumu" onCancel={() => setStokModal(false)} footer={null} width={720} destroyOnHidden>
        <Input placeholder="Malzeme kodu filtresi" value={stokMalzeme} onChange={(e) => setStokMalzeme(e.target.value)} className="!mb-2" />
        <Table
          size="small"
          rowKey={(r) => `${r.depoKod}-${r.malzemeKod}`}
          dataSource={filtreliStok}
          pagination={{ pageSize: 8, showSizeChanger: false }}
          columns={
            [
              { title: 'Depo', dataIndex: 'depoAd', width: 160 },
              { title: 'Malzeme', dataIndex: 'malzemeAd', ellipsis: true },
              { title: 'Kg', dataIndex: 'kg', width: 90, align: 'right', render: (v: number) => Math.round((v || 0) * 1000) / 1000 },
              { title: 'Mt', dataIndex: 'mt', width: 90, align: 'right', render: (v: number) => Math.round((v || 0) * 1000) / 1000 },
              { title: 'Adet', dataIndex: 'adet', width: 90, align: 'right' },
            ] as ColumnsType<DepoBazliStokSatir>
          }
        />
      </Modal>

      {/* Tarihçe modalı */}
      <Modal open={tarihceModal} title={`Satış Geçmişi — ${cari?.ad ?? ''}`} onCancel={() => setTarihceModal(false)} footer={null} width={900} destroyOnHidden>
        <div className="!flex !items-center !gap-2 !mb-2">
          <DatePicker value={tarihceTarih} onChange={(v) => v && setTarihceTarih(v)} format="DD.MM.YYYY" allowClear={false} />
          <Button type="primary" loading={tarihceYukleniyor} onClick={() => tarihceYukle()}>Yükle</Button>
          <span className="!text-[12px] !text-gray-500">Seçili günün fişleri listelenir.</span>
        </div>
        <Table
          size="small"
          rowKey="id"
          dataSource={tarihce}
          loading={tarihceYukleniyor}
          pagination={{ pageSize: 8, showSizeChanger: false }}
          columns={
            [
              { title: 'Tarih', dataIndex: 'irsaliyeTarihi', width: 150, render: (v: string) => new Date(v).toLocaleString('tr-TR') },
              { title: 'İrsaliye No', dataIndex: 'irsaliyeNo', width: 120 },
              { title: 'Kalem', dataIndex: 'kalemSayisi', width: 70, align: 'right' },
              { title: 'Toplam', dataIndex: 'toplam', width: 110, align: 'right', render: (v: number) => para(v) },
              {
                title: 'Durum',
                key: 'durum',
                width: 220,
                render: (_: unknown, r: PosTarihceSatiri) => {
                  if (r.durum === 'IPTAL' || r.iptalEdildi) return <span className="!text-red-600">İptal edildi {r.iadeIrsaliyeNo ? `(${r.iadeIrsaliyeNo})` : ''}</span>
                  if (r.durum === 'KISMI') return <span className="!text-amber-600">Kısmi iade (kalan {para(r.kalanTutar ?? 0)} ₺)</span>
                  return <span className="!text-green-700">Tamamlandı</span>
                },
              },
              {
                title: '',
                key: 'aksiyon',
                width: 110,
                render: (_: unknown, r: PosTarihceSatiri) =>
                  r.durum === 'IPTAL' || r.iptalEdildi ? null : (
                    <Button size="small" danger onClick={() => iadeAc(r)}>
                      {r.durum === 'KISMI' ? 'İade / Kapat' : 'İade Et'}
                    </Button>
                  ),
              },
            ] as ColumnsType<PosTarihceSatiri>
          }
        />
      </Modal>

      <Modal
        open={iadeModal.acik}
        title={`${dgSepet.length ? 'Değişim' : 'İade'} — ${iadeModal.detay?.irsaliyeNo ?? ''}`}
        onCancel={() => !iadeModal.gonderiliyor && setIadeModal({ acik: false, yukleniyor: false, gonderiliyor: false, detay: null, miktarlar: {} })}
        onOk={iadeGonder}
        okText={dgSepet.length ? 'Değişimi Tamamla' : 'İadeyi Tamamla'}
        cancelText="Vazgeç"
        okButtonProps={{ danger: true, loading: iadeModal.gonderiliyor, disabled: !iadeModal.detay || iadeModal.detay.kalanTutar <= 0 }}
        width={860}
        destroyOnHidden
      >
        <Spin spinning={iadeModal.yukleniyor}>
          {iadeModal.detay && (
            <>
              <div className="!mb-2 !text-[12px] !text-gray-600">Kalan tutar: <b>{para(iadeModal.detay.kalanTutar)} ₺</b> (toplam {para(iadeModal.detay.toplam)} ₺, iade {para(iadeModal.detay.iadeToplam)} ₺)</div>
              <Table
                size="small"
                rowKey="id"
                pagination={false}
                dataSource={iadeModal.detay.kalemler}
                columns={[
                  { title: 'Barkod', dataIndex: 'barkod', width: 150, render: (_: string, r: any) => r.barkod || r.kod || '' },
                  { title: 'Ürün', dataIndex: 'ad', ellipsis: true, render: (v: string, r: any) => `${v}${r.renk ? ` / ${r.renk}` : ''}${r.beden ? ` / ${r.beden}` : ''}` },
                  { title: 'Satılan', dataIndex: 'miktar', width: 80, align: 'right' },
                  { title: 'İade', dataIndex: 'iadeEdilenMiktar', width: 70, align: 'right' },
                  { title: 'Kalan', dataIndex: 'kalanMiktar', width: 70, align: 'right' },
                  { title: 'Kalan Tutar', dataIndex: 'kalanTutar', width: 100, align: 'right', render: (v: number) => para(v) },
                  {
                    title: 'İade Adedi',
                    key: 'iade',
                    width: 140,
                    render: (_: unknown, r: any) => (
                      <div className="!flex !gap-1 !items-center">
                        <InputNumber
                          min={0}
                          max={r.kalanMiktar}
                          value={iadeModal.miktarlar[r.id] ?? 0}
                          disabled={r.kalanMiktar <= 0}
                          size="small"
                          style={{ width: 80 }}
                          onChange={(v) => setIadeModal((s) => ({ ...s, miktarlar: { ...s.miktarlar, [r.id]: Number(v ?? 0) } }))}
                        />
                        <Button size="small" disabled={r.kalanMiktar <= 0} onClick={() => setIadeModal((s) => ({ ...s, miktarlar: { ...s.miktarlar, [r.id]: r.kalanMiktar } }))}>Tümü</Button>
                      </div>
                    ),
                  },
                ]}
              />
              <div className="!mt-3 !border-t !border-gray-200 !pt-2">
                <div className="!text-[11px] !font-bold !text-gray-700 !mb-1">
                  Ürün değişimi (opsiyonel) — iadeye karşılık yeni ürün okutun; fiyat farkı kasaya işlenir
                </div>
                <div className="!flex !gap-1 !mb-2">
                  <Input
                    size="small"
                    placeholder="Değişilecek ürün barkod / kod"
                    value={dgKod}
                    onChange={(e) => setDgKod(e.target.value.toUpperCase())}
                    onPressEnter={dgUrunEkle}
                    className="!w-72 !text-[12px]"
                  />
                  <Button size="small" type="primary" loading={dgEkleniyor} onClick={dgUrunEkle}>Ekle</Button>
                </div>
                {dgSepet.length > 0 && (
                  <>
                    <Table
                      size="small"
                      rowKey="key"
                      pagination={false}
                      dataSource={dgSepet}
                      columns={[
                        { title: 'Ürün', dataIndex: 'ad', ellipsis: true, render: (v: string, r: DegSimSatir) => `${v}${r.renk ? ` / ${r.renk}` : ''}${r.ebat ? ` / ${r.ebat}` : ''}` },
                        {
                          title: 'Adet',
                          key: 'miktar',
                          width: 90,
                          render: (_: unknown, r: DegSimSatir) => (
                            <InputNumber size="small" min={1} value={r.miktar} style={{ width: 70 }} onChange={(v) => dgMiktarDegis(r.key, Number(v ?? 1))} />
                          ),
                        },
                        {
                          title: 'Birim Fiyat',
                          key: 'fiyat',
                          width: 120,
                          render: (_: unknown, r: DegSimSatir) => (
                            <InputNumber size="small" min={0} value={r.birimFiyat} style={{ width: 100 }} onChange={(v) => dgFiyatDegis(r.key, Number(v ?? 0))} />
                          ),
                        },
                        { title: 'Tutar', key: 'tutar', width: 100, align: 'right', render: (_: unknown, r: DegSimSatir) => para(r.miktar * r.birimFiyat) },
                        { title: '', key: 'sil', width: 40, render: (_: unknown, r: DegSimSatir) => <Button size="small" danger onClick={() => dgKalemSil(r.key)}>✕</Button> },
                      ]}
                    />
                    <div className="!mt-2 !flex !flex-col !gap-0.5 !text-[12px] !items-end">
                      <span className="!text-gray-600">Dönüş tutarı: <b>{para(dgIadeTahmini)} ₺</b></span>
                      <span className="!text-gray-600">Yeni ürünler: <b>{para(dgYeniTutar)} ₺</b></span>
                      {dgFark > 0 && <span className="!font-bold !text-red-600">Fark tahsilatı (nakit): {para(dgFark)} ₺</span>}
                      {dgFark < 0 && <span className="!font-bold !text-green-700">Müşteriye nakit iade: {para(Math.abs(dgFark))} ₺</span>}
                      {dgFark === 0 && <span className="!text-gray-500">Fark yok — kasa hareketi üretilmeyecek</span>}
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </Spin>
      </Modal>
    </div>
  )
}
