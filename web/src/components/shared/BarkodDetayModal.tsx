'use client'

import { useEffect, useMemo, useState } from 'react'
import { Button, InputNumber, Modal } from 'antd'
import type { ColDef } from 'ag-grid-community'
import DataGrid from '@/components/shared/DataGrid'
import type { DepoBarkodSatir } from '@/lib/depo-bazli-stok-api'

interface Props {
  open: boolean
  title?: string
  rows: DepoBarkodSatir[]
  onClose: () => void
  onAktar: (rows: DepoBarkodSatir[]) => void
}

type Row = DepoBarkodSatir & { _key: string; secili: boolean; useKg: number; useMt: number; useAdet: number }

export default function BarkodDetayModal({ open, title, rows, onClose, onAktar }: Props) {
  const [data, setData] = useState<Row[]>([])

  useEffect(() => {
    if (!open) return
    setData(
      rows.map((r, i) => ({
        ...r,
        _key: `${r.barkod ?? ''}-${r.depoKod}-${i}`,
        secili: true,
        useKg: Number(r.kg) || 0,
        useMt: Number(r.mt) || 0,
        useAdet: Number(r.adet) || 0,
      })),
    )
  }, [open, rows])

  const update = (key: string, patch: Partial<Row>) => {
    setData((prev) => prev.map((r) => (r._key === key ? { ...r, ...patch } : r)))
  }

  const columns = useMemo<ColDef<Row>[]>(() => [
    {
      headerName: '', width: 50,
      checkboxSelection: true, headerCheckboxSelection: true,
      valueGetter: (p) => p.data?.secili,
    },
    { headerName: 'Barkod', field: 'barkod', width: 140 },
    { headerName: 'Top No', field: 'topNo', width: 80 },
    { headerName: 'Parti', field: 'partiNo', width: 100 },
    { headerName: 'Kalan Kg', field: 'kg', width: 90, type: 'rightAligned' },
    { headerName: 'Kalan Mt', field: 'mt', width: 90, type: 'rightAligned' },
    { headerName: 'Kalan Adet', field: 'adet', width: 90, type: 'rightAligned' },
    {
      headerName: 'Kullanılacak Kg', field: 'useKg', width: 120,
      cellRenderer: (p: any) => (
        <InputNumber size="small" min={0} max={Number(p.data?.kg) || 0} value={p.data?.useKg} controls={false}
          style={{ width: '100%' }} onChange={(v) => update(p.data._key, { useKg: Number(v) || 0 })} />
      ),
    },
    {
      headerName: 'Kullanılacak Mt', field: 'useMt', width: 120,
      cellRenderer: (p: any) => (
        <InputNumber size="small" min={0} max={Number(p.data?.mt) || 0} value={p.data?.useMt} controls={false}
          style={{ width: '100%' }} onChange={(v) => update(p.data._key, { useMt: Number(v) || 0 })} />
      ),
    },
    {
      headerName: 'Kullanılacak Adet', field: 'useAdet', width: 130,
      cellRenderer: (p: any) => (
        <InputNumber size="small" min={0} max={Number(p.data?.adet) || 0} value={p.data?.useAdet} controls={false}
          style={{ width: '100%' }} onChange={(v) => update(p.data._key, { useAdet: Number(v) || 0 })} />
      ),
    },
  ], [])

  const seciliAktar = () => {
    const sec = data.filter((r) => r.secili)
    onAktar(sec.map((r) => ({ ...r, kg: r.useKg, mt: r.useMt, adet: r.useAdet, kalan: r.birim === 'mt' ? r.useMt : r.birim === 'kg' ? r.useKg : r.useAdet })))
    onClose()
  }

  return (
    <Modal open={open} onCancel={onClose} title={title ?? 'Barkod Detayları'} width={1100} destroyOnHidden
      footer={[
        <Button key="cancel" onClick={onClose}>İptal</Button>,
        <Button key="ok" type="primary" onClick={seciliAktar}>Aktar</Button>,
      ]}>
      <div style={{ height: 420 }}>
        <DataGrid<Row>
          rowData={data}
          columnDefs={columns}
          rowSelection="multiple"
          getRowId={(p) => p.data._key}
          onSelectionChanged={(e) => {
            const selected = new Set((e.api.getSelectedRows() as Row[]).map((r) => r._key))
            setData((prev) => prev.map((r) => ({ ...r, secili: selected.has(r._key) })))
          }}
          onFirstDataRendered={(e) => e.api.selectAll()}
        />
      </div>
    </Modal>
  )
}
