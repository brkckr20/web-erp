'use client'

import { forwardRef, useMemo, useRef, useState, useImperativeHandle, useCallback, useEffect } from 'react'
import { Button, Popover, Checkbox, App } from 'antd'
import { SettingOutlined, FileExcelOutlined } from '@ant-design/icons'
import { AgGridReact } from 'ag-grid-react'
import { ModuleRegistry, AllCommunityModule } from 'ag-grid-community'
import type { ColDef, GridApi, GridOptions, RowSelectionOptions } from 'ag-grid-community'
import { antGridTheme } from '@/lib/ag-grid-theme'
import { agGridLocaleTR } from '@/lib/ag-grid-locale'
import { exportGridToExcel } from '@/lib/grid-excel-export'
import { useAuth } from '@/context/AuthContext'
import { kolonSecimiApi, type KolonKaydi } from '@/lib/kolon-secimi-api'
import { applyKolonDurumu } from '@/lib/kolon-durumu'
import { parseSayiGirdi } from '@/lib/sayi'

const kolonLayoutKey = (ekranAdi: string, kullaniciId?: number | null) =>
  `kolon_layout_${kullaniciId ?? 'anonim'}_${ekranAdi}`

// Ctrl+A'nın hangi grid'e gideceği: son tıklanan DataGrid'in api'si.
const sonCtrlGridApi: { current: GridApi<any> | null } = { current: null }

function loadLayout(ekranAdi: string, kullaniciId?: number | null): KolonKaydi[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(kolonLayoutKey(ekranAdi, kullaniciId))
    return raw ? (JSON.parse(raw) as KolonKaydi[]) : []
  } catch {
    return []
  }
}

function saveLayout(kayitlar: KolonKaydi[], ekranAdi: string, kullaniciId?: number | null): boolean {
  if (typeof window === 'undefined') return false
  try {
    localStorage.setItem(kolonLayoutKey(ekranAdi, kullaniciId), JSON.stringify(kayitlar))
    return true
  } catch {
    return false
  }
}

ModuleRegistry.registerModules([AllCommunityModule])

export interface DataGridHandle {
  api: GridApi | null
}

interface DataGridProps<T> extends Omit<GridOptions<T>, 'theme' | 'localeText'> {
  columnDefs: ColDef<T>[]
  rowData: T[]
  /** Kolon göster/gizle çarkını göster (varsayılan: true) */
  enableColumnChooser?: boolean
  /** Excel'e aktar butonunu göster (varsayılan: true) */
  enableExcelExport?: boolean
  /** Excel dosya adı (tarih otomatik eklenir, varsayılan: 'liste') */
  exportFileName?: string
  /** Grid dış sarmalayıcı için ekstra class */
  wrapperClassName?: string
  /** Grid yüksekliği (varsayılan: %100) */
  height?: number | string
  /** Kolon tercihlerini (gizli/genişlik/sıra/sıralama) localStorage'da kullanıcı+ekran bazlı saklar. */
  storageKey?: string
  /** Çoklu satır seçimini aç (Ctrl+click ile). Varsayılan: kapalı. */
  enableRowSelection?: boolean
}

