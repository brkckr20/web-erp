'use client'

import { App, Dropdown, Button, Modal } from 'antd'
import type { MenuProps } from 'antd'
import { DeleteOutlined, PlusOutlined, ReloadOutlined, FileTextOutlined, ApartmentOutlined } from '@ant-design/icons'
import { useState, useEffect, useMemo } from 'react'
import type { ColDef } from 'ag-grid-community'
import DataGrid from '@/components/shared/DataGrid'
import { malzemeApi, type Malzeme } from '@/lib/malzeme-api'
import { modelReceteApi, type ReceteKullanim } from '@/lib/model-recete-api'
import { extractApiMessage } from '@/lib/error-message'
import YeniButonu, { useYeniYetkisi } from '@/components/shared/YeniButonu'

interface MalzemeRow {
  key: string
  id: number
  kod: string
  ad: string
  malzemeTuru: string | null
  tipi: string | null
  kategori: string | null
  kullanimda: boolean
}

interface MalzemeListesiProps {
  onSelect?: (kod: string) => void
  onNew?: () => void
  onStokEkstresi?: (kod: string) => void
}

const tipLabel: Record<number, string> = { 1: 'Genel', 2: 'Kumaş', 3: 'İplik', 4: 'Aksesuar', 5: 'Model', 6: 'Hizmet', 7: 'Mamül' }

