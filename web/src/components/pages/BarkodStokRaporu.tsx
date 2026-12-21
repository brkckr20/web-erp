'use client'

import { Button, Select, message } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ColDef, CellContextMenuEvent } from 'ag-grid-community'
import type { MenuProps } from 'antd'
import DataGrid from '@/components/shared/DataGrid'
import SagTikMenu from '@/components/shared/SagTikMenu'
import { depoBarkodApi, type DepoBarkodSatir } from '@/lib/depo-bazli-stok-api'
import { depoApi, type Depo } from '@/lib/depo-api'
import type { StokFisiBaslangicKalem } from '@/data/modules'
import type { IrsaliyeBaslangicKalem } from './IrsaliyeKarti'
import { fasonTipiApi, type FasonTipi } from '@/lib/fason-tipi-api'
import { acilacakBarkodlar, barkodGrupKey, isBarkodGrup, type BarkodListeSatir } from '@/lib/barkod-kumule'

interface Props {
  onBarkodEkstresi?: (barkod: string) => void
  onOpenMalzemeYonetimFisi?: (irsaliyeTipi: string, kalemler: StokFisiBaslangicKalem[]) => void
  onOpenSatisIrsaliye?: (irsaliyeTipi: string, fasonTipiId: number | null, kalemler: IrsaliyeBaslangicKalem[]) => void
}

const MALZEME_FIS_TIPLERI: { value: string; label: string }[] = [
  { value: '10', label: '10-Üretim Fişi' },
  { value: '16', label: '16-Sayım Fişi' },
  { value: '17', label: '17-Depo Transfer Giriş' },
  { value: '18', label: '18-Özel Fiş (Giriş)' },
  { value: '20', label: '20-Karma Koli Üretim' },
  { value: '40', label: '40-Üretimden İade' },
  { value: '99', label: '99-Sayım Farkı Noksanı' },
  { value: '101', label: '101-Sayım Farkı Fazlası' },
  { value: '130', label: '130-Sarf Fişi' },
  { value: '131', label: '131-Fire Fişi' },
  { value: '132', label: '132-Özel Fiş (Çıkış)' },
  { value: '135', label: '135-Transfer Çıkış' },
  { value: '136', label: '136-Karma Koli Sarf' },
  { value: '137', label: '137-Karma Koli Bozma' },
  { value: '140', label: '140-Üretime Çıkış Fişi' },
]

const SATIS_FIS_TIPLERI: { value: string; label: string }[] = [
  { value: '2', label: '2-Perakende Satış İade İrsaliyesi' },
  { value: '3', label: '3-Toptan Satış İade İrsaliyesi' },
  { value: '4', label: '4-Konsinye Çıkış İade İrsaliyesi' },
  { value: '8', label: '8-Konsinye Satır İrsaliyesi' },
  { value: '12', label: '12-Fason Çıkış İade İrsaliyesi' },
  { value: '23', label: '23-Verilen Hizmet İadesi' },
  { value: '120', label: '120-Toptan Satış İrsaliyesi' },
  { value: '121', label: '121-Perakende Satır İrsaliyesi' },
  { value: '123', label: '123-Konsinye Çıkış İrsaliyesi' },
  { value: '125', label: '125-Fason Giriş İrsaliyesi' },
  { value: '126', label: '126-Verilen Fiyat Farkı İrsaliyesi' },
  { value: '134', label: '134-Fasona Çıkış İrsaliyesi' },
  { value: '138', label: '138-Verilen Hizmet İrsaliyesi' },
  { value: '192', label: '192-Serbest Meslek Makbuzu' },
]

const SATIS_FASON_ALT_TIPLER = new Set(['12', '125', '134'])

function secilenBarkodlar(e: CellContextMenuEvent<BarkodListeSatir>): BarkodListeSatir[] {
  const api = e.api
  const selected = api.getSelectedRows() as BarkodListeSatir[]
  if (selected.length > 0) {
    if (e.data) {
      const key = (r: BarkodListeSatir) => isBarkodGrup(r) ? r._key : `${r.depoKod}|${r.barkod}`
      const dk = key(e.data)
      if (!selected.some((r) => key(r) === dk)) return [e.data]
    }
    return selected
  }
  return e.data ? [e.data] : []
}

function toStokKalemleri(rows: DepoBarkodSatir[]): StokFisiBaslangicKalem[] {
  return rows.map((r) => {
    const birim = r.birim
    const kg = birim === 'kg' ? r.kalan : r.kg
    const mt = birim === 'mt' ? r.kalan : r.mt
    const adet = birim === 'adet' ? r.kalan : r.adet
    return {
      malzemeKod: r.malzemeKod,
      malzemeAd: r.malzemeAd,
      barkod: r.barkod ?? '',
      partiNo: r.partiNo ?? undefined,
      varyant1RenkId: r.varyant1RenkId ?? null,
      varyant1RenkKod: r.renkKod ?? '',
      varyant1RenkAd: r.renkAd ?? '',
      brutKg: kg,
      kg,
      brutMt: mt,
      mt,
      adet,
      hesapBirimi: birim === 'mt' ? 'mt' : birim === 'adet' ? 'adet' : 'kg',
      aciklama: r.barkod ? `Barkod: ${r.barkod}` : '',
    }
  })
}

