'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { App, AutoComplete, Button, DatePicker, Space } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import type { ColDef } from 'ag-grid-community'
import dayjs, { type Dayjs } from 'dayjs'
import DataGrid from '@/components/shared/DataGrid'
import { mizanApi, type MuavinRapor, type MuavinSatiri } from '@/lib/mizan-api'
import { muhasebeHesapApi } from '@/lib/muhasebe-hesap-api'
import { MUHASEBE_FIS_TIPLERI } from '@/data/muhasebe-fis-tipleri'

const fmtMoney = (v?: number | null) => {
  const n = Number(v ?? 0)
  if (!n) return ''
  return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const fmtDate = (v?: string | null) => {
  if (!v) return '-'
  const d = new Date(v)
  return isNaN(d.getTime()) ? '-' : d.toLocaleDateString('tr-TR')
}

const fisTipiLabel = (tip?: string | null) => {
  if (!tip) return ''
  const found = MUHASEBE_FIS_TIPLERI.find((t) => t.deger === String(tip))
  return found ? found.ad : tip
}

const bakiyeMetin = (s: MuavinSatiri) => {
  const n = Number(s.bakiye ?? 0)
  if (Math.abs(n) < 0.005) return '0,00'
  return `${n > 0 ? 'B ' : 'A '}${fmtMoney(Math.abs(n))}`
}

interface Props {
  hesapKodu?: string
}

export default function MuavinDefteri({ hesapKodu }: Props) {
  const { message } = App.useApp()
  const [hesaplar, setHesaplar] = useState<{ kod: string; ad: string }[]>([])
  const [kod, setKod] = useState(hesapKodu ?? '')
  const [baslangic, setBaslangic] = useState<Dayjs | null>(dayjs().startOf('month'))
  const [bitis, setBitis] = useState<Dayjs | null>(dayjs())
  const [rapor, setRapor] = useState<MuavinRapor | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    muhasebeHesapApi
      .list()
      .then((list) => setHesaplar(list.map((h) => ({ kod: h.kod, ad: h.ad }))))
      .catch(() => setHesaplar([]))
  }, [])

  useEffect(() => {
    if (hesapKodu) setKod(hesapKodu)
  }, [hesapKodu])

  const load = useCallback(async () => {
    if (!kod.trim()) {
      setRapor(null)
      return
    }
    setLoading(true)
    try {
      setRapor(
        await mizanApi.muavin({
          hesapKodu: kod.trim(),
          baslangic: baslangic ? baslangic.format('YYYY-MM-DD') : undefined,
          bitis: bitis ? bitis.format('YYYY-MM-DD') : undefined,
        }),
      )
    } catch (e) {
      message.error('Muavin yüklenemedi: ' + ((e as Error)?.message ?? String(e)))
      setRapor(null)
    } finally {
      setLoading(false)
    }
  }, [kod, baslangic, bitis, message])

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kod])

  const hesapSecenekleri = useMemo(
    () => hesaplar.map((h) => ({ value: h.kod, label: `${h.kod} - ${h.ad}` })),
    [hesaplar],
  )

  const columnDefs = useMemo<ColDef<MuavinSatiri>[]>(
    () => [
      { headerName: 'Tarih', field: 'tarih', width: 100, valueFormatter: (p) => fmtDate(p.value) },
      {
        headerName: 'Fiş',
        field: 'fisNo',
        width: 130,
        valueFormatter: (p) => (p.value == null ? '' : `${fisTipiLabel(p.data?.fisTipi)} ${String(Number(p.value)).padStart(8, '0')}`),
      },
      { headerName: 'Açıklama', field: 'aciklama', flex: 1, minWidth: 180 },
      { headerName: 'Karşı Taraf', field: 'karsi', width: 220 },
      { headerName: 'Borç', field: 'borc', width: 120, type: 'rightAligned', valueFormatter: (p) => fmtMoney(p.value) },
      { headerName: 'Alacak', field: 'alacak', width: 120, type: 'rightAligned', valueFormatter: (p) => fmtMoney(p.value) },
      { headerName: 'Bakiye', field: 'bakiye', width: 130, type: 'rightAligned', valueFormatter: (p) => bakiyeMetin(p.data as MuavinSatiri) },
    ],
    [],
  )

  return (
    <div className="!flex !flex-col !h-full !gap-2">
      <div className="!flex !items-center !justify-between !gap-2 !flex-wrap">
        <Space wrap>
          <AutoComplete
            size="middle"
            value={kod}
            options={hesapSecenekleri}
            placeholder="Hesap seçin (kod veya adla arayabilirsiniz)"
            style={{ width: 360 }}
            popupMatchSelectWidth={520}
            filterOption={(input: string, option: any) =>
              String(option?.label ?? '')
                .toLocaleLowerCase('tr-TR')
                .includes(input.toLocaleLowerCase('tr-TR'))
            }
            onChange={(v: string) => setKod(v ?? '')}
            onSelect={(v: string) => setKod(v)}
          />
          <DatePicker value={baslangic} onChange={setBaslangic} format="DD.MM.YYYY" placeholder="Başlangıç" />
          <DatePicker value={bitis} onChange={setBitis} format="DD.MM.YYYY" placeholder="Bitiş" />
          <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>Yenile</Button>
        </Space>
        {rapor && (
          <div className="!text-xs !text-gray-600 !flex !gap-4">
            <span><b>{rapor.hesap.kod}</b> {rapor.hesap.ad}</span>
            <span>Borç: <b>{fmtMoney(rapor.toplam.borc)}</b></span>
            <span>Alacak: <b>{fmtMoney(rapor.toplam.alacak)}</b></span>
            <span>Bakiye: <b>{rapor.bakiye >= 0 ? 'B ' : 'A '}{fmtMoney(Math.abs(rapor.bakiye))}</b></span>
          </div>
        )}
      </div>
      <div className="!flex-1 !min-h-0">
        <DataGrid<MuavinSatiri>
          rowData={rapor?.satirlar ?? []}
          columnDefs={columnDefs}
          loading={loading}
          getRowId={(p) => String(p.data.id)}
          exportFileName={`muavin-${kod.trim() || 'hesap'}`}
        />
      </div>
    </div>
  )
}
