'use client'

import { useState, useEffect } from 'react'
import { Select, App } from 'antd'
import { SearchOutlined, PlusOutlined } from '@ant-design/icons'
import { bedenApi, type Beden } from '@/lib/beden-api'

interface SearchableBedenSelectProps {
  value?: number | null
  onChange?: (bedenId: number, record?: Beden) => void
  placeholder?: string
  widthClass?: string
  excludeIds?: number[]
}

export default function SearchableBedenSelect({ value, onChange, placeholder = 'Beden ara...', widthClass = '!w-48', excludeIds = [] }: SearchableBedenSelectProps) {
  const { message } = App.useApp()
  const [options, setOptions] = useState<Beden[]>([])
  const [loading, setLoading] = useState(false)
  const [searchText, setSearchText] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const list = await bedenApi.list()
      setOptions(list.filter((b) => b.kullanimda && !excludeIds.includes(b.id)))
    } catch {
      setOptions([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [excludeIds])

  const handleCreate = async () => {
    const kod = searchText.trim()
    if (!kod) return
    setLoading(true)
    try {
      const created = await bedenApi.create({ kod, sira: 0, kullanimda: true })
      setOptions((prev) => [...prev, created])
      onChange?.(created.id, created)
      setSearchText('')
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Beden oluşturulamadı')
    } finally {
      setLoading(false)
    }
  }

  const canCreate = !!searchText.trim() && !options.some((o) => o.kod.toLowerCase() === searchText.trim().toLowerCase())

  return (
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
      options={options.map((b) => ({
        label: b.kod,
        value: b.id,
      }))}
      onChange={(bedenId: number) => {
        const rec = options.find((b) => b.id === bedenId)
        onChange?.(bedenId, rec)
      }}
      filterOption={(input, option) =>
        (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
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
  )
}