function toIrsaliyeKalemleri(rows: DepoBarkodSatir[]): IrsaliyeBaslangicKalem[] {
  // Aynı depo/malzeme/renk/parti/birim barkodları 134'te tek satır + alt tablo olarak taşınır.
  const gruplar = new Map<string, DepoBarkodSatir[]>()
  for (const r of rows) {
    const anahtar = barkodGrupKey(r)
    const grup = gruplar.get(anahtar) ?? []
    grup.push(r)
    gruplar.set(anahtar, grup)
  }
  return [...gruplar.values()].map((grup) => {
    const ilk = grup[0]
    const toplam = (alan: 'kg' | 'mt' | 'adet' | 'kalan') =>
      Number(grup.reduce((s, r) => s + (Number(r[alan]) || 0), 0).toFixed(4))
    const birim = ilk.birim
    return {
      malzemeKod: ilk.malzemeKod,
      malzemeAd: ilk.malzemeAd,
      miktar: toplam('kalan'),
      brutMiktar: toplam('kalan'),
      netKg: toplam('kg'),
      netMt: toplam('mt'),
      adet: toplam('adet'),
      birim: birim === 'mt' ? 'MT' : birim === 'adet' ? 'AD' : 'KG',
      barkod: grup.length === 1 ? (ilk.barkod ?? undefined) : undefined,
      barkodDetaylari: grup.length > 1
        ? grup.map((r) => ({
            barkod: r.barkod ?? '',
            partiNo: r.partiNo ?? '',
            topNo: r.topNo ?? null,
            kg: Number(r.kg) || 0,
            mt: Number(r.mt) || 0,
            adet: Number(r.adet) || 0,
            miktar: Number(r.kalan) || 0,
            birim: r.birim,
          }))
        : undefined,
      partiNo: ilk.partiNo ?? undefined,
      varyant1RenkId: ilk.varyant1RenkId ?? null,
      varyant1RenkKod: ilk.renkKod ?? null,
      varyant1RenkAd: ilk.renkAd ?? null,
      boyahaneRenkId: ilk.boyahaneRenkId ?? null,
      boyahaneRenkKod: ilk.boyahaneRenkKod ?? '',
      boyahaneRenkAd: ilk.boyahaneRenkAd ?? '',
      depoKod: ilk.depoKod ?? null,
      aciklama: grup.length > 1 ? `${grup.length} barkod` : (ilk.barkod ? `Barkod: ${ilk.barkod}` : ''),
      siparisKalemId: null,
      topSayisi: grup.length,
    }
  })
}

