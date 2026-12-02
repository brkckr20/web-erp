'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { App, Button, DatePicker, Select, Space } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import type { ColDef } from 'ag-grid-community'
import dayjs, { type Dayjs } from 'dayjs'
import DataGrid from '@/components/shared/DataGrid'
import { mizanApi, type MizanRapor, type MizanSatiri } from '@/lib/mizan-api'

const fmtMoney = (v?: number | null) => {
  const n = Number(v ?? 0)
  if (!n) return ''
  return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const DERINLIKLAR = [
  { value: 1, label: '1 - Genel Mizan (100)' },
  { value: 2, label: '2 (100-01)' },
  { value: 3, label: '3 (100-01-01)' },
  { value: 4, label: '4 - Detay Mizan (100-01-01-001)' },
]

const TOPAL_ANAHTAR = 'TOPLAM'

interface GridSatir extends MizanSatiri {
  key: string
}

export default function MizanRaporu({ onAcMuavin }: { onAcMuavin?: (hesapKodu: string) => void }) {
  const { message } = App.useApp()
  const [loading, setLoading] = useState(false)
  const [rapor, setRapor] = useState<MizanRapor | null>(null)
  const [baslangic, setBaslangic] = useState<Dayjs | null>(dayjs().startOf('month'))
  const [bitis, setBitis] = useState<Dayjs | null>(dayjs())
  const [derinlik, setDerinlik] = useState(4)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setRapor(
        await mizanApi.mizan({
          baslangic: baslangic ? baslangic.format('YYYY-MM-DD') : undefined,
          bitis: bitis ? bitis.format('YYYY-MM-DD') : undefined,
          derinlik,
        }),
      )
    } catch {
      message.error('Mizan yüklenemedi')
      setRapor(null)
    } finally {
      setLoading(false)
    }
  }, [baslangic, bitis, derinlik, message])

  useEffect(() => {
    load()
  }, [load])

  const rowData = useMemo<GridSatir[]>(
    () => (rapor?.satirlar ?? []).map((s) => ({ ...s, key: s.hesapKodu })),
    [rapor],
  )

  const toplam = rapor?.toplam

  const columnDefs = useMemo<ColDef<GridSatir>[]>(
    () => [
      {
        headerName: 'Hesap Kodu',
        field: 'hesapKodu',
        width: 160,
        cellStyle: { cursor: 'pointer' },
      },
      { headerName: 'Hesap Adı', field: 'hesapAdi', flex: 1, minWidth: 220 },
      { headerName: 'Açılış Borç', field: 'acilisBorc', width: 120, type: 'rightAligned', valueFormatter: (p) => fmtMoney(p.value) },
      { headerName: 'Açılış Alacak', field: 'acilisAlacak', width: 120, type: 'rightAligned', valueFormatter: (p) => fmtMoney(p.value) },
      { headerName: 'Dönem Borç', field: 'borc', width: 120, type: 'rightAligned', valueFormatter: (p) => fmtMoney(p.value) },
      { headerName: 'Dönem Alacak', field: 'alacak', width: 120, type: 'rightAligned', valueFormatter: (p) => fmtMoney(p.value) },
      { headerName: 'Kapanış Borç', field: 'kapanisBorc', width: 120, type: 'rightAligned', valueFormatter: (p) => fmtMoney(p.value) },
      { headerName: 'Kapanış Alacak', field: 'kapanisAlacak', width: 120, type: 'rightAligned', valueFormatter: (p) => fmtMoney(p.value) },
    ],
    [],
  )

  return (
    <div className="!flex !flex-col !h-full !gap-2">
      <div className="!flex !items-center !justify-between !gap-2 !flex-wrap">
        <Space wrap>
          <DatePicker value={baslangic} onChange={setBaslangic} format="DD.MM.YYYY" placeholder="Başlangıç" />
          <DatePicker value={bitis} onChange={setBitis} format="DD.MM.YYYY" placeholder="Bitiş" />
          <Select size="small" value={derinlik} onChange={setDerinlik} options={DERINLIKLAR} style={{ width: 240 }} />
          <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>Yenile</Button>
        </Space>
        <div className="!text-xs !text-gray-600 !flex !gap-4">
          <span>Hesap: <b>{rapor?.satirlar.length ?? 0}</b></span>
          <span>Borç: <b>{fmtMoney(toplam?.borc)}</b></span>
          <span>Alacak: <b>{fmtMoney(toplam?.alacak)}</b></span>
        </div>
      </div>
      <div className="!flex-1 !min-h-0">
        <DataGrid<GridSatir>
          rowData={rowData}
          columnDefs={columnDefs}
          loading={loading}
          getRowId={(p) => p.data.key}
          onRowDoubleClicked={(p: { data?: GridSatir }) => {
            if (p.data && p.data.key !== TOPAL_ANAHTAR) onAcMuavin?.(p.data.hesapKodu)
          }}
          pinnedBottomRowData={
            toplam
              ? [
                  {
                    key: TOPAL_ANAHTAR,
                    hesapKodu: '',
                    hesapAdi: 'GENEL TOPLAM',
                    acilisBorc: toplam.acilisBorc,
                    acilisAlacak: toplam.acilisAlacak,
                    borc: toplam.borc,
                    alacak: toplam.alacak,
                    kapanisBorc: toplam.kapanisBorc,
                    kapanisAlacak: toplam.kapanisAlacak,
                  },
                ]
              : []
          }
          getRowStyle={(p) => (p.data?.key === TOPAL_ANAHTAR ? { fontWeight: 700, background: '#fafafa' } : undefined)}
          exportFileName="mizan"
        />
      </div>
    </div>
  )
}
