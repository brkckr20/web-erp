'use client'

import { useState, useEffect, useCallback } from 'react'
import { Input, InputNumber, Switch, Select, Spin, App } from 'antd'
import CardToolbar, { createToolbarButtons } from '@/components/shared/CardToolbar'
import SearchableMalzemeSelect from '@/components/shared/SearchableMalzemeSelect'
import { islemApi, type IslemKarti as IslemKartTipi } from '@/lib/islem-api'
import { useKirli } from '@/lib/kirli'

interface IslemForm {
  kod: string
  ad: string
  tip: number
  hizmetMalzemeKod: string
  hizmetMalzemeId: number | null
  birim: string
  sira: number | null
  aktif: boolean
  varsayilan: boolean
}

const bosForm = (sabitTip?: number | null): IslemForm => ({
  kod: '',
  ad: '',
  tip: sabitTip ?? 1,
  hizmetMalzemeKod: '',
  hizmetMalzemeId: null,
  birim: 'ADET',
  sira: 1,
  aktif: true,
  varsayilan: false,
})

interface IslemKartiProps {
  isNew?: boolean
  kod?: string
  /** Doluysa kart bu tipe kilitlenir (örn. 2 = Proses Tanımları). */
  sabitTip?: number | null
  onKirliChange?: (kirli: boolean) => void
}