export default function MalzemeListesi({ onSelect, onNew, onStokEkstresi }: MalzemeListesiProps) {
  const { message, modal } = App.useApp()
  const yeniIzinli = useYeniYetkisi().izinli
  const [data, setData] = useState<MalzemeRow[]>([])
  const [selectedRow, setSelectedRow] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [kullanimOpen, setKullanimOpen] = useState(false)
  const [kullanimLoading, setKullanimLoading] = useState(false)
  const [kullanimRows, setKullanimRows] = useState<ReceteKullanim[]>([])
  const [kullanimBaslik, setKullanimBaslik] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const list = await malzemeApi.list()
      // Model (tip 5), Alınan Hizmet (tip 6) ve Mamül (tip 7) bu listede görünmez; kendi menülerinden açılır.
      const haricModel = list.filter((d: Malzeme) => d.tip !== 5 && d.tip !== 6 && d.tip !== 7)
      setData(
        haricModel.map((d: Malzeme) => ({
          key: String(d.id),
          id: d.id,
          kod: d.kod,
          ad: d.ad,
          malzemeTuru: d.malzemeTuru,
          tipi: d.tipi,
          kategori: d.kategori,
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

  const handleKullanim = async () => {
    if (!selectedRow) return
    const row = data.find((d) => d.kod === selectedRow)
    if (!row) return
    setKullanimBaslik(`${row.kod} - ${row.ad}`)
    setKullanimOpen(true)
    setKullanimLoading(true)
    try {
      const list = await modelReceteApi.getKullanim(row.id)
      setKullanimRows(list)
    } catch {
      setKullanimRows([])
    } finally {
      setKullanimLoading(false)
    }
  }

  const handleSil = () => {
    const row = data.find((d) => d.kod === selectedRow)
    if (!row) return
    modal.confirm({
      title: 'Malzeme Sil',
      content: `"${row.kod} - ${row.ad}" kalıcı olarak silinecek. Sipariş/irsaliye/iş emri/reçete gibi kayıtlarda kullanılan malzemeler silinemez. Onaylıyor musunuz?`,
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await malzemeApi.delete(row.id)
          message.success('Malzeme silindi')
          setSelectedRow(null)
          await load()
        } catch (e) {
          message.error(extractApiMessage(e, 'Silme sırasında hata oluştu'))
        }
      },
    })
  }

  const contextMenuItems: MenuProps['items'] = [
    { key: 'yeni', label: 'Yeni', icon: <PlusOutlined />, disabled: !yeniIzinli, onClick: () => onNew?.() },
    { key: 'duzenle', label: 'Düzenle', disabled: !selectedRow, onClick: () => selectedRow && onSelect?.(selectedRow) },
    { type: 'divider' },
    { key: 'stok-ekstresi', label: 'Ekstre', icon: <FileTextOutlined />, disabled: !selectedRow, onClick: () => selectedRow && onStokEkstresi?.(selectedRow) },
    { key: 'recete-kullanim', label: 'Reçetelerde Kullanım', icon: <ApartmentOutlined />, disabled: !selectedRow, onClick: handleKullanim },
    { type: 'divider' },
    { key: 'sil', label: 'Sil', icon: <DeleteOutlined />, danger: true, disabled: !selectedRow, onClick: handleSil },
  ]

  const columns = useMemo<ColDef<MalzemeRow>[]>(
    () => [
      {
        headerName: 'Kodu',
        field: 'kod',
        width: 110,
        cellStyle: { color: '#e65100', fontWeight: 500 },
      },
      { headerName: 'Adı', field: 'ad', flex: 1, minWidth: 160 },
      { headerName: 'Türü', field: 'malzemeTuru', width: 120, valueFormatter: (p) => p.value ?? '-' },
      { headerName: 'Tipi', field: 'tipi', width: 120, valueFormatter: (p) => p.value ?? '-' },
      { headerName: 'Kategori', field: 'kategori', width: 120, valueFormatter: (p) => p.value ?? '-' },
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

  const kullanimColumns = useMemo<ColDef<ReceteKullanim>[]>(
    () => [
      { headerName: 'Model Kodu', field: 'modelKod', width: 130, cellStyle: { color: '#e65100', fontWeight: 500 } },
      { headerName: 'Model Adı', field: 'modelAd', flex: 1, minWidth: 180 },
      { headerName: 'Tip', field: 'tip', width: 100, valueFormatter: (p) => (p.value != null ? tipLabel[p.value] ?? String(p.value) : '-') },
      { headerName: 'İşlem', field: 'islem', width: 120, valueFormatter: (p) => p.value ?? '-' },
      { headerName: 'Kullanım Yeri', field: 'kullanimYeri', width: 140, valueFormatter: (p) => p.value ?? '-' },
      { headerName: 'Açıklama', field: 'aciklama', flex: 1, minWidth: 140, valueFormatter: (p) => p.value ?? '-' },
      { headerName: 'Toplam Miktar', field: 'miktar', width: 120, valueFormatter: (p) => (p.value == null ? '-' : Number(p.value).toLocaleString('tr-TR')) },
      { headerName: 'Ölçü Satırı', field: 'olcuSayisi', width: 100 },
    ],
    [],
  )

  return (
    <>
      <Dropdown menu={{ items: contextMenuItems }} trigger={['contextMenu']}>
        <div className="!p-3 !h-full !flex !flex-col">
          <div className="!flex !items-center !justify-between !mb-3 !flex-shrink-0">
            <div className="!text-[10px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider">
              Malzeme Kartları Listesi
            </div>
            <div className="!flex !items-center !gap-1.5">
              <Button size="small" icon={<ReloadOutlined />} onClick={load} className="!text-[11px] !h-7" />
              <Button size="small" danger icon={<DeleteOutlined />} disabled={!selectedRow} onClick={handleSil} title="Seçili kaydı sil" className="!text-[11px] !h-7" />
              <YeniButonu onClick={onNew} className="!text-[11px] !h-7" />
            </div>
          </div>

          <div className="!bg-white !rounded-sm !flex-1 !min-h-0" style={{ minHeight: 300 }}>
              <DataGrid
                loading={loading}
                rowData={data}
                columnDefs={columns}
                domLayout="normal"
                exportFileName="malzeme-kartlari"
                storageKey="malzemeKarti"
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

      <Modal
        open={kullanimOpen}
        title={`Reçetelerde Kullanım - ${kullanimBaslik}`}
        onCancel={() => setKullanimOpen(false)}
        footer={null}
        width={1100}
        destroyOnHidden
      >
        <div style={{ height: 420 }}>
          <DataGrid
            loading={kullanimLoading}
            rowData={kullanimRows}
            columnDefs={kullanimColumns}
            domLayout="normal"
            exportFileName="malzeme-recete-kullanim"
            storageKey="malzemeReceteKullanim"
            getRowId={(p) => String(p.data.kalemId)}
          />
        </div>
      </Modal>
    </>
  )
}
