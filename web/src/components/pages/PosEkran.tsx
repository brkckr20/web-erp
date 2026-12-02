'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { App, Button, Input, InputNumber, Modal, Select, Spin, Table } from 'antd'
import type { InputRef } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { cariHesapApi, type CariHesap, type CariHesapAdres } from '@/lib/cari-hesap-api'
import { malzemeApi, type Malzeme } from '@/lib/malzeme-api'
import { odemeSekliApi, type OdemeSekli } from '@/lib/odeme-sekli-api'
import { posApi, type PosAyar, type PosTarihceSatiri } from '@/lib/pos-api'
import { depoBazliStokApi, type DepoBazliStokSatir } from '@/lib/depo-bazli-stok-api'

const para = (v: number) => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v || 0)

interface SepetSatir {
  key: string
  malzemeId: number
  kod: string
  ad: string
  miktar: number
  birimFiyat: number
}

let kalemSayac = 0

interface Props {
  onOpenCariKarti?: (kod: string) => void
  onNewCari?: () => void
}

export default function PosEkran({ onOpenCariKarti, onNewCari }: Props) {
  const { message } = App.useApp()
  const [ayar, setAyar] = useState<PosAyar | null>(null)
  const [sekiller, setSekiller] = useState<OdemeSekli[]>([])
  const [cari, setCari] = useState<CariHesap | null>(null)
  const [cariAdres, setCariAdres] = useState<CariHesapAdres | null>(null)

  const [barkod, setBarkod] = useState('')
  const [sonOkuma, setSonOkuma] = useState<{ kod: string; ad: string } | null>(null)
  const [sepet, setSepet] = useState<SepetSatir[]>([])

  const [odemeler, setOdemeler] = useState<{ key: string; odemeSekliId: number; tutar: number }[]>([])
  const [odemeSekliId, setOdemeSekliId] = useState<number | undefined>(undefined)
  const [odemeTutar, setOdemeTutar] = useState<number | null>(null)

  const [saving, setSaving] = useState(false)
  const [musteriModal, setMusteriModal] = useState(false)
  const [urunModal, setUrunModal] = useState(false)
  const [stokModal, setStokModal] = useState(false)
  const [tarihceModal, setTarihceModal] = useState(false)

  const barkodRef = useRef<InputRef>(null)

  const toplam = useMemo(() => sepet.reduce((a, s) => a + s.miktar * s.birimFiyat, 0), [sepet])
  const odenen = useMemo(() => odemeler.reduce((a, o) => a + o.tutar, 0), [odemeler])
  const kalan = useMemo(() => Math.round((toplam - odenen) * 100) / 100, [toplam, odenen])

  useEffect(() => {
    posApi
      .ayarlar()
      .then(async (a) => {
        setAyar(a)
        if (a.cari) {
          try {
            const c = await cariHesapApi.getByKod(a.cari.kod)
            setCari(c)
            setCariAdres((await cariHesapApi.adresList(c.id).catch(() => []))[0] ?? null)
          } catch {
            /* kart yüklenemezse id/kod yeterli */
          }
        }
      })
      .catch(() => message.warning('POS ayarları alınamadı'))
    odemeSekliApi
      .list(true)
      .then((l) => {
        setSekiller(l)
        setOdemeSekliId(l[0]?.id)
      })
      .catch(() => setSekiller([]))
  }, [message])

  useEffect(() => {
    barkodRef.current?.focus()
  }, [barkod, sepet.length])

  const sepeteEkle = useCallback(
    (m: { id: number; kod: string; ad: string; fiyat: number | null }) => {
      setSepet((prev) => {
        const mevcut = prev.find((s) => s.malzemeId === m.id)
        if (mevcut) return prev.map((s) => (s === mevcut ? { ...s, miktar: s.miktar + 1 } : s))
        return [...prev, { key: `k${++kalemSayac}`, malzemeId: m.id, kod: m.kod, ad: m.ad, miktar: 1, birimFiyat: m.fiyat ?? 0 }]
      })
    },
    [],
  )

  const barkodOkut = useCallback(
    async (ham: string) => {
      const kod = ham.trim()
      setBarkod('')
      if (!kod) return
      try {
        const urun = await posApi.barkodAra(kod)
        setSonOkuma({ kod: urun.kod, ad: urun.ad })
        sepeteEkle(urun)
        if (urun.fiyat == null) message.warning(`${urun.kod} için satış fiyatı tanımlı değil — fiyatı elle girin`)
      } catch (e) {
        message.error((e as Error)?.message ?? 'Barkod bulunamadı')
        setSonOkuma(null)
      }
      setTimeout(() => barkodRef.current?.focus(), 0)
    },
    [sepeteEkle, message],
  )

  const satirSil = (key: string) => setSepet((prev) => prev.filter((s) => s.key !== key))

  const odemeEkle = () => {
    const tutar = Math.round(Number(odemeTutar ?? 0) * 100) / 100
    if (!odemeSekliId) {
      message.warning('Ödeme şekli seçin')
      return
    }
    if (!tutar || tutar <= 0) {
      message.warning('Ödeme tutarı girin')
      return
    }
    if (odenen + tutar > toplam + 0.001) {
      message.warning(`Kalan tutardan fazla ödeme girilemez (kalan: ${para(Math.max(0, kalan))})`)
      return
    }
    setOdemeler((prev) => [...prev, { key: `o${Date.now()}`, odemeSekliId, tutar }])
    setOdemeTutar(null)
    barkodRef.current?.focus()
  }

  const silOdeme = (key: string) => setOdemeler((prev) => prev.filter((o) => o.key !== key))

  const satisiTamamla = async () => {
    if (!sepet.length) {
      message.warning('Sepet boş')
      return
    }
    if (kalan !== 0) {
      message.warning(`Ödeme ile sepet eşit değil — kalan: ${para(kalan)}`)
      return
    }
    const hedefCari = ayar?.varsayilanCari ?? cari?.kod ?? null
    if (!cari?.kod && !hedefCari) {
      message.warning('Cari seçilmedi (varsayılan cari de tanımlı değil)')
      return
    }
    setSaving(true)
    try {
      const sonuc = await posApi.satis({
        cariHesapKodu: cari?.kod ?? hedefCari,
        kalemler: sepet.map((s) => ({ malzemeId: s.malzemeId, miktar: s.miktar, birimFiyat: s.birimFiyat })),
        odemeler: odemeler.map((o) => ({ odemeSekliId: o.odemeSekliId, tutar: o.tutar })),
      })
      message.success(`Satış tamam — İrsaliye No: ${sonuc.irsaliyeNo} (${para(sonuc.toplam)} ₺)`)
      setSepet([])
      setOdemeler([])
      setSonOkuma(null)
    } catch (e) {
      message.error((e as Error)?.message ?? 'Satış kaydedilemedi')
    } finally {
      setSaving(false)
    }
  }

  // ————— Müşteri modalı —————
  const [cariListe, setCariListe] = useState<CariHesap[]>([])
  const [cariArama, setCariArama] = useState('')
  const acMusteriModal = async (arama = '') => {
    setMusteriModal(true)
    try {
      setCariListe(await cariHesapApi.list(arama ? encodeURIComponent(arama) : undefined, 1, 200))
    } catch {
      setCariListe([])
    }
  }
  useEffect(() => {
    if (!musteriModal) return
    const t = setTimeout(() => {
      acMusteriModal(cariArama)
    }, 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cariArama])
  const cariSec = async (kayit: CariHesap) => {
    try {
      const c = await cariHesapApi.getByKod(kayit.kod)
      setCari(c)
      setCariAdres((await cariHesapApi.adresList(c.id).catch(() => []))[0] ?? null)
    } catch {
      setCari(kayit)
      setCariAdres(null)
    }
    setMusteriModal(false)
    barkodRef.current?.focus()
  }

  // ————— Ürün modalı —————
  const [malzemeler, setMalzemeler] = useState<Malzeme[]>([])
  const [urunArama, setUrunArama] = useState('')
  const acUrunModal = async () => {
    setUrunModal(true)
    if (malzemeler.length) return
    try {
      setMalzemeler(await malzemeApi.list())
    } catch {
      setMalzemeler([])
    }
  }
  const filtreliMalzemeler = useMemo(() => {
    const t = urunArama.toLocaleLowerCase('tr-TR')
    if (!t) return malzemeler.slice(0, 200)
    return malzemeler
      .filter((m) => `${m.kod} ${m.ad}`.toLocaleLowerCase('tr-TR').includes(t))
      .slice(0, 200)
  }, [malzemeler, urunArama])

  // ————— Stok modalı —————
  const [stokSatirlari, setStokSatirlari] = useState<DepoBazliStokSatir[]>([])
  const [stokMalzeme, setStokMalzeme] = useState<string>('')
  const acStokModal = async () => {
    setStokModal(true)
    setStokMalzeme(sepet[sepet.length - 1]?.kod ?? sonOkuma?.kod ?? '')
    if (!stokSatirlari.length) {
      try {
        setStokSatirlari(await depoBazliStokApi.list())
      } catch {
        setStokSatirlari([])
      }
    }
  }
  const filtreliStok = useMemo(() => {
    const t = stokMalzeme.trim().toLocaleLowerCase('tr-TR')
    if (!t) return stokSatirlari
    return stokSatirlari.filter(
      (s) => s.malzemeKod.toLocaleLowerCase('tr-TR').includes(t) || s.malzemeAd.toLocaleLowerCase('tr-TR').includes(t),
    )
  }, [stokSatirlari, stokMalzeme])

  // ————— Tarihçe modalı —————
  const [tarihce, setTarihce] = useState<PosTarihceSatiri[]>([])
  const acTarihceModal = async () => {
    if (!cari?.id) {
      message.warning('Önce müşteri seçin')
      return
    }
    setTarihceModal(true)
    try {
      setTarihce(await posApi.tarihce(cari.id))
    } catch {
      setTarihce([])
    }
  }

  const panelSinif = '!bg-white !border !border-gray-200 !rounded-sm !flex !flex-col !overflow-hidden'
  const ustBar = '!flex !flex-wrap !items-center !gap-1 !p-1.5 !border-b !border-gray-200 !flex-shrink-0'

  return (
    <div className="!h-full !flex !flex-col !gap-2 !p-2">
      <Spin
        spinning={saving}
        rootClassName="!flex-1 !min-h-0 !flex !flex-col [&_.ant-spin-container]:!flex-1 [&_.ant-spin-container]:!min-h-0 [&_.ant-spin-container]:!flex [&_.ant-spin-container]:!flex-col [&_.ant-spin-container]:!gap-2"
      >
      {/* Satır 1 */}
      <div className="!flex !gap-2" style={{ height: '50%', minHeight: 0 }}>
        {/* Kolon 1: Müşteri */}
        <div className={panelSinif} style={{ width: '30%', minWidth: 280 }}>
          <div className={ustBar}>
            <Button size="small" className="!text-[11px] !h-7" onClick={() => onNewCari?.()}>Yeni Müşteri</Button>
            <Button size="small" className="!text-[11px] !h-7" onClick={() => acMusteriModal(cari?.ad ?? '')}>Değiştir</Button>
            <Button size="small" type="primary" className="!text-[11px] !h-7" onClick={() => acMusteriModal('')}>Müşteri Ara</Button>
            <Button size="small" className="!text-[11px] !h-7" onClick={() => acMusteriModal('')}>Liste</Button>
            <Button size="small" className="!text-[11px] !h-7" onClick={acTarihceModal}>Tarihçe</Button>
          </div>
          <div className="!p-2 !flex !flex-col !gap-1 !text-[12px] !min-h-0 !overflow-auto">
            {cari ? (
              <>
                <div><span className="!text-[#9ca3af]">Kodu:</span>{' '}
                  <a className="!text-[#f57c00]" onClick={() => onOpenCariKarti?.(cari.kod)}>{cari.kod}</a>
                </div>
                <div><span className="!text-[#9ca3af]">Adı:</span> {cari.ad}</div>
                <div><span className="!text-[#9ca3af]">Telefon:</span> {cariAdres?.telefon ?? '-'}</div>
                <div><span className="!text-[#9ca3af]">Adres:</span> {[cariAdres?.adres1, cariAdres?.adres2].filter(Boolean).join(' ') || '-'}</div>
              </>
            ) : (
              <div className="!text-[11px] !text-[#9ca3af]">Müşteri seçilmedi — satış varsayılan cariye işlenir: {ayar?.varsayilanCari ?? '(tanımsız)'}</div>
            )}
          </div>
        </div>

        {/* Kolon 2: Barkod / ürün */}
        <div className={panelSinif} style={{ width: '30%', minWidth: 280 }}>
          <div className={ustBar}>
            <Button size="small" className="!text-[11px] !h-7" onClick={acStokModal}>Stok Durumu</Button>
            <Button size="small" className="!text-[11px] !h-7" onClick={acUrunModal}>Ürün Listesi</Button>
          </div>
          <div className="!p-2 !flex !flex-col !gap-2">
            <Input
              ref={barkodRef}
              size="large"
              value={barkod}
              onChange={(e) => setBarkod(e.target.value)}
              onPressEnter={() => barkodOkut(barkod)}
              placeholder="Barkod okutun veya kod yazıp Enter..."
              className="!text-[13px]"
              allowClear
            />
            {sonOkuma ? (
              <div className="!border !border-amber-200 !bg-amber-50 !rounded-sm !p-2">
                <div className="!text-[14px] !font-bold">{sonOkuma.kod}</div>
                <div className="!text-[12px] !text-[#374151]">{sonOkuma.ad}</div>
                <div className="!text-[10px] !text-[#9ca3af] !mt-1">Sepete eklendi — miktar artırmak için tekrar okutun</div>
              </div>
            ) : (
              <div className="!text-[11px] !text-[#9ca3af]">Okutulan ürünün kodu ve adı burada görünür.</div>
            )}
          </div>
        </div>

        {/* Kolon 3: Sepet */}
        <div className={panelSinif} style={{ width: '40%', minWidth: 360 }}>
          <div className={`${ustBar} !justify-between`}>
            <span className="!text-[10px] !font-bold !uppercase !text-[#333]">Satır Listesi</span>
            <span className="!text-[11px] !font-bold !mr-1">Toplam: {para(toplam)} ₺</span>
          </div>
          <div className="!flex-1 !min-h-0 !overflow-auto">
            {sepet.length === 0 ? (
              <div className="!p-3 !text-[11px] !text-[#9ca3af]">Barkod okutarak veya Ürün Listesi&apos;nden ürün ekleyin.</div>
            ) : (
              sepet.map((s) => (
                <div key={s.key} className="!flex !items-center !gap-1.5 !px-2 !py-1.5 !border-b !border-gray-100 hover:!bg-amber-50">
                  <div className="!flex-1 !min-w-0">
                    <span className="!text-[11px] !font-bold !text-[#f57c00]">{s.kod}</span>{' '}
                    <span className="!text-[11px] !text-[#374151]">{s.ad}</span>
                  </div>
                  <InputNumber
                    size="small"
                    min={1}
                    value={s.miktar}
                    onChange={(v) => setSepet((p) => p.map((x) => (x.key === s.key ? { ...x, miktar: Math.max(1, Number(v ?? 1)) } : x)))}
                    className="!w-14"
                  />
                  <span className="!text-[10px] !text-gray-400">×</span>
                  <InputNumber
                    size="small"
                    min={0}
                    step={0.01}
                    value={s.birimFiyat}
                    onChange={(v) => setSepet((p) => p.map((x) => (x.key === s.key ? { ...x, birimFiyat: Number(v ?? 0) } : x)))}
                    className="!w-[76px]"
                  />
                  <div className="!w-[84px] !text-right !text-[12px] !font-bold">{para(s.miktar * s.birimFiyat)}</div>
                  <Button danger size="small" type="text" onClick={() => satirSil(s.key)}>✕</Button>
                </div>
              ))
            )}
          </div>
          {sepet.length > 0 && (
            <div className="!flex !items-center !justify-between !px-2 !py-1.5 !border-t !border-gray-300 !bg-gray-50 !flex-shrink-0">
              <span className="!text-[11px] !font-bold !uppercase">GENEL TOPLAM</span>
              <span className="!text-[14px] !font-bold">{para(toplam)} ₺</span>
            </div>
          )}
        </div>
      </div>

      {/* Satır 2: ödeme alanı (şimdilik sade) */}
      <div className={panelSinif} style={{ flex: '1 1 50%', minHeight: 0 }}>
        <div className={ustBar}>
          <span className="!text-[10px] !font-bold !uppercase !text-[#333] !mr-2">Ödeme</span>
          <Select
            size="small"
            value={odemeSekliId}
            onChange={setOdemeSekliId}
            placeholder="Ödeme şekli"
            style={{ width: 200 }}
            className="!text-[11px]"
            options={sekiller.map((s) => ({ value: s.id, label: `${s.kod} - ${s.ad}${s.kasaTipi ? ' (Kasa)' : ''}` }))}
          />
          <InputNumber
            size="small"
            style={{ width: 130 }}
            min={0}
            step={0.01}
            value={odemeTutar ?? (toplam > 0 ? Math.max(0, kalan) : null)}
            onChange={(v) => setOdemeTutar(v == null ? null : Number(v))}
            placeholder="Tutar"
          />
          <Button size="small" className="!text-[11px] !h-7" onClick={odemeEkle}>Ödeme Ekle</Button>
          <span className="!text-[11px] !ml-2">
           Toplam: <b>{para(toplam)}</b> &nbsp; Kalan: <b className={kalan > 0 ? '!text-red-600' : '!text-green-700'}>{para(kalan)}</b>
          </span>
        </div>
        <div className="!flex !flex-col !flex-1 !min-h-0">
          {odemeler.length > 0 && (
            <div className="!px-3 !pt-2">
              <Table
                size="small"
                pagination={false}
                dataSource={odemeler}
                rowKey="key"
                columns={
                  [
                    {
                      title: 'Ödeme Şekli',
                      key: 'sekil',
                      render: (_, r: (typeof odemeler)[number]) => sekiller.find((s) => s.id === r.odemeSekliId)?.ad ?? '-',
                    },
                    { title: 'Tutar', dataIndex: 'tutar', width: 130, align: 'right', render: (v: number) => para(v) },
                    { title: '', key: 'sil', width: 40, render: (_, r: (typeof odemeler)[number]) => <Button danger size="small" type="text" onClick={() => silOdeme(r.key)}>✕</Button> },
                  ] as ColumnsType<(typeof odemeler)[number]>
                }
              />
            </div>
          )}
          <div className="!flex-1" />
          <div className="!flex !justify-end !p-3 !border-t !border-gray-100">
            <Button
              type="primary"
              size="large"
              loading={saving}
              disabled={!sepet.length || kalan !== 0}
              onClick={satisiTamamla}
              className="!text-[14px] !font-bold"
            >
              SATIŞI TAMAMLA — {para(toplam)} ₺
            </Button>
          </div>
        </div>
      </div>
      </Spin>

      {/* Müşteri modalı */}
      <Modal open={musteriModal} title="Müşteri Ara / Liste" onCancel={() => setMusteriModal(false)} footer={null} width={640} destroyOnHidden>
        <Input.Search placeholder="Kod veya ada göre ara" value={cariArama} onChange={(e) => setCariArama(e.target.value)} className="!mb-2" />
        <Table
          size="small"
          rowKey="id"
          dataSource={cariListe}
          pagination={{ pageSize: 8, showSizeChanger: false }}
          columns={
            [
              { title: 'Kod', dataIndex: 'kod', width: 130 },
              { title: 'Ad', dataIndex: 'ad' },
              { title: 'Telefon', dataIndex: 'telefon', width: 130 },
              {
                title: '',
                key: 'sec',
                width: 70,
                render: (_: unknown, r: CariHesap) => <Button size="small" type="primary" onClick={() => cariSec(r)}>Seç</Button>,
              },
            ] as ColumnsType<CariHesap>
          }
          onRow={(r) => ({ onDoubleClick: () => cariSec(r), style: { cursor: 'pointer' } })}
        />
      </Modal>

      {/* Ürün modalı */}
      <Modal open={urunModal} title="Ürün Listesi" onCancel={() => setUrunModal(false)} footer={null} width={680} destroyOnHidden>
        <Input.Search placeholder="Kod veya ada göre ara" value={urunArama} onChange={(e) => setUrunArama(e.target.value)} className="!mb-2" />
        <Table
          size="small"
          rowKey="id"
          dataSource={filtreliMalzemeler}
          pagination={{ pageSize: 8, showSizeChanger: false }}
          columns={
            [
              { title: 'Kod', dataIndex: 'kod', width: 150 },
              { title: 'Ad', dataIndex: 'ad', ellipsis: true },
              {
                title: '',
                key: 'ek',
                width: 90,
                render: (_: unknown, m: Malzeme) => (
                  <Button size="small" onClick={() => sepeteEkle({ id: m.id, kod: m.kod, ad: m.ad, fiyat: null })}>Sepete Ekle</Button>
                ),
              },
            ] as ColumnsType<Malzeme>
          }
          onRow={(m) => ({ onDoubleClick: () => sepeteEkle({ id: m.id, kod: m.kod, ad: m.ad, fiyat: null }) })}
        />
      </Modal>

      {/* Stok modalı */}
      <Modal open={stokModal} title="Stok Durumu" onCancel={() => setStokModal(false)} footer={null} width={720} destroyOnHidden>
        <Input placeholder="Malzeme kodu filtresi" value={stokMalzeme} onChange={(e) => setStokMalzeme(e.target.value)} className="!mb-2" />
        <Table
          size="small"
          rowKey={(r) => `${r.depoKod}-${r.malzemeKod}`}
          dataSource={filtreliStok}
          pagination={{ pageSize: 8, showSizeChanger: false }}
          columns={
            [
              { title: 'Depo', dataIndex: 'depoAd', width: 160 },
              { title: 'Malzeme', dataIndex: 'malzemeAd', ellipsis: true },
              { title: 'Kg', dataIndex: 'kg', width: 90, align: 'right', render: (v: number) => Math.round((v || 0) * 1000) / 1000 },
              { title: 'Mt', dataIndex: 'mt', width: 90, align: 'right', render: (v: number) => Math.round((v || 0) * 1000) / 1000 },
              { title: 'Adet', dataIndex: 'adet', width: 90, align: 'right' },
            ] as ColumnsType<DepoBazliStokSatir>
          }
        />
      </Modal>

      {/* Tarihçe modalı */}
      <Modal open={tarihceModal} title={`Satış Geçmişi — ${cari?.ad ?? ''}`} onCancel={() => setTarihceModal(false)} footer={null} width={560} destroyOnHidden>
        <Table
          size="small"
          rowKey="id"
          dataSource={tarihce}
          pagination={{ pageSize: 8, showSizeChanger: false }}
          columns={
            [
              { title: 'Tarih', dataIndex: 'irsaliyeTarihi', width: 150, render: (v: string) => new Date(v).toLocaleString('tr-TR') },
              { title: 'İrsaliye No', dataIndex: 'irsaliyeNo', width: 120 },
              { title: 'Kalem', dataIndex: 'kalemSayisi', width: 80, align: 'right' },
              { title: 'Toplam', dataIndex: 'toplam', width: 120, align: 'right', render: (v: number) => para(v) },
            ] as ColumnsType<PosTarihceSatiri>
          }
        />
      </Modal>
    </div>
  )
}
