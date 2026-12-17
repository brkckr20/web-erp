'use client'

import { useState, useEffect, useCallback } from 'react'
import { Input, InputNumber, Switch, Select, App, Spin } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import CardToolbar, { createToolbarButtons } from '@/components/shared/CardToolbar'
import SearchableCariSelect from '@/components/shared/SearchableCariSelect'
import SearchableMaliyetGrupSelect from '@/components/shared/SearchableMaliyetGrupSelect'
import { suslemeApi, type Susleme } from '@/lib/susleme-api'
import { useKirli } from '@/lib/kirli'

export interface SuslemeFormData {
  kod: string
  ad: string
  musteriCariId: number | null
  musteriCariKod: string
  musteriCariAd: string
  maliyetGrupKodu: string
  vurusSayisi4mm: number | null
  vurusSayisi: number | null
  hedefVurusSayisi: number | null
  birimFiyat: number | null
  dovizCinsi: string
  kesimFiyat: number | null
  aplika1: string
  aplika2: string
  aplika3: string
  aplika4: string
  aplika5: string
  aplika6: string
  aplika7: string
  aplika8: string
  aplika9: string
  aplika10: string
  aciklama: string
  kullanimda: boolean
}

const emptyData: SuslemeFormData = {
  kod: '',
  ad: '',
  musteriCariId: null,
  musteriCariKod: '',
  musteriCariAd: '',
  maliyetGrupKodu: '',
  vurusSayisi4mm: null,
  vurusSayisi: null,
  hedefVurusSayisi: null,
  birimFiyat: null,
  dovizCinsi: 'TRY',
  kesimFiyat: null,
  aplika1: '',
  aplika2: '',
  aplika3: '',
  aplika4: '',
  aplika5: '',
  aplika6: '',
  aplika7: '',
  aplika8: '',
  aplika9: '',
  aplika10: '',
  aciklama: '',
  kullanimda: true,
}

interface SuslemeKartiProps {
  isNew?: boolean
  id?: number
  onKirliChange?: (kirli: boolean) => void
}

