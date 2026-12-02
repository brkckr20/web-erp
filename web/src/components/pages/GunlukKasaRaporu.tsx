'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { App, Button, DatePicker, Space } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import type { ColDef } from 'ag-grid-community'
import dayjs, { type Dayjs } from 'dayjs'
import DataGrid from '@/components/shared/DataGrid'
import { mizanApi, type GunlukKasaRapor, type GunlukKasaSatiri } from '@/lib/mizan-api'

const fmtMoney = (v?: number | null) => {
  const n = Number(v ?? 0)
  if (!n) return ''
  return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const TOPAL_ANAHTAR = 'TOPLAM'

interface GridSatir extends GunlukKasaSatiri {
  key: string
}

export default function GunlukKasaRaporu() {
  const { message } = App.useApp()
  const [loading, setLoading] = useState(false)
  const [rapor, setRapor] = useState<GunlukKasaRapor | null>(null)
  const [tarih, setTarih] = useState<Dayjs>(dayjs())

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setRapor(await mizanApi.gunlukKasa({ tarih: tarih.format('YYYY-MM-DD') }))
    } catch {
      message.error('Günlük kasa raporu yüklenemedi')
      setRapor(null)
    } finally {
      setLoading(false)
    }
  }, [tarih, message])

  useEffect(() => {
    load()
  }, [load])

  const rowData = useMemo<GridSatir[]>(
    () => (rapor?.satirlar ?? []).map((s) => ({ ...s, key: s.kod })),
    [rapor],
  )

  const columnDefs = useMemo<ColDef<GridSatir>[]>(() => {
    const defs: ColDef<GridSatir>[] = [
      { headerName: 'Kart Kodu', field: 'kod', width: 130 },
      { headerName: 'Kart Adı', field: 'ad', flex: 1, minWidth: 200 },
      { headerName: 'Tip', field: 'tip', width: 80, valueFormatter: (p) => (p.value === 'banka' ? 'Banka' : p.value === 'kasa' ? 'Kasa' : '') },
      { headerName: 'Muh. Hesap', field: 'muhasebeHesapKodu', width: 150 },
      { headerName: 'Açılış', field: 'acilis', width: 120, type: 'rightAligned', valueFormatter: (p) => fmtMoney(p.value) },
      {
        headerName: 'Giriş',
        field: 'giris',
        width: 120,
        type: 'rightAligned',
        valueFormatter: (p) => fmtMoney(p.value),
        cellStyle: { color: '#15803d' },
      },
      {
        headerName: 'Çıkış',
        field: 'cikis',
        width: 120,
        type: 'rightAligned',
        valueFormatter: (p) => fmtMoney(p.value),
        cellStyle: { color: '#b91c1c' },
      },
      { headerName: 'Virman Giriş', field: 'virmanGiris', width: 120, type: 'rightAligned', valueFormatter: (p) => fmtMoney(p.value) },
      { headerName: 'Virman Çıkış', field: 'virmanCikis', width: 120, type: 'rightAligned', valueFormatter: (p) => fmtMoney(p.value) },
      { headerName: 'Kapanış', field: 'kapanis', width: 130, type: 'rightAligned', valueFormatter: (p) => fmtMoney(p.value), cellStyle: { fontWeight: 600 } },
    ]
    return defs
  }, [])

  const toplam = rapor?.toplam

  return (
    <div className="!flex !flex-col !h-full !gap-2">
      <div className="!flex !items-center !justify-between !gap-2 !flex-wrap">
        <Space wrap>
          <DatePicker value={tarih} onChange={(d) => d && setTarih(d)} format="DD.MM.YYYY" allowClear={false} />
          <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>Yenile</Button>
          <span className="!text-[11px] !text-[#9ca3af]">
            Giriş/çıkış fiş kaynaklıdır (tahsilat/ödeme); virman ayrı kolonlardadır. Yalnızca muhasebe hesabı bağlı kartlar listelenir.
          </span>
        </Space>
        <div className="!text-xs !text-gray-600 !flex !gap-4">
          <span>Kart: <b>{rapor?.satirlar.length ?? 0}</b></span>
          <span>Kapanış: <b>{fmtMoney(toplam?.kapanis)}</b></span>
        </div>
      </div>
      <div className="!flex-1 !min-h-0">
        <DataGrid<GridSatir>
          rowData={rowData}
          columnDefs={columnDefs}
          loading={loading}
          getRowId={(p) => p.data.key}
          pinnedBottomRowData={
            toplam ? [{ ...toplam, key: TOPAL_ANAHTAR }] : []
          }
          getRowStyle={(p) => (p.data?.key === TOPAL_ANAHTAR ? { fontWeight: 700, background: '#fafafa' } : undefined)}
          exportFileName={`gunluk-kasa-${tarih.format('YYYY-MM-DD')}`}
        />
      </div>
    </div>
  )
}
