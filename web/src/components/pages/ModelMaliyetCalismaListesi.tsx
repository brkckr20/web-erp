'use client'

import { useState, useEffect, useMemo } from 'react'
import { Input, Button, App, Dropdown } from 'antd'
import type { MenuProps } from 'antd'
import { ReloadOutlined, SearchOutlined, DeleteOutlined, PlusOutlined, EditOutlined } from '@ant-design/icons'
import type { ColDef, CellDoubleClickedEvent, RowClickedEvent, CellContextMenuEvent } from 'ag-grid-community'
import DataGrid from '@/components/shared/DataGrid'
import { modelMaliyetCalismaApi, type ModelMaliyetCalisma } from '@/lib/model-maliyet-calisma-api'
import YeniButonu, { useYeniYetkisi } from '@/components/shared/YeniButonu'
import { useSekmeYetkisi } from '@/context/SekmeYetkiContext'

interface Row {
  key: string
  id: number
  maliyetNo: string
  tarih: string
  modelKod: string
  modelAd: string
  cariAd: string
  verilenFiyatTL: number
  toplamMaliyet: number
  karZarar: number
  aciklama: string
}

const fmtTarih = (d: string | null) => {
  if (!d) return '-'
  const dt = new Date(d)
  if (isNaN(dt.getTime())) return '-'
  return dt.toLocaleDateString('tr-TR')
}
const fmt = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0 }

export default function ModelMaliyetCalismaListesi({ onSelect, onNew }: { onSelect: (id: number, no: string) => void; onNew: () => void }) {
  const { message, modal } = App.useApp()
  const yeniIzinli = useYeniYetkisi().izinli
  const silIzinli = useSekmeYetkisi()('sil')
  const [list, setList] = useState<ModelMaliyetCalisma[]>([])
  const [loading, setLoading] = useState(true)
  const [arama, setArama] = useState('')
  const [secili, setSecili] = useState<Row | null>(null)

  const yukle = async () => {
    setLoading(true)
    try { setList(await modelMaliyetCalismaApi.list()); setSecili(null) }
    catch { message.error('Maliyet çalışmaları yüklenemedi') }
    finally { setLoading(false) }
  }
  useEffect(() => { yukle() }, [])

  const rows = useMemo<Row[]>(() => list
    .filter((r) => {
      if (!arama) return true
      const a = arama.toLowerCase()
      return [r.maliyetNo, r.model?.kod, r.model?.ad, r.cariHesap?.ad, r.aciklama].some((x) => (x ?? '').toLowerCase().includes(a))
    })
    .map((r) => {
      const ham = (r.hamMaddeler ?? []).reduce((a, s) => a + num(s.satirTutari), 0)
      const isc = (r.iscilikler ?? []).reduce((a, s) => a + num(s.satirTutari), 0)
      const gen = (r.genelGiderler ?? []).reduce((a, s) => a + num(s.satirTutari), 0)
      const toplam = ham + isc + gen
      const vf = num(r.verilenFiyatTL)
      return {
        key: String(r.id), id: r.id, maliyetNo: r.maliyetNo, tarih: fmtTarih(r.tarih),
        modelKod: r.model?.kod ?? '-', modelAd: r.model?.ad ?? '-', cariAd: r.cariHesap?.ad ?? '-',
        verilenFiyatTL: vf, toplamMaliyet: toplam, karZarar: vf - toplam, aciklama: r.aciklama ?? '-',
      }
    }), [list, arama])

  const columns = useMemo<ColDef<Row>[]>(() => [
    { headerName: 'Maliyet No', field: 'maliyetNo', width: 120 },
    { headerName: 'Tarih', field: 'tarih', width: 100 },
    { headerName: 'Model Kod', field: 'modelKod', width: 120 },
    { headerName: 'Model Adı', field: 'modelAd', flex: 1, minWidth: 160 },
    { headerName: 'Cari', field: 'cariAd', width: 160 },
    { headerName: 'Verilen Fiyat (TL)', field: 'verilenFiyatTL', width: 140, type: 'rightAligned', valueFormatter: (p) => fmt(num(p.value)) },
    { headerName: 'Toplam Maliyet', field: 'toplamMaliyet', width: 130, type: 'rightAligned', valueFormatter: (p) => fmt(num(p.value)) },
    { headerName: 'Kar/Zarar', field: 'karZarar', width: 120, type: 'rightAligned', valueFormatter: (p) => fmt(num(p.value)), cellStyle: (p) => ({ color: num(p.value) < 0 ? '#dc2626' : '#16a34a', fontWeight: 600 }) },
    { headerName: 'Açıklama', field: 'aciklama', flex: 1, minWidth: 140 },
  ], [])

  const handleSil = () => {
    if (!secili) return
    modal.confirm({
      title: 'Maliyet Çalışmasını Sil',
      content: `${secili.maliyetNo} silinsin mi?`,
      okText: 'Sil', okButtonProps: { danger: true }, cancelText: 'Vazgeç',
      onOk: async () => {
        try { await modelMaliyetCalismaApi.remove(secili.id); message.success('Silindi'); yukle() }
        catch { message.error('Silinemedi') }
      },
    })
  }

  const contextMenuItems: MenuProps['items'] = [
    { key: 'yeni', label: 'Yeni', icon: <PlusOutlined />, disabled: !yeniIzinli, onClick: onNew },
    { key: 'duzenle', label: 'Düzenle', icon: <EditOutlined />, disabled: !secili, onClick: () => secili && onSelect(secili.id, secili.maliyetNo) },
    { type: 'divider' },
    { key: 'sil', label: 'Sil', icon: <DeleteOutlined />, danger: true, disabled: !secili || !silIzinli, onClick: handleSil },
    { key: 'yenile', label: 'Yenile', icon: <ReloadOutlined />, onClick: yukle },
  ]

  return (
    <Dropdown menu={{ items: contextMenuItems }} trigger={['contextMenu']}>
    <div className="!p-3 !h-full !flex !flex-col">
      <div className="!flex !items-center !justify-between !mb-3 !flex-shrink-0">
        <div className="!text-[10px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider">Model Maliyet Çalışmaları</div>
        <div className="!flex !items-center !gap-1.5">
          <Input size="small" placeholder="Ara..." prefix={<SearchOutlined className="!text-gray-400" />} value={arama} onChange={(e) => setArama(e.target.value)} className="!w-52 !text-[11px]" allowClear />
          <Button size="small" icon={<ReloadOutlined />} onClick={yukle} className="!text-[11px] !h-7" />
          <Button size="small" danger icon={<DeleteOutlined />} disabled={!secili} onClick={handleSil} className="!text-[11px] !h-7">Sil</Button>
          <YeniButonu onClick={onNew} className="!text-[11px] !h-7" />
        </div>
      </div>
      <div className="!bg-white !rounded-sm !flex-1 !min-h-0" style={{ minHeight: 300 }}>
        <DataGrid
          loading={loading}
          rowData={rows}
          columnDefs={columns}
          domLayout="normal"
          exportFileName="model-maliyet-calismalari"
          storageKey="modelMaliyetCalisma"
          rowSelection="single"
          onRowClicked={(e: RowClickedEvent<Row>) => e.data && setSecili(e.data)}
          onCellContextMenu={(e: CellContextMenuEvent<Row>) => { if (e.data) setSecili(e.data) }}
          onCellDoubleClicked={(e: CellDoubleClickedEvent<Row>) => e.data && onSelect(e.data.id, e.data.maliyetNo)}
        />
      </div>
    </div>
    </Dropdown>
  )
}
