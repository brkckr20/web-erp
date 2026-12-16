'use client'

import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { Button, Input, InputNumber, Select, Table, App, Tag, Card, DatePicker } from 'antd'
import dayjs from 'dayjs'
import type { ColumnsType } from 'antd/es/table'
import type { MouseEvent as RMouseEvent, ThHTMLAttributes } from 'react'
import { ScanOutlined, ScissorOutlined, ToolOutlined, InboxOutlined, FireOutlined, CheckCircleOutlined, DeleteOutlined, SearchOutlined, ArrowUpOutlined, ArrowDownOutlined } from '@ant-design/icons'
import type { Islem } from '../../lib/islem-api'
import { islemApi } from '../../lib/islem-api'
import { rotaApi, type Rota } from '../../lib/rota-api'
import { siparisApi, type Siparis } from '../../lib/siparis-api'
import { uretimHareketApi, type UretimHareket as ApiUretimHareket } from '../../lib/uretim-hareket-api'
import { barkodApi } from '../../lib/barkod-api'
import { malzemeApi } from '../../lib/malzeme-api'
import { malzemeEkApi } from '../../lib/malzeme-ek-api'
import { parametreApi } from '../../lib/parametre-api'
import { kesimApi, type Kesim } from '../../lib/kesim-api'
import { useAuth } from '@/context/AuthContext'
import { dovizApi, getMerkezKurTipi, kurDegeri, type DovizKuruSatir, type KurTipi } from '../../lib/doviz-api'
import SearchableCariSelect from '@/components/shared/SearchableCariSelect'

export interface UretimHareket {
  id: number
  siparisNo: string
  modelKod: string
  modelAd: string
  renkAd: string
  beden: string
  rotaKod?: string | null
  rotaOperasyonId?: number | null
  islemKod: string
  islemAd: string
  yon: 'gidis' | 'gelis'
  miktar: number
  kalite: string
  birimFiyat: number | null
  dovizCinsi: string
  dovizKuru: number | null
  cariKod: string | null
  cariAd: string | null
  tarih: string
  aciklama: string
  barkod: string
  kayitYapan: string
}

interface SiparisKalemBilgi {
  modelId?: number | null
  modelKod: string
  modelAd: string
  operasyonKodu?: string | null
  renkler: { renkAd: string; renkLabel: string; bedenler: { beden: string; siparisAdet: number }[] }[]
}

interface SiparisBilgi {
  siparisNo: string
  modeller: SiparisKalemBilgi[]
}

interface IslemSecenegi {
  id: number | null
  kod: string
  ad: string
  sira: number
  birim: string | null
  birimFiyat: number | null
}

const islemIconlari: Record<string, React.ReactNode> = {
  KESIM: <ScissorOutlined />,
  DIKIM: <ToolOutlined />,
  PAKET: <InboxOutlined />,
  UTU: <FireOutlined />,
  KALITE: <CheckCircleOutlined />,
}

const islemRenkleri: Record<string, string> = {
  KESIM: '#1890ff',
  DIKIM: '#52c41a',
  PAKET: '#faad14',
  UTU: '#ff4d4f',
  KALITE: '#722ed1',
}

const mockKurlar: DovizKuruSatir[] = [
  { dovizKodu: 'USD', dovizAd: 'Amerikan Doları', alisKuru: 34.25, satisKuru: 34.32, efektifAlis: null, efektifSatis: null, tarih: null },
  { dovizKodu: 'EUR', dovizAd: 'Euro', alisKuru: 37.10, satisKuru: 37.22, efektifAlis: null, efektifSatis: null, tarih: null },
  { dovizKodu: 'GBP', dovizAd: 'İngiliz Sterlini', alisKuru: 43.50, satisKuru: 43.68, efektifAlis: null, efektifSatis: null, tarih: null },
]

