'use client'

import { useState, useEffect } from 'react'
import { Select, App } from 'antd'
import { SearchOutlined, PlusOutlined } from '@ant-design/icons'
import { baskiDesenApi, type BaskiDesen } from '@/lib/baski-desen-api'

interface Props {
  value?: number | null
  onChange?: (id: number | null, record?: BaskiDesen) => void
  placeholder?: string
  className?: string
  widthClass?: string
  adGoster?: boolean
}

export default function SearchableBaskiDesenSelect({
  value,
  onChange,
  placeholder = 'Desen ara...',
  className,
  widthClass = '!w-48',
  adGoster = true,
}: Props) {
  const { message } = App.useApp()
  const [options, setOptions] = useState<BaskiDesen[]>([])
  const [loading, setLoading] = useState(false)
  const [searchText, setSearchText] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const list = await baskiDesenApi.list()
      setOptions(list.filter((d) => d.kullanimda))
    } catch {
      setOptions([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleCreate = async () => {
    const kod = searchText.trim()
    if (!kod) return
    setLoading(true)
    try {
      const created = await baskiDesenApi.create({ kod, ad: kod, kullanimda: true })
      setOptions((prev) => [...prev, created])
      onChange?.(created.id, created)
      setSearchText('')
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Desen oluşturulamadı')
    } finally {
      setLoading(false)
    }
  }

  const canCreate = searchText.trim() && !options.some((o) => o.kod.toLowerCase() === searchText.trim().toLowerCase())
  const selected = options.find((d) => d.id === value)

  return (
    <div className={`!flex !items-center !gap-2 ${className ?? ''}`}>
      <Select
        showSearch
        allowClear
        size="small"
        loading={loading}
        value={value ?? undefined}
        placeholder={placeholder}
        suffixIcon={<SearchOutlined style={{ fontSize: 12, color: '#7A7A7A' }} />}
        className={`${widthClass} !text-[11px]`}
        onOpenChange={(open) => { if (open) load() }}
        onSearch={(v) => setSearchText(v)}
        options={options.map((d) => ({ label: d.kod, value: d.id, searchText: `${d.kod} - ${d.ad}` }))}
        optionRender={(option: any) => <span className="!text-[11px]">{option.data?.searchText ?? option.data?.label}</span>}
        onChange={(id: number | undefined) => {
          const rec = options.find((d) => d.id === id)
          onChange?.(id ?? null, rec)
        }}
        filterOption={(input, option) =>
          ((option as { searchText?: string })?.searchText ?? '').toLowerCase().includes(input.toLowerCase())
        }
        popupRender={(menu) => (
          <div>
            {menu}
            {canCreate && (
              <div
                className="!flex !items-center !gap-2 !px-3 !py-1.5 !cursor-pointer !text-[11px] !text-[#FF9933] hover:!bg-gray-50 !border-t !border-gray-100"
                onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
                onClick={() => handleCreate()}
              >
                <PlusOutlined style={{ fontSize: 11 }} />
                <span>"{searchText.trim()}" Ekle</span>
              </div>
            )}
          </div>
        )}
      />
      {adGoster && (
        <span className="!text-[11px] !text-[#333] !whitespace-nowrap !overflow-visible" title={selected?.ad ?? ''}>
          {selected?.ad ?? ''}
        </span>
      )}
    </div>
  )
}
