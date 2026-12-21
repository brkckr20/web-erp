'use client'

import { useState, useEffect, useCallback } from 'react'
import { Input, Switch, App, Spin } from 'antd'
import CardToolbar, { createToolbarButtons } from '@/components/shared/CardToolbar'
import { verilenHizmetApi } from '@/lib/verilen-hizmet-api'
import { useKirli } from '@/lib/kirli'

interface FormData {
  kod: string
  ad: string
  erisimKodu: string
  ozelKod: string
  aciklama: string
  kullanimda: boolean
}

const emptyData: FormData = { kod: '', ad: '', erisimKodu: '', ozelKod: '', aciklama: '', kullanimda: true }

interface Props {
  id?: number
  onKirliChange?: (kirli: boolean) => void
}

export default function VerilenHizmetKarti({ id: propId, onKirliChange }: Props) {
  const { message, modal } = App.useApp()
  const [id, setId] = useState<number | null>(propId ?? null)
  const [form, setForm] = useState<FormData>(emptyData)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const { kirli, temizle } = useKirli([form])
  useEffect(() => { onKirliChange?.(kirli) }, [kirli, onKirliChange])

  const yukle = useCallback(async (kayitId: number) => {
    setLoading(true)
    try {
      const data = await verilenHizmetApi.getById(kayitId)
      setId(data.id)
      setForm({
        kod: data.kod,
        ad: data.ad,
        erisimKodu: data.erisimKodu ?? '',
        ozelKod: data.ozelKod ?? '',
        aciklama: data.aciklama ?? '',
        kullanimda: data.kullanimda,
      })
      temizle()
    } catch {
      message.warning('Kayıt bulunamadı')
    } finally {
      setLoading(false)
    }
  }, [message, temizle])

  useEffect(() => {
    if (propId) yukle(propId)
    else { setId(null); setForm(emptyData); temizle() }
  }, [propId, yukle, temizle])

  const set = <K extends keyof FormData>(key: K, value: FormData[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleYeni = () => { setId(null); setForm(emptyData); temizle() }

  const handleKaydet = async () => {
    if (!form.kod.trim()) { message.warning('Hizmet kodu zorunludur'); return }
    if (!form.ad.trim()) { message.warning('Hizmet adı zorunludur'); return }
    setSaving(true)
    try {
      const payload = {
        kod: form.kod.trim(),
        ad: form.ad.trim(),
        erisimKodu: form.erisimKodu.trim() || null,
        ozelKod: form.ozelKod.trim() || null,
        aciklama: form.aciklama.trim() || null,
        kullanimda: form.kullanimda,
      }
      if (id) {
        await verilenHizmetApi.update(id, payload)
        message.success('Verilen hizmet kartı güncellendi')
      } else {
        const created = await verilenHizmetApi.create(payload)
        setId(created.id)
        message.success('Verilen hizmet kartı oluşturuldu')
      }
      temizle()
    } catch (e: unknown) {
      const msg = (e as Error)?.message ?? ''
      try {
        const parsed = JSON.parse(msg)
        message.error(parsed.message || 'Kayıt sırasında hata oluştu')
      } catch {
        message.error(msg || 'Kayıt sırasında hata oluştu')
      }
    } finally {
      setSaving(false)
    }
  }

  const handlePrevious = async () => {
    const list = await verilenHizmetApi.list()
    const idx = list.findIndex((d) => d.id === id)
    if (idx <= 0) { message.info('İlk kayıttasınız'); return }
    await yukle(list[idx - 1].id)
  }

  const handleNext = async () => {
    const list = await verilenHizmetApi.list()
    const idx = list.findIndex((d) => d.id === id)
    if (idx < 0 || idx >= list.length - 1) { message.info('Son kayıttasınız'); return }
    await yukle(list[idx + 1].id)
  }

  const handleSil = () => {
    if (!id) return
    modal.confirm({
      title: 'Verilen Hizmet Kartı Sil',
      content: 'Bu verilen hizmet kartını silmek istediğinize emin misiniz?',
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        setSaving(true)
        try {
          await verilenHizmetApi.remove(id)
          message.success('Verilen hizmet kartı silindi')
          handleYeni()
        } catch (e: unknown) {
          message.error((e as Error)?.message || 'Silme sırasında hata oluştu')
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
  }, { save: { accent: kirli } })

  return (
    <div className="!h-full !flex !flex-col">
      <div className="!bg-white !border !border-gray-200 !rounded-sm !flex-1 !flex !flex-col !overflow-hidden">
        <CardToolbar buttons={toolbarButtons} />
        <Spin spinning={loading || saving}>
          <div className="!flex !flex-col !px-3 !py-2 !border-b !border-gray-200 !flex-shrink-0">
            <div className="!flex !items-center !gap-4">
              <div className="!flex !items-center !gap-1.5">
                <label className="!text-[11px] !font-semibold !text-[#333] !uppercase !w-16">Kodu</label>
                <Input size="small" value={form.kod} onChange={(e) => set('kod', e.target.value)} className="!w-32 !text-[11px]" />
              </div>
              <div className="!flex !items-center !gap-1.5">
                <label className="!text-[11px] !font-semibold !text-[#333] !uppercase !w-16">Adı</label>
                <Input size="small" value={form.ad} onChange={(e) => set('ad', e.target.value)} className="!w-[280px] !text-[11px]" />
              </div>
              <Switch checked={form.kullanimda} onChange={(checked) => set('kullanimda', checked)} />
              <span className="!text-[11px]">Kullanımda</span>
            </div>
          </div>
          <div className="!overflow-y-auto !overflow-x-hidden !flex-1 !p-3">
            <div className="!w-full max-w-[600px]">
              <div className="!border !border-gray-200 !rounded-sm !p-3">
                <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-3">Hizmet Detay</div>
                <div className="!space-y-2.5">
                  <FormField label="Erişim Kodu">
                    <Input size="small" value={form.erisimKodu} onChange={(e) => set('erisimKodu', e.target.value)} className="!w-48 !text-[11px]" />
                  </FormField>
                  <FormField label="Özel Kod">
                    <Input size="small" value={form.ozelKod} onChange={(e) => set('ozelKod', e.target.value)} className="!w-48 !text-[11px]" />
                  </FormField>
                  <FormField label="Açıklama">
                    <Input.TextArea size="small" value={form.aciklama} onChange={(e) => set('aciklama', e.target.value)} className="!text-[11px]" rows={3} />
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
      <label className="!text-[10px] !font-semibold !uppercase !w-28 !text-right !shrink-0 !text-[#333]">{label}</label>
      {children}
    </div>
  )
}
