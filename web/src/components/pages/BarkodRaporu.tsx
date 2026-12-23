'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { App } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import type { ColDef } from 'ag-grid-community'
import DataGrid from '@/components/shared/DataGrid'
import { barkodRaporuApi, type BarkodRaporuSatir } from '@/lib/barkod-raporu-api'

const adetFmt = (v: unknown) =>
  Number(v ?? 0).toLocaleString('tr-TR', { maximumFractionDigits: 4 })

export default function BarkodRaporu() {
  const [satirlar, setSatirlar] = useState<BarkodRaporuSatir[]>([])
  const [yukleniyor, setYukleniyor] = useState(false)
  const { message } = App.useApp()

  const load = useCallback(async () => {
    await Promise.resolve()
    setYukleniyor(true)
    try {
      setSatirlar(await barkodRaporuApi.list())
    } catch (err: unknown) {
      message.error('Veriler yüklenemedi: ' + (err instanceof Error ? err.message : String(err)))
    } finally {
      setYukleniyor(false)
    }
  }, [message])

  useEffect(() => {
    const zamanlayici = window.setTimeout(() => void load(), 0)
    return () => window.clearTimeout(zamanlayici)
  }, [load])

  const columns = useMemo<ColDef<BarkodRaporuSatir>[]>(
    () => [
      { headerName: 'Sipariş No', field: 'siparisNo', width: 120, resizable: true },
      { headerName: 'Model Adı', field: 'modelAd', width: 200, flex: 1, minWidth: 160, resizable: true },
      { headerName: 'Sticker-1', field: 'sticker1', width: 110, resizable: true },
      { headerName: 'Sticker-2', field: 'sticker2', width: 110, resizable: true },
      { headerName: 'Sticker-3', field: 'sticker3', width: 110, resizable: true },
      { headerName: 'Sticker-4', field: 'sticker4', width: 110, resizable: true },
      { headerName: 'Sticker-5', field: 'sticker5', width: 110, resizable: true },
      { headerName: 'Sticker-6', field: 'sticker6', width: 110, resizable: true },
      { headerName: 'Sticker-7', field: 'sticker7', width: 110, resizable: true },
      { headerName: 'Sticker-8', field: 'sticker8', width: 110, resizable: true },
      { headerName: 'Sticker-9', field: 'sticker9', width: 110, resizable: true },
      { headerName: 'Sticker-10', field: 'sticker10', width: 110, resizable: true },
      { headerName: 'Renk Beden Açıklama', field: 'renkBedenAciklama', width: 180, flex: 1, minWidth: 150, resizable: true },
      { headerName: 'Varyant-1 Kod', field: 'varyant1Kod', width: 130, resizable: true },
      { headerName: 'Varyant-1 Ad', field: 'varyant1Ad', width: 180, resizable: true },
      { headerName: 'Beden', field: 'beden', width: 80, resizable: true },
      { headerName: 'Renk Beden Barkod', field: 'barkod', width: 160, resizable: true },
      {
        headerName: 'Adet',
        field: 'adet',
        width: 90,
        type: 'rightAligned',
        resizable: true,
        valueFormatter: (p) => adetFmt(p.value),
      },
    ],
    [],
  )

  return (
    <div className="!p-3 !flex !flex-col !h-full">
      <div className="!flex !items-center !justify-between !mb-3">
        <div className="!text-[10px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider">
          Barkod Raporu
        </div>
        <button
          type="button"
          onClick={load}
          className="!text-[12px] !h-7 !px-2 !border !border-gray-300 !rounded !bg-white hover:!bg-gray-50 !flex !items-center !gap-1"
        >
          <ReloadOutlined /> Yenile
        </button>
      </div>

      <div className="!flex-1 !min-h-0" style={{ minHeight: 300 }}>
        <div className="!bg-white !rounded-sm !h-full !flex !flex-col">
          <div className="!flex-1 !min-h-0" style={{ minHeight: 250 }}>
            <DataGrid
              loading={yukleniyor}
              rowData={satirlar}
              columnDefs={columns}
              domLayout="normal"
              storageKey="barkod-raporu"
              exportFileName="barkod-raporu"
              getRowStyle={(p) =>
                (p.node?.rowIndex ?? 0) % 2 === 1 ? { background: '#f6f8fa' } : undefined
              }
            />
          </div>
          <div className="!border-t !border-gray-200 !px-3 !py-2 !flex !items-center !justify-end !bg-[#fafafa] !flex-shrink-0">
            <span className="!text-[11px] !text-[#9ca3af] !tabular-nums">Toplam {satirlar.length} kayıt</span>
          </div>
        </div>
      </div>
    </div>
  )
}
