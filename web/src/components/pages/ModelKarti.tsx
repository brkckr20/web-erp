'use client'

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { Tabs, Input, Select, Modal, App, Spin, Button, Switch, Row, Col, Popover, Checkbox, Space, Dropdown } from 'antd'
import type { MenuProps } from 'antd'
import { AgGridReact } from 'ag-grid-react'
import { ModuleRegistry, AllCommunityModule, themeQuartz } from 'ag-grid-community'
import type { ColDef, GridApi } from 'ag-grid-community'
import { PlusOutlined, DeleteOutlined, UploadOutlined, DownloadOutlined, SettingOutlined, UpOutlined, DownOutlined, CopyOutlined, HolderOutlined } from '@ant-design/icons'
import CardToolbar, { createToolbarButtons } from '@/components/shared/CardToolbar'
import RaporSecimModal from '@/components/shared/RaporSecimModal'
import SearchableMarkaSelect from '@/components/shared/SearchableMarkaSelect'
import SearchableMalzemeSelect from '@/components/shared/SearchableMalzemeSelect'
import SearchableGrupSelect from '@/components/shared/SearchableGrupSelect'
import SearchableCariSelect from '@/components/shared/SearchableCariSelect'
import SearchableKullaniciSelect from '@/components/shared/SearchableKullaniciSelect'
import SearchableGtipSelect from '@/components/shared/SearchableGtipSelect'
import SearchableBedenSelect from '@/components/shared/SearchableBedenSelect'
import { extractApiMessage } from '@/lib/error-message'
import SearchableKumasGrupSelect from '@/components/shared/SearchableKumasGrupSelect'
import SearchableIslemMultiSelect from '@/components/shared/SearchableIslemMultiSelect'
import SearchableSuslemeSelect from '@/components/shared/SearchableSuslemeSelect'
import SearchableRotaSelect from '@/components/shared/SearchableRotaSelect'
import RichTextEditor from '@/components/shared/RichTextEditor'
import { malzemeApi } from '@/lib/malzeme-api'
import { type Renk } from '@/lib/renk-api'
import SearchableRenkSelect, { fetchRenkList } from '@/components/shared/SearchableRenkSelect'
import SearchableBaskiDesenSelect from '@/components/shared/SearchableBaskiDesenSelect'
import type { Malzeme } from '@/lib/malzeme-api'
import { modelReceteApi } from '@/lib/model-recete-api'
import type { ModelRecete, ReceteKalem, ReceteOlcu } from '@/lib/model-recete-api'
import { modelBedenApi } from '@/lib/model-beden-api'
import type { ModelBeden } from '@/lib/model-beden-api'
import { modelRenkApi, type ModelRenkKayit } from '@/lib/model-renk-api'
import { bedenApi, type Beden } from '@/lib/beden-api'
import { modelKumasGrupApi, type ModelKumasGrup } from '@/lib/model-kumas-grup-api'
import { kumasGrupApi } from '@/lib/kumas-grup-api'
import { gtipApi } from '@/lib/gtip-api'
import { malzemeEkApi } from '@/lib/malzeme-ek-api'
import type { MalzemeEk } from '@/lib/malzeme-ek-api'
import { siparisApi, type SiparisModelOzet } from '@/lib/siparis-api'
import { useAuth } from '@/context/AuthContext'
import { agGridLocaleTR } from '@/lib/ag-grid-locale'
import { kolonSecimiApi, type KolonKaydi } from '@/lib/kolon-secimi-api'
import { applyKolonDurumu } from '@/lib/kolon-durumu'
import { useKirli } from '@/lib/kirli'

ModuleRegistry.registerModules([AllCommunityModule])

interface ModelKartiProps {
  isNew?: boolean
  kod?: string
  onOpenSiparis?: (id: number, siparisNo: string) => void
  onKopyalandi?: (kod: string) => void
  onKirliChange?: (kirli: boolean) => void
}

/** Kolon durumu saklanan grid'ler (reçete alt tabloları). */
type KolonGrid = 'kumas' | 'iplik' | 'aksesuar' | 'nakis'

const tabClass =
  '!px-3 !pt-2 !flex-1 !flex !flex-col !min-h-0 ' +
  '[&_.ant-tabs-body-holder]:!flex [&_.ant-tabs-body-holder]:!flex-col [&_.ant-tabs-body-holder]:!flex-1 [&_.ant-tabs-body-holder]:!min-h-0 ' +
  '[&_.ant-tabs-body]:!flex-1 [&_.ant-tabs-body]:!min-h-0 [&_.ant-tabs-content]:!h-full [&_.ant-tabs-content]:!min-h-0 ' +
  '[&_.ant-tabs-nav]:!mb-2 [&_.ant-tabs-nav]:!border-b [&_.ant-tabs-nav]:!border-gray-200 [&_.ant-tabs-nav]:!flex-shrink-0 ' +
  '[&_.ant-tabs-tab]:!text-[11px] [&_.ant-tabs-tab]:!px-2 [&_.ant-tabs-tab]:!py-1 [&_.ant-tabs-tab]:!bg-[#E0E0E0] [&_.ant-tabs-tab]:!border [&_.ant-tabs-tab]:!border-gray-200 [&_.ant-tabs-tab]:!text-[#333] ' +
  '[&_.ant-tabs-tab-active]:!bg-white [&_.ant-tabs-tab-active]:!border-t-2 [&_.ant-tabs-tab-active]:!border-t-[#FF9933] [&_.ant-tabs-tab-active]:!text-[#FF9933] ' +
  '[&_.ant-tabs-ink-bar]:!hidden'

const innerTabClass =
  '!flex-1 !flex !flex-col !min-h-0 ' +
  '[&_.ant-tabs-body-holder]:!flex [&_.ant-tabs-body-holder]:!flex-col [&_.ant-tabs-body-holder]:!flex-1 [&_.ant-tabs-body-holder]:!min-h-0 ' +
  '[&_.ant-tabs-body]:!flex-1 [&_.ant-tabs-body]:!min-h-0 [&_.ant-tabs-content]:!h-full [&_.ant-tabs-content]:!min-h-0 ' +
  '[&_.ant-tabs-nav]:!mb-0 [&_.ant-tabs-nav]:!border-b [&_.ant-tabs-nav]:!border-gray-200 [&_.ant-tabs-nav]:!flex-shrink-0 ' +
  '[&_.ant-tabs-tab]:!text-[11px] [&_.ant-tabs-tab]:!px-2 [&_.ant-tabs-tab]:!py-1 [&_.ant-tabs-tab]:!bg-[#E0E0E0] [&_.ant-tabs-tab]:!border [&_.ant-tabs-tab]:!border-gray-200 [&_.ant-tabs-tab]:!text-[#333] ' +
  '[&_.ant-tabs-tab-active]:!bg-white [&_.ant-tabs-tab-active]:!border-t-2 [&_.ant-tabs-tab-active]:!border-t-[#FF9933] [&_.ant-tabs-tab-active]:!text-[#FF9933] ' +
  '[&_.ant-tabs-ink-bar]:!hidden'

const MODEL_BEDEN_HEADER = {
  headerStyle: { backgroundColor: '#FFF4E0' },
  headerClass: '[&_.ag-header-cell-text]:!text-[#9A5B00]',
}

const antGridTheme = themeQuartz.withParams({
  fontFamily: 'inherit',
  fontSize: 12,
  foregroundColor: '#333',
  headerFontSize: 12,
  headerFontWeight: 600,
  headerTextColor: '#6b7280',
  headerBackgroundColor: '#f9fafb',
  borderColor: '#f0f0f0',
  rowBorder: { style: 'solid', width: 1, color: '#f0f0f0' },
  columnBorder: false,
  rowHoverColor: '#fafafa',
  backgroundColor: '#ffffff',
  cellHorizontalPadding: 8,
  wrapperBorder: { style: 'solid', width: 1, color: '#f0f0f0' },
  wrapperBorderRadius: 2,
  rangeSelectionBorderColor: 'transparent',
})

