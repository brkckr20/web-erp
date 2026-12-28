'use client'

import { Input, DatePicker, Select, Button, App, Spin, Modal, Checkbox, Popconfirm, Tooltip, Popover, Dropdown, Tag, Tabs } from 'antd'
import type { MenuProps } from 'antd'
import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { AgGridReact } from 'ag-grid-react'
import { ModuleRegistry, AllCommunityModule, themeQuartz } from 'ag-grid-community'
import type { ColDef, GridApi, CellFocusedEvent } from 'ag-grid-community'
import dayjs from 'dayjs'
import { PlusOutlined, DeleteOutlined, SettingOutlined, SearchOutlined, LinkOutlined, FileTextOutlined } from '@ant-design/icons'
import CardToolbar, { createToolbarButtons } from '@/components/shared/CardToolbar'
import SearchableCariSelect from '@/components/shared/SearchableCariSelect'
import SearchableDepoSelect from '@/components/shared/SearchableDepoSelect'
import SearchableMalzemeSelect from '@/components/shared/SearchableMalzemeSelect'
import SearchableRenkSelect from '@/components/shared/SearchableRenkSelect'
import { faturaApi, type Fatura, type FaturaKalem, type FaturaFormData } from '@/lib/fatura-api'
import { bedenKodlariGetir } from '@/lib/beden-api'
import { masrafYeriApi } from '@/lib/masraf-yeri-api'
import type { Irsaliye } from '@/lib/irsaliye-api'
import { irsaliyeApi } from '@/lib/irsaliye-api'
import { fasonTipiApi } from '@/lib/fason-tipi-api'
import { uretimHareketApi, type HizmetAdayi } from '@/lib/uretim-hareket-api'
import { malzemeApi, type Malzeme } from '@/lib/malzeme-api'
import { cariHesapApi } from '@/lib/cari-hesap-api'
import { depoApi } from '@/lib/depo-api'
import { dovizApi, kurDegeri, type Doviz, type KurTipi } from '@/lib/doviz-api'
import { verilenHizmetApi, type VerilenHizmet } from '@/lib/verilen-hizmet-api'
import { agGridLocaleTR } from '@/lib/ag-grid-locale'
import { kolonSecimiApi, type KolonKaydi } from '@/lib/kolon-secimi-api'
import { applyKolonDurumu } from '@/lib/kolon-durumu'
import { useKirli } from '@/lib/kirli'
import { useAuth } from '@/context/AuthContext'
import RaporSecimModal from '@/components/shared/RaporSecimModal'
import { eFaturaApi } from '@/lib/e-fatura-api'
import EFaturaOnizlemeModal from './EFaturaOnizlemeModal'
import { hataMetni } from '@/lib/hata'
import { faturaTipiLabelMap } from './FaturaListesi'

ModuleRegistry.registerModules([AllCommunityModule])

const antTheme = themeQuartz.withParams({
  fontFamily: 'inherit',
  fontSize: 12,
  foregroundColor: '#333',
  headerFontSize: 12,
  headerFontWeight: 600,
  headerTextColor: '#6b7280',
  headerBackgroundColor: '#f9fafb',
  headerColumnResizeHandleColor: '#e5e7eb',
  borderColor: '#f0f0f0',
  rowBorder: { style: 'solid', width: 1, color: '#f0f0f0' },
  columnBorder: false,
  rowHoverColor: '#fafafa',
  selectedRowBackgroundColor: '#FF9933',
  oddRowBackgroundColor: '#ffffff',
  backgroundColor: '#ffffff',
  cellHorizontalPadding: 10,
  wrapperBorder: { style: 'solid', width: 1, color: '#f0f0f0' },
  wrapperBorderRadius: 2,
  rangeSelectionBorderColor: 'transparent',
})

interface FaturaKartiProps {
  faturaTipi?: string
  fasonTipiId?: number | null
  id?: number
  ekranAdi?: string
  baslangicIrsaliyeIds?: number[]
  baslangicKaynakFaturaId?: number
  onKurFarkiOlustur?: (info: { faturaTipi: string; kaynakFaturaId: number }) => void
  onDeleted?: (faturaTipi: string) => void
  onOpenIrsaliye?: (info: { id: number; irsaliyeTipi: string; irsaliyeNo: string }) => void
  onOpenCariHesapFis?: (fisId: number) => void
  /** Kaydedilmemiş değişiklik durumu AppLayout'taki sekme rozeti için bildirilir. */
  onKirliChange?: (kirli: boolean) => void
}

interface KalemRow {
  key: string
  /** Doluysa irsaliyeden snapshot: miktar kolonları kilitli. */
  irsaliyeKalemId: number | null
  irsaliyeNo: string
  /** Hizmet satırının bağlandığı üretim hareketi. */
  uretimHareketId: number | null
  tip: string
  malzemeKod: string
  malzemeAd: string
  verilenHizmetId: number | null
  barkod: string
  brutKg: number
  kg: number
  brutMt: number
  mt: number
  adet: number
  hesapBirimi: string
  birimFiyat: number
  doviz: string
  kdv: number
  /** Fiyat KDV dahil mi girildi? İskonto matraha göre uygulanır. */
  kdvDahil: boolean
  /** Satır iskontosu: oran (%) ve/veya tutar (₺). Biri girilince diğeri hesaplanır. */
  iskontoOrani: number
  iskontoTutari: number
  satirTutari: number
  /** Satırın döviz cinsinden toplam tutarı (KDV dahil); satirTutari her zaman TL'dir. */
  dovizTutari: number
  aciklama: string
  varyant1RenkId: number | null
  varyant1RenkKod: string
  varyant1RenkAd: string
  boyahaneRenkId: number | null
  boyahaneRenkKod: string
  boyahaneRenkAd: string
  bedenId: number | null
  bedenKod: string
}

const emptyKalem = (tip: KalemRow['tip'] = 'Malzeme', doviz = 'TL'): KalemRow => ({
  key: Math.random().toString(36).slice(2),
  irsaliyeKalemId: null,
  irsaliyeNo: '',
  uretimHareketId: null,
  tip,
  malzemeKod: '',
  malzemeAd: '',
  verilenHizmetId: null,
  barkod: '',
  brutKg: 0,
  kg: 0,
  brutMt: 0,
  mt: 0,
  adet: 0,
  hesapBirimi: 'kg',
  birimFiyat: 0,
  doviz,
  kdv: 0,
  kdvDahil: false,
  iskontoOrani: 0,
  iskontoTutari: 0,
  satirTutari: 0,
  dovizTutari: 0,
  aciklama: '',
  varyant1RenkId: null,
  varyant1RenkKod: '',
  varyant1RenkAd: '',
  boyahaneRenkId: null,
  boyahaneRenkKod: '',
  boyahaneRenkAd: '',
  bedenId: null,
  bedenKod: '',
})

// Fason fişleri: miktarlar brüt/net ayrı girilir (irsaliye ile aynı kolon seti).
const fasonFisTipleri = ['6', '11', '12', '125', '133', '134']
const SATINALMA_FATURA_TIPLERI = new Set(['1','5','6','7','9','11','22','92','107','122','124','133','139'])
const KUR_FARKI_TIPLERI = new Set(['107', '127'])
const TL_KODLARI = new Set(['', 'TL', 'TRY'])
const ALINAN_KAYNAK_TIPLERI = new Set(['1', '5', '6', '7', '9', '11', '22', '92', '122', '124', '133', '139'])
const VERILEN_KAYNAK_TIPLERI = new Set(['2', '3', '4', '8', '12', '23', '120', '121', '123', '125', '126', '134', '138', '192'])

const kaynakMatrahVeKdv = (kalemler?: FaturaKalem[]) => {
  let matrah = 0
  let kdv = 0
  for (const k of kalemler ?? []) {
    const tutar = Number(k.satirTutari) || 0
    if (tutar <= 0) continue
    const oran = Number(k.kdv) || 0
    if (k.kdvDahil === true && oran > 0) {
      const m = tutar / (1 + oran / 100)
      matrah += m
      kdv += tutar - m
    } else {
      matrah += tutar
      kdv += tutar * oran / 100
    }
  }
  matrah = Math.round(matrah * 100) / 100
  const kdvOrani = matrah > 0 ? Math.round((kdv / matrah) * 100 * 100) / 100 : 0
  return { matrahDoviz: matrah, kdvOrani }
}
const uretimKolonlari = ['tip', 'barkod', 'brutKg', 'kg', 'brutMt', 'mt', 'adet', 'hesapBirimi']
const defaultHiddenColsFor = (): Set<string> => new Set<string>()

const formatTR = (v: number, basamak = 2) => {
  if (v === 0) return ''
  return new Intl.NumberFormat('tr-TR', { minimumFractionDigits: basamak, maximumFractionDigits: basamak }).format(v)
}

const parseTR = (s: string) => {
  if (!s) return 0
  return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0
}

const numberFormat = (v: number) => (v ?? 0).toFixed(2)
const formatTRTutar = (v: number) => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v ?? 0)

function TurkishNumberInput({ value, onChange, onEnter, disabled, className, basamak = 2 }: { value: number; onChange: (v: number) => void; onEnter?: () => void; disabled?: boolean; className?: string; basamak?: number }) {
  const [focused, setFocused] = useState(false)
  const [draft, setDraft] = useState('')
  const display = focused ? draft : formatTR(value, basamak)
  return (
    <Input
      size="small"
      type="text"
      disabled={disabled}
      value={display}
      onFocus={() => {
        setFocused(true)
        setDraft(value === 0 ? '' : (basamak === 4 ? value.toFixed(4) : String(value)).replace('.', ','))
      }}
      onBlur={() => {
        setFocused(false)
        onChange(parseTR(draft))
      }}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          onChange(parseTR(draft))
          onEnter?.()
        }
      }}
      className={className}
    />
  )
}

function CellTextInput({ value, onCommit, onEnter, className }: { value: string; onCommit: (v: string) => void; onEnter?: () => void; className?: string }) {
  const [focused, setFocused] = useState(false)
  const [draft, setDraft] = useState('')
  const display = focused ? draft : value
  return (
    <Input
      size="small"
      value={display}
      onFocus={() => {
        setFocused(true)
        setDraft(value)
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        setFocused(false)
        if (draft !== value) onCommit(draft)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          if (draft !== value) onCommit(draft)
          onEnter?.()
        }
      }}
      className={className}
    />
  )
}