export default function IslemKarti({ isNew, kod, sabitTip, onKirliChange }: IslemKartiProps) {
  const { message, modal } = App.useApp()
  const [id, setId] = useState<number | null>(null)
  const [form, setForm] = useState<IslemForm>(() => bosForm(sabitTip))
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const { kirli, temizle } = useKirli([form])
  useEffect(() => { onKirliChange?.(kirli) }, [kirli, onKirliChange])

  const set = <K extends keyof IslemForm>(key: K, value: IslemForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const loadByKod = useCallback(async (k: string) => {
    setLoading(true)
    try {
      const list = await islemApi.list(sabitTip ?? undefined)
      const data = list.find((d: IslemKartTipi) => d.kod.trim().toLocaleUpperCase('tr-TR') === k.trim().toLocaleUpperCase('tr-TR'))
      if (!data) {
        message.warning('İşlem bulunamadı')
        return
      }
      setId(data.id)
      setForm({
        kod: data.kod,
        ad: data.ad,
        tip: sabitTip ?? data.tip ?? 1,
        hizmetMalzemeKod: data.hizmetMalzeme?.kod ?? '',
        hizmetMalzemeId: data.hizmetMalzemeId ?? data.hizmetMalzeme?.id ?? null,
        birim: data.birim ?? 'ADET',
        sira: data.sira ?? 0,
        aktif: data.aktif,
        varsayilan: data.varsayilan ?? false,
      })
    } catch {
      message.warning('İşlem yüklenemedi')
    } finally {
      setLoading(false)
      temizle()
    }
  }, [sabitTip, message, temizle])

  useEffect(() => {
    if (!isNew && kod) {
      loadByKod(kod)
    } else {
      setId(null)
      setForm(bosForm(sabitTip))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew, kod, sabitTip])

  const handleYeni = () => {
    setId(null)
    setForm(bosForm(sabitTip))
  }

  const handleKaydet = async () => {
    if (!form.ad.trim()) { message.warning('Ad alanı zorunludur'); return }
    setSaving(true)
    try {
      const payload = {
        ad: form.ad.trim(),
        birim: form.birim.trim() || 'ADET',
        sira: form.sira ?? 0,
        aktif: form.aktif,
        tip: sabitTip ?? form.tip ?? 1,
        varsayilan: form.varsayilan,
        hizmetMalzemeId: form.hizmetMalzemeId ?? null,
      }
      if (id) {
        await islemApi.update(id, payload)
        message.success('İşlem kartı güncellendi')
      } else {
        const created = await islemApi.create(payload)
        setId(created.id)
        setForm((prev) => ({ ...prev, kod: created.kod }))
        message.success(`İşlem kartı oluşturuldu (${created.kod})`)
      }
      temizle()
    } catch (e: any) {
      message.error(e?.message || 'Kayıt sırasında hata oluştu')
    } finally {
      setSaving(false)
    }
  }

  const step = async (dir: -1 | 1) => {
    try {
      const list = await islemApi.list(sabitTip ?? undefined)
      const idx = list.findIndex((d) => d.kod === form.kod)
      if (idx < 0) { message.info(dir < 0 ? 'İlk kayıttasınız' : 'Son kayıttasınız'); return }
      const next = list[idx + dir]
      if (!next) { message.info(dir < 0 ? 'İlk kayıttasınız' : 'Son kayıttasınız'); return }
      await loadByKod(next.kod)
    } catch {
      message.warning('Kayıt yüklenemedi')
    }
  }

  const handleSil = () => {
    if (!id) return
    modal.confirm({
      title: 'İşlem Kartı Sil',
      content: `Bu işlem kartını (${form.kod}) silmek istediğinize emin misiniz?`,
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        setSaving(true)
        try {
          await islemApi.remove(id)
          message.success('İşlem kartı silindi')
          handleYeni()
        } catch (e: any) {
          message.error(e?.message || 'Silme sırasında hata oluştu')
        } finally {
          setSaving(false)
        }
      },
    })
  }

  const toolbarButtons = createToolbarButtons({
    onNew: handleYeni,
    onSave: handleKaydet,
    onPrevious: () => step(-1),
    onNext: () => step(1),
    onDelete: handleSil,
  }, {
    save: { accent: kirli, disabled: saving },
  })

  return (
    <div className="!h-full !flex !flex-col">
      <div className="!bg-white !border !border-gray-200 !rounded-sm !flex-1 !flex !flex-col !overflow-hidden">
        <CardToolbar buttons={toolbarButtons} />
        <Spin spinning={loading}>
          <div className="!flex !flex-col !gap-2 !px-3 !py-2 !border-b !border-gray-200">
            <div className="!flex !items-center !gap-4 !flex-wrap">
              <div className="!flex !items-center !gap-1.5">
                <label className="!text-[11px] !font-semibold !text-[#333] !uppercase !w-12">Kodu</label>
                <Input
                  size="small"
                  value={form.kod}
                  readOnly
                  placeholder="Kayıtta otomatik"
                  className="!w-36 !text-[11px] !bg-gray-50"
                />
              </div>
              <div className="!flex !items-center !gap-1.5">
                <label className="!text-[11px] !font-semibold !text-[#333] !uppercase">Adı</label>
                <Input
                  size="small"
                  value={form.ad}
                  onChange={(e) => set('ad', e.target.value)}
                  className="!w-[200px] !text-[11px]"
                />
              </div>
              {sabitTip ? null : (
                <div className="!flex !items-center !gap-1.5">
                  <label className="!text-[11px] !font-semibold !text-[#333] !uppercase">Tipi</label>
                  <Select
                    size="small"
                    value={form.tip}
                    onChange={(v) => set('tip', v)}
                    className="!w-40 !text-[11px]"
                    options={[
                      { value: 1, label: 'Genel' },
                      { value: 2, label: 'Proses (boyahane)' },
                    ]}
                  />
                </div>
              )}
            </div>

            <div className="!flex !items-center !gap-4 !flex-wrap">
              <div className="!flex !items-center !gap-1.5">
                <label className="!text-[11px] !font-semibold !text-[#333] !uppercase">Alınan Hizmet Kartı</label>
                <SearchableMalzemeSelect
                  tip={6}
                  value={form.hizmetMalzemeKod}
                  placeholder="Hizmet kartı seçin"
                  widthClass="!w-[280px]"
                  onChange={(k, rec) => {
                    setForm((prev) => ({
                      ...prev,
                      hizmetMalzemeKod: k ?? '',
                      hizmetMalzemeId: rec?.id ?? null,
                    }))
                  }}
                />
              </div>
              <div className="!flex !items-center !gap-1.5">
                <label className="!text-[11px] !font-semibold !text-[#333] !uppercase">Birim</label>
                <Input
                  size="small"
                  value={form.birim}
                  onChange={(e) => set('birim', e.target.value)}
                  placeholder="ADET"
                  className="!w-24 !text-[11px]"
                />
              </div>
              <div className="!flex !items-center !gap-1.5">
                <label className="!text-[11px] !font-semibold !text-[#333] !uppercase">Sıra</label>
                <InputNumber
                  size="small"
                  min={0}
                  value={form.sira}
                  onChange={(v) => set('sira', v)}
                  className="!w-20 !text-[11px]"
                />
              </div>
              <div className="!flex !items-center !gap-1.5">
                <Switch size="small" checked={form.aktif} onChange={(v) => set('aktif', v)} />
                <span className="!text-[11px]">Aktif</span>
              </div>
              <div className="!flex !items-center !gap-1.5">
                <Switch size="small" checked={form.varsayilan} onChange={(v) => set('varsayilan', v)} />
                <span className="!text-[11px]">Varsayılan</span>
              </div>
            </div>
          </div>

          <div className="!p-3 !text-[11px] !text-gray-500 !leading-5">
            <div>Kod, kayıt sırasında sunucu tarafından otomatik üretilir (işlem ve prosesler ortak tek seri).</div>
            <div>Alınan hizmet kartı doluysa bu işlem hizmet operasyonudur; 134/11/fatura hizmet satırlarında bu kart kullanılır.</div>
            <div>Varsayılan işaretli prosesler 202/134 Prosesler modalında boş satıra seçili gelir.</div>
          </div>
        </Spin>
      </div>
    </div>
  )
}
