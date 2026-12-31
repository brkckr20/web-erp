'use client'

import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import dayjs from 'dayjs'
import { Tabs, Input, Select, DatePicker, Button, App, Spin, Popconfirm, Tooltip, Modal, Switch, Dropdown, Tag, Drawer, Checkbox } from 'antd'
import type { MenuProps } from 'antd'
import { DeleteOutlined, WarningOutlined, CheckCircleOutlined, ClockCircleOutlined, PlayCircleOutlined, StopOutlined } from '@ant-design/icons'
import SearchableCariSelect from '@/components/shared/SearchableCariSelect'
import DataGrid from '@/components/shared/DataGrid'
import CardToolbar, { createToolbarButtons } from '@/components/shared/CardToolbar'
import SearchableMalzemeSelect from '@/components/shared/SearchableMalzemeSelect'
import SearchableRenkSelect from '@/components/shared/SearchableRenkSelect'
import SearchableBaskiDesenSelect from '@/components/shared/SearchableBaskiDesenSelect'
import RaporSecimModal from '@/components/shared/RaporSecimModal'
import { dovizApi, getMerkezKurTipi, kurDegeri, type KurTipi } from '@/lib/doviz-api'
import { modelBedenApi, type ModelBeden } from '@/lib/model-beden-api'
import { modelKumasGrupApi, type ModelKumasGrup } from '@/lib/model-kumas-grup-api'
import { modelRenkApi, type ModelRenkKayit } from '@/lib/model-renk-api'
import { numaratorApi } from '@/lib/numarator-api'
import { parametreApi } from '@/lib/parametre-api'
import { siparisApi, SIPARIS_DURUM_ETIKET, siparisDurumKodu, type SiparisKalem, type SiparisRenk, type SiparisSetGrup, type SiparisDurum } from '@/lib/siparis-api'
import { barkodApi } from '@/lib/barkod-api'
import { tedarikApi, type TedarikOzet } from '@/lib/tedarik-api'
import { parseSayi } from '@/lib/sayi'
import { useKirli } from '@/lib/kirli'
import { useAuth } from '@/context/AuthContext'
import type { ColDef, CellValueChangedEvent, RowClickedEvent, CellDoubleClickedEvent, SuppressKeyboardEventParams } from 'ag-grid-community'

interface ModelRow {
  key: string
  malzemeId?: number
  modelKod: string
  modelAd: string
  aciklama: string
  ozelKod: string
  musteriSiparisNo: string
  dovizCinsi: string
  dovizFiyat: string
  dovizKuru: string
  fiyat: string
  miktar: string
  tutar: string
}

interface SetGrupFiyat {
  kod: string
  dovizCinsi: string
  dovizFiyati: string
  dovizKuru: string
  fiyat: string
}

interface RenkBedenVaryant {
  renkId: number | null
  renkAd: string
  renkHex: string
  desenId?: number | null
}

interface RenkBedenRow {
  key: string
  renkler: Record<number, RenkBedenVaryant>
  fiyatlar: Record<number, string>
  aciklamalar: Record<number, string>
  barkodlar: Record<number, string>
  ozelKod: string
  musteriOrderNo: string
  partOrderNo: string
  aciklama: string
  istemeTarih: string
  fiyat: string
  kesimUretim: string
  lot: string
  miktarlar: Record<number, string>
  lotToplami: string
  toplam: string
  genelToplam: string
  /** Sipariş seviyesindeki set grubu kodu (A, B, C...); boşsa normal satırdır. */
  setGrupKodu: string
  /** Bu renk/beden satırının bir sette kaç adet yer aldığı (varsayılan 1). */
  setIciMiktar: string
}

interface StickerModalState {
  rowKey: string
  bedenId: number
}

const STICKER_ADET = 10

function htmlMetneCevir(deger?: string | null): string {
  if (!deger) return ''
  if (!/[<&]/.test(deger)) return deger
  if (typeof document === 'undefined') return deger.replace(/<[^>]*>/g, '').trim()
  const kap = document.createElement('div')
  kap.innerHTML = deger
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*(p|div|li|h[1-6]|blockquote)\s*>/gi, '\n')
  return (kap.textContent ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const BEDEN_HEADER = {
  headerStyle: { backgroundColor: '#FFF4E0' },
  headerClass: '[&_.ag-header-cell-text]:!text-[#9A5B00]',
}

interface SiparisFormData {
  siparisNo: string
  ozelKod: string
  musteriOrderNo: string
  numaratorId: number | null
  tarih: string
  cariKod: string
  cariHesapId?: number
  istemeTarih: string
  mIstemeTarih: string
  sertifika: string
  kesimFazlasi: string
  musteriTemsilcisi: string
  toplamTutar: string
  toplamDoviz: string
}

const emptyData: SiparisFormData = {
  siparisNo: '',
  ozelKod: '',
  musteriOrderNo: '',
  numaratorId: null,
  tarih: new Date().toISOString().slice(0, 10),
  cariKod: '',
  istemeTarih: new Date().toISOString().slice(0, 10),
  mIstemeTarih: new Date().toISOString().slice(0, 10),
  sertifika: '',
  kesimFazlasi: '',
  musteriTemsilcisi: '',
  toplamTutar: '',
  toplamDoviz: '',
}

interface SiparisKartiProps {
  isNew?: boolean
  id?: number
  onTedarik?: (tip: 'kumas' | 'iplik' | 'aksesuar', id: number, siparisNo: string) => void
  onKirliChange?: (kirli: boolean) => void
  onModelKartAc?: (kod: string) => void
}

function imzaSayi(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === '') return ''
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : ''
  const n = parseSayi(v)
  return Number.isFinite(n) ? String(n) : String(v)
}

/** Birim fiyat alanları Decimal(18,4) standardına göre 4 ondalıkla gösterilir. */
function formatFiyat4(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === '') return ''
  if (typeof v === 'number') return Number.isFinite(v) ? v.toFixed(4) : ''
  const n = parseSayi(v)
  return Number.isFinite(n) ? n.toFixed(4) : ''
}

interface FiyatOzeti {
  /** TL birim fiyat (kırılımda döviz ortalaması × kur). */
  fiyat: string
  /** TL tutar (kırılımda döviz tutarı × kur). */
  tutar: string
  /** Kırılımda döviz cinsi birim fiyatı, diğer durumda boş. */
  dovizFiyat: string
  /** Kırılımda döviz cinsi tutar, diğer durumda boş. */
  dovizTutar: string
  kirilim: boolean
}

/** Döviz cinsi TL/boşsa 1; dövizde kur girilmemişse 0 (TL karşılığı hesaplanamaz). */
function etkinKur(row: ModelRow): number {
  const kod = (row.dovizCinsi ?? '').trim()
  if (!kod || kod === 'TL' || kod === 'TRY') return 1
  const kur = parseSayi(row.dovizKuru)
  return kur > 0 ? kur : 0
}

/**
 * Model satırının fiyat/tutar özeti.
 * Renk veya beden fiyatı girilmişse kırılım esastır ve bu fiyatlar döviz cinsi
 * birimindedir: döviz fiyatı miktar ağırlıklı ortalamadır, TL karşılığı kurdan
 * çevrilir; tutar dövizde Σ(fiyat × adet), TL'de bunun kur karşılığıdır.
 * Kırılım yoksa satırdaki tek fiyat (TL) kullanılır.
 */
function fiyatOzeti(row: ModelRow, satirlar: RenkBedenRow[], toplamMiktarEsas?: number): FiyatOzeti {
  const kur = etkinKur(row)
  // Hücrede fiyat yoksa sırasıyla renk fiyatı, o da yoksa modelin tek fiyatı kullanılır.
  const dovizTekFiyat = (() => {
    const doviz = parseSayi(row.dovizFiyat)
    if (doviz > 0) return doviz
    const tl = parseSayi(row.fiyat)
    return tl > 0 && kur > 0 ? tl / kur : 0
  })()
  let adet = 0
  let dovizTutar = 0
  let fiyatToplami = 0
  let fiyatAdedi = 0
  for (const satir of satirlar) {
    const renkFiyat = parseSayi(satir.fiyat)
    for (const [bedenIdStr, miktarStr] of Object.entries(satir.miktarlar)) {
      const bedenFiyat = parseSayi(satir.fiyatlar[Number(bedenIdStr)])
      const birimFiyat = bedenFiyat > 0 ? bedenFiyat : renkFiyat > 0 ? renkFiyat : dovizTekFiyat
      if (bedenFiyat > 0 || renkFiyat > 0) {
        fiyatToplami += birimFiyat
        fiyatAdedi += 1
      }
      const miktar = parseSayi(miktarStr)
      if (miktar > 0) {
        adet += miktar
        if (birimFiyat > 0) dovizTutar += birimFiyat * miktar
      }
    }
  }
  if (fiyatAdedi === 0) {
    const toplamAdet = toplamMiktarEsas !== undefined ? toplamMiktarEsas : adet > 0 ? adet : parseSayi(row.miktar)
    const tekFiyat = parseSayi(row.fiyat)
    const hesaplanan = tekFiyat > 0 && toplamAdet > 0 ? tekFiyat * toplamAdet : 0
    return {
      fiyat: row.fiyat,
      tutar: hesaplanan > 0 ? hesaplanan.toFixed(2) : '',
      dovizFiyat: '',
      dovizTutar: '',
      kirilim: false,
    }
  }
  // Miktar henüz girilmediyse ağırlıklandırma yapılamaz; girilen fiyatların düz ortalaması gösterilir.
  const dovizFiyat = adet > 0 ? dovizTutar / adet : fiyatToplami / fiyatAdedi
  const dovizFiyatOzet = dovizFiyat > 0 ? dovizFiyat.toFixed(4) : ''
  const dovizTutarOzet = dovizTutar > 0 ? dovizTutar.toFixed(2) : ''
  // Kur bulunamıyorsa TL karşılığı üretilmez; döviz değerleri gösterilmeye devam eder.
  if (kur <= 0) {
    return { fiyat: '', tutar: '', dovizFiyat: dovizFiyatOzet, dovizTutar: dovizTutarOzet, kirilim: true }
  }
  const tlFiyat = dovizFiyat * kur
  const tlTutar = dovizTutar * kur
  return {
    fiyat: tlFiyat > 0 ? tlFiyat.toFixed(4) : '',
    tutar: tlTutar > 0 ? tlTutar.toFixed(2) : '',
    dovizFiyat: dovizFiyatOzet,
    dovizTutar: dovizTutarOzet,
    kirilim: true,
  }
}

const normSetGrupKodu = (v: string | null | undefined) => (v ?? '').trim().toUpperCase()

const bosSetGrupFiyat = (kod: string): SetGrupFiyat => ({
  kod,
  dovizCinsi: '',
  dovizFiyati: '',
  dovizKuru: '',
  fiyat: '',
})

const formatSetAdedi = (v: number): string =>
  Number.isFinite(v) && v > 0 ? Number(v.toFixed(4)).toString() : '0'

interface SetGrupSatiri {
  modelKey: string
  renkKey: string
  etiket: string
  miktar: number
  setIciMiktar: number
  satirSetAdedi: number
  tutar: number
  dovizTutar: number
}

interface SetGrupHesabi {
  kod: string
  satirlar: SetGrupSatiri[]
  setAdedi: number
  uyumsuz: boolean
  fiyat: SetGrupFiyat
  birimFiyatTL: number
  kur: number
  tlMi: boolean
  dovizCinsi: string
  setTutar: number
  dovizTutar: number
}

interface SetGrupDagitim {
  tutar: number
  dovizTutar: number
  dovizCinsi: string
}

interface SetGrupHesapSonucu {
  gruplar: SetGrupHesabi[]
  dagitim: Map<string, SetGrupDagitim>
}

const toplamSatirMiktari = (r: RenkBedenRow): number =>
  Object.values(r.miktarlar).reduce((sum, v) => {
    const n = parseSayi(v)
    return sum + (Number.isFinite(n) && n > 0 ? n : 0)
  }, 0)

const setGrupDagitimAnahtari = (modelKey: string, renkKey: string) => `${modelKey}|${renkKey}`

/**
 * Renk/beden satırlarındaki "Set Grubu" kodlarına göre set gruplarını kurar.
 * Set adedi her satır için renk toplamı / set içi miktar'dan türetilir; grup
 * içindeki satırlar farklı adet veriyorsa uyumsuz işaretlenir ve en küçük adet
 * esas alınır. Set tutarı satırlara miktar oranıyla dağıtılır (son satır
 * yuvarlama farkını alır).
 */
function setGrupHesaplari(
  rows: ModelRow[],
  cache: Record<string, RenkBedenRow[]>,
  fiyatlar: Record<string, SetGrupFiyat>,
): SetGrupHesapSonucu {
  const gruplar = new Map<string, SetGrupSatiri[]>()
  for (const row of rows) {
    for (const r of cache[row.key] ?? []) {
      const kod = normSetGrupKodu(r.setGrupKodu)
      if (!kod) continue
      const miktar = toplamSatirMiktari(r)
      const setIciHam = parseSayi(r.setIciMiktar)
      const setIciMiktar = Number.isFinite(setIciHam) && setIciHam > 0 ? setIciHam : 1
      const renkAd = Object.values(r.renkler).map((v) => v.renkAd).find((a) => !!a) ?? ''
      const etiket = `${row.modelKod || row.modelAd || 'Model'} / ${renkAd || 'Renk'}`
      const liste = gruplar.get(kod) ?? []
      liste.push({
        modelKey: row.key,
        renkKey: r.key,
        etiket,
        miktar,
        setIciMiktar,
        satirSetAdedi: miktar > 0 ? miktar / setIciMiktar : 0,
        tutar: 0,
        dovizTutar: 0,
      })
      gruplar.set(kod, liste)
    }
  }

  const dagitim = new Map<string, SetGrupDagitim>()
  const sonuc: SetGrupHesabi[] = []
  const kodlar = [...gruplar.keys()].sort((a, b) => a.localeCompare(b, 'tr'))
  for (const kod of kodlar) {
    const satirlar = gruplar.get(kod) ?? []
    if (satirlar.length === 0) continue
    const setAdedi = Math.min(...satirlar.map((s) => s.satirSetAdedi))
    const uyumsuz = satirlar.some((s) => Math.abs(s.satirSetAdedi - setAdedi) > 1e-6)
    const fiyat = fiyatlar[kod] ?? bosSetGrupFiyat(kod)
    const dovizCinsi = fiyat.dovizCinsi || 'TL'
    const tlMi = !dovizCinsi || dovizCinsi === 'TL' || dovizCinsi === 'TRY'
    const kur = tlMi ? 1 : parseSayi(fiyat.dovizKuru)
    const dvzFiyat = parseSayi(fiyat.dovizFiyati)
    const tlFiyat = parseSayi(fiyat.fiyat)
    const birimFiyatTL = tlFiyat > 0 ? tlFiyat : dvzFiyat > 0 && kur > 0 ? dvzFiyat * kur : 0
    const gecerliKur = tlMi ? 1 : kur > 0 ? kur : 0
    const setTutar = birimFiyatTL > 0 && setAdedi > 0 ? birimFiyatTL * setAdedi : 0
    const dovizTutar = !tlMi && gecerliKur > 0 ? setTutar / gecerliKur : 0
    const toplamMiktar = satirlar.reduce((sum, s) => sum + s.miktar, 0)
    let dagitilanTl = 0
    let dagitilanDoviz = 0
    satirlar.forEach((s, i) => {
      const oran = toplamMiktar > 0 ? s.miktar / toplamMiktar : 1 / satirlar.length
      const son = i === satirlar.length - 1
      const tl = son ? Math.max(0, setTutar - dagitilanTl) : Math.round(setTutar * oran * 100) / 100
      const dvz = son ? Math.max(0, dovizTutar - dagitilanDoviz) : Math.round(dovizTutar * oran * 100) / 100
      dagitilanTl += tl
      dagitilanDoviz += dvz
      s.tutar = tl
      s.dovizTutar = dvz
      dagitim.set(setGrupDagitimAnahtari(s.modelKey, s.renkKey), {
        tutar: tl,
        dovizTutar: dvz,
        dovizCinsi,
      })
    })
    sonuc.push({
      kod,
      satirlar,
      setAdedi,
      uyumsuz,
      fiyat,
      birimFiyatTL,
      kur,
      tlMi,
      dovizCinsi,
      setTutar,
      dovizTutar,
    })
  }
  return { gruplar: sonuc, dagitim }
}

/**
 * Model satırının fiyat/tutar özeti. Set grubuna dahil renk satırları varsa
 * bunların payı set grubu dağıtımından, kalan renk satırları normal fiyat
 * mantığından hesaplanır ve tek özette birleştirilir.
 */
