'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { Input, Checkbox, Row, Col, Select, App, Spin, AutoComplete, DatePicker, Button } from 'antd'
import { ReloadOutlined, SearchOutlined } from '@ant-design/icons'
import type { ColDef } from 'ag-grid-community'
import dayjs, { type Dayjs } from 'dayjs'
import CardToolbar, { createToolbarButtons } from '@/components/shared/CardToolbar'
import DataGrid from '@/components/shared/DataGrid'
import { useKirli } from '@/lib/kirli'
import { kasaBankaHesapApi } from '@/lib/kasa-banka-hesap-api'
import type { CreateKasaBankaHesap, KasaBankaHareketSatir, KasaBankaTipi } from '@/lib/kasa-banka-hesap-api'
import { dovizApi } from '@/lib/doviz-api'
import { masrafYeriApi, type MasrafYeri } from '@/lib/masraf-yeri-api'
import { muhasebeHesapApi } from '@/lib/muhasebe-hesap-api'
import { BANKALAR } from '@/data/bankalar'

const { TextArea } = Input

const fmtMoney = (v?: number | null) => {
  const n = Number(v ?? 0)
  if (!n) return ''
  return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const fmtDate = (v?: string | null) => {
  if (!v) return '-'
  const d = new Date(v)
  if (isNaN(d.getTime())) return '-'
  return d.toLocaleDateString('tr-TR')
}

const emptyData = (tip: KasaBankaTipi): CreateKasaBankaHesap => ({
  kod: '',
  ad: '',
  tip,
  dovizKodu: 'TRY',
  isYeriKodu: '',
  muhasebeHesapKodu: '',
  masrafYeriKodu: '',
  bankaAdi: '',
  anaBankaKodu: '',
  subeKodu: '',
  subeAdi: '',
  swiftKodu: '',
  ilgiliKisi: '',
  erisimKodu: '',
  ozelKod: '',
  kullanimda: true,
  aciklama: '',
})

interface KasaBankaHesapKartiProps {
  tip: KasaBankaTipi
  kod?: string
  onKirliChange?: (kirli: boolean) => void
}

export default function KasaBankaHesapKarti({ tip, kod, onKirliChange }: KasaBankaHesapKartiProps) {
  const { message, modal } = App.useApp()
  const [form, setForm] = useState<CreateKasaBankaHesap>(emptyData(tip))
  const [id, setId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dovizler, setDovizler] = useState<{ value: string; label: string }[]>([
    { value: 'TRY', label: 'TRY' },
  ])
  const [masrafYerleri, setMasrafYerleri] = useState<MasrafYeri[]>([])
  const [hesaplar, setHesaplar] = useState<{ kod: string; ad: string }[]>([])
  const [hesapArama, setHesapArama] = useState('')
  const [bakiye, setBakiye] = useState<number | null>(null)
  const masrafYeriSecenekleri = useMemo(
    () => masrafYerleri.filter((m) => m.kullanimda).map((m) => ({ value: m.kod, label: `${m.kod} - ${m.ad}` })),
    [masrafYerleri],
  )
  const muhasebeHesapSecenekleri = useMemo(() => {
    const q = hesapArama.trim().toLocaleUpperCase('tr-TR')
    return hesaplar
      .filter((h) => !q || h.kod.toLocaleUpperCase('tr-TR').includes(q) || h.ad.toLocaleUpperCase('tr-TR').includes(q))
      .slice(0, 30)
      .map((h) => ({ value: h.kod, label: `${h.kod} - ${h.ad}` }))
  }, [hesaplar, hesapArama])
  const { kirli, temizle } = useKirli([form])
  useEffect(() => { onKirliChange?.(kirli) }, [kirli, onKirliChange])

  useEffect(() => {
    dovizApi
      .list()
      .then((list) => {
        const opts = list.map((d) => ({ value: d.kod, label: `${d.kod} - ${d.ad}` }))
        if (!opts.some((o) => o.value === 'TRY')) opts.unshift({ value: 'TRY', label: 'TRY' })
        setDovizler(opts)
      })
      .catch(() => {})
    masrafYeriApi.list().then(setMasrafYerleri).catch(() => setMasrafYerleri([]))
    muhasebeHesapApi
      .list()
      .then((list) => setHesaplar(list.map((h) => ({ kod: h.kod, ad: h.ad }))))
      .catch(() => setHesaplar([]))
  }, [])

  useEffect(() => {
    if (kod) {
      loadByKod(kod)
    } else {
      setForm(emptyData(tip))
      setId(null)
    }
  }, [kod, tip])

  const loadByKod = useCallback(
    async (kod: string) => {
      setLoading(true)
      try {
        const data = await kasaBankaHesapApi.getByKod(kod)
        if (data.tip !== tip) {
          message.warning(tip === 'kasa' ? 'Bu kod bir banka hesabına ait' : 'Bu kod bir kasa hesabına ait')
          setForm(emptyData(tip))
          setId(null)
          return
        }
        setId(data.id)
        setBakiye(data.bakiye ?? null)
        setForm({
          kod: data.kod,
          ad: data.ad,
          tip: data.tip,
          dovizKodu: data.dovizKodu ?? 'TRY',
          isYeriKodu: data.isYeriKodu ?? '',
          masrafYeriKodu: data.masrafYeriKodu ?? '',
          bankaAdi: data.bankaAdi ?? '',
          anaBankaKodu: data.anaBankaKodu ?? '',
          subeKodu: data.subeKodu ?? '',
          subeAdi: data.subeAdi ?? '',
          swiftKodu: data.swiftKodu ?? '',
          ilgiliKisi: data.ilgiliKisi ?? '',
          erisimKodu: data.erisimKodu ?? '',
          ozelKod: data.ozelKod ?? '',
          kullanimda: data.kullanimda,
          aciklama: data.aciklama ?? '',
          muhasebeHesapKodu: data.muhasebeHesapKodu ?? '',
        })
      } catch {
        message.warning('Kod bulunamadı')
      } finally {
        setLoading(false)
        temizle()
      }
    },
    [tip],
  )

  const set = <K extends keyof CreateKasaBankaHesap>(key: K, value: CreateKasaBankaHesap[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleBankaSec = (kod: string | undefined) => {
    const banka = BANKALAR.find((b) => b.kod === kod)
    setForm((prev) => ({
      ...prev,
      anaBankaKodu: kod ?? '',
      bankaAdi: banka?.ad ?? '',
    }))
  }

  const handleKodAra = async () => {
    if (!form.kod.trim()) return
    await loadByKod(form.kod.trim())
  }

  const handleKodKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleKodAra()
  }

  const handleYeni = () => {
    setId(null)
    setBakiye(null)
    setForm(emptyData(tip))
    temizle()
  }

  const handleKaydet = async () => {
    if (!form.kod.trim()) {
      message.warning('Kod alanı zorunludur')
      return
    }
    if (!form.ad.trim()) {
      message.warning('Ad alanı zorunludur')
      return
    }
    setSaving(true)
    try {
      if (id) {
        await kasaBankaHesapApi.update(id, form)
        setBakiye((await kasaBankaHesapApi.getById(id)).bakiye ?? null)
        message.success('Kaydedildi')
      } else {
        const created = await kasaBankaHesapApi.create(form)
        setId(created.id)
        message.success('Kaydedildi')
      }
    } catch {
      message.error('Kayıt sırasında hata oluştu')
    } finally {
      setSaving(false)
      temizle()
    }
  }

  const handlePrevious = async () => {
    try {
      const list = await kasaBankaHesapApi.list(tip)
      const idx = list.findIndex((d) => d.kod === form.kod)
      if (idx <= 0) {
        message.info('İlk kayıttasınız')
        return
      }
      await loadByKod(list[idx - 1].kod)
      temizle()
    } catch {
      message.warning('Önceki kayıt yüklenemedi')
    }
  }

  const handleNext = async () => {
    try {
      const list = await kasaBankaHesapApi.list(tip)
      const idx = list.findIndex((d) => d.kod === form.kod)
      if (idx < 0 || idx >= list.length - 1) {
        message.info('Son kayıttasınız')
        return
      }
      await loadByKod(list[idx + 1].kod)
      temizle()
    } catch {
      message.warning('Sonraki kayıt yüklenemedi')
    }
  }

  const handleSil = () => {
    if (!id) return
    modal.confirm({
      title: 'Hesap Sil',
      content: 'Bu hesabı silmek istediğinize emin misiniz?',
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        setSaving(true)
        try {
          await kasaBankaHesapApi.remove(id)
          message.success('Hesap silindi')
          handleYeni()
        } catch {
          message.error('Silme sırasında hata oluştu')
        } finally {
          setSaving(false)
          temizle()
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

  const ekranAdi = tip === 'kasa' ? 'Kasa Hesabı' : 'Banka Hesabı'

  return (
    <div className="!h-full !flex !flex-col">
      <div className="!bg-white !border !border-gray-200 !rounded-sm !flex-1 !flex !flex-col !overflow-hidden">
        <CardToolbar buttons={toolbarButtons} />
        <Spin spinning={loading || saving}>
          <div className="!flex !flex-col !px-3 !py-2 !border-b !border-gray-200 !flex-shrink-0">
            <div className="!flex !items-center !gap-4">
              <div className="!flex !items-center !gap-1.5">
                <label className="!text-[11px] !font-semibold !text-[#333] !uppercase !w-12">Kodu</label>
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
                <label className="!text-[11px] !font-semibold !text-[#333] !uppercase !w-12">Adı</label>
                <Input size="small" value={form.ad} onChange={(e) => set('ad', e.target.value)} className="!w-[220px] !text-[11px]" />
              </div>
              <Checkbox checked={form.kullanimda} onChange={(e) => set('kullanimda', e.target.checked)} className="!text-[11px]">
                Kullanımda
              </Checkbox>
            </div>
          </div>

          <div className="!flex-1 !min-h-0 !overflow-auto !p-3">
            <Row gutter={[16, 12]}>
              <Col span={12}>
                <div className="!border !border-gray-200 !rounded-sm !p-3">
                  <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-3">
                    {ekranAdi} Tanım Bilgileri
                  </div>
                  <div className="!space-y-2.5">
                    {tip === 'banka' && (
                      <>
                        <FormField label="Ana Banka Kodu">
                          <Select
                            size="small"
                            showSearch
                            allowClear
                            optionFilterProp="label"
                            value={form.anaBankaKodu || undefined}
                            onChange={handleBankaSec}
                            options={BANKALAR.map((b) => ({ value: b.kod, label: `${b.kod} - ${b.ad}` }))}
                            placeholder="Banka ara..."
                            className="!w-full !text-[11px]"
                          />
                        </FormField>
                        <FormField label="Şube Kodu">
                          <Input size="small" value={form.subeKodu} onChange={(e) => set('subeKodu', e.target.value)} className="!text-[11px]" />
                        </FormField>
                        <FormField label="Şube Adı">
                          <Input size="small" value={form.subeAdi} onChange={(e) => set('subeAdi', e.target.value)} className="!text-[11px]" />
                        </FormField>
                        <FormField label="Swift Kodu">
                          <Input size="small" value={form.swiftKodu} onChange={(e) => set('swiftKodu', e.target.value)} className="!text-[11px]" />
                        </FormField>
                        <FormField label="İlgili Kişi">
                          <Input size="small" value={form.ilgiliKisi} onChange={(e) => set('ilgiliKisi', e.target.value)} className="!text-[11px]" />
                        </FormField>
                        <FormField label="Erişim Kodu">
                          <Input size="small" value={form.erisimKodu} onChange={(e) => set('erisimKodu', e.target.value)} className="!text-[11px]" />
                        </FormField>
                        <FormField label="Özel Kod">
                          <Input size="small" value={form.ozelKod} onChange={(e) => set('ozelKod', e.target.value)} className="!text-[11px]" />
                        </FormField>
                      </>
                    )}
                    {tip === 'kasa' && (
                      <>
                        <FormField label="İş Yeri Kodu">
                          <Input
                            size="small"
                            suffix={<SearchOutlined style={{ fontSize: 12, color: '#7A7A7A' }} />}
                            value={form.isYeriKodu}
                            onChange={(e) => set('isYeriKodu', e.target.value)}
                            className="!text-[11px]"
                          />
                        </FormField>
                        <FormField label="Masraf Yeri">
                          <Select
                            size="small"
                            showSearch
                            allowClear
                            optionFilterProp="label"
                            value={form.masrafYeriKodu || undefined}
                            onChange={(v) => set('masrafYeriKodu', v ?? '')}
                            options={masrafYeriSecenekleri}
                            placeholder="Seçiniz..."
                            className="!w-full !text-[11px]"
                          />
                        </FormField>
                        <FormField label="Erişim Kodu">
                          <Input size="small" value={form.erisimKodu} onChange={(e) => set('erisimKodu', e.target.value)} className="!text-[11px]" />
                        </FormField>
                        <FormField label="Özel Kod">
                          <Input size="small" value={form.ozelKod} onChange={(e) => set('ozelKod', e.target.value)} className="!text-[11px]" />
                        </FormField>
                        <FormField label="Döviz">
                          <Select
                            size="small"
                            value={form.dovizKodu}
                            onChange={(v) => set('dovizKodu', v)}
                            options={dovizler}
                            className="!w-full !text-[11px]"
                          />
                        </FormField>
                      </>
                    )}
                    <FormField label="Muh. Hesap">
                      <AutoComplete
                        size="small"
                        allowClear
                        value={form.muhasebeHesapKodu || undefined}
                        onSearch={setHesapArama}
                        onChange={(v) => set('muhasebeHesapKodu', (v as string) ?? '')}
                        options={muhasebeHesapSecenekleri}
                        placeholder="Hesap planı kodu (100/102...)"
                        className="!w-full !text-[11px]"
                        popupMatchSelectWidth={380}
                      />
                    </FormField>
                    {id != null && (
                      <FormField label="Güncel Bakiye">
                        <span className="!text-[12px] !font-semibold !text-[#111]">
                          {form.muhasebeHesapKodu?.trim() ? fmtMoney(bakiye) || '0,00' : '—'}
                          {form.dovizKodu ? ` ${form.dovizKodu}` : ''}
                        </span>
                        <span className="!text-[10px] !text-gray-400">(bağlı muhasebe hesabının fiş hareketlerinden)</span>
                      </FormField>
                    )}
                    <FormField label="Açıklama">
                      <TextArea
                        size="small"
                        value={form.aciklama}
                        onChange={(e) => set('aciklama', e.target.value)}
                        rows={3}
                        className="!text-[11px]"
                      />
                    </FormField>
                  </div>
                </div>
              </Col>
            </Row>

            <KasaBankaHesapHareketleri id={id} muhasebeHesapKodu={form.muhasebeHesapKodu?.trim() ?? ''} />
          </div>
        </Spin>
      </div>
    </div>
  )
}

function KasaBankaHesapHareketleri({ id, muhasebeHesapKodu }: { id: number | null; muhasebeHesapKodu: string }) {
  const { message } = App.useApp()
  const [baslangic, setBaslangic] = useState<Dayjs | null>(dayjs().startOf('year'))
  const [bitis, setBitis] = useState<Dayjs | null>(dayjs())
  const [rows, setRows] = useState<KasaBankaHareketSatir[]>([])
  const [veriBakiye, setVeriBakiye] = useState<number>(0)
  const [loading, setLoading] = useState(false)

  const yukle = useCallback(async () => {
    if (!id || !muhasebeHesapKodu) {
      setRows([])
      setVeriBakiye(0)
      return
    }
    setLoading(true)
    try {
      const res = await kasaBankaHesapApi.hareketler(
        id,
        baslangic ? baslangic.format('YYYY-MM-DD') : undefined,
        bitis ? bitis.format('YYYY-MM-DD') : undefined,
      )
      setRows(res.satirlar)
      setVeriBakiye(res.bakiye)
    } catch {
      message.error('Hareketler yüklenemedi')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [id, muhasebeHesapKodu, baslangic, bitis, message])

  useEffect(() => {
    yukle()
  }, [yukle])

  const kolonlar = useMemo<ColDef<KasaBankaHareketSatir>[]>(
    () => [
      { headerName: 'Tarih', field: 'tarih', width: 100, valueFormatter: (p) => fmtDate(p.value) },
      {
        headerName: 'Fiş',
        field: 'fisTipi',
        width: 110,
        valueFormatter: (p) => (p.data ? `${p.data.fisTipi}/${String(p.data.fisNo).padStart(8, '0')}` : ''),
      },
      { headerName: 'Kaynak', field: 'kaynakEtiketi', width: 150 },
      { headerName: 'Açıklama', field: 'aciklama', flex: 1, minWidth: 180, valueFormatter: (p) => p.value ?? '' },
      { headerName: 'Borç', field: 'borc', width: 110, type: 'rightAligned', valueFormatter: (p) => fmtMoney(p.value) },
      { headerName: 'Alacak', field: 'alacak', width: 110, type: 'rightAligned', valueFormatter: (p) => fmtMoney(p.value) },
      { headerName: 'Bakiye', field: 'bakiye', width: 120, type: 'rightAligned', valueFormatter: (p) => fmtMoney(p.value) },
    ],
    [],
  )

  if (!id) return null

  return (
    <div className="!border !border-gray-200 !rounded-sm !p-3 !mt-3">
      <div className="!flex !items-center !justify-between !gap-2 !flex-wrap !mb-2">
        <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide">Hesap Hareketleri</div>
        <div className="!flex !items-center !gap-2 !flex-wrap">
          <span className="!text-[11px] !text-gray-600">
            Bakiye: <b>{fmtMoney(veriBakiye) || '0,00'}</b>
          </span>
          <DatePicker size="small" value={baslangic} onChange={setBaslangic} format="DD.MM.YYYY" placeholder="Başlangıç" allowClear />
          <DatePicker size="small" value={bitis} onChange={setBitis} format="DD.MM.YYYY" placeholder="Bitiş" allowClear />
          <Button size="small" icon={<ReloadOutlined />} onClick={yukle} loading={loading} disabled={!muhasebeHesapKodu}>
            Yenile
          </Button>
        </div>
      </div>
      {muhasebeHesapKodu ? (
        <DataGrid<KasaBankaHareketSatir>
          rowData={rows}
          columnDefs={kolonlar}
          height={240}
          exportFileName="kasa-banka-hareketleri"
          storageKey={`kasaBankaHesapHareketleri-${id}`}
        />
      ) : (
        <div className="!text-[11px] !text-[#9ca3af] !py-3 !text-center">
          Hareketleri ve gerçek bakiyeyi görmek için önce "Muh. Hesap" alanına bu hesabın hesap planı kodunu bağlayın
          (ör. 100-01-01-001 / 102-01-02-001).
        </div>
      )}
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
