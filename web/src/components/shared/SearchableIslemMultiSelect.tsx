'use client'

import { useState, useEffect } from 'react'
import { Select } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import { islemApi, type IslemKarti } from '@/lib/islem-api'

interface SearchableIslemMultiSelectProps {
  value?: string[]
  onChange?: (kodlar: string[], records?: IslemKarti[]) => void
  placeholder?: string
  className?: string
  widthClass?: string
  size?: 'small' | 'middle' | 'large'
  tip?: number
}

// İşlem Kartları'ndan çoklu seçim (değer = işlem kodları).
export default function SearchableIslemMultiSelect({
  value = [],
  onChange,
  placeholder = 'İşlem ara...',
  className,
  widthClass = '!w-full',
  size = 'small',
  tip,
}: SearchableIslemMultiSelectProps) {
  const [options, setOptions] = useState<IslemKarti[]>([])
  const [loading, setLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const list = await islemApi.list(tip ?? undefined)
      const unique = list.filter((d, i, arr) => arr.findIndex((x) => x.kod === d.kod) === i)
      setOptions(unique.filter((d) => d.aktif))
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
      mode="multiple"
      showSearch
      allowClear
      size={size}
      loading={loading}
      value={value}
      placeholder={placeholder}
      maxTagCount="responsive"
      suffixIcon={<SearchOutlined style={{ fontSize: 12, color: '#7A7A7A' }} />}
      className={`${widthClass} !text-[11px] ${className ?? ''}`}
      onOpenChange={(open) => { if (open) load() }}
      options={options.map((d) => ({
        label: `${d.kod} - ${d.ad}`,
        value: d.kod,
        searchText: `${d.kod} - ${d.ad}`,
      }))}
      optionRender={(option) => (
        <span className="!text-[11px]">{(option.data as { searchText?: string })?.searchText ?? option.label}</span>
      )}
      onChange={(kodlar: string[]) => {
        const secili = kodlar
          .map((kod) => options.find((d) => d.kod === kod))
          .filter((d): d is IslemKarti => Boolean(d))
        onChange?.(kodlar, secili)
      }}
      filterOption={(input, option) =>
        ((option as { searchText?: string })?.searchText ?? '').toLowerCase().includes(input.toLowerCase())
      }
    />
  )
}