function modelFiyatOzeti(
  row: ModelRow,
  satirlar: RenkBedenRow[],
  dagitim: Map<string, SetGrupDagitim>,
): FiyatOzeti {
  const setRows: RenkBedenRow[] = []
  const normalRows: RenkBedenRow[] = []
  for (const r of satirlar) {
    if (normSetGrupKodu(r.setGrupKodu)) setRows.push(r)
    else normalRows.push(r)
  }
  if (setRows.length === 0) return fiyatOzeti(row, satirlar)

  const normalMiktar = normalRows.reduce((sum, r) => sum + toplamSatirMiktari(r), 0)
  const normal = normalRows.length > 0 ? fiyatOzeti(row, normalRows, normalMiktar) : null
  const setMiktar = setRows.reduce((sum, r) => sum + toplamSatirMiktari(r), 0)
  const toplamMiktar = normalMiktar + setMiktar

  const normalTutar = parseSayi(normal?.tutar) || 0
  let setTutar = 0
  let setDovizTutar = 0
  const rowCinsi = (row.dovizCinsi ?? '').trim()
  const tlMiRow = !rowCinsi || rowCinsi === 'TL' || rowCinsi === 'TRY'
  let normalDovizTutar = 0
  if (!tlMiRow && normal) {
    if (normal.kirilim) {
      normalDovizTutar = parseSayi(normal.dovizTutar) || 0
    } else {
      const df = parseSayi(row.dovizFiyat)
      if (df > 0 && normalMiktar > 0) normalDovizTutar = df * normalMiktar
      if (normalDovizTutar <= 0 && normalTutar > 0) {
        const kur = parseSayi(row.dovizKuru)
        if (kur > 0) normalDovizTutar = normalTutar / kur
      }
    }
  }
  for (const r of setRows) {
    const pay = dagitim.get(setGrupDagitimAnahtari(row.key, r.key))
    if (!pay) continue
    setTutar += pay.tutar
    if (!tlMiRow && pay.dovizCinsi === rowCinsi) setDovizTutar += pay.dovizTutar
  }
  const toplamTutar = normalTutar + setTutar
  const toplamDovizTutar = normalDovizTutar + setDovizTutar
  const birimTL = toplamMiktar > 0 && toplamTutar > 0 ? toplamTutar / toplamMiktar : 0
  const birimDoviz =
    !tlMiRow && toplamMiktar > 0 && toplamDovizTutar > 0 ? toplamDovizTutar / toplamMiktar : 0
  return {
    fiyat: birimTL > 0 ? birimTL.toFixed(4) : '',
    tutar: toplamTutar > 0 ? toplamTutar.toFixed(2) : '',
    dovizFiyat: birimDoviz > 0 ? birimDoviz.toFixed(4) : '',
    dovizTutar: toplamDovizTutar > 0 ? toplamDovizTutar.toFixed(2) : '',
    kirilim: true,
  }
}

/**
 * Tedarik hesabını etkileyen kısımların (miktar, renk, beden) imzası.
 * Sipariş kartında bu imza değiştiyse tedarik hesabı bayat kalır.
 */
function siparisYapiImzasi(rows: ModelRow[], cache: Record<string, RenkBedenRow[]>): string {
  return rows
    .map((row) => {
      const renkSatirlari = (cache[row.key] ?? [])
        .map((r) => {
          const gruplar = Object.entries(r.renkler)
            .map(([gid, v]) => `${gid}:${v.renkId ?? ''}`)
            .sort()
            .join(',')
          const bedenler = Object.entries(r.miktarlar)
            .map(([bid, m]) => `${bid}:${imzaSayi(m)}`)
            .sort()
            .join(',')
          return `${gruplar}|${bedenler}`
        })
        .sort()
        .join(';')
      return `${row.malzemeId ?? ''}:${imzaSayi(row.miktar)}#${renkSatirlari}`
    })
    .join('~')
}

const TIP_ADI: Record<string, string> = { kumas: 'Kumaş', iplik: 'İplik', aksesuar: 'Aksesuar' }

const SIPARIS_DURUM_RENK: Record<SiparisDurum, string> = {
  bekliyor: 'gold',
  onaylandi: 'green',
  calisiyor: 'blue',
  iptal: 'red',
}

type AltTabKey = 'renkBeden' | 'fiyat' | 'renkBedenAciklama' | 'renkBedenBarkod' | 'sticker'

