'use client'

import { App, Button, DatePicker, Dropdown, Input, InputNumber, Modal, Select, Spin, Switch } from 'antd'
import type { MenuProps } from 'antd'
import { DeleteOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { useState, useEffect, useMemo } from 'react'
import dayjs, { type Dayjs } from 'dayjs'
import type { ColDef } from 'ag-grid-community'
import DataGrid from '@/components/shared/DataGrid'
import { kampanyaApi, KAMPANYA_TIP_AD, type Kampanya, type KampanyaKayit, type KampanyaTipi } from '@/lib/kampanya-api'
import { extractApiMessage } from '@/lib/error-message'

interface Row {
  key: string
  id: number
  kod: string
  ad: string
  tipAd: string
  detay: string
  gruplar: string
  aralik: string
  minSepet: number | null
  sira: number
  aktif: boolean
}

const bosForm = {
  ad: '',
  tip: 'yuzde' as KampanyaTipi,
  yuzdeOrani: null as number | null,
  indirimTutari: null as number | null,
  alimAdedi: 3,
  odemeAdedi: 2,
  minSepetTutari: null as number | null,
  tarih: null as [Dayjs, Dayjs] | null,
  sira: 0,
  aktif: true,
  aciklama: '',
  kampanyaGruplari: [] as string[],
}

function detayMetni(k: Kampanya): string {
  if (k.tip === 'yuzde') return k.yuzdeOrani != null ? `%${k.yuzdeOrani}` : '—'
  if (k.tip === 'tutar') return k.indirimTutari != null ? `${k.indirimTutari.toLocaleString('tr-TR')} ₺` : '—'
  return k.alimAdedi && k.odemeAdedi ? `${k.alimAdedi} Al ${k.odemeAdedi} Öde` : '—'
}

export default function KampanyaTanilari() {
  const { message, modal } = App.useApp()
  const [data, setData] = useState<Row[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)

  const [modalAcik, setModalAcik] = useState(false)
  const [duzenlemeId, setDuzenlemeId] = useState<number | null>(null)
  const [form, setForm] = useState(bosForm)
  const [kodBilgisi, setKodBilgisi] = useState<string | null>(null)
  const [kaydediyor, setKaydediyor] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const liste = await kampanyaApi.list()
      setData(
        liste.map((k) => ({
          key: String(k.id),
          id: k.id,
          kod: k.kod,
          ad: k.ad,
          tipAd: KAMPANYA_TIP_AD[k.tip],
          detay: detayMetni(k),
          gruplar: k.kampanyaGruplari.length ? k.kampanyaGruplari.join(', ') : 'Tüm ürünler',
          aralik:
            k.baslangic || k.bitis
              ? `${k.baslangic ? dayjs(k.baslangic).format('DD.MM.YYYY') : '...'} – ${k.bitis ? dayjs(k.bitis).format('DD.MM.YYYY') : '...'}`
              : 'Sınırsız',
          minSepet: k.minSepetTutari,
          sira: k.sira,
          aktif: k.aktif,
        })),
      )
    } catch {
      setData([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const t = setTimeout(load, 0)
    return () => clearTimeout(t)
  }, [])

  const yeni = () => {
    setDuzenlemeId(null)
    setForm(bosForm)
    setKodBilgisi('(kayıtta otomatik üretilir)')
    setModalAcik(true)
  }

  const duzenle = async (id: number) => {
    const liste = await kampanyaApi.list()
    const k = liste.find((x) => x.id === id)
    if (!k) return
    setDuzenlemeId(id)
    setForm({
      ad: k.ad,
      tip: k.tip,
      yuzdeOrani: k.yuzdeOrani,
      indirimTutari: k.indirimTutari,
      alimAdedi: k.alimAdedi ?? 3,
      odemeAdedi: k.odemeAdedi ?? 2,
      minSepetTutari: k.minSepetTutari,
      tarih: k.baslangic || k.bitis ? [k.baslangic ? dayjs(k.baslangic) : dayjs(), k.bitis ? dayjs(k.bitis) : dayjs()] : null,
      sira: k.sira,
      aktif: k.aktif,
      aciklama: k.aciklama ?? '',
      kampanyaGruplari: k.kampanyaGruplari,
    })
    setKodBilgisi(k.kod)
    setModalAcik(true)
  }

  const sil = (id: number) => {
    const k = data.find((r) => r.id === id)
    if (!k) return
    modal.confirm({
      title: 'Kampanyayı sil',
      content: `"${k.ad}" kalıcı olarak silinecek. Onaylıyor musunuz?`,
      okText: 'Sil',
      okButtonProps: { danger: true },
      cancelText: 'Vazgeç',
      onOk: async () => {
        try {
          const sonuc = await kampanyaApi.sil(id)
          message.success(sonuc.mesaj)
          if (selectedId === id) setSelectedId(null)
          load()
        } catch (e) {
          message.error(extractApiMessage(e, 'Kampanya silinemedi'))
        }
      },
    })
  }

  const kaydet = async () => {
    if (!form.ad.trim()) {
      message.warning('Kampanya adı zorunludur')
      return
    }
    if (form.tip === 'yuzde' && (!form.yuzdeOrani || form.yuzdeOrani <= 0 || form.yuzdeOrani > 100)) {
      message.warning('İndirim oranı %0-100 arasında olmalıdır')
      return
    }
    if (form.tip === 'tutar' && (!form.indirimTutari || form.indirimTutari <= 0)) {
      message.warning('İndirim tutarı giriniz')
      return
    }
    if (form.tip === 'xAlYOde' && (!form.alimAdedi || !form.odemeAdedi || form.alimAdedi <= form.odemeAdedi)) {
      message.warning('Alım adedi, ödeme adedinden büyük olmalıdır (örn. 3 Al 2 Öde)')
      return
    }
    setKaydediyor(true)
    try {
      const dto: KampanyaKayit = {
        ad: form.ad.trim(),
        tip: form.tip,
        yuzdeOrani: form.tip === 'yuzde' ? form.yuzdeOrani : null,
        indirimTutari: form.tip === 'tutar' ? form.indirimTutari : null,
        alimAdedi: form.tip === 'xAlYOde' ? form.alimAdedi : null,
        odemeAdedi: form.tip === 'xAlYOde' ? form.odemeAdedi : null,
        minSepetTutari: form.minSepetTutari,
        baslangic: form.tarih?.[0]?.format('YYYY-MM-DD') ?? null,
        bitis: form.tarih?.[1]?.format('YYYY-MM-DD') ?? null,
        sira: form.sira,
        aktif: form.aktif,
        aciklama: form.aciklama.trim() || null,
        kampanyaGruplari: form.kampanyaGruplari.map((g) => g.trim()).filter(Boolean),
      }
      await kampanyaApi.kaydet(dto, duzenlemeId ?? undefined)
      message.success(duzenlemeId ? 'Kampanya güncellendi' : 'Kampanya oluşturuldu')
      setModalAcik(false)
      load()
    } catch (e) {
      message.error(extractApiMessage(e, 'Kampanya kaydedilemedi'))
    } finally {
      setKaydediyor(false)
    }
  }

  const contextMenuItems: MenuProps['items'] = [
    { key: 'duzenle', label: 'Düzenle', onClick: () => selectedId && duzenle(selectedId) },
    { key: 'sil', label: 'Sil', icon: <DeleteOutlined />, danger: true, disabled: !selectedId, onClick: () => selectedId && sil(selectedId) },
  ]

  const columns = useMemo<ColDef<Row>[]>(
    () => [
      { headerName: 'Kodu', field: 'kod', width: 110, cellStyle: { color: '#f57c00', fontWeight: 500 } },
      { headerName: 'Adı', field: 'ad', flex: 1, minWidth: 180 },
      { headerName: 'Tip', field: 'tipAd', width: 150 },
      { headerName: 'İndirim', field: 'detay', width: 120 },
      { headerName: 'Kapsam', field: 'gruplar', width: 180, valueFormatter: (p) => p.value || 'Tüm ürünler' },
      { headerName: 'Geçerlilik', field: 'aralik', width: 150 },
      {
        headerName: 'Min. Sepet',
        field: 'minSepet',
        width: 110,
        type: 'rightAligned',
        valueFormatter: (p) => (p.value != null ? `${Number(p.value).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺` : '—'),
      },
      { headerName: 'Sıra', field: 'sira', width: 70, type: 'rightAligned' },
      { headerName: 'Aktif', field: 'aktif', width: 80, valueFormatter: (p) => (p.value ? 'Evet' : 'Hayır') },
    ],
    [],
  )

  return (
    <Dropdown menu={{ items: contextMenuItems }} trigger={['contextMenu']}>
      <div className="!p-3 !h-full !flex !flex-col">
        <div className="!flex !items-center !justify-between !mb-3 !flex-shrink-0">
          <div className="!flex !items-center !gap-3">
            <div className="!text-[10px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider">POS Kampanya Tanımları</div>
            <span className="!inline-flex !items-center !px-2 !py-0.5 !rounded-full !bg-amber-50 !border !border-amber-200 !text-[10px] !font-bold !text-amber-700">
              DEMO — backend bağlantısı bekliyor
            </span>
          </div>
          <div className="!flex !items-center !gap-1.5">
            <Button size="small" icon={<ReloadOutlined />} onClick={load} className="!text-[11px] !h-7" />
            <Button size="small" danger icon={<DeleteOutlined />} disabled={!selectedId} onClick={() => selectedId && sil(selectedId)} className="!text-[11px] !h-7">
              Sil
            </Button>
            <Button size="small" type="primary" icon={<PlusOutlined />} onClick={yeni} className="!text-[11px] !h-7">
              Yeni
            </Button>
          </div>
        </div>
        <div className="!bg-white !rounded-sm !flex-1 !min-h-0" style={{ minHeight: 300 }}>
          <Spin spinning={loading} classNames={{ root: '!h-full [&_.ant-spin-container]:!h-full' }}>
            <DataGrid
              rowData={data}
              columnDefs={columns}
              domLayout="normal"
              exportFileName="kampanya-tanimlari"
              rowSelection="single"
              onSelectionChanged={(e) => setSelectedId(e.api.getSelectedRows()[0]?.id ?? null)}
              onRowDoubleClicked={(e) => e.data && duzenle(e.data.id)}
            />
          </Spin>
        </div>

        <Modal
          title={duzenlemeId ? `Kampanya Düzenle (${kodBilgisi})` : 'Yeni Kampanya'}
          open={modalAcik}
          onOk={kaydet}
          onCancel={() => setModalAcik(false)}
          okText="Kaydet"
          cancelText="Vazgeç"
          confirmLoading={kaydediyor}
          width={560}
        >
          <div className="!flex !flex-col !gap-3 !pt-2">
            <div className="!flex !gap-3">
              <div className="!flex-1">
                <div className="!text-[11px] !font-semibold !mb-1">Adı *</div>
                <Input value={form.ad} onChange={(e) => setForm({ ...form, ad: e.target.value })} placeholder="örn. Yaz Sezonu %20" />
              </div>
              <div style={{ width: 190 }}>
                <div className="!text-[11px] !font-semibold !mb-1">Tip *</div>
                <Select
                  className="!w-full"
                  value={form.tip}
                  onChange={(v) => setForm({ ...form, tip: v })}
                  options={(Object.keys(KAMPANYA_TIP_AD) as KampanyaTipi[]).map((t) => ({ value: t, label: KAMPANYA_TIP_AD[t] }))}
                />
              </div>
            </div>

            {form.tip === 'yuzde' && (
              <div>
                <div className="!text-[11px] !font-semibold !mb-1">İndirim Oranı (%) *</div>
                <InputNumber className="!w-full" min={0.01} max={100} step={1} value={form.yuzdeOrani} onChange={(v) => setForm({ ...form, yuzdeOrani: v })} placeholder="örn. 20" suffix="%" />
              </div>
            )}
            {form.tip === 'tutar' && (
              <div>
                <div className="!text-[11px] !font-semibold !mb-1">İndirim Tutarı (₺) *</div>
                <InputNumber className="!w-full" min={0.01} value={form.indirimTutari} onChange={(v) => setForm({ ...form, indirimTutari: v })} placeholder="örn. 50" />
              </div>
            )}
            {form.tip === 'xAlYOde' && (
              <div className="!flex !gap-3">
                <div className="!flex-1">
                  <div className="!text-[11px] !font-semibold !mb-1">Alım Adedi (X) *</div>
                  <InputNumber className="!w-full" min={2} value={form.alimAdedi} onChange={(v) => setForm({ ...form, alimAdedi: Number(v) || 0 })} />
                </div>
                <div className="!flex-1">
                  <div className="!text-[11px] !font-semibold !mb-1">Ödeme Adedi (Y) *</div>
                  <InputNumber className="!w-full" min={1} value={form.odemeAdedi} onChange={(v) => setForm({ ...form, odemeAdedi: Number(v) || 0 })} />
                </div>
              </div>
            )}

            <div className="!flex !gap-3">
              <div className="!flex-1">
                <div className="!text-[11px] !font-semibold !mb-1">Min. Sepet Tutarı (₺)</div>
                <InputNumber className="!w-full" min={0} value={form.minSepetTutari} onChange={(v) => setForm({ ...form, minSepetTutari: v })} placeholder="koşul yok" />
              </div>
              <div className="!flex-1">
                <div className="!text-[11px] !font-semibold !mb-1">Geçerlilik Aralığı</div>
                <DatePicker.RangePicker className="!w-full" value={form.tarih} onChange={(v) => setForm({ ...form, tarih: v as [Dayjs, Dayjs] | null })} placeholder={['Başlangıç', 'Bitiş']} />
              </div>
            </div>

            <div>
              <div className="!text-[11px] !font-semibold !mb-1">
                Kampanya Grubu Kapsamı <span className="!font-normal !text-gray-400">— boş = tüm ürünler; malzeme kartındaki &quot;Kampanya Grubu&quot; alanıyla eşleşir</span>
              </div>
              <Select
                mode="tags"
                className="!w-full"
                value={form.kampanyaGruplari}
                onChange={(v) => setForm({ ...form, kampanyaGruplari: v })}
                placeholder="örn. Yaz2026, IndirimA (Enter ile ekleyin)"
                tokenSeparators={[',']}
              />
            </div>

            <div>
              <div className="!text-[11px] !font-semibold !mb-1">Açıklama</div>
              <Input.TextArea rows={2} value={form.aciklama} onChange={(e) => setForm({ ...form, aciklama: e.target.value })} />
            </div>

            <div className="!flex !items-center !gap-6">
              <div className="!flex !items-center !gap-2">
                <span className="!text-[11px] !font-semibold">Aktif</span>
                <Switch size="small" checked={form.aktif} onChange={(v) => setForm({ ...form, aktif: v })} />
              </div>
              <div className="!flex !items-center !gap-2">
                <span className="!text-[11px] !font-semibold">Uygulama Sırası</span>
                <InputNumber size="small" min={0} value={form.sira} onChange={(v) => setForm({ ...form, sira: Number(v) || 0 })} />
                <span className="!text-[10px] !text-gray-400">küçük numara önce uygulanır (üst üste)</span>
              </div>
            </div>
          </div>
        </Modal>
      </div>
    </Dropdown>
  )
}
