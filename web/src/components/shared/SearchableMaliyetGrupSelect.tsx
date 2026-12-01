'use client'

import { useCallback, useEffect, useState } from 'react'
import { Select } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import { maliyetGrupApi, type MaliyetGrup } from '@/lib/maliyet-grup-api'

interface SearchableMaliyetGrupSelectProps {
  value?: string | null
  onChange?: (kod: string, record?: MaliyetGrup) => void
  tur?: string | string[]
  placeholder?: string
  className?: string
  widthClass?: string
  sadeceKod?: boolean
}

export default function SearchableMaliyetGrupSelect({
  value,
  onChange,
  tur,
  placeholder = 'Grup ara...',
  className,
  widthClass = '!w-full',
  sadeceKod = false,
}: SearchableMaliyetGrupSelectProps) {
  const [options, setOptions] = useState<MaliyetGrup[]>([])
  const [loading, setLoading] = useState(false)
  const turKey = Array.isArray(tur) ? tur.join(',') : (tur ?? '')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const list = await maliyetGrupApi.list(turKey ? turKey.split(',') : undefined)
      setOptions(list.filter((g) => g.kullanimda))
    } catch {
      setOptions([])
    } finally {
      setLoading(false)
    }
  }, [turKey])

  useEffect(() => {
    load()
  }, [load])

  return (
    <Select
      showSearch
      allowClear
      size="small"
      loading={loading}
      value={value || undefined}
      placeholder={placeholder}
      suffixIcon={<SearchOutlined style={{ fontSize: 12, color: '#7A7A7A' }} />}
      className={`${className ?? ''} ${widthClass} !text-[11px]`}
      popupMatchSelectWidth={false}
      labelRender={sadeceKod ? ((p: any) => String(p?.value ?? '')) : undefined}
      onOpenChange={(open) => { if (open) load() }}
      options={options.map((g) => ({
        label: `${g.kod} - ${g.ad}`,
        value: g.kod,
      }))}
      filterOption={(input, option) =>
        String((option as { label?: string })?.label ?? '').toLowerCase().includes(input.toLowerCase())
      }
      onChange={(kod: string) => {
        const rec = options.find((g) => g.kod === kod)
        onChange?.(kod, rec)
      }}
    />
  )
}
