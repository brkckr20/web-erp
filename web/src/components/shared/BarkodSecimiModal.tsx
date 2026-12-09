'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Modal, Button, Spin, message } from 'antd'
import { AgGridReact } from 'ag-grid-react'
import type { CellContextMenuEvent, ColDef, GridApi } from 'ag-grid-community'
import { antGridTheme } from '@/lib/ag-grid-theme'
import { depoBarkodApi, DepoBarkodSatir } from '@/lib/depo-bazli-stok-api'
import SagTikMenu from '@/components/shared/SagTikMenu'
import BarkodDetayModal from '@/components/shared/BarkodDetayModal'
import { getBarkodKumule } from '@/lib/barkod-parametreleri'
import { acilacakBarkodlar, isBarkodGrup, kumuleBarkodlar, type BarkodListeSatir } from '@/lib/barkod-kumule'

interface Props {
  open: boolean
  onClose: () => void
  onSelect: (rows: DepoBarkodSatir[]) => void
  depoKod: string
  onBarkodEkstresi?: (barkod: string) => void
}

export default function BarkodSecimiModal({ open, onClose, onSelect, depoKod, onBarkodEkstresi }: Props) {
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<DepoBarkodSatir[]>([])
  const [sagTik, setSagTik] = useState<{ x: number; y: number; barkod?: string; row?: BarkodListeSatir } | null>(null)
  const [kumule, setKumule] = useState(false)
  const [detayModal, setDetayModal] = useState<{ open: boolean; rows: DepoBarkodSatir[]; title: string; onAktar?: (rows: DepoBarkodSatir[]) => void }>({ open: false, rows: [], title: '' })
  const gridApiRef = useRef<GridApi | null>(null)

  useEffect(() => {
    if (open && depoKod) {
      setKumule(getBarkodKumule())
      setLoading(true)
      depoBarkodApi.list(depoKod)
        .then(setRows)
        .catch(() => message.error('Barkod verisi alınamadı'))
        .finally(() => setLoading(false))
    }
  }, [open, depoKod])

  const gorunenRows = useMemo(() => (kumule ? kumuleBarkodlar(rows) : rows), [rows, kumule])

  const columnDefs: ColDef<BarkodListeSatir>[] = [
    { headerName: '', width: 50, checkboxSelection: true, headerCheckboxSelection: true, suppressSizeToFit: true },
    { headerName: 'Malzeme', field: 'malzemeKod', width: 120 },
    { headerName: 'Ad', field: 'malzemeAd', flex: 1, minWidth: 180 },
    { headerName: 'Renk', field: 'renkKod', width: 100 },
    { headerName: 'Renk Adı', field: 'renkAd', width: 120 },
    { headerName: 'Parti', field: 'partiNo', width: 100 },
    { headerName: 'Barkod', width: 150, valueGetter: (p) => isBarkodGrup(p.data as BarkodListeSatir) ? `${(p.data as any)._count} barkod` : (p.data?.barkod ?? '-') },
    { headerName: 'Top No', field: 'topNo', width: 80 },
    { headerName: 'Kg', field: 'kg', width: 90, type: 'rightAligned', valueFormatter: (p) => Number(p.value ?? 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
    { headerName: 'Mt', field: 'mt', width: 90, type: 'rightAligned', valueFormatter: (p) => Number(p.value ?? 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
    { headerName: 'Adet', field: 'adet', width: 80, type: 'rightAligned', valueFormatter: (p) => Number(p.value ?? 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
    { headerName: 'KK Fiş', field: 'fisNo', width: 100 },
  ]

  const handleEkle = () => {
    const api = gridApiRef.current
    if (!api) return
    const selected = api.getSelectedRows() as BarkodListeSatir[]
    if (!selected.length) {
      message.warning('Lütfen en az bir satır seçin')
      return
    }
    const tekil = acilacakBarkodlar(selected)
    const gruplar = selected.filter(isBarkodGrup)
    if (gruplar.length === 1 && selected.length === 1) {
      setDetayModal({ open: true, rows: gruplar[0]._children, title: `Barkod Detayları - ${gruplar[0].malzemeKod}`, onAktar: (sec) => { onSelect(sec); onClose() } })
      return
    }
    onSelect(tekil)
    onClose()
  }

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={`Barkod Seçimi - ${depoKod}`}
      width={1200}
      footer={[
        <Button key="cancel" onClick={onClose}>İptal</Button>,
        <Button key="add" type="primary" onClick={handleEkle}>Aktar</Button>,
      ]}
      destroyOnHidden
    >
      <div style={{ height: 560 }}>
        {loading ? (
          <div className="h-full flex items-center justify-center"><Spin /></div>
        ) : (
          <AgGridReact
            theme={antGridTheme}
            rowData={gorunenRows}
            columnDefs={columnDefs}
            rowSelection={{ mode: 'multiRow' }}
            rowHeight={32}
            headerHeight={36}
            defaultColDef={{ sortable: true, filter: true, resizable: true }}
            onGridReady={(e) => { gridApiRef.current = e.api }}
            onCellContextMenu={(e: CellContextMenuEvent<BarkodListeSatir>) => {
              const ev = e.event as MouseEvent | undefined
              ev?.preventDefault?.()
              if (e.data) {
                const barkod = !isBarkodGrup(e.data) ? e.data.barkod ?? undefined : undefined
                setSagTik({ x: ev?.clientX ?? 0, y: ev?.clientY ?? 0, barkod, row: e.data })
              }
            }}
            preventDefaultOnContextMenu
          />
        )}
      </div>
      {sagTik && (
        <SagTikMenu
          position={sagTik}
          items={[
            { key: 'ekstre', label: 'Barkod Ekstresi', disabled: !sagTik.barkod, onClick: () => { if (sagTik.barkod) onBarkodEkstresi?.(sagTik.barkod); setSagTik(null) } },
            { key: 'detay', label: 'Barkod Detayları', disabled: !(sagTik.row && isBarkodGrup(sagTik.row)), onClick: () => {
              const row = sagTik.row
              if (row && isBarkodGrup(row)) setDetayModal({ open: true, rows: row._children, title: `Barkod Detayları - ${row.malzemeKod}`, onAktar: (sec) => { onSelect(sec); onClose() } })
              setSagTik(null)
            } },
          ]}
          onClose={() => setSagTik(null)}
        />
      )}
      <BarkodDetayModal
        open={detayModal.open}
        title={detayModal.title}
        rows={detayModal.rows}
        onClose={() => setDetayModal({ open: false, rows: [], title: '' })}
        onAktar={(sec) => { detayModal.onAktar?.(sec); setDetayModal({ open: false, rows: [], title: '' }) }}
      />
    </Modal>
  )
}