function tarihMetni(t: string | Date | null | undefined): string {
  if (!t) return ''
  const d = new Date(t)
  if (isNaN(d.getTime())) return ''
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`
}

interface KumasRow {
  key: string
  backendId?: number
  malzemeId?: number
  kumasKodu: string
  kumasAdi: string
  aciklama: string
  islem: string
  variant1: string
  variant2: string
  suslemeSecimi: string
  bedenSecimi: string
  kesilecek: string
  anaKumas: string
  tedarikHesaplanmayacak: string
  kullanimYeriKodlari: string[]
  renkIds: number[]
  renkAdlar: string[]
}

interface IplikRow {
  key: string
  backendId?: number
  malzemeId?: number
  iplikKodu: string
  iplikAdi: string
  aciklama: string
  variant1: string
  islem: string
  bedenSecimi: string
  kullanimYeriKodlari: string[]
  renkIds: number[]
  renkAdlar: string[]
}

interface AksesuarRow {
  key: string
  backendId?: number
  malzemeId?: number
  aksesuarKodu: string
  aksesuarAdi: string
  aciklama: string
  variant1: string
  islem: string
  bedenSecimi: string
  miktarBolen: string
  malzemeOzellik: string
  kullanimYeriKodlari: string[]
  renkIds: number[]
  renkAdlar: string[]
}

interface NakisRow {
  key: string
  backendId?: number
  malzemeId?: number
  suslemeId?: number
  suslemeKodu: string
  suslemeAdi: string
  aciklama: string
  islem: string
  variant1: string
  kullanimYeriKodlari: string[]
  renkIds: number[]
  renkAdlar: string[]
}

interface ModelRenkSecim {
  renkId: number | null
  renkAd: string
  renkHex: string
  desenId: number | null
}

interface ModelRenkSatir {
  key: string
  renkler: Record<number, ModelRenkSecim>
  aciklamalar: Record<number, string>
  barkodlar: Record<number, string>
  stickerler: Record<number, string[]>
}

const MODEL_STICKER_ADET = 10
const bosModelSticker = () => Array<string>(MODEL_STICKER_ADET).fill('')

function modelRenkKaydiniSatiraCevir(r: ModelRenkKayit): ModelRenkSatir {
  const renkler: Record<number, ModelRenkSecim> = {}
  for (const g of r.kumasGruplari ?? []) {
    if (g.desenId) {
      renkler[g.kumasGrupId] = {
        renkId: null,
        renkAd: g.desen ? `${g.desen.kod} - ${g.desen.ad}` : '',
        renkHex: g.desen?.renk ?? '',
        desenId: g.desenId,
      }
    } else {
      renkler[g.kumasGrupId] = {
        renkId: g.renkId ?? null,
        renkAd: g.renk ? `${g.renk.kod} - ${g.renk.ad}` : '',
        renkHex: g.renk?.renk ?? '',
        desenId: null,
      }
    }
  }
  const aciklamalar: Record<number, string> = {}
  const barkodlar: Record<number, string> = {}
  const stickerler: Record<number, string[]> = {}
  for (const b of r.bedenler ?? []) {
    aciklamalar[b.bedenId] = b.aciklama ?? ''
    barkodlar[b.bedenId] = b.barkod ?? ''
    const values = bosModelSticker()
    for (const st of b.stickerler ?? []) {
      if (st.sira >= 1 && st.sira <= MODEL_STICKER_ADET) values[st.sira - 1] = st.deger ?? ''
    }
    stickerler[b.bedenId] = values
  }
  return { key: `model-renk-${r.id}`, renkler, aciklamalar, barkodlar, stickerler }
}

function createEmptyKumasKalem(): KumasRow {
  return {
    key: Math.random().toString(36).slice(2),
    kumasKodu: '',
    kumasAdi: '',
    aciklama: '',
    islem: '',
    variant1: '',
    variant2: '',
    suslemeSecimi: '',
    bedenSecimi: '',
    kesilecek: 'false',
    anaKumas: '',
    tedarikHesaplanmayacak: '',
    kullanimYeriKodlari: [],
    renkIds: [],
    renkAdlar: [],
  }
}

function receteKalemBosMu(k: ReceteKalem): boolean {
  const metinVar = [
    k.aciklama, k.islem, k.variant1, k.variant2, k.suslemeSecimi,
    k.malzemeOzellik, k.anaKumas, k.dovizCinsi,
  ].some((v) => !!(v ?? '').trim())
  return (
    !k.malzemeId &&
    !k.suslemeId &&
    k.birimFiyat == null &&
    !metinVar &&
    !k.kesilecek &&
    !k.tedarikHesaplanmayacak &&
    !k.miktarBolen &&
    (k.renkSecimleri?.length ?? 0) === 0 &&
    (k.kullanimYerleri?.length ?? 0) === 0 &&
    (k.olculer?.length ?? 0) === 0
  )
}

export default function ModelKarti({ isNew, kod, onOpenSiparis, onKopyalandi, onKirliChange }: ModelKartiProps) {
  const { message, modal } = App.useApp()
  const { kullanici } = useAuth()
  const kayitYapan = kullanici ? `${kullanici.kod} - ${kullanici.ad}` : null
  const [model, setModel] = useState<Malzeme | null>(null)
  const [recete, setRecete] = useState<ModelRecete | null>(null)
  const [bedenler, setBedenler] = useState<ModelBeden[]>([])
  const [modelRenkleri, setModelRenkleri] = useState<ModelRenkSatir[]>([])
  const [modelRenkAltTab, setModelRenkAltTab] = useState<'renkler' | 'barkod' | 'aciklama' | 'sticker'>('renkler')
  const [modelRenkStickerModal, setModelRenkStickerModal] = useState<{ rowKey: string; bedenId: number } | null>(null)
  const [modelRenkStickerLastEdited, setModelRenkStickerLastEdited] = useState(0)
  const [dragBedenId, setDragBedenId] = useState<number | null>(null)
  const [dragOverBedenId, setDragOverBedenId] = useState<number | null>(null)
  const [kumasGruplari, setKumasGruplari] = useState<ModelKumasGrup[]>([])
  const [dragKumasGrupId, setDragKumasGrupId] = useState<number | null>(null)
  const [dragOverKumasGrupId, setDragOverKumasGrupId] = useState<number | null>(null)
  const [kumasKalemler, setKumasKalemler] = useState<KumasRow[]>([])
  const [iplikKalemler, setIplikKalemler] = useState<IplikRow[]>([])
  const [aksesuarKalemler, setAksesuarKalemler] = useState<AksesuarRow[]>([])
  const [nakisKalemler, setNakisKalemler] = useState<NakisRow[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const kumasGridApiRef = useRef<GridApi | null>(null)
  const iplikGridApiRef = useRef<GridApi | null>(null)
  const aksesuarGridApiRef = useRef<GridApi | null>(null)
  const nakisGridApiRef = useRef<GridApi | null>(null)
  const [bedenModalVisible, setBedenModalVisible] = useState(false)
  const [bedenModalRowKey, setBedenModalRowKey] = useState<string | null>(null)
  const [bedenModalValues, setBedenModalValues] = useState<Record<number, string>>({})
  const [bedenModalFor, setBedenModalFor] = useState<'kumas' | 'iplik' | 'aksesuar'>('kumas')
  const [renkModalVisible, setRenkModalVisible] = useState(false)
  const [renkModalRowKey, setRenkModalRowKey] = useState<string | null>(null)
  const [renkModalTip, setRenkModalTip] = useState<'kumas' | 'iplik' | 'aksesuar' | 'nakis'>('kumas')
  const [renkModalSecili, setRenkModalSecili] = useState<number[]>([])
  const [renkModalOptions, setRenkModalOptions] = useState<Renk[]>([])
  const [renkModalLoading, setRenkModalLoading] = useState(false)
  const [renkModalArama, setRenkModalArama] = useState('')
  const [gtipAd, setGtipAd] = useState<string | null>(null)
  const [dosyalar, setDosyalar] = useState<File[]>([])
  const [ekList, setEkList] = useState<MalzemeEk[]>([])
  const [orderRows, setOrderRows] = useState<SiparisModelOzet[]>([])
  const [orderLoading, setOrderLoading] = useState(false)
  const [selectedDosya, setSelectedDosya] = useState<{ type: 'pending'; file: File } | { type: 'existing'; ek: MalzemeEk } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [raporModalAcik, setRaporModalAcik] = useState(false)
  const [kopyaModalAcik, setKopyaModalAcik] = useState(false)
  const [kopyaKod, setKopyaKod] = useState('')
  const [kopyaAd, setKopyaAd] = useState('')
  const [kopyaLoading, setKopyaLoading] = useState(false)
  const [stickerSablon, setStickerSablon] = useState<Record<number, string[]>>({})
  const [stickerModalBedenId, setStickerModalBedenId] = useState<number | null>(null)
  const [stickerSablonKaydediyor, setStickerSablonKaydediyor] = useState(false)
  // Reçete alt satır değişiklikleri Kaydet ile yazılır (beden seçimi modalı hariç).
  const [kalemKirli, setKalemKirli] = useState(false)
  const { kirli: formKirli, temizle: temizleForm } = useKirli([
    model,
    dosyalar,
    bedenler,
    kumasGruplari,
    modelRenkleri,
    recete,
  ], loading)
  const temizle = useCallback(() => {
    setKalemKirli(false)
    temizleForm()
  }, [temizleForm])
  const kirli = formKirli || kalemKirli
  useEffect(() => { onKirliChange?.(kirli) }, [kirli, onKirliChange])

  const handleDosyaSec = () => fileInputRef.current?.click()

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      const newFiles = Array.from(files)
      setDosyalar((prev) => [...prev, ...newFiles])
      setSelectedDosya({ type: 'pending', file: newFiles[0] })
    }
    e.target.value = ''
  }

  const removePendingDosya = (index: number) => {
    setDosyalar((prev) => prev.filter((_, i) => i !== index))
    setSelectedDosya((prev) => {
      if (prev?.type === 'pending') {
        const remaining = dosyalar.filter((_, i) => i !== index)
        return remaining.length > 0 ? { type: 'pending', file: remaining[0] } : null
      }
      return prev
    })
  }

  const removeExistingDosya = async (id: number) => {
    try {
      await malzemeEkApi.delete(id)
      setEkList((prev) => prev.filter((e) => e.id !== id))
      setSelectedDosya((prev) => {
        if (prev?.type === 'existing' && prev.ek.id === id) return null
        return prev
      })
    } catch {
      message.error('Dosya silinirken hata oluştu')
    }
  }

  const set = (key: keyof Malzeme, value: unknown) =>
    setModel((prev) => prev ? { ...prev, [key]: value } : { ...emptyModel(), [key]: value } as Malzeme)

  const emptyModel = () => ({
    id: 0,
    kod: '',
    ad: '',
    aciklama: null,
    kullanimda: true,
    tip: 5,
    malzemeTuru: null,
    tipi: null,
    kategori: null,
    pluKodu: null,
    rafOmru: null,
    rafOmruBirim: null,
    sezon: null,
    markaId: null,
    model: null,
    musteriTemsilcisi: null,
    kayitYapan: null,
    kdvGenel: null,
    kdvPerakende: null,
    kdvToptan: null,
    kdvPSatisIade: null,
    kdvTSatisIade: null,
    ekVergiTanimi: null,
    tevkifatSatinAlmaPay: null,
    tevkifatSatinAlmaPayda: null,
    tevkifatSatisPay: null,
    tevkifatSatisPayda: null,
    kullanimYeri: null,
    takipSekli: null,
    ureticiFirmaKodu: null,
    ureticiUrunKodu: null,
    isoDokumanNo: null,
    gtipNo: null,
    webSayfasi: null,
    kampanyaGrubu: null,
    grupId: null,
    fiyatGrubu: null,
    operasyonKodu: null,
    kumasTuruId: null,
    cinsi: null,
    grm2: null,
    ebat: null,
    en: null,
    boy: null,
    iplikBoyali: null,
    ormeTipi: null,
    kumasUretimTipi: null,
    hesapBirimi: 'adet',
    barkod: null,
  })

  useEffect(() => {
    if (kod) loadByKod(kod)
    else if (isNew) handleYeni()
  }, [kod])

  const kumasKalemlerRef = useRef(kumasKalemler)
  useEffect(() => { kumasKalemlerRef.current = kumasKalemler }, [kumasKalemler])
  const iplikKalemlerRef = useRef(iplikKalemler)
  useEffect(() => { iplikKalemlerRef.current = iplikKalemler }, [iplikKalemler])
  const aksesuarKalemlerRef = useRef(aksesuarKalemler)
  useEffect(() => { aksesuarKalemlerRef.current = aksesuarKalemler }, [aksesuarKalemler])
  const nakisKalemlerRef = useRef(nakisKalemler)
  useEffect(() => { nakisKalemlerRef.current = nakisKalemler }, [nakisKalemler])

  useEffect(() => {
    if (!model?.id) {
      setOrderRows([])
      return
    }
    setOrderLoading(true)
    siparisApi
      .listByModel(model.id)
      .then(setOrderRows)
      .catch(() => setOrderRows([]))
      .finally(() => setOrderLoading(false))
  }, [model?.id])

  const loadByKod = useCallback(async (kod: string) => {
    setLoading(true)
    try {
      const malzeme = await malzemeApi.getByKod(kod)
      setModel({ ...malzeme, hesapBirimi: malzeme.hesapBirimi || 'adet' })
      const [data, bedenData, modelRenkData] = await Promise.all([
        modelReceteApi.getByMalzeme(malzeme.id),
        modelBedenApi.getByMalzeme(malzeme.id),
        modelRenkApi.getByMalzeme(malzeme.id).catch(() => []),
      ])
      if (data) {
        setRecete(data)
        const kRows: KumasRow[] = []
        const iRows: IplikRow[] = []
        const aRows: AksesuarRow[] = []
        const nRows: NakisRow[] = []
        data.kalemler.filter((k) => !receteKalemBosMu(k)).forEach((k: ReceteKalem) => {
          const shared = {
            key: `recete-${k.id}`,
            backendId: k.id,
            aciklama: k.aciklama ?? '',
            islem: k.islem ?? '',
            variant1: k.variant1 ?? '',
            bedenSecimi: k.olculer.length > 0
              ? JSON.stringify(Object.fromEntries(k.olculer.map((o) => [o.bedenId, o.miktar ?? 0])))
              : '',
            kullanimYeriKodlari: (k.kullanimYerleri ?? []).map((y) => y.islemKod),
          }
          const secimler = k.renkSecimleri ?? []
          const renkAlanlari = {
            renkIds: secimler.map((s) => s.renkId),
            renkAdlar: secimler.map((s) => (s.renk ? `${s.renk.kod} - ${s.renk.ad}` : String(s.renkId))),
          }
          if (k.tip === 5) {
            nRows.push({ ...shared, ...renkAlanlari, suslemeId: k.suslemeId ?? undefined, suslemeKodu: k.susleme?.kod ?? '', suslemeAdi: k.susleme?.ad ?? '' })
          } else if (k.tip === 4) {
            aRows.push({ ...shared, ...renkAlanlari, malzemeId: k.malzemeId ?? undefined, aksesuarKodu: k.malzeme?.kod ?? '', aksesuarAdi: k.malzeme?.ad ?? '', miktarBolen: k.miktarBolen ? 'true' : 'false', malzemeOzellik: k.malzemeOzellik ?? '' })
          } else if (k.tip === 3) {
            iRows.push({ ...shared, ...renkAlanlari, malzemeId: k.malzemeId ?? undefined, iplikKodu: k.malzeme?.kod ?? '', iplikAdi: k.malzeme?.ad ?? '' })
          } else {
            kRows.push({ ...shared, ...renkAlanlari, malzemeId: k.malzemeId ?? undefined, kumasKodu: k.malzeme?.kod ?? '', kumasAdi: k.malzeme?.ad ?? '', variant2: k.variant2 ?? '', suslemeSecimi: k.suslemeSecimi ?? '', kesilecek: k.kesilecek ? 'true' : 'false', anaKumas: k.anaKumas ?? '', tedarikHesaplanmayacak: k.tedarikHesaplanmayacak ? 'true' : 'false' })
          }
        })
        setKumasKalemler(kRows)
        setIplikKalemler(iRows)
        setAksesuarKalemler(aRows)
        setNakisKalemler(nRows)
      }
      setBedenler(bedenData)
      setModelRenkleri(modelRenkData.map(modelRenkKaydiniSatiraCevir))
      setModelRenkStickerModal(null)
      setModelRenkAltTab('renkler')
      try {
        const kumasGrupData = await modelKumasGrupApi.getByMalzeme(malzeme.id)
        setKumasGruplari(kumasGrupData)
      } catch {
        setKumasGruplari([])
      }
      await stickerSablonYukle(malzeme.id)
      if (malzeme.gtipNo) {
        try {
          const gtipList = await gtipApi.list()
          const found = gtipList.find((g) => g.kod === malzeme.gtipNo)
          setGtipAd(found?.ad ?? null)
        } catch {
          setGtipAd(null)
        }
      } else {
        setGtipAd(null)
      }
      let ekData: MalzemeEk[] = []
      try {
        ekData = await malzemeEkApi.list(malzeme.id)
        setEkList(ekData)
      } catch {
        setEkList([])
      }
      setDosyalar([])
      setSelectedDosya(ekData.length > 0 ? { type: 'existing', ek: ekData[0] } : null)
    } catch (err) {
      console.error('Model yüklenirken hata:', err)
      message.warning(err instanceof Error ? err.message : 'Kod bulunamadı')
    } finally {
      setLoading(false)
      temizle()
    }
  }, [])

  const handleYeni = () => {
    setModel({ ...emptyModel(), musteriTemsilcisi: kayitYapan || null, kayitYapan: kayitYapan || null } as Malzeme)
    setRecete(null)
    setBedenler([])
    setModelRenkleri([])
    setModelRenkStickerModal(null)
    setModelRenkAltTab('renkler')
    setKumasGruplari([])
    setKumasKalemler([])
    setIplikKalemler([])
    setAksesuarKalemler([])
    setNakisKalemler([])
    setDosyalar([])
    setEkList([])
    setSelectedDosya(null)
    setGtipAd(null)
    setStickerSablon({})
    setStickerModalBedenId(null)
    temizle()
  }

  const handleKaydet = async () => {
    if (!model) return
    const eksikVaryantliAksesuarlar = aksesuarKalemler.filter(
      (k) => (k.renkIds?.length ?? 0) > 0 && !String(k.variant1 ?? '').trim(),
    )
    if (eksikVaryantliAksesuarlar.length > 0) {
      const etiketler = eksikVaryantliAksesuarlar
        .map((k) => [k.aksesuarKodu, k.aksesuarAdi].filter(Boolean).join(' - ') || 'Aksesuar satırı')
        .join(', ')
      message.warning(
        `Renk seçimi yapılan aksesuar satırlarında Varyant-1 (kumaş grubu) seçimi zorunludur: ${etiketler}. Lütfen Varyant-1 seçin veya renk seçimini kaldırın.`,
      )
      return
    }
    setSaving(true)
    try {
      let currentId = model.id
      const modelKayit = { ...model, hesapBirimi: model.hesapBirimi || 'adet' }
      if (!model.id) {
        const created = await malzemeApi.create({ ...modelKayit, tip: 5 } as any)
        setModel(created)
        currentId = created.id
      } else {
        await malzemeApi.update(model.id, modelKayit)
      }
      if (dosyalar.length > 0 && currentId) {
        const uploaded = await malzemeEkApi.upload(currentId, dosyalar)
        setEkList((prev) => [...uploaded, ...prev])
        setDosyalar([])
      }
      if (currentId) {
        const taslakBedenler = bedenler.filter((b) => b.id < 0)
        if (taslakBedenler.length > 0) {
          for (const b of taslakBedenler) {
            await modelBedenApi.add({ malzemeId: currentId, bedenId: b.bedenId })
          }
          const kayitliBedenler = await modelBedenApi.getByMalzeme(currentId)
          setBedenler(kayitliBedenler)
        }
        const modelRenkPayload = modelRenkleri
          .map((r) => ({
            kumasGruplari: kumasGruplari
              .map((g) => {
                const v = r.renkler[g.kumasGrupId]
                return {
                  kumasGrupId: g.kumasGrupId,
                  renkId: v?.renkId ?? null,
                  desenId: v?.desenId ?? null,
                }
              })
              .filter((g) => g.renkId != null || g.desenId != null),
            bedenler: bedenler.map((b) => ({
              bedenId: b.bedenId,
              aciklama: r.aciklamalar[b.bedenId] ?? '',
              barkod: r.barkodlar[b.bedenId] ?? '',
              stickerler: (r.stickerler[b.bedenId] ?? bosModelSticker()).map((deger, i) => ({
                sira: i + 1,
                deger,
              })),
            })),
          }))
          .filter((r) => r.kumasGruplari.length > 0 || r.bedenler.some((b) => b.aciklama.trim() !== '' || b.barkod.trim() !== '' || b.stickerler.some((st) => (st.deger ?? '').trim() !== '')))
        await modelRenkApi.kaydet({ malzemeId: currentId, renkler: modelRenkPayload })
      }

      if (currentId) {
        let aktifRecete = recete
        if (!aktifRecete) {
          try {
            const data = await modelReceteApi.getByMalzeme(currentId)
            if (data) { aktifRecete = data; setRecete(data) }
          } catch { /* recete yoksa asagida olusturulabilir */ }
        }

        const tumKalemler = [
          ...kumasKalemler.map((k) => ({ tip: 2 as const, row: k })),
          ...iplikKalemler.map((k) => ({ tip: 3 as const, row: k })),
          ...aksesuarKalemler.map((k) => ({ tip: 4 as const, row: k })),
          ...nakisKalemler.map((k) => ({ tip: 5 as const, row: k })),
        ]
        const kaydedilecek = tumKalemler.filter(({ row }) => row.backendId || row.malzemeId || row.aciklama || row.islem || row.variant1 || ('variant2' in row && row.variant2) || ('kullanimYeriKodlari' in row && (row.kullanimYeriKodlari?.length ?? 0) > 0) || ('suslemeId' in row && row.suslemeId) || ('suslemeSecimi' in row && row.suslemeSecimi) || ('renkIds' in row && (row.renkIds?.length ?? 0) > 0) || ('malzemeOzellik' in row && !!row.malzemeOzellik))

        if (kaydedilecek.length > 0) {
          if (!aktifRecete) {
            const data = await modelReceteApi.getByMalzeme(currentId)
            if (data) { aktifRecete = data; setRecete(data) }
          }
          if (aktifRecete) {
            for (const { tip, row } of kaydedilecek) {
              const payload: any = {
                malzemeId: row.malzemeId ?? null,
                aciklama: row.aciklama || null,
                islem: row.islem || null,
                variant1: row.variant1 || null,
              }
              if ('variant2' in row) payload.variant2 = row.variant2 || null
              if ('suslemeSecimi' in row) payload.suslemeSecimi = row.suslemeSecimi || null
              if ('kesilecek' in row) payload.kesilecek = row.kesilecek === 'true'
              if ('tedarikHesaplanmayacak' in row) payload.tedarikHesaplanmayacak = row.tedarikHesaplanmayacak === 'true'
              if ('kullanimYeriKodlari' in row) payload.kullanimYeriKodlari = row.kullanimYeriKodlari ?? []
              if ('suslemeId' in row) payload.suslemeId = row.suslemeId ?? null
              if ('miktarBolen' in row) payload.miktarBolen = row.miktarBolen === 'true'
              if ('malzemeOzellik' in row) payload.malzemeOzellik = row.malzemeOzellik || null
              if ('renkIds' in row) payload.renkIds = row.renkIds ?? []

              if (row.backendId) {
                await modelReceteApi.updateKalem(row.backendId, payload)
              } else {
                await modelReceteApi.createKalem({ receteId: aktifRecete.id, tip, ...payload })
              }
            }

            const fresh = await modelReceteApi.getByMalzeme(currentId)
            if (fresh) {
              setRecete(fresh)
              const kRows: KumasRow[] = []
              const iRows: IplikRow[] = []
              const aRows: AksesuarRow[] = []
              const nRows: NakisRow[] = []
              fresh.kalemler.filter((k) => !receteKalemBosMu(k)).forEach((k: ReceteKalem) => {
                const shared = {
                  key: `recete-${k.id}`,
                  backendId: k.id,
                  aciklama: k.aciklama ?? '',
                  islem: k.islem ?? '',
                  variant1: k.variant1 ?? '',
                  bedenSecimi: k.olculer.length > 0
                    ? JSON.stringify(Object.fromEntries(k.olculer.map((o) => [o.bedenId, o.miktar ?? 0])))
                    : '',
                  kullanimYeriKodlari: (k.kullanimYerleri ?? []).map((y) => y.islemKod),
                }
                const secimler = k.renkSecimleri ?? []
                const renkAlanlari = {
                  renkIds: secimler.map((s) => s.renkId),
                  renkAdlar: secimler.map((s) => (s.renk ? `${s.renk.kod} - ${s.renk.ad}` : String(s.renkId))),
                }
                if (k.tip === 5) {
                  nRows.push({ ...shared, ...renkAlanlari, suslemeId: k.suslemeId ?? undefined, suslemeKodu: k.susleme?.kod ?? '', suslemeAdi: k.susleme?.ad ?? '' })
                } else if (k.tip === 4) {
                  aRows.push({ ...shared, ...renkAlanlari, malzemeId: k.malzemeId ?? undefined, aksesuarKodu: k.malzeme?.kod ?? '', aksesuarAdi: k.malzeme?.ad ?? '', miktarBolen: k.miktarBolen ? 'true' : 'false', malzemeOzellik: k.malzemeOzellik ?? '' })
                } else if (k.tip === 3) {
                  iRows.push({ ...shared, ...renkAlanlari, malzemeId: k.malzemeId ?? undefined, iplikKodu: k.malzeme?.kod ?? '', iplikAdi: k.malzeme?.ad ?? '' })
                } else {
                  kRows.push({ ...shared, ...renkAlanlari, malzemeId: k.malzemeId ?? undefined, kumasKodu: k.malzeme?.kod ?? '', kumasAdi: k.malzeme?.ad ?? '', variant2: k.variant2 ?? '', suslemeSecimi: k.suslemeSecimi ?? '', kesilecek: k.kesilecek ? 'true' : 'false', anaKumas: k.anaKumas ?? '', tedarikHesaplanmayacak: k.tedarikHesaplanmayacak ? 'true' : 'false' })
                }
              })
              setKumasKalemler(kRows)
              setIplikKalemler(iRows)
              setAksesuarKalemler(aRows)
              setNakisKalemler(nRows)
            }
          }
        } else if (aktifRecete) {
          const fresh = await modelReceteApi.getByMalzeme(currentId)
          if (fresh) setRecete(fresh)
        }
      }

      message.success('Model kaydedildi')
      temizle()
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Kayıt sırasında hata oluştu')
    } finally {
      setSaving(false)
    }
  }

  const handleBedenEkle = async (bedenId: number, record?: Beden) => {
    if (!model || !bedenId) return
    if (!model.id) {
      if (bedenler.some((b) => b.bedenId === bedenId)) return
      try {
        const beden = record ?? await bedenApi.get(bedenId)
        setBedenler((prev) => prev.some((b) => b.bedenId === bedenId) ? prev : [...prev, {
          id: -bedenId,
          malzemeId: 0,
          bedenId,
          sira: prev.length + 1,
          beden: { id: beden.id, kod: beden.kod, sira: beden.sira },
        }])
      } catch (err: unknown) {
        message.error(err instanceof Error ? err.message : 'Beden eklenirken hata oluştu')
      }
      return
    }
    try {
      const added = await modelBedenApi.add({ malzemeId: model.id, bedenId })
      setBedenler((prev) => [...prev, added])
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Beden eklenirken hata oluştu')
    }
  }

  const handleBedenSil = async (bedenId: number) => {
    if (!model) return
    const hedef = bedenler.find((b) => b.bedenId === bedenId)
    if (!model.id || (hedef && hedef.id < 0)) {
      setBedenler((prev) => prev.filter((b) => b.bedenId !== bedenId))
      return
    }
    try {
      await modelBedenApi.remove(model.id, bedenId)
      setBedenler((prev) => prev.filter((b) => b.bedenId !== bedenId))
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Beden silinirken hata oluştu')
    }
  }

  const addKumasKalem = () => {
    setKalemKirli(true)
    setKumasKalemler((prev) => [...prev, {
      ...createEmptyKumasKalem(),
      key: `kumas-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    }])
  }

  const removeKumasKalem = async (key: string) => {
    const row = kumasKalemler.find((k) => k.key === key)
    if (row?.backendId) {
      try {
        await modelReceteApi.deleteKalem(row.backendId)
        setRecete((prev) => prev ? { ...prev, kalemler: prev.kalemler.filter((k) => k.id !== row.backendId) } : null)
      } catch (err: unknown) {
        message.error(err instanceof Error ? err.message : 'Kalem silinirken hata oluştu')
        return
      }
    }
    setKumasKalemler((prev) => prev.filter((k) => k.key !== key))
  }

  const updateKumasKalem = useCallback((key: string, patch: Partial<KumasRow>) => {
    setKalemKirli(true)
    setKumasKalemler((prev) => prev.map((k) => (k.key === key ? { ...k, ...patch } : k)))
  }, [])

  const addIplikKalem = () => {
    setKalemKirli(true)
    setIplikKalemler((prev) => [...prev, {
      key: `iplik-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      iplikKodu: '',
      iplikAdi: '',
      aciklama: '',
      variant1: '',
      islem: '',
      bedenSecimi: '',
      kullanimYeriKodlari: [],
      renkIds: [],
      renkAdlar: [],
    }])
  }

  const removeIplikKalem = (key: string) => {
    setKalemKirli(true)
    setIplikKalemler((prev) => prev.filter((k) => k.key !== key))
  }

  const updateIplikKalem = useCallback((key: string, patch: Partial<IplikRow>) => {
    setKalemKirli(true)
    setIplikKalemler((prev) => prev.map((k) => (k.key === key ? { ...k, ...patch } : k)))
  }, [])

  const addAksesuarKalem = () => {
    setKalemKirli(true)
    setAksesuarKalemler((prev) => [...prev, {
      key: `aksesuar-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      aksesuarKodu: '',
      aksesuarAdi: '',
      aciklama: '',
      variant1: '',
      islem: '',
      bedenSecimi: '',
      miktarBolen: 'false',
      malzemeOzellik: '',
      kullanimYeriKodlari: [],
      renkIds: [],
      renkAdlar: [],
    }])
  }

  const removeAksesuarKalem = (key: string) => {
    setKalemKirli(true)
    setAksesuarKalemler((prev) => prev.filter((k) => k.key !== key))
  }

  const updateAksesuarKalem = useCallback((key: string, patch: Partial<AksesuarRow>) => {
    setKalemKirli(true)
    setAksesuarKalemler((prev) => prev.map((k) => (k.key === key ? { ...k, ...patch } : k)))
  }, [])

  const addNakisKalem = () => {
    setKalemKirli(true)
    setNakisKalemler((prev) => [...prev, {
      key: `nakis-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      suslemeKodu: '',
      suslemeAdi: '',
      aciklama: '',
      islem: '',
      variant1: '',
      kullanimYeriKodlari: [],
      renkIds: [],
      renkAdlar: [],
    }])
  }

  const removeNakisKalem = async (key: string) => {
    const row = nakisKalemler.find((k) => k.key === key)
    if (row?.backendId) {
      try {
        await modelReceteApi.deleteKalem(row.backendId)
        setRecete((prev) => prev ? { ...prev, kalemler: prev.kalemler.filter((k) => k.id !== row.backendId) } : null)
      } catch (err: unknown) {
        message.error(err instanceof Error ? err.message : 'Kalem silinirken hata oluştu')
        return
      }
    }
    setNakisKalemler((prev) => prev.filter((k) => k.key !== key))
  }

  const updateNakisKalem = useCallback((key: string, patch: Partial<NakisRow>) => {
    setKalemKirli(true)
    setNakisKalemler((prev) => prev.map((k) => (k.key === key ? { ...k, ...patch } : k)))
  }, [])

  const openBedenModal = useCallback((rowKey: string, tip: 'kumas' | 'iplik' | 'aksesuar') => {
    const kalemler = tip === 'kumas' ? kumasKalemlerRef.current : tip === 'iplik' ? iplikKalemlerRef.current : aksesuarKalemlerRef.current
    const row = kalemler.find((k) => k.key === rowKey) as KumasRow | IplikRow | AksesuarRow | undefined
    const existing: Record<number, string> = {}
    if (row?.bedenSecimi) {
      try {
        const parsed = JSON.parse(row.bedenSecimi)
        Object.entries(parsed).forEach(([k, v]) => {
          const n = Number(v)
          existing[Number(k)] = isNaN(n) ? String(v) : n.toFixed(4).replace('.', ',')
        })
      } catch { /* ignore */ }
    }
    setBedenModalValues(existing)
    setBedenModalRowKey(rowKey)
    setBedenModalFor(tip)
    setBedenModalVisible(true)
  }, [])

  const openRenkModal = useCallback(async (rowKey: string, tip: 'kumas' | 'iplik' | 'aksesuar' | 'nakis' = 'kumas') => {
    const kalemler = tip === 'kumas' ? kumasKalemlerRef.current : tip === 'iplik' ? iplikKalemlerRef.current : tip === 'aksesuar' ? aksesuarKalemlerRef.current : nakisKalemlerRef.current
    const row = kalemler.find((k) => k.key === rowKey)
    if (!row) return
    setRenkModalTip(tip)
    setRenkModalRowKey(rowKey)
    setRenkModalSecili(row.renkIds ?? [])
    setRenkModalArama('')
    setRenkModalVisible(true)
    setRenkModalLoading(renkModalOptions.length === 0)
    try {
      const list = await fetchRenkList(1)
      setRenkModalOptions(list)
    } catch {
      if (renkModalOptions.length === 0) {
        setRenkModalOptions([])
        message.error('Renkler yüklenemedi')
      }
    } finally {
      setRenkModalLoading(false)
    }
  }, [renkModalOptions.length, message])

  const saveRenkModal = () => {
    if (!renkModalRowKey) return
    const secilenler = renkModalOptions.filter((r) => renkModalSecili.includes(r.id))
    const patch = {
      renkIds: renkModalSecili,
      renkAdlar: secilenler.map((r) => `${r.kod} - ${r.ad}`),
    }
    if (renkModalTip === 'kumas') updateKumasKalem(renkModalRowKey, patch)
    else if (renkModalTip === 'iplik') updateIplikKalem(renkModalRowKey, patch)
    else if (renkModalTip === 'aksesuar') updateAksesuarKalem(renkModalRowKey, patch)
    else updateNakisKalem(renkModalRowKey, patch)
    setRenkModalVisible(false)
    setRenkModalRowKey(null)
  }

  const STICKER_ADET = 10
  const bosSticker = () => Array<string>(STICKER_ADET).fill('')
  const stickerSablonYukle = async (malzemeId: number) => {
    try {
      const list = await malzemeApi.getStickerSablon(malzemeId)
      const map: Record<number, string[]> = {}
      for (const s of list) {
        if (!map[s.bedenId]) map[s.bedenId] = bosSticker()
        if (s.sira >= 1 && s.sira <= STICKER_ADET) map[s.bedenId][s.sira - 1] = s.deger ?? ''
      }
      setStickerSablon(map)
    } catch {
      setStickerSablon({})
    }
  }
  const stickerDegerleri = (bedenId: number) => stickerSablon[bedenId] ?? bosSticker()
  const [stickerModalSnapshot, setStickerModalSnapshot] = useState<string[] | null>(null)
  const [stickerModalLastEdited, setStickerModalLastEdited] = useState(0)
  const stickerModalAc = (bedenId: number) => {
    setStickerModalSnapshot([...(stickerSablon[bedenId] ?? bosSticker())])
    setStickerModalLastEdited(0)
    setStickerModalBedenId(bedenId)
  }
  const stickerDegerGuncelle = (bedenId: number, index: number, value: string) => {
    setStickerModalLastEdited(index)
    setStickerSablon((prev) => {
      const values = [...(prev[bedenId] ?? bosSticker())]
      values[index] = value
      return { ...prev, [bedenId]: values }
    })
  }
  const stickerTumuneUygula = () => {
    if (stickerModalBedenId == null) return
    const values = stickerSablon[stickerModalBedenId] ?? bosSticker()
    const deger = values[stickerModalLastEdited] ?? ''
    setStickerSablon((prev) => ({ ...prev, [stickerModalBedenId]: Array<string>(STICKER_ADET).fill(deger) }))
  }
  const stickerSablonKaydet = async (kapat = false) => {
    if (!model?.id) { message.warning('Önce modeli kaydedin'); return }
    setStickerSablonKaydediyor(true)
    try {
      const items: { bedenId: number; sira: number; deger: string }[] = []
      for (const b of bedenler) {
        const values = stickerSablon[b.bedenId] ?? bosSticker()
        values.forEach((deger, i) => items.push({ bedenId: b.bedenId, sira: i + 1, deger }))
      }
      await malzemeApi.saveStickerSablon(model.id, items)
      await stickerSablonYukle(model.id)
      if (kapat) {
        setStickerModalBedenId(null)
        setStickerModalSnapshot(null)
      } else {
        message.success('Sticker şablonu kaydedildi')
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Sticker şablonu kaydedilemedi')
    } finally {
      setStickerSablonKaydediyor(false)
    }
  }
  const stickerModalIptal = () => {
    if (stickerModalBedenId != null && stickerModalSnapshot) {
      setStickerSablon((prev) => ({ ...prev, [stickerModalBedenId]: [...stickerModalSnapshot] }))
    }
    setStickerModalBedenId(null)
    setStickerModalSnapshot(null)
  }

  const modelRenkSatirGuncelle = (row: ModelRenkSatir) => {
    setModelRenkleri((prev) => prev.map((r) => (
      r.key === row.key
        ? {
            ...r,
            aciklamalar: { ...row.aciklamalar },
            barkodlar: { ...row.barkodlar },
            stickerler: { ...row.stickerler },
          }
        : r
    )))
  }

  const modelRenkEkle = () => {
    setModelRenkleri((prev) => [...prev, {
      key: `model-renk-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      renkler: {},
      aciklamalar: {},
      barkodlar: {},
      stickerler: {},
    }])
  }

  const modelRenkSil = (key: string) => {
    setModelRenkleri((prev) => prev.filter((r) => r.key !== key))
    setModelRenkStickerModal((prev) => (prev?.rowKey === key ? null : prev))
  }

  const updateModelRenkRenk = (rowKey: string, kumasGrupId: number, secim: ModelRenkSecim) => {
    setModelRenkleri((prev) => prev.map((r) => (
      r.key === rowKey ? { ...r, renkler: { ...r.renkler, [kumasGrupId]: secim } } : r
    )))
  }

  const modelRenkOzet = (row: ModelRenkSatir) => {
    if (kumasGruplari.length === 0) return 'Renk grubu yok'
    return kumasGruplari.map((g) => {
      const v = row.renkler[g.kumasGrupId]
      const secim = v?.renkAd || (v?.renkId || v?.desenId ? `#${v?.renkId ?? v?.desenId}` : 'Seçilmedi')
      return `${g.kumasGrup?.kod ?? `#${g.kumasGrupId}`}: ${secim}`
    }).join(' | ')
  }

  const modelRenkStickerAc = (rowKey: string, bedenId: number) => {
    setModelRenkStickerLastEdited(0)
    setModelRenkStickerModal({ rowKey, bedenId })
  }

  const modelRenkStickerDegerleri = (rowKey: string, bedenId: number) => {
    const row = modelRenkleri.find((r) => r.key === rowKey)
    return row?.stickerler[bedenId] ?? bosModelSticker()
  }

  const modelRenkStickerGuncelle = (rowKey: string, bedenId: number, index: number, value: string) => {
    setModelRenkStickerLastEdited(index)
    setModelRenkleri((prev) => prev.map((r) => {
      if (r.key !== rowKey) return r
      const values = [...(r.stickerler[bedenId] ?? bosModelSticker())]
      values[index] = value
      return { ...r, stickerler: { ...r.stickerler, [bedenId]: values } }
    }))
  }

  const modelRenkStickerTumuneUygula = () => {
    if (!modelRenkStickerModal) return
    const { rowKey, bedenId } = modelRenkStickerModal
    setModelRenkleri((prev) => prev.map((r) => {
      if (r.key !== rowKey) return r
      const values = [...(r.stickerler[bedenId] ?? bosModelSticker())]
      const deger = values[modelRenkStickerLastEdited] ?? ''
      return { ...r, stickerler: { ...r.stickerler, [bedenId]: Array<string>(MODEL_STICKER_ADET).fill(deger) } }
    }))
  }

  const saveBedenModal = async () => {
    if (!bedenModalRowKey) return
    let aktifRecete = recete
    if (!aktifRecete) {
      if (!model?.id) {
        message.warning('Önce modeli kaydedin')
        return
      }
      try {
        const data = await modelReceteApi.getByMalzeme(model.id)
        if (!data) return
        setRecete(data)
        aktifRecete = data
      } catch (err: unknown) {
        message.error(err instanceof Error ? err.message : 'Reçete açılamadı')
        return
      }
    }
    let items: (KumasRow | IplikRow | AksesuarRow)[]
    if (bedenModalFor === 'kumas') items = kumasKalemler
    else if (bedenModalFor === 'iplik') items = iplikKalemler
    else items = aksesuarKalemler
    let row = items.find((k) => k.key === bedenModalRowKey)
    if (!row) return

    try {
      let kalemId = row.backendId
      if (!kalemId) {
        const createPayload: any = { receteId: aktifRecete.id, tip: bedenModalFor === 'kumas' ? 2 : bedenModalFor === 'iplik' ? 3 : 4 }
        if ('malzemeId' in row && row.malzemeId) createPayload.malzemeId = row.malzemeId
        if ('aciklama' in row && row.aciklama) createPayload.aciklama = row.aciklama
        if ('islem' in row && row.islem) createPayload.islem = row.islem
        if ('variant1' in row && row.variant1) createPayload.variant1 = row.variant1
        const created = await modelReceteApi.createKalem(createPayload)
        kalemId = created.id
        const patch = { backendId: created.id }
        if (bedenModalFor === 'kumas') {
          setKumasKalemler((prev) => prev.map((k) => (k.key === bedenModalRowKey ? { ...k, ...patch } : k)))
        } else if (bedenModalFor === 'iplik') {
          setIplikKalemler((prev) => prev.map((k) => (k.key === bedenModalRowKey ? { ...k, ...patch } : k)))
        } else {
          setAksesuarKalemler((prev) => prev.map((k) => (k.key === bedenModalRowKey ? { ...k, ...patch } : k)))
        }
        setRecete((prev) => prev ? { ...prev, kalemler: [...prev.kalemler, created] } : null)
        row = { ...row, ...patch }
      }

      const newValues: Record<number, number> = {}
      Object.entries(bedenModalValues).forEach(([k, v]) => {
        const n = parseFloat(String(v).replace(',', '.'))
        if (!isNaN(n)) newValues[Number(k)] = n
      })

      const oldOlculer = kalemId === row.backendId ? (recete?.kalemler.find((k) => k.id === kalemId)?.olculer ?? []) : []

      for (const olcu of oldOlculer) {
        if (!(olcu.bedenId in newValues)) {
          try { await modelReceteApi.deleteOlcu(olcu.id) } catch { /* zaten silinmiş */ }
        }
      }

      const upserted: ReceteOlcu[] = []
      for (const [bedenIdStr, miktar] of Object.entries(newValues)) {
        const created = await modelReceteApi.upsertOlcu({ kalemId, bedenId: Number(bedenIdStr), miktar })
        upserted.push(created)
      }

      const keptOld = oldOlculer.filter((o) => o.bedenId in newValues)
      setRecete((prev) => prev ? {
        ...prev,
        kalemler: prev.kalemler.map((k) =>
          k.id === kalemId ? { ...k, olculer: [...keptOld.filter((o) => !upserted.some((u) => u.bedenId === o.bedenId)), ...upserted] } : k
        ),
      } : null)

      const bedenPatch = { bedenSecimi: JSON.stringify(newValues) }
      if (bedenModalFor === 'kumas') {
        setKumasKalemler((prev) => prev.map((k) => (k.key === bedenModalRowKey ? { ...k, ...bedenPatch } : k)))
      } else if (bedenModalFor === 'iplik') {
        setIplikKalemler((prev) => prev.map((k) => (k.key === bedenModalRowKey ? { ...k, ...bedenPatch } : k)))
      } else {
        setAksesuarKalemler((prev) => prev.map((k) => (k.key === bedenModalRowKey ? { ...k, ...bedenPatch } : k)))
      }
      setBedenModalVisible(false)
      setBedenModalRowKey(null)
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Beden miktarları kaydedilirken hata oluştu')
    }
  }

  const handleKumasGrupEkle = async (kumasGrupId: number) => {
    if (!model) return
    if (!model.id) {
      message.warning('Önce modeli kaydedin')
      return
    }
    try {
      const added = await modelKumasGrupApi.add({ malzemeId: model.id, kumasGrupId })
      setKumasGruplari((prev) => [...prev, added])
    } catch (err: unknown) {
          message.error(err instanceof Error ? err.message : 'Varyant grubu eklenirken hata oluştu')
    }
  }

  const handleKumasGrupSil = async (kumasGrupId: number) => {
    if (!model) return
    if (!model.id) {
      message.warning('Önce modeli kaydedin')
      return
    }
    try {
      await modelKumasGrupApi.remove(model.id, kumasGrupId)
      setKumasGruplari((prev) => prev.filter((g) => g.kumasGrupId !== kumasGrupId))
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Varyant grubu silinirken hata oluştu')
    }
  }

  const kumasGrupSiraKaydet = async (next: ModelKumasGrup[], onceki: ModelKumasGrup[]) => {
    setKumasGruplari(next)
    if (!model?.id) return
    try {
      const kayitli = await modelKumasGrupApi.sirala(model.id, next.map((g) => g.kumasGrupId))
      if (kayitli) setKumasGruplari(kayitli)
    } catch (err: unknown) {
      setKumasGruplari(onceki)
      message.error(err instanceof Error ? err.message : 'Varyant grubu sırası kaydedilemedi')
    }
  }

  const kumasGrupTasi = (id: number, yon: -1 | 1) => {
    const idx = kumasGruplari.findIndex((g) => g.id === id)
    const hedef = idx + yon
    if (idx < 0 || hedef < 0 || hedef >= kumasGruplari.length) return
    const onceki = kumasGruplari
    const next = [...kumasGruplari]
    const [item] = next.splice(idx, 1)
    next.splice(hedef, 0, item)
    void kumasGrupSiraKaydet(next, onceki)
  }
  const kumasGrupYukari = (id: number) => kumasGrupTasi(id, -1)
  const kumasGrupAsagi = (id: number) => kumasGrupTasi(id, 1)

  const kumasGrupBirak = (hedefId: number, ustune: boolean) => {
    const kaynakId = dragKumasGrupId
    setDragKumasGrupId(null)
    setDragOverKumasGrupId(null)
    if (kaynakId == null || kaynakId === hedefId) return
    const kaynak = kumasGruplari.findIndex((g) => g.id === kaynakId)
    if (kaynak < 0) return
    const onceki = kumasGruplari
    const next = [...kumasGruplari]
    const [item] = next.splice(kaynak, 1)
    let hedef = next.findIndex((g) => g.id === hedefId)
    if (hedef < 0) return
    if (!ustune) hedef += 1
    next.splice(hedef, 0, item)
    void kumasGrupSiraKaydet(next, onceki)
  }

  const handlePrevious = async () => message.info('İlk kayıttasınız')
  const handleNext = async () => message.info('Son kayıttasınız')

  const handleSil = () => {
    modal.confirm({
      title: 'Model Sil',
      content: 'Bu modeli silmek istediğinize emin misiniz?',
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        setSaving(true)
        try {
          if (model?.id) await malzemeApi.delete(model.id)
          message.success('Model silindi')
          handleYeni()
        } catch (e) {
          message.error(extractApiMessage(e))
        } finally {
          setSaving(false)
        }
      },
    })
  }

  const toolbarButtons = createToolbarButtons({
    onNew: handleYeni,
    onSave: handleKaydet,
    onPrevious: handlePrevious,
    onNext: handleNext,
    onDelete: handleSil,
    onReport: () => setRaporModalAcik(true),
  }, {
    save: { accent: kirli },
    report: { disabled: !model?.kod },
  })

  const kopyaMenuItems: MenuProps['items'] = [
    {
      key: 'kopyala',
      label: 'Kopyala',
      icon: <CopyOutlined />,
      disabled: !model?.id,
      onClick: () => {
        setKopyaKod('')
        setKopyaAd(model?.ad ? `${model.ad} (Kopya)` : '')
        setKopyaModalAcik(true)
      },
    },
  ]

  const handleKopyala = async () => {
    if (!model?.id) return
    const kod = kopyaKod.trim()
    const ad = kopyaAd.trim()
    if (!kod || !ad) {
      message.warning('Kod ve ad zorunludur')
      return
    }
    setKopyaLoading(true)
    try {
      const yeni = await malzemeApi.kopyala(model.id, { kod, ad })
      message.success('Model kopyalandı')
      setKopyaModalAcik(false)
      onKopyalandi?.(yeni.kod)
    } catch (err: unknown) {
      message.error(extractApiMessage(err, 'Kopyalama sırasında hata oluştu'))
    } finally {
      setKopyaLoading(false)
    }
  }

  const [kolonPopoverOpen, setKolonPopoverOpen] = useState(false)

  const exportCsv = (api: GridApi | null, ad: string) => {
    if (!api) return
    api.exportDataAsCsv({ fileName: `${ad}.csv`, allColumns: true })
  }

  const kolonStorageKey = (grid: KolonGrid) => `modelKarti_${grid}`

  const kolonLayoutKey = useCallback(
    (grid: KolonGrid) => `kolon_layout_${kullanici?.id ?? 'anonim'}_${kolonStorageKey(grid)}`,
    [kullanici?.id],
  )

  const getGridApi = (grid: KolonGrid): GridApi | null => {
    if (grid === 'kumas') return kumasGridApiRef.current
    if (grid === 'iplik') return iplikGridApiRef.current
    if (grid === 'aksesuar') return aksesuarGridApiRef.current
    return nakisGridApiRef.current
  }

  // Kayıtlı kolon durumunu (gizlilik/genişlik/sıra/sıralama) grid'e uygular.
  // AG Grid ilk veri işleminde sıralamayı sıfırlayabildiği için firstDataRendered'da tekrar uygulanır.
  const loadKolonlar = useCallback((api: GridApi, grid: KolonGrid) => {
    let lsKayitlar: KolonKaydi[] = []
    try {
      lsKayitlar = JSON.parse(localStorage.getItem(kolonLayoutKey(grid)) || '[]')
    } catch { lsKayitlar = [] }
    if (lsKayitlar.length > 0) {
      applyKolonDurumu(api, lsKayitlar)
      return
    }
    kolonSecimiApi.get(kolonStorageKey(grid))
      .then((dbKayitlar) => {
        if (dbKayitlar.length > 0) applyKolonDurumu(api, dbKayitlar)
      })
      .catch(() => { /* sessiz */ })
  }, [kolonLayoutKey])

  const persistKolonlar = useCallback((api: GridApi | null, grid: KolonGrid): boolean => {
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
      localStorage.setItem(kolonLayoutKey(grid), JSON.stringify(kolonlar))
    } catch {
      return false
    }
    if (kullanici?.id) {
      kolonSecimiApi.save(kolonStorageKey(grid), kolonlar)
        .catch(() => message.error('Kolon durumu sunucuya kaydedilemedi'))
    }
    return true
  }, [kolonLayoutKey, kullanici?.id, message])

  const saveKolonlar = useCallback((grid: KolonGrid) => {
    if (persistKolonlar(getGridApi(grid), grid)) message.success('Kolon durumu kaydedildi')
    else message.error('Kolon durumu kaydedilemedi')
  }, [persistKolonlar, message])

  const contextMenuItems = (grid: KolonGrid): MenuProps['items'] => [
    { key: 'save-columns', label: 'Kolon Durumu Kaydet', onClick: () => saveKolonlar(grid) },
  ]

  // Sıra model bazlıdır; kayıtlı modelde sunucuya yazılır, sipariş kartı beden kolonları bu sırayı izler.
  const bedenSiraKaydet = async (next: ModelBeden[], onceki: ModelBeden[]) => {
    setBedenler(next)
    if (!model?.id) return
    try {
      const kayitli = await modelBedenApi.sirala(model.id, next.map((b) => b.bedenId))
      if (kayitli) setBedenler(kayitli)
    } catch (err: unknown) {
      setBedenler(onceki)
      message.error(err instanceof Error ? err.message : 'Beden sırası kaydedilemedi')
    }
  }

  const bedenTasi = (id: number, yon: -1 | 1) => {
    const idx = bedenler.findIndex((b) => b.id === id)
    const hedef = idx + yon
    if (idx < 0 || hedef < 0 || hedef >= bedenler.length) return
    const onceki = bedenler
    const next = [...bedenler]
    const [item] = next.splice(idx, 1)
    next.splice(hedef, 0, item)
    void bedenSiraKaydet(next, onceki)
  }
  const bedenYukari = (id: number) => bedenTasi(id, -1)
  const bedenAsagi = (id: number) => bedenTasi(id, 1)

  const bedenBirak = (hedefId: number, ustune: boolean) => {
    const kaynakId = dragBedenId
    setDragBedenId(null)
    setDragOverBedenId(null)
    if (kaynakId == null || kaynakId === hedefId) return
    const kaynak = bedenler.findIndex((b) => b.id === kaynakId)
    if (kaynak < 0) return
    const onceki = bedenler
    const next = [...bedenler]
    const [item] = next.splice(kaynak, 1)
    let hedef = next.findIndex((b) => b.id === hedefId)
    if (hedef < 0) return
    if (!ustune) hedef += 1
    next.splice(hedef, 0, item)
    void bedenSiraKaydet(next, onceki)
  }

  const kolonContent = (api: GridApi | null, grid?: KolonGrid) => {
    if (!api) return <span className="!text-[11px] !text-gray-400">Grid yüklenmedi</span>
    const cols = api.getColumns()
    if (!cols) return null
    return (
      <div className="!flex !flex-col !gap-1" style={{ maxHeight: 200, overflowY: 'auto' }}>
        {cols.map((col) => {
          const colId = col.getColId()
          const visible = col.isVisible()
          return (
            <div key={colId} className="!flex !items-center !gap-2 !py-0.5">
              <Checkbox
                checked={visible}
                onChange={(e) => {
                  api.setColumnsVisible([colId], e.target.checked)
                  if (grid) persistKolonlar(api, grid)
                }}
              >
                <span className="!text-[11px]">{col.getColDef().headerName || colId}</span>
              </Checkbox>
            </div>
          )
        })}
      </div>
    )
  }

  const imageEkler = ekList.filter((e) => e.mimetype.startsWith('image/')).slice(0, 3)

  const genelContent = (
    <div className="!flex !flex-row !gap-4 !h-full">
      <div className="!flex !flex-col !h-full !gap-3">
        <div className="!border !border-gray-200 !rounded-sm !p-4 !w-[550px]">
          <div className="!flex !flex-col !gap-3">
          <FormField label="Marka">
            <SearchableMarkaSelect
              value={model?.markaId ?? null}
              onChange={(id) => set('markaId', id)}
              widthClass="!w-[100px]"
            />
          </FormField>
        <FormField label="Grup">
          <SearchableGrupSelect
            value={model?.grupId ?? null}
            onChange={(id) => set('grupId', id)}
            widthClass="!w-[100px]"
          />
        </FormField>
        <FormField label="Sezon">
          <Input size="small" value={model?.sezon ?? ''} onChange={(e) => set('sezon', e.target.value)} className="!w-[100px] !text-[11px]" />
        </FormField>
        <FormField label="Kategori">
          <Input size="small" value={model?.kategori ?? ''} onChange={(e) => set('kategori', e.target.value)} className="!w-[100px] !text-[11px]" />
        </FormField>
        <FormField label="Cinsiyet">
          <Select
            size="small"
            value={model?.cinsi ?? undefined}
            onChange={(v) => set('cinsi', v)}
            className="!w-[100px] !text-[11px]"
            allowClear
            options={[
              { value: 'Erkek', label: 'Erkek' },
              { value: 'Kadın', label: 'Kadın' },
              { value: 'Unisex', label: 'Unisex' },
              { value: 'Erkek Çocuk', label: 'Erkek Çocuk' },
              { value: 'Kız Çocuk', label: 'Kız Çocuk' },
            ]}
          />
        </FormField>
        <FormField label="Rota">
          <SearchableRotaSelect
            value={model?.operasyonKodu ?? null}
            onChange={(kod) => set('operasyonKodu', kod)}
            widthClass="!w-[100px]"
          />
        </FormField>
        </div>
      </div>
      <div className="!border !border-gray-200 !rounded-sm !p-4 !w-[550px]">
        <div className="!flex !flex-col !gap-3">
        <FormField label="Müşteri Kodu">
          <SearchableCariSelect
            value={model?.ureticiFirmaKodu ?? undefined}
            onChange={(kod) => set('ureticiFirmaKodu', kod)}
            className="!flex-1 !min-w-0"
            widthClass="!w-[100px] !shrink-0"
          />
        </FormField>
        <FormField label="Müşteri Model No">
          <Input size="small" value={model?.ureticiUrunKodu ?? ''} onChange={(e) => set('ureticiUrunKodu', e.target.value)} className="!w-[100px] !text-[11px]" />
        </FormField>
        <FormField label="Müşteri Temsilcisi">
          <SearchableKullaniciSelect
            value={model?.musteriTemsilcisi?.split(' - ')[0]}
            onChange={(kod, rec) => set('musteriTemsilcisi', rec ? `${rec.kod} - ${rec.ad}` : null)}
            widthClass="!w-[150px]"
          />
        </FormField>
        </div>
      </div>
      <div className="!border !border-gray-200 !rounded-sm !w-[550px]">
        <div className="!flex !flex-col !gap-3 !px-4 !py-6">
        <FormField label="GTİP">
          <div className="!flex !items-center !gap-2">
            <SearchableGtipSelect
              value={model?.gtipNo ?? null}
              onChange={(kod, rec) => {
                set('gtipNo', kod)
                setGtipAd(rec?.ad ?? null)
              }}
              widthClass="!w-[100px]"
            />
            {gtipAd && <span className="!text-[11px] !text-gray-500">{gtipAd}</span>}
          </div>
        </FormField>
        </div>
      </div>
      </div>
      <div className="!flex-1 !h-full">
        <div className="!grid !grid-cols-3 !gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="!aspect-square !bg-gray-100 !border !border-gray-200 !rounded-sm !flex !items-center !justify-center !text-[11px] !text-gray-400 !overflow-hidden">
                {imageEkler[i] ? (
                  <img src={malzemeEkApi.getDosyaUrl(imageEkler[i].id)} alt={imageEkler[i].dosyaAdi} className="!w-full !h-full !object-contain !p-1" />
                ) : (
                  `Görsel ${i + 1}`
                )}
              </div>
            ))}
          </div>
      </div>
    </div>
  )

  const olcuContent = (
    <div className="!h-full !overflow-y-auto">
      <div className="!border !border-gray-200 !rounded-sm !p-4 !w-[550px]">
        <div className="!flex !flex-col !gap-3">
          <FormField label="Beden Ekle">
            <SearchableBedenSelect
              value={null}
              onChange={(bedenId, record) => handleBedenEkle(bedenId, record)}
              widthClass="!w-[180px]"
              excludeIds={bedenler.map((b) => b.bedenId)}
            />
          </FormField>
        </div>
      </div>
      <div className="!border !border-gray-200 !rounded-sm !p-4 !w-[550px] !mt-3">
        <div className="!flex !flex-col !gap-1">
          {bedenler.length === 0 && (
            <div className="!text-[11px] !text-gray-400 !p-2">Henüz beden eklenmemiş</div>
          )}
          {bedenler.map((b) => (
            <div
              key={b.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move'
                setDragBedenId(b.id)
              }}
              onDragEnd={() => {
                setDragBedenId(null)
                setDragOverBedenId(null)
              }}
              onDragOver={(e) => {
                e.preventDefault()
                if (dragBedenId != null && dragBedenId !== b.id) setDragOverBedenId(b.id)
              }}
              onDragLeave={() => setDragOverBedenId((prev) => (prev === b.id ? null : prev))}
              onDrop={(e) => {
                e.preventDefault()
                const rect = e.currentTarget.getBoundingClientRect()
                bedenBirak(b.id, e.clientY < rect.top + rect.height / 2)
              }}
              className={`!flex !items-center !justify-between !px-2 !py-1 !select-none hover:!bg-gray-50 !border-t-2 ${
                dragBedenId === b.id ? '!opacity-40' : ''
              } ${
                dragBedenId !== b.id && dragOverBedenId === b.id ? '!border-[#FF9933] !bg-[#FFF4E0]' : '!border-transparent'
              }`}
            >
              <span className="!flex !items-center !gap-1 !text-[11px] !text-[#333]">
                <HolderOutlined className="!text-[#9ca3af] !cursor-grab" />
                {b.beden.kod}
              </span>
              <div className="!flex !items-center !gap-1">
                <button type="button" className="!text-[11px] !text-[#9ca3af] hover:!text-[#333]" onClick={() => bedenYukari(b.id)} title="Yukarı taşı"><UpOutlined /></button>
                <button type="button" className="!text-[11px] !text-[#9ca3af] hover:!text-[#333]" onClick={() => bedenAsagi(b.id)} title="Aşağı taşı"><DownOutlined /></button>
                <button
                  className="!text-[11px] !text-red-500 !cursor-pointer !border-none !bg-transparent hover:!text-red-700"
                onClick={() => handleBedenSil(b.bedenId)}
              >
                Sil
              </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="!border !border-gray-200 !rounded-sm !p-4 !w-[550px] !mt-3">
        <div className="!flex !flex-col !gap-3">
          <FormField label="Varyant Grubu Ekle">
            <SearchableKumasGrupSelect
              value={null}
              onChange={(id) => handleKumasGrupEkle(id)}
              widthClass="!w-[180px]"
              excludeIds={kumasGruplari.map((g) => g.kumasGrupId)}
            />
          </FormField>
        </div>
        <div className="!flex !flex-col !gap-1 !mt-2">
          {kumasGruplari.length === 0 && (
            <div className="!text-[11px] !text-gray-400 !p-2">Henüz kumaş grubu eklenmemiş</div>
          )}
          {kumasGruplari.map((g) => (
            <div
              key={g.id}
              draggable
              onDragStart={() => { setDragKumasGrupId(g.id); setDragOverKumasGrupId(g.id) }}
              onDragOver={(e) => {
                e.preventDefault()
                if (dragKumasGrupId != null && dragKumasGrupId !== g.id) setDragOverKumasGrupId(g.id)
              }}
              onDrop={(e) => {
                e.preventDefault()
                const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect()
                kumasGrupBirak(g.id, e.clientY < rect.top + rect.height / 2)
              }}
              onDragEnd={() => { setDragKumasGrupId(null); setDragOverKumasGrupId(null) }}
              className={`!flex !items-center !justify-between !px-2 !py-1 hover:!bg-gray-50 !border !border-dashed !rounded-sm ${
                dragKumasGrupId === g.id ? '!opacity-40' : ''
              } ${
                dragKumasGrupId !== g.id && dragOverKumasGrupId === g.id ? '!border-[#FF9933] !bg-[#FFF4E0]' : '!border-transparent'
              }`}
            >
              <span className="!flex !items-center !gap-1 !text-[11px] !text-[#333]">
                <HolderOutlined className="!text-[#9ca3af] !cursor-grab" />
                {g.kumasGrup?.kod ?? `#${g.kumasGrupId}`}
              </span>
              <div className="!flex !items-center !gap-1">
                <button type="button" className="!text-[11px] !text-[#9ca3af] hover:!text-[#333]" onClick={() => kumasGrupYukari(g.id)} title="Yukarı taşı"><UpOutlined /></button>
                <button type="button" className="!text-[11px] !text-[#9ca3af] hover:!text-[#333]" onClick={() => kumasGrupAsagi(g.id)} title="Aşağı taşı"><DownOutlined /></button>
                <button
                  className="!text-[11px] !text-red-500 !cursor-pointer !border-none !bg-transparent hover:!text-red-700"
                  onClick={() => handleKumasGrupSil(g.kumasGrupId)}
                >
                  Sil
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )

  const renkGruplari = kumasGruplari.filter((g) => (g.kumasGrup?.tip ?? 'renk') === 'renk')
  const desenGruplari = kumasGruplari.filter((g) => g.kumasGrup?.tip === 'desen')

  const kumasColDefs = useMemo<ColDef<KumasRow>[]>(() => [
    {
      headerName: '',
      field: 'key',
      width: 40,
      cellRenderer: (p: any) =>
        p.data ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
            <DeleteOutlined
              style={{ color: '#ff4d4f', cursor: 'pointer', fontSize: 13 }}
              onClick={() => removeKumasKalem(p.data.key)}
            />
          </div>
        ) : null,
      sortable: false,
      resizable: false,
    },
    {
      headerName: 'Kumaş Kodu',
      field: 'kumasKodu',
      width: 130,
      cellClass: '!p-0',
        cellRenderer: (p: any) =>
        p.data ? (
          <SearchableMalzemeSelect
            value={p.data.kumasKodu}
            tip={2}
            widthClass="!w-full"
            className="!w-full !h-full !text-[11px]"
            onChange={(kod, rec) => {
              updateKumasKalem(p.data.key, { kumasKodu: kod ?? '', kumasAdi: rec?.ad ?? '', malzemeId: rec?.id ?? undefined })
            }}
          />
        ) : null,
    },
    { headerName: 'Kumaş Adı', field: 'kumasAdi', width: 150 },
    { headerName: 'Açıklama', field: 'aciklama', width: 150, editable: true, cellEditor: 'agTextCellEditor' },
    {
      headerName: 'İşlem',
      field: 'islem',
      width: 130,
      cellRenderer: (p: any) =>
        p.data ? (
          <Select
            size="small"
            value={p.data.islem || undefined}
            onChange={(v) => {
              updateKumasKalem(p.data.key, { islem: v ?? '' })
            }}
            className="!w-full !text-[11px]"
            variant="borderless"
            allowClear
            options={[
              { value: 'Boya', label: 'Boya' },
              { value: 'Baskı', label: 'Baskı' },
              { value: 'Boya + Baskı', label: 'Boya + Baskı' },
              { value: 'Örgü + Baskı', label: 'Örgü + Baskı' },
              { value: 'Örgü + Boya', label: 'Örgü + Boya' },
              { value: 'Örgü + Boya + Baskı', label: 'Örgü + Boya + Baskı' },
            ]}
          />
        ) : null,
    },
    { headerName: 'Varyant-1 (Renk)', field: 'variant1', width: 140,
      cellRenderer: (p: any) =>
        p.data ? (
          <Select
            size="small"
            value={p.data.variant1 || undefined}
            onChange={(v) => {
              updateKumasKalem(p.data.key, { variant1: v ?? '' })
            }}
            className="!w-full !text-[11px]"
            variant="borderless"
            allowClear
            options={renkGruplari.map((g) => ({
              value: g.kumasGrup?.kod ?? `#${g.kumasGrupId}`,
              label: g.kumasGrup?.kod ?? `#${g.kumasGrupId}`,
            }))}
          />
        ) : null,
    },
    { headerName: 'Varyant-2 (Desen)', field: 'variant2', width: 140,
      cellRenderer: (p: any) =>
        p.data ? (
          <Select
            size="small"
            value={p.data.variant2 || undefined}
            onChange={(v) => {
              updateKumasKalem(p.data.key, { variant2: v ?? '' })
            }}
            className="!w-full !text-[11px]"
            variant="borderless"
            allowClear
            options={desenGruplari.map((g) => ({
              value: g.kumasGrup?.kod ?? `#${g.kumasGrupId}`,
              label: g.kumasGrup?.kod ?? `#${g.kumasGrupId}`,
            }))}
          />
        ) : null,
    },
    {
      headerName: 'Renk Seçimi', field: 'renkIds', width: 220,
      cellRenderer: (p: any) =>
        p.data ? (
          <span
            className="!text-[11px] !text-blue-600 !cursor-pointer !underline !underline-offset-2"
            onClick={() => openRenkModal(p.data.key)}
            title={(p.data.renkAdlar || []).join(', ')}
          >
            {(p.data.renkIds?.length ?? 0) > 0 ? `${p.data.renkIds.length} renk seçili` : 'Renk Seç'}
          </span>
        ) : null,
    },
    { headerName: 'Süsleme Seçimi', field: 'suslemeSecimi', width: 120, editable: true, cellEditor: 'agTextCellEditor' },
    { headerName: 'Beden Seçimi', field: 'bedenSecimi', width: 110,
      cellRenderer: (p: any) =>
        p.data ? (
          <span
            className="!text-[11px] !text-blue-600 !cursor-pointer !underline !underline-offset-2"
            onClick={() => openBedenModal(p.data.key, 'kumas')}
          >
            {(() => {
              if (!p.data.bedenSecimi) return 'Miktar Gir'
              try {
                const obj = JSON.parse(p.data.bedenSecimi)
                const count = Object.keys(obj).length
                return `${count} beden`
              } catch { return 'Miktar Gir' }
            })()}
          </span>
        ) : null,
    },
    { headerName: 'Kesilecek', field: 'kesilecek', width: 100, cellRenderer: (p: any) => p.data ? <Switch size="small" checked={p.data.kesilecek === 'true'} onChange={(checked) => { updateKumasKalem(p.data.key, { kesilecek: checked ? 'true' : 'false' }) }} /> : null },
    { headerName: 'Tedarik Hesaplanmayacak', field: 'tedarikHesaplanmayacak', width: 130, cellRenderer: (p: any) => p.data ? <Switch size="small" checked={p.data.tedarikHesaplanmayacak === 'true'} onChange={(checked) => { updateKumasKalem(p.data.key, { tedarikHesaplanmayacak: checked ? 'true' : 'false' }) }} /> : null },
    { headerName: 'Kullanım Yeri', field: 'kullanimYeriKodlari', width: 180,
      cellRenderer: (p: any) =>
        p.data ? (
          <SearchableIslemMultiSelect
            tip={1}
            placeholder="Kullanım yeri"
            value={p.data.kullanimYeriKodlari}
            className="kullanim-yeri-select !w-full !h-full !text-[11px]"
            onChange={(kodlar) => {
              updateKumasKalem(p.data.key, { kullanimYeriKodlari: kodlar })
            }}
          />
        ) : null,
    },
  ], [kumasGruplari, updateKumasKalem, openRenkModal, openBedenModal])

  const iplikColDefs = useMemo<ColDef<IplikRow>[]>(() => [
    {
      headerName: '', field: 'key', width: 40,
      cellRenderer: (p: any) =>
        p.data ? (
          <div className="!flex !items-center !justify-center" style={{ height: '100%' }}>
            <DeleteOutlined
              style={{ color: '#ff4d4f', cursor: 'pointer', fontSize: 13 }}
              onClick={() => removeIplikKalem(p.data.key)}
            />
          </div>
        ) : null,
      sortable: false, resizable: false,
    },
    {
      headerName: 'İplik Kodu', field: 'iplikKodu', width: 130, cellClass: '!p-0',
      cellRenderer: (p: any) =>
        p.data ? (
          <SearchableMalzemeSelect
            value={p.data.iplikKodu}
            tip={3}
            widthClass="!w-full"
            className="!w-full !h-full !text-[11px]"
            onChange={(kod, rec) => {
              updateIplikKalem(p.data.key, { iplikKodu: kod ?? '', iplikAdi: rec?.ad ?? '', malzemeId: rec?.id ?? undefined })
            }}
          />
        ) : null,
    },
    { headerName: 'İplik Adı', field: 'iplikAdi', width: 150 },
    { headerName: 'Açıklama', field: 'aciklama', width: 150, editable: true, cellEditor: 'agTextCellEditor' },
    {
      headerName: 'İşlem', field: 'islem', width: 130,
      cellRenderer: (p: any) =>
        p.data ? (
          <Select
            size="small"
            value={p.data.islem || undefined}
            onChange={(v) => {
              updateIplikKalem(p.data.key, { islem: v ?? '' })
            }}
            className="!w-full !text-[11px]"
            variant="borderless"
            allowClear
            options={[
              { value: 'Boya', label: 'Boya' },
              { value: 'Baskı', label: 'Baskı' },
              { value: 'Boya + Baskı', label: 'Boya + Baskı' },
            ]}
          />
        ) : null,
    },
    { headerName: 'Varyant-1', field: 'variant1', width: 130,
      cellRenderer: (p: any) =>
        p.data ? (
          <Select
            size="small"
            value={p.data.variant1 || undefined}
            onChange={(v) => {
              updateIplikKalem(p.data.key, { variant1: v ?? '' })
            }}
            className="!w-full !text-[11px]"
            variant="borderless"
            allowClear
            options={kumasGruplari.map((g) => ({
              value: g.kumasGrup?.kod ?? `#${g.kumasGrupId}`,
              label: g.kumasGrup?.kod ?? `#${g.kumasGrupId}`,
            }))}
          />
        ) : null,
    },
    {
      headerName: 'Renk Seçimi', field: 'renkIds', width: 220,
      cellRenderer: (p: any) =>
        p.data ? (
          <span
            className="!text-[11px] !text-blue-600 !cursor-pointer !underline !underline-offset-2"
            onClick={() => openRenkModal(p.data.key, 'iplik')}
            title={(p.data.renkAdlar || []).join(', ')}
          >
            {(p.data.renkIds?.length ?? 0) > 0 ? `${p.data.renkIds.length} renk seçili` : 'Renk Seç'}
          </span>
        ) : null,
    },
    {
      headerName: 'Beden Seçimi', field: 'bedenSecimi', width: 110,
      cellRenderer: (p: any) =>
        p.data ? (
          <span
            className="!text-[11px] !text-blue-600 !cursor-pointer !underline !underline-offset-2"
            onClick={() => openBedenModal(p.data.key, 'iplik')}
          >
            {(() => {
              if (!p.data.bedenSecimi) return 'Miktar Gir'
              try {
                const obj = JSON.parse(p.data.bedenSecimi)
                const count = Object.keys(obj).length
                return `${count} beden`
              } catch { return 'Miktar Gir' }
            })()}
          </span>
        ) : null,
    },
    { headerName: 'Kullanım Yeri', field: 'kullanimYeriKodlari', width: 180,
      cellRenderer: (p: any) =>
        p.data ? (
          <SearchableIslemMultiSelect
            tip={1}
            placeholder="Kullanım yeri"
            value={p.data.kullanimYeriKodlari}
            className="kullanim-yeri-select !w-full !h-full !text-[11px]"
            onChange={(kodlar) => {
              updateIplikKalem(p.data.key, { kullanimYeriKodlari: kodlar })
            }}
          />
        ) : null,
    },
  ], [kumasGruplari, updateIplikKalem, openBedenModal, openRenkModal])

  const aksesuarColDefs = useMemo<ColDef<AksesuarRow>[]>(() => [
    {
      headerName: '', field: 'key', width: 40,
      cellRenderer: (p: any) =>
        p.data ? (
          <div className="!flex !items-center !justify-center" style={{ height: '100%' }}>
            <DeleteOutlined
              style={{ color: '#ff4d4f', cursor: 'pointer', fontSize: 13 }}
              onClick={() => removeAksesuarKalem(p.data.key)}
            />
          </div>
        ) : null,
      sortable: false, resizable: false,
    },
    {
      headerName: 'Aksesuar Kodu', field: 'aksesuarKodu', width: 130, cellClass: '!p-0',
      cellRenderer: (p: any) =>
        p.data ? (
          <SearchableMalzemeSelect
            value={p.data.aksesuarKodu}
            tip={4}
            widthClass="!w-full"
            className="!w-full !h-full !text-[11px]"
            onChange={(kod, rec) => {
              updateAksesuarKalem(p.data.key, { aksesuarKodu: kod ?? '', aksesuarAdi: rec?.ad ?? '', malzemeId: rec?.id ?? undefined })
            }}
          />
        ) : null,
    },
    { headerName: 'Aksesuar Adı', field: 'aksesuarAdi', width: 150 },
    { headerName: 'Açıklama', field: 'aciklama', width: 150, editable: true, cellEditor: 'agTextCellEditor' },
    { headerName: 'Malzeme Özellik', field: 'malzemeOzellik', width: 140, editable: true, cellEditor: 'agTextCellEditor' },
    {
      headerName: 'İşlem', field: 'islem', width: 130,
      cellRenderer: (p: any) =>
        p.data ? (
          <Select
            size="small"
            value={p.data.islem || undefined}
            onChange={(v) => {
              updateAksesuarKalem(p.data.key, { islem: v ?? '' })
            }}
            className="!w-full !text-[11px]"
            variant="borderless"
            allowClear
            options={[
              { value: 'Boya', label: 'Boya' },
              { value: 'Baskı', label: 'Baskı' },
              { value: 'Boya + Baskı', label: 'Boya + Baskı' },
            ]}
          />
        ) : null,
    },
    { headerName: 'Varyant-1', field: 'variant1', width: 130,
      cellRenderer: (p: any) =>
        p.data ? (
          <Select
            size="small"
            value={p.data.variant1 || undefined}
            onChange={(v) => {
              updateAksesuarKalem(p.data.key, { variant1: v ?? '' })
            }}
            className="!w-full !text-[11px]"
            variant="borderless"
            allowClear
            options={kumasGruplari.map((g) => ({
              value: g.kumasGrup?.kod ?? `#${g.kumasGrupId}`,
              label: g.kumasGrup?.kod ?? `#${g.kumasGrupId}`,
            }))}
          />
        ) : null,
    },
    {
      headerName: 'Renk Seçimi', field: 'renkIds', width: 220,
      cellRenderer: (p: any) =>
        p.data ? (
          <span
            className="!text-[11px] !text-blue-600 !cursor-pointer !underline !underline-offset-2"
            onClick={() => openRenkModal(p.data.key, 'aksesuar')}
            title={(p.data.renkAdlar || []).join(', ')}
          >
            {(p.data.renkIds?.length ?? 0) > 0 ? `${p.data.renkIds.length} renk seçili` : 'Renk Seç'}
          </span>
        ) : null,
    },
    {
      headerName: 'Beden Seçimi', field: 'bedenSecimi', width: 110,
      cellRenderer: (p: any) =>
        p.data ? (
          <span
            className="!text-[11px] !text-blue-600 !cursor-pointer !underline !underline-offset-2"
            onClick={() => openBedenModal(p.data.key, 'aksesuar')}
          >
            {(() => {
              if (!p.data.bedenSecimi) return 'Miktar Gir'
              try {
                const obj = JSON.parse(p.data.bedenSecimi)
                const count = Object.keys(obj).length
                return `${count} beden`
              } catch { return 'Miktar Gir' }
            })()}
          </span>
        ) : null,
    },
    {
      headerName: 'Miktar Bölen', field: 'miktarBolen', width: 100,
      cellRenderer: (p: any) =>
        p.data ? (
          <div className="!flex !items-center !justify-center" style={{ height: '100%' }}>
            <Switch
              size="small"
              checked={p.data.miktarBolen === 'true'}
              onChange={(v) => {
                const val = v ? 'true' : 'false'
                updateAksesuarKalem(p.data.key, { miktarBolen: val })
              }}
            />
          </div>
        ) : null,
      sortable: false, resizable: false,
    },
    { headerName: 'Kullanım Yeri', field: 'kullanimYeriKodlari', width: 180,
      cellRenderer: (p: any) =>
        p.data ? (
          <SearchableIslemMultiSelect
            tip={1}
            placeholder="Kullanım yeri"
            value={p.data.kullanimYeriKodlari}
            className="kullanim-yeri-select !w-full !h-full !text-[11px]"
            onChange={(kodlar) => {
              updateAksesuarKalem(p.data.key, { kullanimYeriKodlari: kodlar })
            }}
          />
        ) : null,
    },
  ], [kumasGruplari, updateAksesuarKalem, openBedenModal, openRenkModal])

  const nakisColDefs = useMemo<ColDef<NakisRow>[]>(() => [
    {
      headerName: '', field: 'key', width: 40,
      cellRenderer: (p: any) =>
        p.data ? (
          <div className="!flex !items-center !justify-center" style={{ height: '100%' }}>
            <DeleteOutlined
              style={{ color: '#ff4d4f', cursor: 'pointer', fontSize: 13 }}
              onClick={() => removeNakisKalem(p.data.key)}
            />
          </div>
        ) : null,
      sortable: false, resizable: false,
    },
    {
      headerName: 'Süsleme Kodu', field: 'suslemeKodu', width: 220, cellClass: '!p-0',
      cellRenderer: (p: any) =>
        p.data ? (
          <SearchableSuslemeSelect
            value={p.data.suslemeId}
            widthClass="!w-full"
            className="!w-full !h-full !text-[11px]"
            onChange={(id, rec) => {
              updateNakisKalem(p.data.key, { suslemeId: id ?? undefined, suslemeKodu: rec?.kod ?? '', suslemeAdi: rec?.ad ?? '' })
            }}
          />
        ) : null,
    },
    { headerName: 'Süsleme Adı', field: 'suslemeAdi', width: 160 },
    { headerName: 'Açıklama', field: 'aciklama', width: 150, editable: true, cellEditor: 'agTextCellEditor' },
    {
      headerName: 'Renk Seçimi', field: 'renkIds', width: 220,
      cellRenderer: (p: any) =>
        p.data ? (
          <span
            className="!text-[11px] !text-blue-600 !cursor-pointer !underline !underline-offset-2"
            onClick={() => openRenkModal(p.data.key, 'nakis')}
            title={(p.data.renkAdlar || []).join(', ')}
          >
            {(p.data.renkIds?.length ?? 0) > 0 ? `${p.data.renkIds.length} renk seçili` : 'Renk Seç'}
          </span>
        ) : null,
    },
  ], [updateNakisKalem, openRenkModal])

  const kumasContent = (
    <div className="!flex !flex-col !h-full">
      <style>{`.ag-cell-focus { border: none !important; outline: none !important; } .kumas-grid .ant-select-selector { border: none !important; box-shadow: none !important; } .kumas-grid .ag-cell { display: flex; align-items: center; } .kumas-grid .kullanim-yeri-select { height: 100% !important; align-items: center !important; padding-block: 0 !important; } .kumas-grid .kullanim-yeri-select .ant-select-placeholder { top: 50% !important; transform: translateY(-50%) !important; line-height: normal !important; }`}</style>
      <div className="!flex !items-center !justify-end !px-2 !py-1 !gap-1">
        <Button size="small" icon={<DownloadOutlined />} onClick={() => exportCsv(kumasGridApiRef.current, 'Kumas')} className="!text-[11px] !h-7">Excel</Button>
        <Popover
          content={kolonContent(kumasGridApiRef.current, 'kumas')}
          title={<span className="!text-[11px] !font-semibold">Kolonlar</span>}
          trigger="click"
        >
          <Button size="small" icon={<SettingOutlined />} className="!h-7 !w-7" />
        </Popover>
        <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={addKumasKalem} className="!text-[11px]">
          Satır Ekle
        </Button>
      </div>
      <div className="kumas-grid" style={{ height: 300, width: '100%' }}>
        <Dropdown menu={{ items: contextMenuItems('kumas') }} trigger={['contextMenu']}>
          <div style={{ height: '100%', width: '100%' }}>
            <AgGridReact<KumasRow>
              rowDrag={true}
              animateRows={true}
              rowData={kumasKalemler}
              columnDefs={kumasColDefs}
              theme={antGridTheme}
              headerHeight={28}
              rowHeight={28}
              getRowId={(p) => p.data.key}
              localeText={agGridLocaleTR}
              defaultColDef={{ resizable: true, sortable: true, cellClass: '!p-1' }}
              onGridReady={(e) => {
                kumasGridApiRef.current = e.api
                e.api.sizeColumnsToFit()
                loadKolonlar(e.api, 'kumas')
                e.api.addEventListener('firstDataRendered', () => loadKolonlar(e.api, 'kumas'))
              }}
              onCellValueChanged={(e) => {
                if (e.data && e.colDef.field) {
                  updateKumasKalem(e.data.key, { [e.colDef.field]: e.newValue } as Partial<KumasRow>)
                }
              }}
            />
          </div>
        </Dropdown>
      </div>
    </div>
  )

  const iplikContent = (
    <div className="!flex !flex-col !h-full">
      <style>{`.iplik-grid .ant-select-selector { border: none !important; box-shadow: none !important; } .iplik-grid .ag-cell { display: flex; align-items: center; } .iplik-grid .kullanim-yeri-select { height: 100% !important; align-items: center !important; padding-block: 0 !important; } .iplik-grid .kullanim-yeri-select .ant-select-placeholder { top: 50% !important; transform: translateY(-50%) !important; line-height: normal !important; }`}</style>
      <div className="!flex !items-center !justify-end !px-2 !py-1 !gap-1">
        <Button size="small" icon={<DownloadOutlined />} onClick={() => exportCsv(iplikGridApiRef.current, 'Iplik')} className="!text-[11px] !h-7">Excel</Button>
        <Popover
          content={kolonContent(iplikGridApiRef.current, 'iplik')}
          title={<span className="!text-[11px] !font-semibold">Kolonlar</span>}
          trigger="click"
        >
          <Button size="small" icon={<SettingOutlined />} className="!h-7 !w-7" />
        </Popover>
        <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={addIplikKalem} className="!text-[11px]">
          Satır Ekle
        </Button>
      </div>
      <div className="iplik-grid" style={{ height: 300, width: '100%' }}>
        <Dropdown menu={{ items: contextMenuItems('iplik') }} trigger={['contextMenu']}>
          <div style={{ height: '100%', width: '100%' }}>
            <AgGridReact<IplikRow>
              rowDrag={true}
              animateRows={true}
              rowData={iplikKalemler}
              columnDefs={iplikColDefs}
              theme={antGridTheme}
              headerHeight={28}
              rowHeight={28}
              getRowId={(p) => p.data.key}
              localeText={agGridLocaleTR}
              defaultColDef={{ resizable: true, sortable: true, cellClass: '!p-1' }}
              onGridReady={(e) => {
                iplikGridApiRef.current = e.api
                e.api.sizeColumnsToFit()
                loadKolonlar(e.api, 'iplik')
                e.api.addEventListener('firstDataRendered', () => loadKolonlar(e.api, 'iplik'))
              }}
              onCellValueChanged={(e) => {
                if (e.data && e.colDef.field) {
                  updateIplikKalem(e.data.key, { [e.colDef.field]: e.newValue } as Partial<IplikRow>)
                }
              }}
            />
          </div>
        </Dropdown>
      </div>
    </div>
  )

  const aksesuarContent = (
    <div className="!flex !flex-col !h-full">
      <style>{`.aksesuar-grid .ant-select-selector { border: none !important; box-shadow: none !important; } .aksesuar-grid .ag-cell { display: flex; align-items: center; } .aksesuar-grid .kullanim-yeri-select { height: 100% !important; align-items: center !important; padding-block: 0 !important; } .aksesuar-grid .kullanim-yeri-select .ant-select-placeholder { top: 50% !important; transform: translateY(-50%) !important; line-height: normal !important; }`}</style>
      <div className="!flex !items-center !justify-end !px-2 !py-1 !gap-1">
        <Button size="small" icon={<DownloadOutlined />} onClick={() => exportCsv(aksesuarGridApiRef.current, 'Aksesuar')} className="!text-[11px] !h-7">Excel</Button>
        <Popover
          content={kolonContent(aksesuarGridApiRef.current, 'aksesuar')}
          title={<span className="!text-[11px] !font-semibold">Kolonlar</span>}
          trigger="click"
        >
          <Button size="small" icon={<SettingOutlined />} className="!h-7 !w-7" />
        </Popover>
        <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={addAksesuarKalem} className="!text-[11px]">
          Satır Ekle
        </Button>
      </div>
      <div className="aksesuar-grid" style={{ height: 300, width: '100%' }}>
        <Dropdown menu={{ items: contextMenuItems('aksesuar') }} trigger={['contextMenu']}>
          <div style={{ height: '100%', width: '100%' }}>
            <AgGridReact<AksesuarRow>
              rowDrag={true}
              animateRows={true}
              rowData={aksesuarKalemler}
              columnDefs={aksesuarColDefs}
              theme={antGridTheme}
              headerHeight={28}
              rowHeight={28}
              getRowId={(p) => p.data.key}
              localeText={agGridLocaleTR}
              defaultColDef={{ resizable: true, sortable: true, cellClass: '!p-1' }}
              onGridReady={(e) => {
                aksesuarGridApiRef.current = e.api
                e.api.sizeColumnsToFit()
                loadKolonlar(e.api, 'aksesuar')
                e.api.addEventListener('firstDataRendered', () => loadKolonlar(e.api, 'aksesuar'))
              }}
              onCellValueChanged={(e) => {
                if (e.data && e.colDef.field) {
                  updateAksesuarKalem(e.data.key, { [e.colDef.field]: e.newValue } as Partial<AksesuarRow>)
                }
              }}
            />
          </div>
        </Dropdown>
      </div>
    </div>
  )

  const nakisContent = (
    <div className="!flex !flex-col !h-full">
      <style>{`.nakis-grid .ant-select-selector { border: none !important; box-shadow: none !important; } .nakis-grid .ag-cell { display: flex; align-items: center; }`}</style>
      <div className="!flex !items-center !justify-end !px-2 !py-1 !gap-1">
        <Button size="small" icon={<DownloadOutlined />} onClick={() => exportCsv(nakisGridApiRef.current, 'Nakis')} className="!text-[11px] !h-7">Excel</Button>
        <Popover
          content={kolonContent(nakisGridApiRef.current, 'nakis')}
          title={<span className="!text-[11px] !font-semibold">Kolonlar</span>}
          trigger="click"
        >
          <Button size="small" icon={<SettingOutlined />} className="!h-7 !w-7" />
        </Popover>
        <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={addNakisKalem} className="!text-[11px]">
          Satır Ekle
        </Button>
      </div>
      <div className="nakis-grid" style={{ height: 300, width: '100%' }}>
        <Dropdown menu={{ items: contextMenuItems('nakis') }} trigger={['contextMenu']}>
          <div style={{ height: '100%', width: '100%' }}>
            <AgGridReact<NakisRow>
              animateRows={true}
              rowData={nakisKalemler}
              columnDefs={nakisColDefs}
              theme={antGridTheme}
              headerHeight={28}
              rowHeight={28}
              getRowId={(p) => p.data.key}
              localeText={agGridLocaleTR}
              defaultColDef={{ resizable: true, sortable: true, cellClass: '!p-1' }}
              onGridReady={(e) => {
                nakisGridApiRef.current = e.api
                e.api.sizeColumnsToFit()
                loadKolonlar(e.api, 'nakis')
                e.api.addEventListener('firstDataRendered', () => loadKolonlar(e.api, 'nakis'))
              }}
              onCellValueChanged={(e) => {
                if (e.data && e.colDef.field) {
                  updateNakisKalem(e.data.key, { [e.colDef.field]: e.newValue } as Partial<NakisRow>)
                }
              }}
            />
          </div>
        </Dropdown>
      </div>
    </div>
  )

  const receteContent = (
    <div className="!flex !flex-col !h-full">
      <div className="!flex !items-center !gap-2 !px-3 !py-2 !border-b !border-gray-200 !bg-gray-50">
        <span className="!text-[11px] !font-semibold !text-[#333] !uppercase">Reçete Detayları</span>
      </div>
      <Tabs
        size="small"
        tabBarGutter={2}
        className={innerTabClass}
        items={[
          { key: 'kumas', label: 'Kumaş', children: kumasContent },
          { key: 'iplik', label: 'İplik', children: iplikContent },
          { key: 'aksesuar', label: 'Aksesuar', children: aksesuarContent },
          { key: 'nakis', label: 'Nakış', children: nakisContent },
        ]}
      />
    </div>
  )

  const orderColumns = useMemo<ColDef<SiparisModelOzet>[]>(
    () => [
      { headerName: 'Order No', field: 'siparisNo', width: 140, minWidth: 120 },
      {
        headerName: 'Tarihi',
        field: 'tarih',
        width: 100,
        valueFormatter: (p) => tarihMetni(p.value as string),
      },
      { headerName: 'Müşteri', field: 'musteri', flex: 1, minWidth: 180 },
      {
        headerName: 'Miktar',
        field: 'miktar',
        width: 110,
        type: 'rightAligned',
        valueFormatter: (p) =>
          Number(p.value ?? 0).toLocaleString('tr-TR', { maximumFractionDigits: 2 }),
      },
    ],
    [],
  )

  const orderToplamMiktar = useMemo(
    () => orderRows.reduce((a, r) => a + (Number(r.miktar) || 0), 0),
    [orderRows],
  )

  const stickerSablonRow = useMemo(() => [{ key: 'sablon', label: 'Model Sticker' }], [])
  const stickerSablonColDefs = useMemo<ColDef<any>[]>(() => [
    { headerName: 'Şablon', field: 'label', width: 140, minWidth: 120, pinned: 'left', sortable: false, filter: false },
    ...bedenler.map((b) => ({
      headerName: b.beden.kod,
      field: `b_${b.bedenId}`,
      width: 100,
      minWidth: 80,
      sortable: false,
      filter: false,
      cellClass: '!p-1 !cursor-pointer',
      cellRenderer: (p: any) => {
        const values = stickerSablon[b.bedenId] ?? Array<string>(STICKER_ADET).fill('')
        const dolu = values.filter((v) => v && v.trim() !== '').length
        return (
          <div className="!flex !items-center !justify-center !gap-1 !h-full">
            <span className={`!inline-block !w-2 !h-2 !rounded-full ${dolu > 0 ? '!bg-[#FF9933]' : '!bg-gray-200'}`} />
            <span className="!text-[11px] !text-gray-500">{dolu > 0 ? `${dolu}/${STICKER_ADET}` : ''}</span>
          </div>
        )
      },
    })),
  ], [bedenler, stickerSablon])

  const stickerContent = (
    <div className="!p-3 !flex !flex-col !gap-2 !h-full">
      <div className="!flex !items-center !justify-between !gap-2">
        <span className="!text-[10px] !text-gray-500">Beden hücresine çift tıklayarak sticker şablonunu düzenleyin</span>
      </div>
      {bedenler.length === 0 ? (
        <div className="!text-[11px] !text-gray-400 !py-6">Önce modele beden ekleyin</div>
      ) : (
        <div style={{ height: 120, width: '100%' }}>
          <AgGridReact
            rowData={stickerSablonRow}
            columnDefs={stickerSablonColDefs}
            theme={antGridTheme}
            localeText={agGridLocaleTR}
            headerHeight={28}
            rowHeight={40}
            getRowId={(p) => p.data.key}
            defaultColDef={{ resizable: true, sortable: false, filter: false }}
            onCellDoubleClicked={(e) => {
              const field = e.colDef.field
              if (!field || !field.startsWith('b_')) return
              const bedenId = Number(field.slice(2))
              if (bedenId) stickerModalAc(bedenId)
            }}
          />
        </div>
      )}
    </div>
  )

  const modelRenkDeleteCol: ColDef<ModelRenkSatir> = {
    colId: 'islem',
    headerName: '',
    width: 40,
    minWidth: 40,
    maxWidth: 40,
    resizable: false,
    sortable: false,
    filter: false,
    cellClass: '!p-0',
    cellRenderer: (p: any) => {
      const row = p.data as ModelRenkSatir | undefined
      if (!row) return null
      return (
        <div className="!flex !items-center !justify-center !h-full !w-full">
          <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => modelRenkSil(row.key)} />
        </div>
      )
    },
  }

  const modelRenkOzetCol: ColDef<ModelRenkSatir> = {
    colId: 'renkOzet',
    headerName: 'Renk',
    width: 220,
    minWidth: 180,
    sortable: false,
    filter: false,
    cellClass: '!p-1 !font-medium',
    cellRenderer: (p: any) => {
      const row = p.data as ModelRenkSatir | undefined
      if (!row) return null
      const v = kumasGruplari
        .map((g) => row.renkler[g.kumasGrupId])
        .find((x) => x && (x.renkId || x.desenId || x.renkAd))
      return (
        <div className="!flex !items-center !gap-2 !h-full">
          <span
            className="!inline-block !w-3.5 !h-3.5 !rounded-sm !border !border-gray-300 !shrink-0"
            style={{ backgroundColor: v?.renkHex || '#fff' }}
          />
          <span className="!text-[11px] !text-[#333]">{v?.renkAd || 'Renk seçilmedi'}</span>
        </div>
      )
    },
  }

  const modelRenkKumasColDefs: ColDef<ModelRenkSatir>[] = [
    modelRenkDeleteCol,
    ...kumasGruplari.map((g) => ({
      colId: `renk_${g.kumasGrupId}`,
      headerName: g.kumasGrup?.kod ?? `#${g.kumasGrupId}`,
      width: 220,
      minWidth: 180,
      sortable: false,
      filter: false,
      cellDataType: false,
      cellClass: '!p-1',
      cellRenderer: (p: any) => {
        const row = p.data as ModelRenkSatir | undefined
        if (!row) return null
        const v = row.renkler[g.kumasGrupId]
        const tip = (g.kumasGrup as any)?.tip ?? 'renk'
        if (tip === 'desen') {
          return (
            <div className="!flex !items-center !gap-2 !h-full">
              <SearchableBaskiDesenSelect
                value={v?.desenId ?? null}
                widthClass="!w-[170px]"
                adGoster={false}
                onChange={(id, rec) => updateModelRenkRenk(row.key, g.kumasGrupId, {
                  renkId: null,
                  renkAd: rec ? `${rec.kod} - ${rec.ad}` : '',
                  renkHex: '',
                  desenId: id ?? null,
                })}
              />
            </div>
          )
        }
        return (
          <div className="!flex !items-center !gap-2 !h-full">
            <span
              className="!inline-block !w-3.5 !h-3.5 !rounded-sm !border !border-gray-300 !shrink-0"
              style={{ backgroundColor: v?.renkHex || '#fff' }}
            />
            <SearchableRenkSelect
              tip={1}
              value={v?.renkId ?? null}
              widthClass="!w-[150px]"
              onChange={(id, rec) => updateModelRenkRenk(row.key, g.kumasGrupId, {
                renkId: id ?? null,
                renkAd: rec ? `${rec.kod} - ${rec.ad}` : '',
                renkHex: rec?.renk ?? '',
                desenId: null,
              })}
            />
          </div>
        )
      },
    })),
  ]

  const makeModelRenkBedenColDefs = (
    kind: 'barkod' | 'aciklama' | 'sticker',
  ): ColDef<ModelRenkSatir>[] => [
    modelRenkDeleteCol,
    modelRenkOzetCol,
    ...bedenler.map((b) => {
      if (kind === 'barkod') {
        return {
          colId: `barkod_${b.bedenId}`,
          field: `barkodlar.${b.bedenId}`,
          headerName: b.beden.kod,
          width: 150,
          minWidth: 120,
          editable: true,
          valueGetter: (p) => p.data?.barkodlar?.[b.bedenId] ?? '',
          valueSetter: (p) => {
            if (!p.data) return false
            p.data.barkodlar = { ...p.data.barkodlar, [b.bedenId]: p.newValue == null ? '' : String(p.newValue) }
            return true
          },
          ...MODEL_BEDEN_HEADER,
        } as ColDef<ModelRenkSatir>
      }
      if (kind === 'aciklama') {
        return {
          colId: `aciklama_${b.bedenId}`,
          field: `aciklamalar.${b.bedenId}`,
          headerName: b.beden.kod,
          width: 240,
          minWidth: 180,
          editable: true,
          valueGetter: (p) => p.data?.aciklamalar?.[b.bedenId] ?? '',
          valueSetter: (p) => {
            if (!p.data) return false
            p.data.aciklamalar = { ...p.data.aciklamalar, [b.bedenId]: p.newValue == null ? '' : String(p.newValue) }
            return true
          },
          ...MODEL_BEDEN_HEADER,
        } as ColDef<ModelRenkSatir>
      }
      return {
        colId: `sticker_${b.bedenId}`,
        field: `sticker_${b.bedenId}`,
        headerName: b.beden.kod,
        width: 100,
        minWidth: 80,
        sortable: false,
        filter: false,
        cellClass: '!p-1 !cursor-pointer',
        cellRenderer: (p: any) => {
          const row = p.data as ModelRenkSatir | undefined
          if (!row) return null
          const values = row.stickerler[b.bedenId] ?? bosModelSticker()
          const dolu = values.filter((v) => v && v.trim() !== '').length
          return (
            <div className="!flex !items-center !justify-center !gap-1 !h-full">
              <span className={`!inline-block !w-2 !h-2 !rounded-full ${dolu > 0 ? '!bg-[#FF9933]' : '!bg-gray-200'}`} />
              <span className="!text-[11px] !text-gray-500">{dolu > 0 ? `${dolu}/${MODEL_STICKER_ADET}` : ''}</span>
            </div>
          )
        },
        ...MODEL_BEDEN_HEADER,
      } as unknown as ColDef<ModelRenkSatir>
    }),
  ]

  const modelRenkBarkodColDefs = makeModelRenkBedenColDefs('barkod')
  const modelRenkAciklamaColDefs = makeModelRenkBedenColDefs('aciklama')
  const modelRenkStickerColDefs = makeModelRenkBedenColDefs('sticker')

  const modelRenkGridProps = {
    rowData: modelRenkleri,
    theme: antGridTheme,
    localeText: agGridLocaleTR,
    headerHeight: 28,
    rowHeight: 34,
    getRowId: (p: any) => p.data.key as string,
    defaultColDef: { resizable: true, sortable: false, filter: false },
    onCellValueChanged: (e: any) => {
      if (e.data) modelRenkSatirGuncelle(e.data as ModelRenkSatir)
    },
  }

  const modelRenkContent = (
    <div className="!flex !flex-col !h-full !min-h-0">
      <div className="!flex !items-center !justify-between !gap-2 !px-3 !py-2 !border-b !border-gray-200 !bg-gray-50 !shrink-0">
        <span className="!text-[10px] !text-gray-500">Model renkleri Kaydet ile kaydedilir; siparişte sağ tık menüsünden aktarılır.</span>
        <Button size="small" type="primary" icon={<PlusOutlined />} onClick={modelRenkEkle} className="!text-[11px]">Renk Ekle</Button>
      </div>
      <Tabs
        size="small"
        tabBarGutter={2}
        className={innerTabClass}
        activeKey={modelRenkAltTab}
        onChange={(k) => setModelRenkAltTab(k as 'renkler' | 'barkod' | 'aciklama' | 'sticker')}
        items={[
          {
            key: 'renkler',
            label: 'Renkler',
            children: (
              <div className="!p-3 !flex !flex-col !gap-2 !h-full !min-h-0">
                {kumasGruplari.length === 0 ? (
                  <div className="!text-[11px] !text-gray-400 !py-6">Genel sekmesinden önce modele kumaş grubu ekleyin</div>
                ) : (
                  <div style={{ height: 'calc(100vh - 330px)', minHeight: 220, width: '100%' }} className="model-renk-grid">
                    <AgGridReact<ModelRenkSatir> {...modelRenkGridProps} columnDefs={modelRenkKumasColDefs} />
                  </div>
                )}
              </div>
            ),
          },
          {
            key: 'barkod',
            label: 'Barkod',
            children: (
              <div className="!p-3 !flex !flex-col !gap-2 !h-full !min-h-0">
                {bedenler.length === 0 ? (
                  <div className="!text-[11px] !text-gray-400 !py-6">Önce modele beden ekleyin</div>
                ) : (
                  <div style={{ height: 'calc(100vh - 330px)', minHeight: 220, width: '100%' }} className="model-renk-grid">
                    <AgGridReact<ModelRenkSatir> {...modelRenkGridProps} columnDefs={modelRenkBarkodColDefs} />
                  </div>
                )}
              </div>
            ),
          },
          {
            key: 'aciklama',
            label: 'Açıklamalar',
            children: (
              <div className="!p-3 !flex !flex-col !gap-2 !h-full !min-h-0">
                {bedenler.length === 0 ? (
                  <div className="!text-[11px] !text-gray-400 !py-6">Önce modele beden ekleyin</div>
                ) : (
                  <div style={{ height: 'calc(100vh - 330px)', minHeight: 220, width: '100%' }} className="model-renk-grid">
                    <AgGridReact<ModelRenkSatir> {...modelRenkGridProps} columnDefs={modelRenkAciklamaColDefs} />
                  </div>
                )}
              </div>
            ),
          },
          {
            key: 'sticker',
            label: 'Sticker',
            children: (
              <div className="!p-3 !flex !flex-col !gap-2 !h-full !min-h-0">
                <span className="!text-[10px] !text-gray-500">Beden hücresine çift tıklayarak sticker değerlerini düzenleyin</span>
                {bedenler.length === 0 ? (
                  <div className="!text-[11px] !text-gray-400 !py-6">Önce modele beden ekleyin</div>
                ) : (
                  <div style={{ height: 'calc(100vh - 350px)', minHeight: 200, width: '100%' }} className="model-renk-grid">
                    <AgGridReact<ModelRenkSatir>
                      {...modelRenkGridProps}
                      columnDefs={modelRenkStickerColDefs}
                      onCellDoubleClicked={(e) => {
                        const field = e.colDef.field
                        if (!field || !field.startsWith('sticker_')) return
                        const bedenId = Number(field.slice(8))
                        if (bedenId && e.data) modelRenkStickerAc(e.data.key, bedenId)
                      }}
                    />
                  </div>
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  )

  const orderContent = (
    <div className="!p-3">
      <div className="!flex !justify-end !mb-1">
        <span className="!text-[10px] !text-gray-400">Satıra çift tıklayarak siparişi açabilirsiniz</span>
      </div>
      <div style={{ height: 'calc(100vh - 280px)', minHeight: 240, width: '100%' }}>
        <AgGridReact
          rowData={orderRows}
          columnDefs={orderColumns}
          theme={antGridTheme}
          localeText={agGridLocaleTR}
          headerHeight={32}
          rowHeight={26}
          loading={orderLoading}
          getRowId={(p) => String(p.data.id)}
          defaultColDef={{ resizable: true, sortable: true, filter: true }}
          pinnedBottomRowData={[
            { id: 0, siparisNo: `Toplam (${orderRows.length})`, tarih: '', musteri: null, miktar: orderToplamMiktar },
          ]}
          onRowDoubleClicked={(e) => {
            if (e.data) onOpenSiparis?.(e.data.id, e.data.siparisNo)
          }}
        />
      </div>
    </div>
  )

  const eklerContent = (
    <div className="!overflow-y-auto !overflow-x-hidden !h-full !max-h-[calc(100vh-140px)]">
      <Row gutter={16} className="!h-full">
        <Col span={6}>
          <div className="!border !border-gray-200 !rounded-sm !p-3 !h-full !flex !flex-col !gap-2">
            <Button size="small" type="primary" icon={<UploadOutlined />} onClick={handleDosyaSec} className="!text-[11px]">
              Döküman Seç
            </Button>
            <input ref={fileInputRef} type="file" multiple className="!hidden" onChange={handleFileChange} />
            <div className="!flex-1 !overflow-y-auto !space-y-1.5">
              {ekList.length === 0 && dosyalar.length === 0 ? (
                <span className="!text-[11px] !text-gray-400">Henüz dosya seçilmedi</span>
              ) : (
                <>
                  {ekList.map((ek) => (
                    <div key={`ek-${ek.id}`} className={`!flex !items-center !gap-2 !border !rounded !p-1.5 !cursor-pointer ${selectedDosya?.type === 'existing' && selectedDosya.ek.id === ek.id ? '!border-blue-400 !bg-blue-50' : '!border-gray-100 !bg-gray-50 hover:!bg-gray-100'}`} onClick={() => setSelectedDosya({ type: 'existing', ek })}>
                      {ek.mimetype.startsWith('image/') ? (
                        <img src={malzemeEkApi.getDosyaUrl(ek.id)} alt={ek.dosyaAdi} className="!w-12 !h-12 !object-cover !rounded !shrink-0" />
                      ) : (
                        <div className="!w-12 !h-12 !flex !items-center !justify-center !text-[26px] !text-gray-300 !shrink-0">📄</div>
                      )}
                      <div className="!flex-1 !min-w-0">
                        <span className="!text-[10px] !text-gray-600 !truncate !block">{ek.dosyaAdi}</span>
                        <span className="!text-[9px] !text-gray-400">{(ek.boyut / 1024).toFixed(1)} KB</span>
                      </div>
                      <DeleteOutlined className="!text-[11px] !text-red-400 !cursor-pointer !shrink-0" onClick={(e) => { e.stopPropagation(); removeExistingDosya(ek.id) }} />
                    </div>
                  ))}
                  {dosyalar.map((f, i) => (
                    <div key={`pending-${i}`} className={`!flex !items-center !gap-2 !border !rounded !p-1.5 !cursor-pointer ${selectedDosya?.type === 'pending' && selectedDosya.file === f ? '!border-blue-400 !bg-blue-50' : '!border-gray-100 !bg-gray-50 hover:!bg-gray-100'}`} onClick={() => setSelectedDosya({ type: 'pending', file: f })}>
                      {f.type.startsWith('image/') ? (
                        <img src={URL.createObjectURL(f)} alt={f.name} className="!w-12 !h-12 !object-cover !rounded !shrink-0" />
                      ) : (
                        <div className="!w-12 !h-12 !flex !items-center !justify-center !text-[26px] !text-gray-300 !shrink-0">📄</div>
                      )}
                      <div className="!flex-1 !min-w-0">
                        <span className="!text-[10px] !text-gray-600 !truncate !block">{f.name}</span>
                        <span className="!text-[9px] !text-orange-400">Kaydedilmedi</span>
                      </div>
                      <DeleteOutlined className="!text-[11px] !text-red-400 !cursor-pointer !shrink-0" onClick={(e) => { e.stopPropagation(); removePendingDosya(i) }} />
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </Col>
        <Col span={18}>
          <div className="!border !border-gray-200 !rounded-sm !p-3 !h-full !flex !items-center !justify-center !overflow-hidden !min-h-0">
            {selectedDosya ? (
              selectedDosya.type === 'pending' && selectedDosya.file.type.startsWith('image/') ? (
                <img src={URL.createObjectURL(selectedDosya.file)} alt={selectedDosya.file.name} className="!max-w-full !max-h-full !object-contain" />
              ) : selectedDosya.type === 'existing' && selectedDosya.ek.mimetype.startsWith('image/') ? (
                <img src={malzemeEkApi.getDosyaUrl(selectedDosya.ek.id)} alt={selectedDosya.ek.dosyaAdi} className="!max-w-full !max-h-full !object-contain" />
              ) : (
                <span className="!text-[11px] !text-gray-400">
                  {selectedDosya.type === 'pending' ? selectedDosya.file.name : selectedDosya.ek.dosyaAdi}
                </span>
              )
            ) : (
              <span className="!text-[11px] !text-gray-400">Bir dosya seçin</span>
            )}
          </div>
        </Col>
      </Row>
    </div>
  )

  const aciklamaContent = (
    <div className="!p-3 !h-full !flex !flex-col !min-h-0">
      <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-2 !shrink-0">Model Açıklaması</div>
      <div className="!flex-1 !flex !flex-col !min-h-0 !border !border-gray-200 !rounded-sm !overflow-hidden">
        <RichTextEditor
          value={model?.aciklama ?? ''}
          onChange={(html) => set('aciklama', html)}
          placeholder="Model ile ilgili açıklama yazın..."
        />
      </div>
    </div>
  )

  return (
    <div className="!h-full !flex !flex-col">
      <div className="!bg-white !border !border-gray-200 !rounded-sm !flex-1 !flex !flex-col !overflow-hidden">
        <CardToolbar buttons={toolbarButtons} />
        <Spin spinning={loading} className="!flex-1 !flex !flex-col !min-h-0 [&_.ant-spin-container]:!flex-1 [&_.ant-spin-container]:!flex [&_.ant-spin-container]:!flex-col [&_.ant-spin-container]:!min-h-0">
          <Dropdown menu={{ items: kopyaMenuItems }} trigger={['contextMenu']}>
            <div className="!flex !items-center !gap-4 !px-3 !py-2 !border-b !border-gray-200 !flex-shrink-0">
              <div className="!flex !items-center !gap-1.5">
                <label className="!text-[11px] !font-semibold !text-[#333] !uppercase !w-12">Kodu</label>
                <Input size="small" value={model?.kod ?? ''} onChange={(e) => set('kod', e.target.value)} className="!w-32 !text-[11px]" />
              </div>
              <div className="!flex !items-center !gap-1.5">
                <label className="!text-[11px] !font-semibold !text-[#333] !uppercase !w-8">Adı</label>
                <Input size="small" value={model?.ad ?? ''} onChange={(e) => set('ad', e.target.value)} className="!w-[200px] !text-[11px]" />
              </div>
            </div>
          </Dropdown>

          <Tabs
            size="small"
            tabBarGutter={2}
            className={tabClass}
            items={[
              { key: 'genel', label: 'Genel', children: genelContent },
              { key: 'aciklama', label: 'Açıklama', children: aciklamaContent },
              { key: 'olcu', label: 'Ölçü Tablosu', children: olcuContent },
              { key: 'recete', label: 'Reçete Detayı', children: receteContent },
              { key: 'modelRenk', label: 'Model Renkleri', children: modelRenkContent },
              { key: 'sticker', label: 'Sticker Detayları', children: stickerContent },
              { key: 'order', label: 'Order Bilgileri', children: orderContent },
              { key: 'ekler', label: 'Ekler', children: eklerContent },
            ]}
          />
        </Spin>
      </div>

      <Modal
        title={<span className="!text-[11px] !font-semibold">Modeli Kopyala</span>}
        open={kopyaModalAcik}
        onOk={handleKopyala}
        confirmLoading={kopyaLoading}
        onCancel={() => setKopyaModalAcik(false)}
        width={360}
        okText="Kopyala"
        cancelText="İptal"
        okButtonProps={{ size: 'small', className: '!text-[11px]' }}
        cancelButtonProps={{ size: 'small', className: '!text-[11px]' }}
      >
        <div className="!flex !flex-col !gap-2 !py-1">
          <div className="!text-[11px] !text-gray-500">
            Kaynak: {model?.kod} - {model?.ad}
          </div>
          <label className="!text-[11px] !font-semibold !text-[#333]">Yeni Kod</label>
          <Input size="small" value={kopyaKod} onChange={(e) => setKopyaKod(e.target.value)} className="!text-[11px]" />
          <label className="!text-[11px] !font-semibold !text-[#333]">Yeni Ad</label>
          <Input size="small" value={kopyaAd} onChange={(e) => setKopyaAd(e.target.value)} className="!text-[11px]" />
          <div className="!text-[10px] !text-gray-400">
            Reçete/ölçü, bedenler, kumaş grupları ve model renkleri kopyalanır. Ek dosyalar kopyalanmaz.
          </div>
        </div>
      </Modal>

      <Modal
        title={<span className="!text-[11px] !font-semibold">Beden Miktarları</span>}
        open={bedenModalVisible}
        onOk={saveBedenModal}
        onCancel={() => setBedenModalVisible(false)}
        width={350}
        okText="Kaydet"
        cancelText="İptal"
        okButtonProps={{ size: 'small', className: '!text-[11px]' }}
        cancelButtonProps={{ size: 'small', className: '!text-[11px]' }}
      >
        <div className="!py-2">
          {bedenler.length === 0 ? (
            <div className="!text-[11px] !text-gray-400">Henüz beden eklenmemiş</div>
          ) : (
            <table className="!w-full !text-[11px]">
              <thead>
                <tr className="!border-b !border-gray-200">
                  <th className="!text-left !font-semibold !text-[#333] !pb-1.5 !w-20">Beden</th>
                  <th className="!text-left !font-semibold !text-[#333] !pb-1.5">Miktar</th>
                </tr>
              </thead>
              <tbody>
                {bedenler.map((b) => (
                  <tr key={b.id} className="!border-b !border-gray-50">
                    <td className="!py-1.5 !text-[#333]">{b.beden.kod}</td>
                    <td className="!py-1.5">
                      <input
                        type="text"
                        inputMode="decimal"
                        className="!w-full !h-[24px] !text-[11px] !border !border-gray-300 !rounded !px-2 !box-border"
                        value={bedenModalValues[b.bedenId] !== undefined ? bedenModalValues[b.bedenId] : ''}
                        onChange={(e) => {
                          const raw = e.target.value
                          if (/^[0-9]*[.,]?[0-9]*$/.test(raw)) {
                            setBedenModalValues((prev) => ({ ...prev, [b.bedenId]: raw }))
                          }
                        }}
                        onBlur={() => {
                          const val = bedenModalValues[b.bedenId]
                          if (!val || val.trim() === '') return
                          const normalized = val.replace(',', '.')
                          const num = parseFloat(normalized)
                          if (isNaN(num)) {
                            setBedenModalValues((prev) => {
                              const next = { ...prev }
                              delete next[b.bedenId]
                              return next
                            })
                            return
                          }
                          setBedenModalValues((prev) => ({ ...prev, [b.bedenId]: num.toFixed(4).replace('.', ',') }))
                        }}
                        placeholder="0,000"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {bedenler.length > 0 && (
            <div className="!flex !justify-end !mt-2">
              <button
                type="button"
                className="!text-[11px] !px-3 !py-1 !bg-blue-50 !text-blue-700 !border !border-blue-200 !rounded hover:!bg-blue-100 !cursor-pointer"
                onClick={() => {
                  setBedenModalValues((prev) => {
                    const entries = Object.entries(prev)
                    const firstVal = entries.length > 0 ? entries[0][1] : ''
                    if (!firstVal) return prev
                    const next: Record<number, string> = {}
                    bedenler.forEach((b) => { next[b.bedenId] = firstVal })
                    return next
                  })
                }}
              >
                Tümüne uygula
              </button>
            </div>
          )}
        </div>
      </Modal>
      <Modal
        title={<span className="!text-[11px] !font-semibold">Renk Seçimi (Çoklu)</span>}
        open={renkModalVisible}
        onOk={saveRenkModal}
        onCancel={() => { setRenkModalVisible(false); setRenkModalRowKey(null) }}
        width={520}
        destroyOnHidden
        okText="Kaydet"
        cancelText="İptal"
        okButtonProps={{ size: 'small', className: '!text-[11px]' }}
        cancelButtonProps={{ size: 'small', className: '!text-[11px]' }}
      >
        <div className="!py-2">
          <Input
            size="small"
            placeholder="Renk ara (kod/ad)"
            value={renkModalArama}
            onChange={(e) => setRenkModalArama(e.target.value)}
            className="!mb-2 !text-[11px]"
            allowClear
          />
          {renkModalSecili.length > 0 && (
            <div className="!mb-2 !flex !flex-wrap !gap-1">
              {renkModalSecili.map((id) => {
                const r = renkModalOptions.find((x) => x.id === id)
                return (
                  <span key={id} className="!inline-flex !items-center !gap-1 !px-1.5 !py-0.5 !bg-[#f5f5f5] !border !border-gray-200 !rounded !text-[10px]">
                    <span className="!inline-block !w-2.5 !h-2.5 !rounded-sm !border !border-gray-300" style={{ backgroundColor: r?.renk || '#fff' }} />
                    {r?.kod ?? id}
                    <button type="button" className="!text-gray-400 hover:!text-red-500 !leading-none" onClick={() => setRenkModalSecili((prev) => prev.filter((x) => x !== id))}>×</button>
                  </span>
                )
              })}
            </div>
          )}
          {renkModalLoading ? (
            <div className="!py-4 !text-center"><Spin size="small" /></div>
          ) : (() => {
            const q = renkModalArama.trim().toLowerCase()
            const filtered = renkModalOptions.filter((r) => !q || `${r.kod} ${r.ad}`.toLowerCase().includes(q))
            const shown = filtered.slice(0, 120)
            return (
              <>
                <div className="!max-h-[320px] !overflow-auto !border !border-gray-200 !rounded-sm">
                  {shown.map((r) => {
                    const checked = renkModalSecili.includes(r.id)
                    return (
                      <label key={r.id} className="!flex !items-center !gap-2 !px-2 !py-1 hover:!bg-gray-50 !cursor-pointer !text-[11px]">
                        <Checkbox
                          checked={checked}
                          onChange={(e) => {
                            setRenkModalSecili((prev) => e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id))
                          }}
                        />
                        <span className="!inline-block !w-3 !h-3 !rounded-sm !border !border-gray-300 !shrink-0" style={{ backgroundColor: r.renk || '#fff' }} />
                        <span className="!font-medium">{r.kod}</span>
                        <span className="!text-gray-500 !truncate">{r.ad}</span>
                      </label>
                    )
                  })}
                  {shown.length === 0 && <div className="!px-2 !py-3 !text-[11px] !text-gray-400">Sonuç yok</div>}
                </div>
                {filtered.length > shown.length && (
                  <div className="!mt-1 !text-[10px] !text-gray-400">{filtered.length - shown.length} sonuç daha — aramayı daraltın</div>
                )}
              </>
            )
          })()}
          <div className="!mt-2 !text-[10px] !text-gray-500">Seçili: {renkModalSecili.length}</div>
        </div>
      </Modal>
      <Modal
        title={<span className="!text-[11px] !font-semibold">Sticker Şablonu — {bedenler.find((b) => b.bedenId === stickerModalBedenId)?.beden.kod ?? ''}</span>}
        open={stickerModalBedenId != null}
        onCancel={stickerModalIptal}
        footer={[
          <Button key="tumu" size="small" onClick={stickerTumuneUygula} className="!text-[11px]">Tümüne Uygula</Button>,
          <Button key="iptal" size="small" onClick={stickerModalIptal} className="!text-[11px]">İptal</Button>,
          <Button key="tamam" size="small" type="primary" onClick={() => stickerSablonKaydet(true)} loading={stickerSablonKaydediyor} className="!text-[11px]">Tamam</Button>,
        ]}
        width={480}
      >
        {stickerModalBedenId != null && (
          <div className="!flex !flex-col !gap-2 !max-h-[60vh] !overflow-auto">
            {Array.from({ length: STICKER_ADET }, (_, i) => (
              <div key={i} className="!flex !items-center !gap-3">
                <span className="!w-24 !text-[11px] !font-semibold !text-[#333] !shrink-0">Sticker-{i + 1}</span>
                <Input
                  size="small"
                  value={stickerDegerleri(stickerModalBedenId)[i] ?? ''}
                  onChange={(e) => stickerDegerGuncelle(stickerModalBedenId, i, e.target.value)}
                  className="!text-[11px]"
                  placeholder={`Sticker-${i + 1} değeri`}
                />
              </div>
            ))}
          </div>
        )}
      </Modal>
      <Modal
        title={<span className="!text-[11px] !font-semibold">Model Sticker — {modelRenkStickerModal ? `${modelRenkOzet(modelRenkleri.find((r) => r.key === modelRenkStickerModal.rowKey) ?? { key: '', renkler: {}, aciklamalar: {}, barkodlar: {}, stickerler: {} })} / ${bedenler.find((b) => b.bedenId === modelRenkStickerModal.bedenId)?.beden.kod ?? ''}` : ''}</span>}
        open={modelRenkStickerModal != null}
        onCancel={() => setModelRenkStickerModal(null)}
        footer={[
          <Button key="tumu" size="small" onClick={modelRenkStickerTumuneUygula} className="!text-[11px]">Tümüne Uygula</Button>,
          <Button key="tamam" size="small" type="primary" onClick={() => setModelRenkStickerModal(null)} className="!text-[11px]">Tamam</Button>,
        ]}
        width={480}
      >
        {modelRenkStickerModal != null && (
          <div className="!flex !flex-col !gap-2 !max-h-[60vh] !overflow-auto">
            {Array.from({ length: MODEL_STICKER_ADET }, (_, i) => (
              <div key={i} className="!flex !items-center !gap-3">
                <span className="!w-24 !text-[11px] !font-semibold !text-[#333] !shrink-0">Sticker-{i + 1}</span>
                <Input
                  size="small"
                  value={modelRenkStickerDegerleri(modelRenkStickerModal.rowKey, modelRenkStickerModal.bedenId)[i] ?? ''}
                  onChange={(e) => modelRenkStickerGuncelle(modelRenkStickerModal.rowKey, modelRenkStickerModal.bedenId, i, e.target.value)}
                  onFocus={() => setModelRenkStickerLastEdited(i)}
                  className="!text-[11px]"
                  placeholder={`Sticker-${i + 1} değeri`}
                />
              </div>
            ))}
          </div>
        )}
      </Modal>
      <RaporSecimModal
        open={raporModalAcik}
        ekranAdi="model-kartlari"
        parametreler={model?.id ? { id: model.id } : undefined}
        onCancel={() => setRaporModalAcik(false)}
      />
    </div>
  )
}

function FormField({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="!flex !items-center !gap-2">
      <label className={`!text-[10px] !font-semibold !uppercase !w-28 !text-right !shrink-0 ${required ? '!text-red-500' : '!text-[#333]'}`}>
        {label}
      </label>
      {children}
    </div>
  )
}