function BoyutlandirilabilirBaslik({
  width,
  onResize,
  children,
  ...restProps
}: ThHTMLAttributes<HTMLTableCellElement> & { width?: number; onResize?: (genislik: number) => void }) {
  const basla = (e: RMouseEvent<HTMLSpanElement>) => {
    e.preventDefault()
    e.stopPropagation()
    const baslangicX = e.clientX
    const baslangicGenislik = width ?? 0
    const hucre = e.currentTarget.parentElement as HTMLTableCellElement | null
    let sonGenislik = baslangicGenislik
    const hareket = (ev: MouseEvent) => {
      sonGenislik = Math.max(50, baslangicGenislik + ev.clientX - baslangicX)
      if (hucre) hucre.style.width = `${sonGenislik}px`
    }
    const bitir = () => {
      document.removeEventListener('mousemove', hareket)
      document.removeEventListener('mouseup', bitir)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      onResize?.(sonGenislik)
    }
    document.addEventListener('mousemove', hareket)
    document.addEventListener('mouseup', bitir)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  return (
    <th {...restProps} style={{ ...restProps.style, position: 'relative' }}>
      {children}
      {width != null && onResize && (
        <span
          onMouseDown={basla}
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 top-0 z-10 h-full w-1.5 cursor-col-resize select-none hover:bg-blue-400/40"
        />
      )}
    </th>
  )
}

export default function UretimHareketGirisi() {
  const { message, modal } = App.useApp()
  const { kullanici } = useAuth()
  const [hareketler, setHareketler] = useState<UretimHareket[]>([])
  const [barkodInput, setBarkodInput] = useState('')
  const barkodRef = useRef<HTMLInputElement>(null)

  const [siparisler, setSiparisler] = useState<SiparisBilgi[]>([])
  const [islemler, setIslemler] = useState<Islem[]>([])
  const [rotalar, setRotalar] = useState<Rota[]>([])
  const [seciliRotaKod, setSeciliRotaKod] = useState<string>('')
  const [veriYukleniyor, setVeriYukleniyor] = useState(false)
  const [hareketYukleniyor, setHareketYukleniyor] = useState(false)
  const [kaydediyor, setKaydediyor] = useState(false)

  const [seciliSiparis, setSeciliSiparis] = useState<string>('')
  const [seciliModel, setSeciliModel] = useState<string>('')
  const [seciliRenk, setSeciliRenk] = useState<string>('')
  const [seciliBeden, setSeciliBeden] = useState<string>('')
  const [seciliIslem, setSeciliIslem] = useState<string>('')
  const [yon, setYon] = useState<'gidis' | 'gelis'>('gidis')
  const [kalite, setKalite] = useState<string>('Sağlam')
  const [birimFiyat, setBirimFiyat] = useState<number | null>(null)
  const [cariKod, setCariKod] = useState<string>('')
  const [cariAd, setCariAd] = useState<string>('')
  const [aciklama, setAciklama] = useState('')
  const [duzenlenenId, setDuzenlenenId] = useState<number | null>(null)
  const [tarih, setTarih] = useState(dayjs())
  const [tarihAraligi, setTarihAraligi] = useState<[ReturnType<typeof dayjs>, ReturnType<typeof dayjs>] | null>(null)
  const [kolonGenislikleri, setKolonGenislikleri] = useState<Record<string, number>>({})
  const [bedenAdetler, setBedenAdetler] = useState<Record<string, number | null>>({})
  const [dovizCinsi, setDovizCinsi] = useState<string>('TL')
  const [dovizKuru, setDovizKuru] = useState<number | null>(1)
  const [modelGorselUrl, setModelGorselUrl] = useState<string | null>(null)
  const [kurlar, setKurlar] = useState<DovizKuruSatir[]>([])
  const [kurTipi, setKurTipi] = useState<KurTipi>('satis')

  const efektikKurlar = kurlar.length > 0 ? kurlar : mockKurlar

  useEffect(() => {
    dovizApi.getSonKurlar().then(setKurlar).catch(() => setKurlar(mockKurlar))
    getMerkezKurTipi().then(setKurTipi).catch(() => {})
  }, [])

  useEffect(() => {
    if (dovizCinsi === 'TL') {
      setDovizKuru(1)
    } else {
      const k = efektikKurlar.find((k) => k.dovizKodu === dovizCinsi)
      const kur = kurDegeri(k, kurTipi)
      if (kur != null) setDovizKuru(kur)
    }
  }, [dovizCinsi, kurlar, kurTipi])

  useEffect(() => {
    setVeriYukleniyor(true)
    Promise.all([
      siparisApi.uretimHareketList().then((liste) => (liste ?? []).map(normalizeSiparis)),
      islemApi.list(1).catch(() => [] as Islem[]),
      rotaApi.list().catch(() => [] as Rota[]),
    ])
      .then(([s, i, r]) => {
        setSiparisler(s)
        setIslemler(i)
        setRotalar(r)
      })
      .catch(() => message.error('Sipariş / işlem / rota verileri yüklenemedi'))
      .finally(() => setVeriYukleniyor(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const hareketYukle = useCallback(async () => {
    setHareketYukleniyor(true)
    try {
      const liste = await uretimHareketApi.list({
        baslangic: tarihAraligi?.[0]?.startOf('day').toISOString(),
        bitis: tarihAraligi?.[1]?.endOf('day').toISOString(),
      })
      setHareketler((liste ?? []).map(hareketToLocal))
    } catch {
      message.error('Üretim hareketleri yüklenemedi')
    } finally {
      setHareketYukleniyor(false)
    }
  }, [message, tarihAraligi])

  useEffect(() => {
    hareketYukle()
  }, [hareketYukle])

  const seciliSiparisData = siparisler.find((s) => s.siparisNo === seciliSiparis)
  const seciliModelData = seciliSiparisData?.modeller.find((m) => m.modelKod === seciliModel)
  const seciliRenkData = seciliModelData?.renkler.find((r) => r.renkAd === seciliRenk)
  const seciliModelId = seciliModelData?.modelId ?? null

  // Seçili modelin görselini (malzeme_ek) yükle
  useEffect(() => {
    let iptal = false
    setModelGorselUrl(null)
    if (!seciliModel) return
    const yukle = async () => {
      try {
        let malzemeId = seciliModelId
        if (malzemeId == null) {
          const mz = await malzemeApi.getByKod(seciliModel)
          malzemeId = mz?.id ?? null
        }
        if (malzemeId == null) return
        const ekler = await malzemeEkApi.list(malzemeId)
        const gorsel = (ekler ?? []).find((e) => e.mimetype?.startsWith('image/'))
        if (!iptal && gorsel) setModelGorselUrl(malzemeEkApi.getDosyaUrl(gorsel.id))
      } catch {
        // görsel yoksa placeholder kalır
      }
    }
    yukle()
    return () => { iptal = true }
  }, [seciliModel, seciliModelId])

  const seciliRota = rotalar.find((r) => r.kod === seciliRotaKod) ?? null
  const islemSecenekleri: IslemSecenegi[] = useMemo(() => {
    if (seciliRota) {
      return [...seciliRota.operasyonlar]
        .sort((a, b) => a.sira - b.sira)
        .map((o) => ({
          id: o.id,
          kod: o.operasyonKodu,
          ad: o.operasyonAdi || o.operasyonKodu,
          sira: o.sira,
          birim: o.birim,
          birimFiyat: o.birimFiyat != null ? Number(o.birimFiyat) : null,
        }))
    }
    return islemler
      .filter((i) => i.aktif !== false)
      .map((i) => ({ id: i.id, kod: i.kod, ad: i.ad, sira: i.sira, birim: i.birim, birimFiyat: null }))
  }, [seciliRota, islemler])
  const seciliIslemData = islemSecenekleri.find((i) => i.kod === seciliIslem) ?? null

  const islemSec = (islem: IslemSecenegi) => {
    setSeciliIslem(islem.kod)
    if (duzenlenenId === null && islem.birimFiyat != null) setBirimFiyat(islem.birimFiyat)
  }

  const ayniKalem = (h: { siparisNo: string; modelKod: string; renkAd: string; beden: string }, beden: string) =>
    h.siparisNo === seciliSiparis &&
    h.modelKod === seciliModel &&
    h.renkAd === (seciliRenk || '-') &&
    h.beden === beden
  const ayniIslemKodu = (a: string, b: string) => normalizeTr(a).trim() === normalizeTr(b).trim()
  // Aynı anahtarlı satır var mı? (sipariş+model+renk+beden+işlem+yön+cari+kalite)
  const mukerrerVarMi = (beden: string, disaridaId: number | null) =>
    hareketler.some((h) =>
      (disaridaId === null || h.id !== disaridaId) &&
      h.siparisNo === seciliSiparis &&
      h.modelKod === seciliModel &&
      h.renkAd === (seciliRenk || '-') &&
      h.beden === beden &&
      h.islemKod === seciliIslem &&
      (h.yon ?? 'gidis') === yon &&
      (h.cariKod ?? '') === (cariKod || '') &&
      h.kalite === kalite
    )

  const barkodTara = useCallback(async () => {
    const kod = barkodInput.trim()
    if (!kod) return
    let parsed = parseBarkod(siparisler, kod)
    // Tireli format tutmadıysa: sipariş renk satırı 9 haneli barkodunu (barkod_eslesme) dene
    if (!parsed) {
      try {
        const eslesme = await barkodApi.tar(kod)
        const siparisNo = eslesme.siparisNo?.trim() ?? ''
        const modelKod = eslesme.modelKod?.trim() ?? ''
        const renkAd = (eslesme.renkKod || eslesme.kumasRenkKod || '').trim()
        if (siparisNo && modelKod && renkAd) {
          parsed = eslestirBarkod(siparisler, siparisNo, modelKod, renkAd)
            ?? { siparisNo, modelKod, renkAd }
        }
      } catch {
        // barkod_eslesme'de de yok
      }
    }
    if (parsed) {
      setSeciliSiparis(parsed.siparisNo)
      setSeciliModel(parsed.modelKod)
      setSeciliRenk(parsed.renkAd)
      setSeciliBeden('')
      setBedenAdetler({})
      // Modelin tanımlı rotasını otomatik getir (manuel değiştirilebilir)
      const model = siparisler
        .find((s) => s.siparisNo === parsed.siparisNo)
        ?.modeller.find((m) => m.modelKod === parsed.modelKod)
      let rotaKodu = model?.operasyonKodu ?? ''
      if (!rotaKodu && parsed.modelKod) {
        try {
          const mz = await malzemeApi.getByKod(parsed.modelKod)
          rotaKodu = (mz as { operasyonKodu?: string | null } | null)?.operasyonKodu ?? ''
        } catch {
          // model bulunamadıysa rota boş kalır
        }
      }
      setSeciliRotaKod(rotaKodu)
      setSeciliIslem('')
      setBirimFiyat(null)
      message.success(`Barkod okundu: ${parsed.siparisNo} / ${parsed.modelKod} — beden adetlerini girin`)
    } else {
      message.error('Geçersiz barkod formatı')
    }
    setBarkodInput('')
    barkodRef.current?.focus()
  }, [barkodInput, message, siparisler])

  const kaydet = async () => {
    if (!seciliSiparis || !seciliModel || !seciliIslem) {
      message.warning('Lütfen sipariş, model ve işlem seçin')
      return
    }
    if (!cariKod) {
      message.warning('Lütfen cari hesap seçin')
      return
    }

    const topluGirisler = (seciliRenkData?.bedenler ?? [])
      .map((b) => ({ beden: b.beden, adet: bedenAdetler[b.beden] ?? 0 }))
      .filter((x) => x.adet > 0)

    if (duzenlenenId !== null) {
      if (topluGirisler.length !== 1) {
        message.warning('Düzenlemede tek beden adedi girin')
        return
      }
      const g = topluGirisler[0]
      if (yon === 'gidis' && mukerrerVarMi(g.beden, duzenlenenId)) {
        message.warning(`${g.beden} bedeni zaten girilmiş`)
        return
      }
    } else {
      if (topluGirisler.length === 0) {
        message.warning('Lütfen beden adedi girin')
        return
      }
      if (yon === 'gidis') {
        for (const k of topluGirisler) {
          if (mukerrerVarMi(k.beden, null)) {
            message.warning(`${k.beden} bedeni zaten girilmiş`)
            return
          }
        }
      }
    }

    const limitAktif = await parametreApi
      .get('siparis', 'uretimHareketLimitKontrol')
      .then((p) => p?.deger === 'true')
      .catch(() => false)

    if (limitAktif) {
      let kesimCache: Kesim[] | null = null
      const kesimMiktari = async (beden: string) => {
        try {
          if (!kesimCache) kesimCache = await kesimApi.list(seciliSiparis)
          return (kesimCache ?? [])
            .filter(
              (k) =>
                k.siparisNo === seciliSiparis &&
                k.modelKod === seciliModel &&
                k.renkAd === (seciliRenk || '-') &&
                k.beden === beden,
            )
            .reduce((s, k) => s + (Number(k.kesilenMiktar) || 0), 0)
        } catch {
          return null
        }
      }
      const oncekiAsama = async (beden: string): Promise<{ miktar: number; kaynak: string } | null> => {
        if (ayniIslemKodu(seciliIslem, 'KESIM')) return null
        const ops = seciliRota
          ? [...seciliRota.operasyonlar].sort((a, b) => a.sira - b.sira || a.id - b.id)
          : []
        const seciliIndex = ops.findIndex((o) => ayniIslemKodu(o.operasyonKodu, seciliIslem))
        let oncekiOp: (typeof ops)[number] | null = null
        if (seciliIndex >= 0) {
          for (let i = seciliIndex - 1; i >= 0; i--) {
            if (!ayniIslemKodu(ops[i].operasyonKodu, 'KESIM')) {
              oncekiOp = ops[i]
              break
            }
          }
        }
        if (oncekiOp) {
          const miktar = hareketler
            .filter(
              (h) =>
                h.id !== duzenlenenId &&
                ayniKalem(h, beden) &&
                h.yon === 'gelis' &&
                ayniIslemKodu(h.islemKod, oncekiOp!.operasyonKodu),
            )
            .reduce((s, h) => s + h.miktar, 0)
          return { miktar, kaynak: oncekiOp.operasyonAdi?.trim() || oncekiOp.operasyonKodu }
        }
        const miktar = await kesimMiktari(beden)
        return miktar == null ? null : { miktar, kaynak: 'kesim' }
      }

      for (const k of topluGirisler) {
        if (yon === 'gelis') {
          const ilgili = hareketler.filter(
            (h) =>
              h.id !== duzenlenenId &&
              ayniKalem(h, k.beden) &&
              ayniIslemKodu(h.islemKod, seciliIslem),
          )
          const giden = ilgili.filter((h) => h.yon === 'gidis').reduce((s, h) => s + h.miktar, 0)
          const gelen = ilgili.filter((h) => h.yon === 'gelis').reduce((s, h) => s + h.miktar, 0)
          const kalan = Math.max(0, giden - gelen)
          if (k.adet > kalan) {
            message.warning(
              `${k.beden} bedeni için ${seciliIslemData?.ad ?? seciliIslem} gelen miktarı giden miktarını aşıyor — kalan: ${kalan} adet`,
            )
            return
          }
        }
        if (yon === 'gidis') {
          const onceki = await oncekiAsama(k.beden)
          if (!onceki) continue
          const mevcutGiden = hareketler
            .filter(
              (h) =>
                h.id !== duzenlenenId &&
                ayniKalem(h, k.beden) &&
                h.yon === 'gidis' &&
                ayniIslemKodu(h.islemKod, seciliIslem),
            )
            .reduce((s, h) => s + h.miktar, 0)
          const kalan = Math.max(0, onceki.miktar - mevcutGiden)
          if (k.adet > kalan) {
            message.warning(
              `${k.beden} bedeni için ${seciliIslemData?.ad ?? seciliIslem} giden miktarı ${onceki.kaynak} miktarını aşıyor — kalan: ${kalan} adet`,
            )
            return
          }
        }
      }
    }

    const ortak = {
      siparisNo: seciliSiparis,
      modelKod: seciliModel,
      modelAd: seciliModelData?.modelAd ?? '',
      renkAd: seciliRenk || '-',
      rotaKod: seciliRota?.kod ?? null,
      rotaOperasyonId: seciliRota ? (seciliIslemData?.id ?? null) : null,
      islemKod: seciliIslem,
      islemAd: seciliIslemData?.ad ?? seciliIslem,
      yon,
      kalite,
      birimFiyat,
      dovizCinsi,
      dovizKuru,
      cariKod: cariKod || null,
      cariAd: cariAd || null,
      tarih: tarih.format('YYYY-MM-DD'),
      aciklama: aciklama || null,
      barkod: generateBarkod(seciliSiparis, seciliModel, seciliRenk),
      kayitYapan: kullanici ? `${kullanici.kod} - ${kullanici.ad}` : null,
      olusturanKullanici: kullanici?.id ?? null,
    }

    setKaydediyor(true)
    try {
      if (duzenlenenId !== null) {
        await uretimHareketApi.update(duzenlenenId, {
          ...ortak,
          beden: topluGirisler[0].beden,
          miktar: topluGirisler[0].adet,
        })
        message.success('Hareket güncellendi')
      } else {
        await uretimHareketApi.topluOlustur(
          topluGirisler.map((g) => ({ ...ortak, beden: g.beden, miktar: g.adet })),
        )
        message.success(`${topluGirisler.length} beden kaydedildi`)
      }
      await hareketYukle()
      temizle()
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Hareket kaydedilemedi')
    } finally {
      setKaydediyor(false)
    }
  }

  const temizle = () => {
    setSeciliIslem('')
    setSeciliBeden('')
    setKalite('Sağlam')
    setBirimFiyat(null)
    setCariKod('')
    setCariAd('')
    setAciklama('')
    setDovizCinsi('TL')
    setDovizKuru(1)
    setBedenAdetler({})
    setTarih(dayjs())
    setDuzenlenenId(null)
    barkodRef.current?.focus()
  }

  const columns: ColumnsType<UretimHareket> = [
    { title: 'Tarih', dataIndex: 'tarih', width: 100, render: (v: string) => new Date(v).toLocaleDateString('tr-TR') },
    { title: 'Sipariş', dataIndex: 'siparisNo', width: 130 },
    { title: 'Model', dataIndex: 'modelKod', width: 80 },
    { title: 'Renk', dataIndex: 'renkAd', width: 80 },
    { title: 'Beden', dataIndex: 'beden', width: 60 },
    { title: 'İşlem', dataIndex: 'islemAd', width: 100 },
    { title: 'Yön', dataIndex: 'yon', width: 70, align: 'center', render: (v: UretimHareket['yon']) => (
      <Tag color={v === 'gelis' ? 'green' : 'blue'}>{v === 'gelis' ? 'Gelen' : 'Giden'}</Tag>
    )},
    { title: 'Miktar', dataIndex: 'miktar', width: 70, align: 'right' },
    {
      title: 'Kalite',
      width: 80,
      align: 'center',
      render: (_: unknown, r: UretimHareket) => (
        <Tag color={
          r.kalite === 'Sağlam' ? 'green' :
          r.kalite === '2. Kalite' ? 'orange' :
          r.kalite === 'Defolu' ? 'red' : 'blue'
        }>
          {r.kalite}
        </Tag>
      ),
    },
    { title: 'Birim Fiyat', dataIndex: 'birimFiyat', width: 90, align: 'right', render: (v: number | null, r: UretimHareket) => {
      if (v == null) return '-'
      const doviz = r.dovizCinsi && r.dovizCinsi !== 'TL' ? ` ${r.dovizCinsi}` : ' ₺'
      return `${v.toFixed(2)}${doviz}`
    }},
    { title: 'Kur', dataIndex: 'dovizKuru', width: 70, align: 'right', render: (v: number | null, r: UretimHareket) => {
      if (r.dovizCinsi === 'TL') return '1.0000'
      if (!v) return '-'
      return v.toFixed(4)
    }},
    { title: 'Satır Tutarı', key: 'satirTutari', width: 110, align: 'right', render: (_: unknown, r: UretimHareket) => {
      if (r.birimFiyat == null) return '-'
      const tutar = r.miktar * r.birimFiyat * (r.dovizKuru ?? 1)
      return `${tutar.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`
    }},
    {
      title: 'Cari',
      dataIndex: 'cariAd',
      width: 140,
      ellipsis: true,
      render: (v: string | null) => {
        const cari = (v ?? '').trim()
        if (!cari) return '-'
        const kisa = cari.length > 15 ? `${cari.slice(0, 15)}...` : cari
        return <span title={cari}>{kisa}</span>
      },
    },
    { title: 'Açıklama', dataIndex: 'aciklama', ellipsis: true },
    {
      title: '',
      width: 40,
      align: 'center',
      render: (_: unknown, r: UretimHareket) => (
        <Button
          type="link"
          size="small"
          danger
          icon={<DeleteOutlined />}
          onClick={(e) => {
            e.stopPropagation()
            modal.confirm({
              title: 'Satır silinsin mi?',
              content: `${r.siparisNo} / ${r.modelKod} / ${r.renkAd} / ${r.beden} — ${r.miktar} adet`,
              okText: 'Sil',
              cancelText: 'Vazgeç',
              okType: 'danger',
              onOk: async () => {
                try {
                  await uretimHareketApi.remove(r.id)
                  if (duzenlenenId === r.id) temizle()
                  await hareketYukle()
                  message.success('Hareket silindi')
                } catch {
                  message.error('Hareket silinemedi')
                }
              },
            })
          }}
        />
      ),
    },
  ]

  const kolonlar: ColumnsType<UretimHareket> = columns.map((c, i) => {
    const anahtar = String(c.key ?? i)
    const genislik = kolonGenislikleri[anahtar] ?? (c.width as number | undefined) ?? 160
    return {
      ...c,
      width: genislik,
      onHeaderCell: () =>
        ({
          width: genislik,
          onResize: (yeni: number) => setKolonGenislikleri((p) => ({ ...p, [anahtar]: yeni })),
        }) as ThHTMLAttributes<HTMLTableCellElement>,
    }
  })

  return (
    <div className="!p-3 flex flex-col gap-2 h-full">
      {/* Üst Bar: Barkod + Yön (3 alan) */}
      <div className="grid grid-cols-3 gap-2 items-center">
        <div className="flex gap-2 items-center">
          <ScanOutlined className="text-[16px] text-blue-500 shrink-0" />
          <Input
            ref={barkodRef as never}
            placeholder="Barkod okutun veya yazın..."
            value={barkodInput}
            onChange={(e) => setBarkodInput(e.target.value)}
            onPressEnter={barkodTara}
            className="!text-[13px] !h-[42px] !flex-1"
            prefix={<SearchOutlined className="text-gray-400" />}
            suffix={
              <Button type="link" size="small" onClick={barkodTara} className="!px-0">
                Tara
              </Button>
            }
          />
        </div>
        <Button
          size="large"
          type={yon === 'gidis' ? 'primary' : 'default'}
          icon={<ArrowUpOutlined />}
          onClick={() => setYon('gidis')}
          className={yon === 'gidis'
            ? '!h-[42px] !text-[14px] !font-bold'
            : '!h-[42px] !text-[14px] !font-medium !text-gray-400'}
        >
          Giden
        </Button>
        <Button
          size="large"
          type={yon === 'gelis' ? 'primary' : 'default'}
          icon={<ArrowDownOutlined />}
          onClick={() => setYon('gelis')}
          className={yon === 'gelis'
            ? '!h-[42px] !text-[14px] !font-bold !bg-green-600 !border-green-600 hover:!bg-green-500 hover:!border-green-500'
            : '!h-[42px] !text-[14px] !font-medium !text-gray-400'}
        >
          Gelen
        </Button>
      </div>

      {/* 3 Kolonlu Yapı */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
        {/* Sol Kolon: Sipariş Bilgileri */}
        <Card size="small" className="!mb-0" title={
          <span className="text-[11px] text-gray-500 flex items-center gap-2">
            Sipariş Bilgileri
            {seciliBeden && (
              <span className="text-[12px] text-blue-500 font-semibold">Aktif Beden: {seciliBeden}</span>
            )}
          </span>
        }>
          <div className="flex gap-3">
            {/* Input Alanları */}
            <div className="space-y-1.5 w-[50%]">
              <div>
                <div className="text-[9px] text-black mb-0 font-medium">Tarih</div>
                <DatePicker
                  className="!w-[70%]"
                  size="small"
                  format="DD.MM.YYYY"
                  value={tarih}
                  onChange={(v) => v && setTarih(v)}
                  allowClear={false}
                />
              </div>
              <div>
                <div className="text-[9px] text-black mb-0 font-medium">Sipariş</div>
                <Select
                  className="!w-[70%]"
                  size="small"
                  placeholder="Sipariş seçin"
                  showSearch
                  optionFilterProp="label"
                  loading={veriYukleniyor}
                  value={seciliSiparis || undefined}
                  onChange={(v) => {
                    setSeciliSiparis(v)
                    setSeciliModel('')
                    setSeciliRenk('')
                    setSeciliBeden('')
                    setBedenAdetler({})
                  }}
                  options={siparisler.map((s) => ({ label: s.siparisNo, value: s.siparisNo }))}
                />
              </div>
              <div>
                <div className="text-[9px] text-black mb-0 font-medium">Model</div>
                <Select
                  className="!w-[70%]"
                  size="small"
                  placeholder="Model seçin"
                  value={seciliModel || undefined}
                  onChange={(v) => {
                    setSeciliModel(v)
                    setSeciliRenk('')
                    setSeciliBeden('')
                    setBedenAdetler({})
                    setSeciliIslem('')
                    setBirimFiyat(null)
                    // Seçilen modelin tanımlı rotasını otomatik getir (manuel değiştirilebilir)
                    const model = seciliSiparisData?.modeller.find((m) => m.modelKod === v)
                    const localRota = model?.operasyonKodu ?? ''
                    if (localRota) {
                      setSeciliRotaKod(localRota)
                    } else if (v) {
                      // Sipariş payload'ında yoksa model kartından oku
                      malzemeApi.getByKod(v).then((mz) => {
                        const kod = (mz as { operasyonKodu?: string | null } | null)?.operasyonKodu ?? ''
                        if (kod) setSeciliRotaKod(kod)
                        else setSeciliRotaKod('')
                      }).catch(() => setSeciliRotaKod(''))
                    } else {
                      setSeciliRotaKod('')
                    }
                  }}
                  disabled={!seciliSiparis}
                  options={seciliSiparisData?.modeller.map((m) => ({ label: `${m.modelKod} - ${m.modelAd}`, value: m.modelKod })) ?? []}
                />
              </div>
              <div>
                <div className="text-[9px] text-black mb-0 font-medium">Renk</div>
                <Select
                  className="!w-[70%]"
                  size="small"
                  placeholder="Renk"
                  value={seciliRenk || undefined}
                  onChange={(v) => {
                    setSeciliRenk(v)
                    setSeciliBeden('')
                    setBedenAdetler({})
                  }}
                  allowClear
                  disabled={!seciliModel}
                  options={seciliModelData?.renkler.map((r) => ({ label: r.renkLabel, value: r.renkAd })) ?? []}
                />
              </div>
              <div>
                <div className="text-[9px] text-black mb-0 font-medium">Rota</div>
                <Select
                  className="!w-[70%]"
                  size="small"
                  placeholder="Rota seçin (opsiyonel)"
                  value={seciliRotaKod || undefined}
                  onChange={(v) => {
                    setSeciliRotaKod(v ?? '')
                    setSeciliIslem('')
                    setBirimFiyat(null)
                  }}
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  loading={veriYukleniyor}
                  options={rotalar
                    .filter((r) => r.kullanimda !== false)
                    .map((r) => ({ label: `${r.kod} - ${r.ad}`, value: r.kod }))}
                />
              </div>
              <div>
                <div className="text-[9px] text-black mb-0 font-medium">Cari Hesap</div>
                <SearchableCariSelect
                  value={cariKod || undefined}
                  onChange={(kod, record) => {
                    setCariKod(kod ?? '')
                    setCariAd(record?.ad ?? '')
                  }}
                  placeholder="Cari seçin"
                  className="!w-full"
                  widthClass="!w-[70%]"
                  hideAdLabel
                />
                {cariAd && (
                  <div className="text-[10px] text-gray-600 truncate !w-[70%] mt-0.5" title={cariAd}>
                    {cariAd}
                  </div>
                )}
              </div>
            </div>

            {/* Ürün Görseli */}
            <div className="flex-1 flex flex-col items-center justify-center border border-dashed border-gray-200 rounded bg-gray-50 overflow-hidden self-stretch">
              {seciliModel ? (
                modelGorselUrl ? (
                  <img
                    src={modelGorselUrl}
                    alt={seciliModel}
                    className="w-[150px] h-[150px] object-contain rounded bg-white"
                  />
                ) : (
                  <div className="text-[8px] text-gray-400 text-center px-1">{seciliModel}</div>
                )
              ) : (
                <div className="text-[8px] text-gray-400 text-center px-1">Görsel</div>
              )}
            </div>
          </div>
        </Card>

        {/* Orta Kolon: İşlem Seçimi (Radio Card) */}
        <Card size="small" className="!mb-0" title={
          <span className="text-[10px] text-gray-500">
            İşlem Tipi{seciliRota ? <span className="text-blue-500"> · {seciliRota.kod}</span> : ''}
          </span>
        }>
          <div className="grid grid-cols-3 gap-1.5">
            {islemSecenekleri.length === 0 && (
              <div className="col-span-3 text-[10px] text-gray-400 text-center py-4">
                {veriYukleniyor ? 'Yükleniyor...' : 'İşlem tanımı bulunamadı'}
              </div>
            )}
            {islemSecenekleri.map((islem) => {
              const secili = seciliIslem === islem.kod
              return (
                <div
                  key={`${islem.id ?? 'i'}-${islem.kod}`}
                  onClick={() => islemSec(islem)}
                  className={`
                    flex flex-col items-center justify-center gap-1 p-2 rounded cursor-pointer border transition-all
                    ${secili
                      ? 'border-blue-500 bg-blue-50 shadow-sm'
                      : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'
                    }
                  `}
                >
                  <div
                    className="text-[18px]"
                    style={{ color: secili ? (islemRenkleri[islem.kod] ?? '#1890ff') : '#9ca3af' }}
                  >
                    {islemIconlari[islem.kod] ?? <ToolOutlined />}
                  </div>
                  <div className={`text-[10px] font-medium text-center leading-tight ${secili ? 'text-blue-600' : 'text-gray-600'}`}>
                    {islem.ad}
                  </div>
                </div>
              )
            })}
          </div>
        </Card>

        {/* Sağ Kolon: Adet, Kalite, Fiyat */}
        <Card size="small" className="!mb-0" title={<span className="text-[10px] text-gray-500">Adet & Kalite</span>}>
          <div className="space-y-2">
            {seciliRenkData && (
              <div>
                <div className="text-[9px] text-gray-400 mb-1 uppercase">Beden Adetleri</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {seciliRenkData.bedenler.map((b) => (
                    <div key={b.beden} className="flex flex-col items-center border border-gray-200 rounded px-1 py-1 bg-white">
                      <span className="flex items-baseline gap-1">
                        <span className="text-[10px] font-bold text-gray-700">{b.beden}</span>
                        <span className="text-[9px] text-gray-400" title="Sipariş adedi">Sip: {b.siparisAdet}</span>
                      </span>
                      <InputNumber
                        size="small"
                        min={0}
                        precision={0}
                        decimalSeparator=","
                        placeholder="0"
                        value={bedenAdetler[b.beden] ?? null}
                        onChange={(v) => setBedenAdetler((p) => ({ ...p, [b.beden]: v }))}
                        className="!w-full"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-4 gap-2">
              <div>
                <div className="text-[9px] text-gray-400 mb-0.5 uppercase">Birim Fiyat</div>
                <InputNumber
                  className="!w-full"
                  size="small"
                  min={0}
                  precision={2}
                  decimalSeparator=","
                  value={birimFiyat}
                  onChange={setBirimFiyat}
                />
              </div>
              <div>
                <div className="text-[9px] text-gray-400 mb-0.5 uppercase">Döviz</div>
                <Select
                  className="!w-full"
                  size="small"
                  value={dovizCinsi}
                  onChange={setDovizCinsi}
                  options={[
                    { label: 'TL', value: 'TL' },
                    ...efektikKurlar
                      .filter((k) => k.dovizKodu !== 'TL')
                      .map((k) => ({ label: k.dovizKodu, value: k.dovizKodu })),
                  ]}
                />
              </div>
              <div>
                <div className="text-[9px] text-gray-400 mb-0.5 uppercase">Döviz Kuru</div>
                <InputNumber
                  className="!w-full"
                  size="small"
                  min={0}
                  precision={4}
                  decimalSeparator=","
                  value={dovizKuru}
                  onChange={setDovizKuru}
                  disabled={dovizCinsi === 'TL'}
                />
              </div>
              <div>
                <div className="text-[9px] text-gray-400 mb-0.5 uppercase">Açıklama</div>
                <Input
                  size="small"
                  placeholder="Opsiyonel"
                  value={aciklama}
                  onChange={(e) => setAciklama(e.target.value)}
                />
              </div>
            </div>
            <div>
              <div className="text-[9px] text-gray-400 mb-1 uppercase">Kalite</div>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { value: 'Sağlam', active: 'border-green-500 bg-green-50 text-green-600', icon: '✓' },
                  { value: '2. Kalite', active: 'border-orange-500 bg-orange-50 text-orange-600', icon: '2' },
                  { value: 'Defolu', active: 'border-red-500 bg-red-50 text-red-600', icon: '✗' },
                  { value: 'Diğer', active: 'border-blue-500 bg-blue-50 text-blue-600', icon: '?' },
                ].map((k) => (
                  <div
                    key={k.value}
                    onClick={() => setKalite(k.value)}
                    className={`
                      flex items-center justify-center gap-1.5 py-2 rounded cursor-pointer border transition-all
                      ${kalite === k.value
                        ? k.active
                        : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300 hover:bg-gray-50'
                      }
                    `}
                  >
                    <span className={`text-[14px] ${kalite === k.value ? '' : 'opacity-40'}`}>{k.icon}</span>
                    <span className="text-[10px] font-medium">{k.value}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              {duzenlenenId !== null && (
                <Button size="small" onClick={temizle} className="flex-1">
                  Vazgeç
                </Button>
              )}
              <Button type="primary" size="small" onClick={kaydet} className={duzenlenenId !== null ? 'flex-[2]' : '!w-full'} disabled={!seciliIslem} loading={kaydediyor}>
                {duzenlenenId !== null
                  ? 'Güncelle'
                  : (() => {
                      const n = (seciliRenkData?.bedenler ?? []).filter((b) => (bedenAdetler[b.beden] ?? 0) > 0).length
                      return n > 0 ? `Kaydet (${n} beden)` : 'Kaydet'
                    })()}
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Hareket Tablosu */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
        <div className="flex items-center gap-2 px-2 py-1 border-b border-gray-200 bg-white">
          <span className="text-[10px] uppercase text-gray-400">Tarih Aralığı</span>
          <DatePicker.RangePicker
            size="small"
            value={tarihAraligi}
            onChange={(v) => {
              if (v && v[0] && v[1]) setTarihAraligi([v[0], v[1]])
              else setTarihAraligi(null)
            }}
            format="DD.MM.YYYY"
            allowClear
            className="!w-[220px]"
          />
        </div>
        <Table<UretimHareket>
          size="small"
          className="[&_.ant-table-cell]:!whitespace-nowrap [&_.ant-table-cell]:!text-[11px] [&_.ant-table-cell]:!overflow-hidden [&_.ant-table-cell]:!text-ellipsis"
          columns={kolonlar}
          dataSource={hareketler}
          rowKey="id"
          components={{ header: { cell: BoyutlandirilabilirBaslik } }}
          loading={hareketYukleniyor}
          pagination={{ pageSize: 20, size: 'small', showSizeChanger: false }}
          scroll={{ x: 1380 }}
          locale={{ emptyText: 'Henüz hareket girilmedi' }}
          summary={(data) => {
            const toplamAdet = data.reduce((s, r) => s + r.miktar, 0)
            const toplamTutar = data.reduce((s, r) => s + (r.birimFiyat != null ? r.miktar * r.birimFiyat * (r.dovizKuru ?? 1) : 0), 0)
            return (
              <Table.Summary.Row>
                <Table.Summary.Cell index={0}><span className="text-[11px] font-bold">Toplam ({data.length})</span></Table.Summary.Cell>
                {[1, 2, 3, 4, 5, 6].map((i) => <Table.Summary.Cell key={i} index={i} />)}
                <Table.Summary.Cell index={7}><span className="text-[11px] font-bold">{toplamAdet}</span></Table.Summary.Cell>
                {[8, 9, 10].map((i) => <Table.Summary.Cell key={i} index={i} />)}
                <Table.Summary.Cell index={11}><span className="text-[11px] font-bold">{toplamTutar.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺</span></Table.Summary.Cell>
                {[12, 13, 14].map((i) => <Table.Summary.Cell key={i} index={i} />)}
              </Table.Summary.Row>
            )
          }}
          rowClassName={(record) => record.id === duzenlenenId ? 'bg-blue-50 cursor-pointer' : 'cursor-pointer'}
          onRow={(record) => ({
            onClick: () => {
              setDuzenlenenId(record.id)
              setSeciliSiparis(record.siparisNo)
              setSeciliModel(record.modelKod)
              setSeciliRenk(record.renkAd === '-' ? '' : record.renkAd)
              setSeciliBeden(record.beden === '-' ? '' : record.beden)
              setSeciliRotaKod(record.rotaKod ?? '')
              setSeciliIslem(record.islemKod)
              setYon(record.yon ?? 'gidis')
              setBedenAdetler(record.beden && record.beden !== '-' ? { [record.beden]: record.miktar } : {})
              setKalite(record.kalite)
              setTarih(dayjs(record.tarih))
              setBirimFiyat(record.birimFiyat)
              setDovizCinsi(record.dovizCinsi || 'TL')
              setDovizKuru(record.dovizKuru ?? 1)
              setCariKod(record.cariKod ?? '')
              setCariAd(record.cariAd ?? '')
              setAciklama(record.aciklama)
            },
          })}
        />
      </div>
    </div>
  )
}

function normalizeTr(s: string): string {
  return s.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').trim()
}

// Gerçek siparişi (kalem→renk→beden) üretim hareketi ekranının kullandığı yapıya çevirir.
function normalizeSiparis(s: Siparis): SiparisBilgi {
  const modeller: SiparisKalemBilgi[] = (s.kalemler ?? [])
    .filter((k) => k.malzeme?.kod)
    .map((k) => {
      const renkler = (k.renkler ?? []).map((r) => {
        const ilkGrup = r.kumasGruplari?.[0]
        const renkKod = ilkGrup?.renk?.kod ?? ilkGrup?.kumasGrup?.kod ?? ''
        const renkAdi = ilkGrup?.renk?.ad ?? ''
        const bedenler = (r.bedenler ?? [])
          .map((b) => ({
            beden: b.beden?.kod ?? (b.bedenId != null ? String(b.bedenId) : ''),
            siparisAdet: Number(b.miktar ?? 0) || 0,
          }))
          .filter((x, i, arr) => x.beden.length > 0 && arr.findIndex((y) => y.beden === x.beden) === i)
        return {
          renkAd: renkKod,
          renkLabel: renkKod ? `${renkKod} - ${renkAdi}`.replace(/ - $/, '') : renkAdi,
          bedenler,
        }
      })
      return {
        modelId: k.malzeme?.id ?? null,
        modelKod: k.malzeme?.kod ?? '',
        modelAd: k.malzeme?.ad ?? '',
        operasyonKodu: (k.malzeme as { operasyonKodu?: string | null } | null | undefined)?.operasyonKodu ?? null,
        renkler,
      }
    })
  return { siparisNo: s.siparisNo, modeller }
}

function hareketToLocal(h: ApiUretimHareket): UretimHareket {
  return {
    id: h.id,
    siparisNo: h.siparisNo,
    modelKod: h.modelKod,
    modelAd: h.modelAd ?? '',
    renkAd: h.renkAd,
    beden: h.beden,
    rotaKod: h.rotaKod,
    rotaOperasyonId: h.rotaOperasyonId,
    islemKod: h.islemKod,
    islemAd: h.islemAd,
    yon: h.yon === 'gelis' ? 'gelis' : 'gidis',
    miktar: Number(h.miktar) || 0,
    kalite: h.kalite,
    birimFiyat: h.birimFiyat != null ? Number(h.birimFiyat) : null,
    dovizCinsi: h.dovizCinsi,
    dovizKuru: h.dovizKuru != null ? Number(h.dovizKuru) : null,
    cariKod: h.cariKod,
    cariAd: h.cariAd,
    tarih: h.tarih,
    aciklama: h.aciklama ?? '',
    barkod: h.barkod ?? '',
    kayitYapan: h.kayitYapan ?? '',
  }
}

// Gerçek siparişlere karşı doğrular, kanonik (seçimle eşleşen) değerleri döner
function eslestirBarkod(siparisler: SiparisBilgi[], siparisNo: string, modelKod: string, renkAd: string) {
  const s = siparisler.find((x) => normalizeTr(x.siparisNo) === normalizeTr(siparisNo))
  const m = s?.modeller.find((x) => normalizeTr(x.modelKod) === normalizeTr(modelKod))
  const r = m?.renkler.find((x) => normalizeTr(x.renkAd) === normalizeTr(renkAd))
  return s && m && r ? { siparisNo: s.siparisNo, modelKod: m.modelKod, renkAd: r.renkAd } : null
}

function parseBarkod(siparisler: SiparisBilgi[], barkod: string): { siparisNo: string; modelKod: string; renkAd: string } | null {
  const parts = barkod.split('-').map((p) => p.trim()).filter((p) => p.length > 0)
  if (parts.length < 3) return null

  // Yeni format: siparis-model-renk
  const yeni = eslestirBarkod(
    siparisler,
    parts.slice(0, parts.length - 2).join('-'),
    parts[parts.length - 2],
    parts[parts.length - 1],
  )
  if (yeni) return yeni

  // Eski bedenli format: siparis-model-renk-beden (beden yoksayılır, adet gridinden girilir)
  if (parts.length >= 4) {
    const eski = eslestirBarkod(
      siparisler,
      parts.slice(0, parts.length - 3).join('-'),
      parts[parts.length - 3],
      parts[parts.length - 2],
    )
    if (eski) return eski
  }

  // Eşleşme yoksa ham doldur (eski lenient davranış)
  return {
    siparisNo: parts.slice(0, parts.length - 2).join('-'),
    modelKod: parts[parts.length - 2],
    renkAd: parts[parts.length - 1],
  }
}

function generateBarkod(siparisNo: string, modelKod: string, renkAd: string): string {
  return `${siparisNo}-${modelKod}-${renkAd}`.replace(/\s+/g, '')
}
