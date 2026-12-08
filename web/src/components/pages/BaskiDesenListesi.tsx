'use client'

import { Dropdown, Button, Spin } from 'antd'
import type { MenuProps } from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { useState, useEffect, useMemo } from 'react'
import type { ColDef } from 'ag-grid-community'
import DataGrid from '@/components/shared/DataGrid'
import { baskiDesenApi, type BaskiDesen } from '@/lib/baski-desen-api'
import YeniButonu, { useYeniYetkisi } from '@/components/shared/YeniButonu'

interface BaskiDesenRow {
  key: string
  id: number
  kod: string
  ad: string
  aciklama: string
  renk: string
  cariKodu: string
  cariAdi: string
  talepTarihi: string
  okeyTarihi: string
  fiyat: number | null
  dovizCinsi: string
  kullanimda: boolean
}

const fmtDate = (v?: string | null) => (v ? v.slice(0, 10).split('-').reverse().join('.') : '')

interface BaskiDesenListesiProps {
  onSelect?: (kod: string) => void
  onNew?: () => void
}

export default function BaskiDesenListesi({ onSelect, onNew }: BaskiDesenListesiProps) {
  const yeniIzinli = useYeniYetkisi().izinli
  const [data, setData] = useState<BaskiDesenRow[]>([])
  const [selectedRow, setSelectedRow] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const list = await baskiDesenApi.list()
      setData(
        list.map((d: BaskiDesen) => ({
          key: String(d.id),
          id: d.id,
          kod: d.kod,
          ad: d.ad,
          aciklama: d.aciklama ?? '',
          renk: d.renk ?? '',
          cariKodu: d.cariKodu ?? '',
          cariAdi: d.cariAdi ?? '',
          talepTarihi: fmtDate(d.talepTarihi),
          okeyTarihi: fmtDate(d.okeyTarihi),
          fiyat: d.fiyat === null || d.fiyat === undefined ? null : Number(d.fiyat),
          dovizCinsi: d.dovizCinsi ?? '',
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
    { key: 'duzenle', label: 'Düzenle', disabled: !selectedRow, onClick: () => selectedRow && onSelect?.(selectedRow) },
    { type: 'divider' },
    { key: 'pasif', label: 'Pasif Yap', disabled: !selectedRow },
  ]

  const columns = useMemo<ColDef<BaskiDesenRow>[]>(
    () => [
      {
        headerName: 'Kodu',
        field: 'kod',
        width: 130,
        cellStyle: { color: '#f57c00', fontWeight: 500 },
      },
      { headerName: 'Adı', field: 'ad', flex: 1, minWidth: 180 },
      { headerName: 'Açıklama', field: 'aciklama', width: 180 },
      { headerName: 'Renk', field: 'renk', width: 120 },
      { headerName: 'Cari Kodu', field: 'cariKodu', width: 120 },
      { headerName: 'Cari Adı', field: 'cariAdi', width: 180 },
      { headerName: 'Talep Tarihi', field: 'talepTarihi', width: 110 },
      { headerName: 'Okey Tarihi', field: 'okeyTarihi', width: 110 },
      {
        headerName: 'Fiyat',
        field: 'fiyat',
        width: 100,
        valueFormatter: (p) => (p.value === null || p.value === undefined ? '' : Number(p.value).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })),
      },
      { headerName: 'Döviz', field: 'dovizCinsi', width: 80 },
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
            Baskı Desen Kartları Listesi
          </div>
          <div className="!flex !items-center !gap-1.5">
            <Button
              size="small"
              icon={<ReloadOutlined />}
              onClick={load}
              className="!text-[11px] !h-7"
            />
            <YeniButonu onClick={onNew} className="!text-[11px] !h-7" />
          </div>
        </div>

        <div className="!bg-white !rounded-sm !flex-1 !min-h-0" style={{ minHeight: 300 }}>
          <Spin spinning={loading} classNames={{ root: "!h-full [&_.ant-spin-container]:!h-full" }}>
            <DataGrid
              rowData={data}
              columnDefs={columns}
              domLayout="normal"
              exportFileName="baski-desen-kartlari"
              rowSelection="single"
              onSelectionChanged={(e) => {
                const sel = e.api.getSelectedRows()
                setSelectedRow(sel[0]?.kod ?? null)
              }}
              onRowDoubleClicked={(e) => e.data && onSelect?.(e.data.kod)}
            />
          </Spin>
        </div>
      </div>
    </Dropdown>
  )
}
