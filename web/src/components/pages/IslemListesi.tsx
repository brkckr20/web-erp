'use client'

import { Dropdown, Button } from 'antd'
import type { MenuProps } from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { useState, useEffect, useMemo, useCallback } from 'react'
import type { ColDef } from 'ag-grid-community'
import DataGrid from '@/components/shared/DataGrid'
import { islemApi, type IslemKarti } from '@/lib/islem-api'
import YeniButonu, { useYeniYetkisi } from '@/components/shared/YeniButonu'

interface IslemRow {
  key: string
  id: number
  kod: string
  ad: string
  tip: number
  birim: string | null
  sira: number
  aktif: boolean
  varsayilan: boolean | null
  hizmetKart: string | null
}

interface IslemListesiProps {
  onSelect?: (kod: string) => void
  onNew?: () => void
  /** Doluysa liste bu tipe kilitlenir (örn. 2 = Proses Tanımları). */
  sabitTip?: number | null
}

export default function IslemListesi({ onSelect, onNew, sabitTip }: IslemListesiProps) {
  const yeniIzinli = useYeniYetkisi().izinli
  const [data, setData] = useState<IslemRow[]>([])
  const [selectedRow, setSelectedRow] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const list = await islemApi.list(sabitTip ?? undefined)
      setData(
        list.map((d: IslemKarti) => ({
          key: String(d.id),
          id: d.id,
          kod: d.kod,
          ad: d.ad,
          tip: d.tip ?? 1,
          birim: d.birim,
          sira: d.sira,
          aktif: d.aktif,
          varsayilan: d.varsayilan ?? null,
          hizmetKart: d.hizmetMalzeme ? `${d.hizmetMalzeme.kod} - ${d.hizmetMalzeme.ad}` : null,
        })),
      )
    } catch {
      setData([])
    } finally {
      setLoading(false)
    }
  }, [sabitTip])

  useEffect(() => {
    load()
  }, [load])

  const contextMenuItems: MenuProps['items'] = [
    { key: 'yeni', label: 'Yeni', icon: <PlusOutlined />, disabled: !yeniIzinli, onClick: () => onNew?.() },
    { key: 'duzenle', label: 'Düzenle', disabled: !selectedRow, onClick: () => selectedRow && onSelect?.(selectedRow) },
    { type: 'divider' },
  ]

  const columns = useMemo<ColDef<IslemRow>[]>(() => {
    const base: ColDef<IslemRow>[] = [
      { headerName: 'Sıra', field: 'sira', width: 70, type: 'rightAligned' },
      {
        headerName: 'Kodu',
        field: 'kod',
        width: 100,
        cellStyle: { color: '#e65100', fontWeight: 500 },
      },
      { headerName: 'Adı', field: 'ad', flex: 1, minWidth: 160 },
      ...(sabitTip
        ? []
        : [
            {
              headerName: 'Tipi',
              field: 'tip',
              width: 120,
              valueFormatter: (p) => (p.value === 2 ? 'Proses' : 'Genel'),
            } as ColDef<IslemRow>,
          ]),
      { headerName: 'Birim', field: 'birim', width: 90, valueFormatter: (p) => p.value ?? '-' },
      { headerName: 'Hizmet Kartı', field: 'hizmetKart', width: 200, valueFormatter: (p) => p.value ?? '-' },
      {
        headerName: 'Durum',
        field: 'aktif',
        width: 90,
        valueFormatter: (p) => (p.value ? 'Aktif' : 'Pasif'),
        cellStyle: (p) => (p.value ? { color: '#16a34a' } : { color: '#9ca3af' }),
      },
      {
        headerName: 'Varsayılan',
        field: 'varsayilan',
        width: 100,
        valueFormatter: (p) => (p.value ? 'Evet' : 'Hayır'),
        cellStyle: (p) => (p.value ? { color: '#16a34a' } : { color: '#9ca3af' }),
      },
    ]
    return base
  }, [sabitTip])

  return (
    <Dropdown menu={{ items: contextMenuItems }} trigger={['contextMenu']}>
      <div className="!p-3 !h-full !flex !flex-col">
        <div className="!flex !items-center !justify-between !mb-3 !flex-shrink-0">
          <div className="!text-[10px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider">
            {sabitTip === 2 ? 'Proses Tanımları Listesi' : 'İşlem Kartları Listesi'}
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
            exportFileName={sabitTip === 2 ? 'proses-tanimlari' : 'islem-kartlari'}
            storageKey={sabitTip === 2 ? 'prosesTanimlari' : 'islemKartlari'}
            rowSelection="single"
            onSelectionChanged={(e) => {
              const sel = e.api.getSelectedRows()
              setSelectedRow(sel[0]?.kod ?? null)
            }}
            onRowDoubleClicked={(e) => e.data && onSelect?.(e.data.kod)}
          />
        </div>
      </div>
    </Dropdown>
  )
}
