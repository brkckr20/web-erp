'use client'

import { Dropdown, Button } from 'antd'
import type { MenuProps } from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { useState, useEffect, useMemo } from 'react'
import type { ColDef } from 'ag-grid-community'
import DataGrid from '@/components/shared/DataGrid'
import { verilenHizmetApi, type VerilenHizmet } from '@/lib/verilen-hizmet-api'
import YeniButonu, { useYeniYetkisi } from '@/components/shared/YeniButonu'

interface VerilenHizmetRow {
  key: string
  id: number
  kod: string
  ad: string
  erisimKodu: string | null
  ozelKod: string | null
  kullanimda: boolean
}

interface VerilenHizmetListesiProps {
  onSelect?: (id: number) => void
  onNew?: () => void
}

export default function VerilenHizmetListesi({ onSelect, onNew }: VerilenHizmetListesiProps) {
  const yeniIzinli = useYeniYetkisi().izinli
  const [data, setData] = useState<VerilenHizmetRow[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const list = await verilenHizmetApi.list()
      setData(
        list.map((d: VerilenHizmet) => ({
          key: String(d.id),
          id: d.id,
          kod: d.kod,
          ad: d.ad,
          erisimKodu: d.erisimKodu ?? null,
          ozelKod: d.ozelKod ?? null,
          kullanimda: d.kullanimda,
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
    { key: 'duzenle', label: 'Düzenle', disabled: selectedId == null, onClick: () => selectedId != null && onSelect?.(selectedId) },
    { type: 'divider' },
  ]

  const columns = useMemo<ColDef<VerilenHizmetRow>[]>(
    () => [
      {
        headerName: 'Kodu',
        field: 'kod',
        width: 120,
        cellStyle: { color: '#e65100', fontWeight: 500 },
      },
      { headerName: 'Adı', field: 'ad', flex: 1, minWidth: 180 },
      { headerName: 'Erişim Kodu', field: 'erisimKodu', width: 130, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Özel Kod', field: 'ozelKod', width: 130, valueFormatter: (p) => p.value || '-' },
      {
        headerName: 'Durum',
        field: 'kullanimda',
        width: 90,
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
            Verilen Hizmet Kartları
          </div>
          <div className="!flex !items-center !gap-1.5">
            <Button size="small" icon={<ReloadOutlined />} onClick={load} className="!text-[11px] !h-7" />
            <YeniButonu onClick={onNew} className="!text-[11px] !h-7" />
          </div>
        </div>

        <div className="!bg-white !rounded-sm !flex-1 !min-h-0" style={{ minHeight: 300 }}>
          <DataGrid
            loading={loading}
            rowData={data}
            columnDefs={columns}
            domLayout="normal"
            exportFileName="verilen-hizmet-kartlari"
            storageKey="verilenHizmetKarti"
            rowSelection="single"
            onSelectionChanged={(e) => {
              const sel = e.api.getSelectedRows()
              setSelectedId(sel[0]?.id ?? null)
            }}
            onRowDoubleClicked={(e) => e.data && onSelect?.(e.data.id)}
          />
        </div>
      </div>
    </Dropdown>
  )
}