export default function SiparisKarti({ isNew, id, onTedarik, onKirliChange, onModelKartAc }: SiparisKartiProps) {
  const { message, modal } = App.useApp()
  const { kullanici } = useAuth()
  const kayitYapan = kullanici ? `${kullanici.kod} - ${kullanici.ad}` : ''
  const [form, setForm] = useState<SiparisFormData>(emptyData)
  const [rows, setRows] = useState<ModelRow[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dovizOptions, setDovizOptions] = useState<{ value: string; label: string }[]>([])
  const [aciklamaTip, setAciklamaTip] = useState<string>('genel')
  const [aciklamalarMetin, setAciklamalarMetin] = useState<Record<string, string>>({})
  const [tamamlandi, setTamamlandi] = useState(false)
  const [durum, setDurum] = useState<SiparisDurum>('bekliyor')
  const [selectedModelKey, setSelectedModelKey] = useState<string | null>(null)
  const [modelBedenler, setModelBedenler] = useState<ModelBeden[]>([])
  const [kumasGruplari, setKumasGruplari] = useState<ModelKumasGrup[]>([])
  const [renkBedenRows, setRenkBedenRows] = useState<RenkBedenRow[]>([])
  const [renkBedenCache, setRenkBedenCache] = useState<Record<string, RenkBedenRow[]>>({})
  const [yuklenenImza, setYuklenenImza] = useState('')
  const [tedarikOnayi, setTedarikOnayi] = useState<TedarikOzet | null>(null)
  const [stickerData, setStickerData] = useState<Record<string, Record<number, string[]>>>({})
  const [stickerModal, setStickerModal] = useState<StickerModalState | null>(null)
  const [numaratorOptions, setNumaratorOptions] = useState<{ value: number; label: string }[]>([])
  const [kayitliId, setKayitliId] = useState<number | null>(null)
  const [raporModalAcik, setRaporModalAcik] = useState(false)
  const [altTab, setAltTab] = useState<AltTabKey>('renkBeden')
  const [setGrupFiyatlari, setSetGrupFiyatlari] = useState<Record<string, SetGrupFiyat>>({})
  const [setGrupDrawerOpen, setSetGrupDrawerOpen] = useState(false)
  const [modelRenkModalAcik, setModelRenkModalAcik] = useState(false)
  const [modelRenkKayitlari, setModelRenkKayitlari] = useState<ModelRenkKayit[]>([])
  const [modelRenkSecili, setModelRenkSecili] = useState<Record<number, boolean>>({})
  const [modelRenkYukleniyor, setModelRenkYukleniyor] = useState(false)
  const [modelSagTikRow, setModelSagTikRow] = useState<ModelRow | null>(null)
  const lastLoadedRef = useRef<{ key: string; malzemeId: number | undefined } | null>(null)

  // toplamTutar/toplamDoviz satırlardan otomatik hesaplandığı için kirli takibine girmez.
  const { kirli, temizle } = useKirli([
    form.siparisNo, form.ozelKod, form.numaratorId, form.musteriOrderNo, form.tarih, form.cariKod,
    form.cariHesapId, form.istemeTarih, form.mIstemeTarih, form.sertifika, form.kesimFazlasi,
    form.musteriTemsilcisi, rows, setGrupFiyatlari, renkBedenCache, stickerData, aciklamalarMetin, tamamlandi,
  ], loading)
  useEffect(() => { onKirliChange?.(kirli) }, [kirli, onKirliChange])

  // props'taki id (mevcut kayıt) yoksa, bu oturumda yeni kaydedilen kaydın id'si kullanılır
  const aktifId = id && !isNew ? id : kayitliId

  const aciklamaTipleri = [
    { value: 'genel', label: 'Genel Açıklamalar' },
    { value: 'kesim', label: 'Kesim Açıklamaları' },
    { value: 'paket', label: 'Paket Açıklamaları' },
  ]

  const sertifikaSecenekleri = [
    { value: 'Konvansiyonel', label: 'Konvansiyonel' },
    { value: 'RWS', label: 'RWS' },
    { value: 'GOTS', label: 'GOTS' },
    { value: 'OCS', label: 'OCS' },
  ]

  const emptyRow = (key: string): ModelRow => ({ key, malzemeId: undefined, modelKod: '', modelAd: '', aciklama: '', ozelKod: '', musteriSiparisNo: '', dovizCinsi: '', dovizFiyat: '', dovizKuru: '', fiyat: '', miktar: '', tutar: '' })

  const emptyRenkBedenRow = (gruplar: ModelKumasGrup[], bedenler: ModelBeden[]): RenkBedenRow => {
    const renkler: Record<number, RenkBedenVaryant> = {}
    for (const g of gruplar) {
      renkler[g.kumasGrupId] = { renkId: null, renkAd: '', renkHex: '', desenId: null }
    }
    const miktarlar: Record<number, string> = {}
    for (const b of bedenler) {
      miktarlar[b.bedenId] = ''
    }
  const fiyatlar: Record<number, string> = {}
  for (const b of bedenler) {
    fiyatlar[b.bedenId] = ''
  }
  const aciklamalar: Record<number, string> = {}
  for (const b of bedenler) {
    aciklamalar[b.bedenId] = ''
  }
  const barkodlar: Record<number, string> = {}
  for (const b of bedenler) {
    barkodlar[b.bedenId] = ''
  }
  return {
    key: Date.now().toString() + Math.random().toString(36).slice(2),
    renkler,
    fiyatlar,
    aciklamalar,
    barkodlar,
    ozelKod: '',
    musteriOrderNo: '',
    partOrderNo: '',
    aciklama: '',
    istemeTarih: '',
    fiyat: '',
    kesimUretim: '',
    lot: '',
    miktarlar,
    lotToplami: '',
    toplam: '',
    genelToplam: '',
    setGrupKodu: '',
    setIciMiktar: '1',
  }
  }

  const removeRow = (key: string) =>
    setRows((prev) => prev.filter((r) => r.key !== key))

  const DEFAULTS = [
    { value: 'TL', label: 'TL' },
    { value: 'USD', label: 'USD' },
    { value: 'EUR', label: 'EUR' },
    { value: 'GBP', label: 'GBP' },
    { value: 'CHF', label: 'CHF' },
  ]

  useEffect(() => {
    dovizApi.list().then((list) => {
      const active = list.filter((d) => d.kullanimda).sort((a, b) => a.sira - b.sira)
      setDovizOptions(active.length > 0 ? active.map((d) => ({ value: d.kod, label: `${d.kod}${d.ad ? ' - ' + d.ad : ''}` })) : DEFAULTS)
    }).catch(() => setDovizOptions(DEFAULTS))
  }, [])

  useEffect(() => {
    numaratorApi.list('siparis').then((list) => {
      const active = list.filter((n) => n.kullanimda)
      setNumaratorOptions(active.map((n) => ({ value: n.id, label: `${n.onEk}${n.ad ? ' - ' + n.ad : ''}` })))
    }).catch(() => setNumaratorOptions([]))
  }, [])

  useEffect(() => {
    if (id && !isNew) {
      loadById(id)
    } else {
      handleYeni()
    }
  }, [id, isNew])

  useEffect(() => {
    if (selectedModelKey) {
      setRenkBedenCache((prev) => ({ ...prev, [selectedModelKey]: renkBedenRows }))
    }
  }, [renkBedenRows, selectedModelKey])

  const setGrupHesap = useMemo(
    () => setGrupHesaplari(rows, renkBedenCache, setGrupFiyatlari),
    [rows, renkBedenCache, setGrupFiyatlari],
  )

  const setGrupHesapRef = useRef(setGrupHesap)
  setGrupHesapRef.current = setGrupHesap

  const fiyatOzetleri = useMemo(() => {
    const map = new Map<string, FiyatOzeti>()
    for (const row of rows) {
      map.set(row.key, modelFiyatOzeti(row, renkBedenCache[row.key] ?? [], setGrupHesap.dagitim))
    }
    return map
  }, [rows, renkBedenCache, setGrupHesap])
  // Kolon tanımları row/cache değişiminde yeniden üretilirse AG Grid hücreleri remount eder;
  // açık Select kapanır. Güncel özetlere ref üzerinden erişip kolon kimliğini sabit tutuyoruz.
  const fiyatOzetleriRef = useRef(fiyatOzetleri)
  fiyatOzetleriRef.current = fiyatOzetleri

  useEffect(() => {
    let toplam = 0
    for (const r of rows) {
      const t = parseSayi(fiyatOzetleri.get(r.key)?.tutar)
      if (Number.isFinite(t)) toplam += t
    }
    setForm((prev) => ({
      ...prev,
      toplamTutar: toplam > 0 ? toplam.toFixed(2) : '',
      toplamDoviz: '',
    }))
  }, [rows, fiyatOzetleri])

  const dovizToplamlari = useMemo(() => {
    const map = new Map<string, number>()
    for (const r of rows) {
      const kod = (r.dovizCinsi ?? '').trim()
      if (!kod || kod === 'TL' || kod === 'TRY') continue
      const ozet = fiyatOzetleri.get(r.key)
      const kur = parseSayi(r.dovizKuru)
      let tutar = 0
      if (ozet?.kirilim) {
        // Kırılım fiyatları döviz cinsi birimindedir; döviz toplamı doğrudan alınır.
        tutar = parseSayi(ozet.dovizTutar)
        if (tutar <= 0) {
          const tl = parseSayi(ozet.tutar)
          if (tl > 0 && kur > 0) tutar = tl / kur
        }
      } else {
        const dovizFiyat = parseSayi(r.dovizFiyat)
        const miktar = parseSayi(r.miktar)
        if (dovizFiyat > 0 && miktar > 0) tutar = dovizFiyat * miktar
        if (tutar <= 0) {
          const tl = parseSayi(ozet?.tutar)
          if (tl > 0 && kur > 0) tutar = tl / kur
        }
      }
      if (tutar > 0) map.set(kod, (map.get(kod) ?? 0) + tutar)
    }
    return Array.from(map, ([kod, tutar]) => ({ kod, tutar }))
  }, [rows, fiyatOzetleri])

  const toplamTutarGosterim = useMemo(() => {
    const parcalar: string[] = []
    if (form.toplamTutar) parcalar.push(`${form.toplamTutar} TL`)
    for (const d of dovizToplamlari) parcalar.push(`${d.tutar.toFixed(2)} ${d.kod}`)
    return parcalar.join(' | ')
  }, [form.toplamTutar, dovizToplamlari])

  const numOrNull = (v?: string | number | null): number | null => {
    if (v === undefined || v === null || v === '') return null
    if (typeof v === 'number') return Number.isFinite(v) ? v : null
    const n = parseSayi(v)
    return Number.isFinite(n) ? n : null
  }

  const loadById = async (_id: number) => {
    setLoading(true)
    try {
      const s = await siparisApi.get(_id)
      setForm({
        siparisNo: s.siparisNo,
        ozelKod: s.ozelKod ?? '',
        numaratorId: s.numaratorId ?? null,
        musteriOrderNo: s.musteriOrderNo ?? '',
        tarih: (s.tarih ?? '').slice(0, 10),
        cariKod: s.cariHesap?.kod ?? '',
        cariHesapId: s.cariHesapId ?? undefined,
        istemeTarih: s.istemeTarihi ? s.istemeTarihi.slice(0, 10) : '',
        mIstemeTarih: s.mIstemeTarihi ? s.mIstemeTarihi.slice(0, 10) : '',
        sertifika: s.sertifika ?? '',
        kesimFazlasi: s.kesimFazlasi ?? '',
        musteriTemsilcisi: s.musteriTemsilcisi ?? '',
        toplamTutar: s.toplamTutar?.toString() ?? '',
        toplamDoviz: s.toplamDoviz ?? '',
      })
      setTamamlandi(s.tamamlandi ?? false)
      setDurum(siparisDurumKodu(s.durum, s.onaylandi))

      const grupFiyatlari: Record<string, SetGrupFiyat> = {}
      for (const sg of s.setGruplari ?? []) {
        const kod = normSetGrupKodu(sg.kod)
        if (!kod) continue
        grupFiyatlari[kod] = {
          kod,
          dovizCinsi: sg.dovizCinsi ?? '',
          dovizFiyati: sg.dovizFiyati?.toString() ?? '',
          dovizKuru: sg.dovizKuru?.toString() ?? '',
          fiyat: sg.fiyat?.toString() ?? '',
        }
      }
      setSetGrupFiyatlari(grupFiyatlari)

      const modelRows: ModelRow[] = (s.kalemler ?? []).map((k, i) => ({
        key: k.id ? `k-${k.id}` : `n-${i}`,
        malzemeId: k.malzemeId ?? undefined,
        modelKod: k.malzeme?.kod ?? '',
        modelAd: k.malzeme?.ad ?? '',
        aciklama: htmlMetneCevir(k.aciklama),
        ozelKod: k.ozelKod ?? '',
        musteriSiparisNo: k.musteriSiparisNo ?? '',
        dovizCinsi: k.dovizCinsi ?? '',
        dovizFiyat: k.dovizFiyati?.toString() ?? '',
        dovizKuru: k.dovizKuru?.toString() ?? '',
        fiyat: k.fiyat?.toString() ?? '',
        miktar: k.miktar?.toString() ?? '',
        tutar: k.tutar?.toString() ?? '',
      }))
      setRows(modelRows)

      const cache: Record<string, RenkBedenRow[]> = {}
      const stickers: Record<string, Record<number, string[]>> = {}
      ;(s.kalemler ?? []).forEach((k, i) => {
        const modelKey = modelRows[i]?.key
        if (!modelKey) return
        cache[modelKey] = (k.renkler ?? []).map((r, ri) => {
          const renkler: Record<number, RenkBedenVaryant> = {}
          for (const g of r.kumasGruplari ?? []) {
            const tip = (g.kumasGrup as any)?.tip ?? 'renk'
            renkler[g.kumasGrupId] = tip === 'desen'
              ? { renkId: null, renkAd: g.desen ? `${g.desen.kod} - ${g.desen.ad}` : '', renkHex: '', desenId: g.desenId ?? null }
              : { renkId: g.renkId ?? null, renkAd: g.renk ? `${g.renk.kod} - ${g.renk.ad}` : '', renkHex: g.renk?.renk ?? '', desenId: null }
          }
          const miktarlar: Record<number, string> = {}
          const fiyatlar: Record<number, string> = {}
          const aciklamalar: Record<number, string> = {}
          const barkodlar: Record<number, string> = {}
          const bedenSticker: Record<number, string[]> = {}
          for (const b of r.bedenler ?? []) {
            miktarlar[b.bedenId] = b.miktar?.toString() ?? ''
            fiyatlar[b.bedenId] = b.fiyat?.toString() ?? ''
            aciklamalar[b.bedenId] = b.aciklama ?? ''
            barkodlar[b.bedenId] = b.barkod ?? ''
            bedenSticker[b.bedenId] = Array.from({ length: STICKER_ADET }, (_, si) =>
              b.stickerler?.find((st) => st.sira === si + 1)?.deger ?? '',
            )
          }
          const renkKey = r.id ? `r-${r.id}` : `nr-${i}-${ri}`
          stickers[renkKey] = bedenSticker
          return {
            key: renkKey,
            renkler,
            fiyatlar,
            aciklamalar,
            barkodlar,
            ozelKod: r.ozelKod ?? '',
            musteriOrderNo: r.musteriOrderNo ?? '',
            partOrderNo: r.partOrderNo ?? '',
            aciklama: r.aciklama ?? '',
            istemeTarih: r.istemeTarihi ? r.istemeTarihi.slice(0, 10) : '',
            fiyat: r.fiyat?.toString() ?? '',
            kesimUretim: r.kesimUretim ?? '',
            lot: r.lot?.toString() ?? '',
            miktarlar,
            lotToplami: r.lotToplami?.toString() ?? '',
            toplam: r.toplam?.toString() ?? '',
            genelToplam: r.genelToplam?.toString() ?? '',
            setGrupKodu: r.setGrupKodu ?? '',
            setIciMiktar: r.setIciMiktar != null ? String(r.setIciMiktar) : '1',
          }
        })
      })
      setRenkBedenCache(cache)
      setYuklenenImza(siparisYapiImzasi(modelRows, cache))
      setStickerData(stickers)

      const metinler: Record<string, string> = {}
      for (const t of aciklamaTipleri) metinler[t.value] = ''
      for (const a of s.aciklamalar ?? []) {
        if (a.tip) metinler[a.tip] = a.metin ?? ''
      }
      setAciklamalarMetin(metinler)
      setAciklamaTip(s.aciklamalar?.find((a) => a.tip === 'genel')?.tip ?? s.aciklamalar?.[0]?.tip ?? 'genel')

      if (modelRows.length > 0) {
        lastLoadedRef.current = null
        await handleModelSelect(modelRows[0], cache)
      } else {
        setSelectedModelKey(null)
        setRenkBedenRows([])
        setModelBedenler([])
        setKumasGruplari([])
        lastLoadedRef.current = null
      }
      // cascade effect'ler (miktar/tutar/toplam) otursun, sonra temizle
      await new Promise<void>((r) => setTimeout(r, 0))
      temizle()
    } catch {
      message.warning('Sipariş bulunamadı')
    } finally {
      setLoading(false)
    }
  }

  const handleNumaratorChange = async (numaratorId: number) => {
    try {
      const { siparisNo } = await siparisApi.nextNo(numaratorId)
      setForm((prev) => ({ ...prev, numaratorId, siparisNo }))
    } catch {
      message.warning('Numaratörden sıra alınamadı')
    }
  }

  const handleCariChange = (kod: string, rec?: { id: number }) => {
    setForm((prev) => ({ ...prev, cariKod: kod, cariHesapId: rec?.id }))
  }

  const tarihRef = useRef(form.tarih)
  const kurTipiRef = useRef<KurTipi>('satis')

  useEffect(() => {
    tarihRef.current = form.tarih
  }, [form.tarih])

  useEffect(() => { getMerkezKurTipi().then((t) => { kurTipiRef.current = t }).catch(() => {}) }, [])

  const kurGetir = useCallback(async (dovizCinsi: string, tarih: string): Promise<number | null> => {
    if (!dovizCinsi) return null
    if (dovizCinsi === 'TL' || dovizCinsi === 'TRY') return 1
    try {
      const tip = kurTipiRef.current
      if (tarih) {
        const kurlar = await dovizApi.getKurlar(tarih)
        const kur = kurDegeri(kurlar.find((k) => k.dovizKodu === dovizCinsi), tip)
        if (kur != null) return kur
      }
      const sonKurlar = await dovizApi.getSonKurlar()
      return kurDegeri(sonKurlar.find((k) => k.dovizKodu === dovizCinsi), tip)
    } catch {
      return null
    }
  }, [])

  const dovizKuruUygula = useCallback((rowKey: string, dovizCinsi: string) => {
    if (!dovizCinsi) return
    void kurGetir(dovizCinsi, tarihRef.current).then((kur) => {
      if (kur == null) {
        message.warning(`${dovizCinsi} için kur bulunamadı`)
        return
      }
      setRows((prev) =>
        prev.map((row) => {
          if (row.key !== rowKey || row.dovizCinsi !== dovizCinsi) return row
          // Kırılım varsa birim fiyat kırılımdan türetilir; tek fiyat alanları ezilmez.
          if (fiyatOzetleriRef.current.get(row.key)?.kirilim) return { ...row, dovizKuru: String(kur) }
          const f = parseSayi(row.dovizFiyat)
          const m = parseSayi(row.miktar)
          if (f <= 0) return { ...row, dovizKuru: String(kur) }
          const tlFiyat = f * kur
          return {
            ...row,
            dovizKuru: String(kur),
            fiyat: formatFiyat4(tlFiyat),
            tutar: m > 0 ? (tlFiyat * m).toFixed(2) : '',
          }
        }),
      )
    })
  }, [kurGetir, message])

  const modelColumns = useMemo<ColDef<ModelRow>[]>(
    () => [
      {
        headerName: '', field: 'key', width: 40, minWidth: 40, maxWidth: 40,
        resizable: false, sortable: false, filter: false, cellClass: '!p-0',
        cellRenderer: (p: { data: ModelRow }) => (
          <div className="!flex !items-center !justify-center !h-full !w-full">
            <Popconfirm
              title="Satırı sil"
              description="Bu satırı silmek istediğinize emin misiniz?"
              okText="Evet, sil"
              cancelText="Vazgeç"
              okButtonProps={{ danger: true, size: 'small' }}
              cancelButtonProps={{ size: 'small' }}
              placement="right"
              onConfirm={() => removeRow(p.data.key)}
            >
              <Tooltip title="Satır Sil">
                <Button type="text" danger size="small" icon={<DeleteOutlined />} />
              </Tooltip>
            </Popconfirm>
          </div>
        ),
      },
      {
        headerName: 'Model Kodu',
        field: 'modelKod',
        width: 140,
        minWidth: 120,
        cellClass: '!p-0',
        cellRenderer: (p: { data: ModelRow }) => (
          <SearchableMalzemeSelect
            value={p.data.modelKod}
            tip={5}
            widthClass="!w-full"
            className="!w-full !h-full !text-[12px]"
            onChange={(kod, rec) => {
              setRows((prev) =>
                prev.map((row) =>
                  row.key === p.data.key
                    ? {
                        ...row,
                        malzemeId: rec?.id,
                        modelKod: kod,
                        modelAd: rec?.ad ?? '',
                        aciklama: row.aciklama || htmlMetneCevir(rec?.aciklama),
                        ozelKod: row.ozelKod || rec?.ozelKod || '',
                      }
                    : row,
                ),
              )
              handleModelSelect({
                ...p.data,
                malzemeId: rec?.id,
                modelKod: kod,
                modelAd: rec?.ad ?? '',
                aciklama: p.data.aciklama || htmlMetneCevir(rec?.aciklama),
                ozelKod: p.data.ozelKod || rec?.ozelKod || '',
              })
            }}
          />
        ),
      } as ColDef<ModelRow>,
      { headerName: 'Model Adı', field: 'modelAd', flex: 1, minWidth: 120, editable: false },
      { headerName: 'Açıklama', field: 'aciklama', flex: 1, minWidth: 100, editable: true },
      { headerName: 'Özel Kod', field: 'ozelKod', width: 100, editable: true, minWidth: 80 },
      { headerName: 'Müşteri Sipariş No', field: 'musteriSiparisNo', width: 140, editable: true, minWidth: 110 },
      { headerName: 'Döviz Cinsi', field: 'dovizCinsi', width: 110, cellClass: '!p-0',
        cellRenderer: (p: { data: ModelRow }) => (
          <Select
            size="small"
            value={p.data.dovizCinsi || undefined}
            onChange={(val) => {
              setRows((prev) =>
                prev.map((row) =>
                  row.key === p.data.key ? { ...row, dovizCinsi: val } : row,
                ),
              )
              dovizKuruUygula(p.data.key, val)
            }}
            onSelect={(val) => {
              if (val === p.data.dovizCinsi) dovizKuruUygula(p.data.key, val)
            }}
            variant="borderless"
            className="!w-full !h-full !text-[12px]"
            popupMatchSelectWidth={false}
            options={dovizOptions}
          />
        ),
      },
      { headerName: 'Döviz Fiyat', field: 'dovizFiyat', width: 100, minWidth: 80, cellDataType: 'numeric',
        // Kırılım varsa döviz fiyatı renk/beden fiyatlarının ağırlıklı ortalamasıdır.
        editable: (p) => !fiyatOzetleriRef.current.get(p.data?.key ?? '')?.kirilim,
        valueGetter: (p) => {
          const ozet = fiyatOzetleriRef.current.get(p.data?.key ?? '')
          return ozet?.kirilim ? ozet.dovizFiyat : p.data?.dovizFiyat ?? ''
        },
        valueSetter: (p) => {
          p.data.dovizFiyat = String(p.newValue ?? '')
          return true
        },
        valueFormatter: (p) => formatFiyat4(p.value),
        cellStyle: (p) => (fiyatOzetleriRef.current.get(p.data?.key ?? '')?.kirilim ? { backgroundColor: '#f5f5f5', color: '#666' } : undefined),
      },
      { headerName: 'Döviz Kuru', field: 'dovizKuru', width: 100, editable: true, minWidth: 80, cellDataType: 'numeric' },
      { headerName: 'Döviz Tutar', colId: 'dovizTutar', width: 110, minWidth: 90, sortable: false, filter: false, cellClass: '!text-right !font-medium',
        valueGetter: (p) => {
          const kod = (p.data?.dovizCinsi ?? '').trim()
          if (!kod || kod === 'TL' || kod === 'TRY') return ''
          const kur = parseSayi(p.data?.dovizKuru)
          const ozet = fiyatOzetleriRef.current.get(p.data?.key ?? '')
          if (ozet?.kirilim) {
            return parseSayi(ozet.dovizTutar) > 0 ? `${ozet.dovizTutar} ${kod}` : ''
          }
          const f = parseSayi(p.data?.dovizFiyat)
          const m = parseSayi(p.data?.miktar)
          if (f > 0 && m > 0) return `${(f * m).toFixed(2)} ${kod}`
          const tl = parseSayi(ozet?.tutar)
          return tl > 0 && kur > 0 ? `${(tl / kur).toFixed(2)} ${kod}` : ''
        },
      },
      { headerName: 'Fiyat (TL)', field: 'fiyat', colId: 'fiyatTl', width: 100, minWidth: 80, cellDataType: 'numeric',
        editable: (p) => !fiyatOzetleriRef.current.get(p.data?.key ?? '')?.kirilim,
        valueGetter: (p) => {
          const ozet = fiyatOzetleriRef.current.get(p.data?.key ?? '')
          return ozet?.kirilim ? ozet.fiyat : p.data?.fiyat ?? ''
        },
        valueSetter: (p) => {
          p.data.fiyat = String(p.newValue ?? '')
          return true
        },
        valueFormatter: (p) => formatFiyat4(p.value),
        cellStyle: (p) => (fiyatOzetleriRef.current.get(p.data?.key ?? '')?.kirilim ? { backgroundColor: '#f5f5f5', color: '#666' } : undefined),
      },
      { headerName: 'Miktar', field: 'miktar', width: 100, minWidth: 80, cellClass: '!text-right !font-medium', cellRenderer: (p: { data: ModelRow }) => (
        <span className="!text-[12px] !text-[#f57c00]">{p.data.miktar || ''}</span>
      )},
      { headerName: 'Tutar', colId: 'tutarHesap', width: 110, minWidth: 90, cellClass: '!text-right !font-medium',
        valueGetter: (p) => fiyatOzetleriRef.current.get(p.data?.key ?? '')?.tutar ?? '',
      },
    ],
    [dovizOptions, dovizKuruUygula],
  )

  /**
   * Renk / Beden gridinde Enter, düzenlemeyi kaydedip sıradaki düzenlenebilir hücreye geçer
   * (satır sonunda bir alt satırın ilk hücresi). Searchable/özel renderer kolonlar atlanır.
   */
  const renkBedenEnterIleri = useCallback((p: SuppressKeyboardEventParams<RenkBedenRow>) => {
    if (p.event.key !== 'Enter' || !p.editing) return false
    const rowIndex = p.node.rowIndex
    if (rowIndex == null) return false
    const kolonlar = p.api.getAllDisplayedColumns().filter((c) => c.isCellEditable(p.node))
    const idx = kolonlar.findIndex((c) => c.getColId() === p.column.getColId())
    if (idx === -1) return false
    let hedefSatir = rowIndex
    let hedefKolon = kolonlar[idx + 1]
    if (!hedefKolon) {
      hedefSatir = rowIndex + 1
      hedefKolon = kolonlar[0]
      if (hedefSatir >= p.api.getDisplayedRowCount() || !hedefKolon) return false
    }
    const colId = hedefKolon.getColId()
    p.api.stopEditing()
    // Değer kaydedilip state güncellendikten sonra odak taşınır.
    setTimeout(() => {
      const hedefNode = p.api.getDisplayedRowAtIndex(hedefSatir)
      if (hedefNode) p.api.setNodesSelected({ nodes: [hedefNode], newValue: true })
      p.api.setFocusedCell(hedefSatir, colId)
      p.api.startEditingCell({ rowIndex: hedefSatir, colKey: colId })
    }, 30)
    return true
  }, [])

  const renkBedenColDefs = useMemo<ColDef<RenkBedenRow>[]>(() => {
    const varyantCols: ColDef<RenkBedenRow>[] = kumasGruplari.map((g) => ({
      headerName: g.kumasGrup?.kod ?? `#${g.kumasGrupId}`,
      field: `renkler.${g.kumasGrupId}`,
      width: 220,
      minWidth: 180,
      sortable: false,
      filter: false,
      cellDataType: false,
      valueFormatter: (p: { data?: RenkBedenRow }) => p.data?.renkler?.[g.kumasGrupId]?.renkAd ?? '',
      cellClass: '!p-1 !font-medium',
      cellRenderer: (p: { data: RenkBedenRow }) => {
        const v = p.data.renkler[g.kumasGrupId] ?? { renkId: null, renkAd: '', renkHex: '', desenId: null }
        const tip = (g.kumasGrup as any)?.tip ?? 'renk'
        if (tip === 'desen') {
          return (
            <div className="!flex !items-center !gap-2 !h-full">
              <SearchableBaskiDesenSelect
                value={v.desenId ?? null}
                widthClass="!w-[170px]"
                adGoster={false}
                onChange={(id, rec) =>
                  updateRenkVaryant(p.data.key, g.kumasGrupId, {
                    ...v,
                    desenId: id,
                    renkId: null,
                    renkAd: rec ? `${rec.kod} - ${rec.ad}` : '',
                    renkHex: '',
                  })
                }
              />
            </div>
          )
        }
        return (
          <div className="!flex !items-center !gap-2 !h-full">
            <span
              className="!inline-block !w-3.5 !h-3.5 !rounded-sm !border !border-gray-300 !shrink-0"
              style={{ backgroundColor: v.renkHex || '#fff' }}
            />
            <SearchableRenkSelect
              tip={1}
              value={v.renkId}
              widthClass="!w-[150px]"
              onChange={(id, rec) =>
                updateRenkVaryant(p.data.key, g.kumasGrupId, {
                  ...v,
                  renkId: id,
                  desenId: null,
                  renkAd: rec ? `${rec.kod} - ${rec.ad}` : '',
                  renkHex: rec?.renk ?? '',
                })
              }
            />
          </div>
        )
      },
    }))

  const bedenCols: ColDef<RenkBedenRow>[] = modelBedenler.map((b) => ({
    headerName: b.beden.kod,
    ...BEDEN_HEADER,
    field: `miktarlar.${b.bedenId}`,
    width: 70,
    minWidth: 60,
    editable: true,
    cellDataType: 'numeric',
    valueGetter: (p) => p.data?.miktarlar?.[b.bedenId] ?? '',
    valueSetter: (p) => {
      p.data.miktarlar[b.bedenId] = String(p.newValue ?? '')
      return true
    },
  }))

    return [
      {
        headerName: '', field: 'key', width: 40, minWidth: 40, maxWidth: 40,
        resizable: false, sortable: false, filter: false, cellClass: '!p-0',
        cellRenderer: (p: { data: RenkBedenRow }) => (
          <div className="!flex !items-center !justify-center !h-full !w-full">
            <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => removeRenkBedenRow(p.data.key)} />
          </div>
        ),
      },
      ...varyantCols,
      { headerName: 'Set Grubu', field: 'setGrupKodu', width: 100, minWidth: 80, editable: true, cellClass: '!text-center !font-semibold',
        valueGetter: (p) => p.data?.setGrupKodu ?? '',
        valueSetter: (p) => {
          p.data.setGrupKodu = normSetGrupKodu(String(p.newValue ?? ''))
          return true
        },
      },
      { headerName: 'Set İçi Miktar', field: 'setIciMiktar', width: 90, minWidth: 80, editable: true, cellDataType: 'numeric',
        valueGetter: (p) => p.data?.setIciMiktar ?? '',
        valueSetter: (p) => {
          p.data.setIciMiktar = String(p.newValue ?? '')
          return true
        },
      },
      { headerName: 'Özel Kod', field: 'ozelKod', width: 100, editable: true },
      { headerName: 'Müşteri Order No', field: 'musteriOrderNo', width: 130, editable: true },
      { headerName: 'Part Order No', field: 'partOrderNo', width: 110, editable: true },
      { headerName: 'Açıklama', field: 'aciklama', width: 120, editable: true },
      { headerName: 'Kesim/Üretim', field: 'kesimUretim', width: 110, editable: true },
      { headerName: 'Lot', field: 'lot', width: 80, editable: true, cellDataType: 'numeric' },
      ...bedenCols,
      { headerName: 'Lot Toplamı', field: 'lotToplami', width: 100, editable: true, cellDataType: 'numeric' },
      { headerName: 'Toplam', field: 'toplam', width: 90, editable: true, cellDataType: 'numeric' },
      { headerName: 'Genel Toplam', field: 'genelToplam', width: 110, editable: true, cellDataType: 'numeric' },
    ]
  }, [kumasGruplari, modelBedenler])

