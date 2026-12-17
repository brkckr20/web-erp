'use client'

import { useState, useEffect } from 'react'
import { Select } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import { suslemeApi, type Susleme } from '@/lib/susleme-api'

interface SearchableSuslemeSelectProps {
  value?: number | null
  onChange?: (id: number | null, record?: Susleme) => void
  placeholder?: string
  className?: string
  widthClass?: string
  size?: 'small' | 'middle' | 'large'
}

// Süsleme Kartları'ndan aranabilir süsleme seçimi (değer = süsleme id).
export default function SearchableSuslemeSelect({
  value,
  onChange,
  placeholder = 'Süsleme ara...',
  className,
  widthClass = '!w-full',
  size = 'small',
}: SearchableSuslemeSelectProps) {
  const [options, setOptions] = useState<Susleme[]>([])
  const [loading, setLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      setOptions(await suslemeApi.list())
    } catch {
      setOptions([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <Select
      showSearch
      allowClear
      size={size}
      loading={loading}
      value={value ?? undefined}
      placeholder={placeholder}
      suffixIcon={<SearchOutlined style={{ fontSize: 12, color: '#7A7A7A' }} />}
      className={`${widthClass} !text-[11px] ${className ?? ''}`}
      onOpenChange={(open) => { if (open) load() }}
      options={options.map((s) => ({
        label: `${s.kod} - ${s.ad}`,
        value: s.id,
        searchText: `${s.kod} - ${s.ad}`,
      }))}
      optionRender={(option) => (
        <span className="!text-[11px]">{(option.data as { searchText?: string })?.searchText ?? option.label}</span>
      )}
      onChange={(id: number) => {
        onChange?.(id ?? null, options.find((s) => s.id === id))
      }}
      filterOption={(input, option) =>
        ((option as { searchText?: string })?.searchText ?? '').toLowerCase().includes(input.toLowerCase())
      }
    />
  )
}
