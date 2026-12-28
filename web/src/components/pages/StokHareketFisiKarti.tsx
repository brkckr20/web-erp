'use client'

import { Tabs, Input, Select, DatePicker, Button, App, Tooltip, Popconfirm, Spin, Modal, Dropdown, Checkbox, Popover, Table } from 'antd'
import type { MenuProps } from 'antd'
import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import BarkodDetayModal from '@/components/shared/BarkodDetayModal'
import type { DepoBarkodSatir } from '@/lib/depo-bazli-stok-api'
import { AgGridReact } from 'ag-grid-react'
import { ModuleRegistry, AllCommunityModule, themeQuartz } from 'ag-grid-community'
import type { ColDef, GridApi, CellFocusedEvent } from 'ag-grid-community'
import dayjs from 'dayjs'
import { PlusOutlined, DeleteOutlined, SettingOutlined, CloseOutlined, FileTextOutlined } from '@ant-design/icons'
import CardToolbar, { createToolbarButtons } from '@/components/shared/CardToolbar'
import SearchableCariSelect from '@/components/shared/SearchableCariSelect'
import SearchableDepoSelect from '@/components/shared/SearchableDepoSelect'
import SearchableNakliyeciSelect from '@/components/shared/SearchableNakliyeciSelect'
import SearchableMalzemeSelect from '@/components/shared/SearchableMalzemeSelect'
import SearchableRenkSelect from '@/components/shared/SearchableRenkSelect'
import { renkApi } from '@/lib/renk-api'
import { bedenKodlariGetir } from '@/lib/beden-api'
import StokSecimiModal from '@/components/shared/StokSecimiModal'
import BarkodSecimiModal from '@/components/shared/BarkodSecimiModal'
import KKSecimModal from '@/components/shared/KKSecimModal'
import type { KKSelectRow } from '@/components/shared/KKSecimModal'
import type { DepoBazliStokSatir } from '@/lib/depo-bazli-stok-api'
import { malzemeYonetimFisleriApi } from '@/lib/malzeme-yonetim-fisleri-api'
import { eIrsaliyeApi } from '@/lib/e-irsaliye-api'
import { hataMetni } from '@/lib/hata'
import EIrsaliyeOnizlemeModal from './EIrsaliyeOnizlemeModal'
import { kullaniciApi } from '@/lib/kullanici-api'
import { nakliyeciApi } from '@/lib/nakliyeci-api'
import { malzemeApi, type Malzeme } from '@/lib/malzeme-api'
import { cariHesapApi } from '@/lib/cari-hesap-api'
import { depoApi } from '@/lib/depo-api'
import type { StokFisiBaslangicKalem } from '@/data/modules'
import { agGridLocaleTR } from '@/lib/ag-grid-locale'
import { kolonSecimiApi, type KolonKaydi } from '@/lib/kolon-secimi-api'
import { applyKolonDurumu } from '@/lib/kolon-durumu'
import { useKirli } from '@/lib/kirli'
import { useAuth } from '@/context/AuthContext'

ModuleRegistry.registerModules([AllCommunityModule])

// Ant Design tablosuna benzer görünüm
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
  // Hücreye tıklayınca çıkan mavi focus çerçevesini kaldır
  rangeSelectionBorderColor: 'transparent',
})

interface FisKartiProps {
  fisTipi?: string
  id?: number
  onDeleted?: (fisTipi: string) => void
  /** Planlamadan gelen hazır kalemler (yeni fiş açılışında bir kez uygulanır). */
  baslangicKalemler?: StokFisiBaslangicKalem[]
  /** Kaydedilmemiş değişiklik durumu AppLayout'taki sekme rozeti için bildirilir. */
  onKirliChange?: (kirli: boolean) => void
  onBarkodEkstresi?: (barkod: string) => void
}

interface UretimBarkodDetay {
  key: string
  barkod: string
  partiNo: string
  topNo: number | null
  kg: number
  mt: number
  adet: number
  miktar: number
  birim: string
  kkFisNo: string
  isEmriNo: string
  /** Eski çok satırlı kaydın birebir geri yazılabilmesi için kaynak satır. */
  kaynakSatir?: KalemRow
}

interface KalemRow {
  key: string
  tip: string
  malzemeKod: string
  malzemeAd: string
  barkod: string
  partiNo: string
  uuid?: string | null
  kalemId?: number | null
  /** 10-Üretim fişinde KK'dan aktarılan barkodların alt detayları. */
  barkodDetaylari?: UretimBarkodDetay[]
  /** Eski çok satırlı 10 kaydı ekranda gruplanmıştır; kaydetmede eski bölme korunur. */
  eskiCokSatir?: boolean
  ebat?: string | null
  mamulKod?: string | null
  varyant1RenkId: number | null
  varyant1RenkKod: string
  varyant1RenkAd: string
  varyant2RenkId: number | null
  varyant2RenkKod: string
  varyant2RenkAd: string
  bedenId?: number | null
  bedenKod?: string
  boyahaneRenkId: number | null
  boyahaneRenkKod: string
  boyahaneRenkAd: string
  brutKg: number
  kg: number
  brutMt: number
  mt: number
  adet: number
  hesapBirimi: string
  birimFiyat: number
  doviz: string
  kdv: number
  satirTutari: number
  aciklama: string
}

const emptyKalem = (): KalemRow => ({
  key: Math.random().toString(36).slice(2),
  tip: 'Malzeme',
  malzemeKod: '',
  malzemeAd: '',
  barkod: '',
  partiNo: '',
  uuid: null,
  kalemId: null,
  varyant1RenkId: null,
  varyant1RenkKod: '',
  varyant1RenkAd: '',
  varyant2RenkId: null,
  varyant2RenkKod: '',
  varyant2RenkAd: '',
  boyahaneRenkId: null,
  boyahaneRenkKod: '',
  boyahaneRenkAd: '',
  brutKg: 0,
  kg: 0,
  brutMt: 0,
  mt: 0,
  adet: 0,
  hesapBirimi: 'kg',
  birimFiyat: 0,
  doviz: 'TL',
  kdv: 0,
  satirTutari: 0,
  aciklama: '',
})

const hesapMiktari = (k: Pick<KalemRow, 'hesapBirimi' | 'brutKg' | 'kg' | 'brutMt' | 'mt' | 'adet'>): number => {
  switch (k.hesapBirimi) {
    case 'brutKg': return k.brutKg || 0
    case 'kg': return k.kg || 0
    case 'brutMt': return k.brutMt || 0
    case 'mt': return k.mt || 0
    case 'adet': return k.adet || 0
    default: return 0
  }
}

const kkFisNoFromAciklama = (aciklama: string | null | undefined): string =>
  (String(aciklama ?? '').match(/KK\s*:\s*([^\s|]+)/)?.[1] ?? '').trim()

// Eski 10-Üretim kayıtları KK'dan satır satır gelmişti. Ekranda malzeme + KK fişi
// bazında gruplanır; kaydetmede her detay kendi eski satırına birebir açılır.
function eskiUretimSatirlariniGrupla(rows: KalemRow[]): KalemRow[] {
  const anahtar = (r: KalemRow): string | null => {
    if (r.barkodDetaylari?.length) return null
    const kkFisNo = kkFisNoFromAciklama(r.aciklama)
    if (!kkFisNo) return null
    return [
      r.malzemeKod, kkFisNo, r.hesapBirimi,
      r.varyant1RenkId ?? '', r.varyant2RenkId ?? '', r.boyahaneRenkId ?? '',
    ].join('||')
  }
  const gruplar = new Map<string, KalemRow[]>()
  for (const r of rows) {
    const k = anahtar(r)
    if (!k) continue
    const arr = gruplar.get(k) ?? []
    arr.push(r)
    gruplar.set(k, arr)
  }
  const yazilan = new Set<string>()
  const sonuc: KalemRow[] = []
  for (const r of rows) {
    const k = anahtar(r)
    if (!k) { sonuc.push(r); continue }
    const grp = gruplar.get(k) ?? []
    if (grp.length === 1) { sonuc.push(r); continue }
    if (yazilan.has(k)) continue
    yazilan.add(k)
    const ilk = { ...grp[0] }
    const toplam = (alan: keyof KalemRow) =>
      Number(grp.reduce((s, x) => s + (Number(x[alan]) || 0), 0).toFixed(4))
    ilk.kg = toplam('kg')
    ilk.brutKg = toplam('brutKg')
    ilk.mt = toplam('mt')
    ilk.brutMt = toplam('brutMt')
    ilk.adet = toplam('adet')
    ilk.satirTutari = toplam('satirTutari')
    ilk.barkod = `${grp.length} barkod`
    ilk.partiNo = ''
    ilk.eskiCokSatir = true
    const kkFisNo = kkFisNoFromAciklama(grp[0].aciklama)
    ilk.barkodDetaylari = grp.map((x) => ({
      key: `eski-${x.key}`,
      barkod: x.barkod || '',
      partiNo: x.partiNo || '',
      topNo: null,
      kg: x.kg || 0,
      mt: x.mt || 0,
      adet: x.adet || 0,
      miktar: hesapMiktari(x),
      birim: x.hesapBirimi || '',
      kkFisNo,
      isEmriNo: '',
      kaynakSatir: { ...x, barkodDetaylari: undefined, eskiCokSatir: false },
    }))
    sonuc.push(ilk)
  }
  return sonuc
}

const fisTipiMap: Record<string, string> = {
  '10': '10-Üretim Fişi',
  '16': '16-Sayım Fişi',
  '17': '17-Depo Transfer Giriş',
  '18': '18-Özel Fiş (Giriş)',
  '20': '20-Karma Koli Üretim',
  '21': '21-Karma Koli Sarf Bozma',
  '40': '40-Üretimden İade',
  '99': '99-Sayım Farkı Noksanı',
  '101': '101-Sayım Farkı Fazlası',
  '130': '130-Sarf Fişi',
  '131': '131-Fire Fişi',
  '132': '132-Özel Fiş (Çıkış)',
  '135': '135-Transfer Çıkış',
  '136': '136-Karma Koli Sarf',
  '137': '137-Karma Koli Bozma',
  '140': '140-Üretime Çıkış Fişi',
}

const cikisTipleri = new Set(['130', '131', '132', '135', '136', '137', '140', '99'])

// e-İrsaliye sekmesi (yalnızca çıkış tiplerinde). Nakliyeci seçilince alanlar
// tanımdan doldurulur; fişe snapshot olarak kaydedilir.
interface EIrsaliyeForm {
  durum: string
  ettnNo: string
  eIrsaliyeNo: string
  xsltDosyaAdi: string
  nakliyeciId: number | null
  nakliyeciUnvan: string
  nakliyeciAd: string
  nakliyeciSoyad: string
  nakliyeciTc: string
  nakliyeciPlaka: string
}

const bosEIrsaliye: EIrsaliyeForm = {
  durum: '',
  ettnNo: '',
  eIrsaliyeNo: '',
  xsltDosyaAdi: '',
  nakliyeciId: null,
  nakliyeciUnvan: '',
  nakliyeciAd: '',
  nakliyeciSoyad: '',
  nakliyeciTc: '',
  nakliyeciPlaka: '',
}

const formatTR = (v: number) => {
  if (v === 0) return ''
  return new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)
}

