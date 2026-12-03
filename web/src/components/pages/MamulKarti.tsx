'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { App, AutoComplete, Button, Checkbox, Input, InputNumber, Modal, Select, Spin, Tabs } from 'antd'
import { PlusOutlined, SearchOutlined } from '@ant-design/icons'
import CardToolbar, { createToolbarButtons } from '@/components/shared/CardToolbar'
import SearchableMarkaSelect from '@/components/shared/SearchableMarkaSelect'
import { mamulApi } from '@/lib/mamul-api'
import type { MamulDetay, MamulVaryant, MamulVaryantDto } from '@/lib/mamul-api'
import { renkApi, type CreateRenk, type Renk } from '@/lib/renk-api'
import { bedenApi, type Beden } from '@/lib/beden-api'
import { malzemeApi } from '@/lib/malzeme-api'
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
  fiyat: number | null
  barkod: string
  secili: boolean
}

const hucreKey = (renkId: number, bedenId: number) => `${renkId}|${bedenId}`

/** Backend'deki varyant kodu üretim kuralının istemci kopyası (placeholder için). */
const sfx = (s: string) => (s ?? '').toUpperCase().replace(/[^A-Z0-9._-]/g, '').slice(0, 12)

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
  const [mevcutlar, setMevcutlar] = useState<Record<string, MamulVaryant>>({})
  const [kategoriOncekler, setKategoriOncekler] = useState<string[]>([])
  const [topluFiyat, setTopluFiyat] = useState<number | null>(null)
  const [renkEkleAcik, setRenkEkleAcik] = useState(false)
  const [yeniRenkKod, setYeniRenkKod] = useState('')
  const [yeniRenkAd, setYeniRenkAd] = useState('')
  const [yeniRenkHex, setYeniRenkHex] = useState('#FFFFFF')
  const [bedenEkleAcik, setBedenEkleAcik] = useState(false)
  const [yeniBedenKod, setYeniBedenKod] = useState('')
  const [eklemeYapiliyor, setEklemeYapiliyor] = useState(false)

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
    const yeniMevcut: Record<string, MamulVaryant> = {}
    const rkIds: number[] = []
    const bdIds: number[] = []
    for (const v of d.varyantlar) {
      if (v.renkId == null || v.bedenId == null) continue
      const key = hucreKey(v.renkId, v.bedenId)
      yeniMevcut[key] = v
      yeniHucreler[key] = {
        fiyat: v.fiyat != null ? Number(v.fiyat) : null,
        barkod: v.barkod ?? '',
        secili: v.kullanimda,
      }
      rkIds.push(v.renkId)
      bdIds.push(v.bedenId)
    }
    setHucreler(yeniHucreler)
    setMevcutlar(yeniMevcut)
    setSeciliRenkler([...new Set(rkIds)])
    setSeciliBedenler([...new Set(bdIds)])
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
    setMevcutlar({})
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

  const hucreGet = (renkId: number, bedenId: number): Hucre => hucreler[hucreKey(renkId, bedenId)] ?? { fiyat: null, barkod: '', secili: false }

  const hucreSet = (renkId: number, bedenId: number, patch: Partial<Hucre>) =>
    setHucreler((prev) => {
      const key = hucreKey(renkId, bedenId)
      const cur = prev[key] ?? { fiyat: null, barkod: '', secili: false }
      return { ...prev, [key]: { ...cur, ...patch } }
    })

  const satirRenkler = useMemo(() => renkler.filter((r) => seciliRenkler.includes(r.id)), [renkler, seciliRenkler])
  const sutunBedenler = useMemo(() => bedenler.filter((b) => seciliBedenler.includes(b.id)), [bedenler, seciliBedenler])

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

  // Renk/beden hiç seçilmezse tek SKU'luk ürün için "Standart" kombinasyon kullanılır.
  const standartKombinasyon = async (): Promise<{ renkId: number; bedenId: number }> => {
    let renk = renkler.find((r) => r.kod.toUpperCase() === 'STD' || r.ad.toUpperCase() === 'STANDART')
    if (!renk) {
      renk = await renkApi.create(bosRenkKaydi('STD', 'Standart', null))
      await yenileRenkler()
    }
    let beden = bedenler.find((b) => b.kod.toUpperCase() === 'STD' || b.kod.toUpperCase() === 'STANDART')
    if (!beden) {
      const sira = bedenler.length > 0 ? Math.max(...bedenler.map((b) => b.sira)) + 1 : 0
      beden = await bedenApi.create({ kod: 'Standart', sira, kullanimda: true })
      await yenileBedenler()
    }
    return { renkId: renk.id, bedenId: beden.id }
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
        if (h.secili) out.push({ renkId, bedenId, fiyat: h.fiyat, barkod: h.barkod.trim() || null })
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
      let varyantlar = varyantlariTopla()
      let standartNot = ''
      if (seciliRenkler.length === 0 || seciliBedenler.length === 0) {
        const std = await standartKombinasyon()
        varyantlar = [{ renkId: std.renkId, bedenId: std.bedenId, fiyat: topluFiyat, barkod: null }]
        standartNot = ' Renk/beden seçilmedi, "Standart" kombinasyon kullanıldı.'
      }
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
      })
      uyguladoldur(detay)
      message.success(`Mamül kaydedildi - ${detay.varyantlar.filter((v) => v.kullanimda).length} satış varyantı kasaya hazır.${standartNot}`)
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
      title: 'Mamülü Pasife Al',
      content: `"${form.kod}" ve tüm varyantları pasife alınacak. Kasada görünmez. Onaylıyor musunuz?`,
      okText: 'Evet, Pasife Al',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await mamulApi.pasifeAl(kayitId)
          message.success('Mamül pasife alındı')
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
          const cur = next[key] ?? { fiyat: null, barkod: '', secili: false }
          next[key] = { ...cur, fiyat: topluFiyat, secili: true }
        }
      }
      return next
    })
  }

  const matrisUst = (
    <div className="!flex !flex-wrap !items-center !gap-3 !mb-2">
      <div className="!flex !items-center !gap-1.5">
        <label className="!text-[10px] !font-semibold !uppercase !text-[#333]">Renkler</label>
        <Select
          mode="multiple"
          size="small"
          showSearch
          value={seciliRenkler}
          onChange={setSeciliRenkler}
          options={renkSecenekleri}
          optionFilterProp="label"
          maxTagCount="responsive"
          placeholder="Renk seç..."
          className="!min-w-[220px] !max-w-[380px] !text-[11px]"
        />
        <Button size="small" icon={<PlusOutlined />} onClick={() => setRenkEkleAcik(true)} title="Yeni renk tanımı ekle" className="!h-6 !w-6 !min-w-0" />
      </div>
      <div className="!flex !items-center !gap-1.5">
        <label className="!text-[10px] !font-semibold !uppercase !text-[#333]">Bedenler</label>
        <Select
          mode="multiple"
          size="small"
          showSearch
          value={seciliBedenler}
          onChange={setSeciliBedenler}
          options={bedenSecenekleri}
          optionFilterProp="label"
          maxTagCount="responsive"
          placeholder="Beden seç..."
          className="!min-w-[180px] !max-w-[300px] !text-[11px]"
        />
        <Button size="small" icon={<PlusOutlined />} onClick={() => setBedenEkleAcik(true)} title="Yeni beden tanımı ekle" className="!h-6 !w-6 !min-w-0" />
      </div>
    </div>
  )

  const matrisBosMu = satirRenkler.length === 0 || sutunBedenler.length === 0

  const matris = (mod: 'fiyat' | 'barkod') => (
    <div>
      {matrisUst}
      {mod === 'fiyat' && !matrisBosMu && (
        <div className="!flex !items-center !gap-1.5 !mb-2">
          <InputNumber size="small" min={0} value={topluFiyat} onChange={(v) => setTopluFiyat(v)} placeholder="₺" className="!w-24 !text-[11px]" />
          <Button size="small" onClick={topluUygula} className="!text-[10px] !h-6">Tüm hücrelere uygula</Button>
        </div>
      )}
      {matrisBosMu ? (
        <div className="!text-[11px] !text-gray-400 !py-6 !text-center !border !border-dashed !border-gray-200 !rounded-sm">
          Yukarıdan renk ve beden seçin; seçilen her renk × beden kesişimi kasa için ayrı bir satış ürünü olur.
        </div>
      ) : (
        <div className="!overflow-auto !max-h-[420px] !border !border-gray-200 !rounded-sm">
          <table className="!border-collapse !w-full">
            <thead>
              <tr className="!bg-gray-50">
                <th className="!sticky !left-0 !bg-gray-50 !text-[10px] !font-bold !uppercase !text-[#333] !px-2 !py-1.5 !text-left !border-b !border-r !border-gray-200 !min-w-[140px]">Renk</th>
                {sutunBedenler.map((b) => (
                  <th key={b.id} className="!text-[10px] !font-bold !uppercase !text-[#333] !px-1.5 !py-1.5 !text-center !border-b !border-r !border-gray-100 !whitespace-nowrap">{b.kod}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {satirRenkler.map((r) => (
                <tr key={r.id} className="odd:!bg-white even:!bg-gray-50/40">
                  <td className="!sticky !left-0 !bg-inherit !px-2 !py-1 !text-[11px] !border-b !border-r !border-gray-100 !whitespace-nowrap">
                    <span className="!inline-flex !items-center !gap-1.5">
                      <span className="!inline-block !w-3 !h-3 !rounded-full !border !border-gray-300" style={{ background: r.renk || '#fff' }} />
                      {r.ad}
                    </span>
                  </td>
                  {sutunBedenler.map((b) => {
                    const h = hucreGet(r.id, b.id)
                    const mevk = mevcutlar[hucreKey(r.id, b.id)]
                    return (
                      <td key={b.id} className="!px-1 !py-1 !border-b !border-r !border-gray-50 !text-center">
                        <div className="!flex !items-center !justify-center !gap-1">
                          <Checkbox
                            checked={h.secili}
                            onChange={(e) => hucreSet(r.id, b.id, { secili: e.target.checked })}
                          />
                          {mod === 'fiyat' ? (
                            <InputNumber
                              size="small"
                              min={0}
                              value={h.fiyat}
                              onChange={(v) => hucreSet(r.id, b.id, { fiyat: v as number | null, secili: true })}
                              placeholder="₺"
                              className="!w-[72px] !text-[11px]"
                            />
                          ) : (
                            <Input
                              size="small"
                              value={h.barkod}
                              onChange={(e) => hucreSet(r.id, b.id, { barkod: e.target.value, secili: true })}
                              placeholder={`${(form.kod.trim() || 'MAM').toUpperCase()}.${sfx(r.kod)}.${sfx(b.kod)}`}
                              className="!w-[130px] !text-[10px]"
                            />
                          )}
                        </div>
                        {mod === 'barkod' && mevk?.kullanimda && !h.barkod.trim() && (
                          <div className="!text-[9px] !text-gray-400 !mt-0.5">otomatik</div>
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
        ✳ Hücre seçilmezse o renk/beden kasadan kaldırılır (pasife alınır). Barkod boş bırakılırsa varyant kodu otomatik barkod olur (Code 128). Renk/beden seçilmezse kayıt &quot;Standart&quot; tek kombinasyonla yapılır.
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
                  <div className="!grid !grid-cols-2 !gap-3 !p-1">
                    <div className="!border !border-gray-200 !rounded-sm !p-3 !space-y-2.5">
                      <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide">Mamül Bilgileri</div>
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
                    </div>
                    <div className="!border !border-gray-200 !rounded-sm !p-3 !space-y-2.5">
                      <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide">Marka & Vergi</div>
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
                    <div className="!col-span-2 !text-[10px] !text-gray-400">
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
