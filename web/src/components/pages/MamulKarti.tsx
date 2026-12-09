'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { App, AutoComplete, Button, Input, InputNumber, Modal, Select, Spin, Tabs } from 'antd'
import { DeleteOutlined, DownOutlined, HolderOutlined, PlusOutlined, SearchOutlined, UpOutlined } from '@ant-design/icons'
import CardToolbar, { createToolbarButtons } from '@/components/shared/CardToolbar'
import SearchableMarkaSelect from '@/components/shared/SearchableMarkaSelect'
import { mamulApi } from '@/lib/mamul-api'
import type { MamulDetay, MamulVaryantDto } from '@/lib/mamul-api'
import { renkApi, type CreateRenk, type Renk } from '@/lib/renk-api'
import { bedenApi, type Beden } from '@/lib/beden-api'
import { malzemeApi } from '@/lib/malzeme-api'
import { invalidateRenkCache } from '@/components/shared/SearchableRenkSelect'
import { useKirli } from '@/lib/kirli'
import { extractApiMessage } from '@/lib/error-message'

interface FormState {
  kod: string
  ad: string
  kategori: string
  sezon: string
  markaId: number | null
  kdvGenel: string | null
  kampanyaGrubu: string
  aciklama: string
}

const bosForm: FormState = { kod: '', ad: '', kategori: '', sezon: '', markaId: null, kdvGenel: '%20', kampanyaGrubu: '', aciklama: '' }

interface Hucre {
  fiyatMetni: string
  barkod: string
}

const hucreKey = (renkId: number, bedenId: number) => `${renkId}|${bedenId}`