const parseTR = (s: string) => {
  if (!s) return 0
  return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0
}

function TurkishNumberInput({ value, onChange, className, onEnter, readOnly }: { value: number; onChange: (v: number) => void; className?: string; onEnter?: () => void; readOnly?: boolean }) {
  const [focused, setFocused] = useState(false)
  const [draft, setDraft] = useState('')

  const display = focused ? draft : formatTR(value)

  if (readOnly) {
    return <div className={`${className ?? ''} !flex !items-center !px-1 !text-[12px] !tabular-nums`}>{formatTR(value)}</div>
  }

  return (
    <Input
      size="small"
      type="text"
      value={display}
      onFocus={() => {
        setFocused(true)
        setDraft(value === 0 ? '' : String(value).replace('.', ','))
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

const numberFormat = (v: number) => (v ?? 0).toFixed(2)

// Metin hücresi: yazarken local state, blur/Enter'da parent'a commit (re-render kaynaklı imleç kaybını önler)
function CellTextInput({
  value,
  onCommit,
  onEnter,
  className,
  textAlign = 'left',
}: {
  value: string
  onCommit: (v: string) => void
  onEnter?: () => void
  className?: string
  textAlign?: 'left' | 'right'
}) {
  const [focused, setFocused] = useState(false)
  const [draft, setDraft] = useState('')
  const display = focused ? draft : value

  return (
    <Input
      size="small"
      value={display}
      style={{ textAlign }}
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

const baslangicKalemToRow = (k: StokFisiBaslangicKalem): KalemRow => ({
  ...emptyKalem(),
  malzemeKod: k.malzemeKod,
  malzemeAd: k.malzemeAd,
  barkod: k.barkod ?? '',
  partiNo: (k as any).partiNo ?? '',
  varyant1RenkId: k.varyant1RenkId ?? null,
  varyant1RenkKod: k.varyant1RenkKod ?? '',
  varyant1RenkAd: k.varyant1RenkAd ?? '',
  bedenId: k.bedenId ?? null,
  bedenKod: k.bedenKod ?? '',
  brutKg: k.brutKg ?? k.kg ?? 0,
  kg: k.kg ?? 0,
  brutMt: k.brutMt ?? k.mt ?? 0,
  mt: k.mt ?? 0,
  adet: k.adet ?? 0,
  hesapBirimi: k.hesapBirimi ?? 'kg',
  aciklama: k.aciklama ?? '',
})

export default function StokHareketFisiKarti({ fisTipi = '10', id, baslangicKalemler, onDeleted, onKirliChange, onBarkodEkstresi }: FisKartiProps) {
  const { message } = App.useApp()
  const { modal } = App.useApp()
  const { kullanici } = useAuth()
  const kayitYapan = kullanici ? `${kullanici.kod} - ${kullanici.ad}` : null
  const fisTipiLabel = fisTipiMap[fisTipi] || fisTipi
  const [fisNo, setFisNo] = useState('')
  const [cariKod, setCariKod] = useState<string>('')
  const [depoKod, setDepoKod] = useState<string>('')
  const [fisTarihi, setFisTarihi] = useState(dayjs())
  const [sevkTarihi, setSevkTarihi] = useState(dayjs())
  const [irsaliyeAciklama, setIrsaliyeAciklama] = useState('')
  const [kalemler, setKalemler] = useState<KalemRow[]>(() =>
    id ? [] : (baslangicKalemler ?? []).map(baslangicKalemToRow),
  )
  const [eIrsaliye, setEIrsaliye] = useState<EIrsaliyeForm>({ ...bosEIrsaliye })
  // Seçili nakliyecinin plakaları; e-İrsaliye sekmesindeki Plaka alanı bu listeden seçilir.
  const [nakliyeciPlakalar, setNakliyeciPlakalar] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(false)
  const [stokSecimiModalAcik, setStokSecimiModalAcik] = useState(false)
  const [barkodSecimiModalAcik, setBarkodSecimiModalAcik] = useState(false)
  const [aktifKalemKey, setAktifKalemKey] = useState<string | null>(null)
  const [kkSecimModalAcik, setKkSecimModalAcik] = useState(false)
  const [eIrsaliyeModal, setEIrsaliyeModal] = useState<{ open: boolean; otomatik: boolean; yeniden: boolean }>({
    open: false,
    otomatik: false,
    yeniden: false,
  })
  const [kayitliId, setKayitliId] = useState<number | null>(id ?? null)
  const [fisTipiState, setFisTipiState] = useState<string | undefined>(fisTipi)
  const isCikis = cikisTipleri.has(fisTipiState ?? fisTipi ?? '')
  const isGiris = (fisTipiState ?? fisTipi) === '10'

  // Kaydedilmemiş değişiklik: fisNo salt-okunur (otomatik).
  const { kirli, temizle } = useKirli([cariKod, depoKod, fisTarihi, sevkTarihi, irsaliyeAciklama, kalemler, eIrsaliye])

  useEffect(() => {
    onKirliChange?.(kirli)
  }, [kirli, onKirliChange])

  // Yeni fişte XSLT adı, kullanıcının varsayılan e-İrsaliye tasarımından dolar.
  useEffect(() => {
    if (id || !kullanici?.id) return
    let active = true
    kullaniciApi
      .getById(kullanici.id)
      .then((k) => {
        if (!active) return
        const tasarimlar = k.tasarimlar ?? []
        const varsayilan = tasarimlar.find((t) => t.varsayilan) ?? tasarimlar[0]
        if (varsayilan) {
          setEIrsaliye((prev) => (prev.xsltDosyaAdi ? prev : { ...prev, xsltDosyaAdi: varsayilan.xsltDosyaAdi }))
        }
        const varsayilanDepoKod = (k.depolar ?? []).find((d) => d.varsayilan && d.depo?.durum)?.depo?.kod
        if (varsayilanDepoKod) {
          setDepoKod((prev) => prev || varsayilanDepoKod)
        }
        // Varsayılan tasarım/depo otomatik dolar; kullanıcı değişikliği sayılmaz.
        if (varsayilan || varsayilanDepoKod) temizle()
      })
      .catch(() => {
        /* tasarım yoksa boş kalır; kullanıcı elle yazar */
      })
    return () => {
      active = false
    }
  }, [id, kullanici?.id, temizle])

  // Nakliyeci seçimi (veya kayıttan yükleme) değiştiğinde plaka listesi tazelenir.
  useEffect(() => {
    const nakliyeciId = eIrsaliye.nakliyeciId
    if (!nakliyeciId) {
      setNakliyeciPlakalar([])
      return
    }
    let active = true
    nakliyeciApi
      .get(nakliyeciId)
      .then((n) => {
        if (active) setNakliyeciPlakalar((n.plakalar ?? []).map((p) => p.plaka))
      })
      .catch(() => {
        if (active) setNakliyeciPlakalar([])
      })
    return () => {
      active = false
    }
  }, [eIrsaliye.nakliyeciId])

  useEffect(() => {
    if (id) {
      setLoading(true)
      malzemeYonetimFisleriApi
        .get(id)
        .then(async (f) => {
          setFisNo(f.irsaliyeNo)
          setFisTipiState(f.irsaliyeTipi)
          if (f.irsaliyeTarihi) setFisTarihi(dayjs(f.irsaliyeTarihi))
          if (f.sevkTarihi) setSevkTarihi(dayjs(f.sevkTarihi))
          setIrsaliyeAciklama(f.aciklama ?? '')
          setCariKod((f as any).cariHesap?.kod ?? String(f.cariHesapId ?? ''))
          setDepoKod((f as any).depo?.kod ?? String(f.depoId ?? ''))
          setEIrsaliye({
            durum: f.eIrsaliyeDurum ?? '',
            ettnNo: f.ettnNo ?? '',
            eIrsaliyeNo: f.eIrsaliyeNo ?? '',
            xsltDosyaAdi: f.xsltDosyaAdi ?? '',
            nakliyeciId: f.nakliyeciId ?? null,
            nakliyeciUnvan: f.nakliyeciUnvan ?? '',
            nakliyeciAd: f.nakliyeciAd ?? '',
            nakliyeciSoyad: f.nakliyeciSoyad ?? '',
            nakliyeciTc: f.nakliyeciTc ?? '',
            nakliyeciPlaka: f.nakliyeciPlaka ?? '',
          })
          const bedenKodlari = await bedenKodlariGetir()
          const rows: KalemRow[] = (f.kalemler ?? []).map((k) => ({
            key: Math.random().toString(36).slice(2),
            tip: 'Malzeme',
            malzemeKod: (k as any).malzeme?.kod ?? (k.malzemeId != null ? String(k.malzemeId) : ''),
            malzemeAd: (k as any).malzeme?.ad ?? '',
            barkod: (k as any).takipNo ?? (k as any).malzeme?.barkod ?? '',
            partiNo: k.partiNo ?? '',
            uuid: k.uuid ?? null,
            kalemId: k.id,
            barkodDetaylari: (k.barkodDetaylari ?? []).map((d) => ({
              key: `api-${d.id}`,
              barkod: d.barkod ?? '',
              partiNo: d.partiNo ?? '',
              topNo: d.topNo ?? null,
              kg: Number(d.kg) || 0,
              mt: Number(d.mt) || 0,
              adet: Number(d.adet) || 0,
              miktar: Number(d.miktar) || 0,
              birim: d.birim ?? '',
              kkFisNo: d.kkFisNo ?? '',
              isEmriNo: d.isEmriNo ?? '',
            })),
            varyant1RenkId: k.varyant1RenkId ?? k.varyant1Renk?.id ?? null,
            varyant1RenkKod: k.varyant1Renk?.kod ?? '',
            varyant1RenkAd: k.varyant1Renk?.ad ?? '',
            varyant2RenkId: k.varyant2RenkId ?? k.varyant2Renk?.id ?? null,
            varyant2RenkKod: k.varyant2Renk?.kod ?? '',
            varyant2RenkAd: k.varyant2Renk?.ad ?? '',
            boyahaneRenkId: (k as any).boyahaneRenkId ?? (k as any).boyahaneRenk?.id ?? null,
            boyahaneRenkKod: (k as any).boyahaneRenk?.kod ?? '',
            boyahaneRenkAd: (k as any).boyahaneRenk?.ad ?? '',
            bedenId: k.bedenId ?? k.beden?.id ?? null,
            bedenKod:
              k.beden?.kod ??
              (k.bedenId != null ? (bedenKodlari.get(k.bedenId) ?? '') : ''),
            ebat: (k as unknown as { malzeme?: { ebat?: string | null } }).malzeme?.ebat ?? null,
            mamulKod: (k as unknown as { malzeme?: { ozelKod?: string | null } }).malzeme?.ozelKod ?? null,
            brutKg: Number(k.brutAgirlik) || 0,
            kg: Number(k.netAgirlik) || 0,
            brutMt: Number(k.brutMetre) || 0,
            mt: Number(k.netMetre) || 0,
            adet: Number(k.adet) || 0,
            hesapBirimi: k.olcuBirimi || 'kg',
            birimFiyat: Number(k.birimFiyat) || 0,
            doviz: k.doviz || 'TL',
            kdv: Number(k.kdv) || 0,
            satirTutari: Number(k.satirTutari) || 0,
            aciklama: k.aciklama ?? '',
          }))
          const gorunecek = f.irsaliyeTipi === '10' ? eskiUretimSatirlariniGrupla(rows) : rows
          setKalemler(gorunecek.length > 0 ? gorunecek : [])
        })
        .catch((err) => message.error('Fiş yüklenemedi: ' + (err?.message || err)))
        .finally(() => {
          setLoading(false)
          temizle()
        })
    } else {
      malzemeYonetimFisleriApi
        .nextIrsaliyeNo(fisTipi)
        .then((res) => setFisNo(res.irsaliyeNo))
        .catch(() => setFisNo('00000001'))
    }
  }, [id, fisTipi, temizle])

  const hesapMiktariGetir = (k: KalemRow): number => hesapMiktari(k)

  const updateKalem = (key: string, patch: Partial<KalemRow>) => {
    setKalemler((prev) =>
      prev.map((k) => {
        if (k.key !== key) return k
        const next = { ...k, ...patch }
        const hesapMiktari = hesapMiktariGetir(next)
        const matrah = hesapMiktari * (next.birimFiyat || 0)
        next.satirTutari = matrah + matrah * (next.kdv || 0) / 100
        return next
      }),
    )
  }

  const addKalem = () => setKalemler((prev) => [...prev, emptyKalem()])
  const removeKalem = (key: string) =>
    setKalemler((prev) => {
      // Birden fazla satır varsa sil; tek satır kaldıysa içeriğini sıfırla (key'i koru)
      if (prev.length > 1) return prev.filter((k) => k.key !== key)
      return prev.map((k) => (k.key === key ? { ...emptyKalem(), key: k.key } : k))
    })

  // Barkod bağlantısını satırdan kaldırır; miktar ve diğer alanlar korunur.
  // Kaydet ile takipNo null'a düşer, barkod yeniden seçilebilir hale gelir.
  const handleBarkodKaldir = (key: string, aciklama: string) =>
    updateKalem(key, {
      barkod: '',
      aciklama: (aciklama ?? '').startsWith('Barkod:') ? '' : aciklama,
    })

  // Yeni satır ekle ve yeni satırın Malzeme Kodu hücresine odaklan
  const addKalemAndFocusMalzeme = () => {
    let newIndex = 0
    setKalemler((prev) => {
      newIndex = prev.length
      return [...prev, emptyKalem()]
    })
    // Yeni satır DOM'a gelene kadar bekleyip odakla
    setTimeout(() => focusCellEditor('malzemeKod', newIndex), 50)
  }

  const handleKaydet = async () => {
    if (!cariKod) {
      message.warning('Cari hesap zorunludur')
      return
    }
    if (!depoKod) {
      message.warning('Depo zorunludur')
      return
    }
    const gecerliKalemler = kalemler.filter((k) => k.malzemeKod)
    if (gecerliKalemler.length === 0) {
      message.warning('En az bir malzeme kalemi girilmelidir')
      return
    }

    setSaving(true)
    try {
      const cariList = await cariHesapIdBul(cariKod)
      const depoList = await depoIdBul(depoKod)
      const malzemeListesi = await malzemeApi.list()
      const kalemPayload: any[] = []
      for (const k of gecerliKalemler) {
        const malzemeId = malzemeListesi.find((m) => m.kod === k.malzemeKod)?.id ?? null
        const satirPayload = (r: KalemRow) => ({
          malzemeId,
          brutAgirlik: r.brutKg,
          netAgirlik: r.kg,
          brutMetre: r.brutMt,
          netMetre: r.mt,
          adet: r.adet,
          olcuBirimi: r.hesapBirimi || null,
          birimFiyat: r.birimFiyat,
          doviz: r.doviz || null,
          kdv: r.kdv || null,
          satirTutari: r.satirTutari,
          aciklama: r.aciklama || null,
          takipNo: r.barkod || null,
          partiNo: r.partiNo || null,
          uuid: r.uuid ?? null,
          varyant1RenkId: r.varyant1RenkId ?? null,
          varyant2RenkId: r.varyant2RenkId ?? null,
          boyahaneRenkId: r.boyahaneRenkId ?? null,
          bedenId: r.bedenId ?? null,
        })

        // Eski çok satırlı 10 kaydı: ekranda gruplu görünür, kaydetmede eski satırlara birebir açılır.
        if (fisTipi === '10' && k.eskiCokSatir && (k.barkodDetaylari?.length ?? 0) > 0) {
          for (const d of k.barkodDetaylari ?? []) {
            kalemPayload.push(satirPayload(d.kaynakSatir ?? k))
          }
          continue
        }

        // Yeni 10 kaydı: tek satır + alt tabloda KK barkod detayları.
        if (fisTipi === '10' && (k.barkodDetaylari?.length ?? 0) > 0) {
          const detaylar = k.barkodDetaylari ?? []
          const detayToplam = (alan: 'kg' | 'mt' | 'adet' | 'miktar') =>
            Number(detaylar.reduce((s, d) => s + (Number(d[alan]) || 0), 0).toFixed(4))
          kalemPayload.push({
            ...satirPayload(k),
            takipNo: null,
            partiNo: null,
            olcuBirimi: detaylar[0]?.birim || k.hesapBirimi || null,
            brutAgirlik: detayToplam('kg'),
            netAgirlik: detayToplam('kg'),
            brutMetre: detayToplam('mt'),
            netMetre: detayToplam('mt'),
            adet: detayToplam('adet'),
            miktar: detayToplam('miktar'),
            barkodDetaylari: detaylar.map((d, idx) => ({
              sira: idx + 1,
              barkod: d.barkod || null,
              partiNo: d.partiNo || null,
              topNo: d.topNo ?? null,
              kg: d.kg,
              mt: d.mt,
              adet: d.adet,
              miktar: d.miktar,
              birim: d.birim || null,
              kkFisNo: d.kkFisNo || null,
              isEmriNo: d.isEmriNo || null,
            })),
          })
          continue
        }

        kalemPayload.push({
          ...satirPayload(k),
          ...(fisTipi === '10' ? { barkodDetaylari: [] } : {}),
        })
      }

      // e-İrsaliye alanları yalnızca çıkış tipli fişlerde gönderilir.
      // Durum/ETTN/e-İrsaliye numarası yalnızca e-İrsaliye Oluştur/Gönder ile
      // sunucuda yazılır; kart kaydı bunları ezmez.
      const eIrsaliyePayload = isCikis
        ? {
            xsltDosyaAdi: eIrsaliye.xsltDosyaAdi || null,
            nakliyeciId: eIrsaliye.nakliyeciId,
            nakliyeciUnvan: eIrsaliye.nakliyeciUnvan || null,
            nakliyeciAd: eIrsaliye.nakliyeciAd || null,
            nakliyeciSoyad: eIrsaliye.nakliyeciSoyad || null,
            nakliyeciTc: eIrsaliye.nakliyeciTc || null,
            nakliyeciPlaka: eIrsaliye.nakliyeciPlaka || null,
          }
        : {}

      const mevcutId = id ?? kayitliId
      let kaydedilen: any = null
      if (mevcutId) {
        kaydedilen = await malzemeYonetimFisleriApi.update(mevcutId, {
          irsaliyeTarihi: fisTarihi.format('YYYY-MM-DD'),
          sevkTarihi: sevkTarihi.format('YYYY-MM-DD'),
          aciklama: irsaliyeAciklama.trim() || null,
          tamamlandi: true,
          cariHesapId: cariList,
          depoId: depoList,
          kayitYapan,
          ...eIrsaliyePayload,
          kalemler: kalemPayload,
        } as any)
        message.success('Fiş güncellendi')
        temizle()
      } else {
        const created = await malzemeYonetimFisleriApi.create({
          irsaliyeNo: fisNo,
          irsaliyeTipi: fisTipi,
          irsaliyeTarihi: fisTarihi.format('YYYY-MM-DD'),
          sevkTarihi: sevkTarihi.format('YYYY-MM-DD'),
          aciklama: irsaliyeAciklama.trim() || null,
          tamamlandi: true,
          cariHesapId: cariList,
          depoId: depoList,
          kayitYapan,
          ...eIrsaliyePayload,
          kalemler: kalemPayload,
        } as any)
        kaydedilen = created
        setKayitliId(created.id)
        message.success('Fiş ve kalemler kaydedildi')
        temizle()
      }

      // KK'dan gelen üretim satırları sunucuda siparişe otomatik bağlanır (10 fiş).
      const tahsis = kaydedilen?.tahsis
      if (tahsis && (tahsis.baglanan > 0 || tahsis.belirsiz > 0 || tahsis.dagitilan > 0)) {
        const dagitimNot = tahsis.dagitilan > 0 ? `, ${tahsis.dagitilan} satır siparişlere oransal dağıtıldı` : ''
        const belirsizNot = tahsis.belirsiz > 0
          ? `, ${tahsis.belirsiz} satır belirsiz (açık ihtiyaç bulunamadı) — Kumaş Planlama'dan elle tahsis edin`
          : ''
        message.info(`Otomatik sipariş tahsisi: ${tahsis.baglanan} satır işlendi${dagitimNot}${belirsizNot}`)
      }
    } catch (err: any) {
      message.error('Hata: ' + (err?.message || err))
    } finally {
      setSaving(false)
    }
  }

  const handleStokSecimi = () => {
    if (!depoKod) {
      message.warning('Lütfen önce depo seçiniz')
      return
    }
    setStokSecimiModalAcik(true)
  }

  const handleBarkodSecimi = () => {
    if (!depoKod) {
      message.warning('Lütfen önce depo seçiniz')
      return
    }
    setBarkodSecimiModalAcik(true)
  }

  const handleStokSecimiEkle = (secimler: DepoBazliStokSatir[]) => {
    const yeniKalemler: KalemRow[] = secimler.map((s) => ({
      ...emptyKalem(),
      malzemeKod: s.malzemeKod,
      malzemeAd: s.malzemeAd,
      brutKg: s.brutKg,
      kg: s.kg,
      brutMt: s.brutMt,
      mt: s.mt,
      adet: s.adet,
    }))
    const varOlan = new Set(kalemler.filter((k) => k.malzemeKod).map((k) => k.malzemeKod))
    const eklenecek = yeniKalemler.filter((k) => !varOlan.has(k.malzemeKod))
    if (eklenecek.length === 0) {
      message.info('Seçilen malzemeler zaten listede mevcut')
      return
    }
    setKalemler((prev) => [...prev, ...eklenecek])
  }

  const handleBarkodSecimiEkle = (secimler: any[]) => {
    const yeniKalemler: KalemRow[] = secimler.map(s => {
      // Kısmi kullanımda satıra barkodun tamamı değil KALAN miktar yazılır;
      // aksi halde 50 mt'lik toptan 30 mt çıkıldıysa ikinci seçimde 50 gelirdi.
      const birim = s.birim as 'mt' | 'kg' | 'adet' | undefined
      const kalan = Number(s.kalan) || 0
      return {
        ...emptyKalem(),
        malzemeKod: s.malzemeKod,
        malzemeAd: s.malzemeAd,
        barkod: s.barkod,
        varyant1RenkId: s.varyant1RenkId ?? null,
        varyant1RenkKod: s.renkKod ?? '',
        varyant1RenkAd: s.renkAd ?? '',
        varyant2RenkId: s.varyant2RenkId ?? null,
        varyant2RenkKod: s.varyant2RenkKod ?? '',
        varyant2RenkAd: s.varyant2RenkAd ?? '',
        boyahaneRenkId: s.boyahaneRenkId ?? null,
        boyahaneRenkKod: s.boyahaneRenkKod ?? '',
        boyahaneRenkAd: s.boyahaneRenkAd ?? '',
        kg: Number(s.kg) || (birim === 'kg' ? kalan : 0),
        mt: Number(s.mt) || (birim === 'mt' ? kalan : 0),
        adet: Number(s.adet) || (birim === 'adet' ? kalan : 0),
        hesapBirimi: birim === 'mt' ? 'mt' : birim === 'adet' ? 'adet' : 'kg',
        aciklama: s.barkod ? `Barkod:${s.barkod} Top:${s.topNo ?? ''}` : '',
      }
    })
    const varOlan = new Set(kalemler.map(k => `${k.malzemeKod}|${k.barkod}`))
    const eklenecek = yeniKalemler.filter(k => !varOlan.has(`${k.malzemeKod}|${k.barkod}`))
    if (eklenecek.length === 0) {
      message.info('Seçilen barkodlar zaten listede mevcut')
      return
    }
    setKalemler(prev => [...prev, ...eklenecek])
  }

  const handleKKSecimiEkle = (secimler: KKSelectRow[]) => {
    // Malzeme + KK fişi + iş emri aynı olan toplar tek satırda toplanır; her top
    // satırın alt tablosunda ayrı bir barkod detayıdır.
    const gruplar = new Map<string, { malzemeKod: string; malzemeAd: string; kkFisNo: string; isEmriNo: string; detaylar: UretimBarkodDetay[] }>()
    for (const s of secimler) {
      const kg = Number(s.kg) || 0
      const mt = Number(s.mt) || 0
      const adet = Number(s.adet) || 0
      const birim = kg > 0 ? 'kg' : mt > 0 ? 'mt' : 'adet'
      const miktar = birim === 'kg' ? kg : birim === 'mt' ? mt : adet
      const isEmriNo = s.isEmriNo ?? ''
      const anahtar = `${s.malzemeKod}|${s.kkFisNo}|${isEmriNo}`
      const grup = gruplar.get(anahtar) ?? {
        malzemeKod: s.malzemeKod,
        malzemeAd: s.malzemeAd,
        kkFisNo: s.kkFisNo,
        isEmriNo,
        detaylar: [],
      }
      grup.detaylar.push({
        key: `kk-${s.kkKalemId}-${s.barkod}`,
        barkod: s.barkod,
        partiNo: '',
        topNo: null,
        kg,
        mt,
        adet,
        miktar,
        birim,
        kkFisNo: s.kkFisNo,
        isEmriNo,
      })
      gruplar.set(anahtar, grup)
    }

    let eklenecek = 0
    let atlanan = 0
    const yeniKalemler = [...kalemler]
    // Barkod tekildir: eski çok satırlı kayıtlar dahil tüm mevcut detaylarla çakışma engellenir.
    const varOlan = new Set<string>()
    for (const k of yeniKalemler) {
      if (!(k.barkodDetaylari?.length ?? 0) && k.barkod) varOlan.add(k.barkod)
      for (const d of k.barkodDetaylari ?? []) varOlan.add(d.barkod)
    }
    for (const grup of gruplar.values()) {
      const mevcutIndex = yeniKalemler.findIndex(
        (k) =>
          !k.eskiCokSatir &&
          (k.barkodDetaylari?.length ?? 0) > 0 &&
          k.malzemeKod === grup.malzemeKod &&
          (k.barkodDetaylari?.[0]?.kkFisNo ?? '') === grup.kkFisNo &&
          (k.barkodDetaylari?.[0]?.isEmriNo ?? '') === grup.isEmriNo,
      )
      const mevcut = mevcutIndex >= 0 ? yeniKalemler[mevcutIndex] : null
      const yeniDetaylar: UretimBarkodDetay[] = []
      for (const d of grup.detaylar) {
        if (varOlan.has(d.barkod)) {
          atlanan += 1
          continue
        }
        varOlan.add(d.barkod)
        yeniDetaylar.push(d)
      }
      if (yeniDetaylar.length === 0) continue
      eklenecek += yeniDetaylar.length
      const toplam = (alan: 'kg' | 'mt' | 'adet') =>
        Number(yeniDetaylar.reduce((s, d) => s + d[alan], 0).toFixed(4))
      if (mevcut) {
        yeniKalemler[mevcutIndex] = {
          ...mevcut,
          barkodDetaylari: [...(mevcut.barkodDetaylari ?? []), ...yeniDetaylar],
          kg: Number((mevcut.kg + toplam('kg')).toFixed(4)),
          brutKg: Number((mevcut.brutKg + toplam('kg')).toFixed(4)),
          mt: Number((mevcut.mt + toplam('mt')).toFixed(4)),
          brutMt: Number((mevcut.brutMt + toplam('mt')).toFixed(4)),
          adet: Number((mevcut.adet + toplam('adet')).toFixed(4)),
          barkod: `${(mevcut.barkodDetaylari?.length ?? 0) + yeniDetaylar.length} barkod`,
        }
      } else {
        const ilk = yeniDetaylar[0]
        yeniKalemler.push({
          ...emptyKalem(),
          malzemeKod: grup.malzemeKod,
          malzemeAd: grup.malzemeAd,
          barkod: `${yeniDetaylar.length} barkod`,
          hesapBirimi: ilk.birim || 'kg',
          kg: toplam('kg'),
          brutKg: toplam('kg'),
          mt: toplam('mt'),
          brutMt: toplam('mt'),
          adet: toplam('adet'),
          aciklama: `KK:${grup.kkFisNo}`,
          barkodDetaylari: yeniDetaylar,
        })
      }
    }

    if (eklenecek === 0) {
      message.info('Seçilen kalemler zaten listede mevcut')
      return
    }
    setKalemler(yeniKalemler)
    if (atlanan > 0) {
      message.info(`${eklenecek} kalem aktarıldı, ${atlanan} kalem listede zaten vardı`)
    }
  }

  const handleSil = () => {
    if (!id) {
      message.warning('Önce kaydedilmiş bir fiş olmalı')
      return
    }
    modal.confirm({
      title: 'Fişi Sil',
      content: `${fisTipiLabel} - ${fisNo} fişini silmek istediğinize emin misiniz?`,
      okText: 'Evet, sil',
      okButtonProps: { danger: true },
      cancelText: 'Vazgeç',
      onOk: async () => {
        try {
          await malzemeYonetimFisleriApi.remove(id)
          message.success('Fiş silindi')
          setFisNo('')
          setCariKod('')
          setDepoKod('')
          setFisTarihi(dayjs())
          setSevkTarihi(dayjs())
          setEIrsaliye({ ...bosEIrsaliye })
          setKalemler([])
          temizle()
          onDeleted?.(fisTipi)
        } catch (err: any) {
          message.error('Fiş silinirken hata: ' + (err?.message || err))
        }
      },
    })
  }

  const cariHesapIdBul = async (kod: string): Promise<number | null> => {
    try {
      const record = await cariHesapApi.getByKod(kod)
      return record?.id ?? null
    } catch {
      return null
    }
  }
  const depoIdBul = async (kod: string): Promise<number | null> => {
    try {
      const record = await depoApi.getByKod(kod)
      return record?.id ?? null
    } catch {
      return null
    }
  }

  const gridApiRef1 = useRef<GridApi<KalemRow> | null>(null)
  const gridApiRef2 = useRef<GridApi<KalemRow> | null>(null)
  const [barkodDetay, setBarkodDetay] = useState<{ open: boolean; rowKey: string | null; rows: DepoBarkodSatir[] }>({ open: false, rowKey: null, rows: [] })
  const [uretimBarkodDetay, setUretimBarkodDetay] = useState<{ open: boolean; row: KalemRow | null }>({ open: false, row: null })

  const getActiveApi = useCallback(() => {
    return (isCikis || isGiris) ? gridApiRef1.current : gridApiRef2.current
  }, [isCikis, isGiris])

  // Odaklanan hücrenin içindeki gerçek input/select'i otomatik odakla
  const focusCellEditor = (colId: string, rowIndex: number) => {
    const tryFocus = (attempt = 0) => {
      const cell = document.querySelector<HTMLElement>(
        `.kalemler-grid .ag-row[row-index="${rowIndex}"] .ag-cell[col-id="${colId}"]`,
      )
      const focusable = cell?.querySelector<HTMLElement>(
        'input:not([type="hidden"]), textarea, .ant-select-selector',
      )
      if (focusable) {
        // Ant Select selector'a focus için içindeki search input'u hedefle
        const realInput =
          focusable.classList.contains('ant-select-selector')
            ? (focusable.closest('.ant-select')?.querySelector<HTMLElement>('input') ?? focusable)
            : focusable
        realInput.focus({ preventScroll: true })
        if (realInput instanceof HTMLInputElement) realInput.select?.()
        // Focus gerçekten geçmediyse tekrar dene
        if (document.activeElement !== realInput && attempt < 15) {
          requestAnimationFrame(() => tryFocus(attempt + 1))
        }
      } else if (attempt < 15) {
        requestAnimationFrame(() => tryFocus(attempt + 1))
      }
    }
    requestAnimationFrame(() => tryFocus())
  }

  // Enter/Tab ile bir sonraki (sağdaki) düzenlenebilir hücreye geç
  const focusNextCell = (currentColId: string, rowIndex: number) => {
    const editableCols = odaklanabilirKolonlar
    const idx = editableCols.indexOf(currentColId)
    if (idx === -1) return
    if (idx < editableCols.length - 1) {
      const nextCol = editableCols[idx + 1]
      getActiveApi()?.setFocusedCell(rowIndex, nextCol)
      focusCellEditor(nextCol, rowIndex)
    } else {
      // Son kolondaysak bir sonraki satırın ilk kolonuna geç
      const firstCol = editableCols[0]
      const nextRow = rowIndex + 1
      if (nextRow < kalemler.length) {
        getActiveApi()?.setFocusedCell(nextRow, firstCol)
        focusCellEditor(firstCol, nextRow)
      }
    }
  }

  const minimalColDefs: ColDef<KalemRow>[] = [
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
              <Button
                type="text"
                danger
                size="small"
                icon={<DeleteOutlined />}
              />
            </Tooltip>
          </Popconfirm>
        </div>
      ),
    },
    {
      headerName: 'Tip', field: 'tip', width: 110, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow }) => (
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
      headerName: 'Malzeme Kodu', field: 'malzemeKod', width: 130, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow; node: { rowIndex: number | null } }) => (
        <SearchableMalzemeSelect
          value={p.data.malzemeKod}
          widthClass="!w-full"
          className="!w-full !h-full !text-[12px] kalem-select"
          onChange={(kod, rec) => {
            const rawKdv = rec ? String((rec as Malzeme).kdvGenel ?? '').replace('%', '').replace(',', '.') : ''
            const kdv = parseFloat(rawKdv) || 0
            const hesapBirimi = (rec as Malzeme)?.hesapBirimi ?? p.data.hesapBirimi
            const barkod = (rec as Malzeme)?.barkod ?? ''
            updateKalem(p.data.key, {
              malzemeKod: kod,
              malzemeAd: (rec as Malzeme)?.ad ?? '',
              barkod,
              kdv,
              hesapBirimi,
              ebat: (rec as Malzeme)?.ebat ?? null,
              mamulKod: (rec as Malzeme)?.ozelKod ?? null,
            })
            const recRenk = (rec as unknown as { renk?: string | null } | undefined)?.renk ?? null
            if (kod && recRenk) {
              renkApi
                .list()
                .then((ls) => {
                  const rk = ls.find((r) => r.ad === recRenk)
                  updateKalem(p.data.key, rk ? { varyant1RenkId: rk.id, varyant1RenkKod: rk.kod, varyant1RenkAd: rk.ad } : { varyant1RenkAd: recRenk })
                })
                .catch(() => updateKalem(p.data.key, { varyant1RenkAd: recRenk }))
            }
            // Seçim yapıldıysa otomatik sonraki (Kg) hücreye geç
            if (kod && p.node.rowIndex != null) focusNextCell('malzemeKod', p.node.rowIndex)
          }}
        />
      ),
    },
    { headerName: 'Malzeme Adı', field: 'malzemeAd' },
    {
      headerName: 'Beden', field: 'bedenKod', width: 80,
      valueFormatter: (p) => p.value || '-',
    },
    {
      headerName: 'Barkod', field: 'barkod', width: 140, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow }) => (
        <div className="!flex !items-center !h-full !w-full !gap-1 !px-1">
          <span className="flex-1 truncate">{p.data.barkod || '-'}</span>
          {isCikis && p.data.barkod && (
            <Popconfirm
              title="Barkodu kaldır"
              description="Satırdaki barkod bağlantısı kaldırılsın mı? Miktarlar korunur."
              okText="Evet, kaldır"
              cancelText="Vazgeç"
              okButtonProps={{ danger: true, size: 'small' }}
              cancelButtonProps={{ size: 'small' }}
              onConfirm={() => handleBarkodKaldir(p.data.key, p.data.aciklama)}
            >
              <Tooltip title="Barkodu Kaldır">
                <Button type="text" danger size="small" icon={<CloseOutlined />} />
              </Tooltip>
            </Popconfirm>
          )}
        </div>
      ),
    },
    {
      headerName: 'Varyant 1 Kod', field: 'varyant1RenkKod', width: 130, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow }) => (
        <SearchableRenkSelect
          value={p.data.varyant1RenkId}
          adGoster={false}
          widthClass="!w-full"
          className="!w-full !h-full"
          onChange={(id, rec) => updateKalem(p.data.key, {
            varyant1RenkId: id ?? null,
            varyant1RenkKod: rec?.kod ?? '',
            varyant1RenkAd: rec?.ad ?? '',
          })}
        />
      ),
    },
    {
      headerName: 'Varyant 1 Ad', field: 'varyant1RenkAd', width: 150,
      valueFormatter: (p) => p.value || '-',
    },
    {
      headerName: 'Varyant 2 Kod', field: 'varyant2RenkKod', width: 130, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow }) => (
        <SearchableRenkSelect
          value={p.data.varyant2RenkId}
          adGoster={false}
          widthClass="!w-full"
          className="!w-full !h-full"
          onChange={(id, rec) => updateKalem(p.data.key, {
            varyant2RenkId: id ?? null,
            varyant2RenkKod: rec?.kod ?? '',
            varyant2RenkAd: rec?.ad ?? '',
          })}
        />
      ),
    },
    {
      headerName: 'Varyant 2 Ad', field: 'varyant2RenkAd', width: 150,
      valueFormatter: (p) => p.value || '-',
    },
    {
      headerName: 'Boyahane Renk Kod', field: 'boyahaneRenkKod', width: 140, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow }) => (
        <SearchableRenkSelect
          value={p.data.boyahaneRenkId}
          adGoster={false}
          widthClass="!w-full"
          className="!w-full !h-full"
          onChange={(id, rec) => updateKalem(p.data.key, {
            boyahaneRenkId: id ?? null,
            boyahaneRenkKod: rec?.kod ?? '',
            boyahaneRenkAd: rec?.ad ?? '',
          })}
        />
      ),
    },
    {
      headerName: 'Boyahane Renk Adı', field: 'boyahaneRenkAd', width: 160,
      valueFormatter: (p) => p.value || '-',
    },
    {
      headerName: 'Brüt Kg', field: 'brutKg', width: 90, cellClass: '!p-0', type: 'rightAligned',
      cellRenderer: (p: { data: KalemRow; value: number; node: { rowIndex: number | null } }) => (
        <TurkishNumberInput
          value={p.value}
          onChange={(val) => updateKalem(p.data.key, { brutKg: val })}
          readOnly={!!p.data.barkodDetaylari?.length}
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
          onChange={(val) => updateKalem(p.data.key, { kg: val })}
          readOnly={!!p.data.barkodDetaylari?.length}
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
          onChange={(val) => updateKalem(p.data.key, { brutMt: val })}
          readOnly={!!p.data.barkodDetaylari?.length}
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
          onChange={(val) => updateKalem(p.data.key, { mt: val })}
          readOnly={!!p.data.barkodDetaylari?.length}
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
          onChange={(val) => updateKalem(p.data.key, { adet: val })}
          readOnly={!!p.data.barkodDetaylari?.length}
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
          onChange={(val) => updateKalem(p.data.key, { hesapBirimi: val })}
          disabled={!!p.data.barkodDetaylari?.length}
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
  ]

  // Yalnızca kod sütunları düzenlenebilir; malzeme/varyant adları salt-okunur
  // olduğundan Enter/Tab ve odak dolaşımında atlanır.
  const odaklanabilirKolonlar = minimalColDefs
    .map((c) => c.field as string)
    .filter((f) => f && !['key', 'malzemeAd', 'bedenKod', 'varyant1RenkAd', 'varyant2RenkAd'].includes(f))
  const odaklanabilir = (colId?: string) => !!colId && odaklanabilirKolonlar.includes(colId)

  const storageKey = `malzemeYonetimFisleriKarti`
  const kolonLayoutKey = useCallback(
    () => `kolon_layout_${kullanici?.id ?? 'anonim'}_${storageKey}`,
    [kullanici?.id],
  )
  const [kolonChooserOpen, setKolonChooserOpen] = useState(false)
  const kalemGridDefaultColDef = useMemo(() => ({
    resizable: true,
    sortable: false,
    filter: true,
  }), [])
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set()
    try {
      const raw = localStorage.getItem(kolonLayoutKey())
      if (!raw) return new Set()
      const kayitlar: KolonKaydi[] = JSON.parse(raw)
      return new Set(kayitlar.filter((k) => k.gizli).map((k) => k.kolonAdi))
    } catch { return new Set() }
  })

  const chooserCols = useMemo(
    () =>
      minimalColDefs
        .map((c) => ({
          id: c.colId ?? c.field ?? '',
          label: c.headerName ?? '',
        }))
        .filter((c) => c.id && c.id !== 'key'),
    [],
  )

  const syncHiddenFromGrid = useCallback(() => {
    const api = getActiveApi()
    if (!api) return
    const states = api.getColumnState()
    if (!states) return
    setHiddenCols(new Set(states.filter((s) => s.hide).map((s) => s.colId)))
  }, [getActiveApi])

  const applyKolonKayitlari = useCallback((api: GridApi<KalemRow>, kayitlar: KolonKaydi[]) => {
    // Kalem gridinde sıralama kapalı: yeni satır her zaman listenin sonuna eklenir.
    applyKolonDurumu(api, kayitlar, false)
  }, [])

  // Kayıtlı kolon durumunu (localStorage) aktif grid'e uygular; firstDataRendered'da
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
        if (!dbKayitlar.length) return
        applyKolonKayitlari(api, dbKayitlar)
        syncHiddenFromGrid()
      })
      .catch(() => syncHiddenFromGrid())
  }, [applyKolonKayitlari, syncHiddenFromGrid, storageKey, kolonLayoutKey])

  const toggleKolon = (id: string, visible: boolean) => {
    setHiddenCols((prev) => {
      const next = new Set(prev)
      if (visible) next.delete(id)
      else next.add(id)
      return next
    })
    getActiveApi()?.setColumnsVisible([id], visible)
  }

  const persistKolonlar = useCallback((): boolean => {
    const api = getActiveApi()
    if (!api || !kullanici?.id) return false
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
    kolonSecimiApi.save(storageKey, kolonlar)
      .catch(() => message.error('Kolon durumu sunucuya kaydedilemedi'))
    return true
  }, [kullanici?.id, kolonLayoutKey, storageKey, message])

  const saveKolonlar = useCallback(() => {
    if (persistKolonlar()) message.success('Kolon durumu kaydedildi')
    else message.error('Kolon durumu kaydedilemedi')
    setKolonChooserOpen(false)
  }, [persistKolonlar, setKolonChooserOpen, message])

  // e-İrsaliye işlemleri sunucudaki kayıtlı fiş üzerinden çalışır; karttaki
  // güncel durum/no alanları işlem sonrası tazelenir.
  const eIrsaliyeTazele = () => {
    if (!kayitliId) return
    eIrsaliyeApi
      .get(kayitliId)
      .then((p) =>
        setEIrsaliye((prev) => ({
          ...prev,
          durum: p.eIrsaliye.durum ?? '',
          ettnNo: p.eIrsaliye.ettnNo ?? '',
          eIrsaliyeNo: p.eIrsaliye.eIrsaliyeNo ?? '',
          xsltDosyaAdi: p.eIrsaliye.xsltDosyaAdi ?? prev.xsltDosyaAdi,
        })),
      )
      .catch(() => {})
  }

  const eIrsaliyeAc = () => {
    if (!kayitliId) {
      message.warning('Önce fişi kaydedin')
      return
    }
    if (kirli) {
      message.warning('Fişte kaydedilmemiş değişiklikler var, önce kaydedin')
      return
    }
    const iptalMi = eIrsaliye.durum === 'İptal'
    if (!eIrsaliye.eIrsaliyeNo || iptalMi) {
      modal.confirm({
        title: 'e-İrsaliye Oluştur',
        content: iptalMi
          ? `${eIrsaliye.eIrsaliyeNo} numaralı e-İrsaliye iptal edilmiş. Yeni belge no ve ETTN ile oluşturulacak. Devam?`
          : 'Bu fiş için e-İrsaliye oluşturulacak ve belge numarası alınacak. Onaylıyor musunuz?',
        okText: 'Oluştur',
        cancelText: 'Vazgeç',
        onOk: () => setEIrsaliyeModal({ open: true, otomatik: true, yeniden: iptalMi }),
      })
      return
    }
    if (eIrsaliye.durum === 'Dosya Gönderildi') {
      message.warning('Gönderilmiş e-İrsaliye yeniden oluşturulamaz; belgenin içeriği değiştirilemez')
      return
    }
    const mevcutNo = eIrsaliye.eIrsaliyeNo
    modal.confirm({
      title: 'e-İrsaliye Yeniden Oluştur',
      content: `${mevcutNo} numaralı e-İrsaliye, güncel fiş bilgileriyle yeniden üretilecek. Belge no ve ETTN değişmez. Devam?`,
      okText: 'Yeniden Oluştur',
      cancelText: 'Vazgeç',
      onOk: () => setEIrsaliyeModal({ open: true, otomatik: true, yeniden: true }),
    })
  }

  const eIrsaliyeGonder = () => {
    if (!kayitliId) return
    if (!eIrsaliye.eIrsaliyeNo) {
      message.warning('Önce e-İrsaliye oluşturmalısınız')
      return
    }
    if (eIrsaliye.durum === 'İptal') {
      message.warning('İptal edilmiş e-İrsaliye gönderilemez; önce yeniden oluşturun')
      return
    }
    const no = eIrsaliye.eIrsaliyeNo
    modal.confirm({
      title: 'e-İrsaliye Gönder',
      content: `${no} numaralı e-İrsaliye gönderilsin mi? (simülasyon)`,
      okText: 'Gönder',
      cancelText: 'Vazgeç',
      onOk: async () => {
        try {
          await eIrsaliyeApi.gonder(kayitliId)
          message.success('e-İrsaliye gönderildi (simülasyon)')
          eIrsaliyeTazele()
        } catch (e) {
          message.error(hataMetni(e))
        }
      },
    })
  }

  const eIrsaliyeIptal = () => {
    if (!kayitliId) return
    if (!eIrsaliye.eIrsaliyeNo) {
      message.warning('Bu fişte iptal edilecek e-İrsaliye yok')
      return
    }
    if (eIrsaliye.durum !== 'Dosya Oluşturuldu' && eIrsaliye.durum !== 'Dosya Gönderildi') {
      message.warning('e-İrsaliye bu durumda iptal edilemez')
      return
    }
    const no = eIrsaliye.eIrsaliyeNo
    modal.confirm({
      title: 'e-İrsaliyeyi Boşa Düşür',
      content: `${no} numaralı e-İrsaliye iptal edilecek. Belge listede "İptal" durumunda kalır; yeniden oluşturulursa yeni belge no ve ETTN alınır. Devam?`,
      okText: 'İptal Et',
      okButtonProps: { danger: true },
      cancelText: 'Vazgeç',
      onOk: async () => {
        try {
          await eIrsaliyeApi.iptal(kayitliId)
          message.success('e-İrsaliye iptal edildi')
          eIrsaliyeTazele()
        } catch (e) {
          message.error(hataMetni(e))
        }
      },
    })
  }

  const eIrsaliyeBelgeNoSifirla = () => {
    if (!kayitliId) return
    if (!eIrsaliye.eIrsaliyeNo) {
      message.warning('Bu fişte sıfırlanacak e-İrsaliye yok')
      return
    }
    if (eIrsaliye.durum !== 'Dosya Oluşturuldu') {
      message.warning('Yalnızca gönderilmemiş belgenin numarası sıfırlanabilir')
      return
    }
    const no = eIrsaliye.eIrsaliyeNo
    modal.confirm({
      title: 'Belge No Sıfırla',
      content: `${no} numaralı gönderilmemiş belge iptal edilecek ve sayaç 1 geri alınacak; numara bir sonraki e-İrsaliye'de kullanılacak. Bu numaradan sonra belge varsa işlem yapılamaz. Devam?`,
      okText: 'Sıfırla',
      okButtonProps: { danger: true },
      cancelText: 'Vazgeç',
      onOk: async () => {
        try {
          await eIrsaliyeApi.belgeNoSifirla(kayitliId)
          message.success('Belge no sıfırlandı; numara sayaçtan geri alındı')
          eIrsaliyeTazele()
        } catch (e) {
          message.error(hataMetni(e))
        }
      },
    })
  }

  const eIrsaliyeMenuItems: MenuProps['items'] = [
    {
      key: 'e-irsaliye-goruntule',
      label: 'e-İrsaliye Görüntüle',
      disabled: !kayitliId || !eIrsaliye.eIrsaliyeNo,
      onClick: () => setEIrsaliyeModal({ open: true, otomatik: false, yeniden: false }),
    },
    {
      key: 'e-irsaliye-olustur',
      label:
        eIrsaliye.eIrsaliyeNo && eIrsaliye.durum !== 'İptal'
          ? 'Yeniden Oluştur'
          : 'e-İrsaliye Oluştur',
      disabled: !kayitliId,
      onClick: eIrsaliyeAc,
    },
    {
      key: 'e-irsaliye-gonder',
      label: 'Gönder',
      disabled:
        !eIrsaliye.eIrsaliyeNo ||
        eIrsaliye.durum === 'Dosya Gönderildi' ||
        eIrsaliye.durum === 'İptal',
      onClick: eIrsaliyeGonder,
    },
    {
      key: 'e-irsaliye-belge-no-sifirla',
      label: 'Belge No Sıfırla',
      disabled: !eIrsaliye.eIrsaliyeNo || eIrsaliye.durum !== 'Dosya Oluşturuldu',
      onClick: eIrsaliyeBelgeNoSifirla,
    },
    {
      key: 'e-irsaliye-iptal',
      label: 'Boşa Düşür (İptal)',
      danger: true,
      disabled: !eIrsaliye.eIrsaliyeNo || eIrsaliye.durum === 'İptal',
      onClick: eIrsaliyeIptal,
    },
  ]

  const acBarkodDetay = () => {
    const api = getActiveApi()
    const row = api?.getSelectedRows?.()?.[0] as KalemRow | undefined
    if (!row) { message.warning('Satır seçin'); return }
    if ((row.barkodDetaylari?.length ?? 0) > 0) {
      setUretimBarkodDetay({ open: true, row })
      return
    }
    const barkodlar = (row.barkod || '').split('|').map((x) => x.trim()).filter(Boolean)
    const rows: DepoBarkodSatir[] = (barkodlar.length > 0 ? barkodlar : [row.barkod || '']).map((b, i) => ({
      depoKod: depoKod || '',
      depoAd: '',
      malzemeKod: row.malzemeKod,
      malzemeAd: row.malzemeAd,
      varyant1RenkId: row.varyant1RenkId ?? null,
      renkKod: row.varyant1RenkKod || null,
      renkAd: row.varyant1RenkAd || null,
      partiNo: row.partiNo || null,
      barkod: b || null,
      topNo: null,
      kg: row.kg || 0,
      mt: row.mt || 0,
      adet: row.adet || 0,
      fisNo: '',
      birim: (row.hesapBirimi === 'mt' ? 'mt' : row.hesapBirimi === 'adet' ? 'adet' : 'kg') as any,
      toplam: 0,
      kalan: 0,
    }))
    setBarkodDetay({ open: true, rowKey: row.key, rows })
  }

  const contextMenuItems: MenuProps['items'] = isCikis
    ? [{ key: 'save-columns', label: 'Kolon Durumu Kaydet', onClick: saveKolonlar }, { key: 'stok-secimi', label: 'Stok Seçimi', onClick: handleStokSecimi }, { key: 'barkod-secimi', label: 'Barkod Seçimi', onClick: handleBarkodSecimi }, { key: 'barkod-detay', label: 'Barkod Detayları', onClick: acBarkodDetay }, { key: 'e-irsaliye-islemleri', label: 'e-İrsaliye İşlemleri', icon: <FileTextOutlined />, children: eIrsaliyeMenuItems }]
    : isGiris
    ? [{ key: 'save-columns', label: 'Kolon Durumu Kaydet', onClick: saveKolonlar }, { key: 'kk-giris', label: 'Kalite Kontrol Girişleri', onClick: () => setKkSecimModalAcik(true) }, { key: 'barkod-detay', label: 'Barkod Detayları', onClick: acBarkodDetay }]
    : [{ key: 'save-columns', label: 'Kolon Durumu Kaydet', onClick: saveKolonlar }, { key: 'barkod-detay', label: 'Barkod Detayları', onClick: acBarkodDetay }]

  const aktifVaryant = useMemo(
    () => kalemler.find((k) => k.key === aktifKalemKey && k.mamulKod) ?? null,
    [kalemler, aktifKalemKey],
  )
  const bedenDagilimi = useMemo(() => {
    if (!aktifVaryant) return [] as { ebat: string; miktar: number }[]
    const m = new Map<string, number>()
    for (const k of kalemler) {
      if (!k.mamulKod || k.mamulKod !== aktifVaryant.mamulKod) continue
      if ((k.varyant1RenkAd || '') !== (aktifVaryant.varyant1RenkAd || '')) continue
      const ebat = (k.ebat ?? '').trim() || '-'
      m.set(ebat, (m.get(ebat) ?? 0) + (k.adet || k.kg || k.mt || 0))
    }
    return [...m.entries()].map(([ebat, miktar]) => ({ ebat, miktar }))
  }, [kalemler, aktifVaryant])

  const varyantPanel = aktifVaryant ? (
    <div className="!w-[240px] !shrink-0 !border !border-gray-200 !rounded-sm !p-2 !overflow-auto">
      <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">Varyant Beden Dağılımı</div>
      <div className="!text-[12px] !font-semibold !truncate" title={aktifVaryant.mamulKod ?? ''}>{aktifVaryant.mamulKod}</div>
      <div className="!text-[11px] !text-[#6b7280] !mb-2 !truncate">{aktifVaryant.varyant1RenkAd || 'Renk belirtilmemiş'}</div>
      {bedenDagilimi.length === 0 ? (
        <div className="!text-[10px] !text-gray-400">Bu varyant için beden satırı yok</div>
      ) : (
        <table className="!w-full !border-collapse">
          <thead>
            <tr className="!bg-gray-50">
              <th className="!text-left !text-[10px] !font-bold !uppercase !text-[#333] !px-1.5 !py-1 !border-b !border-gray-200">Beden</th>
              <th className="!text-right !text-[10px] !font-bold !uppercase !text-[#333] !px-1.5 !py-1 !border-b !border-gray-200">Miktar</th>
            </tr>
          </thead>
          <tbody>
            {bedenDagilimi.map((b) => (
              <tr key={b.ebat} className="odd:!bg-white even:!bg-gray-50/40">
                <td className="!px-1.5 !py-1 !text-[11px] !border-b !border-gray-100">{b.ebat}</td>
                <td className="!px-1.5 !py-1 !text-[11px] !text-right !tabular-nums !border-b !border-gray-100">{b.miktar.toLocaleString('tr-TR')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="!text-[9px] !text-gray-400 !mt-2">Fişteki aynı renk ve beden satırlarının toplamı; satır seçtikçe güncellenir.</div>
    </div>
  ) : null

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
  const toplamMatrah = kalemler.reduce((acc, k) => {
    const hesapMiktari = hesapMiktariGetir(k)
    return acc + hesapMiktari * (k.birimFiyat || 0)
  }, 0)
  const toplamKdv = toplam - toplamMatrah
  const kalemSayisi = kalemler.length
  const toplamKg = kalemler.reduce((acc, k) => acc + (k.kg || 0), 0)
  const toplamMt = kalemler.reduce((acc, k) => acc + (k.mt || 0), 0)
  const toplamAdet = kalemler.reduce((acc, k) => acc + (k.adet || 0), 0)

  return (
    <Spin spinning={loading} classNames={{ root: 'stok-hareket-fisi-karti !h-full [&_.ant-spin-container]:!h-full' }}>
      <div className="!px-3 !flex !flex-col !h-full !min-h-0 !overflow-hidden">
        <div className="!flex-shrink-0" style={{ marginLeft: -12, marginRight: -12 }}>
          <CardToolbar
            buttons={createToolbarButtons({
              onSave: handleKaydet,
              onDelete: handleSil,
            }, {
              save: { accent: kirli },
              delete: { onClick: handleSil, label: 'Sil', disabled: !id, danger: true },
            })}
          />
          <StokSecimiModal
            open={stokSecimiModalAcik}
            depoKod={depoKod}
            onClose={() => setStokSecimiModalAcik(false)}
            onSelect={handleStokSecimiEkle}
          />
          <BarkodSecimiModal
            open={barkodSecimiModalAcik}
            depoKod={depoKod}
            onClose={() => setBarkodSecimiModalAcik(false)}
            onSelect={handleBarkodSecimiEkle}
            onBarkodEkstresi={onBarkodEkstresi}
          />
          <KKSecimModal
            open={kkSecimModalAcik}
            onClose={() => setKkSecimModalAcik(false)}
            onSelect={handleKKSecimiEkle}
          />
          <EIrsaliyeOnizlemeModal
            open={eIrsaliyeModal.open}
            fisId={kayitliId}
            otomatikOlustur={eIrsaliyeModal.otomatik}
            yenidenOlustur={eIrsaliyeModal.yeniden}
            onClose={() => setEIrsaliyeModal({ open: false, otomatik: false, yeniden: false })}
            onChanged={eIrsaliyeTazele}
          />
          <BarkodDetayModal
            open={barkodDetay.open}
            title="Barkod Detayları"
            rows={barkodDetay.rows}
            onClose={() => setBarkodDetay({ open: false, rowKey: null, rows: [] })}
            onAktar={(rows) => {
              const key = barkodDetay.rowKey
              if (!key) return
              setKalemler((prev) => prev.map((k) => {
                if (k.key !== key) return k
                const tekBarkod = rows.length === 1 ? (rows[0].barkod || '') : (k.barkod || '')
                const kg = rows.reduce((s, r) => s + (Number(r.kg) || 0), 0)
                const mt = rows.reduce((s, r) => s + (Number(r.mt) || 0), 0)
                const adet = rows.reduce((s, r) => s + (Number(r.adet) || 0), 0)
                return { ...k, barkod: tekBarkod, kg, brutKg: kg, mt, brutMt: mt, adet, aciklama: tekBarkod ? `Barkod: ${tekBarkod}` : k.aciklama }
              }))
              setBarkodDetay({ open: false, rowKey: null, rows: [] })
            }}
          />
          <Modal
            open={uretimBarkodDetay.open}
            onCancel={() => setUretimBarkodDetay({ open: false, row: null })}
            width="90vw"
            title={`Barkod Detayları — ${uretimBarkodDetay.row?.malzemeKod ?? '-'}${uretimBarkodDetay.row?.malzemeAd ? ` · ${uretimBarkodDetay.row.malzemeAd}` : ''}`}
            footer={[
              <Button key="kapat" onClick={() => setUretimBarkodDetay({ open: false, row: null })} className="!text-[12px]">
                Kapat
              </Button>,
            ]}
          >
            <Table
              size="small"
              rowKey={(r) => r.key}
              dataSource={uretimBarkodDetay.row?.barkodDetaylari ?? []}
              pagination={false}
              scroll={{ y: 360 }}
              columns={[
                { title: 'Barkod', dataIndex: 'barkod', width: 150 },
                { title: 'Parti/Lot', dataIndex: 'partiNo', width: 120, render: (v: string) => v || '-' },
                { title: 'Top', dataIndex: 'topNo', width: 70, align: 'right', render: (v: number | null) => v ?? '-' },
                { title: 'KK Fiş No', dataIndex: 'kkFisNo', width: 120, render: (v: string) => v || '-' },
                { title: 'İş Emri No', dataIndex: 'isEmriNo', width: 130, render: (v: string) => v || '-' },
                { title: 'Kg', dataIndex: 'kg', width: 90, align: 'right', render: (v: number) => (Number(v) || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
                { title: 'Mt', dataIndex: 'mt', width: 90, align: 'right', render: (v: number) => (Number(v) || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
                { title: 'Adet', dataIndex: 'adet', width: 80, align: 'right', render: (v: number) => (Number(v) || 0).toLocaleString('tr-TR') },
                { title: 'Miktar', dataIndex: 'miktar', width: 100, align: 'right', render: (v: number) => (Number(v) || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
                { title: 'Birim', dataIndex: 'birim', width: 70 },
              ]}
            />
          </Modal>
      </div>
      <div className="!flex-1 !min-h-0 !flex !flex-col">
        <Tabs
          defaultActiveKey="genel"
          size="small"
          tabBarGutter={2}
          className="!flex-1 !flex !flex-col !min-h-0 !overflow-hidden [&_.ant-tabs-content-holder]:!flex [&_.ant-tabs-content-holder]:!flex-col [&_.ant-tabs-content-holder]:!flex-1 [&_.ant-tabs-content-holder]:!min-h-0 [&_.ant-tabs-content-holder]:!overflow-hidden [&_.ant-tabs-content]:!flex-1 [&_.ant-tabs-content]:!min-h-0 [&_.ant-tabs-content]:!overflow-hidden [&_.ant-tabs-tabpane]:!h-full [&_.ant-tabs-tabpane]:!overflow-hidden [&_.ant-tabs-nav]:!mb-2 [&_.ant-tabs-nav]:!border-b [&_.ant-tabs-nav]:!border-gray-200 [&_.ant-tabs-nav]:!flex-shrink-0 [&_.ant-tabs-tab]:!text-[12px] [&_.ant-tabs-tab]:!px-2 [&_.ant-tabs-tab]:!py-1 [&_.ant-tabs-tab]:!bg-[#E0E0E0] [&_.ant-tabs-tab]:!border [&_.ant-tabs-tab]:!border-gray-200 [&_.ant-tabs-tab]:!text-[#333] [&_.ant-tabs-tab-active]:!bg-white [&_.ant-tabs-tab-active]:!border-t-2 [&_.ant-tabs-tab-active]:!border-t-[#FF9933] [&_.ant-tabs-tab-active]:!text-[#FF9933] [&_.ant-tabs-ink-bar]:!hidden"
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
                            <Input size="small" value={fisNo} className="!w-48 !text-[12px]" readOnly />
                          </div>
                          <div className="!flex !items-center !gap-3">
                            <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Fiş Tarihi</div>
                            <DatePicker size="small" value={fisTarihi} onChange={(d) => d && setFisTarihi(d)} format="DD.MM.YYYY" placeholder="Fiş tarihi" className="!w-48 !text-[12px]" />
                          </div>
                          <div className="!flex !items-center !gap-3">
                            <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Sevk Tarihi</div>
                            <DatePicker size="small" value={sevkTarihi} onChange={(d) => d && setSevkTarihi(d)} format="DD.MM.YYYY" placeholder="Sevk tarihi" className="!w-48 !text-[12px]" />
                           </div>
                          {isCikis && (
                            <div className="!flex !items-center !gap-3">
                              <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">e-İrsaliye No</div>
                              <Input size="small" readOnly value={eIrsaliye.eIrsaliyeNo} className="!w-48 !text-[12px] !bg-[#f5f5f5]" />
                            </div>
                          )}
                          <div className="!flex !items-center !gap-3">
                            <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Açıklama</div>
                            <Input size="small" value={irsaliyeAciklama} onChange={(e) => setIrsaliyeAciklama(e.target.value)} className="!w-48 !text-[12px]" />
                          </div>
                        </div>
                      </div>

                      <div className="!flex-1 !border !border-gray-200 !rounded-sm !p-2">
                        <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">Cari Hesap Bilgileri</div>
                        <div className="!space-y-0.5">
                          <div className="!flex !items-center !gap-3">
                            <div className="!text-[12px] !text-[red] !w-24 !shrink-0">Cari Hesap</div>
                            <SearchableCariSelect value={cariKod} onChange={(kod) => setCariKod(kod)} />
                          </div>
                          <div className="!flex !items-center !gap-3">
                            <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Adres</div>
                            <Input size="small" className="!w-48 !text-[12px]" />
                          </div>
                          <div className="!flex !items-center !gap-3">
                            <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Yetkili</div>
                            <Input size="small" className="!w-48 !text-[12px]" />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="!border !border-gray-200 !rounded-sm !p-2">
                      <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">Döviz Bilgileri</div>
                        <div className="!space-y-0.5">
                          <div className="!flex !items-center !gap-3">
                            <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Döviz</div>
                            <div className="!flex !items-center !gap-1 !w-48">
                              <Select size="small" className="!flex-1 !min-w-0 !text-[12px]" options={[{ value: 'tl', label: 'TL' }, { value: 'usd', label: 'USD' }, { value: 'eur', label: 'EUR' }]} />
                              <Input size="small" className="!flex-1 !min-w-0 !text-[12px]" placeholder="Kur" />
                            </div>
                          </div>
                        </div>
                    </div>

                    <div className="!border !border-gray-200 !rounded-sm !p-2">
                      <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">Depo Bilgileri</div>
                      <div className="!flex !items-center !gap-3">
                        <div className="!text-[12px] !text-[red] !w-24 !shrink-0">Depo</div>
                        <SearchableDepoSelect value={depoKod} onChange={(kod) => setDepoKod(kod)} />
                      </div>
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
                          onOpenChange={setKolonChooserOpen}
                        >
                          <Button
                            size="small"
                            type="text"
                            icon={<SettingOutlined />}
                            className="!h-[28px] !w-[28px] !text-[#6b7280]"
                            title="Sütunları göster/gizle"
                          />
                        </Popover>
                        <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={addKalem} className="!text-[12px]">
                          Satır Ekle
                        </Button>
                      </div>
                    </div>
                    <div className="!flex !flex-1 !min-h-0 !gap-1.5">
                    <div className="kalemler-grid !flex-1 !min-h-0 !min-w-0">
                      {isCikis || isGiris ? (
                        <Dropdown menu={{ items: contextMenuItems }} trigger={['contextMenu']}>
                          <div style={{ height: '100%', width: '100%' }}>
                            <AgGridReact
                              rowData={kalemler}
                              columnDefs={minimalColDefs}
                              theme={antTheme}
                              headerHeight={32}
                              rowHeight={26}
                          rowSelection={{ mode: 'singleRow', enableClickSelection: true }}
                          onSelectionChanged={(e) => setAktifKalemKey(e.api.getSelectedRows()[0]?.key ?? null)}
                              getRowId={(p) => p.data.key}
                              localeText={agGridLocaleTR}
                              defaultColDef={kalemGridDefaultColDef}
                              onGridReady={(e) => {
                                gridApiRef1.current = e.api
                                tryLoadKolonFromDb(e.api)
                                e.api.addEventListener('firstDataRendered', () => applyLocalKolonlar(e.api))
                              }}
                              tabToNextCell={(params) => {
                                const editableCols = odaklanabilirKolonlar
                                const prev = params.previousCellPosition
                                if (!prev) return params.nextCellPosition ?? false
                                const curCol = prev.column.getColId()
                                const curIdx = editableCols.indexOf(curCol)
                                const rowCount = kalemler.length
                                let colIdx = curIdx
                                let rowIndex = prev.rowIndex
                                if (params.backwards) {
                                  colIdx -= 1
                                  if (colIdx < 0) { colIdx = editableCols.length - 1; rowIndex -= 1 }
                                } else {
                                  colIdx += 1
                                  if (colIdx > editableCols.length - 1) { colIdx = 0; rowIndex += 1 }
                                }
                                if (rowIndex < 0 || rowIndex >= rowCount) return prev
                                const col = gridApiRef1.current?.getColumn(editableCols[colIdx])
                                if (!col) return prev
                                return { rowIndex, column: col, rowPinned: null }
                              }}
                              onCellFocused={(e: CellFocusedEvent) => {
                                const colId = typeof e.column === 'object' && e.column ? e.column.getColId() : undefined
                                if (colId && e.rowIndex != null && odaklanabilir(colId)) {
                                  focusCellEditor(colId, e.rowIndex)
                                }
                              }}
                            />
                          </div>
                        </Dropdown>
                      ) : (
                        <AgGridReact
                          rowData={kalemler}
                          columnDefs={minimalColDefs}
                          theme={antTheme}
                          headerHeight={32}
                          rowHeight={26}
                          rowSelection={{ mode: 'singleRow', enableClickSelection: true }}
                          onSelectionChanged={(e) => setAktifKalemKey(e.api.getSelectedRows()[0]?.key ?? null)}
                          getRowId={(p) => p.data.key}
                          localeText={agGridLocaleTR}
                          defaultColDef={kalemGridDefaultColDef}
                          onGridReady={(e) => {
                            gridApiRef2.current = e.api
                            tryLoadKolonFromDb(e.api)
                            e.api.addEventListener('firstDataRendered', () => applyLocalKolonlar(e.api))
                          }}
                          tabToNextCell={(params) => {
                            const editableCols = odaklanabilirKolonlar
                            const prev = params.previousCellPosition
                            if (!prev) return params.nextCellPosition ?? false
                            const curCol = prev.column.getColId()
                            const curIdx = editableCols.indexOf(curCol)
                            const rowCount = kalemler.length
                            let colIdx = curIdx
                            let rowIndex = prev.rowIndex
                            if (params.backwards) {
                              colIdx -= 1
                              if (colIdx < 0) { colIdx = editableCols.length - 1; rowIndex -= 1 }
                            } else {
                              colIdx += 1
                              if (colIdx > editableCols.length - 1) { colIdx = 0; rowIndex += 1 }
                            }
                            if (rowIndex < 0 || rowIndex >= rowCount) return prev
                            const col = gridApiRef2.current?.getColumn(editableCols[colIdx])
                            if (!col) return prev
                            return { rowIndex, column: col, rowPinned: null }
                          }}
                          onCellFocused={(e: CellFocusedEvent) => {
                            const colId = typeof e.column === 'object' && e.column ? e.column.getColId() : undefined
                            if (colId && e.rowIndex != null && odaklanabilir(colId)) {
                              focusCellEditor(colId, e.rowIndex)
                            }
                          }}
                        />
                      )}
                    </div>
                      {varyantPanel}
                    </div>
                    <div className="!flex !items-center !justify-between !px-3 !py-2 !border-t !border-gray-100 !flex-shrink-0">
                      <div className="!flex !items-center !gap-4">
                        <span className="!text-[11px] !font-bold !text-[#6b7280] !uppercase !tracking-wide">Toplamlar</span>
                        <div className="!flex !items-center !gap-3 !text-[12px] !text-[#333]">
                          <span>
                            Kalem: <span className="!font-semibold !tabular-nums">{kalemSayisi}</span>
                          </span>
                          <span className="!text-[#d1d5db]">|</span>
                          <span>
                            Kg: <span className="!font-semibold !tabular-nums">{numberFormat(toplamKg)}</span>
                          </span>
                          <span className="!text-[#d1d5db]">|</span>
                          <span>
                            Mt: <span className="!font-semibold !tabular-nums">{numberFormat(toplamMt)}</span>
                          </span>
                          <span className="!text-[#d1d5db]">|</span>
                          <span>
                            Adet: <span className="!font-semibold !tabular-nums">{numberFormat(toplamAdet)}</span>
                          </span>
                        </div>
                      </div>
                      <div className="!text-[12px] !font-semibold !text-[#333] !flex !flex-col !items-end !gap-0.5">
                        <div>Matrah: <span className="!tabular-nums">{numberFormat(toplamMatrah)}</span></div>
                        <div>KDV: <span className="!tabular-nums">{numberFormat(toplamKdv)}</span></div>
                        <div>Genel Toplam: <span className="!text-[#FF9933] !tabular-nums">{numberFormat(toplam)}</span></div>
                      </div>
                    </div>
                  </div>
                </div>
              ),
            },
            ...(isCikis
              ? [
                  {
                    key: 'e-irsaliye',
                    label: 'e-İrsaliye',
                    children: (
                      <div className="!flex !flex-col !h-full">
                        <div className="!flex-shrink-0 !space-y-1.5">
                          <div className="!flex !gap-2">
                            <div className="!shrink-0 !border !border-gray-200 !rounded-sm !p-2">
                              <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">e-İrsaliye Bilgileri</div>
                              <div className="!space-y-0.5">
                                <div className="!flex !items-center !gap-3">
                                  <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Durum</div>
                                  <Input
                                    size="small"
                                    readOnly
                                    value={eIrsaliye.durum}
                                    placeholder="-"
                                    className="!w-48 !text-[12px] !bg-[#f5f5f5]"
                                  />
                                </div>
                                <div className="!flex !items-center !gap-3">
                                  <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">ETTN No</div>
                                  <Input
                                    size="small"
                                    readOnly
                                    value={eIrsaliye.ettnNo}
                                    placeholder="-"
                                    className="!w-72 !text-[12px] !bg-[#f5f5f5]"
                                  />
                                </div>
                                <div className="!flex !items-center !gap-3">
                                  <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">İrsaliye No</div>
                                  <Input
                                    size="small"
                                    readOnly
                                    value={eIrsaliye.eIrsaliyeNo}
                                    placeholder="-"
                                    className="!w-48 !text-[12px] !bg-[#f5f5f5]"
                                  />
                                </div>
                                <div className="!flex !items-center !gap-3">
                                  <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">XSLT Dosya Adı</div>
                                  <Input
                                    size="small"
                                    value={eIrsaliye.xsltDosyaAdi}
                                    onChange={(e) => setEIrsaliye((prev) => ({ ...prev, xsltDosyaAdi: e.target.value }))}
                                    placeholder="XSLT dosya adı"
                                    className="!w-48 !text-[12px]"
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="!flex-1 !border !border-gray-200 !rounded-sm !p-2">
                              <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">Nakliyeci Bilgileri</div>
                              <div className="!space-y-0.5">
                                <div className="!flex !items-center !gap-3">
                                  <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Ünvan</div>
                                  <SearchableNakliyeciSelect
                                    value={eIrsaliye.nakliyeciUnvan}
                                    onChange={(unvan, kayit) => {
                                      if (!kayit) {
                                        setEIrsaliye((prev) => ({
                                          ...prev,
                                          nakliyeciId: null,
                                          nakliyeciUnvan: '',
                                          nakliyeciAd: '',
                                          nakliyeciSoyad: '',
                                          nakliyeciTc: '',
                                          nakliyeciPlaka: '',
                                        }))
                                        return
                                      }
                                      setEIrsaliye((prev) => ({
                                        ...prev,
                                        nakliyeciId: kayit.id,
                                        nakliyeciUnvan: unvan,
                                        nakliyeciAd: kayit.ad ?? '',
                                        nakliyeciSoyad: kayit.soyad ?? '',
                                        nakliyeciTc: kayit.tc ?? '',
                                        // Tek plakalı şoförde otomatik seçilir; birden fazlaysa kullanıcı seçer.
                                        nakliyeciPlaka:
                                          kayit.plakalar?.length === 1 ? kayit.plakalar[0].plaka : '',
                                      }))
                                    }}
                                  />
                                </div>
                                <div className="!flex !items-center !gap-3">
                                  <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Ad</div>
                                  <Input
                                    size="small"
                                    value={eIrsaliye.nakliyeciAd}
                                    onChange={(e) => setEIrsaliye((prev) => ({ ...prev, nakliyeciAd: e.target.value }))}
                                    className="!w-48 !text-[12px]"
                                  />
                                </div>
                                <div className="!flex !items-center !gap-3">
                                  <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Soyad</div>
                                  <Input
                                    size="small"
                                    value={eIrsaliye.nakliyeciSoyad}
                                    onChange={(e) => setEIrsaliye((prev) => ({ ...prev, nakliyeciSoyad: e.target.value }))}
                                    className="!w-48 !text-[12px]"
                                  />
                                </div>
                                <div className="!flex !items-center !gap-3">
                                  <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">TC</div>
                                  <Input
                                    size="small"
                                    value={eIrsaliye.nakliyeciTc}
                                    onChange={(e) => setEIrsaliye((prev) => ({ ...prev, nakliyeciTc: e.target.value }))}
                                    maxLength={11}
                                    className="!w-48 !text-[12px]"
                                  />
                                </div>
                                <div className="!flex !items-center !gap-3">
                                  <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Plaka</div>
                                  <Select
                                    size="small"
                                    allowClear
                                    disabled={!eIrsaliye.nakliyeciId}
                                    value={eIrsaliye.nakliyeciPlaka || undefined}
                                    onChange={(v) => setEIrsaliye((prev) => ({ ...prev, nakliyeciPlaka: v ?? '' }))}
                                    options={nakliyeciPlakalar.map((p) => ({ value: p, label: p }))}
                                    placeholder={eIrsaliye.nakliyeciId ? 'Plaka seçin' : 'Önce nakliyeci seçin'}
                                    className="!w-48 !text-[12px]"
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ),
                  },
                  {
                    key: 'detaylar',
                    label: 'Detaylar',
                    children: (
                      <div className="!p-2">
                        <div className="!border !border-gray-200 !rounded-sm !p-2 !max-w-[760px]">
                          <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">İrsaliye Bilgileri</div>
                          <div className="!flex !items-start !gap-3">
                            <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0 !pt-1">İrsaliye Açıklama</div>
                            <div className="!flex-1 !max-w-[560px]">
                              <Input.TextArea
                                size="small"
                                rows={4}
                                maxLength={1000}
                                value={irsaliyeAciklama}
                                onChange={(e) => setIrsaliyeAciklama(e.target.value)}
                                placeholder="e-İrsaliye üzerinde görünecek açıklama"
                                className="!text-[12px]"
                              />
                              <div className="!text-[11px] !text-[#9ca3af] !mt-1">
                                Kaydedip e-İrsaliyeyi yeniden oluşturduğunuzda belgeye yansır.
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </div>
      </div>
    </Spin>
  )
}
