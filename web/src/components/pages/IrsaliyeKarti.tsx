'use client'

import { Input, InputNumber, DatePicker, Select, Button, App, Spin, Popconfirm, Tooltip, Popover, Checkbox, Modal, Dropdown, Tag, Switch, Tabs, Table } from 'antd'
import type { MenuProps } from 'antd'
import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { AgGridReact } from 'ag-grid-react'
import { ModuleRegistry, AllCommunityModule, themeQuartz } from 'ag-grid-community'
import type { ColDef, GridApi, CellFocusedEvent } from 'ag-grid-community'
import dayjs from 'dayjs'
import { PlusOutlined, DeleteOutlined, SettingOutlined, SearchOutlined, FileTextOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons'
import CardToolbar, { createToolbarButtons } from '@/components/shared/CardToolbar'
import SearchableCariSelect from '@/components/shared/SearchableCariSelect'
import SearchableDepoSelect from '@/components/shared/SearchableDepoSelect'
import SearchableNakliyeciSelect from '@/components/shared/SearchableNakliyeciSelect'
import SearchableMalzemeSelect from '@/components/shared/SearchableMalzemeSelect'
import SearchableRenkSelect from '@/components/shared/SearchableRenkSelect'
import { irsaliyeApi, type Irsaliye, type IrsaliyeKalem, type IrsaliyeFormData } from '@/lib/irsaliye-api'
import { eIrsaliyeApi } from '@/lib/e-irsaliye-api'
import { hataMetni } from '@/lib/hata'
import EIrsaliyeOnizlemeModal from './EIrsaliyeOnizlemeModal'
import { kullaniciApi } from '@/lib/kullanici-api'
import { nakliyeciApi } from '@/lib/nakliyeci-api'
import { islemApi, type Islem } from '@/lib/islem-api'
import { faturaApi } from '@/lib/fatura-api'
import { dovizApi, kurDegeri, type Doviz } from '@/lib/doviz-api'
import { kaliteKontrolApi, type KaliteKontrolKalemDetay } from '@/lib/kalite-kontrol-api'
import { fasonTipiApi } from '@/lib/fason-tipi-api'
import { uretimHareketApi, type HizmetAdayi } from '@/lib/uretim-hareket-api'
import { malzemeApi, type Malzeme } from '@/lib/malzeme-api'
import { bedenKodlariGetir } from '@/lib/beden-api'
import { cariHesapApi } from '@/lib/cari-hesap-api'
import { depoApi } from '@/lib/depo-api'
import { depoBarkodApi, type DepoBarkodSatir } from '@/lib/depo-bazli-stok-api'
import { agGridLocaleTR } from '@/lib/ag-grid-locale'
import { kalemMiktarBilgisi, type MiktarBirimi } from '@/lib/miktar'
import { kolonSecimiApi, type KolonKaydi } from '@/lib/kolon-secimi-api'
import { applyKolonDurumu } from '@/lib/kolon-durumu'
import { useKirli } from '@/lib/kirli'
import { ekranYetkisi } from '@/lib/yetki'
import { useAuth } from '@/context/AuthContext'
import RaporSecimModal from '@/components/shared/RaporSecimModal'

ModuleRegistry.registerModules([AllCommunityModule])

// Ham stok tahsisine kaynak olabilen giriş fişleri (tedarik tahsis kaynaklarıyla aynı küme).
const HAM_STOK_GIRIS_TIPLERI = new Set([
  '1', '5', '6', '9', '10', '11', '16', '17', '18', '20', '21', '22', '40', '101',
  '122', '124', '125', '133', '139',
])

// e-İrsaliye sekmesi satış irsaliyelerinin tamamında görünür (sunucu izin listesiyle aynı).
const satisEIrsaliyeTipleri = new Set(['2', '3', '4', '8', '12', '23', '120', '121', '123', '125', '126', '134', '138', '192'])
const TL_KODLARI = new Set(['', 'TL', 'TRY'])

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

interface IrsaliyeKartiProps {
  irsaliyeTipi?: string
  fasonTipiId?: number | null
  id?: number
  ekranAdi?: string
  onDeleted?: (irsaliyeTipi: string) => void
  /** Kaydedilmemiş değişiklik durumu AppLayout'taki sekme rozeti için bildirilir. */
  onKirliChange?: (kirli: boolean) => void
  baslangicKalemler?: IrsaliyeBaslangicKalem[]
  /** 202'den 134 açılırken taşınan talimat id'si (kaydederken talimatId yazılır). */
  baslangicTalimatId?: number | null
  onCreateIrsaliye?: (irsaliyeTipi: string, kalemler: IrsaliyeBaslangicKalem[], fasonTipiId?: number | null, talimatId?: number | null) => void
  onCreateFatura?: (info: { faturaTipi: string; irsaliyeIds: number[]; fasonTipiId?: number | null }) => void
  onOpenFatura?: (info: { id: number; faturaTipi: string; faturaNo: string }) => void
  onOpenIrsaliye?: (info: { id: number; irsaliyeTipi: string; irsaliyeNo: string }) => void
}

export interface IrsaliyeBaslangicKalem {
  malzemeKod: string
  malzemeAd: string
  miktar: number
  /** Kaynaktaki brüt miktar (miktar = net). Yoksa hedefte net ile eşitlenir. */
  brutMiktar?: number | null
  /** Kaynaktaki brüt ölçüler — birimden bağımsız taşınır. */
  brutKg?: number | null
  brutMt?: number | null
  /** Net ölçüler (barkod/KK aktarımında). */
  netKg?: number | null
  netMt?: number | null
  adet?: number | null
  birim: string
  birimFiyat?: number
  cariHesapKod?: string
  depoKod?: string
  aciklama: string
  siparisKalemId: number | null
  /** Parti/lot no (girişlerde girilir, aktarımda taşınır). */
  partiNo?: string | null
  /** Kaynak irsaliye kalem id'si (202→134 aktarımında 202'nin kalem id'si). */
  kaynakKalemId?: number | null
  /** Fason kumaş bilgileri: talimattan çıkışa taşınır. */
  istenenGram?: number | null
  ebat?: string | null
  topSayisi?: number | null
  boyahaneRenkId?: number | null
  boyahaneRenkKod?: string
  boyahaneRenkAd?: string
  varyant1RenkId?: number | null
  varyant1RenkKod?: string | null
  varyant1RenkAd?: string | null
  bedenId?: number | null
  bedenKod?: string | null
  /** Barkod (KK/Depo barkod). */
  barkod?: string | null
  /** Tek satır + alt tablo: kaynak barkod detayları (barkod stok raporundan 134). */
  barkodDetaylari?: {
    barkod: string
    partiNo: string
    topNo: number | null
    kg: number
    mt: number
    adet: number
    miktar: number
    birim: string
  }[]
  /** Birleşmiş satırın sipariş/model dağılımı (planlamadan gelir, salt-okunur). */
  tahsis?: KalemTahsis[]
  /** Satıra seçilen prosesler (sıralı). */
  prosesler?: KalemProses[]
}

/** 202 talimat satırındaki miktarın hangi sipariş/model ihtiyacından geldiği. */
export interface KalemTahsis {
  siparisKalemId: number | null
  siparisNo: string
  modelKod: string
  miktar: number
  bedenId?: number | null
  bedenKod?: string | null
}

/** Satıra seçilen proses (İşlem kartı + satırdaki sıra). */
export interface KalemProses {
  islemId: number
  ad: string
  sira: number
}

/** Prosesleri sıraya göre 'ad, ad' metnine çevirir (grid + form görüntüleme). */
export function prosesAdlariGetir(prosesler: KalemProses[] | undefined): string {
  return [...(prosesler ?? [])].sort((a, b) => a.sira - b.sira).map((p) => p.ad).join(', ')
}

/**
 * Aynı kumaş + renk + partideki başlangıç kalemlerini tek satırda birleştirir (anahtar:
 * malzemeKod + varyant1RenkId + birim + partiNo + kaynakKalemId), miktarları toplar,
 * kaynakları tahsis listesinde saklar. kaynakKalemId anahtara dahildir: farklı
 * kaynaklardan gelen satırlar birleşmez, böylece 202 → 134 kalan takibi bozulmaz.
 * Tahsis salt-okunurdur; satır miktarı sonradan değişirse Tahsis Detayları modalı
 * farkı uyarı olarak gösterir.
 */
export function baslangicKalemleriBirlestir(kalemler: IrsaliyeBaslangicKalem[]): IrsaliyeBaslangicKalem[] {
  const gruplar = new Map<string, IrsaliyeBaslangicKalem>()
  for (const k of kalemler) {
    const anahtar = `${k.malzemeKod}||${k.varyant1RenkId ?? ''}||${k.bedenId ?? ''}||${k.birim}||${k.partiNo ?? ''}||${k.kaynakKalemId ?? ''}`
    const mevcut = gruplar.get(anahtar)
    if (!mevcut) {
      gruplar.set(anahtar, { ...k, tahsis: [...(k.tahsis ?? [])] })
      continue
    }
    mevcut.miktar = (Number(mevcut.miktar) || 0) + (Number(k.miktar) || 0)
    mevcut.tahsis = [...(mevcut.tahsis ?? []), ...(k.tahsis ?? [])]
    mevcut.barkodDetaylari = [...(mevcut.barkodDetaylari ?? []), ...(k.barkodDetaylari ?? [])]
    const parcalar = [...(mevcut.aciklama ?? '').split(' + '), ...(k.aciklama ?? '').split(' + ')].filter(Boolean)
    mevcut.aciklama = [...new Set(parcalar)].join(' + ')
    if (mevcut.siparisKalemId !== k.siparisKalemId) mevcut.siparisKalemId = null
    // Prosesler birleşir (aynı proses teklenir, ilk görülen sıra korunur).
    for (const p of k.prosesler ?? []) {
      if (!(mevcut.prosesler ?? []).some((x) => x.islemId === p.islemId)) {
        mevcut.prosesler = [...(mevcut.prosesler ?? []), { ...p }]
      }
    }
  }
  return [...gruplar.values()]
}
/**
 * Aynı kumaş koduna sahip başlangıç kalemlerini tek satırda kümüler (ham satın alma
 * için). Anahtar: malzemeKod + birim + kaynakKalemId. Kaynak anahtara dahildir:
 * farklı 202/planlama satırları birleşmez, kaynak takibi korunur.
 */
export function baslangicKalemleriKumule(kalemler: IrsaliyeBaslangicKalem[]): IrsaliyeBaslangicKalem[] {
  const gruplar = new Map<string, IrsaliyeBaslangicKalem>()
  for (const k of kalemler) {
    const anahtar = `${k.malzemeKod}||${k.birim}||${k.kaynakKalemId ?? ''}`
    const mevcut = gruplar.get(anahtar)
    if (!mevcut) {
      gruplar.set(anahtar, { ...k, tahsis: [...(k.tahsis ?? [])] })
      continue
    }
    mevcut.miktar = (Number(mevcut.miktar) || 0) + (Number(k.miktar) || 0)
    mevcut.tahsis = [...(mevcut.tahsis ?? []), ...(k.tahsis ?? [])]
    mevcut.barkodDetaylari = [...(mevcut.barkodDetaylari ?? []), ...(k.barkodDetaylari ?? [])]
    const parcalar = [...(mevcut.aciklama ?? '').split(' + '), ...(k.aciklama ?? '').split(' + ')].filter(Boolean)
    mevcut.aciklama = [...new Set(parcalar)].join(' + ')
    if (mevcut.siparisKalemId !== k.siparisKalemId) mevcut.siparisKalemId = null
    for (const p of k.prosesler ?? []) {
      if (!(mevcut.prosesler ?? []).some((x) => x.islemId === p.islemId)) {
        mevcut.prosesler = [...(mevcut.prosesler ?? []), { ...p }]
      }
    }
  }
  return [...gruplar.values()]
}

interface KalemRow {
  key: string
  /** Kalem satırının kalıcı kimliği (DB uuid). Kayıtta korunur → FK bağları bozulmaz. */
  uuid: string | null
  tip: string
  malzemeKod: string
  malzemeAd: string
  barkod: string
  partiNo: string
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
  siparisKalemId: number | null
  /** Satırın kendi DB id'si (kayıtlı fişlerde; aktarımda kaynak id olur). */
  kalemId: number | null
  /** Kaynak irsaliye kalem id'si (bu satır hangi satırdan üretildi). */
  kaynakKalemId: number | null
  /** Hizmet satırının bağlandığı üretim hareketi. */
  uretimHareketId: number | null
  /** Hizmet satırının sipariş/model/beden/ilk renk bilgileri (134; canlı, salt-okunur). */
  siparisNo?: string
  modelKod?: string
  modelAd?: string
  beden?: string
  ilkRenk?: string
  /** Fason kumaş bilgileri: istenen gramaj, ebat, top sayısı. */
  istenenGram: number
  ebat: string
  topSayisi: number
  /** Boyahane Renk Kartı (Renk.tip=2): fason hedef rengi. varyant2 = desen (sonraki aşama). */
  boyahaneRenkId: number | null
  boyahaneRenkKod: string
  boyahaneRenkAd: string
  varyant1RenkId: number | null
  varyant1RenkKod: string
  varyant1RenkAd: string
  bedenId: number | null
  bedenKod: string
  fire: number | null
  /** Kalite kontrol gerekmez mi? (11-Fasondan Giriş). true ise kalem "Kalite Bekleyen" listesine girmez. */
  kaliteYapilmayacak: boolean
  /** 11-Fasondan Giriş kaleminin kendi DB id'si (KK barkod detaylarını çekmek için). */
  kalemDbId?: number | null
  /** KK barkod bu kaleme bağlı mı? true ise sanal alanlar KK toplamından, false ise kullanıcı girişinden gelir. */
  kkBarkodVar: boolean
  /** Sanal/readonly karşılaştırma: KK barkod yoksa ilk giriş, varsa KK toplamı. Stoğu etkilemez. */
  sanalKg?: number
  sanalMt?: number
  sanalAdet?: number
  /** Sanal/readonly top sayısı: KK barkod yoksa ilk giriş değeri, varsa bağlı barkod sayısı. Stoğu etkilemez. */
  sanalTopSayisi?: number
  /** Birleşmiş satırın sipariş/model dağılımı (salt-okunur tahsis detayı). */
  tahsis: KalemTahsis[]
  /** Serbest ham stoktan sipariş kalemine yapılan elle tahsisler (salt-okunur). */
  hamStokTahsis: KalemTahsis[]
  /** Satıra seçilen prosesler (sıralı). */
  prosesler: KalemProses[]
  /** 134 barkod seçimi: tek satırda birden fazla top/barkod detayı (UI gruplu). */
  barkodDetaylari?: { barkod: string; partiNo: string; topNo: number | null; kg: number; mt: number; adet: number; miktar: number; birim: string; uuid?: string | null; kalemId?: number | null }[]
  /** Eski çok satırlı 134 kaydı ekranda gruplanmıştır; kaydetmede eski bölme davranışı korunur. */
  eskiCokSatir?: boolean
}

const emptyKalem = (doviz = 'TL'): KalemRow => ({
  key: Math.random().toString(36).slice(2),
  uuid: null,
  tip: 'Malzeme',
  malzemeKod: '',
  malzemeAd: '',
  barkod: '',
  partiNo: '',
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
  siparisKalemId: null,
  boyahaneRenkId: null,
  boyahaneRenkKod: '',
  boyahaneRenkAd: '',
  varyant1RenkId: null,
  varyant1RenkKod: '',
  varyant1RenkAd: '',
  bedenId: null,
  bedenKod: '',
  fire: null,
  kaliteYapilmayacak: false,
  kalemDbId: null,
  kkBarkodVar: false,
  sanalKg: 0,
  sanalMt: 0,
  sanalAdet: 0,
  sanalTopSayisi: 0,
  tahsis: [],
  hamStokTahsis: [],
  kalemId: null,
  kaynakKalemId: null,
  uretimHareketId: null,
  siparisNo: '',
  modelKod: '',
  modelAd: '',
  beden: '',
  ilkRenk: '',
  istenenGram: 0,
  ebat: '',
  topSayisi: 0,
  prosesler: [],
})

/** Grid satırının miktarını hesap biriminden bağımsız okur (kg ↔ mt dönüşümü yok). */
const satirMiktarBilgisi = (k: Pick<KalemRow, 'brutKg' | 'kg' | 'brutMt' | 'mt' | 'adet'>) =>
  kalemMiktarBilgisi(
    Number(k.brutKg) || 0,
    Number(k.kg) || 0,
    Number(k.brutMt) || 0,
    Number(k.mt) || 0,
    Number(k.adet) || 0,
  )

/** Kayıtlı API kaleminin miktarını hesap biriminden bağımsız okur. */
const kaynakKalemMiktarBilgisi = (
  k: Pick<IrsaliyeKalem, 'brutAgirlik' | 'netAgirlik' | 'brutMetre' | 'netMetre' | 'adet'>,
) =>
  kalemMiktarBilgisi(
    Number(k.brutAgirlik) || 0,
    Number(k.netAgirlik) || 0,
    Number(k.brutMetre) || 0,
    Number(k.netMetre) || 0,
    Number(k.adet) || 0,
  )

/** Başlangıç kalemini grid satırına çevirir. Miktar net, brüt ayrı taşınır. */
const baslangicKalemToRow = (b: IrsaliyeBaslangicKalem): KalemRow => {
  const row: KalemRow = {
    ...emptyKalem(),
    malzemeKod: b.malzemeKod,
    malzemeAd: b.malzemeAd,
    hesapBirimi: 'mt',
    aciklama: b.aciklama ?? '',
    partiNo: b.partiNo ?? '',
    birimFiyat: b.birimFiyat ?? 0,
    siparisKalemId: b.siparisKalemId ?? null,
    kaynakKalemId: b.kaynakKalemId ?? null,
    istenenGram: b.istenenGram ?? 0,
    ebat: b.ebat ?? '',
    topSayisi: b.topSayisi ?? 0,
    boyahaneRenkId: b.boyahaneRenkId ?? null,
    boyahaneRenkKod: b.boyahaneRenkKod ?? '',
    boyahaneRenkAd: b.boyahaneRenkAd ?? '',
    varyant1RenkId: b.varyant1RenkId ?? null,
    varyant1RenkKod: b.varyant1RenkKod ?? '',
    varyant1RenkAd: b.varyant1RenkAd ?? '',
    bedenId: b.bedenId ?? null,
    bedenKod: b.bedenKod ?? '',
    barkodDetaylari: (b.barkodDetaylari ?? []).map((d) => ({
      barkod: d.barkod,
      partiNo: d.partiNo,
      topNo: d.topNo,
      kg: d.kg,
      mt: d.mt,
      adet: d.adet,
      miktar: d.miktar,
      birim: d.birim,
    })),
    tahsis: b.tahsis ?? [],
    prosesler: b.prosesler ?? [],
  }
  const val = b.miktar || 0
  const birim = (b.birim || '').toLowerCase()
  if (birim === 'kg') {
    row.kg = val
    row.brutKg = b.brutMiktar ?? b.brutKg ?? val
    row.hesapBirimi = 'kg'
  } else if (birim === 'adet' || birim === 'ad') {
    row.adet = val
    row.hesapBirimi = 'adet'
  } else {
    row.mt = val
    row.brutMt = b.brutMiktar ?? b.brutMt ?? val
    row.hesapBirimi = 'mt'
  }
  // Birimden bağımsız taşınan ölçüler (barkod raporundan kg+mt birlikte gelebilir).
  if (b.brutKg != null) row.brutKg = b.brutKg
  if (b.brutMt != null) row.brutMt = b.brutMt
  if (b.netKg != null) row.kg = b.netKg
  if (b.netMt != null) row.mt = b.netMt
  if (b.adet != null) row.adet = b.adet
  if (b.barkod) {
    row.barkod = b.barkod
    row.aciklama = b.aciklama ?? `Barkod: ${b.barkod}`
  }
  if (row.barkodDetaylari?.length) {
    row.barkod = `${row.barkodDetaylari.length} barkod`
    row.topSayisi = row.barkodDetaylari.length
    row.partiNo = ''
  }
  // 11-Fasondan Giriş: sanal karşılaştırma alanları ilk giriş değerinden başlar.
  row.sanalKg = row.kg
  row.sanalMt = row.mt
  row.sanalAdet = row.adet
  row.sanalTopSayisi = row.topSayisi
  return row
}

const irsaliyeTipiMap: Record<string, string> = {
  '2': '2-Perakende Satış İade İrsaliyesi',
  '3': '3-Toptan Satış İade İrsaliyesi',
  '4': '4-Konsinye Çıkış İade İrsaliyesi',
  '8': '8-Konsinye Satır İrsaliyesi',
  '12': '12-Fason Çıkış İade İrsaliyesi',
  '23': '23-Verilen Hizmet İadesi',
  '120': '120-Toptan Satış İrsaliyesi',
  '121': '121-Perakende Satır İrsaliyesi',
  '123': '123-Konsinye Çıkış İrsaliyesi',
  '125': '125-Fason Giriş İrsaliyesi',
  '126': '126-Verilen Fiyat Farkı İrsaliyesi',
  '134': '134-Fasona Çıkış İrsaliyesi',
  '138': '138-Verilen Hizmet İrsaliyesi',
  '192': '192-Serbest Meslek Makbuzu',
  '201': '201-Satın Alma Siparişi',
  '202': '202-Fason Talimatı',
}

// Fason fişleri: miktarlar brüt/net ayrı girilir (fasoncu brüt üzerinden çalışır).
// 202-Fason Talimatı da miktarlı bir belgedir, aynı kolonları kullanır.
const fasonFisTipleri = ['6', '11', '12', '125', '133', '134', '202']

// "Fason Gidenler (134)" listesindeki satır: 134 kalemi + kalan miktar.
type FasonGidenSatir = IrsaliyeKalem & {
  fisNo: string
  belgeNo: string
  tarih: string | null
  cariAd: string
  fasonTipiAd: string
  /** Kalan = 134.brüt − Σ(bu kaleme bağlı 11'lerin brütü) */
  kalan: number
}
const uretimKolonlari = ['tip', 'barkod', 'brutKg', 'kg', 'brutMt', 'mt', 'adet', 'hesapBirimi', 'istenenGram', 'ebat', 'topSayisi', 'prosesler']
const satinalmaSiparisKolonlari = ['tip', 'barkod', 'istenenGram', 'ebat', 'topSayisi', 'prosesler']
const defaultHiddenColsFor = (irsaliyeTipi: string): Set<string> => {
  const gizle = new Set<string>()
  if (irsaliyeTipi === '201') {
    satinalmaSiparisKolonlari.forEach((k) => gizle.add(k))
    return gizle
  }
  // Top Sayısı 202-Talimat'ta kullanılmaz (134/11'de girilir).
  if (irsaliyeTipi === '202') gizle.add('topSayisi')
  if (!fasonFisTipleri.includes(irsaliyeTipi)) {
    uretimKolonlari.forEach((k) => gizle.add(k))
  }
  return gizle
}

const formatTR = (v: number, basamak = 2) => {
  if (v === 0) return ''
  return new Intl.NumberFormat('tr-TR', { minimumFractionDigits: basamak, maximumFractionDigits: basamak }).format(v)
}

const parseTR = (s: string) => {
  if (!s) return 0
  return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0
}

const formatTarih = (d: string | null) => {
  if (!d) return '-'
  const dt = new Date(d)
  if (isNaN(dt.getTime())) return '-'
  return dt.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function TurkishNumberInput({ value, onChange, className, onEnter, disabled, basamak = 2 }: { value: number; onChange: (v: number) => void; className?: string; onEnter?: () => void; disabled?: boolean; basamak?: number }) {
  const [focused, setFocused] = useState(false)
  const [draft, setDraft] = useState('')

  const display = focused ? draft : formatTR(value, basamak)

  return (
    <Input
      size="small"
      type="text"
      value={display}
      disabled={disabled}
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

const numberFormat = (v: number) => (v ?? 0).toFixed(2)
const formatTRTutar = (v: number) => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v ?? 0)

function CellTextInput({
  value,
  onCommit,
  onEnter,
  className,
}: {
  value: string
  onCommit: (v: string) => void
  onEnter?: () => void
  className?: string
}) {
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

export default function IrsaliyeKarti({ irsaliyeTipi = '120', fasonTipiId, id: propId, ekranAdi, onDeleted, onKirliChange, baslangicKalemler, baslangicTalimatId, onCreateIrsaliye, onCreateFatura, onOpenFatura, onOpenIrsaliye }: IrsaliyeKartiProps) {
  const { message } = App.useApp()
  const { modal } = App.useApp()
  const { kullanici } = useAuth()
  const kayitYapan = kullanici ? `${kullanici.kod} - ${kullanici.ad}` : null
  // Onay izni kaydetten ayrıdır: ekran.satinalma.satinalma-siparis.onayla
  const onayIzinli = ekranYetkisi(kullanici?.izinler, 'satinalma', 'satinalma-siparis', 'onayla')
  // Onaylı 201 silme ayrı izne bağlıdır: ekran.satinalma.satinalma-siparis.onayliSil
  const onayliSilIzni = ekranYetkisi(kullanici?.izinler, 'satinalma', 'satinalma-siparis', 'onayliSil')
  const irsaliyeTipiLabel = irsaliyeTipiMap[irsaliyeTipi] || irsaliyeTipi
  const [localId, setLocalId] = useState<number | undefined>(propId)
  const id = localId

  const [fasonTipiAd, setFasonTipiAd] = useState('')
  const [fasonTipiKayit, setFasonTipiKayit] = useState<number | null>(fasonTipiId ?? null)
  const [fasonTipleri, setFasonTipleri] = useState<{ id: number; ad: string }[]>([])

  const [irsaliyeNo, setIrsaliyeNo] = useState('')
  const [cariKod, setCariKod] = useState<string>(() => baslangicKalemler?.[0]?.cariHesapKod ?? '')
  const [depoKod, setDepoKod] = useState<string>(() => baslangicKalemler?.[0]?.depoKod ?? '')
  const [irsaliyeTarihi, setIrsaliyeTarihi] = useState(dayjs())
  // Sevk tarihi alanı görünen tiplerde (201/202'de yerine Termin Tarihi var) yeni kayıt bugünü default alır.
  const [sevkTarihi, setSevkTarihi] = useState<dayjs.Dayjs | null>(() =>
    !propId && irsaliyeTipi !== '201' && irsaliyeTipi !== '202' ? dayjs() : null,
  )
  // 201-Yeni kayıtta Termin Tarihi bugünü default alır.
  const [terminTarihi, setTerminTarihi] = useState<dayjs.Dayjs | null>(() => (irsaliyeTipi === '201' && !propId ? dayjs() : null))
  const [belgeNo, setBelgeNo] = useState('')
  const [bagliFaturaNo, setBagliFaturaNo] = useState('')
  const [talimatId, setTalimatId] = useState<number | null>(null)
  const [talimatNo, setTalimatNo] = useState('')
  const [bagliGirisler, setBagliGirisler] = useState<{ id: number; irsaliyeNo: string | null; irsaliyeTipi: string }[]>([])
  const [aciklama, setAciklama] = useState('')
  const [yetkili, setYetkili] = useState('')
  const [dovizCinsi, setDovizCinsi] = useState('TL')
  const [dovizKuru, setDovizKuru] = useState(0)
  const [dovizler, setDovizler] = useState<Doviz[]>([])
  const [onaylandi, setOnaylandi] = useState(false)
  const [onaylayan, setOnaylayan] = useState<string | null>(null)
  const [onayTarihi, setOnayTarihi] = useState<string | null>(null)
  const [tamamlandi, setTamamlandi] = useState(false)
  const satirKilitli = irsaliyeTipi === '201' && onaylandi
  const [eIrsaliye, setEIrsaliye] = useState<EIrsaliyeForm>({ ...bosEIrsaliye })
  const [nakliyeciPlakalar, setNakliyeciPlakalar] = useState<string[]>([])
  const [eIrsaliyeModal, setEIrsaliyeModal] = useState<{ open: boolean; otomatik: boolean; yeniden: boolean }>({
    open: false,
    otomatik: false,
    yeniden: false,
  })
  const satisEIrsaliyeMi = satisEIrsaliyeTipleri.has(irsaliyeTipi)
  const [kalemler, setKalemler] = useState<KalemRow[]>(() =>
    !id && baslangicKalemler && baslangicKalemler.length > 0
      ? baslangicKalemler.map(baslangicKalemToRow)
      : [],
  )
  const baslangicUygulandiRef = useRef(false)

  const [loading, setLoading] = useState<boolean>(() => Boolean(propId))
  // Sanal KK alanları kirli takibine dahil edilmesin (otomatik doldurulur)
  const kalemlerForKirli = useMemo(() => {
    return kalemler.map(k => ({ ...k, sanalKg: undefined, sanalMt: undefined, sanalAdet: undefined, sanalTopSayisi: undefined, kkBarkodVar: undefined }))
  }, [kalemler])
  // Kaydedilmemiş değişiklik: irsaliyeNo readonly, talimatId'yi yalnızca sunucu yazar.
  const { kirli, temizle } = useKirli([
    cariKod,
    depoKod,
    irsaliyeTarihi,
    sevkTarihi,
    terminTarihi,
    belgeNo,
    bagliFaturaNo,
    aciklama,
    yetkili,
    dovizCinsi,
    dovizKuru,
    onaylandi,
    tamamlandi,
    eIrsaliye,
    kalemlerForKirli,
  ])

  useEffect(() => {
    onKirliChange?.(kirli)
  }, [kirli, onKirliChange])

  // Başlangıç kalemleri otomatik uygulanır; kullanıcı değişikliği sayılmaz.
  useEffect(() => {
    if (id || baslangicUygulandiRef.current) return
    if (!baslangicKalemler || baslangicKalemler.length === 0) return
    baslangicUygulandiRef.current = true
    setKalemler((prev) => (prev.length > 0 ? prev : baslangicKalemler.map(baslangicKalemToRow)))
    if (baslangicKalemler[0]?.cariHesapKod && !cariKod) setCariKod(baslangicKalemler[0].cariHesapKod)
    if (baslangicKalemler[0]?.depoKod && !depoKod) setDepoKod(baslangicKalemler[0].depoKod)
    temizle()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baslangicKalemler, temizle])

  // Yeni fişte XSLT alanı, fiş tipi + fason alt tipine uyan kullanıcı tasarımıyla dolar.
  useEffect(() => {
    if (id || !kullanici?.id) return
    let active = true
    kullaniciApi
      .getById(kullanici.id)
      .then((k) => {
        if (!active) return
        const uygun = (k.tasarimlar ?? []).filter(
          (t) =>
            (!t.irsaliyeTipi || t.irsaliyeTipi === irsaliyeTipi) &&
            (!t.fasonTipiId || t.fasonTipiId === fasonTipiKayit),
        )
        const kapsam = (t: (typeof uygun)[number]) => Number(!!t.irsaliyeTipi) + Number(!!t.fasonTipiId)
        const secili = [...uygun].sort(
          (a, b) =>
            kapsam(b) - kapsam(a) ||
            Number(!!b.varsayilan) - Number(!!a.varsayilan) ||
            (a.sira ?? 0) - (b.sira ?? 0) ||
            a.ad.localeCompare(b.ad, 'tr'),
        )[0]
        const varsayilanDepoKod = (k.depolar ?? []).find((d) => d.varsayilan && d.depo?.durum)?.depo?.kod
        if (secili) {
          setEIrsaliye((prev) => (prev.xsltDosyaAdi ? prev : { ...prev, xsltDosyaAdi: secili.xsltDosyaAdi }))
        }
        if (varsayilanDepoKod) {
          setDepoKod((prev) => prev || varsayilanDepoKod)
        }
        // Varsayılan tasarım/depo otomatik dolar; kullanıcı değişikliği sayılmaz.
        if (secili || varsayilanDepoKod) temizle()
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [id, kullanici?.id, irsaliyeTipi, fasonTipiKayit, temizle])

  // Nakliyeci değişince plaka listesi tazelenir.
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
  const [raporModalAcik, setRaporModalAcik] = useState(false)
  const gridApiRef = useRef<GridApi<KalemRow> | null>(null)
  // Sağ tık menüsü hangi satırda açıldıysa Tahsis Detayları onu gösterir (yoksa seçili satır).
  const [sagTikSatir, setSagTikSatir] = useState<KalemRow | null>(null)
  const [tahsisSatir, setTahsisSatir] = useState<KalemRow | null>(null)
  // Satıra proses (İşlem, tip=2) seçimi modalı. Sıra modalde seçilir.
  const [prosesSatir, setProsesSatir] = useState<KalemRow | null>(null)
  const [prosesListesi, setProsesListesi] = useState<Islem[]>([])
  const [prosesSecili, setProsesSecili] = useState<number[]>([])
  const [prosesSiralar, setProsesSiralar] = useState<Record<number, number>>({})

  // "Barkod Detayları": 11 kalemine bağlı KK topları (salt-okunur).
  const [barkodDetayOpen, setBarkodDetayOpen] = useState(false)
  const [barkodDetayLoading, setBarkodDetayLoading] = useState(false)
  const [barkodDetayRows, setBarkodDetayRows] = useState<KaliteKontrolKalemDetay[]>([])
  const [barkodDetayKalem, setBarkodDetayKalem] = useState<KalemRow | null>(null)

  const openBarkodDetay = () => {
    const hedef = sagTikSatir ?? gridApiRef.current?.getSelectedRows()?.[0] ?? null
    if (!hedef) {
      message.warning('Önce bir satıra sağ tıklayın')
      return
    }
    if (irsaliyeTipi === '134') {
      const detaylar = hedef.barkodDetaylari?.length
        ? hedef.barkodDetaylari
        : (hedef.barkod ? [{ barkod: hedef.barkod, partiNo: hedef.partiNo, topNo: hedef.topSayisi || null, kg: hedef.kg, mt: hedef.mt, adet: hedef.adet, miktar: hesapMiktariGetir(hedef), birim: satirMiktarBilgisi(hedef).birim }] : [])
      setBarkodDetayKalem(hedef)
      setBarkodDetayRows(detaylar as any)
      setBarkodDetayOpen(true)
      return
    }
    if (hedef.kalemId == null) {
      message.warning('Barkod detayları için fişi önce kaydedin')
      return
    }
    setBarkodDetayKalem(hedef)
    setBarkodDetayOpen(true)
    setBarkodDetayLoading(true)
    kaliteKontrolApi
      .irsaliyeKalemDetay(hedef.kalemId)
      .then((rows) => setBarkodDetayRows(rows ?? []))
      .catch((err) => {
        setBarkodDetayRows([])
        message.error('Barkod detayları alınamadı: ' + (err?.message || err))
      })
      .finally(() => setBarkodDetayLoading(false))
  }

  const barkodDetayKolonlar: ColDef<KaliteKontrolKalemDetay>[] = [
    { headerName: 'Barkod', field: 'barkod', width: 130, valueFormatter: (p) => p.value || '-' },
    { headerName: 'Top No', field: 'topNo', width: 80, type: 'rightAligned', valueFormatter: (p) => (p.value ? String(p.value) : '-') },
    { headerName: 'KK Fiş No', field: 'fisNo', width: 100, cellClass: '!text-[#f57c00] !font-medium' },
    { headerName: 'Tarih', field: 'fisTarihi', width: 100, valueFormatter: (p) => formatTarih(p.value) },
    { headerName: 'Kullanıcı', field: 'kayitYapan', width: 120, valueFormatter: (p) => p.value || '-' },
    { headerName: 'Kg', field: 'netAgirlik', width: 90, type: 'rightAligned', valueFormatter: (p) => formatTR(Number(p.value) || 0) },
    { headerName: 'Mt', field: 'netMetre', width: 90, type: 'rightAligned', valueFormatter: (p) => formatTR(Number(p.value) || 0) },
    { headerName: 'Adet', field: 'adet', width: 80, type: 'rightAligned', valueFormatter: (p) => (p.value ? String(p.value) : '') },
    {
      headerName: 'Hatalar', flex: 1, minWidth: 220,
      valueFormatter: (p) => {
        const hatalar = p.data?.hatalar ?? []
        if (hatalar.length === 0) return '—'
        return hatalar.map((h) => `${h.hataAdi} ${h.miktar ?? 1}`).join(', ')
      },
      tooltipValueGetter: (p) => (p.data?.hatalar ?? []).map((h) => `${h.hataAdi} ${h.miktar ?? 1}`).join(', ') || '—',
    },
  ]

  const openProsesler = () => {
    const hedef = sagTikSatir ?? gridApiRef.current?.getSelectedRows()?.[0] ?? null
    if (!hedef || !hedef.malzemeKod) {
      message.warning('Önce bir satır seçin (satıra tıklayıp sağ tık menüsünü açın)')
      return
    }
    setProsesSatir(hedef)
    // Proses Tanımları (tip=2) listelenir.
    islemApi
      .list(2)
      .then((liste) => {
        const aktifler = (liste ?? []).filter((x) => x.aktif !== false)
        setProsesListesi(aktifler)
        const mevcut = [...(hedef.prosesler ?? [])].sort((a, b) => a.sira - b.sira)
        // Bayat seçim temizliği: silinmiş kartlar listede yoksa seçimden düşer.
        const listede = new Set(aktifler.map((x) => x.id))
        const gecerliMevcut = mevcut.filter((p) => listede.has(p.islemId))
        if (gecerliMevcut.length > 0) {
          // Satırda kayıtlı proses varsa aynen gelir.
          setProsesSecili(gecerliMevcut.map((p) => p.islemId))
          const siralar: Record<number, number> = {}
          gecerliMevcut.forEach((p, i) => { siralar[p.islemId] = p.sira || i + 1 })
          setProsesSiralar(siralar)
        } else {
          // Boş satırda kartta "varsayılan" işaretliler seçili gelir (kart sırasına göre).
          const varsayilanlar = aktifler.filter((x) => x.varsayilan === true)
          setProsesSecili(varsayilanlar.map((x) => x.id))
          const siralar: Record<number, number> = {}
          varsayilanlar.forEach((x, i) => { siralar[x.id] = i + 1 })
          setProsesSiralar(siralar)
        }
      })
      .catch(() => setProsesListesi([]))
  }

  /** Proses satırı switch ile açılıp kapatılır (yeni açılana listedeki seçim sırası verilir). */
  const toggleProses = (id: number, checked: boolean) => {
    setProsesSecili((prev) => {
      if (checked) return prev.includes(id) ? prev : [...prev, id]
      return prev.filter((x) => x !== id)
    })
    setProsesSiralar((prev) => {
      const next = { ...prev }
      if (checked) {
        if (!next[id]) {
          const max = Object.values(next).reduce((m, v) => Math.max(m, v), 0)
          next[id] = max + 1
        }
      } else {
        delete next[id]
      }
      return next
    })
  }

  const handleProsesKaydet = () => {
    if (!prosesSatir) return
    const adMap = new Map(prosesListesi.map((x) => [x.id, x.ad]))
    const prosesler: KalemProses[] = prosesSecili.map((id) => ({
      islemId: id,
      ad: adMap.get(id) ?? '',
      sira: prosesSiralar[id] ?? 0,
    })).filter((p) => p.ad)
    prosesler.sort((a, b) => a.sira - b.sira)
    // Sıralar 1..n'e normalize edilir.
    prosesler.forEach((p, i) => { p.sira = i + 1 })
    updateKalem(prosesSatir.key, { prosesler })
    setProsesSatir(null)
  }

  const openTahsisDetay = () => {
    const hedef = sagTikSatir ?? gridApiRef.current?.getSelectedRows()?.[0] ?? null
    if (!hedef || !hedef.malzemeKod) {
      message.warning('Önce bir satır seçin (satıra tıklayıp sağ tık menüsünü açın)')
      return
    }
    setTahsisSatir(hedef)
  }

  useEffect(() => {
    let cancelled = false
    if (propId) {
      irsaliyeApi
        .get(propId)
        .then(async (i) => {
          if (cancelled) return
          setIrsaliyeNo(i.irsaliyeNo)
          if (i.irsaliyeTarihi) setIrsaliyeTarihi(dayjs(i.irsaliyeTarihi))
           setSevkTarihi(i.sevkTarihi ? dayjs(i.sevkTarihi) : null)
           if (i.terminTarihi) setTerminTarihi(dayjs(i.terminTarihi))
           // Eski 201 kayıtları tarihi sevk_tarihi'ne yazıyordu; termin boşsa oradan devral.
           else if (irsaliyeTipi === '201' && i.sevkTarihi) setTerminTarihi(dayjs(i.sevkTarihi))
          setBelgeNo(i.sevkNo ?? '')
          setBagliFaturaNo(i.faturaNo ?? '')
          const tid = (i as Irsaliye).talimatId ?? null
          setTalimatId(tid)
          setTalimatNo('')
          if (tid) {
            irsaliyeApi
              .get(tid)
              .then((t) => { if (!cancelled) setTalimatNo(t.irsaliyeNo ?? '') })
              .catch(() => {})
          }
          const bgMap = new Map<number, { id: number; irsaliyeNo: string | null; irsaliyeTipi: string }>()
          for (const k of ((i as any).kalemler ?? [])) {
            for (const g of (k.bagliGirisIrsaliyeleri ?? [])) bgMap.set(g.id, g)
          }
          setBagliGirisler([...bgMap.values()])
          setAciklama(i.aciklama ?? '')
          setYetkili((i as Irsaliye).yetkili ?? '')
          setDovizCinsi((i as Irsaliye).dovizCinsi || 'TL')
          setDovizKuru(Number((i as Irsaliye).dovizKuru) || 0)
          setOnaylandi(!!i.onaylandi)
          setOnaylayan(i.onaylayan ?? null)
          setOnayTarihi(i.onayTarihi ?? null)
          setTamamlandi(!!i.tamamlandi)
          setEIrsaliye({
            durum: i.eIrsaliyeDurum ?? '',
            ettnNo: i.ettnNo ?? '',
            eIrsaliyeNo: i.eIrsaliyeNo ?? '',
            xsltDosyaAdi: i.xsltDosyaAdi ?? '',
            nakliyeciId: i.nakliyeciId ?? null,
            nakliyeciUnvan: i.nakliyeciUnvan ?? '',
            nakliyeciAd: i.nakliyeciAd ?? '',
            nakliyeciSoyad: i.nakliyeciSoyad ?? '',
            nakliyeciTc: i.nakliyeciTc ?? '',
            nakliyeciPlaka: i.nakliyeciPlaka ?? '',
          })
          setFasonTipiKayit((i as Irsaliye).fasonTipiId ?? null)
          setFasonTipiAd((i as Irsaliye).fasonTipi?.ad ?? '')
          setCariKod((i as Irsaliye).cariHesap?.kod ?? String((i as Irsaliye).cariHesapId ?? ''))
          setDepoKod((i as Irsaliye).depo?.kod ?? String((i as Irsaliye).depoId ?? ''))
          const bedenKodlari = await bedenKodlariGetir()
          if (cancelled) return
          const kalemList = (i as Irsaliye).kalemler ?? []
          const rows: KalemRow[] = kalemList.map((k) => {
            const belge = (k as IrsaliyeKalem).uretimHareketBelgeleri?.find((b) => b.uretimHareket)
            const uh = belge?.uretimHareket ?? null
            const apiDetaylar = ((k as IrsaliyeKalem).barkodDetaylari ?? []).map((d) => ({
              barkod: d.barkod ?? '',
              partiNo: d.partiNo ?? '',
              topNo: d.topNo ?? null,
              kg: Number(d.kg) || 0,
              mt: Number(d.mt) || 0,
              adet: Number(d.adet) || 0,
              miktar: Number(d.miktar) || 0,
              birim: d.birim ?? '',
            }))
            const tekBarkod = apiDetaylar.length === 1 ? apiDetaylar[0].barkod : ''
            return {
            key: Math.random().toString(36).slice(2),
            uuid: (k as IrsaliyeKalem).uuid ?? null,
            tip: (k as IrsaliyeKalem).tip ?? 'Malzeme',
            malzemeKod: (k as IrsaliyeKalem).malzeme?.kod ?? (k.malzemeId != null ? String(k.malzemeId) : ''),
            malzemeAd: (k as IrsaliyeKalem).malzeme?.ad ?? '',
            barkod: apiDetaylar.length > 1
              ? `${apiDetaylar.length} barkod`
              : (tekBarkod || (k as IrsaliyeKalem).takipNo || (k as IrsaliyeKalem).malzeme?.barkod || ''),
            partiNo: apiDetaylar.length === 1 ? apiDetaylar[0].partiNo : ((k as IrsaliyeKalem).partiNo ?? ''),
            brutKg: Number((k as IrsaliyeKalem).brutAgirlik) || 0,
            kg: Number((k as IrsaliyeKalem).netAgirlik) || 0,
            brutMt: Number((k as IrsaliyeKalem).brutMetre) || 0,
            mt: Number((k as IrsaliyeKalem).netMetre) || 0,
            adet: Number((k as IrsaliyeKalem).adet) || 0,
            hesapBirimi: (k as IrsaliyeKalem).olcuBirimi || 'kg',
            birimFiyat: Number(k.birimFiyat) || 0,
            doviz: (k as IrsaliyeKalem).doviz || 'TL',
            kdv: Number(k.kdv) || 0,
            kdvDahil: (k as IrsaliyeKalem).kdvDahil ?? false,
            iskontoOrani: Number((k as IrsaliyeKalem).iskontoOrani) || 0,
            iskontoTutari: Number((k as IrsaliyeKalem).iskontoTutari) || 0,
            satirTutari: Number(k.satirTutari) || 0,
            dovizTutari: Number((k as IrsaliyeKalem).dovizTutari) || 0,
            aciklama: k.aciklama ?? '',
            siparisKalemId: (k as IrsaliyeKalem).siparisKalemId ?? null,
            kalemId: k.id ?? null,
            kaynakKalemId: (k as IrsaliyeKalem).kaynakKalemId ?? null,
            uretimHareketId: belge?.uretimHareketId ?? (k as IrsaliyeKalem).uretimHareketId ?? null,
            istenenGram: Number((k as IrsaliyeKalem).istenenGram) || 0,
            ebat: (k as IrsaliyeKalem).ebat ?? '',
            topSayisi: Number((k as IrsaliyeKalem).topSayisi) || apiDetaylar.length || 0,
            barkodDetaylari: apiDetaylar.length > 0 ? apiDetaylar : undefined,
            boyahaneRenkId: (k as IrsaliyeKalem).boyahaneRenkId ?? (k as IrsaliyeKalem).boyahaneRenk?.id ?? null,
            boyahaneRenkKod: (k as IrsaliyeKalem).boyahaneRenk?.kod ?? '',
            boyahaneRenkAd: (k as IrsaliyeKalem).boyahaneRenk?.ad ?? '',
            varyant1RenkId: (k as IrsaliyeKalem).varyant1RenkId ?? (k as IrsaliyeKalem).varyant1Renk?.id ?? null,
            varyant1RenkKod: (k as IrsaliyeKalem).varyant1Renk?.kod ?? '',
            varyant1RenkAd: (k as IrsaliyeKalem).varyant1Renk?.ad ?? '',
            bedenId: (k as IrsaliyeKalem).bedenId ?? (k as IrsaliyeKalem).beden?.id ?? null,
            bedenKod:
              (k as IrsaliyeKalem).beden?.kod ??
              ((k as IrsaliyeKalem).bedenId != null
                ? (bedenKodlari.get((k as IrsaliyeKalem).bedenId as number) ?? '')
                : ''),
            fire: (k as IrsaliyeKalem).fire != null ? Number((k as IrsaliyeKalem).fire) : null,
            kaliteYapilmayacak: !!(k as IrsaliyeKalem).kaliteYapilmayacak,
            kalemDbId: k.id ?? null,
            kkBarkodVar: !!(k as IrsaliyeKalem).kkBarkodVar,
            sanalKg: (k as IrsaliyeKalem).sanalAgirlik != null ? Number((k as IrsaliyeKalem).sanalAgirlik) : Number((k as IrsaliyeKalem).netAgirlik) || 0,
            sanalMt: (k as IrsaliyeKalem).sanalMetre != null ? Number((k as IrsaliyeKalem).sanalMetre) : Number((k as IrsaliyeKalem).netMetre) || 0,
            sanalAdet: (k as IrsaliyeKalem).sanalAdet != null ? Number((k as IrsaliyeKalem).sanalAdet) : Number((k as IrsaliyeKalem).adet) || 0,
            sanalTopSayisi: (k as IrsaliyeKalem).sanalTopSayisi != null ? Number((k as IrsaliyeKalem).sanalTopSayisi) : Number((k as IrsaliyeKalem).topSayisi) || 0,
            tahsis: ((k as IrsaliyeKalem).tahsisler ?? []).map((t) => ({
              siparisKalemId: t.siparisKalemId ?? null,
              siparisNo: t.siparisNo ?? '',
              modelKod: t.modelKod ?? '',
              miktar: Number(t.miktar) || 0,
            })),
            hamStokTahsis: ((k as IrsaliyeKalem).stokTahsisleri ?? []).map((t) => ({
              siparisKalemId: t.siparisKalemId ?? null,
              siparisNo: t.siparisNo ?? '',
              modelKod: t.modelKod ?? '',
              miktar: Number(t.miktar) || 0,
            })),
            ...(() => {
              const il = ((k as IrsaliyeKalem).islemler ?? [])
                .map((x, i) => ({ islemId: x.islem?.id ?? x.islemId ?? 0, ad: x.islem?.ad ?? '', sira: (x as { sira?: number }).sira ?? i + 1 }))
                .filter((x) => x.islemId > 0 && x.ad)
              il.sort((a, b) => a.sira - b.sira)
              return { prosesler: il }
            })(),
            siparisNo: uh?.siparisNo ?? '',
            modelKod: uh?.modelKod ?? '',
            modelAd: uh?.modelAd ?? '',
            beden: uh?.beden ?? '',
            ilkRenk: (k as IrsaliyeKalem).ilkRenk ?? '',
            }
          })
          // satir_tutari boş yazılmış eski fişlerde (POS dahil) satır tutarını yeniden hesapla;
          // aksi halde alt toplamda KDV = 0 - matrah diye negatif görünür.
          for (const r of rows) {
            if (!r.satirTutari && r.birimFiyat) {
              const hesap = satirHesapla(r)
              r.satirTutari = hesap.satirTutari
              r.dovizTutari = hesap.dovizTutari
            }
          }

          let gorunecek = rows
          if (irsaliyeTipi === '134' && rows.length > 1) {
            const gruplar = new Map<string, KalemRow[]>()
            for (const r of rows) {
              const anahtar = [
                r.malzemeKod, r.hesapBirimi, r.kaynakKalemId ?? '', r.uretimHareketId ?? '', r.siparisKalemId ?? '',
                r.boyahaneRenkId ?? '', r.varyant1RenkId ?? '', r.bedenId ?? '', r.ebat ?? '', r.aciklama ?? '',
                (r.tahsis ?? []).map((t) => `${t.siparisKalemId}:${t.miktar}`).join('|'),
                // Yeni tek satır + alt tablo kayıtları kendi alt detaylarını taşır; gruplanmaz.
                r.barkodDetaylari?.length ? `#${r.kalemId ?? r.uuid ?? r.key}` : '',
              ].join('||')
              const arr = gruplar.get(anahtar) ?? []
              arr.push(r)
              gruplar.set(anahtar, arr)
            }
            gorunecek = [...gruplar.values()].map((grp) => {
              if (grp.length === 1) return grp[0]
              const ilk = { ...grp[0] }
              const detaylar = grp.map((r) => ({
                barkod: r.barkod || '',
                partiNo: r.partiNo || '',
                topNo: r.topSayisi || null,
                kg: r.kg || 0,
                mt: r.mt || 0,
                adet: r.adet || 0,
                miktar: hesapMiktariGetir(r),
                birim: satirMiktarBilgisi(r).birim,
                uuid: r.uuid,
                kalemId: r.kalemId,
              }))
              const toplam = (alan: keyof KalemRow) => grp.reduce((s, r) => s + (Number(r[alan]) || 0), 0)
              ilk.kg = Number(toplam('kg').toFixed(4))
              ilk.brutKg = Number(toplam('brutKg').toFixed(4))
              ilk.mt = Number(toplam('mt').toFixed(4))
              ilk.brutMt = Number(toplam('brutMt').toFixed(4))
              ilk.adet = Number(toplam('adet').toFixed(4))
              ilk.sanalKg = Number(toplam('sanalKg').toFixed(4))
              ilk.sanalMt = Number(toplam('sanalMt').toFixed(4))
              ilk.sanalAdet = Number(toplam('sanalAdet').toFixed(4))
              ilk.topSayisi = grp.length
              ilk.sanalTopSayisi = grp.length
              ilk.barkod = `${grp.length} barkod`
              ilk.partiNo = ''
              ilk.barkodDetaylari = detaylar
              ilk.eskiCokSatir = true
              const ilkHesap = satirHesapla(ilk)
              ilk.satirTutari = ilkHesap.satirTutari
              ilk.dovizTutari = ilkHesap.dovizTutari
              return ilk
            })
          }
          setKalemler(gorunecek.length > 0 ? gorunecek : [])
        })
        .catch((err) => message.error('İrsaliye yüklenemedi: ' + (err?.message || err)))
        .finally(() => {
          if (cancelled) return
          setLoading(false)
          temizle()
        })
    } else {
      irsaliyeApi
        .nextIrsaliyeNo(irsaliyeTipi)
        .then((res) => setIrsaliyeNo(res.irsaliyeNo))
        .catch(() => setIrsaliyeNo('00000001'))
    }
    return () => { cancelled = true }
  }, [propId, irsaliyeTipi, message, temizle])

  useEffect(() => {
    setLocalId(propId)
  }, [propId])

  useEffect(() => {
    if (!id && fasonTipiId) {
      fasonTipiApi
        .get(fasonTipiId)
        .then((f) => setFasonTipiAd(f.ad))
        .catch(() => {})
    }
  }, [id, fasonTipiId])

  // Fason Talimatı (202) alt tipini kullanıcı seçer -> seçenek listesi gerekir
  useEffect(() => {
    if (irsaliyeTipi !== '202' && irsaliyeTipi !== '134') return
    fasonTipiApi
      .list()
      .then((list) => setFasonTipleri(list.filter((f) => f.kullanimda).map((f) => ({ id: f.id, ad: f.ad }))))
      .catch(() => setFasonTipleri([]))
  }, [irsaliyeTipi])

  const [canliTopSayiMap, setCanliTopSayiMap] = useState<Record<string, number>>({})
  // Kalemlerin kayıtlı DB id'leri değiştiğinde (satır ekleme/kaydetme) detayları tazele.
  // Tüm kalemler bağımlılık olursa her tuş vuruşunda yeniden fetch edilir; bu yüzden
  // yalnızca kalemDbId listesi anahtar olarak kullanılır.
  const kkKalemKey = useMemo(
    () => kalemler.map((k) => (k.kalemDbId != null ? `${k.key}:${k.kalemDbId}` : '')).join('|'),
    [kalemler],
  )
  const kalemlerRef = useRef(kalemler)
  useEffect(() => {
    kalemlerRef.current = kalemler
  }, [kalemler])

  // 11-Fasondan Giriş: KK barkod detaylarını çekip canlı top sayısını günceller.
  // Sanal alanlar ilk giriş anındaki değerlerdir; KK bağlandığında yalnızca gerçek
  // kg/mt/adet değişir (backend), sanallara dokunulmaz.
  useEffect(() => {
    if (irsaliyeTipi !== '11') return
    let cancelled = false
    const fetchSanal = async () => {
      for (const k of kalemlerRef.current) {
        if (!k.kalemDbId) continue
        try {
          const detaylar = await kaliteKontrolApi.irsaliyeKalemDetay(k.kalemDbId)
          if (cancelled) return
          const canliSayi = detaylar.length
          setCanliTopSayiMap((prev) => (prev[k.key] === canliSayi ? prev : { ...prev, [k.key]: canliSayi }))
          // Yalnızca gerçekten bağlı KK satırı varsa sanal alanlar donar.
          if (detaylar.length > 0) {
            setKalemler((prev) => {
              const r = prev.find((x) => x.key === k.key)
              if (!r || r.kkBarkodVar) return prev
              return prev.map((x) => (x.key === k.key ? { ...x, kkBarkodVar: true } : x))
            })
          }
        } catch {
          // Detay alınamazsa kayıtlı topSayisi görünmeye devam eder.
        }
      }
    }
    fetchSanal()
    return () => { cancelled = true }
  }, [irsaliyeTipi, id, kkKalemKey])

  const kurGetir = async (kod: string, tarih?: dayjs.Dayjs | null, tipZorunlu?: 'alis' | 'satis'): Promise<number | null> => {
    if (!kod || TL_KODLARI.has(kod.toUpperCase())) return null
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

  useEffect(() => {
    dovizApi.list().then((list) => setDovizler(list.filter((d) => d.kullanimda))).catch(() => setDovizler([]))
  }, [])

  const hesapMiktariGetir = (k: KalemRow): number => satirMiktarBilgisi(k).miktar

  const updateKalem = (key: string, patch: Partial<KalemRow>) => {
    setKalemler((prev) =>
      prev.map((k) => {
        if (k.key !== key) return k
        const next = { ...k, ...patch }
        // İskonto oranı girilip tutar girilmediyse orandan tutarı türet (ve tersi).
        if ('iskontoOrani' in patch && !('iskontoTutari' in patch)) {
          const brutMatrah = hesapMiktariGetir(next) * (next.birimFiyat || 0)
          next.iskontoTutari = (next.iskontoOrani || 0) > 0 ? brutMatrah * (next.iskontoOrani || 0) / 100 : 0
        } else if ('iskontoTutari' in patch && !('iskontoOrani' in patch)) {
          const brutMatrah = hesapMiktariGetir(next) * (next.birimFiyat || 0)
          next.iskontoOrani = brutMatrah > 0 ? (next.iskontoTutari || 0) / brutMatrah * 100 : 0
        }
        // 11-Fasondan Giriş: KK barkod bağlı değilse sanal alanlar gerçek değerleri takip eder.
        if (!next.kkBarkodVar) {
          if ('kg' in patch) next.sanalKg = next.kg
          if ('mt' in patch) next.sanalMt = next.mt
          if ('adet' in patch) next.sanalAdet = next.adet
          if ('topSayisi' in patch) next.sanalTopSayisi = next.topSayisi
        }
        const hesap = satirHesapla(next)
        next.satirTutari = hesap.satirTutari
        next.dovizTutari = hesap.dovizTutari
        return next
      }),
    )
  }

  // Satır hesabı: iskonto matrahtan (KDV'den önce) düşülür.
  // kdvDahil=false → fiyat matrah; iskonto matrahtan. kdvDahil=true → fiyat KDV dahil;
  // iskonto KDV dahil tutardan düşülür, sonra KDV ayrıştırılır.
  // Satır kendi dövizinde hesaplanır; TL değilse irsaliye kuruyla TL'ye çevrilir.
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

  // Kur veya döviz cinsi değişince tüm satırların TL karşılıklarını yeniden hesapla.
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

  const addKalem = () => setKalemler((prev) => [...prev, emptyKalem(dovizCinsi)])
  const removeKalem = (key: string) =>
    setKalemler((prev) => {
      if (prev.length > 1) return prev.filter((k) => k.key !== key)
      return prev.map((k) => (k.key === key ? { ...emptyKalem(dovizCinsi), key: k.key } : k))
    })

  const addKalemAndFocusMalzeme = () => {
    let newIndex = 0
    setKalemler((prev) => {
      newIndex = prev.length
      return [...prev, emptyKalem(dovizCinsi)]
    })
    setTimeout(() => focusCellEditor('malzemeKod', newIndex, true), 50)
  }

  const handleKaydet = async (): Promise<number | undefined> => {
    if (!cariKod) {
      message.warning('Cari hesap zorunludur')
      return
    }
    if (!TL_KODLARI.has((dovizCinsi || '').toUpperCase()) && !(Number(dovizKuru) > 0)) {
      message.warning('Dövizli irsaliye için kur girilmelidir')
      return
    }
    const gecerliKalemler = kalemler.filter((k) => k.malzemeKod)
    if (gecerliKalemler.length === 0) {
      message.warning('En az bir malzeme kalemi girilmelidir')
      return
    }

    setLoading(true)
    try {
      const [cariHesapRecord, depoRecord, malzemeList] = await Promise.all([
        cariKod ? cariHesapApi.getByKod(cariKod) : Promise.resolve(null),
        depoKod ? depoApi.getByKod(depoKod) : Promise.resolve(null),
        malzemeApi.list(),
      ])
      const cariHesapId = cariHesapRecord?.id ?? null
      const depoId = depoRecord?.id ?? null
      const dovizBaslik = {
        dovizCinsi: dovizCinsi || null,
        dovizKuru: TL_KODLARI.has((dovizCinsi || '').toUpperCase()) ? null : (Number(dovizKuru) || null),
      }
      const kalemPayload: IrsaliyeKalem[] = []
      for (const k of gecerliKalemler) {
        const detaylar = (k.barkodDetaylari ?? []).filter((d) => (Number(d.miktar) || 0) > 0)
        const baz = {
          malzemeId: malzemeList.find((m) => m.kod === k.malzemeKod)?.id ?? null,
          tip: k.tip || null,
          olcuBirimi: k.hesapBirimi || null,
          birimFiyat: k.birimFiyat,
          doviz: k.doviz || 'TL',
          kdv: k.kdv || null,
          kdvDahil: k.kdvDahil,
          iskontoOrani: k.iskontoOrani || null,
          iskontoTutari: k.iskontoTutari || null,
          dovizTutari: k.dovizTutari,
          aciklama: k.aciklama || null,
          siparisKalemId: k.siparisKalemId,
          kaynakKalemId: k.kaynakKalemId ?? null,
          uretimHareketId: k.uretimHareketId ?? null,
          istenenGram: k.istenenGram || null,
          ebat: k.ebat || null,
          boyahaneRenkId: k.boyahaneRenkId,
          varyant1RenkId: k.varyant1RenkId,
          bedenId: k.bedenId ?? null,
          kaliteYapilmayacak: k.kaliteYapilmayacak,
          kkBarkodVar: k.kkBarkodVar ?? false,
          prosesler: (k.prosesler ?? []).map((p) => ({ islemId: p.islemId, sira: p.sira })),
        }
        // Yeni 134 kaydı: tek satır + alt tabloda ham barkod detayları.
        if (irsaliyeTipi === '134' && detaylar.length > 0 && !k.eskiCokSatir) {
          kalemPayload.push({
            ...(baz as any),
            uuid: k.uuid ?? null,
            takipNo: null,
            partiNo: null,
            brutAgirlik: k.brutKg,
            netAgirlik: k.kg,
            brutMetre: k.brutMt,
            netMetre: k.mt,
            adet: k.adet,
            miktar: hesapMiktariGetir(k),
            satirTutari: k.satirTutari,
            topSayisi: k.topSayisi || detaylar.length,
            sanalAgirlik: k.sanalKg ?? null,
            sanalMetre: k.sanalMt ?? null,
            sanalAdet: k.sanalAdet ?? null,
            sanalTopSayisi: k.sanalTopSayisi ?? null,
            barkodDetaylari: detaylar.map((d, idx) => ({
              sira: idx + 1,
              barkod: d.barkod || null,
              partiNo: d.partiNo || null,
              topNo: d.topNo ?? null,
              kg: Number(d.kg) || 0,
              mt: Number(d.mt) || 0,
              adet: Number(d.adet) || 0,
              miktar: Number(d.miktar) || 0,
              birim: d.birim || satirMiktarBilgisi(k).birim,
            })),
            tahsisler: k.tahsis,
          } as any)
          continue
        }
        // Eski çok satırlı 134 kaydı (gruplanmış görünüm) eski bölme davranışıyla kaydedilir.
        if (irsaliyeTipi === '134' && detaylar.length > 0 && k.eskiCokSatir) {
          const toplam = detaylar.reduce((s, d) => s + (Number(d.miktar) || 0), 0)
          detaylar.forEach((d, idx) => {
            const miktar = Number(Number(d.miktar).toFixed(4))
            const tahsisler = (k.tahsis ?? []).map((t) => {
              const pay = toplam > 0 ? (miktar * (Number(t.miktar) || 0)) / toplam : (Number(t.miktar) || 0)
              return { ...t, miktar: Number(pay.toFixed(4)) }
            })
            const birim = (d.birim || satirMiktarBilgisi(k).birim).toLowerCase()
            const detayHesap = satirHesapla({ ...k, brutKg: birim === 'kg' ? miktar : 0, kg: birim === 'kg' ? miktar : 0, brutMt: birim === 'mt' ? miktar : 0, mt: birim === 'mt' ? miktar : 0, adet: birim === 'adet' ? miktar : 0, hesapBirimi: birim } as KalemRow)
            kalemPayload.push({
              ...(baz as any),
              uuid: (d as any).uuid ?? (idx === 0 ? (k.uuid ?? null) : null),
              takipNo: d.barkod || null,
              partiNo: d.partiNo || null,
              brutAgirlik: birim === 'kg' ? miktar : 0,
              netAgirlik: birim === 'kg' ? miktar : 0,
              brutMetre: birim === 'mt' ? miktar : 0,
              netMetre: birim === 'mt' ? miktar : 0,
              adet: birim === 'adet' ? miktar : 0,
              miktar,
              satirTutari: detayHesap.satirTutari,
              dovizTutari: detayHesap.dovizTutari,
              topSayisi: d.topNo ?? 1,
              sanalAgirlik: birim === 'kg' ? miktar : 0,
              sanalMetre: birim === 'mt' ? miktar : 0,
              sanalAdet: birim === 'adet' ? miktar : 0,
              sanalTopSayisi: d.topNo ?? 1,
              tahsisler,
            } as any)
          })
          continue
        }
        kalemPayload.push({
          ...(baz as any),
          uuid: k.uuid ?? null,
          takipNo: k.barkod || null,
          partiNo: k.partiNo || null,
          brutAgirlik: k.brutKg,
          netAgirlik: k.kg,
          brutMetre: k.brutMt,
          netMetre: k.mt,
          adet: k.adet,
          miktar: hesapMiktariGetir(k),
          satirTutari: k.satirTutari,
          topSayisi: k.topSayisi || null,
          sanalAgirlik: k.sanalKg ?? null,
          sanalMetre: k.sanalMt ?? null,
          sanalAdet: k.sanalAdet ?? null,
          sanalTopSayisi: k.sanalTopSayisi ?? null,
          tahsisler: k.tahsis,
          // Detayı temizlenmiş yeni 134 satırında alt tablo da temizlensin.
          ...(irsaliyeTipi === '134' && !k.eskiCokSatir ? { barkodDetaylari: [] } : {}),
        } as any)
      }

      // e-İrsaliye alanları yalnızca satış tiplerinde gönderilir. Durum/ETTN/belge
      // no sunucuda yalnızca Oluştur/Gönder ile yazılır; kart kaydı bunları ezmez.
      const eIrsaliyePayload = satisEIrsaliyeMi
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

      if (id) {
        const updatePayload: any = {
          irsaliyeTarihi: irsaliyeTarihi.format('YYYY-MM-DD'),
          sevkTarihi: sevkTarihi ? sevkTarihi.format('YYYY-MM-DD') : null,
          terminTarihi: terminTarihi ? terminTarihi.format('YYYY-MM-DD') : null,
          sevkNo: belgeNo || null,
          onaylandi,
          // Stok oynatan tipler kayıtta tamamlandi alır (oluşturmadaki kural güncellemede de geçerli).
          tamamlandi: ['1','2','3','4','5','8','9','11','12','120','121','122','123','124','134'].includes(irsaliyeTipi) ? true : tamamlandi,
          aciklama: aciklama || null,
          cariHesapId,
          depoId,
          fasonTipiId: fasonTipiKayit,
          yetkili: yetkili || null,
          ...dovizBaslik,
          guncelleyen: kayitYapan,
          ...eIrsaliyePayload,
        }
        updatePayload.kalemler = kalemPayload
        await irsaliyeApi.update(id, updatePayload as Irsaliye)
      message.success('İrsaliye güncellendi')
      temizle()
      return id
    } else {
      const created = await irsaliyeApi.create({
        irsaliyeNo,
        irsaliyeTipi,
        irsaliyeTarihi: irsaliyeTarihi.format('YYYY-MM-DD'),
        sevkTarihi: sevkTarihi ? sevkTarihi.format('YYYY-MM-DD') : null,
        terminTarihi: terminTarihi ? terminTarihi.format('YYYY-MM-DD') : null,
        sevkNo: belgeNo || null,
        onaylandi,
        tamamlandi: ['1','2','3','4','5','8','9','11','12','120','121','122','123','124','134'].includes(irsaliyeTipi) ? true : tamamlandi,
        aciklama: aciklama || null,
        cariHesapId,
        depoId,
        fasonTipiId: fasonTipiKayit,
        yetkili: yetkili || null,
        ...dovizBaslik,
        kayitYapan,
        // 202'den açılan 134: kaynak talimatın id'si yazılır.
        talimatId: irsaliyeTipi === '134' ? (baslangicTalimatId ?? null) : null,
        ...eIrsaliyePayload,
        kalemler: kalemPayload,
      } as IrsaliyeFormData & { kalemler: IrsaliyeKalem[] })
      setLocalId(created.id)
      // Oluşan kalem id'lerini forma geri yaz: aynı formdan açılan sonraki fişte
      // kaynakKalemId bu id'lerle yazılır (aksi halde kaynak bağlantısı boş kalır).
      const createdKalemler = created.kalemler ?? []
      if (createdKalemler.length > 0) {
        const idByUuid = new Map<string, number>()
        for (const ck of createdKalemler) if (ck.uuid && ck.id) idByUuid.set(ck.uuid, ck.id)
        const siraByKey = new Map<string, number>()
        gecerliKalemler.forEach((k, i) => siraByKey.set(k.key, i))
        setKalemler((prev) =>
          prev.map((k) => {
            const sira = siraByKey.get(k.key)
            if (sira === undefined) return k
            const ck = createdKalemler[sira]
            const yeniId = (k.uuid ? idByUuid.get(k.uuid) : undefined) ?? ck?.id
            if (!yeniId) return k
            return { ...k, kalemId: yeniId, uuid: k.uuid ?? ck?.uuid ?? null }
          }),
        )
      }
      // 134 yeni kaydedildiyse talimat rozeti hemen görünsün.
      if (irsaliyeTipi === '134' && baslangicTalimatId) {
        setTalimatId(baslangicTalimatId)
        irsaliyeApi
          .get(baslangicTalimatId)
          .then((t) => setTalimatNo(t.irsaliyeNo ?? ''))
          .catch(() => {})
      }
      message.success('İrsaliye ve kalemler kaydedildi')
      temizle()
      return created.id
    }
  } catch (err: unknown) {
    message.error('Hata: ' + ((err as Error)?.message ?? String(err)))
    return undefined
  } finally {
    setLoading(false)
    }
  }

  const handleFaturaOlustur = async () => {
    let hedefId = id
    if (!hedefId) {
      hedefId = await handleKaydet()
      if (!hedefId) return
    }
    onCreateFatura?.({ faturaTipi: irsaliyeTipi, irsaliyeIds: [hedefId], fasonTipiId: fasonTipiKayit })
  }

  const handleFaturaAc = async () => {
    if (!bagliFaturaNo) return
    try {
      const f = await faturaApi.byNo(irsaliyeTipi, bagliFaturaNo)
      onOpenFatura?.({ id: f.id, faturaTipi: f.faturaTipi, faturaNo: f.faturaNo })
    } catch {
      message.warning('Bağlı fatura bulunamadı')
    }
  }

  const handleTalimatAc = () => {
    if (!talimatId) return
    onOpenIrsaliye?.({ id: talimatId, irsaliyeTipi: '202', irsaliyeNo: talimatNo })
  }

  // Silinen kaydın ardından sekme kapanmaz; form boş "yeni" kayıt durumuna döner.
  const formuSifirla = () => {
    setLocalId(undefined)
    setCariKod('')
    setDepoKod('')
    setIrsaliyeTarihi(dayjs())
    setSevkTarihi(irsaliyeTipi !== '201' && irsaliyeTipi !== '202' ? dayjs() : null)
    setTerminTarihi(irsaliyeTipi === '201' ? dayjs() : null)
    setBelgeNo('')
    setBagliFaturaNo('')
    setTalimatId(null)
    setTalimatNo('')
    setAciklama('')
    setYetkili('')
    setOnaylandi(false)
    setTamamlandi(false)
    setEIrsaliye({ ...bosEIrsaliye })
    setKalemler([])
    temizle()
    irsaliyeApi
      .nextIrsaliyeNo(irsaliyeTipi)
      .then((res) => setIrsaliyeNo(res.irsaliyeNo))
      .catch(() => setIrsaliyeNo('00000001'))
  }

  const handleSil = () => {
    if (!id) {
      message.warning('Önce kaydedilmiş bir irsaliye olmalı')
      return
    }
    modal.confirm({
      title: 'İrsaliyeyi Sil',
      content: `${irsaliyeTipiLabel} - ${irsaliyeNo} irsaliyesini silmek istediğinize emin misiniz?`,
      okText: 'Evet, sil',
      okButtonProps: { danger: true },
      cancelText: 'Vazgeç',
      onOk: async () => {
        try {
          await irsaliyeApi.remove(id)
          message.success('İrsaliye silindi')
          // Kart sekmesi: üst bileşen sekmeyi aynı yerde boş "yeni" formuna çevirir.
          // "Yeni" sekmesi: form yerinde sıfırlanır, sekme kapanmaz.
          if (onDeleted) {
            temizle()
            onDeleted(irsaliyeTipi)
          } else {
            formuSifirla()
          }
         } catch (err: unknown) {
           message.error('İrsaliye silinirken hata: ' + ((err as Error)?.message ?? String(err)))
        }
      },
    })
  }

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

  const focusNextCell = (currentColId: string, rowIndex: number) => {
    const editableCols = colDefs.map((c) => c.field as string).filter((f) => f && f !== 'key' && f !== 'malzemeAd' && f !== 'varyant1RenkAd' && f !== 'kaynakKalemId' && f !== 'siparisNo' && f !== 'modelKod' && f !== 'modelAd' && f !== 'beden' && f !== 'bedenKod' && f !== 'ilkRenk' && f !== 'dovizTutari')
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

  const colDefs = useMemo<ColDef<KalemRow>[]>(() => [
    {
      headerName: '', field: 'key', width: 40, minWidth: 40, maxWidth: 40,
      resizable: false, sortable: false, filter: false, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow }) => (
        <div className="!flex !items-center !justify-center !h-full !w-full">
          {satirKilitli ? null : (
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
          )}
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
          tip={p.data.tip === 'Hizmet' ? 6 : undefined}
          onChange={(kod, rec) => {
            const rawKdv = rec ? String((rec as Malzeme).kdvGenel ?? '').replace('%', '').replace(',', '.') : ''
            const kdv = parseFloat(rawKdv) || 0
            const hesapBirimi = (rec as Malzeme)?.hesapBirimi ?? p.data.hesapBirimi
            const barkod = (rec as Malzeme)?.barkod ?? ''
            const kdvDahil = (rec as Malzeme)?.kdvDahil ?? p.data.kdvDahil
            updateKalem(p.data.key, { malzemeKod: kod, malzemeAd: (rec as Malzeme)?.ad ?? '', barkod, kdv, hesapBirimi, kdvDahil })
            if (kod && p.node.rowIndex != null) focusNextCell('malzemeKod', p.node.rowIndex)
          }}
        />
      ),
    },
    { headerName: 'Malzeme Adı', field: 'malzemeAd', flex: 1, minWidth: 120 },
    ...(irsaliyeTipi === '134'
      ? []
      : [
          {
            headerName: 'Beden', field: 'bedenKod', width: 80,
            valueFormatter: (p) => p.value || '-',
          } as ColDef<KalemRow>,
        ]),
    // 134-Fasona Çıkış: satırın kaynaklandığı 202 talimat kaleminin id'si.
    // Aktarım sırasında görünür; kalan hesabı bu bağ üzerinden yürür (salt-okunur).
    ...(irsaliyeTipi === '134'
      ? [
          {
            headerName: 'Kaynak Kalem Id', field: 'kaynakKalemId', width: 130,
            valueFormatter: (p) => (p.value != null ? String(p.value) : '-'),
          } as ColDef<KalemRow>,
          // Hizmet sevki satırlarında sipariş/model/beden/ilk renk (canlı, salt-okunur).
          { headerName: 'Sipariş No', field: 'siparisNo', width: 110, valueFormatter: (p) => p.value || '-' } as ColDef<KalemRow>,
          { headerName: 'Model', field: 'modelKod', width: 120, valueFormatter: (p) => p.value || '-' } as ColDef<KalemRow>,
          { headerName: 'Model Adı', field: 'modelAd', width: 160, valueFormatter: (p) => p.value || '-' } as ColDef<KalemRow>,
          { headerName: 'Beden', field: 'beden', width: 80, valueFormatter: (p) => p.value || p.data?.bedenKod || '-' } as ColDef<KalemRow>,
          { headerName: 'Renk', field: 'ilkRenk', width: 160, valueFormatter: (p) => p.value || '-' } as ColDef<KalemRow>,
        ]
      : []),
    {
      headerName: 'Varyant 1', field: 'varyant1RenkId', width: 130, cellClass: '!p-0',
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
      headerName: 'Varyant 1 Açıklama', field: 'varyant1RenkAd', width: 160,
      valueFormatter: (p) => p.value || '-',
    },
    // Fason fişlerde Ebat kendi blokunda var; diğerlerinde (121 POS dahil) beden burada görünür.
    ...(fasonFisTipleri.includes(irsaliyeTipi)
      ? []
      : [
          {
            headerName: 'Ebat', field: 'ebat', width: 110, cellClass: '!p-0',
            cellRenderer: (p: { data: KalemRow; value: string; node: { rowIndex: number | null } }) => (
              <CellTextInput
                value={p.value ?? ''}
                onCommit={(val) => updateKalem(p.data.key, { ebat: val })}
                onEnter={() => p.node.rowIndex != null && focusNextCell('ebat', p.node.rowIndex)}
                className="!w-full !h-full !text-[12px] kalem-input"
              />
            ),
          } as ColDef<KalemRow>,
        ]),
    ...(fasonFisTipleri.includes(irsaliyeTipi)
      ? [
          {
            // Boyahane Renk Kartı (Renk.tip=2). Seçici Kod sütununda; id arka planda tutulur,
            // ad ayrı sütunda gösterilir. Kayda sadece boyahaneRenkId gider.
            headerName: 'Boyahane Renk Kodu', field: 'boyahaneRenkId', width: 130, cellClass: '!p-0',
            cellRenderer: (p: { data: KalemRow }) => (
              <SearchableRenkSelect
                tip={2}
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
          } as ColDef<KalemRow>,
          {
            headerName: 'Boyahane Renk Adı', field: 'boyahaneRenkAd', width: 160,
            valueFormatter: (p) => p.value || '-',
          } as ColDef<KalemRow>,
          {
            headerName: 'İstenen Gram', field: 'istenenGram', width: 110, cellClass: '!p-0', type: 'rightAligned',
            cellRenderer: (p: { data: KalemRow; value: number; node: { rowIndex: number | null } }) => (
              <TurkishNumberInput
                value={p.value}
                onChange={(val) => updateKalem(p.data.key, { istenenGram: val })}
                onEnter={() => p.node.rowIndex != null && focusNextCell('istenenGram', p.node.rowIndex)}
                className="!w-full !h-full !text-[12px] kalem-input"
              />
            ),
          } as ColDef<KalemRow>,
          {
            headerName: 'Ebat', field: 'ebat', width: 110, cellClass: '!p-0',
            cellRenderer: (p: { data: KalemRow; value: string; node: { rowIndex: number | null } }) => (
              <CellTextInput
                value={p.value ?? ''}
                onCommit={(val) => updateKalem(p.data.key, { ebat: val })}
                onEnter={() => p.node.rowIndex != null && focusNextCell('ebat', p.node.rowIndex)}
                className="!w-full !h-full !text-[12px] kalem-input"
              />
            ),
          } as ColDef<KalemRow>,
          {
            headerName: 'Top Sayısı', field: 'topSayisi', width: 100, cellClass: '!p-0', type: 'rightAligned',
            cellRenderer: (p: { data: KalemRow; value: number; node: { rowIndex: number | null } }) => {
              if (irsaliyeTipi === '11') {
                // Canlı KK sayısı henüz gelmediyse kayıtlı top_sayisi gösterilir.
                // (Eskiden burada '-' kalıyordu; 3 bağlı barkod varken bile boş görünüyordu.)
                const canli = canliTopSayiMap[p.data.key]
                const goster = canli ?? p.data.topSayisi
                return <div className="!w-full !h-full !flex !items-center !justify-end !text-[12px] !pr-2">{goster ?? '-'}</div>
              }
              return (
                <TurkishNumberInput
                  value={p.value}
                  onChange={(val) => updateKalem(p.data.key, { topSayisi: Math.round(val) })}
                  onEnter={() => p.node.rowIndex != null && focusNextCell('topSayisi', p.node.rowIndex)}
                  className="!w-full !h-full !text-[12px] kalem-input"
                />
              )
            },
          } as ColDef<KalemRow>,
          {
            // Satıra seçilen prosesler, sıra numarasına göre (sağ tık → Prosesler... ile düzenlenir).
            headerName: 'Prosesler', field: 'prosesler', width: 180,
            valueFormatter: (p) => prosesAdlariGetir(p.value as KalemProses[]) || '-',
          } as ColDef<KalemRow>,
        ]
      : []),
    // 11-Fasondan Giriş: kaleme "kalite kontrol gerekmez" işareti. İşaretli kalemler
    // Kalite Kontrol Girişleri'ndeki "Kalite Bekleyen" listesine girmez.
    ...(irsaliyeTipi === '11'
      ? [
          {
            headerName: 'Kalite Yapılmayacak', field: 'kaliteYapilmayacak', width: 160, cellClass: '!p-0',
            cellRenderer: (p: { data: KalemRow }) => (
              <Checkbox
                checked={!!p.data.kaliteYapilmayacak}
                onChange={(e) => updateKalem(p.data.key, { kaliteYapilmayacak: e.target.checked })}
              />
            ),
          } as ColDef<KalemRow>,
        ]
      : []),
    {
      headerName: 'Barkod', field: 'barkod', width: 120, resizable: true,
      valueFormatter: (p) => p.value || '-',
    },
    {
      headerName: 'Parti No', field: 'partiNo', width: 110, resizable: true, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow; value: string; node: { rowIndex: number | null } }) => (
        <CellTextInput
          value={p.value ?? ''}
          onCommit={(val) => updateKalem(p.data.key, { partiNo: val })}
          onEnter={() => p.node.rowIndex != null && focusNextCell('partiNo', p.node.rowIndex)}
          className="!w-full !h-full !text-[12px] kalem-input"
        />
      ),
    },
    {
      headerName: 'Brüt Kg', field: 'brutKg', width: 90, cellClass: '!p-0', type: 'rightAligned',
      cellRenderer: (p: { data: KalemRow; value: number; node: { rowIndex: number | null } }) => (
        <TurkishNumberInput
          value={p.value}
          onChange={(val) => updateKalem(p.data.key, { brutKg: val })}
          onEnter={() => p.node.rowIndex != null && focusNextCell('brutKg', p.node.rowIndex)}
          disabled={satirKilitli}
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
          onEnter={() => p.node.rowIndex != null && focusNextCell('kg', p.node.rowIndex)}
          disabled={satirKilitli}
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
          onEnter={() => p.node.rowIndex != null && focusNextCell('brutMt', p.node.rowIndex)}
          disabled={satirKilitli}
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
          onEnter={() => p.node.rowIndex != null && focusNextCell('mt', p.node.rowIndex)}
          disabled={satirKilitli}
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
          onEnter={() => p.node.rowIndex != null && focusNextCell('adet', p.node.rowIndex)}
          disabled={satirKilitli}
          className="!w-full !h-full !text-[12px] kalem-input"
        />
      ),
    },
    // 11-Fasondan Giriş: salt-okunur karşılaştırma alanları. İlk giriş değerini taşır;
    // KK barkodu bağlandığında değişmez. Stoğu etkilemez.
    ...(irsaliyeTipi === '11'
      ? [
          {
            headerName: 'Sanal Kg', field: 'sanalKg', width: 100, cellClass: '!p-0 !text-[#6b7280]', type: 'rightAligned',
            valueFormatter: (p: { value: number | null | undefined }) => (Number(p.value) || 0).toLocaleString('tr-TR', { maximumFractionDigits: 2 }),
          } as ColDef<KalemRow>,
          {
            headerName: 'Sanal Mt', field: 'sanalMt', width: 100, cellClass: '!p-0 !text-[#6b7280]', type: 'rightAligned',
            valueFormatter: (p: { value: number | null | undefined }) => (Number(p.value) || 0).toLocaleString('tr-TR', { maximumFractionDigits: 2 }),
          } as ColDef<KalemRow>,
          {
            headerName: 'Sanal Adet', field: 'sanalAdet', width: 100, cellClass: '!p-0 !text-[#6b7280]', type: 'rightAligned',
            valueFormatter: (p: { value: number | null | undefined }) => (Number(p.value) || 0).toLocaleString('tr-TR', { maximumFractionDigits: 2 }),
          } as ColDef<KalemRow>,
          {
            headerName: 'Sanal Top', field: 'sanalTopSayisi', width: 100, cellClass: '!p-0 !text-[#6b7280]', type: 'rightAligned',
            valueFormatter: (p: { value: number | null | undefined }) => (Number(p.value) || 0).toLocaleString('tr-TR', { maximumFractionDigits: 0 }),
          } as ColDef<KalemRow>,
        ]
      : []),
    {
      headerName: 'Hesap Birimi', field: 'hesapBirimi', width: 110, cellClass: '!p-0',
      cellRenderer: (p: { data: KalemRow }) => (
        <Select
          size="small"
          value={p.data.hesapBirimi}
          onChange={(val) => updateKalem(p.data.key, { hesapBirimi: val })}
          disabled={satirKilitli}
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
  ], [irsaliyeTipi, satirKilitli])

  const storageKey = 'irsaliyeKarti_' + irsaliyeTipi
  const kolonLayoutKey = useCallback(
    () => `kolon_layout_${kullanici?.id ?? 'anonim'}_${storageKey}`,
    [kullanici?.id, storageKey],
  )
  const [kolonChooserOpen, setKolonChooserOpen] = useState(false)
  const kalemGridDefaultColDef = useMemo(() => ({ resizable: true, sortable: false }), [])
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return defaultHiddenColsFor(irsaliyeTipi)
    try {
      const raw = localStorage.getItem(kolonLayoutKey())
      if (!raw) return defaultHiddenColsFor(irsaliyeTipi)
      const kayitlar: KolonKaydi[] = JSON.parse(raw)
      return new Set(kayitlar.filter((k) => k.gizli).map((k) => k.kolonAdi))
    } catch { return defaultHiddenColsFor(irsaliyeTipi) }
  })

  const chooserCols = useMemo(
    () =>
      colDefs
        .map((c) => ({
          id: c.colId ?? c.field ?? '',
          label: c.headerName ?? '',
        }))
        .filter((c) => c.id && c.id !== 'key'),
    [colDefs],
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
        } else {
          const defaults = defaultHiddenColsFor(irsaliyeTipi)
          if (defaults.size > 0) api.setColumnsVisible(Array.from(defaults), false)
          setHiddenCols(defaults)
        }
        syncHiddenFromGrid()
      })
      .catch(() => {
        const defaults = defaultHiddenColsFor(irsaliyeTipi)
        if (defaults.size > 0) api.setColumnsVisible(Array.from(defaults), false)
        setHiddenCols(defaults)
        syncHiddenFromGrid()
      })
  }, [applyKolonKayitlari, syncHiddenFromGrid, irsaliyeTipi, storageKey, kolonLayoutKey])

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

  const [fasonGidenlerOpen, setFasonGidenlerOpen] = useState(false)
  const [fasonGidenlerData, setFasonGidenlerData] = useState<Irsaliye[]>([])
  const [fasonGidenGirislerData, setFasonGidenGirislerData] = useState<Irsaliye[]>([])
  // 202 kalem id → sipariş rengi. 134'te varyant taşınmıyor; 11'e aktarımda kaynak
  // 202 kaleminin varyantı kullanılır (zincir: 202 kalem → 134 kalem → 11 kalem).
  const [talimatVaryantlari, setTalimatVaryantlari] = useState<
    Map<number, { id: number | null; kod: string; ad: string }>
  >(new Map())
  const [fasonGidenlerYukleniyor, setFasonGidenlerYukleniyor] = useState(false)
  const [fasonGidenArama, setFasonGidenArama] = useState('')
  const fasonGidenGridRef = useRef<GridApi>(null)

  // 134-Fasona Çıkış: açık 202 talimatlarını listeler, seçilen kalemleri içe aktarır.
  // Kalan hesap: 202 brüt mt − (134 kalemlerinde kaynakKalemId ile toplanan 134 brüt mt).
  const [acikTalimatlariOpen, setAcikTalimatlariOpen] = useState(false)
  const [acikTalimatlariData, setAcikTalimatlariData] = useState<Irsaliye[]>([])
  const [acikTalimatlariCikisData, setAcikTalimatlariCikisData] = useState<Irsaliye[]>([])
  const [acikTalimatlariYukleniyor, setAcikTalimatlariYukleniyor] = useState(false)
  const [acikTalimatlariArama, setAcikTalimatlariArama] = useState('')
  const acikTalimatGridRef = useRef<GridApi>(null)

  const [hamBarkodOpen, setHamBarkodOpen] = useState(false)
  const [hamBarkodYukleniyor, setHamBarkodYukleniyor] = useState(false)
  const [hamBarkodAdaylar, setHamBarkodAdaylar] = useState<(DepoBarkodSatir & { sec: number; secBirim?: 'mt' | 'kg' | 'adet'; kalanBirim?: number })[]>([])
  const [hamBarkodHedef, setHamBarkodHedef] = useState<KalemRow | null>(null)

  const openFasonGidenler = () => {
    setFasonGidenlerOpen(true)
    setFasonGidenlerYukleniyor(true)
    setFasonGidenArama('')
    irsaliyeApi
      .list()
      .then((res) => {
        setFasonGidenlerData(res.filter((i) => String(i.irsaliyeTipi) === '134'))
        setFasonGidenGirislerData(res.filter((i) => String(i.irsaliyeTipi) === '11'))
        // 134'ün kaynağı olan 202 kalemlerinin sipariş rengi (varyant) haritası.
        const harita = new Map<number, { id: number | null; kod: string; ad: string }>()
        for (const i of res) {
          if (String(i.irsaliyeTipi) !== '202') continue
          for (const k of i.kalemler ?? []) {
            if (k.id == null) continue
            harita.set(k.id, {
              id: k.varyant1RenkId ?? k.varyant1Renk?.id ?? null,
              kod: k.varyant1Renk?.kod ?? '',
              ad: k.varyant1Renk?.ad ?? '',
            })
          }
        }
        setTalimatVaryantlari(harita)
      })
      .catch(() => {
        setFasonGidenlerData([])
        setFasonGidenGirislerData([])
        setTalimatVaryantlari(new Map())
      })
      .finally(() => setFasonGidenlerYukleniyor(false))
  }

  const openAcikTalimatlari = () => {
    setAcikTalimatlariOpen(true)
    setAcikTalimatlariYukleniyor(true)
    setAcikTalimatlariArama('')
    irsaliyeApi
      .list()
      .then((res) => {
        // Açık talimatlar: tüm 202-Fason Talimatları. Kalan <= 0 olanlar listeden düşer
        // (tamamen 134'e çıkış yapılmışsa). tamamlandi filtresi YOK: kalan hesabı yeterli.
        setAcikTalimatlariData(res.filter((i) => String(i.irsaliyeTipi) === '202'))
        // Kalan hesap için 134 çıkışları: kaynakKalemId ile daha önce aktarılan brüt mt toplanır.
        setAcikTalimatlariCikisData(res.filter((i) => String(i.irsaliyeTipi) === '134'))
      })
      .catch(() => {
        setAcikTalimatlariData([])
        setAcikTalimatlariCikisData([])
      })
      .finally(() => setAcikTalimatlariYukleniyor(false))
  }

  const [hizmetAdayOpen, setHizmetAdayOpen] = useState(false)
  const [hizmetAdayYon, setHizmetAdayYon] = useState<'gidis' | 'gelis'>('gidis')
  const [hizmetAdayData, setHizmetAdayData] = useState<HizmetAdayi[]>([])
  const [hizmetAdayYukleniyor, setHizmetAdayYukleniyor] = useState(false)
  const [hizmetAdayArama, setHizmetAdayArama] = useState('')
  const hizmetAdayGridRef = useRef<GridApi>(null)

  const openHizmetAdaylari = async (yon: 'gidis' | 'gelis') => {
    if (!cariKod) {
      message.warning('Önce cari hesap seçin')
      return
    }
    setHizmetAdayYon(yon)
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
      const list = await uretimHareketApi.hizmetAdaylari(yon, cari.id)
      setHizmetAdayData(list)
      if (list.length === 0) message.info('Bu cari için uygun hizmet hareketi bulunamadı')
    } catch (e) {
      message.error(hataMetni(e))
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
        ...emptyKalem(),
        tip: 'Hizmet',
        malzemeKod: h.hizmetMalzemeKod ?? '',
        malzemeAd: h.hizmetMalzemeAd ?? '',
        adet: miktar,
        hesapBirimi: 'adet',
        sanalAdet: miktar,
        birimFiyat: Number(h.birimFiyat) || 0,
        doviz: h.dovizCinsi || dovizCinsi || 'TL',
        kdv: Number(h.kdv) || 0,
        kdvDahil: !!h.kdvDahil,
        aciklama: h.oneriAciklama ?? '',
        kaliteYapilmayacak: true,
        uretimHareketId: h.id,
        siparisNo: h.siparisNo ?? '',
        modelKod: h.modelKod ?? '',
        modelAd: h.modelAd ?? '',
        beden: h.beden ?? '',
        ilkRenk: h.ilkRenk ?? '',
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

  const openHamBarkodSec = async () => {
    const hedef = sagTikSatir ?? gridApiRef.current?.getSelectedRows()?.[0] ?? null
    if (!hedef || !hedef.malzemeKod) {
      message.warning('Önce bir satır seçin')
      return
    }
    if (!depoKod) {
      message.warning('Depo seçilmeden barkod seçilemez')
      return
    }
    const { miktar: ihtiyac, birim: birimKey } = satirMiktarBilgisi(hedef)
    if (!(ihtiyac > 0)) {
      message.warning('Satır miktarı 0')
      return
    }
    setHamBarkodHedef(hedef)
    setHamBarkodOpen(true)
    setHamBarkodYukleniyor(true)
    try {
      const barkodlar = await depoBarkodApi.list(depoKod)
      const uygun = barkodlar
        .filter((b) => b.malzemeKod === hedef.malzemeKod)
        .sort((a, b) => {
          const pa = a.partiNo ?? ''
          const pb = b.partiNo ?? ''
          if (pa !== pb) return pa.localeCompare(pb)
          return (a.topNo ?? 0) - (b.topNo ?? 0)
        })
      let kalan = ihtiyac
      const adaylar = uygun.map((b) => {
        const bKalan = Number((b as any)[birimKey]) || 0
        const sec = bKalan > 0 && kalan > 0.0001 ? bKalan : 0
        if (sec > 0) kalan = Number((kalan - sec).toFixed(4))
        return { ...b, sec: Number(sec.toFixed(4)), secBirim: birimKey, kalanBirim: bKalan }
      })
      setHamBarkodAdaylar(adaylar)
      const secilenler = adaylar.filter((b: any) => (Number(b.sec) || 0) > 0)
      // Uygun barkod yoksa satır miktarları sıfırlanmaz; yalnızca uyarı verilir.
      if (secilenler.length > 0) {
        let toplamKg = 0
        let toplamMt = 0
        let toplamAdet = 0
        for (const b of secilenler as any[]) {
          const bKg = Number(b.kg) || 0
          const bMt = Number(b.mt) || 0
          const bAd = Number(b.adet) || 0
          const kaynak = birimKey === 'kg' ? bKg : birimKey === 'adet' ? bAd : bMt
          const sec = Number(b.sec) || 0
          const oran = kaynak > 0 ? Math.min(1, sec / kaynak) : 1
          toplamKg += bKg * oran
          toplamMt += bMt * oran
          toplamAdet += bAd * oran
        }
        toplamKg = Number(toplamKg.toFixed(4))
        toplamMt = Number(toplamMt.toFixed(4))
        toplamAdet = Number(toplamAdet.toFixed(4))
        setKalemler((rows) => rows.map((k) => {
          if (k.key !== hedef.key) return k
          const row = { ...k }
          row.barkod = secilenler.length === 1 ? (secilenler[0].barkod ?? '') : `${secilenler.length} barkod`
          row.partiNo = secilenler.length === 1 ? (secilenler[0].partiNo ?? '') : ''
          row.topSayisi = secilenler.length
          row.brutKg = toplamKg
          row.kg = toplamKg
          row.brutMt = toplamMt
          row.mt = toplamMt
          row.adet = toplamAdet
          row.sanalKg = row.kg
          row.sanalMt = row.mt
          row.sanalAdet = row.adet
          row.sanalTopSayisi = row.topSayisi
          row.barkodDetaylari = secilenler.map((b: any) => ({
            barkod: b.barkod ?? '', partiNo: b.partiNo ?? '', topNo: b.topNo ?? null,
            kg: Number(b.kg) || 0, mt: Number(b.mt) || 0, adet: Number(b.adet) || 0,
            miktar: Number(Number(b.sec).toFixed(4)), birim: birimKey,
          }))
          const hesap = satirHesapla(row)
          row.satirTutari = hesap.satirTutari
          row.dovizTutari = hesap.dovizTutari
          return row
        }))
      }
      if (!adaylar.some((a) => (Number((a as any).kalanBirim) || 0) > 0)) {
        message.warning(`Uygun ham barkod bulunamadı (${hedef.malzemeKod} · ${birimKey} · Depo: ${depoKod})`)
      }
    } catch (err: unknown) {
      setHamBarkodAdaylar([])
      message.error('Barkodlar alınamadı: ' + hataMetni(err))
    } finally {
      setHamBarkodYukleniyor(false)
    }
  }

  const hamBarkodUygula = () => {
    if (!hamBarkodHedef) return
    const secilenler = hamBarkodAdaylar.filter((b) => (Number(b.sec) || 0) > 0)
    if (secilenler.length === 0) {
      message.warning('Miktar girilmiş barkod seçilmedi')
      return
    }
    const { birim: hedefBirim } = satirMiktarBilgisi(hamBarkodHedef)
    const birimKey: MiktarBirimi = hedefBirim
    let toplamKg = 0
    let toplamMt = 0
    let toplamAdet = 0
    for (const b of secilenler as any[]) {
      const bKg = Number(b.kg) || 0
      const bMt = Number(b.mt) || 0
      const bAd = Number(b.adet) || 0
      const kaynak = birimKey === 'kg' ? bKg : birimKey === 'adet' ? bAd : bMt
      const sec = Number(b.sec) || 0
      const oran = kaynak > 0 ? Math.min(1, sec / kaynak) : 1
      toplamKg += bKg * oran
      toplamMt += bMt * oran
      toplamAdet += bAd * oran
    }
    toplamKg = Number(toplamKg.toFixed(4))
    toplamMt = Number(toplamMt.toFixed(4))
    toplamAdet = Number(toplamAdet.toFixed(4))
    const row: KalemRow = { ...emptyKalem(dovizCinsi), ...hamBarkodHedef }
    row.key = hamBarkodHedef.key
    row.uuid = hamBarkodHedef.uuid ?? null
    row.kalemId = hamBarkodHedef.kalemId ?? null
    row.kalemDbId = hamBarkodHedef.kalemDbId ?? null
    row.kkBarkodVar = false
    row.barkod = secilenler.length === 1 ? (secilenler[0].barkod ?? '') : `${secilenler.length} barkod`
    row.partiNo = secilenler.length === 1 ? (secilenler[0].partiNo ?? '') : (hamBarkodHedef.partiNo ?? '')
    row.topSayisi = secilenler.length
    row.hesapBirimi = hamBarkodHedef.hesapBirimi || birimKey
    row.brutKg = toplamKg
    row.kg = toplamKg
    row.brutMt = toplamMt
    row.mt = toplamMt
    row.adet = toplamAdet
    row.sanalKg = row.kg
    row.sanalMt = row.mt
    row.sanalAdet = row.adet
    row.sanalTopSayisi = row.topSayisi
    row.barkodDetaylari = secilenler.map((b) => ({
      barkod: b.barkod ?? '',
      partiNo: b.partiNo ?? '',
      topNo: b.topNo ?? null,
      kg: Number(b.kg) || 0,
      mt: Number(b.mt) || 0,
      adet: Number(b.adet) || 0,
      miktar: Number(Number(b.sec).toFixed(4)),
      birim: birimKey,
    }))
    const hesap = satirHesapla(row)
    row.satirTutari = hesap.satirTutari
    row.dovizTutari = hesap.dovizTutari
    setKalemler((prev) => prev.map((k) => (k.key === hamBarkodHedef.key ? row : k)))
    setHamBarkodOpen(false)
    message.success(`${secilenler.length} barkod seçildi`)
  }

  // Onay yalnızca yetkili kullanıcı tarafından, kaydetten ayrı onay uç noktasıyla verilir.
  const handleOnay = async (onay: boolean) => {
    if (!id) {
      message.warning('Onaydan önce fişi kaydetmelisiniz')
      return
    }
    try {
      const guncel = await irsaliyeApi.setOnay(id, onay)
      setOnaylandi(!!guncel.onaylandi)
      setTamamlandi(!!guncel.tamamlandi)
      setOnaylayan(guncel.onaylayan ?? null)
      setOnayTarihi(guncel.onayTarihi ?? null)
      temizle()
      message.success(onay ? 'Fiş onaylandı (Kesinleşti)' : 'Onay kaldırıldı (Onaysız)')
    } catch (err: unknown) {
      message.error('Onay işlemi hatası: ' + hataMetni(err))
    }
  }

  const handleTamamlandi = async (tamam: boolean) => {
    if (!id) {
      message.warning('Önce fişi kaydetmelisiniz')
      return
    }
    try {
      const guncel = await irsaliyeApi.setTamamlandi(id, tamam)
      setTamamlandi(!!guncel.tamamlandi)
      message.success(tamam ? 'Sipariş tamamlandı olarak işaretlendi' : 'Tamamlandı durumu kaldırıldı')
    } catch (err: unknown) {
      message.error('İşlem hatası: ' + hataMetni(err))
    }
  }

  const handleKaynakSiparisTamamla = async () => {
    if (!id) return
    try {
      const kaynaklar = await irsaliyeApi.kaynakSiparisler(id)
      if (kaynaklar.length === 0) {
        message.info('Bu irsaliyeye bağlı 201 siparişi yok')
        return
      }
      const hedef = kaynaklar.filter((k) => !k.tamamlandi)
      if (hedef.length === 0) {
        message.info('Bağlı sipariş(ler) zaten tamamlandı')
        return
      }
      const nolar = hedef.map((k) => k.irsaliyeNo ?? `#${k.id}`).join(', ')
      modal.confirm({
        title: 'Siparişi Tamamlandı İşaretle',
        content: `${nolar} numaralı sipariş(ler) tamamlandı olarak işaretlenecek. Devam edilsin mi?`,
        okText: 'Evet',
        cancelText: 'Vazgeç',
        onOk: async () => {
          for (const k of hedef) await irsaliyeApi.setTamamlandi(k.id, true)
          message.success(`${hedef.length} sipariş tamamlandı olarak işaretlendi`)
        },
      })
    } catch (err: unknown) {
      message.error('İşlem hatası: ' + hataMetni(err))
    }
  }

  const handleIrsaliyeOlustur = () => {
    // 201: onaysız siparişten irsaliye oluşturulamaz.
    if (irsaliyeTipi === '201' && !onaylandi) {
      message.warning('Onaysız sipariş üzerinden irsaliye oluşturamazsınız. Önce context menüden Onayla yapın.')
      return
    }
    // Belge bazında aktarım: seçimden bağımsız TÜM geçerli satırlar aktarılır.
    // (Satıra tıklanması seçim oluşturuyordu ve 134'e tek satır gidiyordu.)
    const kaynak = kalemler.filter((k) => Boolean(k.malzemeKod))
    if (kaynak.length === 0) {
      message.warning('Aktarılacak kalem yok')
      return
    }
    const kalemlerOut: IrsaliyeBaslangicKalem[] = []
    for (const k of kaynak) {
      // Miktar hesap biriminden bağımsız okunur (kg → kg, mt → mt).
      const { miktar, birim } = satirMiktarBilgisi(k)
      if (!(miktar > 0)) {
        message.error(`${k.malzemeKod} ${k.malzemeAd} için miktar girilmemiş`)
        return
      }
      // Brüt miktar da taşınır (miktar = net). Kaynakta brüt yoksa hedefte nete eşitlenir.
      const brutMiktar =
        birim === 'kg' ? (Number(k.brutKg) || null) : birim === 'mt' ? (Number(k.brutMt) || null) : null
      // 202-Fason Talimatı -> 134-Fasona Çıkış: varyant (sipariş rengi) DÜŞÜRÜLÜR.
      // Çıkış ham kumaştır; boyahane kartı dönüşte (11-Fasondan Giriş) seçilir.
      kalemlerOut.push({
        malzemeKod: k.malzemeKod,
        malzemeAd: k.malzemeAd,
        miktar,
        brutMiktar,
        // Brüt ölçüler birimden bağımsız, alan alan taşınır (hesapBirimi yalnızca fatura içindir).
        brutKg: Number(k.brutKg) || null,
        brutMt: Number(k.brutMt) || null,
        adet: Number(k.adet) || null,
        birim,
        birimFiyat: k.birimFiyat || undefined,
        cariHesapKod: cariKod || undefined,
        depoKod: depoKod || undefined,
        aciklama: k.aciklama || '',
        partiNo: k.partiNo || null,
        siparisKalemId: k.siparisKalemId ?? null,
        // Kaynak kalem: bu satırın kendi id'si (kayıtlı fişten aktarımda). Yeni satırsa üstten gelen kaynak korunur.
        kaynakKalemId: k.kalemId ?? k.kaynakKalemId ?? null,
        // Kumaş bilgileri talimattan çıkışa aynen taşınır.
        istenenGram: k.istenenGram || undefined,
        ebat: k.ebat || undefined,
        topSayisi: k.topSayisi || undefined,
        // Boyahane rengi boya siparişinin kendisi -> 202'den 134'e taşınır (kod/ad dahil, ekranda görünsün).
        boyahaneRenkId: k.boyahaneRenkId ?? null,
        boyahaneRenkKod: k.boyahaneRenkKod || undefined,
        boyahaneRenkAd: k.boyahaneRenkAd || undefined,
        // 202 → 134 ham kumaş çıkışıdır: sipariş rengi (varyant) taşınmaz.
        // 201 → 1 (satın alma irsaliyesi) akışında varyant korunur.
        varyant1RenkId: irsaliyeTipi === '202' ? null : (k.varyant1RenkId ?? null),
        bedenId: k.bedenId ?? null,
        bedenKod: k.bedenKod || null,
        // Birleşmiş satırın tahsis dağılımı sonraki fişe de taşınır (salt-okunur detay).
        tahsis: k.tahsis ?? [],
        // Satıra seçilen prosesler sonraki fişe de taşınır (134'te düzenlenebilir).
        prosesler: (k.prosesler ?? []).map((p) => ({ ...p })),
      })
    }
    // 201 -> Satın Alma İrsaliyesi (tip 1); 202 -> Fasona Çıkış (tip 134, fason tipi aynen taşınır)
    // Kayıtlı 202'den açılıyorsa talimat id'si de taşınır (kaydederken 134'e yazılır).
    onCreateIrsaliye?.(irsaliyeTipi === '202' ? '134' : '1', kalemlerOut, irsaliyeTipi === '202' ? fasonTipiKayit : null, irsaliyeTipi === '202' ? (id ?? null) : null)
  }

  // e-İrsaliye işlemleri sunucudaki kayıtlı fiş üzerinden çalışır; karttaki
  // durum/no alanları işlem sonrası tazelenir.
  const eIrsaliyeTazele = () => {
    if (!id) return
    eIrsaliyeApi
      .get(id)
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

  const eIrsaliyeAc = async () => {
    if (!id) {
      message.warning('Önce fişi kaydedin')
      return
    }
    if (kirli) {
      message.warning('Fişte kaydedilmemiş değişiklikler var, önce kaydedin')
      return
    }
    const temiz = (v?: string | null) => (v ?? '').trim().replace(/\s+/g, ' ')
    const anlamsiz = (v: string) => !!v && /^[.\-_/]+$/.test(v)
    const nakliyeciUnvan = temiz(eIrsaliye.nakliyeciUnvan)
    const nakliyeciAd = temiz(eIrsaliye.nakliyeciAd)
    const nakliyeciSoyad = temiz(eIrsaliye.nakliyeciSoyad)
    const nakliyeciTc = (eIrsaliye.nakliyeciTc ?? '').trim()
    const plaka = (eIrsaliye.nakliyeciPlaka ?? '').trim().toUpperCase().replace(/\s+/g, '')
    if ([nakliyeciUnvan, nakliyeciAd, nakliyeciSoyad, nakliyeciTc, plaka].some(anlamsiz)) {
      message.error('Nakliyeci bilgileri geçersiz (nokta/tire gibi değerler kullanılamaz)')
      return
    }
    if (!plaka) {
      message.error('Nakliyeci plakası zorunludur')
      return
    }
    if (!/^(0[1-9]|[1-7][0-9]|8[01])[A-Z]{1,3}[0-9]{2,5}$/.test(plaka)) {
      message.error('Nakliyeci plakası geçersiz. Örnek format: 20ABC123 (boşluksuz)')
      return
    }
    if (!/^[1-9][0-9]{10}$/.test(nakliyeciTc)) {
      message.error('Nakliyeci TC kimlik no zorunludur ve 11 hane olmalı')
      return
    }
    if (!nakliyeciUnvan && !(nakliyeciAd && nakliyeciSoyad)) {
      message.error('Nakliyeci unvanı veya ad-soyad zorunludur')
      return
    }
    const iptalMi = eIrsaliye.durum === 'İptal'
    if (eIrsaliye.eIrsaliyeNo && !iptalMi && eIrsaliye.durum === 'Dosya Gönderildi') {
      message.warning('Gönderilmiş e-İrsaliye yeniden oluşturulamaz; belgenin içeriği değiştirilemez')
      return
    }
    const yeniden = !!eIrsaliye.eIrsaliyeNo && !iptalMi
    try {
      const p = await eIrsaliyeApi.olustur(id, yeniden ? { yenile: true } : undefined)
      setEIrsaliye((prev) => ({
        ...prev,
        durum: p.eIrsaliye.durum ?? prev.durum,
        ettnNo: p.eIrsaliye.ettnNo ?? prev.ettnNo,
        eIrsaliyeNo: p.eIrsaliye.eIrsaliyeNo ?? prev.eIrsaliyeNo,
        xsltDosyaAdi: p.eIrsaliye.xsltDosyaAdi ?? prev.xsltDosyaAdi,
      }))
      setEIrsaliyeModal({ open: true, otomatik: false, yeniden: false })
    } catch (err: unknown) {
      message.error(hataMetni(err, 'e-İrsaliye oluşturulamadı'))
    }
  }

  const eIrsaliyeGonder = () => {
    if (!id) return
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
          await eIrsaliyeApi.gonder(id)
          message.success('e-İrsaliye gönderildi (simülasyon)')
          eIrsaliyeTazele()
        } catch (e) {
          message.error(hataMetni(e))
        }
      },
    })
  }

  const eIrsaliyeIptal = () => {
    if (!id) return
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
          await eIrsaliyeApi.iptal(id)
          message.success('e-İrsaliye iptal edildi')
          eIrsaliyeTazele()
        } catch (e) {
          message.error(hataMetni(e))
        }
      },
    })
  }

  const eIrsaliyeBelgeNoSifirla = () => {
    if (!id) return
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
          await eIrsaliyeApi.belgeNoSifirla(id)
          message.success('Belge no sıfırlandı; numara sayaçtan geri alındı')
          eIrsaliyeTazele()
        } catch (e) {
          message.error(hataMetni(e))
        }
      },
    })
  }

  const fasonTipiEtkinAd = fasonTipiAd || fasonTipleri.find((f) => f.id === fasonTipiKayit)?.ad || ''
  const fasonTipiIsletme = fasonTipiEtkinAd.trim().toLocaleLowerCase('tr-TR') === 'işletme'

  const temelMenuItems: MenuProps['items'] =
    irsaliyeTipi === '11'
      ? [
          { key: 'save-columns', label: 'Kolon Durumu Kaydet', onClick: saveKolonlar },
          ...(cariKod
            ? [{ key: 'hizmet-gelen', label: 'Üretim İşçilik Gelen Fişi Oluştur', onClick: () => openHizmetAdaylari('gelis') }]
            : []),
          { key: 'barkod-detay', label: 'Barkod Detayları', onClick: openBarkodDetay },
          { key: 'tahsis-detay', label: 'Tahsis Detayları', onClick: openTahsisDetay },
          { key: 'fason-gidenler', label: 'Fason Gidenler', onClick: () => openFasonGidenler() },
          { key: 'fatura-olustur', label: 'Fatura Oluştur', onClick: handleFaturaOlustur },
        ]
      : irsaliyeTipi === '201'
        ? [
            { key: 'save-columns', label: 'Kolon Durumu Kaydet', onClick: saveKolonlar },
            { key: 'irsaliye-olustur', label: 'İrsaliye Oluştur', onClick: handleIrsaliyeOlustur },
            { key: 'tahsis-detay', label: 'Tahsis Detayları', onClick: openTahsisDetay },
          ]
        : irsaliyeTipi === '202'
          ? [
              { key: 'save-columns', label: 'Kolon Durumu Kaydet', onClick: saveKolonlar },
              { key: 'irsaliye-olustur', label: 'Fasona Çıkış (134) Oluştur', onClick: handleIrsaliyeOlustur },
              { key: 'tahsis-detay', label: 'Tahsis Detayları', onClick: openTahsisDetay },
              { key: 'prosesler', label: 'Prosesler...', onClick: openProsesler },
            ]
            : irsaliyeTipi === '134'
              ? [
                  { key: 'save-columns', label: 'Kolon Durumu Kaydet', onClick: saveKolonlar },
                  ...(cariKod && depoKod && fasonTipiIsletme
                    ? [{ key: 'hizmet-sevk', label: 'Üretim İşçilik Sevk İrsaliyesi Oluştur', onClick: () => openHizmetAdaylari('gidis') }]
                    : []),
                  { key: 'acik-talimatlar', label: 'Açık Talimatlar (202)...', onClick: openAcikTalimatlari },
                  { key: 'ham-barkod-sec', label: 'Ham Barkoddan Seç', onClick: openHamBarkodSec },
                  { key: 'barkod-detay', label: 'Barkod Detayları', onClick: openBarkodDetay },
                  { key: 'fatura-olustur', label: 'Fatura Oluştur', onClick: handleFaturaOlustur },
                  { key: 'tahsis-detay', label: 'Tahsis Detayları', onClick: openTahsisDetay },
                  { key: 'prosesler', label: 'Prosesler...', onClick: openProsesler },
                ]
              : id
                ? [
                    { key: 'save-columns', label: 'Kolon Durumu Kaydet', onClick: saveKolonlar },
                    ...(HAM_STOK_GIRIS_TIPLERI.has(irsaliyeTipi)
                      ? [{ key: 'tahsis-detay', label: 'Tahsis Detayları', onClick: openTahsisDetay }]
                      : []),
                    { key: 'fatura-olustur', label: 'Fatura Oluştur', onClick: handleFaturaOlustur },
                    ...(irsaliyeTipi === '1' && onayIzinli ? [{ key: 'siparis-tamamlandi', label: 'Siparişi Tamamlandı İşaretle', onClick: handleKaynakSiparisTamamla }] : []),
                  ]
                : [
                    { key: 'save-columns', label: 'Kolon Durumu Kaydet', onClick: saveKolonlar },
                    { key: 'fatura-olustur', label: 'Fatura Oluştur', onClick: handleFaturaOlustur },
                  ]

  const eIrsaliyeMenuItems: NonNullable<MenuProps['items']> = [
    {
      key: 'e-irsaliye-goruntule',
      label: 'e-İrsaliye Görüntüle',
      disabled: !eIrsaliye.eIrsaliyeNo || eIrsaliye.durum === 'İptal',
      onClick: () => setEIrsaliyeModal({ open: true, otomatik: false, yeniden: false }),
    },
    {
      key: 'e-irsaliye-olustur',
      label:
        eIrsaliye.eIrsaliyeNo && eIrsaliye.durum !== 'İptal'
          ? 'Yeniden Oluştur'
          : 'e-İrsaliye Oluştur',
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

  const contextMenuItems: MenuProps['items'] =
    satisEIrsaliyeMi && id
      ? [
          ...(temelMenuItems ?? []),
          {
            key: 'e-irsaliye-islemleri',
            label: 'e-İrsaliye İşlemleri',
            icon: <FileTextOutlined />,
            children: eIrsaliyeMenuItems,
          },
        ]
      : temelMenuItems

  const iceriAktar = () => {
    const secili = fasonGidenGridRef.current?.getSelectedRows() ?? []
    if (secili.length === 0) {
      message.warning('İçe aktarılacak kalem seçiniz')
      return
    }
    const yeniKalemler: KalemRow[] = secili.map((k: FasonGidenSatir) => {
      // Brüt ölçüler birim gözetilmeden kaynaktan taşınır; hesapBirimi yalnızca
      // fatura tutarı hesabında kullanılır. Kısmi gelişte kalan oranı uygulanır.
      const kaynakMiktar = kaynakKalemMiktarBilgisi(k).miktar
      const kalan = Number(k.kalan) || 0
      const oran = kaynakMiktar > 0 && kalan > 0 && kalan < kaynakMiktar ? kalan / kaynakMiktar : 1
      const olcek = (v: unknown) => {
        const n = Number(v) || 0
        return n ? Math.round(n * oran * 10000) / 10000 : 0
      }
      // 134 ham çıkıştır, varyant taşımaz; sipariş rengi kaynak 202 kaleminden gelir.
      const talimatVaryant =
        k.kaynakKalemId != null ? talimatVaryantlari.get(k.kaynakKalemId) : undefined
      return {
        key: Math.random().toString(36).slice(2),
        uuid: null,
        kaliteYapilmayacak: false,
        kalemDbId: null,
        kkBarkodVar: false,
        tip: k.tip ?? 'Malzeme',
        malzemeKod: k.malzeme?.kod ?? (k.malzemeId != null ? String(k.malzemeId) : ''),
        malzemeAd: k.malzeme?.ad ?? '',
        // Barkod GERÇEK barkodu taşır (malzemenin barkodu, yoksa 134'ün takip no'su).
        // Kaynak 134 kalemi FK'si (kaynakKalemId) ile izlenir — barkod alanına teknik
        // olarak kalem id yazılmaz.
        barkod: k.malzeme?.barkod ?? k.takipNo ?? '',
        // Fason girişinde miktarlar 134'teki brüt ölçülerden aynen taşınır,
        // net ve fire BOŞ kalır: operatör gerçekte dönen brüt/net miktarını girer.
        brutKg: olcek(Number(k.brutAgirlik) || Number(k.netAgirlik)),
        kg: 0,
        brutMt: olcek(Number(k.brutMetre) || Number(k.netMetre)),
        mt: 0,
        adet: olcek(k.adet),
        sanalKg: 0,
        sanalMt: 0,
        sanalAdet: 0,
        sanalTopSayisi: 0,
        hesapBirimi: k.olcuBirimi || 'kg',
        birimFiyat: Number(k.birimFiyat) || 0,
        doviz: k.doviz || 'TL',
        kdv: Number(k.kdv) || 0,
        kdvDahil: k.kdvDahil ?? false,
        iskontoOrani: Number(k.iskontoOrani) || 0,
        iskontoTutari: Number(k.iskontoTutari) || 0,
        satirTutari: Number(k.satirTutari) || 0,
        dovizTutari: Number((k as any).dovizTutari) || 0,
        aciklama: k.aciklama ?? '',
        partiNo: k.partiNo ?? '',
        siparisKalemId: k.siparisKalemId ?? null,
        // 11 giriş kaleminin kaynağı 134'ün kalemidir (zincir: 202 → 134 → 11).
        kalemId: null,
        kaynakKalemId: k.id ?? null,
        uretimHareketId: null,
        // Kumaş bilgileri 134'ten 11'e aynen taşınır.
        istenenGram: Number(k.istenenGram) || 0,
        ebat: k.ebat ?? '',
        topSayisi: Number(k.topSayisi) || 0,
        // Boyahane rengi 134'den gelir (boya siparişi verilirken seçilmişti), aynen taşınır.
        boyahaneRenkId: k.boyahaneRenkId ?? k.boyahaneRenk?.id ?? null,
        boyahaneRenkKod: k.boyahaneRenk?.kod ?? '',
        boyahaneRenkAd: k.boyahaneRenk?.ad ?? '',
        // Sipariş rengi (varyant) 134'ten değil, bağlı 202 talimat kaleminden taşınır.
        varyant1RenkId: talimatVaryant?.id ?? null,
        varyant1RenkKod: talimatVaryant?.kod ?? '',
        varyant1RenkAd: talimatVaryant?.ad ?? '',
        bedenId: k.bedenId ?? k.beden?.id ?? null,
        bedenKod: k.beden?.kod ?? '',
        fire: null,
        // 134'teki birleşmiş satırın tahsis dağılımı 11 girişine de taşınır.
        tahsis: (k.tahsisler ?? []).map((t) => ({
          siparisKalemId: t.siparisKalemId ?? null,
          siparisNo: t.siparisNo ?? '',
          modelKod: t.modelKod ?? '',
          miktar: Number(t.miktar) || 0,
        })),
        hamStokTahsis: [],
        // 134'teki proses seçimleri 11 girişine de taşınır (sıralarıyla).
        prosesler: (k.islemler ?? [])
          .map((x, i) => ({ islemId: x.islem?.id ?? x.islemId ?? 0, ad: x.islem?.ad ?? '', sira: (x as { sira?: number }).sira ?? i + 1 }))
          .filter((x) => x.islemId > 0 && x.ad),
      }
    })
    setKalemler((prev) => {
      const bosMu = prev.every((p) => !p.malzemeKod)
      return bosMu ? yeniKalemler : [...prev, ...yeniKalemler]
    })
    message.success(`${yeniKalemler.length} kalem içe aktarıldı`)
    setFasonGidenlerOpen(false)
  }

  // 134-Fasona Çıkış: seçilen açık 202 talimatı kalemlerini bu 134'e aktarır.
  // 202 → 134: varyant1 (sipariş rengi) düşer, aktarım KALAN miktar kadar yapılır.
  const acikTalimatlariIceriAktar = () => {
    const secili = acikTalimatGridRef.current?.getSelectedRows() ?? []
    if (secili.length === 0) {
      message.warning('İçe aktarılacak kalem seçiniz')
      return
    }
    const yeniKalemler: KalemRow[] = secili.map((k: IrsaliyeKalem & { kalan: number }) => {
      // Miktarlar hesap biriminden bağımsız, alan alan taşınır (kg → kg, mt → mt);
      // hesapBirimi yalnızca fatura tutarı hesabında kullanılır. Kısmi aktarımda
      // kalan miktar oranı uygulanır.
      const kaynakMiktar =
        Number(k.brutMetre) || Number(k.netMetre) || Number(k.brutAgirlik) || Number(k.netAgirlik) || Number(k.adet) || 0
      const kalan = Number(k.kalan) || 0
      const oran = kaynakMiktar > 0 && kalan > 0 && kalan < kaynakMiktar ? kalan / kaynakMiktar : 1
      const olcek = (v: unknown) => {
        const n = Number(v) || 0
        return n ? Math.round(n * oran * 10000) / 10000 : 0
      }
      const satir: KalemRow = {
        key: Math.random().toString(36).slice(2),
        uuid: null,
        kaliteYapilmayacak: false,
        kalemDbId: null,
        kkBarkodVar: false,
        tip: k.tip ?? 'Malzeme',
        malzemeKod: k.malzeme?.kod ?? (k.malzemeId != null ? String(k.malzemeId) : ''),
        malzemeAd: k.malzeme?.ad ?? '',
        barkod: k.id != null ? String(k.id) : '',
        bedenId: k.bedenId ?? k.beden?.id ?? null,
        bedenKod: k.beden?.kod ?? '',
        brutKg: olcek(Number(k.brutAgirlik) || 0),
        kg: olcek(Number(k.netAgirlik) || 0),
        brutMt: olcek(Number(k.brutMetre) || 0),
        mt: olcek(Number(k.netMetre) || 0),
        adet: olcek(k.adet),
        hesapBirimi: k.olcuBirimi || 'mt',
        birimFiyat: Number(k.birimFiyat) || 0,
        doviz: k.doviz || 'TL',
        kdv: Number(k.kdv) || 0,
        kdvDahil: k.kdvDahil ?? false,
        iskontoOrani: Number(k.iskontoOrani) || 0,
        iskontoTutari: Number(k.iskontoTutari) || 0,
        satirTutari: 0,
        dovizTutari: 0,
        aciklama: k.aciklama ?? '',
        partiNo: k.partiNo ?? '',
        siparisKalemId: k.siparisKalemId ?? null,
        kalemId: null,
        // 134'ün kaynağı 202'nin kalemidir (zincir: 202 → 134 → 11).
        kaynakKalemId: k.id ?? null,
        uretimHareketId: null,
        istenenGram: Number(k.istenenGram) || 0,
        ebat: k.ebat ?? '',
        topSayisi: Number(k.topSayisi) || 0,
        boyahaneRenkId: k.boyahaneRenkId ?? k.boyahaneRenk?.id ?? null,
        boyahaneRenkKod: k.boyahaneRenk?.kod ?? '',
        boyahaneRenkAd: k.boyahaneRenk?.ad ?? '',
        // 134-Fasona Çıkış ham kumaştır: 202'deki sipariş rengi (varyant) taşınmaz.
        varyant1RenkId: null,
        varyant1RenkKod: '',
        varyant1RenkAd: '',
        fire: null,
        tahsis: (k.tahsisler ?? []).map((t) => ({
          siparisKalemId: t.siparisKalemId ?? null,
          siparisNo: t.siparisNo ?? '',
          modelKod: t.modelKod ?? '',
          miktar: Number(t.miktar) || 0,
        })),
        hamStokTahsis: [],
        prosesler: (k.islemler ?? [])
          .map((x, i) => ({ islemId: x.islem?.id ?? x.islemId ?? 0, ad: x.islem?.ad ?? '', sira: (x as { sira?: number }).sira ?? i + 1 }))
          .filter((x) => x.islemId > 0 && x.ad),
      }
      const hesap = satirHesapla(satir)
      satir.satirTutari = hesap.satirTutari
      satir.dovizTutari = hesap.dovizTutari
      return satir
    })
    setKalemler((prev) => {
      const bosMu = prev.every((p) => !p.malzemeKod)
      return bosMu ? yeniKalemler : [...prev, ...yeniKalemler]
    })
    message.success(`${yeniKalemler.length} kalem içe aktarıldı`)
    setAcikTalimatlariOpen(false)
  }

  // "Fason Gidenler" listesi: 11'te seçilen cariye (fasoncu/boyahane) stok çıkışı
  // yapılmış 134'ler. Cari seçilmemişse tüm 134'ler listelenir (modal'da uyarı çıkar).
  const fasonGidenlerFiltreli = useMemo(
    () => (cariKod ? fasonGidenlerData.filter((d) => d.cariHesap?.kod === cariKod) : fasonGidenlerData),
    [fasonGidenlerData, cariKod],
  )

  const fasonGidenSatirlar = useMemo(() => {
    // 134 kalem id → o kalemden gelen 11'lerin BRÜT miktarı toplamı.
    // Eşleştirme kaynağı: 11 kaleminin kaynakKalemId'si (134 kalem FK'si).
    // Eski kod takipNo (serbest metin) ile eşleştiriyordu → hiçbir miktar düşülmüyordu.
    const gorulenMiktar = new Map<string, number>()

    // Ölçü birimine göre kalemdeki miktar (brüt doluysa brüt, boşsa net) — ortak yardımcı.
    // NOT: Fason akışında operatör miktarı çoğu zaman NET alanına yazıyor (brüt boş
    // kalıyor) — mevcut kayıtlar böyle. Sabit "brüt" okumak miktarı 0 yapıp satırları gizliyordu.

    // 134 kalem id'leri — takipNo fallback'ının güvenli kullanımı için (barkod artık
    // gerçek barkodu taşıyor; eski kayıtlarda takipNo = 134 kalem id idi).
    const kaynakKalemIds = new Set<string>()
    for (const i of fasonGidenlerData) {
      for (const k of i.kalemler ?? []) {
        if (k.tip === 'Hizmet') continue
        if (k.id != null) kaynakKalemIds.add(String(k.id))
      }
    }
    const kaynakIdBul = (kalem: IrsaliyeKalem): number | null => {
      if (kalem.kaynakKalemId != null) return kalem.kaynakKalemId
      if (kalem.takipNo && kaynakKalemIds.has(kalem.takipNo)) return Number(kalem.takipNo)
      return null
    }

    // Kaydedilmiş diğer 11 (Fasondan Giriş) fişleri — birden fazla geliş birikir.
    // Eşleştirme: kaynakKalemId (FK) varsa o, yoksa takipNo (eski kayıtlarda 134 kalem id'si).
    // Açık olan 11 fişinin kendisi HARİÇ: onun kalemleri aşağıda formdan sayılır (mükerrer düşmesin).
    for (const giris of fasonGidenGirislerData) {
      if (id != null && giris.id === id) continue
      for (const k of giris.kalemler ?? []) {
        if (k.tip === 'Hizmet') continue
        const kaynakId = kaynakIdBul(k)
        if (kaynakId == null || !Number.isFinite(kaynakId)) continue
        const m = kaynakKalemMiktarBilgisi(k).miktar
        const key = String(kaynakId)
        gorulenMiktar.set(key, (gorulenMiktar.get(key) ?? 0) + m)
      }
    }

    // Bu fişteki (kaydedilmemiş) 11 kalemleri — kaynak 134 kalemi kaynakKalemId ile
    // taşınır (eski kayıtlarda barkod alanında 134 kalem id'si idi).
    for (const k of kalemler) {
      if (k.tip === 'Hizmet') continue
      let kaynakId = k.kaynakKalemId ?? null
      if (kaynakId == null && k.barkod && kaynakKalemIds.has(k.barkod)) kaynakId = Number(k.barkod)
      if (kaynakId == null || !Number.isFinite(kaynakId)) continue
      const m = satirMiktarBilgisi(k).miktar
      const key = String(kaynakId)
      gorulenMiktar.set(key, (gorulenMiktar.get(key) ?? 0) + m)
    }

    const kaynakMiktar = (k: IrsaliyeKalem): number => kaynakKalemMiktarBilgisi(k).miktar

    const rows: FasonGidenSatir[] = []
    const arama = fasonGidenArama.trim().toLocaleLowerCase('tr-TR')
    for (const i of fasonGidenlerFiltreli) {
      // Fiş düzeyi eşleşme: fiş no, belge no, cari, fason alt tipi
      const fisMetni = `${i.irsaliyeNo} ${i.sevkNo ?? ''} ${i.cariHesap?.ad ?? ''} ${i.cariHesap?.kod ?? ''} ${i.fasonTipi?.ad ?? ''}`
      const fisEslesme = !arama || fisMetni.toLocaleLowerCase('tr-TR').includes(arama)
      for (const k of i.kalemler ?? []) {
        if (k.tip === 'Hizmet') continue
        // 134 varyant taşımaz; listede bağlı 202 kaleminin sipariş rengi gösterilir.
        const talimatVaryant =
          k.kaynakKalemId != null ? talimatVaryantlari.get(k.kaynakKalemId) : undefined
        // Kalem düzeyi eşleşme: malzeme, varyant, boyahane rengi, takip no, açıklama
        const kalemMetni = `${k.malzeme?.kod ?? ''} ${k.malzeme?.ad ?? ''} ${talimatVaryant?.kod ?? k.varyant1Renk?.kod ?? ''} ${talimatVaryant?.ad ?? k.varyant1Renk?.ad ?? ''} ${k.boyahaneRenk?.kod ?? ''} ${k.boyahaneRenk?.ad ?? ''} ${k.takipNo ?? ''} ${(k.barkodDetaylari ?? []).map((b) => b.barkod ?? '').join(' ')} ${k.aciklama ?? ''}`
        const kalemEslesme = !arama || kalemMetni.toLocaleLowerCase('tr-TR').includes(arama)
        if (!fisEslesme && !kalemEslesme) continue
        const idStr = k.id != null ? String(k.id) : null
        const kalan = kaynakMiktar(k) - (idStr ? (gorulenMiktar.get(idStr) ?? 0) : 0)
        if (idStr && kalan <= 0) continue
        rows.push({
          ...(k as IrsaliyeKalem),
          // Varyant sütunu 202'deki sipariş rengini gösterir (134'te bu alan boş).
          ...(talimatVaryant && talimatVaryant.id != null
            ? {
                varyant1RenkId: talimatVaryant.id,
                varyant1Renk: {
                  id: talimatVaryant.id,
                  kod: talimatVaryant.kod,
                  ad: talimatVaryant.ad,
                },
              }
            : {}),
          fisNo: i.irsaliyeNo,
          belgeNo: i.sevkNo ?? '',
          tarih: i.irsaliyeTarihi,
          cariAd: i.cariHesap?.ad ?? '',
          fasonTipiAd: i.fasonTipi?.ad ?? '',
          kalan,
        })
      }
    }
    return rows
  }, [fasonGidenlerData, fasonGidenlerFiltreli, fasonGidenGirislerData, talimatVaryantlari, kalemler, fasonGidenArama, id])

  // Açık 202 talimatlarının kalemleri (134 formunda içe aktarma listesi).
  // Seçili cari ile 202 carisi aynı değilse (veya cari seçilmemişse) liste boş gelir.
  const acikTalimatlariFiltreli = acikTalimatlariData.filter(
    (d) =>
      !!cariKod &&
      d.cariHesap?.kod === cariKod &&
      (!acikTalimatlariArama ||
        `${d.irsaliyeNo} ${d.cariHesap?.ad ?? ''} ${d.cariHesap?.kod ?? ''} ${d.sevkNo ?? ''}`
          .toLocaleLowerCase('tr-TR')
          .includes(acikTalimatlariArama.toLocaleLowerCase('tr-TR'))),
  )

  const acikTalimatlariSatirlar = useMemo(() => {
    // Kalan hesabı aynı ölçü boyutunda yürür: brüt doluysa brüt, boşsa net.
    // kg → kg, mt → mt okunur; hesapBirimi bu hesaba karışmaz.
    const kaynakMiktar = (k: IrsaliyeKalem): number =>
      Number(k.brutMetre) || Number(k.netMetre) || Number(k.brutAgirlik) || Number(k.netAgirlik) || Number(k.adet) || 0

    // 134 çıkış kalemlerinden daha önce aktarılan miktarları topla
    // (kaynakKalemId → 202 kalem id). Açık olan 134 fişinin kendisi HARİÇ: o fişin
    // kalemleri aşağıda formdan (kalemler) sayılır. İkisini birden sayarsak mükerrer
    // düşülür ve kalan yanlışlıkla 0'ın altına inip satır listeden kaybolur.
    const aktarilan = new Map<string, number>()
    for (const cikis of acikTalimatlariCikisData) {
      if (id != null && cikis.id === id) continue
      for (const k of cikis.kalemler ?? []) {
        if (k.tip === 'Hizmet') continue
        if (k.kaynakKalemId == null) continue
        const key = String(k.kaynakKalemId)
        aktarilan.set(key, (aktarilan.get(key) ?? 0) + kaynakMiktar(k))
      }
    }
    // Açık formdaki (kaydedilmiş veya henüz kaydedilmemiş) 134 kalemlerini de say.
    for (const k of kalemler) {
      if (k.tip === 'Hizmet') continue
      if (k.kaynakKalemId == null) continue
      const key = String(k.kaynakKalemId)
      const m = Number(k.brutMt) || Number(k.mt) || Number(k.brutKg) || Number(k.kg) || Number(k.adet) || 0
      aktarilan.set(key, (aktarilan.get(key) ?? 0) + m)
    }

    const rows: (IrsaliyeKalem & {
      talimatNo: string
      tarih: string | null
      cariAd: string
      fasonTipiAd: string
      kalan: number
    })[] = []
    for (const talimat of acikTalimatlariFiltreli) {
      for (const k of talimat.kalemler ?? []) {
        if (k.tip === 'Hizmet') continue
        const idStr = k.id != null ? String(k.id) : null
        const kalan = kaynakMiktar(k) - (idStr ? (aktarilan.get(idStr) ?? 0) : 0)
        if (idStr && kalan <= 0) continue
        rows.push({
          ...(k as IrsaliyeKalem),
          talimatNo: talimat.irsaliyeNo,
          tarih: talimat.irsaliyeTarihi,
          cariAd: talimat.cariHesap?.ad ?? '',
          fasonTipiAd: talimat.fasonTipi?.ad ?? '',
          kalan,
        })
      }
    }
    return rows
  }, [acikTalimatlariFiltreli, acikTalimatlariCikisData, kalemler, id])

  const acikTalimatlariKolonlar = useMemo<ColDef<any>[]>(
    () => [
      { headerName: 'Talimat No', field: 'talimatNo', width: 110, cellClass: '!text-[#f57c00] !font-medium' },
      // Seçilen 202 kaleminin id'si; 134'e aktarılırken kaynakKalemId olarak yazılır.
      { headerName: 'Kaynak Kalem Id', field: 'id', width: 130, type: 'rightAligned', valueFormatter: (p) => (p.value != null ? String(p.value) : '-') },
      { headerName: 'Tarih', field: 'tarih', width: 100, valueFormatter: (p) => formatTarih(p.value) },
      { headerName: 'Cari Hesap', field: 'cariAd', flex: 1, minWidth: 140, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Fason Alt Tipi', field: 'fasonTipiAd', width: 140, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Malzeme Kodu', field: 'malzeme.kod', width: 110, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Malzeme Adı', field: 'malzeme.ad', flex: 1, minWidth: 140, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Brüt Kg', field: 'brutAgirlik', width: 90, type: 'rightAligned', valueFormatter: (p) => formatTR(Number(p.value) || 0) },
      { headerName: 'Brüt Mt', field: 'brutMetre', width: 90, type: 'rightAligned', valueFormatter: (p) => formatTR(Number(p.value) || 0) },
      { headerName: 'Adet', field: 'adet', width: 90, type: 'rightAligned', valueFormatter: (p) => formatTR(Number(p.value) || 0) },
      { headerName: 'Birim', field: 'olcuBirimi', width: 80, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Kalan', field: 'kalan', width: 90, type: 'rightAligned', cellClass: '!font-semibold !text-[#f57c00]', valueFormatter: (p) => formatTR(Number(p.value) || 0) },
      { headerName: 'Boyahane Renk', field: 'boyahaneRenk.kod', width: 120, valueFormatter: (p) => p.value || '-' },
    ],
    [],
  )

  const fasonGidenSatirKolonlar = useMemo<ColDef<FasonGidenSatir>[]>(
    () => [
      { headerName: 'Çıkış Fiş No', field: 'fisNo', width: 110, cellClass: '!text-[#f57c00] !font-medium' },
      { headerName: 'Belge No', field: 'belgeNo', width: 100, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Tarih', field: 'tarih', width: 100, valueFormatter: (p) => formatTarih(p.value) },
      { headerName: 'Cari Hesap', field: 'cariAd', flex: 1, minWidth: 120, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Fason Alt Tipi', field: 'fasonTipiAd', width: 140, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Tip', field: 'tip', width: 80, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Malzeme Kodu', field: 'malzeme.kod', width: 110, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Malzeme Adı', field: 'malzeme.ad', flex: 1, minWidth: 140, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Varyant 1', field: 'varyant1Renk.kod', width: 100, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Boyahane Renk Kodu', field: 'boyahaneRenk.kod', width: 130, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Boyahane Renk Adı', field: 'boyahaneRenk.ad', width: 150, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Takip No', field: 'takipNo', width: 110, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Brüt Kg', field: 'brutAgirlik', width: 90, type: 'rightAligned', valueFormatter: (p) => formatTR(Number(p.value) || 0) },
      { headerName: 'Kg', field: 'netAgirlik', width: 90, type: 'rightAligned', valueFormatter: (p) => formatTR(Number(p.value) || 0) },
      { headerName: 'Brüt Mt', field: 'brutMetre', width: 90, type: 'rightAligned', valueFormatter: (p) => formatTR(Number(p.value) || 0) },
      { headerName: 'Mt', field: 'netMetre', width: 90, type: 'rightAligned', valueFormatter: (p) => formatTR(Number(p.value) || 0) },
      { headerName: 'Adet', field: 'adet', width: 90, type: 'rightAligned', valueFormatter: (p) => formatTR(Number(p.value) || 0) },
      { headerName: 'Birim', field: 'olcuBirimi', width: 80, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Kalan', field: 'kalan', width: 90, type: 'rightAligned', valueFormatter: (p) => formatTR(Number(p.value) || 0) },
      { headerName: 'Açıklama', field: 'aciklama', width: 160, valueFormatter: (p) => p.value || '-' },
    ],
    [],
  )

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

  const onayMenuItems: MenuProps['items'] = [
    {
      key: 'onayla',
      label: 'Onayla (Kesinleşti)',
      icon: <CheckCircleOutlined />,
      disabled: onaylandi,
      onClick: () => handleOnay(true),
    },
    {
      key: 'onay-kaldir',
      label: 'Onayı Kaldır (Onaysız)',
      icon: <CloseCircleOutlined />,
      disabled: !onaylandi,
      onClick: () => handleOnay(false),
    },
    { type: 'divider' },
    {
      key: 'tamamlandi',
      label: 'Tamamlandı Olarak İşaretle',
      disabled: !onaylandi || tamamlandi,
      onClick: () => handleTamamlandi(true),
    },
    {
      key: 'tamamlandi-kaldir',
      label: 'Tamamlandıyı Kaldır',
      disabled: !tamamlandi,
      onClick: () => handleTamamlandi(false),
    },
  ]

  const toplam = kalemler.reduce((acc, k) => acc + (k.satirTutari || satirHesapla(k).satirTutari), 0)
  const toplamMatrah = kalemler.reduce((acc, k) => acc + satirHesapla(k).matrah, 0)
  const toplamKdv = toplam - toplamMatrah
  const kalemSayisi = kalemler.length
  const dovizliIrsaliye = !TL_KODLARI.has((dovizCinsi || '').toUpperCase())
  const dovizToplamGoster = dovizliIrsaliye && Number(dovizKuru) > 0
  const dovizKarsiligi = (v: number) => (dovizToplamGoster ? v / Number(dovizKuru) : 0)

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
              delete: { onClick: handleSil, label: 'Sil', disabled: !id || (irsaliyeTipi === '201' && onaylandi && !onayliSilIzni), danger: true },
              report: { disabled: !id },
            })}
          />
        </div>
        <div className="!flex-1 !min-h-0 !flex !flex-col">
          <Tabs
            defaultActiveKey="genel"
            size="small"
            tabBarGutter={2}
            className={`!flex-1 !flex !flex-col !min-h-0 !overflow-hidden [&_.ant-tabs-body-holder]:!min-h-0 [&_.ant-tabs-body-holder]:!overflow-hidden [&_.ant-tabs-body]:!h-full [&_.ant-tabs-body]:!min-h-0 [&_.ant-tabs-body]:!overflow-hidden [&_.ant-tabs-content]:!h-full [&_.ant-tabs-content]:!min-h-0 [&_.ant-tabs-content]:!overflow-hidden [&_.ant-tabs-nav]:!mb-2 [&_.ant-tabs-nav]:!border-b [&_.ant-tabs-nav]:!border-gray-200 [&_.ant-tabs-nav]:!flex-shrink-0 [&_.ant-tabs-tab]:!text-[12px] [&_.ant-tabs-tab]:!px-2 [&_.ant-tabs-tab]:!py-1 [&_.ant-tabs-tab]:!bg-[#E0E0E0] [&_.ant-tabs-tab]:!border [&_.ant-tabs-tab]:!border-gray-200 [&_.ant-tabs-tab]:!text-[#333] [&_.ant-tabs-tab-active]:!bg-white [&_.ant-tabs-tab-active]:!border-t-2 [&_.ant-tabs-tab-active]:!border-t-[#FF9933] [&_.ant-tabs-tab-active]:!text-[#FF9933] [&_.ant-tabs-ink-bar]:!hidden${satisEIrsaliyeMi ? '' : ' [&_.ant-tabs-nav]:!hidden'}`}
            items={[
              {
                key: 'genel',
                label: 'Genel',
                children: (
                  <div className="!flex !flex-col !h-full">
          <Dropdown
            menu={{ items: onayMenuItems }}
            trigger={['contextMenu']}
            disabled={irsaliyeTipi !== '201' || !onayIzinli}
          >
          <div className="!flex-shrink-0 !space-y-1.5">
            <div className="!flex !gap-2">
              <div className="!shrink-0 !border !border-gray-200 !rounded-sm !p-2">
                <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">Genel Bilgiler</div>
                <div className="!space-y-0.5">
                  <div className="!flex !items-center !gap-3">
                    <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Fiş No</div>
                    <Input size="small" value={irsaliyeNo} className="!w-48 !text-[12px]" readOnly />
                  </div>
                  <div className="!flex !items-center !gap-3">
                    <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Fiş Tarihi</div>
                    <DatePicker size="small" value={irsaliyeTarihi} onChange={(d) => d && setIrsaliyeTarihi(d)} format="DD.MM.YYYY" placeholder="Fiş tarihi" className="!w-48 !text-[12px]" />
                  </div>
                  <div className="!flex !items-center !gap-3">
                    <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">{irsaliyeTipi === '201' || irsaliyeTipi === '202' ? 'Termin Tarihi' : 'Sevk Tarihi'}</div>
                    {irsaliyeTipi === '201' || irsaliyeTipi === '202' ? (
                      <DatePicker size="small" value={terminTarihi} onChange={(d) => setTerminTarihi(d)} format="DD.MM.YYYY" placeholder="Termin tarihi" className="!w-48 !text-[12px]" />
                    ) : (
                      <DatePicker size="small" value={sevkTarihi} onChange={(d) => setSevkTarihi(d)} format="DD.MM.YYYY" placeholder="Sevk tarihi" className="!w-48 !text-[12px]" />
                    )}
                  </div>
                  {irsaliyeTipi !== '201' && (
                    <div className="!flex !items-center !gap-3">
                      <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Belge No</div>
                      {irsaliyeTipi === '134' && eIrsaliye.eIrsaliyeNo ? (
                        <Input
                          size="small"
                          readOnly
                          value={eIrsaliye.eIrsaliyeNo}
                          className="!w-48 !text-[12px] !bg-[#f5f5f5]"
                        />
                      ) : (
                        <Input size="small" value={belgeNo} onChange={(e) => setBelgeNo(e.target.value)} className="!w-48 !text-[12px]" />
                      )}
                    </div>
                  )}
                  <div className="!flex !items-center !gap-3">
                    <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Açıklama</div>
                    <Input size="small" value={aciklama} onChange={(e) => setAciklama(e.target.value)} className="!w-48 !text-[12px]" />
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
                    <div className="!text-[12px] !text-[red] !w-24 !shrink-0">Depo</div>
                    <SearchableDepoSelect value={depoKod} onChange={(kod) => setDepoKod(kod)} />
                  </div>
                  <div className="!flex !items-center !gap-3">
                    <div className="!text-[12px] !text-[#333] !w-24 !shrink-0">Yetkili</div>
                    <Input size="small" value={yetkili} onChange={(e) => setYetkili(e.target.value)} className="!w-48 !text-[11px]" />
                  </div>
                  <div className="!mt-1 !border-t !border-gray-200 !pt-1">
                    <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">Döviz Bilgileri</div>
                    <div className="!space-y-0.5">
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
                              const kur = await kurGetir(val, irsaliyeTarihi)
                              if (kur) setDovizKuru(kur)
                            }
                          }}
                          className="!w-48 !text-[12px]"
                        />
                      </div>
                      {!TL_KODLARI.has((dovizCinsi || '').toUpperCase()) && (
                        <div className="!flex !items-center !gap-3">
                          <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Kur</div>
                          <TurkishNumberInput
                            value={dovizKuru}
                            onChange={setDovizKuru}
                            basamak={4}
                            className="!w-48 !text-[12px]"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="!mt-1 !border-t !border-gray-200 !pt-1">
                    <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">Diğer Bilgiler</div>
                    <div className="!space-y-0.5">
                      {(irsaliyeTipi === '201' || irsaliyeTipi === '202') && (
                        <div className="!flex !items-center !gap-3">
                          <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Durum</div>
                          {irsaliyeTipi === '201' ? (
                            // 201 onayı context menüden verilir; burada yalnızca teslim durumu seçilir.
                            onaylandi ? (
                              <Select
                                size="small"
                                className="!w-48 !text-[12px]"
                                value={tamamlandi ? 'tamamlandi' : 'kesinlesti'}
                                onChange={(val) => setTamamlandi(val === 'tamamlandi')}
                                options={[
                                  { value: 'kesinlesti', label: 'Kesinleşti' },
                                  { value: 'tamamlandi', label: 'Teslim Alındı' },
                                ]}
                              />
                            ) : (
                              <Tag color="default" className="!text-[12px] !mr-0">Onaysız</Tag>
                            )
                          ) : (
                            <Select
                              size="small"
                              className="!w-48 !text-[12px]"
                              value={tamamlandi ? 'tamamlandi' : onaylandi ? 'kesinlesti' : 'onaylandi'}
                              onChange={(val) => {
                                setTamamlandi(val === 'tamamlandi')
                                setOnaylandi(val === 'kesinlesti' || val === 'tamamlandi')
                              }}
                              options={[
                                { value: 'onaylandi', label: 'Onaysız' },
                                { value: 'kesinlesti', label: 'Kesinleşti' },
                                { value: 'tamamlandi', label: 'Teslim Alındı' },
                              ]}
                            />
                          )}
                        </div>
                      )}
                      {irsaliyeTipi === '201' && (onaylayan || onayTarihi) && (
                        <>
                          <div className="!flex !items-center !gap-3">
                            <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Onaylayan</div>
                            <Input size="small" readOnly value={onaylayan ?? ''} placeholder="-" className="!w-48 !text-[11px]" />
                          </div>
                          <div className="!flex !items-center !gap-3">
                            <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Onay Tarihi</div>
                            <Input size="small" readOnly value={onayTarihi ? dayjs(onayTarihi).format('DD.MM.YYYY HH:mm') : ''} placeholder="-" className="!w-48 !text-[11px]" />
                          </div>
                        </>
                      )}
                      {fasonTipiAd || fasonTipiKayit ? (
                        <div className="!flex !items-center !gap-3">
                          <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Fason Tipi</div>
                          <Input
                            size="small"
                            value={fasonTipiAd || fasonTipleri.find((f) => f.id === fasonTipiKayit)?.ad || ''}
                            readOnly
                            className="!w-48 !text-[12px]"
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>

              {(bagliFaturaNo || talimatNo || bagliGirisler.length > 0) && (
              <div className="!shrink-0 !border !border-gray-200 !rounded-sm !p-2">
                <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">Entegrasyon Bilgileri</div>
                <div className="!space-y-0.5">
                  {talimatNo && (
                    <div className="!flex !items-center !gap-3">
                      <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Talimat</div>
                      <Tooltip title="Talimatı aç">
                        <Tag color="blue" onClick={handleTalimatAc} className="!cursor-pointer !text-[12px] !mr-0">
                          {talimatNo}
                        </Tag>
                      </Tooltip>
                    </div>
                  )}
                  {bagliFaturaNo && (
                  <div className="!flex !items-center !gap-3">
                    <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Fatura</div>
                    <Tooltip title="Faturayı aç">
                      <Tag color="orange" onClick={handleFaturaAc} className="!cursor-pointer !text-[12px] !mr-0">
                        {bagliFaturaNo}
                      </Tag>
                    </Tooltip>
                  </div>
                  )}
                  {bagliGirisler.length > 0 && (
                  <div className="!flex !items-start !gap-3">
                    <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0 !pt-0.5">Bağlı Giriş</div>
                    <div className="!flex !flex-wrap !gap-1">
                      {bagliGirisler.map((g) => (
                        <Tooltip key={g.id} title="Giriş irsaliyesini aç">
                          <Tag color="green" onClick={() => onOpenIrsaliye?.({ id: g.id, irsaliyeTipi: g.irsaliyeTipi, irsaliyeNo: g.irsaliyeNo ?? '' })} className="!cursor-pointer !text-[12px] !mr-0">
                            {`${g.irsaliyeTipi}-${g.irsaliyeNo ?? g.id}`}
                          </Tag>
                        </Tooltip>
                      ))}
                    </div>
                  </div>
                  )}
                </div>
              </div>
              )}
            </div>
          </div>
          </Dropdown>

          <div className="!border !border-gray-200 !rounded-sm !flex-1 !min-h-0 !flex !flex-col !mt-1.5">
            <div className="!flex !items-center !justify-between !px-3 !pt-2 !pb-1 !flex-shrink-0">
              <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide">Satır Detayları</div>
              <div className="!flex !items-center !gap-1">
                {satirKilitli && <Tag color="warning" className="!text-[11px] !mr-1">Miktarlar kilitli (onaylı)</Tag>}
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
                <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={addKalem} disabled={satirKilitli} className="!text-[12px]">
                  Satır Ekle
                </Button>
              </div>
            </div>
            <div style={{ width: '100%' }} className="kalemler-grid !h-full">
              <div className="!h-full">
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
                    onCellContextMenu={(e: { data?: KalemRow | null }) => {
                      if (e.data) setSagTikSatir(e.data)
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
              ...(satisEIrsaliyeMi
                ? [
                    {
                      key: 'e-irsaliye',
                      label: 'e-İrsaliye',
                      children: (
                        <div className="!h-full !overflow-auto !p-2">
                          <div className="!flex !gap-2">
                            <div className="!shrink-0 !border !border-gray-200 !rounded-sm !p-2">
                              <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1">e-İrsaliye Bilgileri</div>
                              <div className="!space-y-0.5">
                                <div className="!flex !items-center !gap-3">
                                  <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">Durum</div>
                                  <Input size="small" readOnly value={eIrsaliye.durum} placeholder="-" className="!w-48 !text-[12px] !bg-[#f5f5f5]" />
                                </div>
                                <div className="!flex !items-center !gap-3">
                                  <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">ETTN No</div>
                                  <Input size="small" readOnly value={eIrsaliye.ettnNo} placeholder="-" className="!w-72 !text-[12px] !bg-[#f5f5f5]" />
                                </div>
                                <div className="!flex !items-center !gap-3">
                                  <div className="!text-[12px] !text-[#6b7280] !w-24 !shrink-0">İrsaliye No</div>
                                  <Input size="small" readOnly value={eIrsaliye.eIrsaliyeNo} placeholder="-" className="!w-48 !text-[12px] !bg-[#f5f5f5]" />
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
                                        nakliyeciPlaka: kayit.plakalar?.length === 1 ? kayit.plakalar[0].plaka : '',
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
                      ),
                    },
                  ]
                : []),
            ]}
          />
        </div>
      </div>

      <Modal
        open={fasonGidenlerOpen}
        onCancel={() => setFasonGidenlerOpen(false)}
        width="95vw"
        title={<span className="!text-[13px] !font-semibold">Fason Gidenler — kalemleri içe aktar</span>}
        footer={[
          <Button key="vazgec" onClick={() => setFasonGidenlerOpen(false)} className="!text-[12px]">
            Vazgeç
          </Button>,
          <Button
            key="aktar"
            type="primary"
            onClick={iceriAktar}
            className="!text-[12px]"
          >
            Seçilenleri İçe Aktar
          </Button>,
        ]}
      >
        <Spin spinning={fasonGidenlerYukleniyor}>
          <div className="!flex !flex-col !gap-2">
            <div
              className={`!text-[11px] !px-2 !py-1 !rounded-sm !border ${
                cariKod
                  ? '!border-[#d9d9d9] !bg-[#fafafa] !text-[#333]'
                  : '!border-[#ffd591] !bg-[#fff7e6] !text-[#ad4e00]'
              }`}
            >
              {cariKod ? (
                <>
                  Cari: <span className="!font-semibold">{cariKod}</span>
                  {depoKod ? <> · Depo: <span className="!font-semibold">{depoKod}</span></> : null} — bu cariye
                  stok çıkışı yapılmış 134-Fasona Çıkış fişleri
                </>
              ) : (
                'Cari hesap seçilmedi — listede TÜM 134-Fasona Çıkış fişleri görünüyor. Sadece bu cariye ait '
                + 'fişleri görmek için cari hesabı seç.'
              )}
            </div>
            <Input
              size="small"
              placeholder="Fiş no, cari, malzeme veya boyahane rengi ara..."
              allowClear
              value={fasonGidenArama}
              onChange={(e) => setFasonGidenArama(e.target.value)}
              prefix={<SearchOutlined style={{ fontSize: 12, color: '#9ca3af' }} />}
              className="!w-80 !text-[12px]"
            />
            <div className="!text-[11px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider">
              Fasona Çıkış İrsaliyeleri — Kalemler ({fasonGidenSatirlar.length} satır, seçip içe aktarın)
            </div>
            <div style={{ height: 420 }}>
              <AgGridReact
                rowData={fasonGidenSatirlar}
                columnDefs={fasonGidenSatirKolonlar}
                theme={antTheme}
                headerHeight={30}
                rowHeight={28}
                rowSelection={{ mode: 'multiRow', enableClickSelection: true }}
                localeText={agGridLocaleTR}
                defaultColDef={{ resizable: true, sortable: true }}
                onGridReady={(e) => { fasonGidenGridRef.current = e.api }}
              />
            </div>
          </div>
        </Spin>
      </Modal>
      <Modal
        open={acikTalimatlariOpen}
        onCancel={() => setAcikTalimatlariOpen(false)}
        width="95vw"
        title={<span className="!text-[13px] !font-semibold">Açık Talimatlar (202-Fason Talimatı) — Kalan miktarları içe aktar</span>}
        footer={[
          <Button key="vazgec" onClick={() => setAcikTalimatlariOpen(false)} className="!text-[12px]">
            Vazgeç
          </Button>,
          <Button
            key="aktar"
            type="primary"
            onClick={acikTalimatlariIceriAktar}
            className="!text-[12px]"
          >
            Seçilenleri İçe Aktar
          </Button>,
        ]}
      >
        <Spin spinning={acikTalimatlariYukleniyor}>
          <div className="!flex !flex-col !gap-2">
            <Input
              size="small"
              placeholder="Talimat no, cari veya fason tipi ara..."
              allowClear
              value={acikTalimatlariArama}
              onChange={(e) => setAcikTalimatlariArama(e.target.value)}
              prefix={<SearchOutlined style={{ fontSize: 12, color: '#9ca3af' }} />}
              className="!w-80 !text-[12px]"
            />
            <div className="!text-[11px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider">
              Fason Talimatları — Kalemler ({acikTalimatlariSatirlar.length} satır, seçip içe aktarın)
            </div>
            <div style={{ height: 420 }}>
              <AgGridReact
                rowData={acikTalimatlariSatirlar}
                columnDefs={acikTalimatlariKolonlar}
                theme={antTheme}
                headerHeight={30}
                rowHeight={28}
                rowSelection={{ mode: 'multiRow', enableClickSelection: true }}
                localeText={agGridLocaleTR}
                defaultColDef={{ resizable: true, sortable: true }}
                onGridReady={(e) => { acikTalimatGridRef.current = e.api }}
              />
            </div>
          </div>
        </Spin>
      </Modal>
      <Modal
        open={hizmetAdayOpen}
        onCancel={() => setHizmetAdayOpen(false)}
        width="95vw"
        title={
          <span className="!text-[13px] !font-semibold">
            {hizmetAdayYon === 'gidis'
              ? 'Üretim İşçilik Sevk İrsaliyesi — Hizmet hareketleri'
              : 'Üretim İşçilik Gelen Fişi — Hizmet hareketleri'}
          </span>
        }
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
              Cari: <span className="!font-semibold">{cariKod}</span>
              {depoKod ? <> · Depo: <span className="!font-semibold">{depoKod}</span></> : null} —
              {' '}kalanı olan {hizmetAdayYon === 'gidis' ? 'giden' : 'gelen'} hizmet hareketleri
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
        open={hamBarkodOpen}
        onCancel={() => setHamBarkodOpen(false)}
        width={1050}
        title={<span className="!text-[13px] !font-semibold">Ham Barkoddan Seç — {hamBarkodHedef?.malzemeKod} {hamBarkodHedef?.malzemeAd}</span>}
        footer={[
          <Button key="vazgec" onClick={() => setHamBarkodOpen(false)} className="!text-[12px]">Vazgeç</Button>,
          <Button key="uygula" type="primary" onClick={hamBarkodUygula} className="!text-[12px]">Seçilen Barkodları Uygula</Button>,
        ]}
      >
        <Spin spinning={hamBarkodYukleniyor}>
          <div className="!flex !flex-col !gap-2">
            {(() => {
              const detayHedef = hamBarkodHedef ?? emptyKalem(dovizCinsi)
              const hedef = hesapMiktariGetir(detayHedef)
              const secilen = hamBarkodAdaylar.reduce((s, b) => s + (Number((b as any).sec) || 0), 0)
              const fark = Number((secilen - hedef).toFixed(4))
              const birim = satirMiktarBilgisi(detayHedef).birim
              return (
                <div className="!text-[11px] !text-[#666] !flex !gap-4">
                  <span>Hedef: <b>{formatTR(hedef)}</b> {birim}</span>
                  <span>Seçilen: <b>{formatTR(secilen)}</b> {birim}</span>
                  <span style={{ color: Math.abs(fark) < 0.0001 ? '#166534' : fark < 0 ? '#c2410c' : '#1d4ed8' }}>
                    Fark: <b>{formatTR(fark)}</b> {birim}
                  </span>
                </div>
              )
            })()}
            <Table
              size="small"
              rowKey={(r: any) => r.barkod ?? `${r.malzemeKod}-${r.partiNo}-${r.topNo}`}
              dataSource={hamBarkodAdaylar}
              pagination={false}
              scroll={{ y: 360 }}
              rowSelection={{
                type: 'checkbox',
                selectedRowKeys: hamBarkodAdaylar.filter((r: any) => (Number(r.sec) || 0) > 0).map((r: any) => r.barkod ?? `${r.malzemeKod}-${r.partiNo}-${r.topNo}`),
                onChange: (keys) => {
                  const set = new Set(keys as string[])
                  setHamBarkodAdaylar((prev) => {
                    const next = prev.map((x: any) => {
                      const key = x.barkod ?? `${x.malzemeKod}-${x.partiNo}-${x.topNo}`
                      const secili = set.has(key)
                      const kalanBirim = Number(x.kalanBirim || 0)
                      return { ...x, sec: secili ? kalanBirim : 0 }
                    })
                    if (hamBarkodHedef) {
                      const secilenler = next.filter((b: any) => (Number(b.sec) || 0) > 0)
                      const birimKey = satirMiktarBilgisi(hamBarkodHedef).birim
                      const toplam = Number(secilenler.reduce((s: number, b: any) => s + (Number(b.sec) || 0), 0).toFixed(4))
                      setKalemler((rows) => rows.map((k) => {
                        if (k.key !== hamBarkodHedef.key) return k
                        const row = { ...k }
                        row.barkod = secilenler.length === 0 ? '' : secilenler.length === 1 ? (secilenler[0].barkod ?? '') : `${secilenler.length} barkod`
                        row.partiNo = secilenler.length === 1 ? (secilenler[0].partiNo ?? '') : ''
                        row.topSayisi = secilenler.length
                        row.brutKg = birimKey === 'kg' ? toplam : 0
                        row.kg = birimKey === 'kg' ? toplam : 0
                        row.brutMt = birimKey === 'mt' ? toplam : 0
                        row.mt = birimKey === 'mt' ? toplam : 0
                        row.adet = birimKey === 'adet' ? toplam : 0
                        row.sanalKg = row.kg
                        row.sanalMt = row.mt
                        row.sanalAdet = row.adet
                        row.sanalTopSayisi = row.topSayisi
                        row.barkodDetaylari = secilenler.map((b: any) => ({
                          barkod: b.barkod ?? '',
                          partiNo: b.partiNo ?? '',
                          topNo: b.topNo ?? null,
                          kg: Number(b.kg) || 0,
                          mt: Number(b.mt) || 0,
                          adet: Number(b.adet) || 0,
                          miktar: Number(Number(b.sec).toFixed(4)),
                          birim: birimKey,
                        }))
                        const barkodHesap = satirHesapla(row)
                        row.satirTutari = barkodHesap.satirTutari
                        row.dovizTutari = barkodHesap.dovizTutari
                        return row
                      }))
                    }
                    return next
                  })
                },
                columnWidth: 36,
              }}
              columns={[
                { title: 'Barkod', dataIndex: 'barkod', width: 130 },
                { title: 'Parti/Lot', dataIndex: 'partiNo', width: 120, render: (v: string | null) => v || '-' },
                { title: 'Top', dataIndex: 'topNo', width: 60, align: 'right', render: (v: number | null) => v ?? '-' },
                { title: 'Kalan Mt', dataIndex: 'mt', width: 90, align: 'right', render: (v: number) => formatTR(Number(v) || 0) },
                { title: 'Kalan Kg', dataIndex: 'kg', width: 90, align: 'right', render: (v: number) => formatTR(Number(v) || 0) },
                { title: 'Kalan Adet', dataIndex: 'adet', width: 80, align: 'right', render: (v: number) => formatTR(Number(v) || 0) },
                { title: 'KK Fiş', dataIndex: 'fisNo', width: 90 },
                {
                  title: `Kullanılacak (${hamBarkodHedef ? satirMiktarBilgisi(hamBarkodHedef).birim : 'mt'})`,
                  width: 140,
                  align: 'right',
                  render: (_: unknown, r: any) => formatTR(Number(r.sec) || 0),
                },
              ] as any}
            />
          </div>
        </Spin>
      </Modal>
      <RaporSecimModal
        open={raporModalAcik}
        ekranAdi={ekranAdi || 'irsaliye'}
        parametreler={id ? { id } : undefined}
        onCancel={() => setRaporModalAcik(false)}
      />
      <EIrsaliyeOnizlemeModal
        open={eIrsaliyeModal.open}
        fisId={id ?? null}
        otomatikOlustur={eIrsaliyeModal.otomatik}
        yenidenOlustur={eIrsaliyeModal.yeniden}
        onClose={() => setEIrsaliyeModal({ open: false, otomatik: false, yeniden: false })}
        onChanged={eIrsaliyeTazele}
      />
      <Modal
        open={tahsisSatir != null}
        onCancel={() => setTahsisSatir(null)}
        width={560}
        title={
          <span className="!text-[13px] !font-semibold">
            Tahsis Detayları — {tahsisSatir?.malzemeKod} {tahsisSatir?.malzemeAd}
          </span>
        }
        footer={[
          <Button key="kapat" type="primary" onClick={() => setTahsisSatir(null)} className="!text-[12px]">
            Kapat
          </Button>,
        ]}
      >
        {(() => {
          const liste = tahsisSatir?.tahsis ?? []
          const hamListe = tahsisSatir?.hamStokTahsis ?? []
          const sayiFmt = (v: number) =>
            (Number(v) || 0).toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
          const tahsisToplam = liste.reduce((t, x) => t + (Number(x.miktar) || 0), 0)
          const hamToplam = hamListe.reduce((t, x) => t + (Number(x.miktar) || 0), 0)
          const satirMiktar = tahsisSatir ? hesapMiktariGetir(tahsisSatir) : 0
          const fark = satirMiktar - tahsisToplam
          if (liste.length === 0 && hamListe.length === 0) {
            return <div className="!text-[12px] !text-[#6b7280]">Bu satırda tahsis detayı yok.</div>
          }
          return (
            <div className="!flex !flex-col !gap-3">
              {liste.length > 0 && (
                <div className="!flex !flex-col !gap-2">
                  <div className="!text-[11px] !text-[#6b7280]">
                    Bu satırdaki miktarın hangi sipariş/model ihtiyacından geldiği (salt-okunur).
                  </div>
                  <table className="!w-full !text-[12px] !border-collapse">
                    <thead>
                      <tr className="!bg-[#f9fafb] !text-[#6b7280] !text-left">
                        <th className="!font-semibold !px-2 !py-1 !border !border-gray-100">Sipariş</th>
                        <th className="!font-semibold !px-2 !py-1 !border !border-gray-100">Model</th>
                        <th className="!font-semibold !px-2 !py-1 !border !border-gray-100 !text-right">İhtiyaç</th>
                      </tr>
                    </thead>
                    <tbody>
                      {liste.map((t, i) => (
                        <tr key={i} className={i % 2 === 1 ? '!bg-[#fafafa]' : ''}>
                          <td className="!px-2 !py-1 !border !border-gray-100">{t.siparisNo || '-'}</td>
                          <td className="!px-2 !py-1 !border !border-gray-100">{t.modelKod || '-'}</td>
                          <td className="!px-2 !py-1 !border !border-gray-100 !text-right !tabular-nums">
                            {sayiFmt(t.miktar)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="!flex !items-center !justify-end !gap-4 !text-[12px] !text-[#333]">
                    <span>Tahsis toplamı: <span className="!font-semibold !tabular-nums">{sayiFmt(tahsisToplam)}</span></span>
                    <span>Satır miktarı: <span className="!font-semibold !tabular-nums">{sayiFmt(satirMiktar)}</span></span>
                  </div>
                  {Math.abs(fark) > 0.0005 && (
                    <div className="!text-[12px] !bg-[#fff7ed] !border !border-[#fed7aa] !text-[#c2410c] !rounded-sm !px-2 !py-1.5">
                      Uyarı: satır miktarı sonradan değiştirilmiş — tahsis toplamından {sayiFmt(Math.abs(fark))} {fark > 0 ? 'fazla' : 'eksik'}.
                    </div>
                  )}
                </div>
              )}
              {hamListe.length > 0 && (
                <div className="!flex !flex-col !gap-2">
                  <div className="!text-[11px] !text-[#6b7280]">
                    Ham stoktan bu satıra yapılan sipariş tahsisleri (Kumaş Planlama, salt-okunur).
                  </div>
                  <table className="!w-full !text-[12px] !border-collapse">
                    <thead>
                      <tr className="!bg-[#f9fafb] !text-[#6b7280] !text-left">
                        <th className="!font-semibold !px-2 !py-1 !border !border-gray-100">Sipariş</th>
                        <th className="!font-semibold !px-2 !py-1 !border !border-gray-100">Model</th>
                        <th className="!font-semibold !px-2 !py-1 !border !border-gray-100 !text-right">Tahsis</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hamListe.map((t, i) => (
                        <tr key={i} className={i % 2 === 1 ? '!bg-[#fafafa]' : ''}>
                          <td className="!px-2 !py-1 !border !border-gray-100">{t.siparisNo || '-'}</td>
                          <td className="!px-2 !py-1 !border !border-gray-100">{t.modelKod || '-'}</td>
                          <td className="!px-2 !py-1 !border !border-gray-100 !text-right !tabular-nums">
                            {sayiFmt(t.miktar)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="!flex !items-center !justify-end !gap-4 !text-[12px] !text-[#333]">
                    <span>Ham stok tahsis toplamı: <span className="!font-semibold !tabular-nums">{sayiFmt(hamToplam)}</span></span>
                  </div>
                </div>
              )}
            </div>
          )
        })()}
      </Modal>
      <Modal
        open={prosesSatir != null}
        onCancel={() => setProsesSatir(null)}
        width={440}
        title={
          <span className="!text-[13px] !font-semibold">
            Prosesler — {prosesSatir?.malzemeKod} {prosesSatir?.malzemeAd}
          </span>
        }
        footer={[
          <Button key="vazgec" onClick={() => setProsesSatir(null)} className="!text-[12px]">
            Vazgeç
          </Button>,
          <Button key="kaydet" type="primary" onClick={handleProsesKaydet} className="!text-[12px]">
            Kaydet
          </Button>,
        ]}
      >
        <div className="!flex !flex-col !gap-2">
          <div className="!text-[11px] !text-[#6b7280]">
            Bu satırda yapılacak boyahane prosesleri (birden fazla seçilebilir). Her satırın sıra
            numarası formda yazılma sırasıdır. Prosesler Proses Tanımlarından (tip=2) gelir.
          </div>
          {prosesListesi.length === 0 ? (
            <div className="!text-[12px] !text-[#6b7280]">
              Seçilebilecek proses yok — Proses Tanımlarından (Malzeme Yönetimi) proses tanımlayın.
            </div>
          ) : (
            <div className="!flex !flex-col !gap-1">
              {prosesListesi.map((x) => {
                const acik = prosesSecili.includes(x.id)
                return (
                  <div key={x.id} className="!flex !items-center !gap-2">
                    <Switch size="small" checked={acik} onChange={(v) => toggleProses(x.id, v)} />
                    <span className="!text-[12px] !flex-1">
                      {x.kod} — {x.ad}
                    </span>
                    {acik && (
                      <InputNumber
                        min={1}
                        size="small"
                        value={prosesSiralar[x.id] ?? 0}
                        onChange={(v) => setProsesSiralar((prev) => ({ ...prev, [x.id]: Number(v) || 0 }))}
                        className="!w-16"
                      />
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </Modal>

      <Modal
        open={barkodDetayOpen}
        onCancel={() => setBarkodDetayOpen(false)}
        width="90vw"
        title={
          <span className="!text-[13px] !font-semibold">
            Barkod Detayları — {barkodDetayKalem?.malzemeKod || '-'}
            {barkodDetayKalem?.malzemeAd ? ` · ${barkodDetayKalem.malzemeAd}` : ''}
          </span>
        }
        footer={[
          <Button key="kapat" onClick={() => setBarkodDetayOpen(false)} className="!text-[12px]">
            Kapat
          </Button>,
        ]}
      >
        <Spin spinning={barkodDetayLoading}>
          {barkodDetayRows.length === 0 ? (
            <div className="!py-8 !text-center !text-[12px] !text-[#9ca3af]">
              {barkodDetayLoading ? '' : (irsaliyeTipi === '134' ? 'Bu satırda barkod detayı yok' : 'Henüz kalite kontrol girişi yapılmamış')}
            </div>
          ) : irsaliyeTipi === '134' ? (
            <Table
              size="small"
              rowKey={(r: any) => r.barkod ?? `${r.partiNo ?? ''}-${r.topNo ?? ''}-${r.miktar ?? ''}`}
              dataSource={barkodDetayRows as any[]}
              pagination={false}
              scroll={{ y: 360 }}
              columns={[
                { title: 'Barkod', dataIndex: 'barkod', width: 140 },
                { title: 'Parti/Lot', dataIndex: 'partiNo', width: 120, render: (v: string) => v || '-' },
                { title: 'Top', dataIndex: 'topNo', width: 70, align: 'right', render: (v: number) => v ?? '-' },
                { title: 'Mt', dataIndex: 'mt', width: 90, align: 'right', render: (v: number) => formatTR(Number(v) || 0) },
                { title: 'Kg', dataIndex: 'kg', width: 90, align: 'right', render: (v: number) => formatTR(Number(v) || 0) },
                { title: 'Adet', dataIndex: 'adet', width: 80, align: 'right', render: (v: number) => formatTR(Number(v) || 0) },
                { title: 'Miktar', dataIndex: 'miktar', width: 100, align: 'right', render: (v: number) => formatTR(Number(v) || 0) },
                { title: 'Birim', dataIndex: 'birim', width: 70 },
              ] as any}
            />
          ) : (
            <div style={{ height: 420, width: '100%' }}>
              <AgGridReact
                rowData={barkodDetayRows}
                columnDefs={barkodDetayKolonlar}
                theme={antTheme}
                headerHeight={32}
                rowHeight={26}
                localeText={agGridLocaleTR}
                defaultColDef={{ resizable: true, sortable: true }}
                getRowId={(p) => String((p.data as any).id)}
              />
            </div>
          )}
        </Spin>
      </Modal>
    </Spin>
  )
}