export default function BarkodStokRaporu({ onBarkodEkstresi, onOpenMalzemeYonetimFisi, onOpenSatisIrsaliye }: Props) {
  const [depolar, setDepolar] = useState<Depo[]>([])
  const [depoKod, setDepoKod] = useState<string>('__ALL__')
  const [data, setData] = useState<DepoBarkodSatir[]>([])
  const [loading, setLoading] = useState(false)
  const [sagTik, setSagTik] = useState<{ x: number; y: number; rows: BarkodListeSatir[]; barkod?: string } | null>(null)
  const [fasonTipleri, setFasonTipleri] = useState<FasonTipi[]>([])

  const load = useCallback(async (kod: string) => {
    setLoading(true)
    try {
      const rows = kod === '__ALL__' ? await depoBarkodApi.listAll() : await depoBarkodApi.list(kod)
      setData(rows)
    } catch {
      message.error('Barkod stok verisi alınamadı')
      setData([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void depoApi.list().then(setDepolar).catch(() => {})
    void fasonTipiApi.list().then((l) => setFasonTipleri((l || []).filter((x) => x.kullanimda !== false))).catch(() => {})
  }, [])

  useEffect(() => { void load(depoKod) }, [depoKod, load])

  const gorunenData = data as BarkodListeSatir[]

  const columns = useMemo<ColDef<BarkodListeSatir>[]>(() => [
    { headerName: 'Depo', width: 150, valueGetter: (p) => [p.data?.depoKod, p.data?.depoAd].filter(Boolean).join(' - ') },
    { headerName: 'Malzeme', field: 'malzemeKod', width: 120 },
    { headerName: 'Malzeme Adı', field: 'malzemeAd', flex: 1, minWidth: 180 },
    { headerName: 'Renk', width: 130, valueGetter: (p) => [p.data?.renkKod, p.data?.renkAd].filter(Boolean).join(' - ') || '-' },
    { headerName: 'Boyahane Renk Kodu', field: 'boyahaneRenkKod', width: 130, valueFormatter: (p) => p.value || '-' },
    { headerName: 'Boyahane Renk Adı', field: 'boyahaneRenkAd', width: 160, valueFormatter: (p) => p.value || '-' },
    { headerName: 'Parti', field: 'partiNo', width: 100 },
    { headerName: 'Barkod', width: 160, valueGetter: (p) => isBarkodGrup(p.data as BarkodListeSatir) ? `${(p.data as any)._count} barkod` : (p.data?.barkod ?? '-') },
    { headerName: 'Top No', field: 'topNo', width: 80, type: 'rightAligned' },
    { headerName: 'Kg', field: 'kg', width: 90, type: 'rightAligned', valueFormatter: (p) => Number(p.value ?? 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
    { headerName: 'Mt', field: 'mt', width: 90, type: 'rightAligned', valueFormatter: (p) => Number(p.value ?? 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
    { headerName: 'Adet', field: 'adet', width: 80, type: 'rightAligned', valueFormatter: (p) => Number(p.value ?? 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
    { headerName: 'KK Fiş', field: 'fisNo', width: 100 },
  ], [])

  const menuItems = useMemo<MenuProps['items']>(() => {
    if (!sagTik) return []
    const { rows, barkod } = sagTik
    const tekil = acilacakBarkodlar(rows)
    const stokKalemleri = toStokKalemleri(tekil)
    const irsKalemleri = toIrsaliyeKalemleri(tekil)
    return [
      {
        key: 'ekstre',
        label: 'Barkod Ekstresi',
        disabled: !barkod,
        onClick: () => { if (barkod) onBarkodEkstresi?.(barkod); setSagTik(null) },
      },
      { type: 'divider' as const },
      {
        key: 'malzeme',
        label: 'Malzeme Yönetimi',
        children: MALZEME_FIS_TIPLERI.map((t) => ({
          key: `m-${t.value}`,
          label: t.label,
          onClick: () => {
            if (tekil.length === 0) { message.warning('Satır seçin'); return }
            onOpenMalzemeYonetimFisi?.(t.value, stokKalemleri)
            setSagTik(null)
          },
        })),
      },
      {
        key: 'satis',
        label: 'Satış / Dağıtım',
        children: SATIS_FIS_TIPLERI.map((t) => {
          const ac = (fasonTipiId: number | null) => {
            if (tekil.length === 0) { message.warning('Satır seçin'); return }
            onOpenSatisIrsaliye?.(t.value, fasonTipiId, irsKalemleri)
            setSagTik(null)
          }
          if (SATIS_FASON_ALT_TIPLER.has(t.value)) {
            return {
              key: `s-${t.value}`,
              label: t.label,
              children: (fasonTipleri.length > 0 ? fasonTipleri : [{ id: 0, ad: 'Fason tipi yok', kullanimda: false }]).map((ft) => ({
                key: `sf-${t.value}-${ft.id}`,
                label: ft.ad,
                disabled: ft.id === 0,
                onClick: () => ac(ft.id),
              })),
            }
          }
          return { key: `s-${t.value}`, label: t.label, onClick: () => ac(null) }
        }),
      },
    ]
  }, [sagTik, fasonTipleri, onBarkodEkstresi, onOpenMalzemeYonetimFisi, onOpenSatisIrsaliye])

  return (
    <div className="!p-3 !flex !flex-col !h-full">
      <div className="!flex !items-center !justify-between !mb-3">
        <div className="!text-[10px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider">Barkod Stok Raporu</div>
        <div className="!flex !items-center !gap-1.5">
          <Select
            size="small"
            value={depoKod}
            onChange={setDepoKod}
            className="!w-72 !text-[12px]"
            showSearch
            optionFilterProp="label"
            options={[
              { value: '__ALL__', label: 'Tüm Depolar' },
              ...depolar.map((d) => ({ value: d.kod, label: `${d.kod} - ${d.ad}` })),
            ]}
          />
          <Button size="small" icon={<ReloadOutlined />} onClick={() => void load(depoKod)}>Yenile</Button>
        </div>
      </div>
      <div className="!flex-1 !min-h-0" style={{ minHeight: 300 }}>
        <div className="!bg-white !rounded-sm !h-full !flex !flex-col">
          <div className="!flex-1 !min-h-0" style={{ minHeight: 250 }}>
            <DataGrid<BarkodListeSatir>
              rowData={gorunenData}
              columnDefs={columns}
              loading={loading}
              rowSelection="multiple"
              exportFileName="barkod-stok-raporu"
              preventDefaultOnContextMenu
              onCellContextMenu={(e: CellContextMenuEvent<BarkodListeSatir>) => {
                const ev = e.event as MouseEvent | undefined
                ev?.preventDefault?.()
                const rows = secilenBarkodlar(e)
                if (rows.length === 0) return
                const barkod = e.data && !isBarkodGrup(e.data) ? e.data.barkod ?? undefined : undefined
                setSagTik({ x: ev?.clientX ?? 0, y: ev?.clientY ?? 0, rows, barkod })
              }}
            />
            <SagTikMenu position={sagTik ? { x: sagTik.x, y: sagTik.y } : null} items={menuItems} onClose={() => setSagTik(null)} />
          </div>
          <div className="!border-t !border-gray-200 !px-3 !py-2 !bg-[#fafafa] !flex-shrink-0">
            <span className="!text-[11px] !text-[#9ca3af]">Toplam {data.length} barkod (kalan &gt; 0)</span>
          </div>
        </div>
      </div>
    </div>
  )
}
