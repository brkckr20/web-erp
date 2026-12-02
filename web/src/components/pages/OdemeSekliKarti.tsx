'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { App, AutoComplete, Button, Checkbox, Input, InputNumber, Spin } from 'antd'
import CardToolbar, { createToolbarButtons } from '@/components/shared/CardToolbar'
import { odemeSekliApi, type OdemeSekliFormData } from '@/lib/odeme-sekli-api'
import { muhasebeHesapApi } from '@/lib/muhasebe-hesap-api'
import { useKirli } from '@/lib/kirli'

interface Props {
  id?: number
  onKirliChange?: (kirli: boolean) => void
}

function Alan({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="!flex !items-center !gap-1.5 w-[380px]">
      <label className="!text-[10px] !font-semibold !uppercase !w-32 !shrink-0 !text-right !text-[#333]">{label}</label>
      {children}
    </div>
  )
}

export default function OdemeSekliKarti({ id: propId, onKirliChange }: Props) {
  const { message, modal } = App.useApp()
  const [id, setId] = useState<number | null>(propId ?? null)
  const [kod, setKod] = useState('')
  const [ad, setAd] = useState('')
  const [erisimKodu, setErisimKodu] = useState('')
  const [ozelKod, setOzelKod] = useState('')
  const [hesapKodu, setHesapKodu] = useState('')
  const [kasaTipi, setKasaTipi] = useState(false)
  const [sira, setSira] = useState(0)
  const [kullanimda, setKullanimda] = useState(true)
  const [aciklama, setAciklama] = useState('')
  const [hesaplar, setHesaplar] = useState<{ kod: string; ad: string }[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const { kirli, temizle } = useKirli([kod, ad, erisimKodu, ozelKod, hesapKodu, kasaTipi, sira, kullanimda, aciklama])
  useEffect(() => {
    onKirliChange?.(kirli)
  }, [kirli, onKirliChange])

  useEffect(() => {
    muhasebeHesapApi
      .list()
      .then((l) => setHesaplar(l.map((h) => ({ kod: h.kod, ad: h.ad }))))
      .catch(() => setHesaplar([]))
  }, [])

  const hesapSecenekleri = useMemo(
    () => hesaplar.map((h) => ({ value: h.kod, label: `${h.kod} - ${h.ad}` })),
    [hesaplar],
  )

  const doldur = useCallback(
    (s: { kod: string; ad: string; erisimKodu: string | null; ozelKod: string | null; hesapKodu: string | null; kasaTipi: boolean; sira: number; kullanimda: boolean; aciklama: string | null }) => {
      setKod(s.kod)
      setAd(s.ad)
      setErisimKodu(s.erisimKodu ?? '')
      setOzelKod(s.ozelKod ?? '')
      setHesapKodu(s.hesapKodu ?? '')
      setKasaTipi(s.kasaTipi)
      setSira(s.sira)
      setKullanimda(s.kullanimda)
      setAciklama(s.aciklama ?? '')
      temizle()
    },
    [temizle],
  )

  const yeni = useCallback(() => {
    setId(null)
    doldur({ kod: '', ad: '', erisimKodu: '', ozelKod: '', hesapKodu: '', kasaTipi: false, sira: 0, kullanimda: true, aciklama: '' })
  }, [doldur])

  useEffect(() => {
    if (!propId) {
      yeni()
      return
    }
    setLoading(true)
    odemeSekliApi
      .getById(propId)
      .then((s) => {
        setId(s.id)
        doldur(s)
      })
      .catch(() => message.warning('Kayıt yüklenemedi'))
      .finally(() => setLoading(false))
  }, [propId, doldur, yeni, message])

  const payload = (): OdemeSekliFormData => ({
    kod: kod.trim(),
    ad: ad.trim(),
    erisimKodu: erisimKodu.trim() || null,
    ozelKod: ozelKod.trim() || null,
    hesapKodu: hesapKodu.trim() || null,
    kasaTipi,
    sira,
    kullanimda,
    aciklama: aciklama.trim() || null,
  })

  const kaydet = async () => {
    if (!kod.trim() || !ad.trim()) {
      message.warning('Kod ve ad zorunludur')
      return
    }
    setSaving(true)
    try {
      if (id) {
        await odemeSekliApi.update(id, payload())
        message.success('Kaydedildi')
      } else {
        const olusan = await odemeSekliApi.create(payload())
        setId(olusan.id)
        message.success('Kaydedildi')
      }
      temizle()
    } catch (e) {
      message.error('Kayıt hatası: ' + ((e as Error)?.message ?? String(e)))
    } finally {
      setSaving(false)
    }
  }

  const sil = () => {
    if (!id) return
    modal.confirm({
      title: 'Ödeme Şeklini Sil',
      content: `"${kod}" kaydı silinsin mi?`,
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await odemeSekliApi.remove(id)
          message.success('Silindi')
          yeni()
        } catch {
          message.error('Silme hatası')
        }
      },
    })
  }

  const gezin = async (yon: -1 | 1) => {
    try {
      const list = await odemeSekliApi.list()
      const idx = list.findIndex((s) => s.id === id)
      const hedef = idx < 0 ? undefined : list[idx + yon]
      if (!hedef) {
        message.info(yon < 0 ? 'İlk kayıttasınız' : 'Son kayıttasınız')
        return
      }
      doldur(hedef)
      setId(hedef.id)
    } catch {
      message.warning('Kayıt yüklenemedi')
    }
  }

  const buttons = createToolbarButtons({
    onNew: yeni,
    onSave: kaydet,
    onPrevious: () => gezin(-1),
    onNext: () => gezin(1),
    onDelete: sil,
  })

  return (
    <div className="!h-full !flex !flex-col">
      <div className="!bg-white !border !border-gray-200 !rounded-sm !flex-1 !flex !flex-col !overflow-hidden">
        <CardToolbar buttons={buttons} />
        <Spin spinning={loading || saving} classNames={{ root: '!flex-1 !min-h-0' }}>
          <div className="!p-4 !flex !flex-col !gap-2">
            <Alan label="Kod">
              <Input size="small" value={kod} onChange={(e) => setKod(e.target.value)} maxLength={50} className="!w-40 !text-[12px]" />
            </Alan>
            <Alan label="Ad">
              <Input size="small" value={ad} onChange={(e) => setAd(e.target.value)} maxLength={200} className="!w-72 !text-[12px]" />
            </Alan>
            <Alan label="Erişim Kodu">
              <Input size="small" value={erisimKodu} onChange={(e) => setErisimKodu(e.target.value)} maxLength={50} className="!w-40 !text-[12px]" />
            </Alan>
            <Alan label="Özel Kod">
              <Input size="small" value={ozelKod} onChange={(e) => setOzelKod(e.target.value)} maxLength={50} className="!w-40 !text-[12px]" />
            </Alan>
            <Alan label="POS Kasası">
              <Checkbox checked={kasaTipi} onChange={(e) => setKasaTipi(e.target.checked)} className="!text-[12px]">
                Tahsilat POS Kasa parametresindeki kasaya yazılsın
              </Checkbox>
            </Alan>
            <Alan label="Tahsilat Hesabı">
              <AutoComplete
                size="small"
                value={hesapKodu}
                options={hesapSecenekleri}
                placeholder="Hesap planından seçin"
                disabled={kasaTipi}
                popupMatchSelectWidth={420}
                filterOption={(input: string, option: any) =>
                  String(option?.label ?? '').toLocaleLowerCase('tr-TR').includes(input.toLocaleLowerCase('tr-TR'))
                }
                onChange={(v: string) => setHesapKodu(v ?? '')}
                className="!w-72 !text-[12px]"
              />
            </Alan>
            <Alan label="Sıra">
              <InputNumber size="small" value={sira} onChange={(v) => setSira(Number(v ?? 0))} min={0} className="!w-24 !text-[12px]" />
            </Alan>
            <Alan label="Kullanımda">
              <Checkbox checked={kullanimda} onChange={(e) => setKullanimda(e.target.checked)} className="!text-[12px]" />
            </Alan>
            <Alan label="Açıklama">
              <Input size="small" value={aciklama} onChange={(e) => setAciklama(e.target.value)} maxLength={500} className="!w-72 !text-[12px]" />
            </Alan>
          </div>
        </Spin>
      </div>
    </div>
  )
}
