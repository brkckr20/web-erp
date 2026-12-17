'use client'

import { Dropdown, Button, Spin } from 'antd'
import type { MenuProps } from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { useState, useEffect, useMemo } from 'react'
import type { ColDef } from 'ag-grid-community'
import DataGrid from '@/components/shared/DataGrid'
import { suslemeApi, type Susleme } from '@/lib/susleme-api'
import YeniButonu, { useYeniYetkisi } from '@/components/shared/YeniButonu'

interface SuslemeRow {
  key: string
  id: number
  kod: string
  ad: string
  musteriAd: string
  vurusSayisi4mm: number | null
  vurusSayisi: number | null
  hedefVurusSayisi: number | null
  birimFiyat: number | null
  dovizCinsi: string
  kesimFiyat: number | null
  kullanimda: boolean
}

interface SuslemeListesiProps {
  onSelect?: (id: number, kod: string) => void
  onNew?: () => void
}

const sayi = (v: number | null) =>
  v == null ? '-' : new Intl.NumberFormat('tr-TR').format(v)

const tutar = (v: number | null) =>
  v == null ? '-' : new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2 }).format(v)

export default function SuslemeListesi({ onSelect, onNew }: SuslemeListesiProps) {
  const yeniIzinli = useYeniYetkisi().izinli
  const [data, setData] = useState<SuslemeRow[]>([])
  const [selectedRow, setSelectedRow] = useState<SuslemeRow | null>(null)
  const [loading, setLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const list = await suslemeApi.list()
      setData(
        list.map((s: Susleme) => ({
          key: String(s.id),
          id: s.id,
          kod: s.kod,
          ad: s.ad,
          musteriAd: s.musteriCari ? `${s.musteriCari.kod} - ${s.musteriCari.ad}` : '',
          vurusSayisi4mm: s.vurusSayisi4mm,
          vurusSayisi: s.vurusSayisi,
          hedefVurusSayisi: s.hedefVurusSayisi,
          birimFiyat: s.birimFiyat,
          dovizCinsi: s.dovizCinsi ?? '',
          kesimFiyat: s.kesimFiyat,
          kullanimda: s.kullanimda,
        })),
      )
    } catch {
      setData([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const contextMenuItems: MenuProps['items'] = [
    { key: 'yeni', label: 'Yeni', icon: <PlusOutlined />, disabled: !yeniIzinli, onClick: () => onNew?.() },
    { key: 'duzenle', label: 'Düzenle', disabled: !selectedRow, onClick: () => selectedRow && onSelect?.(selectedRow.id, selectedRow.kod) },
  ]

  const columns = useMemo<ColDef<SuslemeRow>[]>(
    () => [
      { headerName: 'Kodu', field: 'kod', width: 120, cellStyle: { color: '#f57c00', fontWeight: 500 } },
      { headerName: 'Adı', field: 'ad', flex: 1, minWidth: 160 },
      { headerName: 'Müşteri', field: 'musteriAd', flex: 1, minWidth: 140 },
      { headerName: '4mm Vuruş', field: 'vurusSayisi4mm', width: 100, type: 'rightAligned', valueFormatter: (p) => sayi(p.value) },
      { headerName: 'Vuruş', field: 'vurusSayisi', width: 100, type: 'rightAligned', valueFormatter: (p) => sayi(p.value) },
      { headerName: 'Hedef Vuruş', field: 'hedefVurusSayisi', width: 105, type: 'rightAligned', valueFormatter: (p) => sayi(p.value) },
      { headerName: 'Birim Fiyat', field: 'birimFiyat', width: 105, type: 'rightAligned', valueFormatter: (p) => tutar(p.value) },
      { headerName: 'Döviz', field: 'dovizCinsi', width: 70 },
      { headerName: 'Kesim Fiyat', field: 'kesimFiyat', width: 105, type: 'rightAligned', valueFormatter: (p) => tutar(p.value) },
      {
        headerName: 'Durum',
        field: 'kullanimda',
        width: 80,
        valueFormatter: (p) => (p.value ? 'Aktif' : 'Pasif'),
        cellStyle: (p) => (p.value ? { color: '#16a34a' } : { color: '#9ca3af' }),
      },
    ],
    [],
  )

  return (
    <Dropdown menu={{ items: contextMenuItems }} trigger={['contextMenu']}>
      <div className="!p-3 !h-full !flex !flex-col">
        <div className="!flex !items-center !justify-between !mb-3 !flex-shrink-0">
          <div className="!text-[10px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider">
            Süsleme Kartları Listesi
          </div>
          <div className="!flex !items-center !gap-1.5">
            <Button size="small" icon={<ReloadOutlined />} onClick={load} className="!text-[11px] !h-7" />
            <YeniButonu onClick={onNew} className="!text-[11px] !h-7" />
          </div>
        </div>

        <div className="!bg-white !rounded-sm !flex-1 !min-h-0" style={{ minHeight: 300 }}>
          <Spin spinning={loading} classNames={{ root: '!h-full [&_.ant-spin-container]:!h-full' }}>
            <DataGrid
              rowData={data}
              columnDefs={columns}
              domLayout="normal"
              exportFileName="susleme-kartlari"
              rowSelection="single"
              onSelectionChanged={(e) => {
                const sel = e.api.getSelectedRows()
                setSelectedRow(sel[0] ?? null)
              }}
              onRowDoubleClicked={(e) => e.data && onSelect?.(e.data.id, e.data.kod)}
            />
          </Spin>
        </div>
      </div>
    </Dropdown>
  )
}
