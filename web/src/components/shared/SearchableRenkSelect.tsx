'use client'

import { useState, useEffect } from 'react'
import { Select } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import { renkApi, type Renk } from '@/lib/renk-api'

const renkListCache = new Map<number, Renk[]>()
const renkListInflight = new Map<number, Promise<Renk[]>>()

const renkCacheKey = (tip?: number) => (tip ?? -1)

export function invalidateRenkCache(tip?: number) {
  if (tip == null) {
    renkListCache.clear()
    return
  }
  renkListCache.delete(renkCacheKey(tip))
  renkListCache.delete(-1)
}

export async function fetchRenkList(tip?: number, force = false): Promise<Renk[]> {
  const key = renkCacheKey(tip)
  if (!force) {
    const cached = renkListCache.get(key)
    if (cached) return cached
  }
  let pending = renkListInflight.get(key)
  if (!pending || force) {
    pending = renkApi
      .list(tip)
      .then((list) => {
        renkListCache.set(key, list)
        return list
      })
      .finally(() => {
        renkListInflight.delete(key)
      })
    renkListInflight.set(key, pending)
  }
  return pending
}

interface SearchableRenkSelectProps {
  value?: number | null
  onChange?: (id: number | null, record?: Renk) => void
  tip?: number
  placeholder?: string
  className?: string
  widthClass?: string
  adGoster?: boolean
}

export default function SearchableRenkSelect({
  value,
  onChange,
  tip,
  placeholder = 'Renk ara...',
  className,
  widthClass = '!w-48',
  adGoster = true,
}: SearchableRenkSelectProps) {
  const [options, setOptions] = useState<Renk[]>(() => renkListCache.get(renkCacheKey(tip)) ?? [])
  const [loading, setLoading] = useState(() => !renkListCache.has(renkCacheKey(tip)))
  const [selectedAd, setSelectedAd] = useState<string>('')

  const load = async (force = false) => {
    const key = renkCacheKey(tip)
    const cached = !force ? renkListCache.get(key) : undefined
    if (cached) {
      setOptions(cached)
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      setOptions(await fetchRenkList(tip, force))
    } catch {
      setOptions([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [tip])

  useEffect(() => {
    const handler = (e: Event) => {
      const changedTip = (e as CustomEvent<{ tip?: number }>).detail?.tip
      if (changedTip != null && tip != null && changedTip !== tip) return
      load(true)
    }
    window.addEventListener('erp:renk-changed', handler as EventListener)
    return () => window.removeEventListener('erp:renk-changed', handler as EventListener)
  }, [tip])

  useEffect(() => {
    if (value) {
      const rec = options.find((d) => d.id === value)
      setSelectedAd(rec?.ad ?? '')
    } else {
      setSelectedAd('')
    }
  }, [value, options])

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
        options={options.map((d) => ({
          label: d.kod,
          value: d.id,
          searchText: `${d.kod} - ${d.ad}`,
        }))}
        optionRender={(option: any) => (
          <span className="!text-[11px]">{option.data?.searchText ?? option.data?.label}</span>
        )}
        onChange={(id: number) => {
          const rec = options.find((d) => d.id === id)
          setSelectedAd(rec?.ad ?? '')
          onChange?.(id, rec)
        }}
        filterOption={(input, option) =>
          ((option as { searchText?: string })?.searchText ?? '').toLowerCase().includes(input.toLowerCase())
        }
      />
      {adGoster && (
        <span className="!text-[11px] !text-[#333] !whitespace-nowrap !overflow-visible" title={selectedAd}>
          {selectedAd}
        </span>
      )}
    </div>
  )
}