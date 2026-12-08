'use client'

import { useState, useEffect, useCallback } from 'react'
import { Input, InputNumber, Switch, App, Spin, DatePicker, Select } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import CardToolbar, { createToolbarButtons } from '@/components/shared/CardToolbar'
import SearchableCariSelect from '@/components/shared/SearchableCariSelect'
import { baskiDesenApi } from '@/lib/baski-desen-api'
import { useKirli } from '@/lib/kirli'

interface BaskiDesenFormData {
  kod: string
  ad: string
  aciklama: string
  renk: string
  cariKodu: string
  talepTarihi: string | null
  okeyTarihi: string | null
  fiyat: number | null
  dovizCinsi: string
  kullanimda: boolean
}

const emptyData: BaskiDesenFormData = {
  kod: '',
  ad: '',
  aciklama: '',
  renk: '',
  cariKodu: '',
  talepTarihi: null,
  okeyTarihi: null,
  fiyat: null,
  dovizCinsi: '',
  kullanimda: true,
}

interface BaskiDesenKartiProps {
  isNew?: boolean
  kod?: string
  onKirliChange?: (kirli: boolean) => void
}

export default function BaskiDesenKarti({ isNew, kod, onKirliChange }: BaskiDesenKartiProps) {
  const { message, modal } = App.useApp()
  const [form, setForm] = useState<BaskiDesenFormData>(emptyData)
  const [id, setId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const { kirli, temizle } = useKirli([form])
  useEffect(() => { onKirliChange?.(kirli) }, [kirli, onKirliChange])

  useEffect(() => {
    if (kod && !isNew) {
      loadByKod(kod)
    } else {
      setForm(emptyData)
      setId(null)
    }
  }, [kod, isNew])

  const loadByKod = useCallback(async (kod: string) => {
    setLoading(true)
    try {
      const list = await baskiDesenApi.list()
      const found = list.find((d) => d.kod === kod)
      if (!found) {
        message.warning('Desen bulunamadı')
        return
      }
      setId(found.id)
      setForm({
        kod: found.kod,
        ad: found.ad,
        aciklama: found.aciklama ?? '',
        renk: found.renk ?? '',
        cariKodu: found.cariKodu ?? '',
        talepTarihi: found.talepTarihi ? found.talepTarihi.slice(0, 10) : null,
        okeyTarihi: found.okeyTarihi ? found.okeyTarihi.slice(0, 10) : null,
        fiyat: found.fiyat === null || found.fiyat === undefined ? null : Number(found.fiyat),
        dovizCinsi: found.dovizCinsi ?? '',
        kullanimda: found.kullanimda,
      })
    } catch {
      message.warning('Desen yüklenemedi')
    } finally {
      setLoading(false)
      temizle()
    }
  }, [])

  const set = <K extends keyof BaskiDesenFormData>(key: K, value: BaskiDesenFormData[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleKodAra = () => {
    if (!form.kod.trim()) return
    loadByKod(form.kod.trim())
  }

  const handleKodKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleKodAra()
  }

  const handleYeni = () => {
    setId(null)
    setForm(emptyData)
    temizle()
  }

  const handleKaydet = async () => {
    if (!form.kod.trim()) {
      message.warning('Desen kodu zorunludur')
      return
    }
    if (!form.ad.trim()) {
      message.warning('Desen adı zorunludur')
      return
    }
    setSaving(true)
    const payload = {
      kod: form.kod,
      ad: form.ad,
      aciklama: form.aciklama || undefined,
      renk: form.renk || undefined,
      cariKodu: form.cariKodu || undefined,
      talepTarihi: form.talepTarihi || undefined,
      okeyTarihi: form.okeyTarihi || undefined,
      fiyat: form.fiyat ?? undefined,
      dovizCinsi: form.dovizCinsi || undefined,
      kullanimda: form.kullanimda,
    }
    try {
      if (id) {
        await baskiDesenApi.update(id, payload)
        message.success('Desen güncellendi')
      } else {
        const created = await baskiDesenApi.create(payload)
        setId(created.id)
        message.success('Desen oluşturuldu')
      }
    } catch (e: any) {
      if (e?.message) {
        try {
          const parsed = JSON.parse(e.message)
          message.error(parsed.message || 'Kayıt sırasında hata oluştu')
        } catch {
          message.error(e.message)
        }
      } else {
        message.error('Kayıt sırasında hata oluştu')
      }
    } finally {
      setSaving(false)
      temizle()
    }
  }

  const handlePrevious = async () => {
    try {
      const list = await baskiDesenApi.list()
      const idx = list.findIndex((d) => d.kod === form.kod)
      if (idx <= 0) {
        message.info('İlk kayıttasınız')
        return
      }
      await loadByKod(list[idx - 1].kod)
    } catch {
      message.warning('Önceki kayıt yüklenemedi')
    }
  }

  const handleNext = async () => {
    try {
      const list = await baskiDesenApi.list()
      const idx = list.findIndex((d) => d.kod === form.kod)
      if (idx < 0 || idx >= list.length - 1) {
        message.info('Son kayıttasınız')
        return
      }
      await loadByKod(list[idx + 1].kod)
    } catch {
      message.warning('Sonraki kayıt yüklenemedi')
    }
  }

  const handleSil = () => {
    if (!id) return
    modal.confirm({
      title: 'Desen Sil',
      content: 'Bu deseni silmek istediğinize emin misiniz?',
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        setSaving(true)
        try {
          await baskiDesenApi.remove(id)
          message.success('Desen silindi')
          handleYeni()
        } catch {
          message.error('Silme sırasında hata oluştu')
        } finally {
          setSaving(false)
        }
      },
    })
  }

  const toolbarButtons = createToolbarButtons({
    onNew: handleYeni,
    onSave: handleKaydet,
    onPrevious: handlePrevious,
    onNext: handleNext,
    onDelete: handleSil,
  }, {
    save: { accent: kirli },
  })

  return (
    <div className="!h-full !flex !flex-col">
      <div className="!bg-white !border !border-gray-200 !rounded-sm !flex-1 !flex !flex-col !overflow-hidden">
        <CardToolbar buttons={toolbarButtons} />
        <Spin spinning={loading}>
          <div className="!flex !flex-col !px-3 !py-2 !border-b !border-gray-200 !flex-shrink-0">
            <div className="!flex !items-center !gap-4">
              <div className="!flex !items-center !gap-1.5">
                <label className="!text-[11px] !font-semibold !text-[#333] !uppercase !w-16">Kodu</label>
                <Input
                  size="small"
                  suffix={
                    <SearchOutlined
                      style={{ fontSize: 12, color: '#7A7A7A', cursor: 'pointer' }}
                      onClick={handleKodAra}
                    />
                  }
                  value={form.kod}
                  onChange={(e) => set('kod', e.target.value)}
                  onKeyDown={handleKodKeyDown}
                  className="!w-32 !text-[11px]"
                />
              </div>
            </div>
            <div className="!flex !items-center !gap-4 !mt-1.5">
              <div className="!flex !items-center !gap-1.5">
                <label className="!text-[11px] !font-semibold !text-[#333] !uppercase !w-16">Adı</label>
                <Input size="small" value={form.ad} onChange={(e) => set('ad', e.target.value)} className="!w-[240px] !text-[11px]" />
              </div>
              <Switch checked={form.kullanimda} onChange={(checked) => set('kullanimda', checked)} />
              <span className="!text-[11px]">Kullanımda</span>
            </div>
          </div>

          <div className="!overflow-y-auto !overflow-x-hidden !flex-1 !p-3">
            <div className="!w-full max-w-[900px]">
              <div className="!border !border-gray-200 !rounded-sm !p-3">
                <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-3">Desen Detay</div>
                <div className="!space-y-2.5 !max-w-[520px]">
                  <FormField label="Açıklama">
                    <Input size="small" value={form.aciklama} onChange={(e) => set('aciklama', e.target.value)} className="!w-full !text-[11px]" />
                  </FormField>
                  <FormField label="Renk">
                    <Input size="small" value={form.renk} onChange={(e) => set('renk', e.target.value)} className="!w-full !text-[11px]" />
                  </FormField>
                  <FormField label="Cari">
                    <SearchableCariSelect value={form.cariKodu || undefined} onChange={(kod) => set('cariKodu', kod)} widthClass="!w-40" />
                  </FormField>
                  <FormField label="Talep Tarihi">
                    <DatePicker
                      size="small"
                      format="DD.MM.YYYY"
                      value={form.talepTarihi ? dayjs(form.talepTarihi) : null}
                      onChange={(d) => set('talepTarihi', d ? d.format('YYYY-MM-DD') : null)}
                      className="!w-36"
                    />
                  </FormField>
                  <FormField label="Okey Tarihi">
                    <DatePicker
                      size="small"
                      format="DD.MM.YYYY"
                      value={form.okeyTarihi ? dayjs(form.okeyTarihi) : null}
                      onChange={(d) => set('okeyTarihi', d ? d.format('YYYY-MM-DD') : null)}
                      className="!w-36"
                    />
                  </FormField>
                  <FormField label="Fiyat">
                    <InputNumber
                      size="small"
                      min={0}
                      controls={false}
                      value={form.fiyat ?? undefined}
                      onChange={(v) => set('fiyat', v === null ? null : Number(v))}
                      className="!w-36 !text-[11px]"
                    />
                  </FormField>
                  <FormField label="Döviz">
                    <Select
                      size="small"
                      allowClear
                      value={form.dovizCinsi || undefined}
                      onChange={(v) => set('dovizCinsi', v || '')}
                      className="!w-32 !text-[11px]"
                      options={[
                        { label: 'TRY', value: 'TRY' },
                        { label: 'USD', value: 'USD' },
                        { label: 'EUR', value: 'EUR' },
                        { label: 'GBP', value: 'GBP' },
                      ]}
                    />
                  </FormField>
                </div>
              </div>
              <div className="!mt-2 !text-[10px] !text-[#9ca3af]">
                Bu desen kodu, Sipariş Kartı&apos;nda kumaş grubu tipi &quot;Desen&quot; seçildiğinde kullanılır.
              </div>
            </div>
          </div>
        </Spin>
      </div>
    </div>
  )
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="!flex !items-center !gap-2">
      <label className="!text-[10px] !font-semibold !uppercase !w-28 !text-right !shrink-0 !text-[#333]">
        {label}
      </label>
      {children}
    </div>
  )
}
