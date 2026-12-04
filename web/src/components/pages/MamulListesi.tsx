'use client'

import { App, Button, Dropdown } from 'antd'
import type { MenuProps } from 'antd'
import { DeleteOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { useState, useEffect, useMemo, useCallback } from 'react'
import type { ColDef } from 'ag-grid-community'
import DataGrid from '@/components/shared/DataGrid'
import { mamulApi, type MamulListeSatiri } from '@/lib/mamul-api'
import { extractApiMessage } from '@/lib/error-message'
import YeniButonu, { useYeniYetkisi } from '@/components/shared/YeniButonu'

interface MamulRow {
  key: string
  id: number
  kod: string
  ad: string
  markaAdi: string | null
  sezon: string | null
  kategori: string | null
  kampanyaGrubu: string | null
  varyantSayisi: number
  kullanimda: boolean
}

interface MamulListesiProps {
  onSelect?: (id: number, kod: string) => void
  onNew?: () => void
}

export default function MamulListesi({ onSelect, onNew }: MamulListesiProps) {
  const { message, modal } = App.useApp()
  const yeniIzinli = useYeniYetkisi().izinli
  const [data, setData] = useState<MamulRow[]>([])
  const [selectedRow, setSelectedRow] = useState<MamulRow | null>(null)
  const [loading, setLoading] = useState(true)

  const yukle = useCallback(() => {
    return mamulApi
      .list()
      .then((list) => {
        setData(
          list.map((d: MamulListeSatiri) => ({
            key: String(d.id),
            id: d.id,
            kod: d.kod,
            ad: d.ad,
            markaAdi: d.markaAdi,
            sezon: d.sezon,
            kategori: d.kategori,
            kampanyaGrubu: d.kampanyaGrubu,
            varyantSayisi: d.varyantSayisi,
            kullanimda: d.kullanimda,
          })),
        )
      })
      .catch(() => setData([]))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    void yukle()
  }, [yukle])

  const handleSil = () => {
    if (!selectedRow) return
    const satir = selectedRow
    modal.confirm({
      title: 'Mamülü Sil',
      content: `"${satir.kod} - ${satir.ad}" ve tüm varyantları kalıcı olarak silinecek. Bu işlem geri alınamaz. Onaylıyor musunuz?`,
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          const r = await mamulApi.sil(satir.id)
          message.success(r.mesaj ?? 'Mamül silindi')
          setSelectedRow(null)
          await yukle()
        } catch (e) {
          message.error(extractApiMessage(e, 'Silme sırasında hata oluştu'))
        }
      },
    })
  }

  const contextMenuItems: MenuProps['items'] = [
    { key: 'yeni', label: 'Yeni', icon: <PlusOutlined />, disabled: !yeniIzinli, onClick: () => onNew?.() },
    { key: 'duzenle', label: 'Düzenle', disabled: !selectedRow, onClick: () => selectedRow && onSelect?.(selectedRow.id, selectedRow.kod) },
    { type: 'divider' },
    { key: 'sil', label: 'Sil', icon: <DeleteOutlined />, danger: true, disabled: !selectedRow, onClick: handleSil },
  ]

  const columns = useMemo<ColDef<MamulRow>[]>(
    () => [
      {
        headerName: 'Kodu',
        field: 'kod',
        width: 110,
        cellStyle: { color: '#e65100', fontWeight: 500 },
      },
      { headerName: 'Adı', field: 'ad', flex: 1, minWidth: 160 },
      { headerName: 'Marka', field: 'markaAdi', width: 110, valueFormatter: (p) => p.value ?? '-' },
      { headerName: 'Sezon', field: 'sezon', width: 100, valueFormatter: (p) => p.value ?? '-' },
      { headerName: 'Kategori', field: 'kategori', width: 110, valueFormatter: (p) => p.value ?? '-' },
      { headerName: 'Kampanya Grubu', field: 'kampanyaGrubu', width: 130, valueFormatter: (p) => p.value ?? '-' },
      { headerName: 'Varyant', field: 'varyantSayisi', width: 80 },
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
            Mamül Kartları Listesi
          </div>
          <div className="!flex !items-center !gap-1.5">
            <Button size="small" icon={<ReloadOutlined />} onClick={() => void yukle()} className="!text-[11px] !h-7" />
            <YeniButonu onClick={onNew} className="!text-[11px] !h-7" />
          </div>
        </div>

        <div className="!bg-white !rounded-sm !flex-1 !min-h-0" style={{ minHeight: 300 }}>
          <DataGrid
            loading={loading}
            rowData={data}
            columnDefs={columns}
            domLayout="normal"
            exportFileName="mamul-kartlari"
            storageKey="mamulKarti"
            rowSelection="single"
            onSelectionChanged={(e) => {
              const sel = e.api.getSelectedRows()
              setSelectedRow(sel[0] ?? null)
            }}
            onRowDoubleClicked={(e) => e.data && onSelect?.(e.data.id, e.data.kod)}
          />
        </div>
      </div>
    </Dropdown>
  )
}
