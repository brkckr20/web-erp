'use client'

import { App, Button, Dropdown, Input, InputNumber, Modal, Select, Spin, Switch } from 'antd'
import type { MenuProps } from 'antd'
import { DeleteOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { useState, useEffect, useMemo } from 'react'
import type { ColDef } from 'ag-grid-community'
import DataGrid from '@/components/shared/DataGrid'
import { posApi, type PosTerminal, type PosTerminalKayit } from '@/lib/pos-api'
import { depoApi, type Depo } from '@/lib/depo-api'
import { kasaBankaHesapApi, type KasaBankaHesap } from '@/lib/kasa-banka-hesap-api'
import { extractApiMessage } from '@/lib/error-message'

interface Row {
  key: string
  id: number
  kod: string
  ad: string
  depoAd: string | null
  kasaKodu: string | null
  varsayilanCari: string | null
  aktif: boolean
  sira: number
}

const bosForm = { ad: '', depoId: null as number | null, kasaKodu: null as string | null, varsayilanCari: '', aktif: true, sira: 0 }

export default function PosTerminalleriListesi() {
  const { message, modal } = App.useApp()
  const [data, setData] = useState<Row[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [depolar, setDepolar] = useState<Depo[]>([])
  const [kasaListesi, setKasaListesi] = useState<KasaBankaHesap[]>([])

  const [modalAcik, setModalAcik] = useState(false)
  const [duzenlemeId, setDuzenlemeId] = useState<number | null>(null)
  const [form, setForm] = useState(bosForm)
  const [kodBilgisi, setKodBilgisi] = useState<string | null>(null)
  const [kaydediyor, setKaydediyor] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const list = await posApi.terminaller()
      setData(
        list.map((t: PosTerminal) => ({
          key: String(t.id),
          id: t.id,
          kod: t.kod,
          ad: t.ad,
          depoAd: t.depo ? `${t.depo.kod} ${t.depo.ad}` : null,
          kasaKodu: t.kasaKodu,
          varsayilanCari: t.varsayilanCari,
          aktif: t.aktif,
          sira: t.sira,
        })),
      )
    } catch {
      setData([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    depoApi.list().then((l) => setDepolar(l.filter((d) => d.durum))).catch(() => setDepolar([]))
    kasaBankaHesapApi.list('kasa').then((l) => setKasaListesi(l.filter((k) => k.kullanimda))).catch(() => setKasaListesi([]))
  }, [])

  const yeni = () => {
    setDuzenlemeId(null)
    setForm(bosForm)
    setKodBilgisi('(kayıtta otomatik üretilir)')
    setModalAcik(true)
  }

  const duzenle = (id: number) => {
    const t = data.find((r) => r.id === id)
    if (!t) return
    setDuzenlemeId(id)
    setForm({ ad: t.ad, depoId: depolar.find((d) => `${d.kod} ${d.ad}` === t.depoAd)?.id ?? null, kasaKodu: t.kasaKodu, varsayilanCari: t.varsayilanCari ?? '', aktif: t.aktif, sira: t.sira })
    setKodBilgisi(t.kod)
    setModalAcik(true)
  }

  const sil = (id: number) => {
    const t = data.find((r) => r.id === id)
    if (!t) return
    modal.confirm({
      title: 'Terminali sil',
      content: `"${t.ad}" kalıcı olarak silinecek. Onaylıyor musunuz?`,
      okText: 'Sil',
      okButtonProps: { danger: true },
      cancelText: 'Vazgeç',
      onOk: async () => {
        try {
          const sonuc = await posApi.terminalSil(id)
          message.success(sonuc.mesaj)
          if (selectedId === id) setSelectedId(null)
          load()
        } catch (e) {
          message.error(extractApiMessage(e, 'Terminal silinemedi'))
        }
      },
    })
  }

  const kaydet = async () => {
    if (!form.ad.trim()) {
      message.warning('Terminal adı zorunludur')
      return
    }
    setKaydediyor(true)
    try {
      const dto: PosTerminalKayit = {
        ad: form.ad.trim(),
        depoId: form.depoId,
        kasaKodu: form.kasaKodu,
        varsayilanCari: form.varsayilanCari.trim() || null,
        aktif: form.aktif,
        sira: form.sira,
      }
      await posApi.terminalKaydet(dto, duzenlemeId ?? undefined)
      message.success(duzenlemeId ? 'Terminal güncellendi' : 'Terminal oluşturuldu')
      setModalAcik(false)
      load()
    } catch (e) {
      message.error(extractApiMessage(e, 'Terminal kaydedilemedi'))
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
      { headerName: 'Kodu', field: 'kod', width: 100, cellStyle: { color: '#f57c00', fontWeight: 500 } },
      { headerName: 'Adı', field: 'ad', flex: 1, minWidth: 180 },
      { headerName: 'Depo', field: 'depoAd', width: 200, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Kasa', field: 'kasaKodu', width: 130, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Varsayılan Cari', field: 'varsayilanCari', width: 150, valueFormatter: (p) => p.value || '-' },
      { headerName: 'Sıra', field: 'sira', width: 70, type: 'rightAligned' },
      { headerName: 'Aktif', field: 'aktif', width: 80, valueFormatter: (p) => (p.value ? 'Evet' : 'Hayır') },
    ],
    [],
  )

  return (
    <Dropdown menu={{ items: contextMenuItems }} trigger={['contextMenu']}>
      <div className="!p-3 !h-full !flex !flex-col">
        <div className="!flex !items-center !justify-between !mb-3 !flex-shrink-0">
          <div className="!text-[10px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider">POS Terminal Tanımları</div>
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
              exportFileName="pos-terminalleri"
              rowSelection="single"
              onSelectionChanged={(e) => setSelectedId(e.api.getSelectedRows()[0]?.id ?? null)}
              onRowDoubleClicked={(e) => e.data && duzenle(e.data.id)}
            />
          </Spin>
        </div>

        <Modal
          title={duzenlemeId ? `Terminal Düzenle (${kodBilgisi})` : 'Yeni POS Terminali'}
          open={modalAcik}
          onOk={kaydet}
          onCancel={() => setModalAcik(false)}
          okText="Kaydet"
          cancelText="Vazgeç"
          confirmLoading={kaydediyor}
          width={460}
        >
          <div className="!flex !flex-col !gap-3 !pt-2">
            <div>
              <div className="!text-[11px] !font-semibold !mb-1">Adı *</div>
              <Input value={form.ad} onChange={(e) => setForm({ ...form, ad: e.target.value })} placeholder="örn. AVM Kasa 1" />
            </div>
            <div>
              <div className="!text-[11px] !font-semibold !mb-1">Bağlı Depo</div>
              <Select
                allowClear
                className="!w-full"
                value={form.depoId ?? undefined}
                onChange={(v) => setForm({ ...form, depoId: v ?? null })}
                placeholder="Satış fişinin yazılacağı depo"
                options={depolar.map((d) => ({ value: d.id, label: `${d.kod} - ${d.ad}` }))}
              />
            </div>
            <div>
              <div className="!text-[11px] !font-semibold !mb-1">Kasa Hesabı</div>
              <Select
                allowClear
                showSearch
                className="!w-full"
                value={form.kasaKodu ?? undefined}
                onChange={(v) => setForm({ ...form, kasaKodu: v ?? null })}
                placeholder="POS varsayılan kasasını ezer"
                options={kasaListesi.map((k) => ({ value: k.kod, label: `${k.kod} - ${k.ad}` }))}
              />
            </div>
            <div>
              <div className="!text-[11px] !font-semibold !mb-1">Varsayılan Cari Kodu</div>
              <Input value={form.varsayilanCari} onChange={(e) => setForm({ ...form, varsayilanCari: e.target.value })} placeholder="örn. PM00000001 (perakende cari)" />
            </div>
            <div className="!flex !items-center !gap-6">
              <div className="!flex !items-center !gap-2">
                <span className="!text-[11px] !font-semibold">Aktif</span>
                <Switch size="small" checked={form.aktif} onChange={(v) => setForm({ ...form, aktif: v })} />
              </div>
              <div className="!flex !items-center !gap-2">
                <span className="!text-[11px] !font-semibold">Sıra</span>
                <InputNumber size="small" min={0} value={form.sira} onChange={(v) => setForm({ ...form, sira: Number(v) || 0 })} />
              </div>
            </div>
          </div>
        </Modal>
      </div>
    </Dropdown>
  )
}