const trSayi = (s: string): number | null => {
  const t = s.trim()
  if (!t) return null
  const n = Number(t.replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/** Kayıtlı sırayı esas alır; listede yeni çıkan id'ler sona eklenir. */
const sirala = (kayitli: number[] | undefined, gelenIds: number[]): number[] => {
  const gelen = [...new Set(gelenIds)]
  if (!kayitli || kayitli.length === 0) return gelen
  const bas = kayitli.filter((id) => gelen.includes(id))
  const kalan = gelen.filter((id) => !bas.includes(id))
  return [...bas, ...kalan]
}

const kdvOptions = ['%0', '%1', '%8', '%10', '%20'].map((v) => ({ value: v, label: v }))

const tabSinifi =
  '!px-3 !pt-2 !flex-1 !flex !flex-col !min-h-0 !overflow-hidden [&_.ant-tabs-content-holder]:!flex [&_.ant-tabs-content-holder]:!flex-col [&_.ant-tabs-content-holder]:!flex-1 [&_.ant-tabs-content-holder]:!min-h-0 [&_.ant-tabs-content-holder]:!overflow-hidden [&_.ant-tabs-content]:!flex-1 [&_.ant-tabs-content]:!min-h-0 [&_.ant-tabs-content]:!overflow-hidden [&_.ant-tabs-tabpane]:!h-full [&_.ant-tabs-tabpane]:!overflow-auto [&_.ant-tabs-nav]:!mb-2 [&_.ant-tabs-nav]:!border-b [&_.ant-tabs-nav]:!border-gray-200 [&_.ant-tabs-nav]:!flex-shrink-0 [&_.ant-tabs-tab]:!text-[11px] [&_.ant-tabs-tab]:!px-2 [&_.ant-tabs-tab]:!py-1 [&_.ant-tabs-tab]:!bg-[#E0E0E0] [&_.ant-tabs-tab]:!border [&_.ant-tabs-tab]:!border-gray-200 [&_.ant-tabs-tab]:!text-[#333] [&_.ant-tabs-tab-active]:!bg-white [&_.ant-tabs-tab-active]:!border-t-2 [&_.ant-tabs-tab-active]:!border-t-[#FF9933] [&_.ant-tabs-tab-active]:!text-[#FF9933] [&_.ant-tabs-ink-bar]:!hidden'

interface MamulKartiProps {
  id?: number
  isNew?: boolean
  onKirliChange?: (kirli: boolean) => void
}

export default function MamulKarti({ id, isNew, onKirliChange }: MamulKartiProps) {
  const { message, modal } = App.useApp()
  const [form, setForm] = useState<FormState>(bosForm)
  const [kayitId, setKayitId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const [renkler, setRenkler] = useState<Renk[]>([])
  const [bedenler, setBedenler] = useState<Beden[]>([])
  const [seciliRenkler, setSeciliRenkler] = useState<number[]>([])
  const [seciliBedenler, setSeciliBedenler] = useState<number[]>([])
  const [hucreler, setHucreler] = useState<Record<string, Hucre>>({})
  const [kategoriOncekler, setKategoriOncekler] = useState<string[]>([])
  const [topluFiyat, setTopluFiyat] = useState<number | null>(null)
  const [barkodOnek, setBarkodOnek] = useState('')
  const [barkodUretiliyor, setBarkodUretiliyor] = useState(false)
  const [renkEkleAcik, setRenkEkleAcik] = useState(false)
  const [yeniRenkKod, setYeniRenkKod] = useState('')
  const [yeniRenkAd, setYeniRenkAd] = useState('')
  const [yeniRenkHex, setYeniRenkHex] = useState('#FFFFFF')
  const [bedenEkleAcik, setBedenEkleAcik] = useState(false)
  const [yeniBedenKod, setYeniBedenKod] = useState('')
  const [eklemeYapiliyor, setEklemeYapiliyor] = useState(false)
  const [dragRenkId, setDragRenkId] = useState<number | null>(null)
  const [overRenkId, setOverRenkId] = useState<number | null>(null)
  const [dragBedenId, setDragBedenId] = useState<number | null>(null)
  const [overBedenId, setOverBedenId] = useState<number | null>(null)

  const { kirli, temizle } = useKirli([form, hucreler, seciliRenkler, seciliBedenler])
  useEffect(() => { onKirliChange?.(kirli) }, [kirli, onKirliChange])

  useEffect(() => {
    renkApi.list(1)
      .then((l) => setRenkler(l.filter((r) => r.kullanimda)))
      .catch(() => setRenkler([]))
    bedenApi.list()
      .then((l) => setBedenler(l.filter((b) => b.kullanimda)))
      .catch(() => setBedenler([]))
  }, [])

  const uyguladoldur = useCallback((d: MamulDetay) => {
    setKayitId(d.id)
    setForm({
      kod: d.kod,
      ad: d.ad,
      kategori: d.kategori ?? '',
      sezon: d.sezon ?? '',
      markaId: d.markaId,
      kdvGenel: d.kdvGenel ?? null,
      kampanyaGrubu: d.kampanyaGrubu ?? '',
      aciklama: d.aciklama ?? '',
    })
    const yeniHucreler: Record<string, Hucre> = {}
    const rkIds: number[] = []
    const bdIds: number[] = []
    for (const v of d.varyantlar) {
      if (v.renkId == null || v.bedenId == null) continue
      const key = hucreKey(v.renkId, v.bedenId)
      yeniHucreler[key] = {
        fiyatMetni: v.fiyat != null ? Number(v.fiyat).toFixed(2).replace('.', ',') : '',
        barkod: v.barkod ?? '',
      }
      rkIds.push(v.renkId)
      bdIds.push(v.bedenId)
    }
    setHucreler(yeniHucreler)
    setSeciliRenkler(sirala(d.varyantSira?.renkler, rkIds))
    setSeciliBedenler(sirala(d.varyantSira?.bedenler, bdIds))
  }, [])

  const yukle = useCallback(async (mamulId: number) => {
    setLoading(true)
    try {
      const d = await mamulApi.detay(mamulId)
      uyguladoldur(d)
    } catch (e) {
      message.error(extractApiMessage(e, 'Mamül yüklenemedi'))
    } finally {
      setLoading(false)
      temizle()
    }
  }, [uyguladoldur, message, temizle])

  const yeniSifirla = useCallback(async (uretKod: boolean) => {
    setKayitId(null)
    setForm(bosForm)
    setHucreler({})
    setSeciliRenkler([])
    setSeciliBedenler([])
    if (uretKod) {
      try {
        const { kod } = await mamulApi.onerilenKod()
        setForm((f) => ({ ...f, kod }))
      } catch { /* boş bırak, backend üretir */ }
    }
  }, [])

  useEffect(() => {
    let iptal = false
    ;(async () => {
      if (!isNew && id != null) {
        setLoading(true)
        try {
          const d = await mamulApi.detay(id)
          if (!iptal) uyguladoldur(d)
        } catch (e) {
          if (!iptal) message.error(extractApiMessage(e, 'Mamül yüklenemedi'))
        } finally {
          if (!iptal) setLoading(false)
        }
      } else if (isNew) {
        try {
          const { kod } = await mamulApi.onerilenKod()
          if (!iptal) setForm((f) => (f.kod ? f : { ...f, kod }))
        } catch { /* boş bırak */ }
      }
    })()
    return () => { iptal = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isNew])

  useEffect(() => {
    temizle()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kayitId])

  useEffect(() => {
    malzemeApi.list()
      .then((l) => setKategoriOncekler([...new Set(l.map((m) => m.kategori).filter((k): k is string => !!k && !!k.trim()))].sort()))
      .catch(() => setKategoriOncekler([]))
  }, [])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((prev) => ({ ...prev, [key]: value }))

  const hucreGet = (renkId: number, bedenId: number): Hucre => hucreler[hucreKey(renkId, bedenId)] ?? { fiyatMetni: '', barkod: '' }

  const hucreSet = (renkId: number, bedenId: number, patch: Partial<Hucre>) =>
    setHucreler((prev) => {
      const key = hucreKey(renkId, bedenId)
      const cur = prev[key] ?? { fiyatMetni: '', barkod: '' }
      return { ...prev, [key]: { ...cur, ...patch } }
    })

  const satirRenkler = useMemo(
    () => seciliRenkler.map((id) => renkler.find((r) => r.id === id)).filter((r): r is Renk => !!r),
    [renkler, seciliRenkler],
  )
  const sutunBedenler = useMemo(
    () => seciliBedenler.map((id) => bedenler.find((b) => b.id === id)).filter((b): b is Beden => !!b),
    [bedenler, seciliBedenler],
  )

  const renkEkle = (id: number) => setSeciliRenkler((p) => (p.includes(id) ? p : [...p, id]))
  const renkSil = (id: number) => setSeciliRenkler((p) => p.filter((x) => x !== id))
  const renkTasi = (id: number, yon: -1 | 1) =>
    setSeciliRenkler((p) => {
      const i = p.indexOf(id)
      const j = i + yon
      if (i < 0 || j < 0 || j >= p.length) return p
      const next = [...p]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  const renkBirak = (hedefId: number, ustune: boolean) =>
    setSeciliRenkler((p) => {
      if (dragRenkId === null) return p
      const next = p.filter((x) => x !== dragRenkId)
      const j = next.indexOf(hedefId)
      if (j < 0) return p
      next.splice(ustune ? j : j + 1, 0, dragRenkId)
      return next
    })

  const bedenEkle = (id: number) => setSeciliBedenler((p) => (p.includes(id) ? p : [...p, id]))
  const bedenSil = (id: number) => setSeciliBedenler((p) => p.filter((x) => x !== id))
  const bedenTasi = (id: number, yon: -1 | 1) =>
    setSeciliBedenler((p) => {
      const i = p.indexOf(id)
      const j = i + yon
      if (i < 0 || j < 0 || j >= p.length) return p
      const next = [...p]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  const bedenBirak = (hedefId: number, ustune: boolean) =>
    setSeciliBedenler((p) => {
      if (dragBedenId === null) return p
      const next = p.filter((x) => x !== dragBedenId)
      const j = next.indexOf(hedefId)
      if (j < 0) return p
      next.splice(ustune ? j : j + 1, 0, dragBedenId)
      return next
    })

  const renkSecenekleri = useMemo(
    () => renkler.map((r) => ({ value: r.id, label: `${r.kod} - ${r.ad}` })),
    [renkler],
  )
  const bedenSecenekleri = useMemo(
    () => bedenler.map((b) => ({ value: b.id, label: b.kod })),
    [bedenler],
  )

  const bosRenkKaydi = (kod: string, ad: string, renk: string | null): CreateRenk => ({
    kod,
    ad,
    tip: 1,
    aciklama: '',
    renk,
    cariKodu: '',
    talepTarihi: null,
    okeyTarihi: null,
    fiyat: null,
    dovizCinsi: null,
    kullanimda: true,
    tarih: null,
    ozelKod: '',
    pantoneNo: '',
    renkTuru: '',
    parentRenkId: null,
  })

  const yenileRenkler = useCallback(() => {
    return renkApi.list(1).then((l) => setRenkler(l.filter((r) => r.kullanimda))).catch(() => undefined)
  }, [])

  const yenileBedenler = useCallback(() => {
    return bedenApi.list().then((l) => setBedenler(l.filter((b) => b.kullanimda))).catch(() => undefined)
  }, [])

  const renkEkleKaydet = async () => {
    const kod = yeniRenkKod.trim().toUpperCase()
    const ad = yeniRenkAd.trim()
    if (!kod || !ad) {
      message.warning('Renk kodu ve adı zorunludur')
      return
    }
    setEklemeYapiliyor(true)
    try {
      const r = await renkApi.create(bosRenkKaydi(kod, ad, yeniRenkHex))
      invalidateRenkCache(1)
      window.dispatchEvent(new CustomEvent('erp:renk-changed', { detail: { tip: 1 } }))
      await yenileRenkler()
      setSeciliRenkler((prev) => (prev.includes(r.id) ? prev : [...prev, r.id]))
      setRenkEkleAcik(false)
      setYeniRenkKod('')
      setYeniRenkAd('')
      setYeniRenkHex('#FFFFFF')
      message.success('Renk tanımı eklendi ve seçildi')
    } catch (e) {
      message.error(extractApiMessage(e, 'Renk eklenemedi'))
    } finally {
      setEklemeYapiliyor(false)
    }
  }

  const bedenEkleKaydet = async () => {
    const kod = yeniBedenKod.trim()
    if (!kod) {
      message.warning('Beden kodu zorunludur')
      return
    }
    setEklemeYapiliyor(true)
    try {
      const sira = bedenler.length > 0 ? Math.max(...bedenler.map((b) => b.sira)) + 1 : 0
      const b = await bedenApi.create({ kod, sira, kullanimda: true })
      await yenileBedenler()
      setSeciliBedenler((prev) => (prev.includes(b.id) ? prev : [...prev, b.id]))
      setBedenEkleAcik(false)
      setYeniBedenKod('')
      message.success('Beden tanımı eklendi ve seçildi')
    } catch (e) {
      message.error(extractApiMessage(e, 'Beden eklenemedi'))
    } finally {
      setEklemeYapiliyor(false)
    }
  }

  const handleKodAra = async () => {
    const kod = form.kod.trim()
    if (!kod) return
    try {
      const liste = await mamulApi.list()
      const found = liste.find((m) => m.kod.toUpperCase() === kod.toUpperCase())
      if (!found) {
        message.info(`"${kod}" mamül bulunamadı`)
        return
      }
      await yukle(found.id)
    } catch {
      message.warning('Arama başarısız')
    }
  }

  const varyantlariTopla = (): MamulVaryantDto[] => {
    const out: MamulVaryantDto[] = []
    for (const renkId of seciliRenkler) {
      for (const bedenId of seciliBedenler) {
        const h = hucreGet(renkId, bedenId)
        out.push({ renkId, bedenId, fiyat: trSayi(h.fiyatMetni), barkod: h.barkod.trim() || null })
      }
    }
    return out
  }

  const handleKaydet = async () => {
    if (!form.ad.trim()) {
      message.warning('Mamül adı zorunludur')
      return
    }
    setSaving(true)
    try {
      const varyantlar = varyantlariTopla()
      const detay = await mamulApi.kaydet({
        id: kayitId ?? undefined,
        kod: form.kod.trim() || undefined,
        ad: form.ad.trim(),
        kategori: form.kategori.trim() || null,
        sezon: form.sezon.trim() || null,
        markaId: form.markaId,
        kdvGenel: form.kdvGenel,
        kampanyaGrubu: form.kampanyaGrubu.trim() || null,
        aciklama: form.aciklama.trim() || null,
        varyantlar,
        renkSira: seciliRenkler,
        bedenSira: seciliBedenler,
      })
      uyguladoldur(detay)
      message.success(`Mamül kaydedildi - ${detay.varyantlar.filter((v) => v.kullanimda).length} satış varyantı kasaya hazır.`)
      temizle()
    } catch (e) {
      message.error(extractApiMessage(e, 'Kayıt sırasında hata oluştu'))
    } finally {
      setSaving(false)
    }
  }

  const handleYeni = () => { yeniSifirla(true) }

  const adim = async (yon: -1 | 1) => {
    try {
      const liste = await mamulApi.list()
      const idx = liste.findIndex((m) => m.id === kayitId)
      const hedef = liste[idx + yon]
      if (idx < 0 || !hedef) {
        message.info(yon === -1 ? 'İlk kayıttasınız' : 'Son kayıttasınız')
        return
      }
      await yukle(hedef.id)
    } catch {
      message.warning('Kayıt yüklenemedi')
    }
  }

  const handleSil = () => {
    if (!kayitId) return
    modal.confirm({
      title: 'Mamülü Sil',
      content: `"${form.kod}" ve tüm varyantları kalıcı olarak silinecek. Bu işlem geri alınamaz. Sipariş/irsaliye/reçete gibi kayıtlarda kullanılan mamüller silinemez. Onaylıyor musunuz?`,
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          const r = await mamulApi.sil(kayitId)
          message.success(r.mesaj ?? 'Mamül silindi')
          await yeniSifirla(true)
        } catch (e) {
          message.error(extractApiMessage(e))
        }
      },
    })
  }

  const toolbarButtons = createToolbarButtons(
    {
      onNew: handleYeni,
      onSave: handleKaydet,
      onPrevious: () => adim(-1),
      onNext: () => adim(1),
      onDelete: handleSil,
    },
    {
      save: { accent: kirli, disabled: saving },
      report: { hidden: true },
      delete: { disabled: !kayitId },
    },
  )

  const topluUygula = () => {
    if (topluFiyat == null) return
    setHucreler((prev) => {
      const next = { ...prev }
      for (const renkId of seciliRenkler) {
        for (const bedenId of seciliBedenler) {
          const key = hucreKey(renkId, bedenId)
          const cur = next[key] ?? { fiyatMetni: '', barkod: '' }
          next[key] = { ...cur, fiyatMetni: topluFiyat.toFixed(2).replace('.', ',') }
        }
      }
      return next
    })
  }

  const seciliSatirSinifi = (over: boolean) =>
    `!flex !items-center !gap-2 !border !rounded-sm !px-2 !py-1 ${over ? '!border-[#FF9933] !bg-[#FFF4E0]' : '!border-transparent'} odd:!bg-white even:!bg-gray-50/40`

  const renkBedenBolumu = (
    <div className="!space-y-2">
      <div className="!grid !grid-cols-2 !gap-3">
        <div className="!border !border-gray-100 !rounded-sm !p-2.5 !space-y-1.5">
          <div className="!flex !items-center !gap-1.5">
            <span className="!text-[10px] !font-bold !uppercase !text-[#333] !whitespace-nowrap">Renk Ekle</span>
            <Select
              size="small"
              showSearch
              value={undefined}
              placeholder="Renk ara..."
              optionFilterProp="label"
              onChange={(v: number) => renkEkle(v)}
              options={renkSecenekleri.filter((o) => !seciliRenkler.includes(o.value))}
              className="!flex-1 !text-[11px]"
            />
            <Button size="small" icon={<PlusOutlined />} onClick={() => setRenkEkleAcik(true)} title="Yeni renk tanımı ekle" className="!h-6 !w-6 !min-w-0" />
          </div>
          {satirRenkler.length === 0 ? (
            <div className="!text-[10px] !text-gray-400 !py-3 !text-center !border !border-dashed !border-gray-200 !rounded-sm">Henüz renk eklenmedi</div>
          ) : (
            satirRenkler.map((r) => (
              <div
                key={r.id}
                draggable
                onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; setDragRenkId(r.id) }}
                onDragOver={(e) => { e.preventDefault(); if (dragRenkId !== null && dragRenkId !== r.id) setOverRenkId(r.id) }}
                onDragLeave={() => setOverRenkId((cur) => (cur === r.id ? null : cur))}
                onDrop={(e) => {
                  e.preventDefault()
                  const rect = e.currentTarget.getBoundingClientRect()
                  renkBirak(r.id, e.clientY < rect.top + rect.height / 2)
                  setDragRenkId(null); setOverRenkId(null)
                }}
                onDragEnd={() => { setDragRenkId(null); setOverRenkId(null) }}
                className={seciliSatirSinifi(overRenkId === r.id)}
              >
                <HolderOutlined className="!text-gray-400 !cursor-move" />
                <span className="!inline-block !w-3 !h-3 !rounded-full !border !border-gray-300 !shrink-0" style={{ background: r.renk || '#fff' }} />
                <span className="!text-[11px] !flex-1 !truncate">{r.kod} - {r.ad}</span>
                <Button size="small" type="text" icon={<UpOutlined />} className="!h-5 !w-5 !min-w-0" title="Yukarı" onClick={() => renkTasi(r.id, -1)} />
                <Button size="small" type="text" icon={<DownOutlined />} className="!h-5 !w-5 !min-w-0" title="Aşağı" onClick={() => renkTasi(r.id, 1)} />
                <Button size="small" type="text" danger icon={<DeleteOutlined />} className="!h-5 !w-5 !min-w-0" title="Kaldır" onClick={() => renkSil(r.id)} />
              </div>
            ))
          )}
        </div>
        <div className="!border !border-gray-100 !rounded-sm !p-2.5 !space-y-1.5">
          <div className="!flex !items-center !gap-1.5">
            <span className="!text-[10px] !font-bold !uppercase !text-[#333] !whitespace-nowrap">Beden Ekle</span>
            <Select
              size="small"
              showSearch
              value={undefined}
              placeholder="Beden ara..."
              optionFilterProp="label"
              onChange={(v: number) => bedenEkle(v)}
              options={bedenSecenekleri.filter((o) => !seciliBedenler.includes(o.value))}
              className="!flex-1 !text-[11px]"
            />
            <Button size="small" icon={<PlusOutlined />} onClick={() => setBedenEkleAcik(true)} title="Yeni beden tanımı ekle" className="!h-6 !w-6 !min-w-0" />
          </div>
          {sutunBedenler.length === 0 ? (
            <div className="!text-[10px] !text-gray-400 !py-3 !text-center !border !border-dashed !border-gray-200 !rounded-sm">Henüz beden eklenmedi</div>
          ) : (
            sutunBedenler.map((b) => (
              <div
                key={b.id}
                draggable
                onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; setDragBedenId(b.id) }}
                onDragOver={(e) => { e.preventDefault(); if (dragBedenId !== null && dragBedenId !== b.id) setOverBedenId(b.id) }}
                onDragLeave={() => setOverBedenId((cur) => (cur === b.id ? null : cur))}
                onDrop={(e) => {
                  e.preventDefault()
                  const rect = e.currentTarget.getBoundingClientRect()
                  bedenBirak(b.id, e.clientY < rect.top + rect.height / 2)
                  setDragBedenId(null); setOverBedenId(null)
                }}
                onDragEnd={() => { setDragBedenId(null); setOverBedenId(null) }}
                className={seciliSatirSinifi(overBedenId === b.id)}
              >
                <HolderOutlined className="!text-gray-400 !cursor-move" />
                <span className="!text-[11px] !flex-1 !truncate">{b.kod}</span>
                <Button size="small" type="text" icon={<UpOutlined />} className="!h-5 !w-5 !min-w-0" title="Yukarı" onClick={() => bedenTasi(b.id, -1)} />
                <Button size="small" type="text" icon={<DownOutlined />} className="!h-5 !w-5 !min-w-0" title="Aşağı" onClick={() => bedenTasi(b.id, 1)} />
                <Button size="small" type="text" danger icon={<DeleteOutlined />} className="!h-5 !w-5 !min-w-0" title="Kaldır" onClick={() => bedenSil(b.id)} />
              </div>
            ))
          )}
        </div>
      </div>
      <div className="!text-[10px] !text-gray-400">
        Renk/beden işlemleri yalnızca ekranda tutulur; kalıcı kayıt &quot;Kaydet&quot; ile yapılır. Sıralama matriste bu sırayı belirler.
      </div>
    </div>
  )

  const matrisBosMu = satirRenkler.length === 0 || sutunBedenler.length === 0

  const barkodOlustur = async () => {
    const onek = barkodOnek.trim().toUpperCase()
    if (!onek) {
      message.warning('Barkod öneki girin (örn: JRN)')
      return
    }
    const bosh: { renkId: number; bedenId: number }[] = []
    for (const r of satirRenkler) {
      for (const b of sutunBedenler) {
        if (!hucreGet(r.id, b.id).barkod.trim()) bosh.push({ renkId: r.id, bedenId: b.id })
      }
    }
    if (bosh.length === 0) {
      message.info('Boş barkod hücresi yok')
      return
    }
    setBarkodUretiliyor(true)
    try {
      const { barkodlar } = await mamulApi.barkodUret(onek, bosh.length)
      setHucreler((prev) => {
        const next = { ...prev }
        bosh.forEach((hc, i) => {
          const key = hucreKey(hc.renkId, hc.bedenId)
          const cur = next[key] ?? { fiyatMetni: '', barkod: '' }
          next[key] = { ...cur, barkod: barkodlar[i] }
        })
        return next
      })
      message.success(`${barkodlar.length} barkod üretildi: ${barkodlar[0]} – ${barkodlar[barkodlar.length - 1]}`)
    } catch (e) {
      message.error(extractApiMessage(e, 'Barkod üretilemedi'))
    } finally {
      setBarkodUretiliyor(false)
    }
  }

  const matris = (mod: 'fiyat' | 'barkod') => (
    <div>
      {mod === 'fiyat' && !matrisBosMu && (
        <div className="!flex !items-center !gap-1.5 !mb-2">
          <InputNumber size="small" min={0} value={topluFiyat} onChange={(v) => setTopluFiyat(v)} placeholder="₺" className="!w-24 !text-[11px]" />
          <Button size="small" onClick={topluUygula} className="!text-[10px] !h-6">Tüm hücrelere uygula</Button>
        </div>
      )}
      {mod === 'barkod' && !matrisBosMu && (
        <div className="!flex !items-center !gap-1.5 !mb-2">
          <Input
            size="small"
            value={barkodOnek}
            onChange={(e) => setBarkodOnek(e.target.value)}
            placeholder="Önek (örn: JRN)"
            className="!w-28 !text-[11px] !uppercase"
          />
          <Button size="small" onClick={barkodOlustur} loading={barkodUretiliyor} className="!text-[10px] !h-6">Barkod Oluştur</Button>
          <span className="!text-[10px] !text-gray-400">Boş hücrelere, veritabanındaki son {barkodOnek.trim().toUpperCase() || '{ÖNEK}'} numarasından devam edilerek verilir.</span>
        </div>
      )}
      {matrisBosMu ? (
        <div className="!text-[11px] !text-gray-400 !py-6 !text-center !border !border-dashed !border-gray-200 !rounded-sm">
          Genel sekmesinden renk ve beden ekleyin; seçilen her renk × beden kesişimi kasa için ayrı bir satış ürünü olur.
        </div>
      ) : (
        <div className="!overflow-auto !max-h-[420px] !border !border-gray-200 !rounded-sm !inline-block !max-w-full">
          <table className="!border-collapse">
            <thead>
              <tr className="!bg-gray-50">
                <th className="!sticky !left-0 !bg-gray-50 !text-[10px] !font-bold !uppercase !text-[#333] !px-2 !py-1.5 !text-left !border-b !border-r !border-gray-200 !min-w-[140px]">Renk</th>
                {sutunBedenler.map((b) => (
                  <th key={b.id} className="!text-[10px] !font-bold !uppercase !text-[#333] !px-1.5 !py-1.5 !text-center !border-b !border-r !border-gray-200 !min-w-[96px] !whitespace-nowrap">{b.kod}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {satirRenkler.map((r) => (
                <tr key={r.id} className="odd:!bg-white even:!bg-gray-50/40">
                  <td className="!sticky !left-0 !bg-inherit !px-2 !py-1 !text-[11px] !border-b !border-r !border-gray-200 !whitespace-nowrap">
                    <span className="!inline-flex !items-center !gap-1.5">
                      <span className="!inline-block !w-3 !h-3 !rounded-full !border !border-gray-300" style={{ background: r.renk || '#fff' }} />
                      {r.ad}
                    </span>
                  </td>
                  {sutunBedenler.map((b) => {
                    const h = hucreGet(r.id, b.id)
                    return (
                      <td key={b.id} className="!p-0 !border-b !border-r !border-gray-100">
                        {mod === 'fiyat' ? (
                          <input
                            inputMode="decimal"
                            value={h.fiyatMetni}
                            onChange={(e) => {
                              const raw = e.target.value
                              if (/^[0-9]*[.,]?[0-9]*$/.test(raw)) hucreSet(r.id, b.id, { fiyatMetni: raw })
                            }}
                            onBlur={() => {
                              const n = trSayi(h.fiyatMetni)
                              hucreSet(r.id, b.id, { fiyatMetni: n == null ? '' : n.toFixed(2).replace('.', ',') })
                            }}
                            placeholder="—"
                            className="!w-full !h-7 !px-2 !text-[11px] !text-center !bg-transparent !border-0 !rounded-none focus:!bg-[#FFF4E0] focus:!outline focus:!outline-1 focus:!outline-[#FF9933]"
                          />
                        ) : (
                          <input
                            value={h.barkod}
                            onChange={(e) => hucreSet(r.id, b.id, { barkod: e.target.value })}
                            placeholder="—"
                            className="!w-full !h-7 !px-2 !text-[10px] !text-center !bg-transparent !border-0 !rounded-none focus:!bg-[#FFF4E0] focus:!outline focus:!outline-1 focus:!outline-[#FF9933]"
                          />
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="!text-[10px] !text-gray-400 !mt-1.5">
        ✳ Kaydettiğinde her renk × beden kombinasyonu mamülün satış varyantı olarak saklanır — ayrı malzeme kartı açılmaz. Fiyat ve barkod varyantın kendisine aittir. Barkod boş kalırsa üretilmez; Barkod sekmesindeki &quot;Barkod Oluştur&quot; ile önek bazlı numaratörden verilir. Renk/beden tanımları otomatik üretilmez; yalnızca senin eklediklerin kullanılır.
      </div>
    </div>
  )

  const spanBedenUyari = seciliBedenler.length * seciliRenkler.length

  return (
    <div className="!h-full !flex !flex-col">
      <div className="!bg-white !border !border-gray-200 !rounded-sm !flex-1 !flex !flex-col !overflow-hidden">
        <CardToolbar buttons={toolbarButtons} />
        <Spin spinning={loading}>
          <div className="!flex !flex-col !px-3 !py-2 !border-b !border-gray-200 !flex-shrink-0">
            <div className="!flex !items-center !gap-4">
              <div className="!flex !items-center !gap-1.5">
                <label className="!text-[11px] !font-semibold !text-[#333] !uppercase !w-12">Kodu</label>
                <Input
                  size="small"
                  suffix={<SearchOutlined style={{ fontSize: 12, color: '#7A7A7A', cursor: 'pointer' }} onClick={handleKodAra} />}
                  value={form.kod}
                  onChange={(e) => set('kod', e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleKodAra()}
                  className="!w-36 !text-[11px]"
                  placeholder="Boş = otomatik"
                />
              </div>
              <div className="!flex !items-center !gap-1.5 !flex-1">
                <label className="!text-[11px] !font-semibold !text-[#333] !uppercase">Adı</label>
                <Input size="small" value={form.ad} onChange={(e) => set('ad', e.target.value)} className="!text-[11px] !max-w-[360px]" placeholder="Örn: Basic Yaka Anakol" />
              </div>
              <div className="!text-[10px] !text-gray-400">{spanBedenUyari > 0 ? `${spanBedenUyari} kombinasyon` : ''}</div>
            </div>
          </div>

          <Tabs
            defaultActiveKey="genel"
            size="small"
            tabBarGutter={2}
            className={tabSinifi}
            items={[
              {
                key: 'genel',
                label: 'Genel',
                children: (
                  <div className="!grid !grid-cols-4 !gap-3 !p-1">
                    <div className="!border !border-gray-200 !rounded-sm !p-3 !space-y-2.5">
                      <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide">Genel Bilgiler</div>
                      <FormField label="Kategori">
                        <AutoComplete
                          size="small"
                          value={form.kategori}
                          onChange={(v) => set('kategori', v)}
                          options={kategoriOncekler.map((k) => ({ value: k }))}
                          className="!w-full !text-[11px]"
                          placeholder="Örn: Çocuk Giyim"
                        />
                      </FormField>
                      <FormField label="Sezon">
                        <Input size="small" value={form.sezon} onChange={(e) => set('sezon', e.target.value)} className="!text-[11px]" placeholder="Örn: Kış 2026" />
                      </FormField>
                      <FormField label="Kampanya Grubu">
                        <Input size="small" value={form.kampanyaGrubu} onChange={(e) => set('kampanyaGrubu', e.target.value)} className="!text-[11px]" placeholder="POS kampanya bağlantısı" />
                      </FormField>
                      <FormField label="Marka">
                        <SearchableMarkaSelect value={form.markaId} onChange={(v) => set('markaId', v)} className="!text-[11px]" widthClass="!w-full" />
                      </FormField>
                      <FormField label="KDV Oranı">
                        <Select size="small" value={form.kdvGenel} onChange={(v) => set('kdvGenel', v)} options={kdvOptions} className="!w-24 !text-[11px]" />
                      </FormField>
                      <FormField label="Açıklama">
                        <Input.TextArea size="small" rows={2} value={form.aciklama} onChange={(e) => set('aciklama', e.target.value)} className="!text-[11px]" />
                      </FormField>
                    </div>
                    <div className="!col-span-3 !border !border-gray-200 !rounded-sm !p-3 !space-y-2.5">
                      <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide">Renk ve Beden Tanımlamaları</div>
                      {renkBedenBolumu}
                    </div>
                    <div className="!col-span-4 !text-[10px] !text-gray-400">
                      Kaydettiğinizde seçili her renk × beden kombinasyonu, barkodu ve fiyatıyla kasada satılabilir ayrı bir ürün (malzeme) olarak üretilir.
                    </div>
                  </div>
                ),
              },
              {
                key: 'fiyat',
                label: 'Fiyat',
                children: matris('fiyat'),
              },
              {
                key: 'barkod',
                label: 'Barkod',
                children: matris('barkod'),
              },
              {
                key: 'ekler',
                label: 'Ekler',
                children: (
                  <div className="!text-[11px] !text-gray-400 !py-8 !text-center !border !border-dashed !border-gray-200 !rounded-sm">
                    Resim ekleme yakında eklenecek (renk bazlı ürün fotoğrafları kasa ekranında görünecek).
                  </div>
                ),
              },
            ]}
          />
        </Spin>
      </div>

      <Modal
        open={renkEkleAcik}
        title="Renk Tanımı Ekle"
        okText="Ekle"
        cancelText="İptal"
        confirmLoading={eklemeYapiliyor}
        onOk={renkEkleKaydet}
        onCancel={() => setRenkEkleAcik(false)}
        width={380}
        destroyOnHidden
      >
        <div className="!space-y-2.5 !py-2">
          <FormField label="Kodu">
            <Input size="small" value={yeniRenkKod} onChange={(e) => setYeniRenkKod(e.target.value)} className="!text-[11px]" placeholder="Örn: KRM" />
          </FormField>
          <FormField label="Adı">
            <Input size="small" value={yeniRenkAd} onChange={(e) => setYeniRenkAd(e.target.value)} className="!text-[11px]" placeholder="Örn: Kırmızı" onPressEnter={renkEkleKaydet} />
          </FormField>
          <FormField label="Renk">
            <div className="!flex !items-center !gap-2">
              <input type="color" value={yeniRenkHex} onChange={(e) => setYeniRenkHex(e.target.value)} className="!w-10 !h-6 !p-0 !border !border-gray-200 !rounded-sm !cursor-pointer" />
              <span className="!text-[11px] !text-gray-500">{yeniRenkHex}</span>
            </div>
          </FormField>
        </div>
      </Modal>

      <Modal
        open={bedenEkleAcik}
        title="Beden Tanımı Ekle"
        okText="Ekle"
        cancelText="İptal"
        confirmLoading={eklemeYapiliyor}
        onOk={bedenEkleKaydet}
        onCancel={() => setBedenEkleAcik(false)}
        width={340}
        destroyOnHidden
      >
        <div className="!py-2">
          <FormField label="Beden">
            <Input size="small" value={yeniBedenKod} onChange={(e) => setYeniBedenKod(e.target.value)} className="!text-[11px]" placeholder="Örn: 42 veya XL" onPressEnter={bedenEkleKaydet} />
          </FormField>
        </div>
      </Modal>
    </div>
  )
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="!flex !items-center !gap-2">
      <label className="!text-[10px] !font-semibold !uppercase !w-28 !text-right !shrink-0 !text-[#333]">{label}</label>
      <div className="!flex-1">{children}</div>
    </div>
  )
}