function DataGridInner<T>(
  {
    columnDefs,
    rowData,
    enableColumnChooser = true,
    enableExcelExport = true,
    exportFileName = 'liste',
    wrapperClassName,
    height = '100%',
    headerHeight = 32,
    rowHeight = 26,
    defaultColDef,
    storageKey,
    enableRowSelection = false,
    rowSelection,
    suppressCellFocus = true,
    stopEditingWhenCellsLoseFocus = false,
    ...rest
  }: DataGridProps<T>,
  ref: React.Ref<DataGridHandle>,
) {
  const { kullanici } = useAuth()
  const { message } = App.useApp()
  const gridApiRef = useRef<GridApi<T> | null>(null)
  const loadingRef = useRef(false)
  const dbLoadApplied = useRef(false)

  const chooserCols = useMemo(
    () =>
      columnDefs
        .map((c) => ({
          id: (c.colId ?? (c.field as string)) || '',
          label: c.headerName ?? (c.field as string) ?? '',
          hide: (c as any).hide === true,
        }))
        .filter((c) => c.id && c.label),
    [columnDefs],
  )

  // Sayısal hücrelerde Türkçe ondalık ayracı (virgül) kabul et; "7,9" -> 7.9
  const colsWithSayiParser = useMemo(
    () =>
      columnDefs.map((c) =>
        c.cellDataType === 'numeric' && !c.valueParser
          ? { ...c, valueParser: (p: { newValue: unknown }) => parseSayiGirdi(p.newValue) }
          : c,
      ),
    [columnDefs],
  )

  const [hiddenCols, setHiddenCols] = useState<Set<string>>(
    () => new Set(chooserCols.filter((c) => c.hide).map((c) => c.id)),
  )
  const [chooserOpen, setChooserOpen] = useState(false)
  const [exporting, setExporting] = useState(false)

  // defaultColDef her render'da yeni obje olmasın (AG Grid kolon sırasını sıfırlayabiliyor)
  const defaultColDefKey = JSON.stringify(defaultColDef ?? null)
  const mergedDefaultColDef = useMemo(
    () => ({ sortable: true, filter: true, resizable: true, ...defaultColDef }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [defaultColDefKey],
  )

  const resolvedRowSelection = useMemo<RowSelectionOptions<T> | undefined>(() => {
    if (enableRowSelection) {
      return { mode: 'multiRow', checkboxes: false, headerCheckbox: false, enableClickSelection: true }
    }
    if (!rowSelection) return undefined
    if (rowSelection === 'single' || rowSelection === 'multiple') {
      return { mode: rowSelection === 'single' ? 'singleRow' : 'multiRow', checkboxes: false, headerCheckbox: false, enableClickSelection: true }
    }
    return { checkboxes: false, headerCheckbox: false, enableClickSelection: true, ...rowSelection }
  }, [enableRowSelection, rowSelection])

  // Ctrl+A: son tıklanan grid'in satırlarını seç (tarayıcının "sayfadaki her şeyi seç"i yerine).
  useEffect(() => {
    if (!resolvedRowSelection) return
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 'a') return
      const api = gridApiRef.current
      if (!api || api !== sonCtrlGridApi.current || (api as any).isDestroyed?.()) return
      const ae = document.activeElement as HTMLElement | null
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) return
      e.preventDefault()
      api.selectAll('filtered')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [resolvedRowSelection])

  const syncHiddenColsFromGrid = useCallback(() => {
    const api = gridApiRef.current
    if (!api || (api as any).isDestroyed?.()) return
    const states = api.getColumnState()
    if (!states) return
    setHiddenCols(new Set(states.filter((s) => s.hide).map((s) => s.colId)))
  }, [])

  useImperativeHandle(ref, () => ({ get api() { return gridApiRef.current } }), [])

  const applyKolonKayitlari = useCallback((api: GridApi<T>, kayitlar: KolonKaydi[]) => {
    applyKolonDurumu(api, kayitlar)
  }, [])

  const tryLoadFromDb = useCallback((api: GridApi<T>) => {
    if (!storageKey || !kullanici?.id || dbLoadApplied.current) return
    kolonSecimiApi.get(storageKey)
      .then((dbKayitlar) => {
        if (dbKayitlar.length > 0) {
          const lsKayitlar = loadLayout(storageKey)
          if (lsKayitlar.length === 0) {
            applyKolonKayitlari(api, dbKayitlar)
          }
        }
        dbLoadApplied.current = true
        syncHiddenColsFromGrid()
      })
      .catch(() => { dbLoadApplied.current = true; syncHiddenColsFromGrid() })
  }, [storageKey, kullanici?.id, applyKolonKayitlari, syncHiddenColsFromGrid])

  const handleExcelExport = async () => {
    if (!gridApiRef.current) return
    setExporting(true)
    try {
      await exportGridToExcel(gridApiRef.current, exportFileName)
    } finally {
      setExporting(false)
    }
  }

  // localStorage'dan kayıtlı kolon tercihlerini oku ve uygula
  const applySavedLayout = useCallback(
    (api: GridApi<T>) => {
      if (!storageKey) return
      loadingRef.current = true
      try {
        const kayitlar = loadLayout(storageKey)
        if (kayitlar.length === 0) return
        applyKolonDurumu(api, kayitlar)
      } finally {
        loadingRef.current = false
      }
    },
    [storageKey],
  )

  // Mevcut kolon durumunu toplayıp localStorage + DB'ye kaydet
  const doSave = useCallback((): boolean => {
    const api = gridApiRef.current
    if (!api || !storageKey || loadingRef.current || (api as any).isDestroyed?.()) return false
    const states = api.getColumnState()
    if (!states) return false
    const kolonlar: KolonKaydi[] = states
      .map((cs) => ({
        kolonAdi: (cs.colId ?? (cs as any).field) as string | undefined,
        gizli: !!cs.hide,
        genislik: typeof cs.width === 'number' ? Math.round(cs.width) : null,
        sira: 0,
        siralamaYon: cs.sort ?? null,
      }))
      .filter((k) => !!k.kolonAdi)
      .map((k, idx) => ({ ...k, kolonAdi: k.kolonAdi as string, sira: idx }))
    if (kolonlar.length === 0) return false
    if (!saveLayout(kolonlar, storageKey)) return false
    if (kullanici?.id) {
      kolonSecimiApi.save(storageKey, kolonlar)
        .catch(() => message.error('Kolon durumu sunucuya kaydedilemedi'))
    }
    return true
  }, [storageKey, kullanici?.id, message])

  const toggleCol = (id: string, visible: boolean) => {
    setHiddenCols((prev) => {
      const next = new Set(prev)
      if (visible) next.delete(id)
      else next.add(id)
      return next
    })
    gridApiRef.current?.setColumnsVisible([id], visible)
  }

  const columnChooserContent = (
    <div className="!flex !flex-col !gap-1 !max-h-80 !overflow-auto !min-w-40">
      {chooserCols.map((c) => (
        <Checkbox
          key={c.id}
          checked={!hiddenCols.has(c.id)}
          onChange={(e) => toggleCol(c.id, e.target.checked)}
          className="!text-[12px]"
        >
          {c.label}
        </Checkbox>
      ))}
      <Button
        type="primary"
        size="small"
        className="!mt-2 !text-[12px]"
        onClick={() => {
          if (doSave()) message.success('Kolon durumu kaydedildi')
          else message.error('Kolon durumu kaydedilemedi')
          setChooserOpen(false)
        }}
      >
        Kaydet
      </Button>
    </div>
  )

  return (
    <div className={`!flex !flex-col !w-full ${wrapperClassName ?? ''}`} style={{ height }}>
      {(enableColumnChooser || enableExcelExport) && (
        <div className="!flex !justify-end !items-center !gap-1 !flex-shrink-0">
          {enableExcelExport && (
            <Button
              size="small"
              type="text"
              icon={<FileExcelOutlined />}
              loading={exporting}
              onClick={handleExcelExport}
              className="!h-[28px] !text-[12px] !text-[#217346]"
              title="Filtrelenmiş satırları Excel'e aktar"
            >
              Excel
            </Button>
          )}
          {enableColumnChooser && (
            <Popover
              content={columnChooserContent}
              title={<span className="!text-[12px] !font-semibold">Sütunlar</span>}
              trigger="click"
              placement="bottomRight"
              open={chooserOpen}
              onOpenChange={setChooserOpen}
            >
              <Button
                size="small"
                type="text"
                icon={<SettingOutlined />}
                className="!h-[28px] !w-[28px] !text-[#6b7280]"
                title="Sütunları göster/gizle"
              />
            </Popover>
          )}
        </div>
      )}
      <div
        className="!flex-1 !min-h-0"
        onMouseDownCapture={() => { sonCtrlGridApi.current = gridApiRef.current }}
      >
        <AgGridReact<T>
          {...rest}
          theme={antGridTheme}
          localeText={agGridLocaleTR}
          columnDefs={colsWithSayiParser}
          rowData={rowData}
          headerHeight={headerHeight}
          rowHeight={rowHeight}
          onGridReady={(e) => {
            gridApiRef.current = e.api
            applySavedLayout(e.api)
            syncHiddenColsFromGrid()
            tryLoadFromDb(e.api)
            // AG Grid ilk veri işleminde sıralamayı sıfırlayabildiği için tekrar uygula
            e.api.addEventListener('firstDataRendered', () => applySavedLayout(e.api))
            rest.onGridReady?.(e)
          }}
          defaultColDef={mergedDefaultColDef}
          rowSelection={resolvedRowSelection}
          suppressCellFocus={suppressCellFocus}
          stopEditingWhenCellsLoseFocus={stopEditingWhenCellsLoseFocus}
        />
      </div>
    </div>
  )
}

// forwardRef + generic bileşen
const DataGrid = forwardRef(DataGridInner) as <T>(
  props: DataGridProps<T> & { ref?: React.Ref<DataGridHandle> },
) => ReturnType<typeof DataGridInner>

export default DataGrid
