'use client'

import { Button, Input, App } from 'antd'
import { ReloadOutlined, SearchOutlined } from '@ant-design/icons'
import { useState, useMemo, useEffect } from 'react'
import type { ColDef, CellContextMenuEvent } from 'ag-grid-community'
import DataGrid from '@/components/shared/DataGrid'
import SagTikMenu from '@/components/shared/SagTikMenu'
import { barkodEkstresiApi, type BarkodEkstresiSatir } from '@/lib/barkod-ekstresi-api'

interface Props {
  barkod?: string
  onFisAc?: (info: { id: number; irsaliyeTipi: string; irsaliyeNo: string }) => void
}

const formatTarih = (d: string | null) => {
  if (!d) return '-'
  const dt = new Date(d)
  if (isNaN(dt.getTime())) return '-'
  return dt.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

const irsaliyeTipiMap: Record<string, string> = {
  '1': '1-Mal Alım İrsaliyesi', '2': '2-Perakende Satış İade İrsaliyesi', '3': '3-Toptan Satış İade İrsaliyesi',
  '4': '4-Konsinye Çıkış İade İrsaliyesi', '5': '5-Konsinye Giriş İrsaliyesi', '6': '6-Fasona Giriş İrsaliyesi',
  '10': '10-Üretim Fişi', '11': '11-Fasondan Giriş İrsaliyesi', '12': '12-Fason Çıkış İade İrsaliyesi',
  '16': '16-Sayım Fişi', '17': '17-Depo Transfer Giriş', '18': '18-Özel Fiş (Giriş)',
  '40': '40-Üretimden İade', '99': '99-Sayım Farkı Noksanı', '101': '101-Sayım Farkı Fazlası',
  '120': '120-Toptan Satış İrsaliyesi', '121': '121-Perakende Satır İrsaliyesi', '122': '122-Mal Alım İade İrsaliyesi',
  '130': '130-Sarf Fişi', '131': '131-Fire Fişi', '132': '132-Özel Fiş (Çıkış)',
  '133': '133-Fasona Giriş İade İrsaliyesi', '134': '134-Fasona Çıkış İrsaliyesi', '135': '135-Transfer Çıkış',
  '140': '140-Üretime Çıkış Fişi', '201': '201-Satın Alma Siparişi',
}

export default function BarkodEkstresi({ barkod: barkodProp, onFisAc }: Props) {
  const [barkod, setBarkod] = useState(barkodProp ?? '')
  const [sorgu, setSorgu] = useState(barkodProp ?? '')
  const [data, setData] = useState<BarkodEkstresiSatir[]>([])
  const [loading, setLoading] = useState(false)
  const [sagTik, setSagTik] = useState<{ x: number; y: number; satir: BarkodEkstresiSatir } | null>(null)
  const { message } = App.useApp()

  const load = async (kod?: string) => {
    const b = (kod ?? barkod).trim()
    if (!b) { message.warning('Barkod girin'); return }
    setSorgu(b)
    setLoading(true)
    try {
      const list = await barkodEkstresiApi.list(b)
      setData(list)
      if (list.length === 0) message.info('Hareket bulunamadı')
    } catch {
      message.error('Barkod ekstresi yüklenemedi')
      setData([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { if (barkodProp) void load(barkodProp) }, [barkodProp])

  const toplamGiris = useMemo(() => data.filter((d) => d.yon === 'Giriş').reduce((s, d) => s + d.miktar, 0), [data])
  const toplamCikis = useMemo(() => data.filter((d) => d.yon === 'Çıkış').reduce((s, d) => s + d.miktar, 0), [data])
  const sonBakiye = data.length > 0 ? data[data.length - 1].bakiye : 0
  const birim = data[0]?.olcuBirimi || ''

  const columns = useMemo<ColDef<BarkodEkstresiSatir>[]>(() => [
    { headerName: 'Tarih', field: 'tarih', width: 100, valueFormatter: (p) => formatTarih(p.value) },
    { headerName: 'İşlem Tipi', field: 'irsaliyeTipi', width: 260, valueGetter: (p) => {
      const tip = irsaliyeTipiMap[p.data?.irsaliyeTipi ?? ''] ?? p.data?.irsaliyeTipi ?? '-'
      const alt = p.data?.fasonTipiAd?.trim()
      return alt ? `${tip} - ${alt}` : tip
    } },
    { headerName: 'Fiş No', field: 'irsaliyeNo', width: 120 },
    { headerName: 'Depo', width: 150, valueGetter: (p) => [p.data?.depoKod, p.data?.depoAd].filter(Boolean).join(' - ') || '-' },
    { headerName: 'Cari', field: 'cariAd', width: 170 },
    { headerName: 'Malzeme', width: 170, valueGetter: (p) => [p.data?.malzemeKod, p.data?.malzemeAd].filter(Boolean).join(' - ') || '-' },
    { headerName: 'Renk', width: 130, valueGetter: (p) => [p.data?.renkKod, p.data?.renkAd].filter(Boolean).join(' - ') || '-' },
    { headerName: 'Parti', field: 'partiNo', width: 90 },
    { headerName: 'Giriş', width: 100, type: 'rightAligned', valueGetter: (p) => p.data?.yon === 'Giriş' ? p.data.miktar : null, valueFormatter: (p) => p.value == null ? '' : Number(p.value).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
    { headerName: 'Çıkış', width: 100, type: 'rightAligned', valueGetter: (p) => p.data?.yon === 'Çıkış' ? p.data.miktar : null, valueFormatter: (p) => p.value == null ? '' : Number(p.value).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
    { headerName: 'Bakiye', field: 'bakiye', width: 100, type: 'rightAligned', valueFormatter: (p) => Number(p.value ?? 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
    { headerName: 'Birim', field: 'olcuBirimi', width: 70 },
    { headerName: 'Açıklama', field: 'aciklama', flex: 1, minWidth: 160 },
  ], [])

  return (
    <div className="!p-3 !flex !flex-col !h-full">
      <div className="!flex !items-center !justify-between !mb-3">
        <div className="!text-[10px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider">
          Barkod Ekstresi {sorgu ? <span className="!normal-case !text-[#6b7280]">— {sorgu}</span> : null}
        </div>
        <div className="!flex !items-center !gap-1.5">
          <Input size="small" placeholder="Barkod no..." allowClear prefix={<SearchOutlined style={{ fontSize: 12, color: '#9ca3af' }} />}
            value={barkod} onChange={(e) => setBarkod(e.target.value)} onPressEnter={() => load()} className="!w-64 !text-[12px]" />
          <Button size="small" icon={<ReloadOutlined />} onClick={() => load()}>Sorgula</Button>
        </div>
      </div>
      <div className="!flex-1 !min-h-0" style={{ minHeight: 300 }}>
        <div className="!bg-white !rounded-sm !h-full !flex !flex-col">
          <div className="!flex-1 !min-h-0" style={{ minHeight: 250 }}>
            <DataGrid<BarkodEkstresiSatir>
              rowData={data} columnDefs={columns} loading={loading} exportFileName={`barkod-ekstresi-${sorgu || 'barkod'}`}
              preventDefaultOnContextMenu
              onCellContextMenu={(e: CellContextMenuEvent<BarkodEkstresiSatir>) => {
                const ev = e.event as MouseEvent | undefined
                ev?.preventDefault?.()
                if (e.data) setSagTik({ x: ev?.clientX ?? 0, y: ev?.clientY ?? 0, satir: e.data })
              }}
            />
          </div>
          <div className="!border-t !border-gray-200 !px-3 !py-2 !flex !items-center !justify-between !bg-[#fafafa] !flex-shrink-0">
            <span className="!text-[11px] !text-[#9ca3af]">Toplam {data.length} hareket</span>
            <div className="!flex !items-center !gap-4 !text-[11px] !tabular-nums">
              <span className="!text-green-600">Giriş: {toplamGiris.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <span className="!text-red-500">Çıkış: {toplamCikis.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <span className={sonBakiye >= 0 ? '!text-green-700 !font-semibold' : '!text-red-600 !font-semibold'}>Bakiye: {sonBakiye.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {birim}</span>
            </div>
          </div>
        </div>
      </div>
      {sagTik && (
        <SagTikMenu position={sagTik} onClose={() => setSagTik(null)} items={[{
          key: 'fis-detay', label: 'Fiş Detayı',
          onClick: () => { onFisAc?.({ id: sagTik.satir.irsaliyeId, irsaliyeTipi: sagTik.satir.irsaliyeTipi, irsaliyeNo: sagTik.satir.irsaliyeNo }); setSagTik(null) },
        }]} />
      )}
    </div>
  )
}