const fiyatColDefs = useMemo<ColDef<RenkBedenRow>[]>(() => {
  const bedenFiyatCols: ColDef<RenkBedenRow>[] = modelBedenler.map((b) => ({
    headerName: b.beden.kod,
    ...BEDEN_HEADER,
    field: `fiyatlar.${b.bedenId}`,
    width: 90,
    minWidth: 70,
    editable: true,
    singleClickEdit: true,
    cellDataType: 'numeric',
    valueFormatter: (p) => formatFiyat4(p.value),
    valueGetter: (p) => p.data?.fiyatlar?.[b.bedenId] ?? '',
    valueSetter: (p) => {
      p.data.fiyatlar[b.bedenId] = String(p.newValue ?? '')
      return true
    },
  }))

  return [
    {
      headerName: 'Renk',
      field: 'key',
      width: 220,
      minWidth: 180,
      sortable: false,
      filter: false,
      cellClass: '!p-1 !font-medium',
      cellRenderer: (p: { data: RenkBedenRow }) => {
        const v = p.data.renkler[Object.keys(p.data.renkler)[0] as unknown as number] ?? { renkAd: '', renkHex: '' }
        return (
          <div className="!flex !items-center !gap-2 !h-full">
            <span
              className="!inline-block !w-3.5 !h-3.5 !rounded-sm !border !border-gray-300 !shrink-0"
              style={{ backgroundColor: v.renkHex || '#fff' }}
            />
            <span className="!text-[11px] !text-[#333]">{v.renkAd || 'Renk seçilmedi'}</span>
          </div>
        )
      },
    },
    ...bedenFiyatCols,
    {
      headerName: 'Set Grubu',
      colId: 'setGrupKoduGoster',
      width: 90,
      minWidth: 80,
      sortable: false,
      filter: false,
      valueGetter: (p) => normSetGrupKodu(p.data?.setGrupKodu),
      cellStyle: (p) => {
        const kod = normSetGrupKodu(p.data?.setGrupKodu)
        return kod ? { backgroundColor: '#eff6ff', color: '#1d4ed8', fontWeight: 600 } : undefined
      },
    },
    {
      headerName: 'Set Adedi',
      colId: 'setAdediGoster',
      width: 100,
      minWidth: 90,
      sortable: false,
      filter: false,
      valueGetter: (p) => {
        const kod = normSetGrupKodu(p.data?.setGrupKodu)
        if (!kod) return ''
        const grup = setGrupHesapRef.current.gruplar.find((g) => g.kod === kod)
        return grup ? formatSetAdedi(grup.setAdedi) : ''
      },
      cellRenderer: (p: { data?: RenkBedenRow; value?: string }) => {
        const kod = normSetGrupKodu(p.data?.setGrupKodu)
        if (!kod) return ''
        const grup = setGrupHesapRef.current.gruplar.find((g) => g.kod === kod)
        if (!grup) return ''
        return (
          <span className={grup.uyumsuz ? '!text-red-600 !font-semibold' : ''}>
            {formatSetAdedi(grup.setAdedi)}
            {grup.uyumsuz && <WarningOutlined className="!ml-1 !text-[10px]" />}
          </span>
        )
      },
    },
    {
      headerName: 'Set Payı (TL)',
      colId: 'setPayiTlGoster',
      width: 110,
      minWidth: 90,
      sortable: false,
      filter: false,
      cellClass: '!text-right !font-medium',
      valueGetter: (p) => {
        const anahtar = setGrupDagitimAnahtari(selectedModelKey ?? '', p.data?.key ?? '')
        const pay = setGrupHesapRef.current.dagitim.get(anahtar)
        return pay && pay.tutar > 0 ? pay.tutar.toFixed(2) : ''
      },
    },
    {
      headerName: 'Set Payı (Döviz)',
      colId: 'setPayiDovizGoster',
      width: 130,
      minWidth: 110,
      sortable: false,
      filter: false,
      cellClass: '!text-right !font-medium',
      valueGetter: (p) => {
        const anahtar = setGrupDagitimAnahtari(selectedModelKey ?? '', p.data?.key ?? '')
        const pay = setGrupHesapRef.current.dagitim.get(anahtar)
        if (!pay || pay.dovizTutar <= 0) return ''
        const tlMi = !pay.dovizCinsi || pay.dovizCinsi === 'TL' || pay.dovizCinsi === 'TRY'
        return tlMi ? '' : `${pay.dovizTutar.toFixed(2)} ${pay.dovizCinsi}`
      },
    },
  ]
}, [modelBedenler, selectedModelKey])

const renkBedenAciklamaColDefs = useMemo<ColDef<RenkBedenRow>[]>(() => {
  const bedenAciklamaCols: ColDef<RenkBedenRow>[] = modelBedenler.map((b) => ({
    headerName: b.beden.kod,
    ...BEDEN_HEADER,
    field: `aciklamalar.${b.bedenId}`,
    width: 90,
    minWidth: 70,
    editable: true,
    singleClickEdit: true,
    valueGetter: (p) => p.data?.aciklamalar?.[b.bedenId] ?? '',
    valueSetter: (p) => {
      p.data.aciklamalar[b.bedenId] = String(p.newValue ?? '')
      return true
    },
  }))

  return [
    {
      headerName: 'Renk',
      field: 'key',
      width: 220,
      minWidth: 180,
      sortable: false,
      filter: false,
      cellClass: '!p-1 !font-medium',
      cellRenderer: (p: { data: RenkBedenRow }) => {
        const v = p.data.renkler[Object.keys(p.data.renkler)[0] as unknown as number] ?? { renkAd: '', renkHex: '' }
        return (
          <div className="!flex !items-center !gap-2 !h-full">
            <span
              className="!inline-block !w-3.5 !h-3.5 !rounded-sm !border !border-gray-300 !shrink-0"
              style={{ backgroundColor: v.renkHex || '#fff' }}
            />
            <span className="!text-[11px] !text-[#333]">{v.renkAd || 'Renk seçilmedi'}</span>
          </div>
        )
      },
    },
    ...bedenAciklamaCols,
  ]
}, [modelBedenler])