const sayiFormatter = (v: number | string | undefined) =>
  v === undefined || v === null || v === '' ? '' : `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')

const sayiParser = (v: string | undefined) => Number((v ?? '').replace(/\./g, ''))

const dovizOptions = [
  { value: 'TRY', label: 'TRY' },
  { value: 'USD', label: 'USD' },
  { value: 'EUR', label: 'EUR' },
  { value: 'GBP', label: 'GBP' },
]

export default function SuslemeKarti({ isNew, id, onKirliChange }: SuslemeKartiProps) {
  const { message, modal } = App.useApp()
  const [form, setForm] = useState<SuslemeFormData>(emptyData)
  const [kayitId, setKayitId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const { kirli, temizle } = useKirli([form])
  useEffect(() => { onKirliChange?.(kirli) }, [kirli, onKirliChange])

  const set = <K extends keyof SuslemeFormData>(key: K, value: SuslemeFormData[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const loadById = useCallback(async (kayitId: number) => {
    setLoading(true)
    try {
      const data: Susleme = await suslemeApi.get(kayitId)
      setKayitId(data.id)
      setForm({
        kod: data.kod,
        ad: data.ad,
        musteriCariId: data.musteriCariId,
        musteriCariKod: data.musteriCari?.kod ?? '',
        musteriCariAd: data.musteriCari?.ad ?? '',
        maliyetGrupKodu: data.maliyetGrupKodu ?? '',
        vurusSayisi4mm: data.vurusSayisi4mm,
        vurusSayisi: data.vurusSayisi,
        hedefVurusSayisi: data.hedefVurusSayisi,
        birimFiyat: data.birimFiyat,
        dovizCinsi: data.dovizCinsi ?? 'TRY',
        kesimFiyat: data.kesimFiyat,
        aplika1: data.aplika1 ?? '',
        aplika2: data.aplika2 ?? '',
        aplika3: data.aplika3 ?? '',
        aplika4: data.aplika4 ?? '',
        aplika5: data.aplika5 ?? '',
        aplika6: data.aplika6 ?? '',
        aplika7: data.aplika7 ?? '',
        aplika8: data.aplika8 ?? '',
        aplika9: data.aplika9 ?? '',
        aplika10: data.aplika10 ?? '',
        aciklama: data.aciklama ?? '',
        kullanimda: data.kullanimda,
      })
    } catch {
      message.warning('Kayıt bulunamadı')
    } finally {
      setLoading(false)
      temizle()
    }
  }, [])

  useEffect(() => {
    if (id && !isNew) loadById(id)
    else {
      setKayitId(null)
      setForm(emptyData)
      temizle()
    }
  }, [id, isNew])

  const handleYeni = () => {
    setKayitId(null)
    setForm(emptyData)
    temizle()
  }

  const handleKaydet = async () => {
    if (!form.kod.trim()) {
      message.warning('Süsleme kodu zorunludur')
      return
    }
    if (!form.ad.trim()) {
      message.warning('Süsleme adı zorunludur')
      return
    }
    setSaving(true)
    try {
      const { musteriCariKod, musteriCariAd, ...rest } = form
      const payload = {
        ...rest,
        kod: form.kod.trim(),
        ad: form.ad.trim(),
        aplika1: form.aplika1 || null,
        aplika2: form.aplika2 || null,
        aplika3: form.aplika3 || null,
        aplika4: form.aplika4 || null,
        aplika5: form.aplika5 || null,
        aplika6: form.aplika6 || null,
        aplika7: form.aplika7 || null,
        aplika8: form.aplika8 || null,
        aplika9: form.aplika9 || null,
        aplika10: form.aplika10 || null,
        aciklama: form.aciklama || null,
        dovizCinsi: form.dovizCinsi || null,
        maliyetGrupKodu: form.maliyetGrupKodu || null,
      }
      if (kayitId) {
        await suslemeApi.update(kayitId, payload)
        message.success('Süsleme güncellendi')
      } else {
        const created = await suslemeApi.create(payload)
        setKayitId(created.id)
        message.success('Süsleme oluşturuldu')
      }
      temizle()
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : 'Kayıt sırasında hata oluştu')
    } finally {
      setSaving(false)
    }
  }

  const handlePrevious = async () => {
    try {
      const list = await suslemeApi.list()
      const idx = list.findIndex((d) => d.id === kayitId)
      if (idx <= 0) {
        message.info('İlk kayıttasınız')
        return
      }
      await loadById(list[idx - 1].id)
    } catch {
      message.warning('Önceki kayıt yüklenemedi')
    }
  }

  const handleNext = async () => {
    try {
      const list = await suslemeApi.list()
      const idx = list.findIndex((d) => d.id === kayitId)
      if (idx < 0 || idx >= list.length - 1) {
        message.info('Son kayıttasınız')
        return
      }
      await loadById(list[idx + 1].id)
    } catch {
      message.warning('Sonraki kayıt yüklenemedi')
    }
  }

  const handleSil = () => {
    if (!kayitId) return
    modal.confirm({
      title: 'Süsleme Sil',
      content: 'Bu süslemeyi silmek istediğinize emin misiniz?',
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        setSaving(true)
        try {
          await suslemeApi.remove(kayitId)
          message.success('Süsleme silindi')
          handleYeni()
        } catch (e: unknown) {
          message.error(e instanceof Error ? e.message : 'Silme sırasında hata oluştu')
        } finally {
          setSaving(false)
        }
      },
    })
  }

  const toolbarButtons = createToolbarButtons(
    {
      onNew: handleYeni,
      onSave: handleKaydet,
      onPrevious: handlePrevious,
      onNext: handleNext,
      onDelete: handleSil,
    },
    { save: { accent: kirli } },
  )

  return (
    <div className="!h-full !flex !flex-col">
      <div className="!bg-white !border !border-gray-200 !rounded-sm !flex-1 !flex !flex-col !overflow-hidden">
        <CardToolbar buttons={toolbarButtons} />
        <div className="!flex !flex-col !px-3 !py-2 !border-b !border-gray-200 !flex-shrink-0">
          <div className="!flex !items-center !gap-4">
            <div className="!flex !items-center !gap-1.5">
              <label className="!text-[11px] !font-semibold !text-[#333] !uppercase !w-20">Kodu</label>
              <Input
                size="small"
                suffix={<SearchOutlined style={{ fontSize: 12, color: '#7A7A7A', cursor: 'pointer' }} />}
                value={form.kod}
                onChange={(e) => set('kod', e.target.value)}
                className="!w-40 !text-[11px]"
              />
            </div>
            <div className="!flex !items-center !gap-1.5">
              <label className="!text-[11px] !font-semibold !text-[#333] !uppercase">Adı</label>
              <Input size="small" value={form.ad} onChange={(e) => set('ad', e.target.value)} className="!w-[260px] !text-[11px]" />
            </div>
            <Switch checked={form.kullanimda} onChange={(checked) => set('kullanimda', checked)} />
            <span className="!text-[11px]">Kullanımda</span>
          </div>
        </div>

        <Spin spinning={loading || saving}>
          <div className="!overflow-y-auto !overflow-x-hidden !flex-1 !p-3">
            <div className="!w-full max-w-[720px]">
              <div className="!border !border-gray-200 !rounded-sm !p-3">
                <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-3">Süsleme Detay</div>
                <div className="!space-y-2.5">
                  <FormField label="Müşteri Firma">
                    <SearchableCariSelect
                      value={form.musteriCariKod}
                      onChange={(kod, record) => {
                        setForm((prev) => ({
                          ...prev,
                          musteriCariKod: kod ?? '',
                          musteriCariAd: record?.ad ?? '',
                          musteriCariId: (record as { id?: number } | undefined)?.id ?? null,
                        }))
                      }}
                      widthClass="!w-full"
                    />
                  </FormField>
                  <FormField label="Maliyet Grubu">
                    <SearchableMaliyetGrupSelect
                      value={form.maliyetGrupKodu}
                      tur={['iscilik', 'diger']}
                      onChange={(kod) => set('maliyetGrupKodu', kod ?? '')}
                      widthClass="!w-full"
                    />
                  </FormField>
                  <FormField label="4mm Vuruş">
                    <InputNumber size="small" value={form.vurusSayisi4mm} onChange={(v) => set('vurusSayisi4mm', v ?? null)} formatter={sayiFormatter} parser={sayiParser} className="!w-full !text-[11px]" />
                  </FormField>
                  <FormField label="Vuruş Sayısı">
                    <InputNumber size="small" value={form.vurusSayisi} onChange={(v) => set('vurusSayisi', v ?? null)} formatter={sayiFormatter} parser={sayiParser} className="!w-full !text-[11px]" />
                  </FormField>
                  <FormField label="Hedef Vuruş">
                    <InputNumber size="small" value={form.hedefVurusSayisi} onChange={(v) => set('hedefVurusSayisi', v ?? null)} formatter={sayiFormatter} parser={sayiParser} className="!w-full !text-[11px]" />
                  </FormField>
                  <div className="!grid !grid-cols-3 !gap-2">
                    <FormField label="Birim Fiyat">
                      <InputNumber size="small" value={form.birimFiyat} onChange={(v) => set('birimFiyat', v ?? null)} step={0.01} className="!w-full !text-[11px]" />
                    </FormField>
                    <FormField label="Döviz">
                      <Select size="small" value={form.dovizCinsi} onChange={(v) => set('dovizCinsi', v)} options={dovizOptions} className="!w-full !text-[11px]" />
                    </FormField>
                    <FormField label="Kesim Fiyat">
                      <InputNumber size="small" value={form.kesimFiyat} onChange={(v) => set('kesimFiyat', v ?? null)} step={0.01} className="!w-full !text-[11px]" />
                    </FormField>
                  </div>
                  <div className="!grid !grid-cols-2 !gap-x-4 !gap-y-2">
                    {Array.from({ length: 10 }, (_, i) => {
                      const key = `aplika${i + 1}` as keyof SuslemeFormData
                      return (
                        <FormField key={key} label={`Aplika-${i + 1}`}>
                          <Input
                            size="small"
                            value={form[key] as string}
                            onChange={(e) => set(key, e.target.value)}
                            className="!text-[11px]"
                          />
                        </FormField>
                      )
                    })}
                  </div>
                  <FormField label="Açıklama">
                    <Input.TextArea size="small" value={form.aciklama} onChange={(e) => set('aciklama', e.target.value)} className="!text-[11px]" rows={2} />
                  </FormField>
                </div>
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
      <label className="!text-[11px] !font-semibold !text-[#333] !uppercase !w-24 !shrink-0">{label}</label>
      <div className="!flex-1 !min-w-0">{children}</div>
    </div>
  )
}