export default function FaturaKarti({ faturaTipi = '120', fasonTipiId, id: propId, ekranAdi, baslangicIrsaliyeIds, baslangicKaynakFaturaId, onDeleted, onOpenIrsaliye, onOpenCariHesapFis, onKirliChange }: FaturaKartiProps) {
  const { message, modal } = App.useApp()
  const { kullanici } = useAuth()
  const kayitYapan = kullanici ? `${kullanici.kod} - ${kullanici.ad}` : null
  const faturaTipiLabel = faturaTipiLabelMap[faturaTipi] || faturaTipi
  const satinalmaFaturasi = SATINALMA_FATURA_TIPLERI.has(faturaTipi)
  const kurFarkiFaturasi = KUR_FARKI_TIPLERI.has(faturaTipi)
  const eFaturaDestekli = faturaTipi === '120' || faturaTipi === '121'
  const alinanKurFarki = faturaTipi === '107'
  const [localId, setLocalId] = useState<number | undefined>(propId)
  const id = localId

  const [fasonTipiAd, setFasonTipiAd] = useState('')
  const [fasonTipiKayit, setFasonTipiKayit] = useState<number | null>(fasonTipiId ?? null)
  const [fasonTipleri, setFasonTipleri] = useState<{ id: number; ad: string }[]>([])

  const [faturaNo, setFaturaNo] = useState('')
  const [cariKod, setCariKod] = useState('')
  const [depoKod, setDepoKod] = useState('')
  const [faturaTarihi, setFaturaTarihi] = useState(dayjs())
  // Yeni faturada sevk tarihi bugünü default alır; mevcut kayıtta sunucudaki değer yüklenir.
  const [sevkTarihi, setSevkTarihi] = useState<dayjs.Dayjs | null>(() => (propId ? null : dayjs()))
  const [belgeNo, setBelgeNo] = useState('')
  const [bagliIrsaliyeler, setBagliIrsaliyeler] = useState<{ id: number; irsaliyeTipi: string; irsaliyeNo: string | null }[]>([])
  const [muhasebeFis, setMuhasebeFis] = useState<Fatura['muhasebeFis'] | null>(null)
  const [muhasebeModal, setMuhasebeModal] = useState<Fatura['muhasebeFis'] | null>(null)
  const [eFatura, setEFatura] = useState({
    durum: '',
    ettnNo: '',
    eFaturaNo: '',
    eFaturaTuru: '',
    xsltDosyaAdi: '',
  })
  const [eFaturaModalOpen, setEFaturaModalOpen] = useState(false)
  const [aciklama, setAciklama] = useState('')
  const [yetkili, setYetkili] = useState('')
  const [dovizCinsi, setDovizCinsi] = useState('TL')
  const [dovizKuru, setDovizKuru] = useState(0)
  const [dovizler, setDovizler] = useState<Doviz[]>([])
  const [verilenHizmetler, setVerilenHizmetler] = useState<VerilenHizmet[]>([])
  const [kaynakFaturaId, setKaynakFaturaId] = useState<number | null>(null)
  const [kaynakFatura, setKaynakFatura] = useState<Fatura | null>(null)
  const [kaynakAdaylar, setKaynakAdaylar] = useState<Fatura[]>([])
  const [masrafYeri, setMasrafYeri] = useState('')
  const [masrafYerleri, setMasrafYerleri] = useState<{ id: number; kod: string; ad: string; kullanimda: boolean }[]>([])
  const [kalemler, setKalemler] = useState<KalemRow[]>([])
  const [loading, setLoading] = useState<boolean>(() => Boolean(propId))
  const [raporModalAcik, setRaporModalAcik] = useState(false)
  const [irsaliyeModal, setIrsaliyeModal] = useState(false)
  const [baglanabilir, setBaglanabilir] = useState<Irsaliye[]>([])
  const [baglanabilirArama, setBaglanabilirArama] = useState('')
  const [seciliIrsaliyeler, setSeciliIrsaliyeler] = useState<number[]>([])
  const gridApiRef = useRef<GridApi<KalemRow> | null>(null)

  // Kaydedilmemiş değişiklik: faturaNo salt-okunur (otomatik).
  const { kirli, temizle } = useKirli([
    cariKod,
    depoKod,
    faturaTarihi,
    sevkTarihi,
    belgeNo,
    aciklama,
    yetkili,
    masrafYeri,
    fasonTipiKayit,
    bagliIrsaliyeler,
    kalemler,
    dovizCinsi,
    dovizKuru,
    kaynakFaturaId,
  ])

  useEffect(() => {
    onKirliChange?.(kirli)
  }, [kirli, onKirliChange])

  useEffect(() => {
    setLocalId(propId)
  }, [propId])

  useEffect(() => {
    let cancelled = false
    if (propId) {
      faturaApi
        .get(propId)
        .then(async (f) => {
          if (cancelled) return
          setFaturaNo(f.faturaNo)
          if (f.faturaTarihi) setFaturaTarihi(dayjs(f.faturaTarihi))
          setSevkTarihi(f.sevkTarihi ? dayjs(f.sevkTarihi) : null)
          setBelgeNo(f.sevkNo ?? '')
          setAciklama(f.aciklama ?? '')
          setYetkili(f.yetkili ?? '')
          setMasrafYeri(f.masrafYeri ?? '')
          setDovizCinsi(f.dovizCinsi || 'TL')
          setDovizKuru(Number(f.dovizKuru) || 0)
          setKaynakFaturaId(f.kaynakFaturaId ?? null)
          if (f.kaynakFaturaId) {
            setKaynakFatura(f.kaynakFatura ? ({ ...(f.kaynakFatura as any) } as Fatura) : null)
            faturaApi.get(f.kaynakFaturaId).then((k) => { if (!cancelled) setKaynakFatura(k) }).catch(() => {})
          } else {
            setKaynakFatura(null)
          }
          setFasonTipiKayit(f.fasonTipiId ?? null)
          setFasonTipiAd(f.fasonTipi?.ad ?? '')
          setCariKod(f.cariHesap?.kod ?? '')
          setDepoKod(f.depo?.kod ?? '')
          setBagliIrsaliyeler(f.irsaliyeler ?? [])
          setMuhasebeFis(f.muhasebeFis ?? null)
          setEFatura({
            durum: f.eFaturaDurum ?? '',
            ettnNo: f.ettnNo ?? '',
            eFaturaNo: f.eFaturaNo ?? '',
            eFaturaTuru: f.eFaturaTuru ?? '',
            xsltDosyaAdi: f.xsltDosyaAdi ?? '',
          })
          const bedenKodlari = await bedenKodlariGetir()
          if (cancelled) return
          const rows: KalemRow[] = (f.kalemler ?? []).map((k) => ({
            key: Math.random().toString(36).slice(2),
            irsaliyeKalemId: k.irsaliyeKalemId ?? null,
            irsaliyeNo: '',
            uretimHareketId: k.uretimHareketId ?? null,
            tip: k.tip ?? 'Malzeme',
            malzemeKod: k.verilenHizmet?.kod ?? k.malzeme?.kod ?? '',
            malzemeAd: k.verilenHizmet?.ad ?? k.malzeme?.ad ?? '',
            verilenHizmetId: k.verilenHizmetId ?? k.verilenHizmet?.id ?? null,
            barkod: k.takipNo ?? '',
            brutKg: Number(k.brutAgirlik) || 0,
            kg: Number(k.netAgirlik) || 0,
            brutMt: Number(k.brutMetre) || 0,
            mt: Number(k.netMetre) || 0,
            adet: Number(k.adet) || 0,
            hesapBirimi: k.olcuBirimi || 'kg',
            birimFiyat: Number(k.birimFiyat) || 0,
            doviz: k.doviz || 'TL',
            kdv: Number(k.kdv) || 0,
            kdvDahil: k.kdvDahil ?? false,
            iskontoOrani: Number(k.iskontoOrani) || 0,
            iskontoTutari: Number(k.iskontoTutari) || 0,
            satirTutari: Number(k.satirTutari) || 0,
            dovizTutari: Number(k.dovizTutari) || 0,
            aciklama: k.aciklama ?? '',
            varyant1RenkId: k.varyant1RenkId ?? k.varyant1Renk?.id ?? null,
            varyant1RenkKod: k.varyant1Renk?.kod ?? '',
            varyant1RenkAd: k.varyant1Renk?.ad ?? '',
            boyahaneRenkId: k.boyahaneRenkId ?? k.boyahaneRenk?.id ?? null,
            boyahaneRenkKod: k.boyahaneRenk?.kod ?? '',
            boyahaneRenkAd: k.boyahaneRenk?.ad ?? '',
            bedenId: k.bedenId ?? k.beden?.id ?? null,
            bedenKod:
              k.beden?.kod ??
              (k.bedenId != null ? (bedenKodlari.get(k.bedenId) ?? '') : ''),
          }))
          setKalemler(rows.length > 0 ? rows : [])
        })
        .catch((err) => message.error('Fatura yüklenemedi: ' + (err?.message || err)))
        .finally(() => {
          if (cancelled) return
          setLoading(false)
          temizle()
        })
    } else {
      setMuhasebeFis(null)
      setBagliIrsaliyeler([])
      setEFatura({ durum: '', ettnNo: '', eFaturaNo: '', eFaturaTuru: '', xsltDosyaAdi: '' })
      faturaApi
        .nextFaturaNo(faturaTipi)
        .then((res) => setFaturaNo(res.faturaNo))
        .catch(() => setFaturaNo('00000001'))
    }
    return () => { cancelled = true }
  }, [propId, faturaTipi, message, temizle])

  const masrafYeriSecenekleri = useMemo(
    () => masrafYerleri.filter((m) => m.kullanimda).map((m) => ({ value: m.kod, label: `${m.kod} - ${m.ad}` })),
    [masrafYerleri],
  )

  const kaynakOptions = useMemo(() => {
    const list = [...kaynakAdaylar]
    if (kaynakFatura && !list.some((f) => f.id === kaynakFatura.id)) list.unshift(kaynakFatura)
    return list.map((f) => ({
      value: f.id,
      label: `${f.faturaNo} - ${f.cariHesap?.ad ?? ''} (${f.dovizCinsi ?? ''} ${Number(f.dovizKuru ?? 0).toFixed(4)})`,
    }))
  }, [kaynakAdaylar, kaynakFatura])

  const dovizliFatura = !TL_KODLARI.has((dovizCinsi || '').toUpperCase())

  useEffect(() => {
    fasonTipiApi
      .list()
      .then((list) => setFasonTipleri(list.filter((f) => f.kullanimda).map((f) => ({ id: f.id, ad: f.ad }))))
      .catch(() => setFasonTipleri([]))
    masrafYeriApi.list().then(setMasrafYerleri).catch(() => setMasrafYerleri([]))
    dovizApi.list().then((list) => setDovizler(list.filter((d) => d.kullanimda))).catch(() => setDovizler([]))
    verilenHizmetApi.list().then((list) => setVerilenHizmetler(list.filter((v) => v.kullanimda))).catch(() => setVerilenHizmetler([]))
  }, [])

  useEffect(() => {
    if (propId || !kullanici?.id) return
    let active = true
    depoApi
      .atananlar()
      .then((res) => {
        if (!active || !res.varsayilanDepoKod) return
        const kod = res.varsayilanDepoKod
        setDepoKod((prev) => prev || kod)
        temizle()
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [propId, kullanici?.id, temizle])

  useEffect(() => {
    if (!kurFarkiFaturasi) return
    faturaApi
      .list()
      .then((all) => {
        const kullanilan = new Set(all.map((f) => f.kaynakFaturaId).filter((x): x is number => x != null))
        const adaylar = all.filter((f) => {
          if (id && f.id === id) return false
          if (KUR_FARKI_TIPLERI.has(f.faturaTipi)) return false
          const yon = alinanKurFarki ? ALINAN_KAYNAK_TIPLERI.has(f.faturaTipi) : VERILEN_KAYNAK_TIPLERI.has(f.faturaTipi)
          if (!yon) return false
          const cinsi = (f.dovizCinsi ?? '').toUpperCase()
          if (!cinsi || TL_KODLARI.has(cinsi) || !(Number(f.dovizKuru) > 0)) return false
          if (kullanilan.has(f.id)) return false
          return true
        })
        setKaynakAdaylar(adaylar)
      })
      .catch(() => setKaynakAdaylar([]))
  }, [kurFarkiFaturasi, alinanKurFarki, id])

  useEffect(() => {
    if (!id && fasonTipiId) {
      fasonTipiApi
        .get(fasonTipiId)
        .then((f) => setFasonTipiAd(f.ad))
        .catch(() => {})
    }
  }, [id, fasonTipiId])

  const hesapMiktariGetir = (k: KalemRow): number => {
    // Kartlardan büyük/küçük harf karışık gelebilir ('Adet' vs 'adet') → normalize et.
    switch (String(k.hesapBirimi ?? '').toLowerCase()) {
      case 'brutkg': return k.brutKg || 0
      case 'kg': return k.kg || 0
      case 'brutmt': return k.brutMt || 0
      case 'mt': return k.mt || 0
      case 'adet': return k.adet || 0
      default: return 0
    }
  }

  // Satır hesabı: iskonto matrahtan (KDV'den önce) düşülür.
  // kdvDahil=false → fiyat matrah; iskonto matrahtan. kdvDahil=true → fiyat KDV dahil;
  // iskonto KDV dahil tutardan düşülür, sonra KDV ayrıştırılır.
  // Satır kendi dövizinde hesaplanır; TL değilse fatura kuruyla TL'ye çevrilir.
  // satirTutari/matrah/kdv her zaman TL, dovizTutari satırın döviz cinsindendir.
  const satirHesapla = (k: KalemRow) => {
    const miktar = hesapMiktariGetir(k)
    const kdvOran = k.kdv || 0
    const iskonto = k.iskontoTutari || 0
    let matrahDoviz: number
    let kdvDoviz: number
    let dovizTutari: number
    if (k.kdvDahil) {
      const brutDahil = miktar * (k.birimFiyat || 0)
      const netDahil = Math.max(brutDahil - iskonto, 0)
      matrahDoviz = netDahil / (1 + kdvOran / 100)
      kdvDoviz = netDahil - matrahDoviz
      dovizTutari = netDahil
    } else {
      const brutMatrah = miktar * (k.birimFiyat || 0)
      matrahDoviz = Math.max(brutMatrah - iskonto, 0)
      kdvDoviz = matrahDoviz * kdvOran / 100
      dovizTutari = matrahDoviz + kdvDoviz
    }
    const yuvarla = (v: number) => Math.round(v * 100) / 100
    const satirDovizli = !TL_KODLARI.has((k.doviz || 'TL').toUpperCase())
    const kur = satirDovizli ? Number(dovizKuru) || 0 : 0
    if (kur > 0) {
      return {
        matrah: yuvarla(matrahDoviz * kur),
        kdv: yuvarla(kdvDoviz * kur),
        satirTutari: yuvarla(dovizTutari * kur),
        dovizTutari: yuvarla(dovizTutari),
      }
    }
    return {
      matrah: yuvarla(matrahDoviz),
      kdv: yuvarla(kdvDoviz),
      satirTutari: yuvarla(dovizTutari),
      dovizTutari: yuvarla(dovizTutari),
    }
  }

  // Kur veya satır dövizi değişince tüm satırların TL karşılıklarını yeniden hesapla.
  useEffect(() => {
    setKalemler((prev) => {
      if (prev.length === 0) return prev
      let degisti = false
      const next = prev.map((k) => {
        const h = satirHesapla(k)
        if (
          Math.abs((k.satirTutari || 0) - h.satirTutari) < 0.005
          && Math.abs((k.dovizTutari || 0) - h.dovizTutari) < 0.005
        ) return k
        degisti = true
        return { ...k, satirTutari: h.satirTutari, dovizTutari: h.dovizTutari }
      })
      return degisti ? next : prev
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dovizKuru, dovizCinsi])

  const updateKalem = (key: string, patch: Partial<KalemRow>) => {
    setKalemler((prev) =>
      prev.map((k) => {
        if (k.key !== key) return k
        const next = { ...k, ...patch }
        // İskonto oranı girilip tutar girilmediyse orandan tutarı türet.
        if ('iskontoOrani' in patch && !('iskontoTutari' in patch)) {
          const brutMatrah = hesapMiktariGetir(next) * (next.birimFiyat || 0)
          next.iskontoTutari = (next.iskontoOrani || 0) > 0 ? brutMatrah * (next.iskontoOrani || 0) / 100 : 0
        } else if ('iskontoTutari' in patch && !('iskontoOrani' in patch)) {
          const brutMatrah = hesapMiktariGetir(next) * (next.birimFiyat || 0)
          next.iskontoOrani = brutMatrah > 0 ? (next.iskontoTutari || 0) / brutMatrah * 100 : 0
        }
        const hesap = satirHesapla(next)
        next.satirTutari = hesap.satirTutari
        next.dovizTutari = hesap.dovizTutari
        return next
      }),
    )
  }

  // 22-Alınan Hizmet Faturası: yeni satırlar Hizmet tipli açılır, kod listesi hizmet kartlarından gelir.
  const varsayilanKalemTip: KalemRow['tip'] = faturaTipi === '22' || kurFarkiFaturasi ? 'Hizmet' : 'Malzeme'

  const addKalem = () => {
    if (kurFarkiFaturasi) {
      message.warning('Kur farkı faturasında tek hizmet satırı otomatik oluşturulur')
      return
    }
    setKalemler((prev) => [...prev, emptyKalem(varsayilanKalemTip, dovizCinsi)])
  }
  const removeKalem = (key: string) => {
    if (kurFarkiFaturasi) return
    setKalemler((prev) => {
      if (prev.length > 1) return prev.filter((k) => k.key !== key)
      return prev.map((k) => (k.key === key ? { ...emptyKalem(varsayilanKalemTip, dovizCinsi), key: k.key } : k))
    })
  }

  const kurGetir = async (cinsi: string, tarih: dayjs.Dayjs | null, tipZorunlu?: KurTipi) => {
    const kod = (cinsi || '').trim().toUpperCase()
    if (!kod || TL_KODLARI.has(kod)) return null
    try {
      const baz = (tarih ?? dayjs()).subtract(1, 'day')
      const tarihStr = baz.format('YYYY-MM-DD')
      const kurlar = await dovizApi.getKurlar(tarihStr)
      const satir = kurlar.find((k) => k.dovizKodu === kod)
      if (!satir) return null
      const tip = tipZorunlu ?? 'satis'
      let deger = kurDegeri(satir, tip)
      if (!(Number(deger) > 0)) deger = kurDegeri(satir, tip === 'alis' ? 'satis' : 'alis')
      if (!(Number(deger) > 0)) deger = kurDegeri(satir, 'efektifSatis') ?? kurDegeri(satir, 'efektifAlis')
      return deger != null && Number(deger) > 0 ? Number(deger) : null
    } catch {
      return null
    }
  }

  const kurFarkiRowOlustur = (kaynak: Fatura, yeniKur: number, sablon?: KalemRow): KalemRow => {
    const { matrahDoviz, kdvOrani } = kaynakMatrahVeKdv(kaynak.kalemler)
    const farkMatrah = matrahDoviz * (yeniKur - (Number(kaynak.dovizKuru) || 0))
    const kdvTutar = farkMatrah * kdvOrani / 100
    const brut = Math.round((farkMatrah + kdvTutar) * 100) / 100
    const bos = emptyKalem('Hizmet')
    return {
      ...bos,
      key: sablon?.key ?? bos.key,
      malzemeKod: sablon?.malzemeKod ?? '',
      malzemeAd: sablon?.malzemeAd ?? '',
      verilenHizmetId: sablon?.verilenHizmetId ?? null,
      adet: 1,
      hesapBirimi: 'adet',
      birimFiyat: brut,
      kdv: kdvOrani,
      kdvDahil: true,
      iskontoOrani: 0,
      iskontoTutari: 0,
      satirTutari: brut,
      dovizTutari: brut,
      doviz: 'TL',
      aciklama: sablon?.aciklama ?? '',
    }
  }

  const kaynakSec = async (faturaId: number | null) => {
    setKaynakFaturaId(faturaId)
    if (!faturaId) {
      setKaynakFatura(null)
      return
    }
    const kaynak = kaynakAdaylar.find((f) => f.id === faturaId) ?? (kaynakFatura?.id === faturaId ? kaynakFatura : null)
      ?? await faturaApi.get(faturaId).catch(() => null)
    if (!kaynak) return
    let tam = kaynak
    if (!kaynak.kalemler) {
      tam = await faturaApi.get(faturaId).catch(() => kaynak)
    }
    setKaynakFatura(tam)
    setCariKod(tam.cariHesap?.kod ?? '')
    setDovizCinsi(tam.dovizCinsi ?? 'TL')
    const kur = await kurGetir(tam.dovizCinsi ?? '', faturaTarihi, 'satis')
    setDovizKuru(kur ?? 0)
  }

  const baslangicKaynakRef = useRef(false)
  useEffect(() => {
    if (baslangicKaynakRef.current || propId || !kurFarkiFaturasi || !baslangicKaynakFaturaId) return
    baslangicKaynakRef.current = true
    void kaynakSec(baslangicKaynakFaturaId)
  }, [baslangicKaynakFaturaId, propId, kurFarkiFaturasi, kaynakSec])

  const kurFarkiOzet = useMemo(() => {
    if (!kurFarkiFaturasi || !kaynakFatura) return null
    const { matrahDoviz, kdvOrani } = kaynakMatrahVeKdv(kaynakFatura.kalemler)
    const farkMatrah = matrahDoviz * ((Number(dovizKuru) || 0) - (Number(kaynakFatura.dovizKuru) || 0))
    const kdv = farkMatrah * kdvOrani / 100
    return { matrahDoviz, kdvOrani, farkMatrah, kdv, brut: farkMatrah + kdv }
  }, [kurFarkiFaturasi, kaynakFatura, dovizKuru])

  useEffect(() => {
    if (!kurFarkiFaturasi || !kaynakFatura) return
    if (!(Number(dovizKuru) > 0)) return
    setKalemler((prev) => {
      const mevcut = prev[0]
      const yeni = kurFarkiRowOlustur(kaynakFatura, Number(dovizKuru), mevcut)
      if (
        mevcut
        && Math.abs((mevcut.satirTutari || 0) - (yeni.satirTutari || 0)) < 0.005
        && mevcut.kdv === yeni.kdv
        && mevcut.birimFiyat === yeni.birimFiyat
        && mevcut.malzemeKod === yeni.malzemeKod
        && mevcut.verilenHizmetId === yeni.verilenHizmetId
        && prev.length === 1
      ) return prev
      return [yeni]
    })
  }, [kurFarkiFaturasi, kaynakFatura, dovizKuru])

  const focusCellEditor = (colId: string, rowIndex: number, selectAll = false) => {
    const tryFocus = (attempt = 0) => {
      const cell = document.querySelector<HTMLElement>(
        `.kalemler-grid .ag-row[row-index="${rowIndex}"] .ag-cell[col-id="${colId}"]`,
      )
      const focusable = cell?.querySelector<HTMLElement>(
        'input:not([type="hidden"]), textarea, .ant-select-selector',
      )
      if (focusable) {
        const realInput =
          focusable.classList.contains('ant-select-selector')
            ? (focusable.closest('.ant-select')?.querySelector<HTMLElement>('input') ?? focusable)
            : focusable
        realInput.focus({ preventScroll: true })
        if (selectAll && realInput instanceof HTMLInputElement) realInput.select?.()
        if (document.activeElement !== realInput && attempt < 15) {
          requestAnimationFrame(() => tryFocus(attempt + 1))
        }
      } else if (attempt < 15) {
        requestAnimationFrame(() => tryFocus(attempt + 1))
      }
    }
    requestAnimationFrame(() => tryFocus())
  }

  const addKalemAndFocusMalzeme = () => {
    let newIndex = 0
    setKalemler((prev) => {
      newIndex = prev.length
      return [...prev, emptyKalem(varsayilanKalemTip, dovizCinsi)]
    })
    setTimeout(() => focusCellEditor('malzemeKod', newIndex, true), 50)
  }

  const [hizmetAdayOpen, setHizmetAdayOpen] = useState(false)
  const [hizmetAdayData, setHizmetAdayData] = useState<HizmetAdayi[]>([])
  const [hizmetAdayYukleniyor, setHizmetAdayYukleniyor] = useState(false)
  const [hizmetAdayArama, setHizmetAdayArama] = useState('')
  const hizmetAdayGridRef = useRef<GridApi>(null)

  const openHizmetAdaylari = async () => {
    if (!cariKod) {
      message.warning('Önce cari hesap seçin')
      return
    }
    setHizmetAdayArama('')
    setHizmetAdayData([])
    setHizmetAdayOpen(true)
    setHizmetAdayYukleniyor(true)
    try {
      const cari = await cariHesapApi.getByKod(cariKod)
      if (!cari) {
        message.warning('Cari hesap bulunamadı')
        return
      }
      const list = await uretimHareketApi.hizmetAdaylari('gelis', cari.id)
      setHizmetAdayData(list)
      if (list.length === 0) message.info('Bu cari için uygun hizmet hareketi bulunamadı')
    } catch (e: unknown) {
      message.error('Hizmet hareketleri alınamadı: ' + ((e as Error)?.message ?? String(e)))
      setHizmetAdayData([])
    } finally {
      setHizmetAdayYukleniyor(false)
    }
  }

  const hizmetAdayFiltreli = useMemo(() => {
    const arama = hizmetAdayArama.trim().toLocaleLowerCase('tr-TR')
    if (!arama) return hizmetAdayData
    return hizmetAdayData.filter((h) =>
      `${h.siparisNo} ${h.modelKod} ${h.renkAd} ${h.beden} ${h.islemAd} ${h.kalite} ${h.hizmetMalzemeKod ?? ''} ${h.hizmetMalzemeAd ?? ''}`
        .toLocaleLowerCase('tr-TR')
        .includes(arama),
    )
  }, [hizmetAdayData, hizmetAdayArama])

  const hizmetAdayKolonlar = useMemo<ColDef<HizmetAdayi>[]>(
    () => [
      { headerName: 'Sipariş No', field: 'siparisNo', width: 110 },
      { headerName: 'Model', field: 'modelKod', width: 120 },
      { headerName: 'Renk', field: 'renkAd', width: 100 },
      { headerName: 'Beden', field: 'beden', width: 70 },
      { headerName: 'İşlem', field: 'islemAd', width: 120 },
      { headerName: 'Kalite', field: 'kalite', width: 80 },
      { headerName: 'Miktar', field: 'miktar', width: 80, type: 'rightAligned' },
      { headerName: 'Bağlı', field: 'bagliMiktar', width: 80, type: 'rightAligned' },
      {
        headerName: 'Kalan', field: 'kalan', width: 80, type: 'rightAligned',
        cellClass: '!font-semibold !text-[#f57c00]',
      },
      {
        headerName: 'Hizmet Kartı', width: 170,
        valueGetter: (p) => (p.data ? `${p.data.hizmetMalzemeKod ?? ''} ${p.data.hizmetMalzemeAd ?? ''}`.trim() : ''),
      },
      { headerName: 'Öneri Açıklama', field: 'oneriAciklama', flex: 1, minWidth: 220 },
    ],
    [],
  )

  const hizmetAdaylariIceriAktar = () => {
    const secili = (hizmetAdayGridRef.current?.getSelectedRows() ?? []) as HizmetAdayi[]
    if (secili.length === 0) {
      message.warning('İçe aktarılacak hareket seçiniz')
      return
    }
    const yeniKalemler: KalemRow[] = secili.map((h) => {
      const miktar = Number(h.kalan) || 0
      const satir: KalemRow = {
        ...emptyKalem('Hizmet'),
        malzemeKod: h.hizmetMalzemeKod ?? '',
        malzemeAd: h.hizmetMalzemeAd ?? '',
        adet: miktar,
        hesapBirimi: 'adet',
        birimFiyat: Number(h.birimFiyat) || 0,
        doviz: h.dovizCinsi || dovizCinsi || 'TL',
        kdv: Number(h.kdv) || 0,
        kdvDahil: !!h.kdvDahil,
        aciklama: h.oneriAciklama ?? '',
        uretimHareketId: h.id,
      }
      const hizmetHesap = satirHesapla(satir)
      satir.satirTutari = hizmetHesap.satirTutari
      satir.dovizTutari = hizmetHesap.dovizTutari
      return satir
    })
    setKalemler((prev) => {
      const bosMu = prev.every((p) => !p.malzemeKod)
      return bosMu ? yeniKalemler : [...prev, ...yeniKalemler]
    })
    message.success(`${yeniKalemler.length} hizmet satırı içe aktarıldı`)
    setHizmetAdayOpen(false)
  }

  const openIrsaliyeModal = async () => {
    try {
      const list = await faturaApi.baglanabilirIrsaliyeler()
      setBaglanabilir(list)
      setBaglanabilirArama('')
      setSeciliIrsaliyeler([])
      setIrsaliyeModal(true)
    } catch (err: unknown) {
      message.error('İrsaliyeler alınamadı: ' + ((err as Error)?.message ?? String(err)))
    }
  }

  // İrsaliye listesinden "Fatura Oluştur" ile açıldıysa: kalemler kilitli taşınır.
  const irsaliyelerdenSatirlar = (secilen: Irsaliye[], bedenKodlari?: Map<number, string>): KalemRow[] => {
    const rows: KalemRow[] = []
    for (const irs of secilen) {
      for (const k of irs.kalemler ?? []) {
        rows.push({
          key: Math.random().toString(36).slice(2),
          irsaliyeKalemId: k.id ?? null,
          irsaliyeNo: irs.irsaliyeNo ?? '',
          uretimHareketId: null,
          tip: k.tip ?? 'Malzeme',
          malzemeKod: k.malzeme?.kod ?? '',
          malzemeAd: k.malzeme?.ad ?? '',
          verilenHizmetId: null,
          barkod: k.takipNo ?? '',
          brutKg: Number(k.brutAgirlik) || 0,
          kg: Number(k.netAgirlik) || 0,
          brutMt: Number(k.brutMetre) || 0,
          mt: Number(k.netMetre) || 0,
          adet: Number(k.adet) || 0,
          hesapBirimi: k.olcuBirimi || 'kg',
          birimFiyat: Number(k.birimFiyat) || 0,
          doviz: k.doviz || irs.dovizCinsi || 'TL',
          kdv: Number(k.kdv) || 0,
          kdvDahil: k.kdvDahil ?? false,
          iskontoOrani: Number(k.iskontoOrani) || 0,
          iskontoTutari: Number(k.iskontoTutari) || 0,
          satirTutari: Number(k.satirTutari) || 0,
          dovizTutari: Number((k as any).dovizTutari) || 0,
          aciklama: k.aciklama ?? '',
          varyant1RenkId: k.varyant1RenkId ?? k.varyant1Renk?.id ?? null,
          varyant1RenkKod: k.varyant1Renk?.kod ?? '',
          varyant1RenkAd: k.varyant1Renk?.ad ?? '',
          boyahaneRenkId: k.boyahaneRenkId ?? k.boyahaneRenk?.id ?? null,
          boyahaneRenkKod: k.boyahaneRenk?.kod ?? '',
          boyahaneRenkAd: k.boyahaneRenk?.ad ?? '',
          bedenId: k.bedenId ?? k.beden?.id ?? null,
          bedenKod:
            k.beden?.kod ??
            (k.bedenId != null ? (bedenKodlari?.get(k.bedenId) ?? '') : ''),
        })
      }
    }
    return rows
  }

  useEffect(() => {
    if (propId || !baslangicIrsaliyeIds?.length) return
    let cancelled = false
    setLoading(true)
    Promise.all([
      Promise.all(baslangicIrsaliyeIds.map((irsId) => irsaliyeApi.get(irsId))),
      bedenKodlariGetir(),
    ])
      .then(([list, bedenKodlari]) => {
        if (cancelled) return
        if (list[0]?.cariHesap?.kod) setCariKod(list[0].cariHesap.kod)
        // Faturaya taşınan ilk irsaliyenin deposu varsayılan olur.
        const depo = list.find((i) => i.depo?.kod)?.depo
        if (depo?.kod) setDepoKod(depo.kod)
        // İrsaliyeden taşınan döviz başlığı faturaya devralınır (satır TL karşılıkları için).
        const dovizli = list.find((i) => i.dovizCinsi && !TL_KODLARI.has(i.dovizCinsi.toUpperCase()))
        if (dovizli?.dovizCinsi) {
          setDovizCinsi(dovizli.dovizCinsi)
          setDovizKuru(Number(dovizli.dovizKuru) || 0)
        }
        setKalemler(irsaliyelerdenSatirlar(list, bedenKodlari))
      })
      .catch((err) => message.error('İrsaliye kalemleri alınamadı: ' + (err?.message || err)))
      .finally(() => {
        if (cancelled) return
        setLoading(false)
        temizle()
      })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propId])

  const confirmIrsaliyeEkle = async () => {
    const secilen = baglanabilir.filter((i) => seciliIrsaliyeler.includes(i.id))
    if (secilen.length === 0) {
      message.warning('İrsaliye seçilmedi')
      return
    }
    if (!cariKod && secilen[0]?.cariHesap?.kod) setCariKod(secilen[0].cariHesap.kod)
    const depo = secilen.find((i) => i.depo?.kod)?.depo
    if (!depoKod && depo?.kod) setDepoKod(depo.kod)
    if (TL_KODLARI.has((dovizCinsi || '').toUpperCase())) {
      const dovizli = secilen.find((i) => i.dovizCinsi && !TL_KODLARI.has(i.dovizCinsi.toUpperCase()))
      if (dovizli?.dovizCinsi) {
        setDovizCinsi(dovizli.dovizCinsi)
        setDovizKuru(Number(dovizli.dovizKuru) || 0)
      }
    }
    const rows = irsaliyelerdenSatirlar(secilen, await bedenKodlariGetir())
    setKalemler((prev) => {
      const bosMu = prev.every((p) => !p.malzemeKod)
      return bosMu ? rows : [...prev, ...rows]
    })
    setIrsaliyeModal(false)
    message.success(`${secilen.length} irsaliyeden ${rows.length} kalem aktarıldı (miktarlar kilitli)`)
  }

  const handleKaydet = async () => {
    if (!cariKod && !kurFarkiFaturasi) {
      message.warning('Cari hesap zorunludur')
      return
    }
    if (kurFarkiFaturasi) {
      if (!kaynakFaturaId || !kaynakFatura) {
        message.warning('Kaynak fatura seçilmelidir')
        return
      }
      if (!(Number(dovizKuru) > 0)) {
        message.warning('Yeni kur girilmelidir')
        return
      }
      if (kurFarkiOzet && kurFarkiOzet.farkMatrah <= 0) {
        message.warning('Kur farkı negatif veya sıfır. Bu durum için iade faturası kullanılmalıdır.')
        return
      }
    } else if (!TL_KODLARI.has((dovizCinsi || '').toUpperCase()) && !(Number(dovizKuru) > 0)) {
      message.warning('Dövizli fatura için kur girilmelidir')
      return
    }
    const gecerliKalemler = kalemler.filter((k) => k.malzemeKod)
    if (gecerliKalemler.length === 0) {
      message.warning(kurFarkiFaturasi ? 'Hizmet kartı seçilmelidir' : 'En az bir malzeme kalemi girilmelidir')
      return
    }
    setLoading(true)
    try {
      const [cariHesapRecord, depoRecord, malzemeList, verilenHizmetList] = await Promise.all([
        cariKod ? cariHesapApi.getByKod(cariKod) : Promise.resolve(null),
        depoKod ? depoApi.getByKod(depoKod) : Promise.resolve(null),
        malzemeApi.list(),
        kurFarkiFaturasi && !alinanKurFarki ? verilenHizmetApi.list() : Promise.resolve([]),
      ])
      const cariHesapId = kaynakFatura?.cariHesapId ?? cariHesapRecord?.id ?? null
      const depoId = depoRecord?.id ?? null
      const dovizBaslik = {
        dovizCinsi: kurFarkiFaturasi ? (kaynakFatura?.dovizCinsi ?? dovizCinsi) : (dovizCinsi || null),
        dovizKuru: kurFarkiFaturasi
          ? dovizKuru
          : (TL_KODLARI.has((dovizCinsi || '').toUpperCase()) ? null : (dovizKuru || null)),
        kaynakFaturaId: kurFarkiFaturasi ? kaynakFaturaId : null,
      }
      const kalemPayload = gecerliKalemler.map((k) => ({
        irsaliyeKalemId: k.irsaliyeKalemId,
        uretimHareketId: k.irsaliyeKalemId != null ? null : (k.uretimHareketId ?? null),
        malzemeId: k.verilenHizmetId ? null : (malzemeList.find((m) => m.kod === k.malzemeKod)?.id ?? null),
        verilenHizmetId: k.verilenHizmetId ?? (verilenHizmetList.find((v) => v.kod === k.malzemeKod)?.id ?? null),
        tip: k.tip || null,
        takipNo: k.barkod || null,
        brutAgirlik: k.brutKg,
        netAgirlik: k.kg,
        brutMetre: k.brutMt,
        netMetre: k.mt,
        adet: k.adet,
        olcuBirimi: k.hesapBirimi || null,
        miktar: hesapMiktariGetir(k),
        birimFiyat: k.birimFiyat,
        doviz: k.doviz || 'TL',
        kdv: k.kdv || null,
        kdvDahil: k.kdvDahil,
        iskontoOrani: k.iskontoOrani || null,
        iskontoTutari: k.iskontoTutari || null,
        satirTutari: k.satirTutari,
        dovizTutari: k.dovizTutari,
        aciklama: k.aciklama || null,
        varyant1RenkId: k.varyant1RenkId,
        boyahaneRenkId: k.boyahaneRenkId,
        bedenId: k.bedenId ?? null,
      })) as FaturaKalem[]

      if (id) {
        const updated = await faturaApi.update(id, {
          faturaTarihi: faturaTarihi.format('YYYY-MM-DD'),
          sevkTarihi: sevkTarihi ? sevkTarihi.format('YYYY-MM-DD') : null,
          sevkNo: belgeNo || null,
          aciklama: aciklama || null,
          masrafYeri: masrafYeri || null,
          cariHesapId,
          depoId,
          fasonTipiId: fasonTipiKayit,
          yetkili: yetkili || null,
          guncelleyen: kayitYapan,
          ...dovizBaslik,
          kalemler: kalemPayload,
        } as Fatura)
        setBagliIrsaliyeler(updated.irsaliyeler ?? [])
        setMuhasebeFis(updated.muhasebeFis ?? null)
        setMuhasebeModal(updated.muhasebeFis ?? null)
        message.success('Fatura güncellendi')
        temizle()
      } else {
        const created = await faturaApi.create({
          faturaNo,
          faturaTipi,
          faturaTarihi: faturaTarihi.format('YYYY-MM-DD'),
          sevkTarihi: sevkTarihi ? sevkTarihi.format('YYYY-MM-DD') : null,
          sevkNo: belgeNo || null,
          aciklama: aciklama || null,
          masrafYeri: masrafYeri || null,
          cariHesapId,
          depoId,
          fasonTipiId: fasonTipiKayit,
          yetkili: yetkili || null,
          kayitYapan,
          ...dovizBaslik,
          kalemler: kalemPayload,
        } as FaturaFormData & { kalemler: FaturaKalem[] })
        setLocalId(created.id)
        setBagliIrsaliyeler(created.irsaliyeler ?? [])
        setMuhasebeFis(created.muhasebeFis ?? null)
        setMuhasebeModal(created.muhasebeFis ?? null)
        message.success(
          (created.kalemler ?? []).some((k) => k.irsaliyeKalemId != null)
            ? 'Fatura ve kalemler kaydedildi'
            : 'Fatura kaydedildi (otomatik irsaliye oluştu)',
        )
        temizle()
      }
    } catch (err: unknown) {
      message.error('Hata: ' + ((err as Error)?.message ?? String(err)))
    } finally {
      setLoading(false)
    }
  }

  const handleSil = () => {
    if (!id) {
      message.warning('Önce kaydedilmiş bir fatura olmalı')
      return
    }
    modal.confirm({
      title: 'Faturayı Sil',
      content: `${faturaTipiLabel} - ${faturaNo} faturasını silmek istediğinize emin misiniz?`,
      okText: 'Evet, sil',
      okButtonProps: { danger: true },
      cancelText: 'Vazgeç',
      onOk: async () => {
        try {
          await faturaApi.remove(id)
          message.success('Fatura silindi')
          onDeleted?.(faturaTipi)
        } catch (err: unknown) {
          message.error('Fatura silinirken hata: ' + ((err as Error)?.message ?? String(err)))
        }
      },
    })
  }

  const colDefs = useMemo<ColDef<KalemRow>[]>(() => [
    {
      headerName: '', field: 'key', width: 40, minWidth: 40, maxWidth: 40,
      resizable: false, sortable: false, filter: false, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow }) => (
        <div className="!flex !items-center !justify-center !h-full !w-full">
          <Popconfirm
            title="Satırı sil"
            description="Bu satırı silmek istediğinize emin misiniz?"
            okText="Evet, sil"
            cancelText="Vazgeç"
            okButtonProps={{ danger: true, size: 'small' }}
            cancelButtonProps={{ size: 'small' }}
            placement="right"
            onConfirm={() => removeKalem(p.data.key)}
          >
            <Tooltip title="Satır Sil">
              <Button type="text" danger size="small" icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        </div>
      ),
    },
    {
      headerName: 'Kaynak', field: 'irsaliyeNo', width: 90, resizable: true,
      valueFormatter: (p) => (p.data?.irsaliyeKalemId != null ? `🔒 ${p.value || 'İrs.'}` : ''),
    },
    {
      headerName: 'Tip', field: 'tip', width: 110, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow }) => kurFarkiFaturasi ? (
        <span className="!px-2 !text-[12px]">Hizmet</span>
      ) : (
        <Select
          size="small"
          value={p.data.tip}
          onChange={(val) => updateKalem(p.data.key, { tip: val })}
          variant="borderless"
          className="!w-full !h-full !text-[12px] kalem-select"
          popupMatchSelectWidth={false}
          options={[
            { value: 'Malzeme', label: 'Malzeme' },
            { value: 'Hizmet', label: 'Hizmet' },
            { value: 'Demirbaş', label: 'Demirbaş' },
          ]}
        />
      ),
    },
    {
      headerName: kurFarkiFaturasi ? 'Hizmet Kodu' : 'Malzeme Kodu', field: 'malzemeKod', width: 160, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow; node: { rowIndex: number | null } }) => {
        if (kurFarkiFaturasi && !alinanKurFarki) {
          return (
            <Select
              size="small"
              showSearch
              optionFilterProp="label"
              value={p.data.verilenHizmetId ?? undefined}
              placeholder="Hizmet seçiniz"
              variant="borderless"
              className="!w-full !h-full !text-[12px] kalem-select"
              popupMatchSelectWidth={false}
              options={verilenHizmetler.map((v) => ({ value: v.id, label: `${v.kod} - ${v.ad}` }))}
              onChange={(vhId) => {
                const vh = verilenHizmetler.find((v) => v.id === vhId)
                updateKalem(p.data.key, {
                  verilenHizmetId: vhId,
                  malzemeKod: vh?.kod ?? '',
                  malzemeAd: vh?.ad ?? '',
                })
              }}
            />
          )
        }
        return (
          <SearchableMalzemeSelect
            value={p.data.malzemeKod}
            widthClass="!w-full"
            className="!w-full !h-full !text-[12px] kalem-select"
            tip={p.data.tip === 'Hizmet' || faturaTipi === '107' ? 6 : undefined}
            onChange={(kod, rec) => {
              const rawKdv = rec ? String((rec as Malzeme).kdvGenel ?? '').replace('%', '').replace(',', '.') : ''
              const kdv = parseFloat(rawKdv) || 0
              const hesapBirimi = (rec as Malzeme)?.hesapBirimi ?? p.data.hesapBirimi
              const barkod = (rec as Malzeme)?.barkod ?? ''
              const kdvDahil = (rec as Malzeme)?.kdvDahil ?? p.data.kdvDahil
              updateKalem(p.data.key, {
                malzemeKod: kod,
                malzemeAd: (rec as Malzeme)?.ad ?? '',
                verilenHizmetId: null,
                barkod,
                kdv,
                hesapBirimi,
                kdvDahil,
              })
              if (kod && p.node.rowIndex != null) focusNextCell('malzemeKod', p.node.rowIndex)
            }}
          />
        )
      },
    },
    { headerName: 'Malzeme Adı', field: 'malzemeAd', flex: 1, minWidth: 120 },
    {
      headerName: 'Beden', field: 'bedenKod', width: 80,
      valueFormatter: (p) => p.value || '-',
    },
    {
      headerName: 'Varyant 1', field: 'varyant1RenkId', width: 130, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow }) => (
        <SearchableRenkSelect
          value={p.data.varyant1RenkId}
          adGoster={false}
          widthClass="!w-full"
          className="!w-full !h-full"
          onChange={(renkId, rec) => updateKalem(p.data.key, {
            varyant1RenkId: renkId ?? null,
            varyant1RenkKod: rec?.kod ?? '',
            varyant1RenkAd: rec?.ad ?? '',
          })}
        />
      ),
    },
    {
      headerName: 'Varyant 1 Açıklama', field: 'varyant1RenkAd', width: 160,
      valueFormatter: (p) => p.value || '-',
    },
    ...(fasonFisTipleri.includes(faturaTipi)
      ? [
          {
            headerName: 'Boyahane Renk Kodu', field: 'boyahaneRenkId', width: 130, cellClass: '!p-0',
            cellRenderer: (p: { data: KalemRow }) => (
              <SearchableRenkSelect
                tip={2}
                value={p.data.boyahaneRenkId}
                adGoster={false}
                widthClass="!w-full"
                className="!w-full !h-full"
                onChange={(renkId, rec) => updateKalem(p.data.key, {
                  boyahaneRenkId: renkId ?? null,
                  boyahaneRenkKod: rec?.kod ?? '',
                  boyahaneRenkAd: rec?.ad ?? '',
                })}
              />
            ),
          } as ColDef<KalemRow>,
          {
            headerName: 'Boyahane Renk Adı', field: 'boyahaneRenkAd', width: 160,
            valueFormatter: (p) => p.value || '-',
          } as ColDef<KalemRow>,
        ]
      : []),
    {
      headerName: 'Barkod', field: 'barkod', width: 120, resizable: true,
      valueFormatter: (p) => p.value || '-',
    },
    {
      headerName: 'Brüt Kg', field: 'brutKg', width: 90, cellClass: '!p-0', type: 'rightAligned',
      cellRenderer: (p: { data: KalemRow; value: number; node: { rowIndex: number | null } }) => (
        <TurkishNumberInput
          value={p.value}
          disabled={p.data.irsaliyeKalemId != null}
          onChange={(val) => updateKalem(p.data.key, { brutKg: val })}
          onEnter={() => p.node.rowIndex != null && focusNextCell('brutKg', p.node.rowIndex)}
          className="!w-full !h-full !text-[12px] kalem-input"
        />
      ),
    },
    {
      headerName: 'Kg', field: 'kg', width: 90, cellClass: '!p-0', type: 'rightAligned',
      cellRenderer: (p: { data: KalemRow; value: number; node: { rowIndex: number | null } }) => (
        <TurkishNumberInput
          value={p.value}
          disabled={p.data.irsaliyeKalemId != null}
          onChange={(val) => updateKalem(p.data.key, { kg: val })}
          onEnter={() => p.node.rowIndex != null && focusNextCell('kg', p.node.rowIndex)}
          className="!w-full !h-full !text-[12px] kalem-input"
        />
      ),
    },
    {
      headerName: 'Brüt Mt', field: 'brutMt', width: 90, cellClass: '!p-0', type: 'rightAligned',
      cellRenderer: (p: { data: KalemRow; value: number; node: { rowIndex: number | null } }) => (
        <TurkishNumberInput
          value={p.value}
          disabled={p.data.irsaliyeKalemId != null}
          onChange={(val) => updateKalem(p.data.key, { brutMt: val })}
          onEnter={() => p.node.rowIndex != null && focusNextCell('brutMt', p.node.rowIndex)}
          className="!w-full !h-full !text-[12px] kalem-input"
        />
      ),
    },
    {
      headerName: 'Mt', field: 'mt', width: 90, cellClass: '!p-0', type: 'rightAligned',
      cellRenderer: (p: { data: KalemRow; value: number; node: { rowIndex: number | null } }) => (
        <TurkishNumberInput
          value={p.value}
          disabled={p.data.irsaliyeKalemId != null}
          onChange={(val) => updateKalem(p.data.key, { mt: val })}
          onEnter={() => p.node.rowIndex != null && focusNextCell('mt', p.node.rowIndex)}
          className="!w-full !h-full !text-[12px] kalem-input"
        />
      ),
    },
    {
      headerName: 'Adet', field: 'adet', width: 90, cellClass: '!p-0', type: 'rightAligned',
      cellRenderer: (p: { data: KalemRow; value: number; node: { rowIndex: number | null } }) => (
        <TurkishNumberInput
          value={p.value}
          disabled={p.data.irsaliyeKalemId != null}
          onChange={(val) => updateKalem(p.data.key, { adet: val })}
          onEnter={() => p.node.rowIndex != null && focusNextCell('adet', p.node.rowIndex)}
          className="!w-full !h-full !text-[12px] kalem-input"
        />
      ),
    },
    {
      headerName: 'Hesap Birimi', field: 'hesapBirimi', width: 110, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow }) => (
        <Select
          size="small"
          value={p.data.hesapBirimi}
          disabled={p.data.irsaliyeKalemId != null}
          onChange={(val) => updateKalem(p.data.key, { hesapBirimi: val })}
          variant="borderless"
          className="!w-full !h-full !text-[12px] kalem-select"
          popupMatchSelectWidth={false}
          options={[
            { value: 'brutKg', label: 'Brüt Kg' },
            { value: 'kg', label: 'Kg' },
            { value: 'brutMt', label: 'Brüt Mt' },
            { value: 'mt', label: 'Mt' },
            { value: 'adet', label: 'Adet' },
          ]}
        />
      ),
    },
    {
      headerName: 'Birim Fiyat', field: 'birimFiyat', width: 100, cellClass: '!p-0', type: 'rightAligned',
      cellRenderer: (p: { data: KalemRow; value: number; node: { rowIndex: number | null } }) => (
        <TurkishNumberInput
          value={p.value}
          onChange={(val) => updateKalem(p.data.key, { birimFiyat: val })}
          onEnter={() => p.node.rowIndex != null && focusNextCell('birimFiyat', p.node.rowIndex)}
          className="!w-full !h-full !text-[12px] kalem-input"
        />
      ),
    },
    {
      headerName: 'Döviz', field: 'doviz', width: 80, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow }) => (
        <Select
          size="small"
          value={p.data.doviz}
          onChange={(val) => updateKalem(p.data.key, { doviz: val })}
          variant="borderless"
          className="!w-full !h-full !text-[12px] kalem-select"
          popupMatchSelectWidth={false}
          options={[
            { value: 'TL', label: 'TL' },
            { value: 'USD', label: 'USD' },
            { value: 'EUR', label: 'EUR' },
          ]}
        />
      ),
    },
    {
      headerName: 'Kur', colId: 'kur', width: 90, type: 'rightAligned',
      valueGetter: () => (dovizliFatura ? Number(dovizKuru) || 0 : 0),
      valueFormatter: (p) =>
        Number(p.value) > 0
          ? new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(Number(p.value))
          : '-',
    },
    {
      headerName: 'KDV D/H', field: 'kdvDahil', width: 90, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow }) => (
        <Select
          size="small"
          value={p.data.kdvDahil ? 'dahil' : 'haric'}
          onChange={(val) => updateKalem(p.data.key, { kdvDahil: val === 'dahil' })}
          variant="borderless"
          className="!w-full !h-full !text-[12px] kalem-select"
          popupMatchSelectWidth={false}
          options={[
            { value: 'haric', label: 'Hariç' },
            { value: 'dahil', label: 'Dahil' },
          ]}
        />
      ),
    },
    {
      headerName: 'İskonto %', field: 'iskontoOrani', width: 90, cellClass: '!p-0', type: 'rightAligned',
      cellRenderer: (p: { data: KalemRow; value: number; node: { rowIndex: number | null } }) => (
        <TurkishNumberInput
          value={p.value}
          onChange={(val) => updateKalem(p.data.key, { iskontoOrani: val })}
          onEnter={() => p.node.rowIndex != null && focusNextCell('iskontoOrani', p.node.rowIndex)}
          className="!w-full !h-full !text-[12px] kalem-input"
        />
      ),
    },
    {
      headerName: 'İskonto', field: 'iskontoTutari', width: 100, cellClass: '!p-0', type: 'rightAligned',
      cellRenderer: (p: { data: KalemRow; value: number; node: { rowIndex: number | null } }) => (
        <TurkishNumberInput
          value={p.value}
          onChange={(val) => updateKalem(p.data.key, { iskontoTutari: val })}
          onEnter={() => p.node.rowIndex != null && focusNextCell('iskontoTutari', p.node.rowIndex)}
          className="!w-full !h-full !text-[12px] kalem-input"
        />
      ),
    },
    {
      headerName: 'KDV %', field: 'kdv', width: 80, cellClass: '!p-0', type: 'rightAligned',
      cellRenderer: (p: { data: KalemRow; value: number; node: { rowIndex: number | null } }) => (
        <TurkishNumberInput
          value={p.value}
          onChange={(val) => updateKalem(p.data.key, { kdv: val })}
          onEnter={() => p.node.rowIndex != null && focusNextCell('kdv', p.node.rowIndex)}
          className="!w-full !h-full !text-[12px] kalem-input"
        />
      ),
    },
    {
      headerName: 'Tutar', field: 'satirTutari', width: 120, resizable: true, type: 'rightAligned',
      valueFormatter: (p) => numberFormat(p.value as number),
    },
    {
      headerName: 'Döviz Tutarı', field: 'dovizTutari', width: 120, resizable: true, type: 'rightAligned',
      valueFormatter: (p) => numberFormat(p.value as number),
    },
    {
      headerName: 'Açıklama', field: 'aciklama', width: 160, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow; value: string; node: { rowIndex: number | null } }) => (
        <CellTextInput
          value={p.value ?? ''}
          onCommit={(val) => updateKalem(p.data.key, { aciklama: val })}
          onEnter={() => addKalemAndFocusMalzeme()}
          className="!w-full !h-full !text-[12px] kalem-input"
        />
      ),
    },
  ], [faturaTipi, dovizliFatura, dovizKuru])

  const focusNextCell = (currentColId: string, rowIndex: number) => {
    const editableCols = colDefs.map((c) => c.field as string).filter((f) => f && f !== 'key' && f !== 'malzemeAd' && f !== 'varyant1RenkAd' && f !== 'irsaliyeNo' && f !== 'satirTutari' && f !== 'dovizTutari' && f !== 'bedenKod')
    const idx = editableCols.indexOf(currentColId)
    if (idx === -1) return
    if (idx < editableCols.length - 1) {
      const nextCol = editableCols[idx + 1]
      gridApiRef.current?.setFocusedCell(rowIndex, nextCol)
      focusCellEditor(nextCol, rowIndex, true)
    } else {
      const firstCol = editableCols[0]
      const nextRow = rowIndex + 1
      if (nextRow < kalemler.length) {
        gridApiRef.current?.setFocusedCell(nextRow, firstCol)
        focusCellEditor(firstCol, nextRow, true)
      }
    }
  }

  const storageKey = 'faturaKarti_' + faturaTipi
  const kolonLayoutKey = useCallback(
    () => `kolon_layout_${kullanici?.id ?? 'anonim'}_${storageKey}`,
    [kullanici?.id, storageKey],
  )
  const [kolonChooserOpen, setKolonChooserOpen] = useState(false)
  const kalemGridDefaultColDef = useMemo(() => ({ resizable: true, sortable: false }), [])
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return defaultHiddenColsFor()
    try {
      const raw = localStorage.getItem(kolonLayoutKey())
      if (!raw) return defaultHiddenColsFor()
      const kayitlar: KolonKaydi[] = JSON.parse(raw)
      return new Set(kayitlar.filter((k) => k.gizli).map((k) => k.kolonAdi))
    } catch { return defaultHiddenColsFor() }
  })

  const chooserCols = useMemo(
    () =>
      colDefs
        .map((c) => ({
          id: c.colId ?? c.field ?? '',
          label: c.headerName ?? '',
        }))
        .filter((c) => c.id && c.id !== 'key'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const syncHiddenFromGrid = useCallback(() => {
    const api = gridApiRef.current
    if (!api) return
    const states = api.getColumnState()
    if (!states) return
    setHiddenCols(new Set(states.filter((s) => s.hide).map((s) => s.colId)))
  }, [])

  const applyKolonKayitlari = useCallback((api: GridApi<KalemRow>, kayitlar: KolonKaydi[]) => {
    // Kalem gridinde sıralama kapalı: yeni satır her zaman listenin sonuna eklenir.
    applyKolonDurumu(api, kayitlar, false)
  }, [])

  // Kayıtlı kolon durumunu (localStorage) grid'e uygular; firstDataRendered'da
  // tekrar çağrılır çünkü AG Grid ilk veri işleminde sıralamayı sıfırlayabiliyor.
  const applyLocalKolonlar = useCallback((api: GridApi<KalemRow>) => {
    try {
      const lsKayitlar: KolonKaydi[] = JSON.parse(localStorage.getItem(kolonLayoutKey()) || '[]')
      if (lsKayitlar.length > 0) applyKolonDurumu(api, lsKayitlar, false)
    } catch { /* sessiz */ }
  }, [kolonLayoutKey])

  const tryLoadKolonFromDb = useCallback((api: GridApi<KalemRow>) => {
    let lsKayitlar: KolonKaydi[] = []
    try {
      lsKayitlar = JSON.parse(localStorage.getItem(kolonLayoutKey()) || '[]')
    } catch { lsKayitlar = [] }
    if (lsKayitlar.length > 0) {
      applyKolonKayitlari(api, lsKayitlar)
      syncHiddenFromGrid()
      return
    }
    kolonSecimiApi.get(storageKey)
      .then((dbKayitlar) => {
        if (dbKayitlar.length > 0) {
          applyKolonKayitlari(api, dbKayitlar)
        }
        syncHiddenFromGrid()
      })
      .catch(() => {
        syncHiddenFromGrid()
      })
  }, [applyKolonKayitlari, syncHiddenFromGrid, storageKey, kolonLayoutKey])

  const persistKolonlar = useCallback((): boolean => {
    const api = gridApiRef.current
    if (!api) return false
    const states = api.getColumnState()
    if (!states) return false
    const kolonlar: KolonKaydi[] = states.map((s, idx) => ({
      kolonAdi: s.colId,
      gizli: s.hide ?? false,
      genislik: s.width ?? null,
      sira: idx,
      siralamaYon: s.sort ?? null,
    }))
    try {
      localStorage.setItem(kolonLayoutKey(), JSON.stringify(kolonlar))
    } catch {
      return false
    }
    if (kullanici?.id) {
      kolonSecimiApi.save(storageKey, kolonlar)
        .catch(() => message.error('Kolon durumu sunucuya kaydedilemedi'))
    }
    return true
  }, [kullanici?.id, kolonLayoutKey, storageKey, message])

  const toggleKolon = (id: string, visible: boolean) => {
    setHiddenCols((prev) => {
      const next = new Set(prev)
      if (visible) next.delete(id)
      else next.add(id)
      return next
    })
    gridApiRef.current?.setColumnsVisible([id], visible)
    persistKolonlar()
  }

  const saveKolonlar = useCallback(() => {
    if (persistKolonlar()) message.success('Kolon durumu kaydedildi')
    else message.error('Kolon durumu kaydedilemedi')
    setKolonChooserOpen(false)
  }, [persistKolonlar, message])

  const eFaturaDurumUygula = (p: Awaited<ReturnType<typeof eFaturaApi.get>>) => {
    setEFatura((prev) => ({
      ...prev,
      durum: p.eFatura.durum ?? '',
      ettnNo: p.eFatura.ettnNo ?? '',
      eFaturaNo: p.eFatura.eFaturaNo ?? '',
      eFaturaTuru: p.eFatura.eFaturaTuru ?? '',
      xsltDosyaAdi: p.eFatura.xsltDosyaAdi ?? prev.xsltDosyaAdi,
    }))
  }

  const eFaturaTazele = () => {
    if (!id) return
    eFaturaApi
      .get(id)
      .then(eFaturaDurumUygula)
      .catch(() => {})
  }

  // e-Fatura işlemleri sunucudaki kayıtlı fatura üzerinden çalışır; karttaki
  // durum/no alanları işlem sonrası tazelenir (e-İrsaliye akışıyla aynı).
  const eFaturaAc = async () => {
    if (!id) {
      message.warning('Önce faturayı kaydedin')
      return
    }
    if (kirli) {
      message.warning('Faturada kaydedilmemiş değişiklikler var, önce kaydedin')
      return
    }
    const iptalMi = eFatura.durum === 'İptal'
    if (eFatura.eFaturaNo && !iptalMi && eFatura.durum === 'Dosya Gönderildi') {
      message.warning('Gönderilmiş e-Fatura yeniden oluşturulamaz; belgenin içeriği değiştirilemez')
      return
    }
    const yeniden = !!eFatura.eFaturaNo && !iptalMi
    try {
      const p = await eFaturaApi.olustur(id, yeniden ? { yenile: true } : undefined)
      eFaturaDurumUygula(p)
      setEFaturaModalOpen(true)
    } catch (err: unknown) {
      message.error(hataMetni(err, 'e-Fatura oluşturulamadı'))
    }
  }

  const eFaturaGoruntule = () => {
    if (!id) return
    if (!eFatura.eFaturaNo || eFatura.durum === 'İptal') {
      message.warning('Görüntülenecek e-Fatura yok')
      return
    }
    if (kirli) {
      message.warning('Faturada kaydedilmemiş değişiklikler var, önce kaydedin')
      return
    }
    setEFaturaModalOpen(true)
  }

  const eFaturaGonder = () => {
    if (!id) return
    if (!eFatura.eFaturaNo) {
      message.warning('Önce e-Fatura oluşturmalısınız')
      return
    }
    if (eFatura.durum === 'İptal') {
      message.warning('İptal edilmiş e-Fatura gönderilemez; önce yeniden oluşturun')
      return
    }
    const no = eFatura.eFaturaNo
    modal.confirm({
      title: 'e-Fatura Gönder',
      content: `${no} numaralı e-Fatura gönderilsin mi? (simülasyon)`,
      okText: 'Gönder',
      cancelText: 'Vazgeç',
      onOk: async () => {
        try {
          const p = await eFaturaApi.gonder(id)
          eFaturaDurumUygula(p)
          message.success('e-Fatura gönderildi (simülasyon)')
        } catch (e) {
          message.error(hataMetni(e))
        }
      },
    })
  }

  const eFaturaIptal = () => {
    if (!id) return
    if (!eFatura.eFaturaNo) {
      message.warning('Bu faturada iptal edilecek e-Fatura yok')
      return
    }
    if (eFatura.durum !== 'Dosya Oluşturuldu' && eFatura.durum !== 'Dosya Gönderildi') {
      message.warning('e-Fatura bu durumda iptal edilemez')
      return
    }
    const no = eFatura.eFaturaNo
    modal.confirm({
      title: 'e-Faturayı Boşa Düşür',
      content: `${no} numaralı e-Fatura iptal edilecek. Belge "İptal" durumunda kalır; yeniden oluşturulursa yeni belge no ve ETTN alınır. Devam?`,
      okText: 'İptal Et',
      okButtonProps: { danger: true },
      cancelText: 'Vazgeç',
      onOk: async () => {
        try {
          const p = await eFaturaApi.iptal(id)
          eFaturaDurumUygula(p)
          message.success('e-Fatura iptal edildi')
        } catch (e) {
          message.error(hataMetni(e))
        }
      },
    })
  }

  const eFaturaBelgeNoSifirla = () => {
    if (!id) return
    if (!eFatura.eFaturaNo) {
      message.warning('Bu faturada sıfırlanacak e-Fatura yok')
      return
    }
    if (eFatura.durum !== 'Dosya Oluşturuldu') {
      message.warning('Yalnızca gönderilmemiş belgenin numarası sıfırlanabilir')
      return
    }
    const no = eFatura.eFaturaNo
    modal.confirm({
      title: 'Belge No Sıfırla',
      content: `${no} numaralı gönderilmemiş belge iptal edilecek ve sayaç 1 geri alınacak; numara bir sonraki e-Fatura'da kullanılacak. Bu numaradan sonra belge varsa işlem yapılamaz. Devam?`,
      okText: 'Sıfırla',
      okButtonProps: { danger: true },
      cancelText: 'Vazgeç',
      onOk: async () => {
        try {
          const p = await eFaturaApi.belgeNoSifirla(id)
          eFaturaDurumUygula(p)
          message.success('Belge no sıfırlandı; numara sayaçtan geri alındı')
        } catch (e) {
          message.error(hataMetni(e))
        }
      },
    })
  }

  const eFaturaMenuItems: NonNullable<MenuProps['items']> = [
    {
      key: 'e-fatura-goruntule',
      label: 'e-Fatura Görüntüle',
      disabled: !eFatura.eFaturaNo || eFatura.durum === 'İptal',
      onClick: eFaturaGoruntule,
    },
    {
      key: 'e-fatura-olustur',
      label: eFatura.eFaturaNo && eFatura.durum !== 'İptal' ? 'Yeniden Oluştur' : 'e-Fatura Oluştur',
      onClick: eFaturaAc,
    },
    {
      key: 'e-fatura-gonder',
      label: 'Gönder',
      disabled: !eFatura.eFaturaNo || eFatura.durum === 'Dosya Gönderildi' || eFatura.durum === 'İptal',
      onClick: eFaturaGonder,
    },
    {
      key: 'e-fatura-belge-no-sifirla',
      label: 'Belge No Sıfırla',
      disabled: !eFatura.eFaturaNo || eFatura.durum !== 'Dosya Oluşturuldu',
      onClick: eFaturaBelgeNoSifirla,
    },
    {
      key: 'e-fatura-iptal',
      label: 'Boşa Düşür (İptal)',
      danger: true,
      disabled: !eFatura.eFaturaNo || eFatura.durum === 'İptal',
      onClick: eFaturaIptal,
    },
  ]

  const contextMenuItems: MenuProps['items'] = [
    { key: 'save-columns', label: 'Kolon Durumu Kaydet', onClick: saveKolonlar },
    ...(kurFarkiFaturasi ? [] : [
      { key: 'satir-ekle', label: 'Satır Ekle', icon: <PlusOutlined />, onClick: addKalem },
      { key: 'irsaliye-ekle', label: 'İrsaliye Ekle...', icon: <LinkOutlined />, onClick: openIrsaliyeModal },
    ] as NonNullable<MenuProps['items']>),
    ...(eFaturaDestekli && id
      ? [{
          key: 'e-fatura-islemleri',
          label: 'e-Fatura İşlemleri',
          icon: <FileTextOutlined />,
          children: eFaturaMenuItems,
        }]
      : []),
    ...(cariKod && ['11', '22'].includes(faturaTipi)
      ? [{ key: 'hizmet-gelen', label: 'Üretim İşçilik Gelen Fişi Oluştur', onClick: openHizmetAdaylari }]
      : []),
  ]

  const kolonChooserContent = (
    <div className="!flex !flex-col !gap-1 !max-h-80 !overflow-auto !min-w-40">
      {chooserCols.map((c) => (
        <Checkbox
          key={c.id}
          checked={!hiddenCols.has(c.id)}
          onChange={(e) => toggleKolon(c.id, e.target.checked)}
          className="!text-[12px]"
        >
          {c.label}
        </Checkbox>
      ))}
    </div>
  )

  const toplam = kalemler.reduce((acc, k) => acc + (k.satirTutari || 0), 0)
  const toplamMatrah = kalemler.reduce((acc, k) => acc + satirHesapla(k).matrah, 0)
  const toplamKdv = toplam - toplamMatrah
  const kalemSayisi = kalemler.length
  const dovizToplamGoster = dovizliFatura && Number(dovizKuru) > 0
  const dovizKarsiligi = (v: number) => (dovizToplamGoster ? v / Number(dovizKuru) : 0)

  const baglanabilirFiltreli = baglanabilir.filter(
    (d) =>
      !baglanabilirArama ||
      `${d.irsaliyeNo} ${d.cariHesap?.ad ?? ''} ${d.cariHesap?.kod ?? ''}`
        .toLocaleLowerCase('tr-TR')
        .includes(baglanabilirArama.toLocaleLowerCase('tr-TR')),
  )

  return (
    <Spin spinning={loading} classNames={{ root: '!h-full [&_.ant-spin-container]:!h-full' }}>
      <div className="!px-3 !flex !flex-col !h-full !overflow-hidden">
        <div style={{ marginLeft: -12, marginRight: -12 }}>
          <CardToolbar
            buttons={createToolbarButtons({
              onSave: handleKaydet,
              onDelete: handleSil,
              onReport: () => setRaporModalAcik(true),
            }, {
              save: { accent: kirli },
              delete: { onClick: handleSil, label: 'Sil', disabled: !id, danger: true },
              report: { label: 'Rapor', onClick: () => setRaporModalAcik(true), disabled: !id },
            })}
          />
        </div>
        <Tabs
          defaultActiveKey="genel"
          size="small"
          tabBarGutter={2}
          className={`!flex-1 !flex !flex-col !min-h-0 !overflow-hidden [&_.ant-tabs-body-holder]:!min-h-0 [&_.ant-tabs-body-holder]:!overflow-hidden [&_.ant-tabs-body]:!h-full [&_.ant-tabs-body]:!min-h-0 [&_.ant-tabs-body]:!overflow-hidden [&_.ant-tabs-content]:!h-full [&_.ant-tabs-content]:!min-h-0 [&_.ant-tabs-content]:!overflow-hidden [&_.ant-tabs-nav]:!mb-2 [&_.ant-tabs-nav]:!border-b [&_.ant-tabs-nav]:!border-gray-200 [&_.ant-tabs-nav]:!flex-shrink-0 [&_.ant-tabs-tab]:!text-[12px] [&_.ant-tabs-tab]:!px-2 [&_.ant-tabs-tab]:!py-1 [&_.ant-tabs-tab]:!bg-[#E0E0E0] [&_.ant-tabs-tab]:!border [&_.ant-tabs-tab]:!border-gray-200 [&_.ant-tabs-tab]:!text-[#333] [&_.ant-tabs-tab-active]:!bg-white [&_.ant-tabs-tab-active]:!border-t-2 [&_.ant-tabs-tab-active]:!border-t-[#FF9933] [&_.ant-tabs-tab-active]:!text-[#FF9933] [&_.ant-tabs-ink-bar]:!hidden${eFaturaDestekli ? '' : ' [&_.ant-tabs-nav]:!hidden'}`}
          items={[
            {
              key: 'genel',
              label: 'Genel',
              children: (
                <div className="!flex !flex-col !h-full">
          <div className="!flex-shrink-0 !space-y-1.5">
            <div className="!flex !gap-2">
              <div className="!shrink-0 !border !border-gray-200 !rounded-sm !p-2">
                <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">Genel Bilgiler</div>
                <div className="!space-y-0.5">
                  <div className="!flex !items-center !gap-3">
                    <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Fiş No</div>
                    <Input size="small" value={faturaNo} className="!w-48 !text-[12px]" readOnly />
                  </div>
                  <div className="!flex !items-center !gap-3">
                    <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Fatura Tarihi</div>
                    <DatePicker size="small" value={faturaTarihi} onChange={(d) => d && setFaturaTarihi(d)} format="DD.MM.YYYY" placeholder="Fatura tarihi" className="!w-48 !text-[12px]" />
                  </div>
                  <div className="!flex !items-center !gap-3">
                    <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Sevk Tarihi</div>
                    <DatePicker size="small" value={sevkTarihi} onChange={(d) => setSevkTarihi(d)} format="DD.MM.YYYY" placeholder="Sevk tarihi" className="!w-48 !text-[12px]" />
                  </div>
                  <div className="!flex !items-center !gap-3">
                    <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Belge No</div>
                    <Input size="small" value={belgeNo} onChange={(e) => setBelgeNo(e.target.value)} className="!w-48 !text-[12px]" />
                  </div>
                  <div className="!flex !items-center !gap-3">
                    <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Açıklama</div>
                    <Input size="small" value={aciklama} onChange={(e) => setAciklama(e.target.value)} className="!w-48 !text-[12px]" />
                  </div>
                  {satinalmaFaturasi && (
                    <div className="!flex !items-center !gap-3">
                      <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Masraf Yeri</div>
                      <Select
                        size="small"
                        showSearch
                        allowClear
                        optionFilterProp="label"
                        value={masrafYeri || undefined}
                        onChange={(v) => setMasrafYeri(v ?? '')}
                        options={masrafYeriSecenekleri}
                        placeholder="Seçiniz..."
                        className="!w-48 !text-[12px]"
                      />
                    </div>
                  )}
                  {fasonTipiAd && (
                    <div className="!flex !items-center !gap-3">
                      <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Fiş Alt Tipi</div>
                      <Input size="small" value={fasonTipiAd} readOnly className="!w-48 !text-[12px]" />
                    </div>
                  )}
                </div>
              </div>

              <div className="!flex-1 !flex !flex-col !gap-1.5">
              <div className="!border !border-gray-200 !rounded-sm !p-2">
                <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">Cari Hesap Bilgileri</div>
                <div className="!space-y-0.5">
                  {kurFarkiFaturasi ? (
                    <div className="!flex !items-center !gap-3">
                      <div className="!text-[12px] !text-[red] !w-24 !shrink-0">Kaynak Fatura</div>
                      <Select
                        size="small"
                        showSearch
                        optionFilterProp="label"
                        value={kaynakFaturaId ?? undefined}
                        onChange={(val) => kaynakSec(val ?? null)}
                        options={kaynakOptions}
                        placeholder="Kaynak fatura seçiniz..."
                        className="!w-80 !text-[12px]"
                      />
                    </div>
                  ) : (
                    <div className="!flex !items-center !gap-3">
                      <div className="!text-[12px] !text-[red] !w-24 !shrink-0">Cari Hesap</div>
                      <SearchableCariSelect value={cariKod} onChange={(kod) => setCariKod(kod)} />
                    </div>
                  )}
                  {!kurFarkiFaturasi && (
                    <div className="!flex !items-center !gap-3">
                      <div className="!text-[12px] !text-[red] !w-24 !shrink-0">Depo</div>
                      <SearchableDepoSelect value={depoKod} onChange={(kod) => setDepoKod(kod)} />
                    </div>
                  )}
                  <div className="!flex !items-center !gap-3">
                    <div className="!text-[12px] !text-[#333] !w-24 !shrink-0">Yetkili</div>
                    <Input size="small" value={yetkili} onChange={(e) => setYetkili(e.target.value)} className="!w-48 !text-[11px]" />
                  </div>
                </div>
              </div>

              <div className="!shrink-0 !border !border-gray-200 !rounded-sm !p-2">
                <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">Döviz Bilgileri</div>
                <div className="!space-y-0.5">
                  {!kurFarkiFaturasi && (
                    <div className="!flex !items-center !gap-3">
                      <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Döviz Cinsi</div>
                      <Select
                        size="small"
                        showSearch
                        optionFilterProp="label"
                        value={dovizCinsi || 'TL'}
                        options={[
                          { value: 'TL', label: 'TL' },
                          ...dovizler.map((d) => ({ value: d.kod, label: `${d.kod} - ${d.ad}` })),
                        ]}
                        onChange={async (val) => {
                          setDovizCinsi(val)
                          if (TL_KODLARI.has((val || '').toUpperCase())) {
                            setDovizKuru(0)
                          } else {
                            const kur = await kurGetir(val, faturaTarihi)
                            if (kur) setDovizKuru(kur)
                          }
                        }}
                        className="!w-48 !text-[12px]"
                      />
                    </div>
                  )}
                  {!kurFarkiFaturasi && dovizliFatura && (
                    <div className="!flex !items-center !gap-3">
                      <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Kur</div>
                      <TurkishNumberInput value={dovizKuru} onChange={setDovizKuru} basamak={4} className="!w-48 !text-[12px]" />
                    </div>
                  )}
                  {kurFarkiFaturasi && (
                    <>
                      <div className="!flex !items-center !gap-3">
                        <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Döviz Cinsi</div>
                        <Input size="small" value={kaynakFatura?.dovizCinsi ?? dovizCinsi} readOnly className="!w-48 !text-[12px]" />
                      </div>
                      <div className="!flex !items-center !gap-3">
                        <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Kaynak Kur</div>
                        <Input size="small" value={formatTR(Number(kaynakFatura?.dovizKuru ?? 0), 4)} readOnly className="!w-48 !text-[12px]" />
                      </div>
                      <div className="!flex !items-center !gap-3">
                        <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Yeni Kur</div>
                        <TurkishNumberInput value={dovizKuru} onChange={setDovizKuru} basamak={4} className="!w-48 !text-[12px]" />
                      </div>
                      {kurFarkiOzet && (
                        <div className="!flex !items-center !gap-3">
                          <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Kur Farkı</div>
                          <div className={`!text-[12px] ${kurFarkiOzet.farkMatrah <= 0 ? '!text-red-600 !font-semibold' : '!text-[#333]'}`}>
                            {kurFarkiOzet.farkMatrah <= 0
                              ? 'Negatif/sıfır fark — iade faturası kullanılmalıdır'
                              : `Matrah: ${formatTR(Math.round(kurFarkiOzet.farkMatrah * 100) / 100)} ${kaynakFatura?.dovizCinsi ?? ''} · KDV: ${formatTR(Math.round(kurFarkiOzet.kdv * 100) / 100)} · Toplam: ${formatTR(Math.round(kurFarkiOzet.brut * 100) / 100)} TL`}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
              </div>

              {(bagliIrsaliyeler.length > 0 || muhasebeFis) && (
              <div className="!shrink-0 !border !border-gray-200 !rounded-sm !p-2">
                <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">Entegrasyon Bilgileri</div>
                <div className="!space-y-0.5">
                  {bagliIrsaliyeler.length > 0 && (
                  <div className="!flex !items-start !gap-3">
                    <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">İrsaliye</div>
                    <div className="!flex !flex-wrap !gap-1">
                      {bagliIrsaliyeler.map((r) => (
                        <Tooltip key={r.id} title="İrsaliyeyi aç">
                          <Tag color="blue" onClick={() => onOpenIrsaliye?.({ id: r.id, irsaliyeTipi: r.irsaliyeTipi, irsaliyeNo: r.irsaliyeNo ?? '' })} className="!cursor-pointer !text-[12px] !mr-0">
                            {r.irsaliyeNo ?? '(nosuz)'}
                          </Tag>
                        </Tooltip>
                      ))}
                    </div>
                  </div>
                  )}
                  {muhasebeFis && (
                  <div className="!flex !items-start !gap-3">
                    <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Muhasebe</div>
                    <div className="!flex !flex-wrap !gap-1">
                      <Tooltip title="Mahsup fişini aç">
                        <Tag color="purple" onClick={() => onOpenCariHesapFis?.(muhasebeFis.id)} className="!cursor-pointer !text-[12px] !mr-0">
                          Fiş {String(muhasebeFis.fisNo).padStart(8, '0')}
                        </Tag>
                      </Tooltip>
                    </div>
                  </div>
                  )}
                </div>
              </div>
              )}
            </div>
          </div>

          <div className="!border !border-gray-200 !rounded-sm !flex-1 !min-h-0 !flex !flex-col !mt-1.5">
            <div className="!flex !items-center !justify-between !px-3 !pt-2 !pb-1 !flex-shrink-0">
              <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide">Satır Detayları</div>
              <div className="!flex !items-center !gap-1">
                <Popover
                  content={kolonChooserContent}
                  title={<span className="!text-[12px] !font-semibold">Sütunlar</span>}
                  trigger="click"
                  placement="bottomRight"
                  open={kolonChooserOpen}
                  onOpenChange={(open) => {
                    setKolonChooserOpen(open)
                    if (!open) persistKolonlar()
                  }}
                >
                  <Button
                    size="small"
                    type="text"
                    icon={<SettingOutlined />}
                    className="!h-[28px] !w-[28px] !text-[#6b7280]"
                    title="Sütunları göster/gizle"
                  />
                </Popover>
                <Button size="small" type="dashed" icon={<LinkOutlined />} onClick={openIrsaliyeModal} className="!text-[12px]">
                  İrsaliye Ekle
                </Button>
                <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={addKalem} className="!text-[12px]">
                  Satır Ekle
                </Button>
              </div>
            </div>
            <div style={{ width: '100%' }} className="kalemler-grid !h-full">
              <Dropdown menu={{ items: contextMenuItems }} trigger={['contextMenu']}>
                <div style={{ height: '100%', width: '100%' }}>
                  <AgGridReact
                    rowData={kalemler}
                    columnDefs={colDefs}
                    theme={antTheme}
                    headerHeight={32}
                    rowHeight={26}
                    rowSelection={{ mode: 'singleRow', enableClickSelection: true }}
                    getRowId={(p) => p.data.key}
                    localeText={agGridLocaleTR}
                    defaultColDef={kalemGridDefaultColDef}
                    onGridReady={(e) => {
                      gridApiRef.current = e.api
                      tryLoadKolonFromDb(e.api)
                      e.api.addEventListener('firstDataRendered', () => applyLocalKolonlar(e.api))
                    }}
                    onCellFocused={(e: CellFocusedEvent) => {
                      const colId = typeof e.column === 'object' && e.column ? e.column.getColId() : undefined
                      if (colId && colId !== 'key' && colId !== 'malzemeAd' && e.rowIndex != null) {
                        focusCellEditor(colId, e.rowIndex)
                      }
                    }}
                  />
                </div>
              </Dropdown>
            </div>
            <div className="!flex !items-center !justify-between !px-3 !py-2 !border-t !border-gray-100 !flex-shrink-0">
              <div className="!flex !items-center !gap-4">
                <span className="!text-[11px] !font-bold !text-[#6b7280] !uppercase !tracking-wide">Toplamlar</span>
                <div className="!flex !items-center !gap-3 !text-[12px] !text-[#333]">
                  <span>
                    Kalem: <span className="!font-semibold !tabular-nums">{kalemSayisi}</span>
                  </span>
                </div>
              </div>
              <div className="!flex !items-end !gap-4">
                <div className="!text-[12px] !font-semibold !text-[#333] !flex !flex-col !items-end !gap-0.5">
                  <div>Matrah: <span className="!tabular-nums">{formatTRTutar(toplamMatrah)}</span></div>
                  <div>KDV: <span className="!tabular-nums">{formatTRTutar(toplamKdv)}</span></div>
                  <div>Genel Toplam: <span className="!text-[#FF9933] !tabular-nums">{formatTRTutar(toplam)}</span></div>
                </div>
                {dovizToplamGoster && (
                  <div className="!text-[12px] !font-semibold !text-[#333] !flex !flex-col !items-end !gap-0.5 !pl-4 !border-l !border-gray-200">
                    <div>Matrah ({dovizCinsi}): <span className="!tabular-nums">{formatTRTutar(dovizKarsiligi(toplamMatrah))}</span></div>
                    <div>KDV ({dovizCinsi}): <span className="!tabular-nums">{formatTRTutar(dovizKarsiligi(toplamKdv))}</span></div>
                    <div>Genel Toplam ({dovizCinsi}): <span className="!text-[#FF9933] !tabular-nums">{formatTRTutar(dovizKarsiligi(toplam))}</span></div>
                  </div>
                )}
              </div>
            </div>
          </div>
                </div>
              ),
            },
            ...(eFaturaDestekli
              ? [{
                  key: 'e-fatura',
                  label: 'e-Fatura',
                  children: (
                    <div className="!h-full !overflow-auto !p-2">
                      <div className="!flex !gap-2">
                        <div className="!shrink-0 !border !border-gray-200 !rounded-sm !p-2">
                          <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">e-Fatura Bilgileri</div>
                          <div className="!space-y-0.5">
                            <div className="!flex !items-center !gap-3">
                              <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Durum</div>
                              {eFatura.durum ? (
                                <Tag
                                  color={eFatura.durum === 'Dosya Gönderildi' ? 'green' : eFatura.durum === 'İptal' ? 'red' : 'blue'}
                                  className="!text-[11px] !m-0"
                                >
                                  {eFatura.durum}
                                </Tag>
                              ) : (
                                <span className="!text-[12px] !text-[#9ca3af]">-</span>
                              )}
                            </div>
                            <div className="!flex !items-center !gap-3">
                              <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Tür</div>
                              <span className="!text-[12px]">
                                {eFatura.eFaturaTuru === 'E_FATURA' ? 'e-Fatura' : eFatura.eFaturaTuru === 'E_ARSIV' ? 'e-Arşiv' : '-'}
                              </span>
                            </div>
                            <div className="!flex !items-center !gap-3">
                              <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Belge No</div>
                              <Input size="small" readOnly value={eFatura.eFaturaNo} placeholder="-" className="!w-48 !text-[12px] !bg-[#f5f5f5]" />
                            </div>
                            <div className="!flex !items-center !gap-3">
                              <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">ETTN No</div>
                              <Input size="small" readOnly value={eFatura.ettnNo} placeholder="-" className="!w-72 !text-[12px] !bg-[#f5f5f5]" />
                            </div>
                            <div className="!flex !items-center !gap-3">
                              <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">XSLT Dosya Adı</div>
                              <Input size="small" readOnly value={eFatura.xsltDosyaAdi} placeholder="-" className="!w-48 !text-[12px] !bg-[#f5f5f5]" />
                            </div>
                          </div>
                        </div>

                        <div className="!flex-1 !text-[12px] !text-[#6b7280]">
                          Oluşturma, gönderme, belge no sıfırlama ve boşa düşürme işlemleri için satırlar üzerinde sağ tık menüsündeki <span className="!font-semibold !text-[#333]">e-Fatura İşlemleri</span> veya araç çubuğundaki <span className="!font-semibold !text-[#333]">e-Fatura</span> düğmesini kullanın.
                        </div>
                      </div>
                    </div>
                  ),
                }]
              : []),
          ]}
        />
      </div>

      <Modal
        open={hizmetAdayOpen}
        onCancel={() => setHizmetAdayOpen(false)}
        width="95vw"
        title={<span className="!text-[13px] !font-semibold">Üretim İşçilik Gelen Fişi — Hizmet hareketleri</span>}
        footer={[
          <Button key="vazgec" onClick={() => setHizmetAdayOpen(false)} className="!text-[12px]">
            Vazgeç
          </Button>,
          <Button key="aktar" type="primary" onClick={hizmetAdaylariIceriAktar} className="!text-[12px]">
            Seçilenleri İçe Aktar
          </Button>,
        ]}
      >
        <Spin spinning={hizmetAdayYukleniyor}>
          <div className="!flex !flex-col !gap-2">
            <div className="!text-[11px] !px-2 !py-1 !rounded-sm !border !border-[#d9d9d9] !bg-[#fafafa] !text-[#333]">
              Cari: <span className="!font-semibold">{cariKod}</span> — kalanı olan gelen hizmet hareketleri
            </div>
            <Input
              size="small"
              placeholder="Sipariş, model, renk, beden, işlem veya hizmet kartı ara..."
              allowClear
              value={hizmetAdayArama}
              onChange={(e) => setHizmetAdayArama(e.target.value)}
              prefix={<SearchOutlined style={{ fontSize: 12, color: '#9ca3af' }} />}
              className="!w-80 !text-[12px]"
            />
            <div className="!text-[11px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider">
              Hizmet Hareketleri ({hizmetAdayFiltreli.length} satır, seçip içe aktarın)
            </div>
            <div style={{ height: 420 }}>
              <AgGridReact
                rowData={hizmetAdayFiltreli}
                columnDefs={hizmetAdayKolonlar}
                theme={antTheme}
                headerHeight={30}
                rowHeight={28}
                rowSelection={{ mode: 'multiRow', enableClickSelection: true }}
                localeText={agGridLocaleTR}
                defaultColDef={{ resizable: true, sortable: true }}
                onGridReady={(e) => { hizmetAdayGridRef.current = e.api }}
              />
            </div>
          </div>
        </Spin>
      </Modal>
      <Modal
        open={irsaliyeModal}
        onCancel={() => setIrsaliyeModal(false)}
        width="95vw"
        title={<span className="!text-[13px] !font-semibold">Bağlanabilir İrsaliyeler — kalemler kilitli aktarılır</span>}
        footer={[
          <Button key="vazgec" onClick={() => setIrsaliyeModal(false)} className="!text-[12px]">
            Vazgeç
          </Button>,
          <Button
            key="aktar"
            type="primary"
            onClick={confirmIrsaliyeEkle}
            className="!text-[12px]"
          >
            Seçilenleri Aktar
          </Button>,
        ]}
      >
        <div className="!flex !flex-col !gap-2">
          <Input
            size="small"
            placeholder="Fiş no veya cari ara..."
            allowClear
            value={baglanabilirArama}
            onChange={(e) => setBaglanabilirArama(e.target.value)}
            prefix={<SearchOutlined style={{ fontSize: 12, color: '#9ca3af' }} />}
            className="!w-80 !text-[12px]"
          />
          <div className="!text-[11px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider">
            İrsaliyeler ({baglanabilirFiltreli.length} fiş, seçip aktarın)
          </div>
          <div className="!max-h-[420px] !overflow-auto">
            {baglanabilirFiltreli.length === 0 && (
              <div className="!text-[12px] !text-[#9ca3af]">Bağlanabilir irsaliye yok (tamamı faturaya bağlı).</div>
            )}
            {baglanabilirFiltreli.map((i) => (
              <div key={i.id} className="!flex !items-center !gap-2 !py-1 !border-b !border-gray-100">
                <Checkbox
                  checked={seciliIrsaliyeler.includes(i.id)}
                  onChange={(e) =>
                    setSeciliIrsaliyeler((prev) =>
                      e.target.checked ? [...prev, i.id] : prev.filter((x) => x !== i.id),
                    )
                  }
                />
                <span className="!text-[12px] !font-medium !text-[#f57c00]">{i.irsaliyeTipi}-{i.irsaliyeNo || '(nosuz)'}</span>
                <span className="!text-[12px] !text-[#333]">{i.cariHesap?.ad ?? ''}</span>
                <span className="!text-[11px] !text-[#9ca3af] !ml-auto !tabular-nums">{(i.kalemler ?? []).length} kalem</span>
              </div>
            ))}
          </div>
        </div>
      </Modal>
      <Modal
        open={!!muhasebeModal}
        onCancel={() => setMuhasebeModal(null)}
        footer={<Button onClick={() => setMuhasebeModal(null)}>Tamam</Button>}
        title={<span className="!text-[13px] !font-semibold">Muhasebe Kaydı Oluşturuldu</span>}
        width={520}
      >
        {muhasebeModal && (
          <div className="!space-y-2 !text-[12px]">
            <div className="!flex !gap-2"><span className="!text-[#6b7280] !w-32">Belge</span><span>Fatura {faturaNo}</span></div>
            <div className="!flex !gap-2"><span className="!text-[#6b7280] !w-32">Mahsup Fişi</span><span>{String(muhasebeModal.fisNo).padStart(8, '0')}</span></div>
            <div className="!text-[11px] !text-[#9ca3af] !pt-1">Mahsup fişi fatura ile otomatik senkronize edilir. Muhasebe &gt; Muhasebe Fişleri ekranından görüntüleyebilirsiniz.</div>
          </div>
        )}
      </Modal>
      <RaporSecimModal
        open={raporModalAcik}
        ekranAdi={ekranAdi || 'fatura'}
        parametreler={id ? { id } : undefined}
        onCancel={() => setRaporModalAcik(false)}
      />
      {eFaturaDestekli && (
        <EFaturaOnizlemeModal
          open={eFaturaModalOpen}
          fisId={id ?? null}
          onClose={() => setEFaturaModalOpen(false)}
          onChanged={eFaturaTazele}
        />
      )}
    </Spin>
  )
}