const renkBedenBarkodColDefs = useMemo<ColDef<RenkBedenRow>[]>(() => {
  const bedenBarkodCols: ColDef<RenkBedenRow>[] = modelBedenler.map((b) => ({
    headerName: b.beden.kod,
    ...BEDEN_HEADER,
    field: `barkodlar.${b.bedenId}`,
    width: 90,
    minWidth: 70,
    editable: true,
    singleClickEdit: true,
    valueGetter: (p) => p.data?.barkodlar?.[b.bedenId] ?? '',
    valueSetter: (p) => {
      p.data.barkodlar[b.bedenId] = String(p.newValue ?? '')
      return true
    },
  }))

  return [
    {
      headerName: 'Renk',
      field: 'key',
      width: 220,
      minWidth: 180,
      sortable: false,
      filter: false,
      cellClass: '!p-1 !font-medium',
      cellRenderer: (p: { data: RenkBedenRow }) => {
        const v = p.data.renkler[Object.keys(p.data.renkler)[0] as unknown as number] ?? { renkAd: '', renkHex: '' }
        return (
          <div className="!flex !items-center !gap-2 !h-full">
            <span
              className="!inline-block !w-3.5 !h-3.5 !rounded-sm !border !border-gray-300 !shrink-0"
              style={{ backgroundColor: v.renkHex || '#fff' }}
            />
            <span className="!text-[11px] !text-[#333]">{v.renkAd || 'Renk seçilmedi'}</span>
          </div>
        )
      },
    },
    ...bedenBarkodCols,
  ]
}, [modelBedenler])

  const stickerColDefs = useMemo<ColDef<RenkBedenRow>[]>(() => {
    const bedenStickerCols: ColDef<RenkBedenRow>[] = modelBedenler.map((b) => ({
      headerName: b.beden.kod,
      ...BEDEN_HEADER,
      colId: `sticker.${b.bedenId}`,
      width: 90,
      minWidth: 70,
      sortable: false,
      filter: false,
      cellClass: '!p-1 !cursor-pointer',
      cellRenderer: (p: { data: RenkBedenRow }) => {
        const values = stickerData[p.data.key]?.[b.bedenId]
        const dolu = (values ?? []).filter((v) => v && v.trim() !== '').length
        return (
          <div className="!flex !items-center !justify-center !gap-1 !h-full">
            <span className={`!inline-block !w-2 !h-2 !rounded-full ${dolu > 0 ? '!bg-[#FF9933]' : '!bg-gray-200'}`} />
            <span className="!text-[11px] !text-gray-500">{dolu > 0 ? `${dolu}/10` : ''}</span>
          </div>
        )
      },
    }))

  return [
    {
      headerName: 'Renk',
      field: 'key',
      width: 220,
      minWidth: 180,
      sortable: false,
      filter: false,
      cellClass: '!p-1 !font-medium',
      cellRenderer: (p: { data: RenkBedenRow }) => {
        const v = p.data.renkler[Object.keys(p.data.renkler)[0] as unknown as number] ?? { renkAd: '', renkHex: '' }
        return (
          <div className="!flex !items-center !gap-2 !h-full">
            <span
              className="!inline-block !w-3.5 !h-3.5 !rounded-sm !border !border-gray-300 !shrink-0"
              style={{ backgroundColor: v.renkHex || '#fff' }}
            />
            <span className="!text-[11px] !text-[#333]">{v.renkAd || 'Renk seçilmedi'}</span>
          </div>
        )
      },
    },
    ...bedenStickerCols,
  ]
}, [modelBedenler, stickerData])

  const selectedModel = rows.find((r) => r.key === selectedModelKey) ?? null
  const fiyatBirimi = (() => {
    const kod = (selectedModel?.dovizCinsi ?? '').trim()
    return kod && kod !== 'TRY' ? kod : 'TL'
  })()

  const handleYeni = async () => {
    setYuklenenImza('')
    let defaultKesimFazlasi = ''
    try {
      const p = await parametreApi.get('siparis', 'kesimFazlasi')
      defaultKesimFazlasi = p?.deger ?? ''
    } catch {
      defaultKesimFazlasi = ''
    }
    setKayitliId(null)
    setDurum('bekliyor')
    setForm({ ...emptyData, kesimFazlasi: defaultKesimFazlasi, musteriTemsilcisi: kayitYapan })
    setRows([])
    setSetGrupFiyatlari({})
    setSetGrupDrawerOpen(false)
    setRenkBedenRows([])
    setRenkBedenCache({})
    setStickerData({})
    setStickerModal(null)
    setSelectedModelKey(null)
    setModelBedenler([])
    setKumasGruplari([])
    setAciklamaTip('genel')
    setAciklamalarMetin({})
    temizle()
  }

  const buildKalemler = (): SiparisKalem[] =>
    rows.map((row, i) => {
      const renkRows = renkBedenCache[row.key] ?? []
          const ozet = fiyatOzetleriRef.current.get(row.key) ?? fiyatOzeti(row, renkRows)
      return {
        malzemeId: row.malzemeId ?? null,
        aciklama: row.aciklama || null,
        ozelKod: row.ozelKod || null,
        musteriSiparisNo: row.musteriSiparisNo || null,
        dovizCinsi: row.dovizCinsi || null,
        dovizFiyati: numOrNull(ozet.kirilim ? ozet.dovizFiyat : row.dovizFiyat),
        dovizKuru: numOrNull(row.dovizKuru),
        fiyat: numOrNull(ozet.fiyat),
        miktar: numOrNull(row.miktar),
        tutar: numOrNull(ozet.tutar),
        sira: i,
        renkler: renkRows.map((r, ri): SiparisRenk => {
          const setKodu = normSetGrupKodu(r.setGrupKodu)
          const setIci = parseSayi(r.setIciMiktar)
          return {
            ozelKod: r.ozelKod || null,
            musteriOrderNo: r.musteriOrderNo || null,
            partOrderNo: r.partOrderNo || null,
            aciklama: r.aciklama || null,
            istemeTarihi: r.istemeTarih || null,
            fiyat: numOrNull(r.fiyat),
            kesimUretim: r.kesimUretim || null,
            lot: numOrNull(r.lot),
            lotToplami: numOrNull(r.lotToplami),
            toplam: numOrNull(r.toplam),
            genelToplam: numOrNull(r.genelToplam),
            setGrupKodu: setKodu || null,
            setIciMiktar: setKodu ? (setIci > 0 ? setIci : 1) : null,
            sira: ri,
            kumasGruplari: Object.entries(r.renkler).map(([gid, v]) => ({
              kumasGrupId: Number(gid),
              renkId: v.renkId ?? null,
              desenId: v.desenId ?? null,
            })),
            bedenler: Object.entries(r.miktarlar).map(([bedenIdStr, _m], bi) => {
              const bedenId = Number(bedenIdStr)
              return {
                bedenId,
                miktar: numOrNull(r.miktarlar[bedenId]),
                fiyat: numOrNull(r.fiyatlar[bedenId]),
                aciklama: r.aciklamalar[bedenId] || null,
                barkod: r.barkodlar[bedenId] || null,
                sira: bi,
                stickerler: (stickerData[r.key]?.[bedenId] ?? []).map((deger, si) => ({
                  sira: si + 1,
                  deger: deger || null,
                })),
              }
            }),
          }
        }),
      }
    })

  const buildSetGruplari = (): SiparisSetGrup[] =>
    setGrupHesap.gruplar.map((g, i) => ({
      kod: g.kod,
      dovizCinsi: g.fiyat.dovizCinsi || 'TL',
      dovizFiyati: numOrNull(g.fiyat.dovizFiyati),
      dovizKuru: g.tlMi ? 1 : numOrNull(g.fiyat.dovizKuru),
      fiyat: numOrNull(g.fiyat.fiyat),
      tutar: g.setTutar > 0 ? Number(g.setTutar.toFixed(2)) : null,
      sira: i,
    }))

  const kaydet = async (tedarikHesapla: boolean) => {
    setSaving(true)
    try {
      const payload = {
        numaratorId: form.numaratorId ?? undefined,
        siparisNo: form.siparisNo || undefined,
        ozelKod: form.ozelKod || null,
        musteriOrderNo: form.musteriOrderNo || null,
        tarih: form.tarih || new Date().toISOString().slice(0, 10),
        istemeTarihi: form.istemeTarih || null,
        mIstemeTarihi: form.mIstemeTarih || null,
        sertifika: form.sertifika || null,
        kesimFazlasi: form.kesimFazlasi || null,
        musteriTemsilcisi: form.musteriTemsilcisi || null,
        toplamTutar: numOrNull(form.toplamTutar),
        toplamDoviz: form.toplamDoviz || null,
        tamamlandi: tamamlandi,
        cariHesapId: form.cariHesapId ?? null,
        kalemler: buildKalemler(),
        setGruplari: buildSetGruplari(),
        aciklamalar: Object.entries(aciklamalarMetin)
          .map(([tip, metin]) => ({ tip, metin: metin.trim() ? metin : null }))
          .filter((a) => a.metin),
      }
      let savedId: number | null = null
      let savedSiparisNo = form.siparisNo || ''
      if (aktifId) {
        await siparisApi.update(aktifId, { ...payload, guncelleyen: kayitYapan || null })
        savedId = aktifId
        message.success('Sipariş güncellendi')
      } else {
        const created = await siparisApi.create({ ...payload, kayitYapan: kayitYapan || null })
        savedId = created.id
        savedSiparisNo = created?.siparisNo || savedSiparisNo
        setKayitliId(created.id)
        if (created?.siparisNo && created.siparisNo !== payload.siparisNo) {
          setForm((prev) => ({ ...prev, siparisNo: created.siparisNo }))
        }
        message.success(`Sipariş kaydedildi (${created.siparisNo})`)
      }
      if (savedId) {
        try {
          await barkodApi.uret(savedId)
        } catch {
          // barkod üretimi başarısız olsa bile sipariş kaydı tamamlandı
        }
      }
      if (tedarikHesapla && savedId) {
        message.loading({ content: 'Tedarik hesapları güncelleniyor...', key: 'tedarikHesap', duration: 0 })
        try {
          const sonuc = await tedarikApi.siparisHesapla(savedId)
          message.success({
            content: `Tedarik hesaplandı: ${sonuc.islenen} kalem (${sonuc.tipler.join(', ')})`,
            key: 'tedarikHesap',
          })
        } catch {
          message.error({ content: 'Tedarik hesapları güncellenemedi', key: 'tedarikHesap' })
        }
      }
      setYuklenenImza(siparisYapiImzasi(rows, renkBedenCache))
      temizle()
      return savedId ? { id: savedId, siparisNo: savedSiparisNo } : null
    } catch {
      message.error('Kayıt sırasında hata oluştu')
      return null
    } finally {
      setSaving(false)
    }
  }

  const handleKaydet = async () => {
    if (aktifId && yuklenenImza) {
      const simdi = siparisYapiImzasi(rows, renkBedenCache)
      if (simdi !== yuklenenImza) {
        try {
          const ozet = await tedarikApi.ozet(aktifId)
          if (ozet.satirSayisi > 0) {
            setTedarikOnayi(ozet)
            return
          }
        } catch {
          // ozet alinamazsa kaydi engelleme
        }
      }
    }
    await kaydet(false)
  }

  const handlePrevious = () => message.info('İlk kayıttasınız')
  const handleNext = () => message.info('Son kayıttasınız')

  const handleSil = async () => {
    if (!aktifId) {
      message.warning('Silinecek kayıt seçili değil')
      return
    }
    modal.confirm({
      title: 'Sipariş Sil',
      content: `"${form.siparisNo || aktifId}" numaralı siparişi silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`,
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await siparisApi.remove(aktifId)
          message.success('Sipariş silindi')
          handleYeni()
        } catch (err: unknown) {
          message.error('Silme sırasında hata oluştu: ' + ((err as Error)?.message ?? String(err)))
        }
      },
    })
  }

  const setGrupFiyatGuncelle = useCallback((kod: string, patch: Partial<SetGrupFiyat>) => {
    setSetGrupFiyatlari((prev) => ({
      ...prev,
      [kod]: { ...(prev[kod] ?? bosSetGrupFiyat(kod)), ...patch, kod },
    }))
  }, [])

  const handleSetGrupDovizChange = useCallback((kod: string, dovizCinsi: string) => {
    const tlMi = !dovizCinsi || dovizCinsi === 'TL' || dovizCinsi === 'TRY'
    if (tlMi) {
      setSetGrupFiyatlari((prev) => ({
        ...prev,
        [kod]: { ...(prev[kod] ?? bosSetGrupFiyat(kod)), kod, dovizCinsi, dovizFiyati: '', dovizKuru: '' },
      }))
      return
    }
    setSetGrupFiyatlari((prev) => ({
      ...prev,
      [kod]: { ...(prev[kod] ?? bosSetGrupFiyat(kod)), kod, dovizCinsi },
    }))
    void kurGetir(dovizCinsi, tarihRef.current).then((kur) => {
      if (kur == null) {
        message.warning(`${dovizCinsi} için kur bulunamadı`)
        return
      }
      setSetGrupFiyatlari((prev) => {
        const mevcut = prev[kod] ?? bosSetGrupFiyat(kod)
        if (mevcut.dovizCinsi !== dovizCinsi) return prev
        const dvz = parseSayi(mevcut.dovizFiyati)
        const fiyat = dvz > 0 ? formatFiyat4(dvz * kur) : mevcut.fiyat
        return { ...prev, [kod]: { ...mevcut, dovizKuru: String(kur), fiyat } }
      })
    })
  }, [kurGetir, message])

  const handleSetGrupDovizFiyatChange = (kod: string, deger: string) => {
    setSetGrupFiyatlari((prev) => {
      const mevcut = prev[kod] ?? bosSetGrupFiyat(kod)
      const dvz = parseSayi(deger)
      const kur = parseSayi(mevcut.dovizKuru)
      const fiyat = dvz > 0 && kur > 0 ? formatFiyat4(dvz * kur) : mevcut.fiyat
      return { ...prev, [kod]: { ...mevcut, kod, dovizFiyati: deger, fiyat } }
    })
  }

  const handleSetGrupKurChange = (kod: string, deger: string) => {
    setSetGrupFiyatlari((prev) => {
      const mevcut = prev[kod] ?? bosSetGrupFiyat(kod)
      const dvz = parseSayi(mevcut.dovizFiyati)
      const kur = parseSayi(deger)
      const fiyat = dvz > 0 && kur > 0 ? formatFiyat4(dvz * kur) : mevcut.fiyat
      return { ...prev, [kod]: { ...mevcut, kod, dovizKuru: deger, fiyat } }
    })
  }

  const handleCellValueChanged = (e: CellValueChangedEvent<ModelRow>) => {
    const field = e.colDef.field as keyof ModelRow
    if (!field) return
    setRows((prev) =>
      prev.map((row) => {
        if (row.key !== e.data.key) return row
        // Kırılım varsa birim fiyat kırılımdan türetilir; tek fiyat alanları ezilmez.
        const kirilim = fiyatOzetleri.get(row.key)?.kirilim === true
        const updated = { ...row, [field]: e.newValue ?? '' }
        if (!kirilim && (field === 'dovizFiyat' || field === 'dovizKuru') && updated.dovizFiyat && updated.dovizKuru) {
          const f = parseSayi(updated.dovizFiyat)
          const k = parseSayi(updated.dovizKuru)
          updated.fiyat = formatFiyat4(f * k)
        }
        if (field === 'fiyat') {
          updated.fiyat = formatFiyat4(updated.fiyat)
        }
        if (!kirilim) updated.tutar = hesaplaTutar(updated.fiyat, updated.miktar)
        return updated
      }),
    )
  }

  const hesaplaTutar = (fiyatTl: string, miktar: string): string => {
    const f = parseSayi(fiyatTl)
    const m = parseSayi(miktar)
    return f > 0 && m > 0 ? (f * m).toFixed(2) : ''
  }

  useEffect(() => {
    const herModel = new Map(rows.map((r) => [r.key, r]))
    for (const [modelKey, satirlar] of Object.entries(renkBedenCache)) {
      const model = herModel.get(modelKey)
      if (!model) continue
      let toplamAdet = 0
      for (const satir of satirlar) {
        for (const [, v] of Object.entries(satir.miktarlar)) {
          const n = parseSayi(v)
          if (Number.isFinite(n)) toplamAdet += n
        }
      }
      const miktar = toplamAdet > 0 ? String(toplamAdet) : ''
      const ozet = modelFiyatOzeti(model, satirlar, setGrupHesap.dagitim)
      const tutar = ozet.kirilim ? ozet.tutar : hesaplaTutar(model.fiyat, miktar)
      if (model.miktar !== miktar || model.tutar !== tutar) {
        herModel.set(modelKey, { ...model, miktar, tutar })
      }
    }
    const degisti = rows.some((r) => {
      const yeni = herModel.get(r.key)
      return yeni && (yeni.miktar !== r.miktar || yeni.tutar !== r.tutar)
    })
    if (degisti) {
      setRows(rows.map((r) => herModel.get(r.key) ?? r))
    }
  }, [renkBedenCache, setGrupHesap])

  useEffect(() => {
    if (!selectedModelKey) return
    let toplamAdet = 0
    for (const satir of renkBedenRows) {
      for (const [, v] of Object.entries(satir.miktarlar)) {
        const n = parseSayi(v)
        if (Number.isFinite(n)) toplamAdet += n
      }
    }
    const miktar = toplamAdet > 0 ? String(toplamAdet) : ''
    setRows((prev) => {
      const model = prev.find((r) => r.key === selectedModelKey)
      if (!model || model.miktar === miktar) return prev
      return prev.map((r) => (r.key === selectedModelKey ? { ...r, miktar } : r))
    })
    setRenkBedenCache((prev) => ({ ...prev, [selectedModelKey]: renkBedenRows }))
  }, [selectedModelKey, renkBedenRows])

  const fallbackGruplar = (satirlar: RenkBedenRow[]): ModelKumasGrup[] => {
    const ids = [...new Set(satirlar.flatMap((r) => Object.keys(r.renkler).map(Number)))].filter((n) => Number.isFinite(n))
    return ids.map((id) => {
      const ornek = satirlar.map((r) => r.renkler[id]).find((v) => v)
      const tip = ornek?.desenId ? 'desen' : 'renk'
      return { id: 0, malzemeId: 0, kumasGrupId: id, sira: 0, kumasGrup: { id, kod: `#${id}`, tip } }
    })
  }
  const fallbackBedenler = (satirlar: RenkBedenRow[]): ModelBeden[] => {
    const ids = [...new Set(satirlar.flatMap((r) => Object.keys(r.miktarlar).map(Number)))].filter((n) => Number.isFinite(n))
    return ids.map((id, i) => ({ id: 0, malzemeId: 0, bedenId: id, sira: i, beden: { id, kod: `#${id}`, sira: i } }))
  }
  const mergeRowsWithDefs = (satirlar: RenkBedenRow[], gruplar: ModelKumasGrup[], bedenler: ModelBeden[]) =>
    satirlar.map((r) => {
      const renkler = { ...r.renkler }
      for (const g of gruplar) {
        if (!renkler[g.kumasGrupId]) renkler[g.kumasGrupId] = { renkId: null, renkAd: '', renkHex: '', desenId: null }
      }
      const miktarlar = { ...r.miktarlar }
      const fiyatlar = { ...r.fiyatlar }
      const aciklamalar = { ...r.aciklamalar }
      const barkodlar = { ...r.barkodlar }
      for (const b of bedenler) {
        if (miktarlar[b.bedenId] === undefined) miktarlar[b.bedenId] = ''
        if (fiyatlar[b.bedenId] === undefined) fiyatlar[b.bedenId] = ''
        if (aciklamalar[b.bedenId] === undefined) aciklamalar[b.bedenId] = ''
        if (barkodlar[b.bedenId] === undefined) barkodlar[b.bedenId] = ''
      }
      return { ...r, renkler, miktarlar, fiyatlar, aciklamalar, barkodlar }
    })

  const handleModelSelect = async (row: ModelRow | null, rowsOverride?: Record<string, RenkBedenRow[]>) => {
    if (!row) {
      setSelectedModelKey(null)
      setRenkBedenRows([])
      setStickerModal(null)
      setModelBedenler([])
      setKumasGruplari([])
      lastLoadedRef.current = null
      return
    }
    if (
      row.key === selectedModelKey &&
      lastLoadedRef.current?.key === row.key &&
      lastLoadedRef.current?.malzemeId === row.malzemeId
    ) return
    setSelectedModelKey(row.key)
    setStickerModal(null)
    setModelBedenler([])
    setKumasGruplari([])
    const overrideRows = rowsOverride?.[row.key]
    const cachedRows = renkBedenCache[row.key]
    const initialRows = overrideRows?.length
      ? overrideRows
      : cachedRows?.length
        ? cachedRows
        : []
    // Satır değişince panel önceki modelin renk/beden satırlarını göstermemeli.
    setRenkBedenRows(initialRows)
    if (!row.malzemeId) {
      // Model bağlı değilse bile kayıtlı satırlardan kolon türet ki veri görünür kalsın.
      const finalBedenler = fallbackBedenler(initialRows)
      const finalGruplar = fallbackGruplar(initialRows)
      setModelBedenler(finalBedenler)
      setKumasGruplari(finalGruplar)
      if (!initialRows.length) {
        setRenkBedenRows([emptyRenkBedenRow(finalGruplar, finalBedenler)])
      } else {
        setRenkBedenRows(mergeRowsWithDefs(initialRows, finalGruplar, finalBedenler))
      }
      lastLoadedRef.current = { key: row.key, malzemeId: undefined }
      return
    }
    setLoading(true)
    try {
      const [bedenRes, grupRes] = await Promise.allSettled([
        modelBedenApi.getByMalzeme(row.malzemeId),
        modelKumasGrupApi.getByMalzeme(row.malzemeId),
      ])
      const bedenler = bedenRes.status === 'fulfilled' ? bedenRes.value : []
      const gruplar = grupRes.status === 'fulfilled' ? grupRes.value : []
      if (bedenRes.status === 'rejected' || grupRes.status === 'rejected') {
        message.warning('Model varyant/beden bilgileri yüklenemedi')
      }
      // Model tanımı boş/dönemediyse ya da kayıtlı satırlarda tanımda olmayan id'ler varsa
      // (tanım sonradan değişmiş olabilir) kolonları kayıp etmemek için fallback ile birleştir.
      const fbBedenler = fallbackBedenler(initialRows)
      const fbGruplar = fallbackGruplar(initialRows)
      const bedenIds = new Set(bedenler.map((b) => b.bedenId))
      const grupIds = new Set(gruplar.map((g) => g.kumasGrupId))
      const finalBedenler = [...bedenler, ...fbBedenler.filter((b) => !bedenIds.has(b.bedenId))]
      const finalGruplar = [...gruplar, ...fbGruplar.filter((g) => !grupIds.has(g.kumasGrupId))]
      setModelBedenler(finalBedenler)
      setKumasGruplari(finalGruplar)
      if (!initialRows.length) {
        setRenkBedenRows([emptyRenkBedenRow(finalGruplar, finalBedenler)])
      } else {
        setRenkBedenRows((prev) => mergeRowsWithDefs(prev.length ? prev : initialRows, finalGruplar, finalBedenler))
      }
      lastLoadedRef.current = { key: row.key, malzemeId: row.malzemeId }
    } finally {
      setLoading(false)
    }
  }

  const handleModelRowClick = (e: RowClickedEvent<ModelRow>) => {
    if (e.data) handleModelSelect(e.data)
  }

  const handleModelSelectionChanged = (e: { api: { getSelectedRows: () => ModelRow[] } }) => {
    const sel = e.api.getSelectedRows()
    // rowData yenilenince AG Grid seçimi sıfırlar ve boş selectionChanged fırlatır;
    // bu sırada yüklenmiş renk/beden satırlarını silmemek için boş seçimi yoksay.
    if (sel.length > 0) handleModelSelect(sel[0])
  }

 const updateRenkBedenRow = useCallback((key: string, patch: Partial<RenkBedenRow>) =>
 setRenkBedenRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r))),
 [])

 const updateRenkVaryant = useCallback((key: string, grupId: number, varyant: RenkBedenVaryant) =>
 setRenkBedenRows((prev) =>
   prev.map((r) => (r.key === key ? { ...r, renkler: { ...r.renkler, [grupId]: varyant } } : r)),
 ),
 [])

  const handleRenkBedenCellValueChanged = (e: CellValueChangedEvent<RenkBedenRow>) => {
    const field = e.colDef.field
    if (!field) return
    if (field === 'fiyat') {
      updateRenkBedenRow(e.data.key, { fiyat: formatFiyat4(e.value) })
      return
    }
    if (field === 'setGrupKodu') {
      updateRenkBedenRow(e.data.key, { setGrupKodu: normSetGrupKodu(String(e.value ?? '')) })
      return
    }
    if (field === 'setIciMiktar') {
      updateRenkBedenRow(e.data.key, { setIciMiktar: String(e.value ?? '') })
      return
    }
    if (!field.startsWith('miktarlar.')) return
    const bedenId = Number(field.split('.')[1])
    const row = e.data
    const miktarlar = { ...row.miktarlar, [bedenId]: String(e.value ?? '') }
    const toplam = modelBedenler.reduce((sum, b) => {
      const v = parseSayi(miktarlar[b.bedenId])
      return sum + (Number.isFinite(v) ? v : 0)
    }, 0)
    updateRenkBedenRow(row.key, { miktarlar, genelToplam: toplam > 0 ? String(toplam) : '' })
  }

  const handleFiyatCellValueChanged = (e: CellValueChangedEvent<RenkBedenRow>) => {
    const field = e.colDef.field
    if (!field || !field.startsWith('fiyatlar.')) return
    const bedenId = Number(field.split('.')[1])
    if (!Number.isFinite(bedenId)) return
    const formatted = formatFiyat4(e.value)
    setRenkBedenRows((prev) =>
      prev.map((r) =>
        r.key === e.data.key ? { ...r, fiyatlar: { ...r.fiyatlar, [bedenId]: formatted } } : r,
      ),
    )
  }

  const handleAciklamaCellValueChanged = (e: CellValueChangedEvent<RenkBedenRow>) => {
    const field = e.colDef.field
    if (!field || !field.startsWith('aciklamalar.')) return
    const bedenId = Number(field.split('.')[1])
    updateRenkBedenRow(e.data.key, { aciklamalar: { ...e.data.aciklamalar, [bedenId]: String(e.value ?? '') } })
  }

  const handleBarkodCellValueChanged = (e: CellValueChangedEvent<RenkBedenRow>) => {
    const field = e.colDef.field
    if (!field || !field.startsWith('barkodlar.')) return
    const bedenId = Number(field.split('.')[1])
    updateRenkBedenRow(e.data.key, { barkodlar: { ...e.data.barkodlar, [bedenId]: String(e.value ?? '') } })
  }

  const handleStickerCellDoubleClicked = (e: CellDoubleClickedEvent<RenkBedenRow>) => {
    const field = (e.colDef.field as string | undefined) ?? e.colDef.colId
    if (!field || !field.startsWith('sticker.') || !e.data) return
    const bedenId = Number(field.split('.')[1])
    setStickerModal({ rowKey: e.data.key, bedenId })
  }

  const handleStickerValueChange = (index: number, value: string) => {
    if (!stickerModal) return
    const { rowKey, bedenId } = stickerModal
    setStickerData((prev) => {
      const bedenler = { ...(prev[rowKey] ?? {}) }
      const values = [...(bedenler[bedenId] ?? Array<string>(STICKER_ADET).fill(''))]
      values[index] = value
      bedenler[bedenId] = values
      return { ...prev, [rowKey]: bedenler }
    })
  }

  const handleModeldenStickerAktar = async () => {
    if (!stickerModal) return
    if (!selectedModel?.malzemeId) {
      message.warning('Önce bir model seçin')
      return
    }
    const { rowKey, bedenId } = stickerModal
    const row = renkBedenRows.find((r) => r.key === rowKey)
    if (!row) {
      message.info('Renk satırı bulunamadı')
      return
    }
    try {
      const list = await modelRenkApi.getByMalzeme(selectedModel.malzemeId)
      const eslesen = list.find((k) =>
        k.kumasGruplari.length > 0 &&
        k.kumasGruplari.every((g) => {
          const v = row.renkler[g.kumasGrupId]
          if (!v) return false
          if (g.renkId != null) return v.renkId === g.renkId
          if (g.desenId != null) return v.desenId === g.desenId
          return false
        }),
      )
      const bedenKaydi = eslesen?.bedenler.find((b) => b.bedenId === bedenId)
      const sablon = Array<string>(STICKER_ADET).fill('')
      for (const s of bedenKaydi?.stickerler ?? []) {
        if (s.sira >= 1 && s.sira <= STICKER_ADET) sablon[s.sira - 1] = s.deger ?? ''
      }
      const doluVar = sablon.some((v) => v && v.trim() !== '')
      if (!doluVar) {
        message.info('Bu renk ve beden için modelde sticker bulunamadı')
        return
      }
      let aktarilan = 0
      setStickerData((prev) => {
        const bedenler = { ...(prev[rowKey] ?? {}) }
        const mevcut = [...(bedenler[bedenId] ?? Array<string>(STICKER_ADET).fill(''))]
        for (let i = 0; i < STICKER_ADET; i++) {
          const hedefBos = !mevcut[i] || mevcut[i].trim() === ''
          const kaynakDolu = sablon[i] && sablon[i].trim() !== ''
          if (hedefBos && kaynakDolu) {
            mevcut[i] = sablon[i]
            aktarilan++
          }
        }
        bedenler[bedenId] = mevcut
        return { ...prev, [rowKey]: bedenler }
      })
      if (aktarilan > 0) message.success(`${aktarilan} sticker değeri modelden aktarıldı`)
      else message.info('Aktarılacak boş alan yok (mevcut değerler korundu)')
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Sticker şablonu alınamadı')
    }
  }

  const modelRenkSatirOzet = (kayit: ModelRenkKayit) => {
    const parcalar = kumasGruplari.map((g) => {
      const eslesen = kayit.kumasGruplari.find((x) => x.kumasGrupId === g.kumasGrupId)
      let secim = 'Seçilmedi'
      if (eslesen?.renkId) secim = eslesen.renk ? `${eslesen.renk.kod} - ${eslesen.renk.ad}` : `#${eslesen.renkId}`
      else if (eslesen?.desenId) secim = eslesen.desen ? `${eslesen.desen.kod} - ${eslesen.desen.ad}` : `#${eslesen.desenId}`
      return `${g.kumasGrup?.kod ?? `#${g.kumasGrupId}`}: ${secim}`
    })
    return parcalar.length > 0 ? parcalar.join(' | ') : 'Renk seçimi yok'
  }

  const modelRenkModalAc = async () => {
    if (!selectedModel?.malzemeId) {
      message.warning('Önce model bağlı bir satır seçin')
      return
    }
    setModelRenkModalAcik(true)
    setModelRenkSecili({})
    setModelRenkYukleniyor(true)
    try {
      const list = await modelRenkApi.getByMalzeme(selectedModel.malzemeId)
      setModelRenkKayitlari(list)
      if (list.length === 0) message.info('Bu modelde kayıtlı renk satırı yok')
    } catch (err) {
      setModelRenkKayitlari([])
      message.error(err instanceof Error ? err.message : 'Model renkleri yüklenemedi')
    } finally {
      setModelRenkYukleniyor(false)
    }
  }

  const handleModelRenkAktar = () => {
    const secilenler = modelRenkKayitlari.filter((k) => modelRenkSecili[k.id])
    if (secilenler.length === 0) {
      message.warning('Aktarılacak renk satırı seçin')
      return
    }
    const yeniRows: RenkBedenRow[] = []
    const yeniSticker: Record<string, Record<number, string[]>> = {}
    for (const kayit of secilenler) {
      const row = emptyRenkBedenRow(kumasGruplari, modelBedenler)
      for (const g of kayit.kumasGruplari) {
        if (!kumasGruplari.some((x) => x.kumasGrupId === g.kumasGrupId)) continue
        if (g.desenId) {
          row.renkler[g.kumasGrupId] = {
            renkId: null,
            renkAd: g.desen ? `${g.desen.kod} - ${g.desen.ad}` : '',
            renkHex: '',
            desenId: g.desenId,
          }
        } else if (g.renkId) {
          row.renkler[g.kumasGrupId] = {
            renkId: g.renkId,
            renkAd: g.renk ? `${g.renk.kod} - ${g.renk.ad}` : '',
            renkHex: g.renk?.renk ?? '',
            desenId: null,
          }
        }
      }
      const bedenSticker: Record<number, string[]> = {}
      for (const b of kayit.bedenler) {
        if (!modelBedenler.some((x) => x.bedenId === b.bedenId)) continue
        if (b.aciklama) row.aciklamalar[b.bedenId] = b.aciklama
        if (b.barkod) row.barkodlar[b.bedenId] = b.barkod
        const values = Array<string>(STICKER_ADET).fill('')
        for (const st of b.stickerler) {
          if (st.sira >= 1 && st.sira <= STICKER_ADET) values[st.sira - 1] = st.deger ?? ''
        }
        bedenSticker[b.bedenId] = values
      }
      yeniRows.push(row)
      yeniSticker[row.key] = bedenSticker
    }
    setRenkBedenRows((prev) => [...prev, ...yeniRows])
    setStickerData((prev) => ({ ...prev, ...yeniSticker }))
    setModelRenkModalAcik(false)
    setModelRenkSecili({})
    message.success(`${yeniRows.length} model renk satırı aktarıldı`)
  }

  const removeRenkBedenRow = (key: string) =>
    setRenkBedenRows((prev) => prev.filter((r) => r.key !== key))

  const toolbarButtons = createToolbarButtons({
    onNew: handleYeni,
    onSave: handleKaydet,
    onPrevious: handlePrevious,
    onNext: handleNext,
    onDelete: handleSil,
    onReport: () => setRaporModalAcik(true),
  }, {
    save: { accent: kirli },
  })

  const tedarikMenuItems: MenuProps['items'] = [
    {
      key: 'tedarik',
      label: 'Tedarik İşlemleri',
      children: [
        { key: 'tedarik-kumas', label: 'Kumaş Tedarik' },
        { key: 'tedarik-iplik', label: 'İplik Tedarik' },
        { key: 'tedarik-aksesuar', label: 'Aksesuar Tedarik' },
      ],
    },
    { type: 'divider' },
    {
      key: 'onay-islemleri',
      label: 'Onaylama İşlemleri',
      icon: <CheckCircleOutlined />,
      children: [
        {
          key: 'siparis-durum:bekliyor',
          label: SIPARIS_DURUM_ETIKET.bekliyor,
          icon: <ClockCircleOutlined />,
          disabled: durum === 'bekliyor',
        },
        {
          key: 'siparis-durum:onaylandi',
          label: SIPARIS_DURUM_ETIKET.onaylandi,
          icon: <CheckCircleOutlined />,
          disabled: durum === 'onaylandi',
        },
        {
          key: 'siparis-durum:calisiyor',
          label: SIPARIS_DURUM_ETIKET.calisiyor,
          icon: <PlayCircleOutlined />,
          disabled: durum === 'calisiyor',
        },
        { type: 'divider' },
        {
          key: 'siparis-durum:iptal',
          label: SIPARIS_DURUM_ETIKET.iptal,
          icon: <StopOutlined />,
          danger: true,
          disabled: durum === 'iptal',
        },
      ],
    },
  ]

  const modelRenkMenuItems: MenuProps['items'] = [
    { key: 'model-renkleri', label: 'Model Renkleri', disabled: !selectedModel?.malzemeId },
  ]

  const renkBedenMenuItems: MenuProps['items'] = [
    ...(modelRenkMenuItems ?? []),
    { type: 'divider' },
    ...(tedarikMenuItems ?? []),
  ]

  const modelSatirMenuItems: MenuProps['items'] = [
    { key: 'model-karti', label: 'Model Kartı', disabled: !modelSagTikRow?.modelKod || !onModelKartAc },
    { type: 'divider' },
  ]

  const contextMenuItems: MenuProps['items'] = [
    ...(modelSagTikRow ? modelSatirMenuItems : []),
    ...(tedarikMenuItems ?? []),
  ]

  const handleTedarikMenuClick: MenuProps['onClick'] = async ({ key }) => {
    if (key === 'model-karti') {
      if (modelSagTikRow?.modelKod && onModelKartAc) onModelKartAc(modelSagTikRow.modelKod)
      return
    }
    if (key === 'model-renkleri') {
      await modelRenkModalAc()
      return
    }
    if (key.startsWith('siparis-durum:')) {
      let hedefId = aktifId
      if (!hedefId) {
        const kaydedilen = await kaydet(false)
        if (!kaydedilen) return
        hedefId = kaydedilen.id
      }
      const kod = key.slice('siparis-durum:'.length) as SiparisDurum
      try {
        await siparisApi.setDurum(hedefId, kod)
        setDurum(kod)
        message.success(`Sipariş durumu "${SIPARIS_DURUM_ETIKET[kod]}" olarak güncellendi`)
      } catch {
        message.error('Durum güncellenemedi')
      }
      return
    }
    if (!key.startsWith('tedarik-')) return
    const tip = key.replace('tedarik-', '') as 'kumas' | 'iplik' | 'aksesuar'
    if (!aktifId) {
      const kaydedilen = await kaydet(false)
      if (!kaydedilen) return
      onTedarik?.(tip, kaydedilen.id, kaydedilen.siparisNo)
      return
    }
    onTedarik?.(tip, aktifId, form.siparisNo || '')
  }

  return (
    <>
    <Dropdown
      menu={{ items: contextMenuItems, onClick: handleTedarikMenuClick }}
      trigger={['contextMenu']}
      onOpenChange={(open) => { if (!open) setModelSagTikRow(null) }}
    >
    <div
      className="!h-full !flex !flex-col"
      onContextMenuCapture={(e) => {
        const hedef = e.target as HTMLElement | null
        const satirEl = hedef?.closest?.('.model-bilgileri-grid .ag-row')
        const rowId = satirEl?.getAttribute('row-id') ?? null
        setModelSagTikRow(rowId ? rows.find((r) => r.key === rowId) ?? null : null)
      }}
    >
      <div className="!bg-white !border !border-gray-200 !rounded-sm !flex-1 !flex !flex-col !overflow-hidden">
        <CardToolbar buttons={toolbarButtons} />
        <Spin
          spinning={loading}
          classNames={{
            root: "!flex-1 !flex !flex-col !min-h-0 [&_.ant-spin-nested-loading]:!flex-1 [&_.ant-spin-nested-loading]:!flex [&_.ant-spin-nested-loading]:!flex-col [&_.ant-spin-nested-loading]:!min-h-0 [&_.ant-spin-container]:!flex-1 [&_.ant-spin-container]:!flex [&_.ant-spin-container]:!flex-col [&_.ant-spin-container]:!min-h-0",
          }}
        >
          {/* Üst tab grubu – Genel / Detay, içeriği kadar yer kaplar */}
          <Tabs
            defaultActiveKey="genel"
            size="small"
            tabBarGutter={2}
            className="!min-h-0 !px-3 !pt-2 [&_.ant-tabs-nav]:!mb-[2px] [&_.ant-tabs-nav]:!border-b [&_.ant-tabs-nav]:!border-gray-200 [&_.ant-tabs-nav]:!flex-shrink-0 [&_.ant-tabs-content-holder]:!min-h-0 [&_.ant-tabs-content-holder]:!overflow-y-auto [&_.ant-tabs-tab]:!text-[11px] [&_.ant-tabs-tab]:!px-2 [&_.ant-tabs-tab]:!py-1 [&_.ant-tabs-tab]:!bg-[#E0E0E0] [&_.ant-tabs-tab]:!border [&_.ant-tabs-tab]:!border-gray-200 [&_.ant-tabs-tab]:!text-[#333] [&_.ant-tabs-tab-active]:!bg-white [&_.ant-tabs-tab-active]:!border-t-2 [&_.ant-tabs-tab-active]:!border-t-[#FF9933] [&_.ant-tabs-tab-active]:!text-[#FF9933] [&_.ant-tabs-ink-bar]:!hidden"
            items={[
              {
                key: 'genel',
                label: 'Genel',
                children: (
                  <div className="!w-full">
                    <div className="!border !border-gray-200 !rounded-sm !p-2">
                      <div className="!flex !items-center !gap-2">
                        <label className="!text-[10px] !font-semibold !uppercase !w-28 !text-right !shrink-0">Numaratör</label>
                        <Select
                          size="small"
                          placeholder="Seçiniz"
                          value={form.numaratorId ?? undefined}
                          onChange={handleNumaratorChange}
                          className="!w-32 !text-[11px]"
                          options={numaratorOptions}
                        />
                        <Input
                          size="small"
                          value={form.siparisNo}
                          readOnly
                          className="!w-32 !text-[11px] !font-semibold !text-red-600 !bg-gray-50"
                        />
                        <label className="!text-[10px] !font-semibold !uppercase !text-right !shrink-0 !whitespace-nowrap">Müşteri Order No</label>
                        <Input
                          size="small"
                          value={form.musteriOrderNo}
                          onChange={(e) => setForm((prev) => ({ ...prev, musteriOrderNo: e.target.value }))}
                          className="!w-32 !text-[11px]"
                        />
                      </div>
                      <div className="!h-[2px]" />
                      <div className="!flex !items-center !gap-2">
                        <label className="!text-[10px] !font-semibold !uppercase !w-28 !text-right !shrink-0">Tarih</label>
                        <DatePicker
                          size="small"
                          value={form.tarih ? dayjs(form.tarih) : dayjs()}
                          onChange={(d) => setForm((prev) => ({ ...prev, tarih: d ? d.format('YYYY-MM-DD') : '' }))}
                          className="!w-32 !text-[11px]"
                          format="DD.MM.YYYY"
                        />
                      </div>
                      <div className="!h-[2px]" />
                      <div className="!flex !items-center !gap-2">
                        <label className="!text-[10px] !font-semibold !uppercase !w-28 !text-right !shrink-0">Müşteri</label>
                        <SearchableCariSelect
                          value={form.cariKod}
                          onChange={handleCariChange}
                          widthClass="!w-32"
                        />
                      </div>
                      <div className="!h-[2px]" />
                      <div className="!flex !items-center !gap-2">
                        <label className="!text-[10px] !font-semibold !uppercase !w-28 !text-right !shrink-0 !whitespace-nowrap">Sertifika</label>
                        <Select
                          size="small"
                          allowClear
                          placeholder="Seçiniz"
                          value={form.sertifika || undefined}
                          onChange={(v) => setForm((prev) => ({ ...prev, sertifika: v ?? '' }))}
                          className="!w-32 !text-[11px]"
                          options={sertifikaSecenekleri}
                        />
                      </div>
                      <div className="!h-[2px]" />
                      <div className="!flex !items-center !gap-2">
                        <label className="!text-[10px] !font-semibold !uppercase !w-28 !text-right !shrink-0">İsteme</label>
                        <DatePicker
                          size="small"
                          value={form.istemeTarih ? dayjs(form.istemeTarih) : dayjs()}
                          onChange={(d) => setForm((prev) => ({ ...prev, istemeTarih: d ? d.format('YYYY-MM-DD') : '' }))}
                          className="!w-32 !text-[11px]"
                          format="DD.MM.YYYY"
                        />
                        <label className="!text-[10px] !font-semibold !uppercase !w-12 !text-left !shrink-0">M.İsteme</label>
                        <DatePicker
                          size="small"
                          value={form.mIstemeTarih ? dayjs(form.mIstemeTarih) : dayjs()}
                          onChange={(d) => setForm((prev) => ({ ...prev, mIstemeTarih: d ? d.format('YYYY-MM-DD') : '' }))}
                          className="!w-32 !text-[11px]"
                          format="DD.MM.YYYY"
                        />
                        <label className="!text-[10px] !font-semibold !uppercase !text-left !shrink-0 !whitespace-nowrap">Toplam Tutar</label>
                        <Input
                          size="small"
                          value={toplamTutarGosterim}
                          readOnly
                          title={toplamTutarGosterim}
                          className="!w-52 !text-[11px] !font-semibold !text-red-600 !bg-gray-50"
                        />
                      </div>
                    </div>

                    <div className="!mt-[2px]">
                      <div className="!border !border-gray-200 !rounded-sm !p-2">
                        <div className="!flex !items-center !justify-between !mb-2">
                          <div className="!flex !items-center !gap-2 !min-w-0 !flex-wrap">
                            <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide">Model Bilgileri</div>
                            {(modelBedenler.length > 0 || kumasGruplari.length > 0) && (
                              <div className="!flex !items-center !gap-2 !flex-wrap">
                                {kumasGruplari.length > 0 && (
                                  <>
                                    <span className="!text-[10px] !font-semibold !uppercase !text-[#333]">Varyant Grupları:</span>
                                    <span className="!text-[11px] !text-gray-500">{kumasGruplari.map((g) => g.kumasGrup?.kod ?? `#${g.kumasGrupId}`).join(' / ')}</span>
                                    <span className="!text-gray-300">|</span>
                                  </>
                                )}
                                {modelBedenler.length > 0 && (
                                  <>
                                    <span className="!text-[10px] !font-semibold !uppercase !text-[#333]">Bedenler:</span>
                                    <span className="!text-[11px] !text-gray-500">{modelBedenler.map((b) => b.beden.kod).join(' / ')}</span>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                          <div className="!flex !items-center !gap-1">
                            <Button
                              size="small"
                              onClick={() => setSetGrupDrawerOpen(true)}
                              disabled={setGrupHesap.gruplar.length === 0}
                              icon={setGrupHesap.gruplar.some((g) => g.uyumsuz) ? <WarningOutlined /> : undefined}
                              className="!text-[11px] !text-[#1d4ed8] !border-[#bfdbfe]"
                            >
                              Set Grupları{setGrupHesap.gruplar.length > 0 ? ` (${setGrupHesap.gruplar.length})` : ''}
                            </Button>
                            <Button
                              size="small"
                              onClick={() =>
                                setRows((prev) => [
                                  ...prev,
                                  emptyRow(Date.now().toString()),
                                ])
                              }
                              className="!text-[11px]"
                            >
                              + Satır Ekle
                            </Button>
                          </div>
                        </div>
                        <DataGrid
                          rowData={rows}
                          columnDefs={modelColumns}
                          domLayout="normal"
                          enableColumnChooser={false}
                          enableExcelExport={false}
                          height={140}
                          rowHeight={27}
                          wrapperClassName="!flex-shrink-0 model-bilgileri-grid"
                          onCellValueChanged={handleCellValueChanged}
                          rowSelection="single"
                          suppressCellFocus={false}
                          getRowId={(params) => params.data.key}
                          onSelectionChanged={handleModelSelectionChanged}
                          onRowClicked={handleModelRowClick}
                        />
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                key: 'detay',
                label: 'Detay',
                children: (
                  <div className="!w-full">
                    <div className="!border !border-gray-200 !rounded-sm !p-2">
                      <div className="!flex !items-center !gap-2">
                        <label className="!text-[10px] !font-semibold !uppercase !w-40 !text-right !shrink-0 !whitespace-nowrap">Kesim / Üretim Fazlası</label>
                        <Input
                          size="small"
                          value={form.kesimFazlasi}
                          onChange={(e) => setForm((prev) => ({ ...prev, kesimFazlasi: e.target.value }))}
                          className="!w-32 !text-[11px]"
                        />
                      </div>
                      <div className="!h-[2px]" />
                       <div className="!flex !items-center !gap-2">
                         <label className="!text-[10px] !font-semibold !uppercase !w-40 !text-right !shrink-0 !whitespace-nowrap">Müşteri Temsilcisi</label>
                         <Input
                           size="small"
                           value={form.musteriTemsilcisi}
                           readOnly
                           className="!w-48 !text-[11px] !bg-gray-50"
                         />
                       </div>
                       <div className="!h-[2px]" />
                        <div className="!flex !items-center !gap-2">
                          <label className="!text-[10px] !font-semibold !uppercase !w-40 !text-right !shrink-0 !whitespace-nowrap">Onay Durumu</label>
                          <Tag color={SIPARIS_DURUM_RENK[durum]} className="!text-[10px] !m-0">
                            {SIPARIS_DURUM_ETIKET[durum]}
                          </Tag>
                        </div>
                        <div className="!h-[2px]" />
                        <div className="!flex !items-center !gap-2">
                          <label className="!text-[10px] !font-semibold !uppercase !w-40 !text-right !shrink-0 !whitespace-nowrap">Tamamlandı</label>
                          <Switch size="small" checked={tamamlandi} onChange={setTamamlandi} className="!text-[11px]" />
                        </div>
                        <div className="!h-[2px]" />
                        <div className="!flex !items-center !gap-2">
                          <label className="!text-[10px] !font-semibold !uppercase !w-40 !text-right !shrink-0 !whitespace-nowrap">Özel Kod</label>
                          <Input
                            size="small"
                            value={form.ozelKod}
                            onChange={(e) => setForm((prev) => ({ ...prev, ozelKod: e.target.value }))}
                            className="!w-32 !text-[11px]"
                          />
                        </div>
                     </div>
                  </div>
                ),
              },
              {
                key: 'aciklama',
                label: 'Açıklama',
                children: (
                  <div className="!w-full">
                    <div className="!border !border-gray-200 !rounded-sm !p-2">
                      <div className="!flex !items-center !gap-2">
                        <label className="!text-[10px] !font-semibold !uppercase !w-28 !text-right !shrink-0 !whitespace-nowrap">Açıklama Türü</label>
                        <Select
                          size="small"
                          value={aciklamaTip}
                          onChange={setAciklamaTip}
                          className="!w-40 !text-[11px]"
                          options={aciklamaTipleri}
                        />
                      </div>
                      <div className="!h-2" />
                      <Input.TextArea
                        rows={4}
                        value={aciklamalarMetin[aciklamaTip] ?? ''}
                        onChange={(e) => {
                          const metin = e.target.value
                          setAciklamalarMetin((prev) => ({ ...prev, [aciklamaTip]: metin }))
                        }}
                        className="!text-[11px]"
                      />
                    </div>
                  </div>
                ),
              },
            ]}
          />

          {/* Alt tab grubu – bağımsız, kalan alanı kaplar */}
          <div className="!px-3 !pt-2 !flex-1 !flex !flex-col !min-h-[200px]">
            <Tabs
              activeKey={altTab}
              onChange={(k) => setAltTab(k as AltTabKey)}
              size="small"
              tabBarGutter={2}
              className="!flex-shrink-0 [&_.ant-tabs-nav]:!mb-[2px] [&_.ant-tabs-nav]:!border-b [&_.ant-tabs-nav]:!border-gray-200 [&_.ant-tabs-nav]:!flex-shrink-0 [&_.ant-tabs-tab]:!text-[11px] [&_.ant-tabs-tab]:!px-2 [&_.ant-tabs-tab]:!py-1 [&_.ant-tabs-tab]:!bg-[#E0E0E0] [&_.ant-tabs-tab]:!border [&_.ant-tabs-tab]:!border-gray-200 [&_.ant-tabs-tab]:!text-[#333] [&_.ant-tabs-tab-active]:!bg-white [&_.ant-tabs-tab-active]:!border-t-2 [&_.ant-tabs-tab-active]:!border-t-[#FF9933] [&_.ant-tabs-tab-active]:!text-[#FF9933] [&_.ant-tabs-ink-bar]:!hidden"
              items={[
                { key: 'renkBeden', label: 'Renk / Beden Detayları' },
                { key: 'fiyat', label: 'Fiyat' },
                { key: 'renkBedenAciklama', label: 'Renk / Beden Açıklamaları' },
                { key: 'renkBedenBarkod', label: 'Renk / Beden Barkod' },
                { key: 'sticker', label: 'Sticker Detayları' },
              ]}
            />
            <div className="!flex-1 !min-h-0 !flex !flex-col">
              {altTab === 'renkBeden' && (
                <div className="!h-full !min-w-0 !flex !flex-col !gap-[2px]">
                  <div className="!flex-1 !min-h-0 !min-w-0 !border !border-gray-200 !rounded-sm !p-2 !flex !flex-col">
                    <div className="!flex !items-center !justify-between !mb-2 !flex-shrink-0">
                      <span className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide">Renk / Beden Detayları</span>
                      <Button
                        size="small"
                        onClick={() => {
                          if (!selectedModel) {
                            message.warning('Önce üst tablodaki Model Bilgileri gridinden bir model satırı seçin')
                            return
                          }
                          setRenkBedenRows((prev) => [...prev, emptyRenkBedenRow(kumasGruplari, modelBedenler)])
                        }}
                        className="!text-[11px]"
                      >
                        + Renk Ekle
                      </Button>
                    </div>
                    {selectedModel ? (
                      <Dropdown
                        menu={{ items: renkBedenMenuItems, onClick: handleTedarikMenuClick }}
                        trigger={['contextMenu']}
                      >
                        <div
                          className="!flex-1 !min-h-0 !flex !flex-col"
                          onContextMenu={(e) => e.stopPropagation()}
                        >
                          <DataGrid
                            rowData={renkBedenRows}
                            getRowId={(p) => p.data.key}
                            columnDefs={renkBedenColDefs}
                            defaultColDef={{ suppressKeyboardEvent: renkBedenEnterIleri }}
                            rowSelection="single"
                            suppressCellFocus={false}
                            domLayout="normal"
                            enableColumnChooser={false}
                            enableExcelExport={false}
                            wrapperClassName="!flex-1 !min-h-0"
                            onCellValueChanged={handleRenkBedenCellValueChanged}
                          />
                        </div>
                      </Dropdown>
                    ) : (
                      <div className="!h-full !flex !items-center !justify-center !text-[11px] !text-gray-400">
                        Model seçilmedi — üst tablodaki Model Bilgileri gridinden bir satır seçin
                      </div>
                    )}
                  </div>
                </div>
              )}
              {altTab === 'fiyat' && (
                <div className="!h-full !min-w-0 !flex !flex-col !gap-[2px]">
                  <div className="!flex-1 !min-h-0 !min-w-0 !border !border-gray-200 !rounded-sm !p-2 !flex !flex-col">
                    <div className="!flex !items-center !justify-between !mb-2 !flex-shrink-0">
                      <span className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide">Fiyat ({fiyatBirimi})</span>
                      <span className="!text-[10px] !text-gray-400">
                        Fiyatlar {fiyatBirimi} birimindedir; satır fiyatı miktara göre ağırlıklı ortalamadır, TL tutar kurdan çevrilir
                      </span>
                    </div>
                    {selectedModel ? (
                      <DataGrid
                        rowData={renkBedenRows}
                        getRowId={(p) => p.data.key}
                        columnDefs={fiyatColDefs}
                        domLayout="normal"
                        enableColumnChooser={false}
                        enableExcelExport={false}
                        wrapperClassName="!flex-1 !min-h-0"
                        onCellValueChanged={handleFiyatCellValueChanged}
                      />
                    ) : (
                      <div className="!h-full !flex !items-center !justify-center !text-[11px] !text-gray-400">
                        Model seçilmedi — üst tablodaki Model Bilgileri gridinden bir satır seçin
                      </div>
                    )}
                  </div>
                </div>
              )}
              {altTab === 'renkBedenAciklama' && (
                <div className="!h-full !min-w-0 !flex !flex-col !gap-[2px]">
                  <div className="!flex-1 !min-h-0 !min-w-0 !border !border-gray-200 !rounded-sm !p-2 !flex !flex-col">
                    <div className="!flex !items-center !justify-between !mb-2 !flex-shrink-0">
                      <span className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide">Renk / Beden Açıklamaları</span>
                    </div>
                    {selectedModel ? (
                      <DataGrid
                        rowData={renkBedenRows}
                        getRowId={(p) => p.data.key}
                        columnDefs={renkBedenAciklamaColDefs}
                        domLayout="normal"
                        enableColumnChooser={false}
                        enableExcelExport={false}
                        wrapperClassName="!flex-1 !min-h-0"
                        onCellValueChanged={handleAciklamaCellValueChanged}
                      />
                    ) : (
                      <div className="!h-full !flex !items-center !justify-center !text-[11px] !text-gray-400">
                        Model seçilmedi — üst tablodaki Model Bilgileri gridinden bir satır seçin
                      </div>
                    )}
                  </div>
                </div>
              )}
              {altTab === 'renkBedenBarkod' && (
                <div className="!h-full !min-w-0 !flex !flex-col !gap-[2px]">
                  <div className="!flex-1 !min-h-0 !min-w-0 !border !border-gray-200 !rounded-sm !p-2 !flex !flex-col">
                    <div className="!flex !items-center !justify-between !mb-2 !flex-shrink-0">
                      <span className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide">Renk / Beden Barkod</span>
                    </div>
                    {selectedModel ? (
                      <DataGrid
                        rowData={renkBedenRows}
                        getRowId={(p) => p.data.key}
                        columnDefs={renkBedenBarkodColDefs}
                        domLayout="normal"
                        enableColumnChooser={false}
                        enableExcelExport={false}
                        wrapperClassName="!flex-1 !min-h-0"
                        onCellValueChanged={handleBarkodCellValueChanged}
                      />
                    ) : (
                      <div className="!h-full !flex !items-center !justify-center !text-[11px] !text-gray-400">
                        Model seçilmedi — üst tablodaki Model Bilgileri gridinden bir satır seçin
                      </div>
                    )}
                  </div>
                </div>
              )}
              {altTab === 'sticker' && (
                <div className="!h-full !min-w-0 !flex !flex-col !gap-[2px]">
                  <div className="!flex-1 !min-h-0 !min-w-0 !border !border-gray-200 !rounded-sm !p-2 !flex !flex-col">
                    <div className="!flex !items-center !justify-between !mb-2 !flex-shrink-0">
                      <span className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide">Sticker Detayları</span>
                      <span className="!text-[10px] !text-gray-400">Hücreye çift tıklayarak sticker değerlerini girin</span>
                    </div>
                    {selectedModel ? (
                      <DataGrid
                        rowData={renkBedenRows}
                        getRowId={(p) => p.data.key}
                        columnDefs={stickerColDefs}
                        domLayout="normal"
                        enableColumnChooser={false}
                        enableExcelExport={false}
                        wrapperClassName="!flex-1 !min-h-0"
                        onCellDoubleClicked={handleStickerCellDoubleClicked}
                      />
                    ) : (
                      <div className="!h-full !flex !items-center !justify-center !text-[11px] !text-gray-400">
                        Model seçilmedi — üst tablodaki Model Bilgileri gridinden bir satır seçin
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </Spin>
        {stickerModal && <StickerModalComponent
          open={!!stickerModal}
          modal={stickerModal}
          renkBedenRows={renkBedenRows}
          modelBedenler={modelBedenler}
          stickerData={stickerData}
          onValueChange={handleStickerValueChange}
          onClose={() => setStickerModal(null)}
          onModeldenAktar={handleModeldenStickerAktar}
        />}
        <Modal
          title={<span className="!text-[11px] !font-semibold">Model Renkleri — {selectedModel?.modelKod || ''}</span>}
          open={modelRenkModalAcik}
          onCancel={() => { setModelRenkModalAcik(false); setModelRenkSecili({}) }}
          width={760}
          footer={[
            <Button key="iptal" size="small" onClick={() => { setModelRenkModalAcik(false); setModelRenkSecili({}) }} className="!text-[11px]">İptal</Button>,
            <Button
              key="ekle"
              size="small"
              type="primary"
              onClick={handleModelRenkAktar}
              disabled={modelRenkKayitlari.length === 0 || Object.values(modelRenkSecili).every((v) => !v)}
              className="!text-[11px]"
            >
              Seçilenleri Ekle
            </Button>,
          ]}
        >
          <div className="!flex !flex-col !gap-2 !py-2">
            <div className="!text-[10px] !text-gray-500">
              Seçilen satırlar siparişe renk/barkod/açıklama/sticker bilgileriyle eklenir; adet ve fiyatları burada girebilirsiniz.
            </div>
            <Spin spinning={modelRenkYukleniyor}>
              {modelRenkKayitlari.length === 0 ? (
                <div className="!text-[11px] !text-gray-400 !py-4">Modelde kayıtlı renk satırı yok</div>
              ) : (
                <>
                  <div className="!flex !items-center !justify-between !gap-2 !pb-1 !border-b !border-gray-200">
                    <Checkbox
                      checked={modelRenkKayitlari.every((k) => modelRenkSecili[k.id])}
                      indeterminate={modelRenkKayitlari.some((k) => modelRenkSecili[k.id]) && !modelRenkKayitlari.every((k) => modelRenkSecili[k.id])}
                      onChange={(e) => {
                        const next: Record<number, boolean> = {}
                        for (const k of modelRenkKayitlari) next[k.id] = e.target.checked
                        setModelRenkSecili(next)
                      }}
                    >
                      <span className="!text-[11px] !text-[#333]">Tümünü seç</span>
                    </Checkbox>
                    <span className="!text-[10px] !text-gray-400">{modelRenkKayitlari.length} satır</span>
                  </div>
                  <div className="!flex !flex-col !max-h-[55vh] !overflow-y-auto">
                    {modelRenkKayitlari.map((k, i) => {
                      const doluSticker = k.bedenler.reduce((sum, b) => sum + b.stickerler.filter((st) => st.deger && st.deger.trim() !== '').length, 0)
                      const barkodSayisi = k.bedenler.filter((b) => b.barkod && b.barkod.trim() !== '').length
                      return (
                        <label
                          key={k.id}
                          className="!flex !items-start !gap-2 !py-1.5 !border-b !border-gray-100 !cursor-pointer hover:!bg-gray-50"
                        >
                          <Checkbox
                            checked={!!modelRenkSecili[k.id]}
                            onChange={(e) => setModelRenkSecili((prev) => ({ ...prev, [k.id]: e.target.checked }))}
                          />
                          <span className="!flex-1 !min-w-0">
                            <span className="!block !text-[11px] !font-semibold !text-[#333]">
                              {i + 1}. {modelRenkSatirOzet(k)}
                            </span>
                            <span className="!block !text-[10px] !text-gray-500">
                              Barkod: {barkodSayisi} beden · Sticker: {doluSticker} değer
                            </span>
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </>
              )}
            </Spin>
          </div>
        </Modal>
        <RaporSecimModal
          open={raporModalAcik}
          ekranAdi="siparis-girisi"
          parametreler={aktifId ? { id: aktifId } : undefined}
          onCancel={() => setRaporModalAcik(false)}
        />
        <Drawer
          open={setGrupDrawerOpen}
          onClose={() => setSetGrupDrawerOpen(false)}
          title={<span className="!text-[12px] !font-bold !text-[#1d4ed8] !uppercase !tracking-wide">Set Grupları</span>}
          placement="right"
          size="min(760px, 95vw)"
          styles={{ body: { padding: 12, overflow: 'auto' } }}
        >
          {setGrupHesap.gruplar.length === 0 ? (
            <div className="!text-[12px] !text-gray-500">
              Henüz set grubu yok. Renk / Beden Detayları sekmesinde satırlara Set Grubu kodu girin.
            </div>
          ) : (
                          <div className="!border !border-[#bfdbfe] !rounded-sm !overflow-hidden">
                            <div className="!flex !items-center !justify-between !bg-[#eff6ff] !px-2 !py-1">
                              <span className="!text-[10px] !font-bold !text-[#1d4ed8] !uppercase !tracking-wide">Set Grupları</span>
                              <span className="!text-[10px] !text-[#1d4ed8]">Set adedi = renk toplamı / set içi miktar · en küçük adet esas alınır</span>
                            </div>
                            <div className="!overflow-x-auto">
                              <table className="!w-full !text-[11px] !border-collapse">
                                <thead className="!bg-[#f8fbff] !text-[#1d4ed8]">
                                  <tr>
                                    <th className="!text-left !px-2 !py-1 !font-semibold !w-20">Set Grubu</th>
                                    <th className="!text-left !px-2 !py-1 !font-semibold">Renkler</th>
                                    <th className="!text-right !px-2 !py-1 !font-semibold !w-24">Set Adedi</th>
                                    <th className="!text-left !px-2 !py-1 !font-semibold !w-24">Döviz</th>
                                    <th className="!text-right !px-2 !py-1 !font-semibold !w-24">Döviz Fiyatı</th>
                                    <th className="!text-right !px-2 !py-1 !font-semibold !w-24">Kur</th>
                                    <th className="!text-right !px-2 !py-1 !font-semibold !w-28">TL Fiyat</th>
                                    <th className="!text-right !px-2 !py-1 !font-semibold !w-28">Set Tutarı (TL)</th>
                                    <th className="!text-right !px-2 !py-1 !font-semibold !w-28">Döviz Tutarı</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {setGrupHesap.gruplar.map((g) => (
                                    <tr key={g.kod} className={`!border-t !border-[#dbeafe] ${g.uyumsuz ? '!bg-[#fef2f2]' : ''}`}>
                                      <td className="!px-2 !py-1 !align-top">
                                        <Tag color="blue" className="!m-0 !text-[11px] !font-bold">{g.kod}</Tag>
                                      </td>
                                      <td className="!px-2 !py-1 !align-top">
                                        {g.satirlar.map((st) => (
                                          <div key={`${st.modelKey}|${st.renkKey}`} className="!flex !items-center !gap-1 !leading-5">
                                            <span className="!text-[#333]">{st.etiket}</span>
                                            <span className="!text-gray-500">
                                              {formatSetAdedi(st.miktar)} / {formatSetAdedi(st.setIciMiktar)} = {formatSetAdedi(st.satirSetAdedi)} set
                                            </span>
                                          </div>
                                        ))}
                                        {g.uyumsuz && (
                                          <div className="!mt-1 !flex !items-center !gap-1 !text-[10px] !font-semibold !text-red-600">
                                            <WarningOutlined />
                                            Satır set adetleri uyuşmuyor; en küçük adet ({formatSetAdedi(g.setAdedi)}) esas alınır.
                                          </div>
                                        )}
                                      </td>
                                      <td className="!px-2 !py-1 !align-top !text-right !font-semibold !whitespace-nowrap">
                                        <span className={g.uyumsuz ? '!text-red-600' : '!text-[#1d4ed8]'}>{formatSetAdedi(g.setAdedi)}</span>
                                      </td>
                                      <td className="!px-2 !py-1 !align-top">
                                        <Select
                                          size="small"
                                          value={g.fiyat.dovizCinsi || 'TL'}
                                          onChange={(val) => handleSetGrupDovizChange(g.kod, val)}
                                          className="!w-20 !text-[11px]"
                                          options={dovizOptions}
                                        />
                                      </td>
                                      <td className="!px-2 !py-1 !align-top">
                                        <Input
                                          size="small"
                                          value={g.fiyat.dovizFiyati}
                                          disabled={g.tlMi}
                                          onChange={(e) => handleSetGrupDovizFiyatChange(g.kod, e.target.value)}
                                          className="!w-24 !text-[11px] !text-right"
                                        />
                                      </td>
                                      <td className="!px-2 !py-1 !align-top">
                                        <Input
                                          size="small"
                                          value={g.tlMi ? '1' : g.fiyat.dovizKuru}
                                          disabled={g.tlMi}
                                          onChange={(e) => handleSetGrupKurChange(g.kod, e.target.value)}
                                          className="!w-24 !text-[11px] !text-right"
                                        />
                                      </td>
                                      <td className="!px-2 !py-1 !align-top">
                                        <Input
                                          size="small"
                                          value={g.fiyat.fiyat}
                                          onChange={(e) => setGrupFiyatGuncelle(g.kod, { fiyat: e.target.value })}
                                          className="!w-28 !text-[11px] !text-right"
                                        />
                                      </td>
                                      <td className="!px-2 !py-1 !align-top !text-right !font-semibold !text-red-600 !whitespace-nowrap">
                                        {g.setTutar > 0 ? g.setTutar.toFixed(2) : ''}
                                      </td>
                                      <td className="!px-2 !py-1 !align-top !text-right !font-medium !whitespace-nowrap">
                                        {!g.tlMi && g.dovizTutar > 0 ? `${g.dovizTutar.toFixed(2)} ${g.dovizCinsi}` : ''}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
          )}
        </Drawer>
      </div>
    </div>
    </Dropdown>

    <Modal
      open={!!tedarikOnayi}
      onCancel={() => setTedarikOnayi(null)}
      title={
        <span className="!text-[13px] !font-semibold !flex !items-center !gap-2">
          <WarningOutlined style={{ color: '#d97706' }} />
          Tedarik hesabı güncellensin mi?
        </span>
      }
      width={520}
      footer={[
        <Button key="vazgec" size="small" onClick={() => setTedarikOnayi(null)} className="!text-[11px]">
          Vazgeç
        </Button>,
        <Button
          key="sadece"
          size="small"
          onClick={() => {
            setTedarikOnayi(null)
            kaydet(false)
          }}
          className="!text-[11px]"
        >
          Sadece Kaydet
        </Button>,
        <Button
          key="hesapla"
          size="small"
          type="primary"
          onClick={() => {
            setTedarikOnayi(null)
            kaydet(true)
          }}
          className="!text-[11px]"
          style={{ backgroundColor: '#f57c00' }}
        >
          Kaydet ve Hesapla
        </Button>,
      ]}
    >
      {tedarikOnayi && (
        <div className="!text-[12px] !leading-relaxed !text-[#374151]">
          <p className="!mb-2">
            Bu siparişte <b>{tedarikOnayi.satirSayisi} tedarik satırı</b> (
            {tedarikOnayi.tipler.map((t) => TIP_ADI[t.tip] ?? t.tip).join(' / ')}) hesaplanmış durumda.
            Miktar, renk veya beden değişikliği yaptınız — kaydedersen bu miktarlar güncel olmaktan çıkar.
          </p>
          <div className="!rounded-sm !border !border-[#fcd34d] !bg-[#fffbeb] !px-3 !py-2 !text-[#92400e]">
            <b>Kaydet ve Hesapla</b> ile siparişi kaydedip tedarik hesaplarını güncel sipariş
            bilgilerine göre yeniden hesaplayabilirsiniz.
            {tedarikOnayi.bayatSatirSayisi > 0 && (
              <span>
                {' '}
                (Şu an zaten {tedarikOnayi.bayatSatirSayisi} satır bayat.)
              </span>
            )}
          </div>
        </div>
      )}
    </Modal>
    </>
  )
}

interface StickerModalComponentProps {
  open: boolean
  modal: StickerModalState
  renkBedenRows: RenkBedenRow[]
  modelBedenler: ModelBeden[]
  stickerData: Record<string, Record<number, string[]>>
  onValueChange: (index: number, value: string) => void
  onClose: () => void
  onModeldenAktar: () => void
}

function StickerModalComponent({
  open,
  modal,
  renkBedenRows,
  modelBedenler,
  stickerData,
  onValueChange,
  onClose,
  onModeldenAktar,
}: StickerModalComponentProps) {
  const row = renkBedenRows.find((r) => r.key === modal.rowKey)
  const v = row?.renkler[Object.keys(row.renkler)[0] as unknown as number]
  const beden = modelBedenler.find((b) => b.bedenId === modal.bedenId)
  const values = stickerData[modal.rowKey]?.[modal.bedenId] ?? Array<string>(STICKER_ADET).fill('')
  const [lastEdited, setLastEdited] = useState(0)

  const handleTumuneUygula = () => {
    const deger = values[lastEdited] ?? ''
    for (let i = 0; i < STICKER_ADET; i++) {
      if (i !== lastEdited) onValueChange(i, deger)
    }
  }

  return (
    <Modal
      open={open}
      title={`Sticker Detayları — ${v?.renkAd || 'Renk seçilmedi'} / ${beden?.beden.kod ?? ''}`}
      onCancel={onClose}
      footer={[
        <Button key="modelden" size="small" onClick={onModeldenAktar} className="!text-[11px]">
          Modelden Aktar
        </Button>,
        <Button key="tumu" size="small" onClick={handleTumuneUygula} className="!text-[11px]">
          Tümüne Uygula
        </Button>,
        <Button key="vazgec" size="small" onClick={onClose} className="!text-[11px]">
          Vazgeç
        </Button>,
        <Button key="tamam" size="small" type="primary" onClick={onClose} className="!text-[11px]">
          Tamam
        </Button>,
      ]}
      width={480}
    >
      <div className="!flex !flex-col !gap-2 !max-h-[60vh] !overflow-auto">
        {Array.from({ length: STICKER_ADET }, (_, i) => (
          <div key={i} className="!flex !items-center !gap-3">
            <span className="!w-24 !text-[11px] !font-semibold !text-[#333] !shrink-0">Sticker-{i + 1}</span>
            <Input
              size="small"
              value={values[i] ?? ''}
              onChange={(e) => {
                setLastEdited(i)
                onValueChange(i, e.target.value)
              }}
              className="!text-[11px]"
              placeholder={`Sticker-${i + 1} değeri`}
            />
          </div>
        ))}
      </div>
    </Modal>


  )
}