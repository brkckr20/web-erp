'use client'

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { Input, Button, DatePicker, Select, App, InputNumber } from 'antd'
import { DownloadOutlined, PlusOutlined } from '@ant-design/icons'
import type { ColDef } from 'ag-grid-community'
import DataGrid from '@/components/shared/DataGrid'
import CardToolbar, { createToolbarButtons } from '@/components/shared/CardToolbar'
import SearchableMalzemeSelect from '@/components/shared/SearchableMalzemeSelect'
import SearchableMaliyetGrupSelect from '@/components/shared/SearchableMaliyetGrupSelect'
import SearchableCariSelect from '@/components/shared/SearchableCariSelect'
import dayjs, { Dayjs } from 'dayjs'
import { useKirli } from '@/lib/kirli'
import { modelMaliyetCalismaApi, type ModelMaliyetCalisma, type ModelMaliyetHamMadde, type ModelMaliyetIscilik, type ModelMaliyetGenelGider } from '@/lib/model-maliyet-calisma-api'
import { modelReceteApi } from '@/lib/model-recete-api'
import { maliyetGrupTurAdi } from '@/lib/maliyet-grup-api'
import { dovizApi, getMerkezKurTipi, kurDegeri, type Doviz, type KurTipi } from '@/lib/doviz-api'
import { parseSayi, parseSayiGirdi } from '@/lib/sayi'

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0 }
const fmt = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmt4 = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })
let keySeq = 0
const nk = () => `k-${Date.now()}-${++keySeq}`

type HamSatir = ModelMaliyetHamMadde & { key: string }
type IscSatir = ModelMaliyetIscilik & { key: string }
type GidSatir = ModelMaliyetGenelGider & { key: string }

const bosHam = (dovizCinsi = 'TRY', dovizKuru = 1): HamSatir => ({ key: nk(), grupKodu: '', grupAdi: '', malzemeId: null, malzemeKodu: '', malzemeAdi: '', tur: null, kg: null, mt: null, adet: null, hesapBirimi: null, birimFiyat: 0, dovizCinsi, dovizKuru, miktarBolenAktif: false, miktarBolen: 1, satirTutari: 0, sira: 0 })
const bosIsc = (dovizCinsi = 'TRY', dovizKuru = 1): IscSatir => ({ key: nk(), grupKodu: '', grupAdi: '', aciklama: '', adet: 1, birimFiyat: 0, dovizCinsi, dovizKuru, satirTutari: 0, suslemeKodu: '', sira: 0 })
const bosGid = (dovizCinsi = 'TRY', dovizKuru = 1): GidSatir => ({ key: nk(), grupKodu: '', grupAdi: '', aciklama: '', miktar: 0, birimFiyat: 0, dovizCinsi, dovizKuru, satirTutari: 0, sira: 0 })

const hesapHamTutar = (s: HamSatir) => {
  const hb = s.hesapBirimi
  const miktar = hb === 'KG' ? num(s.kg) : hb === 'MT' ? num(s.mt) : num(s.adet)
  // "Miktar Bölen" açıkken satır miktarı bölen kabul edilir: ürün başına tutar = birim fiyat × kur
  if (s.miktarBolenAktif) return miktar > 0 ? Math.round(num(s.birimFiyat) * num(s.dovizKuru) * 100) / 100 : 0
  return Math.round((num(s.birimFiyat) * miktar * num(s.dovizKuru)) * 100) / 100
}
const hesapIscTutar = (s: IscSatir) => Math.round((num(s.adet) * num(s.birimFiyat) * num(s.dovizKuru)) * 100) / 100
const hesapGidTutar = (s: GidSatir) => Math.round((num(s.miktar) * num(s.birimFiyat) * num(s.dovizKuru)) * 100) / 100
const bosHamSatir = (s: HamSatir) => !s.malzemeId && !s.malzemeKodu && !num(s.birimFiyat) && !num(s.kg) && !num(s.mt) && !num(s.adet)

const HAM_GRUP_TURLERI = ['iplik', 'aksesuar', 'kumas', 'diger']
const ISC_GRUP_TURLERI = ['iscilik', 'diger']
const GID_GRUP_TURLERI = ['genel_gider', 'diger']
const HAM_MALZEME_TIPLERI = [1, 2, 3, 4]
const TUR_BY_MALZEME_TIP: Record<number, string> = { 1: 'diger', 2: 'kumas', 3: 'iplik', 4: 'aksesuar' }
const turForTip = (tip?: number | null) => (tip == null ? null : (TUR_BY_MALZEME_TIP[tip] ?? 'diger'))

const r2 = (n: number) => Math.round(n * 100) / 100
const r4 = (n: number) => Math.round(n * 10000) / 10000

type BedenBilgi = { id: number; kod: string }
type BedenOzeti = { bedenler: { bedenId: number; kod: string; ham: number }[]; isc: number; gid: number; paylar: Record<number, number> }

interface Props { id?: number; initialData?: ModelMaliyetCalisma; onClose: () => void; onKaydet?: (yeniId: number, kayit: ModelMaliyetCalisma) => void; onKirliChange?: (kirli: boolean) => void }

function SayiHucre({ value, onCommit, className }: { value: number | string | null | undefined; onCommit: (v: number | null) => void; className?: string }) {
  const ref = useRef<HTMLInputElement | null>(null)
  const metin = (v: number | string | null | undefined) => (v == null ? '' : String(v))
  const [text, setText] = useState(() => metin(value))
  useEffect(() => {
    if (document.activeElement !== ref.current) setText(metin(value))
  }, [value])
  const bitir = () => {
    const t = text.trim()
    onCommit(t === '' ? null : parseSayiGirdi(t))
  }
  return (
    <input
      ref={ref}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={bitir}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() }
        else if (e.key === 'Escape') { setText(metin(value)); e.currentTarget.blur() }
      }}
      className={`!w-full !h-full !border-0 !bg-transparent !text-[11px] !px-1 !text-right !outline-none ${className ?? ''}`}
    />
  )
}

export default function ModelMaliyetCalismaKarti({ id: propId, initialData, onClose, onKaydet, onKirliChange }: Props) {
  const { message, modal } = App.useApp()
  const [id, setId] = useState<number | null>(propId ?? null)
  const [maliyetNo, setMaliyetNo] = useState('')
  const [tarih, setTarih] = useState<Dayjs>(dayjs())
  const [modelId, setModelId] = useState<number | null>(null)
  const [modelKod, setModelKod] = useState('')
  const [modelAd, setModelAd] = useState('')
  const [cariHesapId, setCariHesapId] = useState<number | null>(null)
  const [cariKod, setCariKod] = useState('')
  const [dovizCinsi, setDovizCinsi] = useState('TRY')
  const [dovizKuru, setDovizKuru] = useState<number>(1)
  const [verilenFiyat, setVerilenFiyat] = useState<number>(0)
  const [ozelKod, setOzelKod] = useState('')
  const [erisimKodu, setErisimKodu] = useState('')
  const [aciklama, setAciklama] = useState('')
  const [urunGrami, setUrunGrami] = useState<number | null>(null)
  const [uretimSuresi, setUretimSuresi] = useState<number | null>(null)
  const [uretimMaliyeti, setUretimMaliyeti] = useState<number | null>(null)
  const [hamMaddeler, setHamMaddeler] = useState<HamSatir[]>([bosHam()])
  const [iscilikler, setIscilikler] = useState<IscSatir[]>([bosIsc()])
  const [genelGiderler, setGenelGiderler] = useState<GidSatir[]>([bosGid()])
  const [dovizler, setDovizler] = useState<Doviz[]>([])
  const [kurTipi, setKurTipi] = useState<KurTipi>('satis')
  const kurCacheRef = useRef<Record<string, number>>({})
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [receteBedenleri, setReceteBedenleri] = useState<BedenBilgi[]>([])
  const [rowTuketim, setRowTuketim] = useState<Record<string, Record<number, number>>>({})
  const [bedenPaylari, setBedenPaylari] = useState<Record<number, number>>({})
  const [kayitliOzet, setKayitliOzet] = useState<BedenOzeti | null>(null)

  const { kirli, temizle } = useKirli([maliyetNo, tarih, modelId, cariHesapId, dovizCinsi, dovizKuru, verilenFiyat, ozelKod, erisimKodu, aciklama, urunGrami, uretimSuresi, uretimMaliyeti, hamMaddeler, iscilikler, genelGiderler, bedenPaylari])
  useEffect(() => { onKirliChange?.(kirli) }, [kirli, onKirliChange])
  useEffect(() => { dovizApi.list().then((l) => setDovizler(l.filter((d) => d.kullanimda))).catch(() => {}); getMerkezKurTipi().then(setKurTipi).catch(() => {}) }, [])
  // Son kurları önden yükle: döviz değişiminde satırlar ağ beklemeden güncellensin.
  useEffect(() => {
    dovizApi.getSonKurlar().then((liste) => {
      for (const k of liste) {
        const v = kurDegeri(k, kurTipi)
        if (v != null) kurCacheRef.current[k.dovizKodu] = v
      }
    }).catch(() => {})
  }, [kurTipi])
  const dovizOpts = useMemo(() => { const o = dovizler.map((d) => ({ value: d.kod, label: `${d.kod} - ${d.ad}` })); if (!o.some((x) => x.value === 'TRY')) o.unshift({ value: 'TRY', label: 'TRY - Türk Lirası' }); return o }, [dovizler])

  const kurGetir = useCallback(async (doviz: string, t: Dayjs) => {
    if (doviz === 'TRY') { setDovizKuru(1); return 1 }
    try {
      const gun = t.format('YYYY-MM-DD')
      const [gunluk, son] = await Promise.all([dovizApi.getKurlar(gun), dovizApi.getSonKurlar()])
      const k = kurDegeri(gunluk.find((x) => x.dovizKodu === doviz), kurTipi) ?? kurDegeri(son.find((x) => x.dovizKodu === doviz), kurTipi)
      if (k == null) { message.warning(`${doviz} için kur bulunamadı`); return null }
      kurCacheRef.current[doviz] = k
      setDovizKuru(k); return k
    } catch { message.warning('Kur bilgisi alınamadı'); return null }
  }, [kurTipi, message])

  useEffect(() => {
    if (id) return
    modelMaliyetCalismaApi.nextNo()
      .then((res: any) => setMaliyetNo(typeof res === 'string' ? res : String(res?.maliyetNo ?? res?.no ?? res?.nextNo ?? '')))
      .catch(() => {})
  }, [id])

  const doldur = useCallback((r: ModelMaliyetCalisma) => {
    setId(r.id); setMaliyetNo(r.maliyetNo); setTarih(dayjs(r.tarih))
    setModelId(r.modelId); setModelKod(r.model?.kod ?? ''); setModelAd(r.model?.ad ?? '')
    setCariHesapId(r.cariHesapId ?? null); setCariKod(r.cariHesap?.kod ?? '')
    setDovizCinsi(r.dovizCinsi || 'TRY'); setDovizKuru(num(r.dovizKuru) || 1); setVerilenFiyat(num(r.verilenFiyat))
    setOzelKod(r.ozelKod ?? ''); setErisimKodu(r.erisimKodu ?? ''); setAciklama(r.aciklama ?? '')
    setUrunGrami(r.urunGrami == null ? null : num(r.urunGrami)); setUretimSuresi(r.uretimSuresi == null ? null : num(r.uretimSuresi)); setUretimMaliyeti(r.uretimMaliyeti == null ? null : num(r.uretimMaliyeti))
    const ham = (r.hamMaddeler ?? []).map((s) => {
      const row = { ...s, key: nk() } as HamSatir
      if (!row.tur && s.malzeme?.tip != null) row.tur = turForTip(s.malzeme.tip)
      row.satirTutari = hesapHamTutar(row)
      return row
    })
    const isc = (r.iscilikler ?? []).map((s) => ({ ...s, key: nk() } as IscSatir)); isc.forEach((s) => { s.satirTutari = hesapIscTutar(s) })
    const gid = (r.genelGiderler ?? []).map((s) => ({ ...s, key: nk() } as GidSatir)); gid.forEach((s) => { s.satirTutari = hesapGidTutar(s) })
    setHamMaddeler(ham.length ? ham : [bosHam(r.dovizCinsi, num(r.dovizKuru) || 1)])
    setIscilikler(isc.length ? isc : [bosIsc(r.dovizCinsi, num(r.dovizKuru) || 1)])
    setGenelGiderler(gid.length ? gid : [bosGid(r.dovizCinsi, num(r.dovizKuru) || 1)])
    let ozet: BedenOzeti | null = null
    try { ozet = r.bedenMaliyetOzeti ? (JSON.parse(r.bedenMaliyetOzeti) as BedenOzeti) : null } catch { ozet = null }
    if (!ozet || !Array.isArray(ozet.bedenler)) ozet = null
    setKayitliOzet(ozet)
    setBedenPaylari(ozet?.paylar ?? {})
    setReceteBedenleri([])
    setRowTuketim({})
  }, [])

  useEffect(() => {
    if (!propId) return
    if (initialData && initialData.id === propId) { doldur(initialData); temizle(); return }
    setLoading(true)
    modelMaliyetCalismaApi.get(propId).then(doldur).catch(() => message.error('Maliyet çalışması yüklenemedi')).finally(() => { setLoading(false); temizle() })
  }, [propId, initialData, doldur, message, temizle])

  const verilenFiyatTL = useMemo(() => Math.round(num(verilenFiyat) * num(dovizKuru) * 100) / 100, [verilenFiyat, dovizKuru])
  const hamToplam = useMemo(() => hamMaddeler.reduce((a, s) => a + hesapHamTutar(s), 0), [hamMaddeler])
  const iscToplam = useMemo(() => iscilikler.reduce((a, s) => a + hesapIscTutar(s), 0), [iscilikler])
  const gidToplam = useMemo(() => genelGiderler.reduce((a, s) => a + hesapGidTutar(s), 0), [genelGiderler])
  const toplamMaliyet = hamToplam + iscToplam + gidToplam
  const karZarar = verilenFiyatTL - toplamMaliyet
  const marj = verilenFiyatTL > 0 ? (karZarar / verilenFiyatTL) * 100 : 0

  const updateHam = useCallback((key: string, patch: Partial<HamSatir>) => {
    setHamMaddeler((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)))
  }, [])
  const updateIsc = useCallback((key: string, patch: Partial<IscSatir>) => {
    setIscilikler((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)))
  }, [])
  const updateGid = useCallback((key: string, patch: Partial<GidSatir>) => {
    setGenelGiderler((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)))
  }, [])

  const bedenOturum = Object.keys(rowTuketim).length > 0
  const bedenListesi: BedenBilgi[] = bedenOturum ? receteBedenleri : (kayitliOzet?.bedenler.map((b) => ({ id: b.bedenId, kod: b.kod })) ?? [])
  const toplamPay = bedenListesi.reduce((a, b) => a + num(bedenPaylari[b.id] ?? 0), 0)
  const payOran = (id: number) => toplamPay > 0 ? num(bedenPaylari[id] ?? 0) / toplamPay : (bedenListesi.length ? 1 / bedenListesi.length : 0)
  const ortakMaliyet = bedenOturum ? iscToplam + gidToplam : num(kayitliOzet?.isc ?? 0) + num(kayitliOzet?.gid ?? 0)
  const bedenHesap = (() => {
    if (!bedenListesi.length) return null
    const doluHamlar = hamMaddeler.filter((s) => !bosHamSatir(s))
    const rows = bedenListesi.map((b) => {
      const ham = bedenOturum
        ? doluHamlar.reduce((a, s) => {
            const t = rowTuketim[s.key]?.[b.id]
            if (t == null) return a + hesapHamTutar(s)
            if (s.miktarBolenAktif) return a + (t > 0 ? num(s.birimFiyat) * num(s.dovizKuru) : 0)
            return a + num(s.birimFiyat) * num(t) * num(s.dovizKuru)
          }, 0)
        : num(kayitliOzet?.bedenler.find((x) => x.bedenId === b.id)?.ham ?? 0)
      const pay = payOran(b.id)
      return { ...b, ham: r2(ham), birim: r2(ham + ortakMaliyet), pay, agirlikli: r2((ham + ortakMaliyet) * pay) }
    })
    return { rows, agirlikliToplam: r2(rows.reduce((a, x) => a + x.agirlikli, 0)) }
  })()

  const bedenYansit = () => {
    setHamMaddeler((prev) => prev.map((s) => {
      const m = rowTuketim[s.key]
      if (!m) return s
      const w = r4(Object.entries(m).reduce((a, [bid, t]) => a + num(t) * payOran(Number(bid)), 0))
      const hb = s.hesapBirimi
      return { ...s, kg: hb === 'KG' ? w : s.kg, mt: hb === 'MT' ? w : s.mt, adet: hb === 'ADET' || !hb ? w : s.adet }
    }))
  }

  const bedenOzetiJson = (): string | null | undefined => {
    if (bedenHesap) return JSON.stringify({ bedenler: bedenHesap.rows.map((x) => ({ bedenId: x.id, kod: x.kod, ham: x.ham })), isc: r2(bedenOturum ? iscToplam : num(kayitliOzet?.isc ?? 0)), gid: r2(bedenOturum ? gidToplam : num(kayitliOzet?.gid ?? 0)), paylar: bedenPaylari } satisfies BedenOzeti)
    return id ? undefined : null
  }

  const receteGetir = useCallback(async (seciliModelId: number | null, sessiz = false) => {
    if (!seciliModelId) { if (!sessiz) message.warning('Önce model seçin'); return }
    try {
      const recete = await modelReceteApi.getByMalzeme(seciliModelId)
      const kalemler = (recete.kalemler ?? []).filter((k) => k.malzeme && [2, 3, 4].includes(k.malzeme.tip))
      if (!kalemler.length) { if (!sessiz) message.info('Model reçetesinde iplik/aksesuar/kumaş bulunamadı'); return }

      const gun = tarih.format('YYYY-MM-DD')
      const kurMap: Record<string, number> = { TRY: 1 }
      const dovizSet = Array.from(new Set(kalemler.map((k) => k.dovizCinsi || dovizCinsi)))
      for (const d of dovizSet) {
        if (d === 'TRY' || kurMap[d] != null) continue
        try {
          const [g, s] = await Promise.all([dovizApi.getKurlar(gun), dovizApi.getSonKurlar()])
          const k = kurDegeri(g.find((x) => x.dovizKodu === d), kurTipi) ?? kurDegeri(s.find((x) => x.dovizKodu === d), kurTipi)
          kurMap[d] = k ?? 1
        } catch {
          kurMap[d] = 1
        }
      }

      const mevcut = new Set(hamMaddeler.filter((s) => s.malzemeId).map((s) => s.malzemeId))
      const bedenSira = new Map<number, number>()
      const bedenKod = new Map<number, string>()
      for (const k of kalemler) for (const o of k.olculer ?? []) if (o.beden) { bedenKod.set(o.beden.id, o.beden.kod); bedenSira.set(o.beden.id, o.beden.sira ?? 0) }
      const yeniBedenler = [...bedenKod.keys()].sort((a, b) => (bedenSira.get(a) ?? 0) - (bedenSira.get(b) ?? 0) || (bedenKod.get(a) ?? '').localeCompare(bedenKod.get(b) ?? '')).map((id) => ({ id, kod: bedenKod.get(id) ?? '' }))
      const bedenler = [...(receteBedenleri.length ? receteBedenleri : (kayitliOzet?.bedenler.map((b) => ({ id: b.bedenId, kod: b.kod })) ?? []))]
      for (const b of yeniBedenler) if (!bedenler.some((m) => m.id === b.id)) bedenler.push(b)
      const toplamPay = bedenler.reduce((a, b) => a + num(bedenPaylari[b.id] ?? 0), 0)
      const oran = (id: number) => toplamPay > 0 ? num(bedenPaylari[id] ?? 0) / toplamPay : (bedenler.length ? 1 / bedenler.length : 0)
      const yeni: HamSatir[] = []
      const yeniTuketim: Record<string, Record<number, number>> = {}
      for (const k of kalemler) {
        if (!k.malzeme || mevcut.has(k.malzeme.id)) continue
        const olculer = k.olculer ?? []
        const tuketimMap: Record<number, number> | undefined = olculer.length ? Object.fromEntries(olculer.map((o) => [o.bedenId, num(o.miktar)])) : undefined
        const miktar = tuketimMap ? (r4(Object.entries(tuketimMap).reduce((a, [bid, t]) => a + num(t) * oran(Number(bid)), 0)) || null) : null
        const birim = (k.malzeme.hesapBirimi ?? '').toLowerCase()
        const hesapBirimi = birim.includes('kg') || birim.includes('kilo') ? 'KG' : (birim.includes('mt') || birim.includes('metre') || birim.includes('metraj')) ? 'MT' : birim.includes('adet') || birim.includes('adm') ? 'ADET' : (k.malzeme.tip === 2 ? 'MT' : null)
        const d = k.dovizCinsi || dovizCinsi
        const key = nk()
        if (tuketimMap) yeniTuketim[key] = tuketimMap
        yeni.push({
          key,
          grupKodu: k.malzeme.maliyetGrupKodu ?? k.malzeme.maliyetGrup?.kod ?? '', grupAdi: k.malzeme.maliyetGrup?.ad ?? '',
          malzemeId: k.malzeme.id, malzemeKodu: k.malzeme.kod, malzemeAdi: k.malzeme.ad,
          tur: turForTip(k.malzeme.tip),
          kg: hesapBirimi === 'KG' ? miktar : null,
          mt: hesapBirimi === 'MT' ? miktar : null,
          adet: hesapBirimi === 'ADET' || !hesapBirimi ? miktar : null,
          hesapBirimi,
          birimFiyat: k.birimFiyat ?? 0,
          dovizCinsi: d,
          dovizKuru: kurMap[d] ?? 1,
          miktarBolenAktif: !!k.miktarBolen,
          miktarBolen: 1,
          satirTutari: 0,
          sira: 0,
        })
      }
      if (!yeni.length) { if (!sessiz) message.info('Eklenecek yeni hammadde bulunamadı'); return }
      const kalanlar = hamMaddeler.filter((s) => s.malzemeId || s.malzemeKodu || num(s.birimFiyat) || num(s.kg) || num(s.mt) || num(s.adet))
      setHamMaddeler([...kalanlar, ...yeni])
      setReceteBedenleri(bedenler)
      setRowTuketim((prev) => ({ ...prev, ...yeniTuketim }))
      if (!sessiz) message.success(`${yeni.length} hammadde model reçetesinden eklendi`)
    } catch (e: any) {
      if (!sessiz) message.error(e?.message || 'Model reçetesi alınamadı')
    }
  }, [hamMaddeler, receteBedenleri, kayitliOzet, bedenPaylari, tarih, dovizCinsi, kurTipi, message])

  // Reçetedeki nakış satırlarını renk bazında toplayıp ortalama nakış maliyetini işçiliğe ekler.
  const nakisGetir = useCallback(async () => {
    if (!modelId) { message.warning('Model seçin'); return }
    try {
      const recete = await modelReceteApi.getByMalzeme(modelId)
      const nakislar = (recete.kalemler ?? []).filter((k) => k.tip === 5 && k.susleme)
      if (!nakislar.length) { message.info('Model reçetesinde nakış bulunamadı'); return }

      const renkAd = new Map<number, string>()
      const renkToplam = new Map<number, number>()
      const renkDetay = new Map<number, string[]>()
      const genel: string[] = []
      let genelTutar = 0
      const dovizSayac: Record<string, number> = {}
      for (const k of nakislar) {
        const s = k.susleme!
        const fiyat = num(s.birimFiyat)
        const etiket = `${s.kod} (${fmt4(fiyat)})`
        if (s.dovizCinsi) dovizSayac[s.dovizCinsi] = (dovizSayac[s.dovizCinsi] ?? 0) + 1
        const renkler = k.renkSecimleri ?? []
        if (!renkler.length) { genel.push(etiket); genelTutar += fiyat; continue }
        for (const r of renkler) {
          renkAd.set(r.renkId, r.renk ? `${r.renk.kod} - ${r.renk.ad}` : String(r.renkId))
          renkToplam.set(r.renkId, (renkToplam.get(r.renkId) ?? 0) + fiyat)
          renkDetay.set(r.renkId, [...(renkDetay.get(r.renkId) ?? []), etiket])
        }
      }
      if (genel.length) {
        if (renkToplam.size) {
          for (const rid of [...renkToplam.keys()]) {
            renkToplam.set(rid, (renkToplam.get(rid) ?? 0) + genelTutar)
            renkDetay.set(rid, [...(renkDetay.get(rid) ?? []), ...genel])
          }
        } else {
          renkAd.set(0, 'Genel')
          renkToplam.set(0, genelTutar)
          renkDetay.set(0, genel)
        }
      }
      const gruplar = [...renkToplam.entries()]
      if (!gruplar.length) { message.info('Nakış maliyeti hesaplanamadı'); return }
      const ortalama = r4(gruplar.reduce((a, [, t]) => a + t, 0) / gruplar.length)
      const doviz = Object.entries(dovizSayac).sort((a, b) => b[1] - a[1])[0]?.[0] ?? dovizCinsi
      let kur = doviz === dovizCinsi ? dovizKuru : doviz === 'TRY' ? 1 : (kurCacheRef.current[doviz] ?? 1)
      let kurBulunamadi = false
      if (doviz !== dovizCinsi && doviz !== 'TRY' && kurCacheRef.current[doviz] == null) {
        try {
          const gun = tarih.format('YYYY-MM-DD')
          const [gunluk, son] = await Promise.all([dovizApi.getKurlar(gun), dovizApi.getSonKurlar()])
          const k = kurDegeri(gunluk.find((x) => x.dovizKodu === doviz), kurTipi) ?? kurDegeri(son.find((x) => x.dovizKodu === doviz), kurTipi)
          if (k == null) kurBulunamadi = true
          else { kur = k; kurCacheRef.current[doviz] = k }
        } catch {
          kurBulunamadi = true
        }
      }
      const karisikDoviz = Object.keys(dovizSayac).length > 1
      const grupSayac: Record<string, { ad: string; n: number }> = {}
      for (const k of nakislar) {
        const gk = k.susleme?.maliyetGrupKodu
        if (!gk) continue
        const ga = k.susleme?.maliyetGrup?.ad ?? gk
        grupSayac[gk] = { ad: ga, n: (grupSayac[gk]?.n ?? 0) + 1 }
      }
      const seciliGrup = Object.entries(grupSayac).sort((a, b) => b[1].n - a[1].n)[0]

      modal.confirm({
        title: 'Nakış Maliyeti (renk bazlı)',
        width: 560,
        okText: 'İşçiliğe Ekle',
        cancelText: 'Vazgeç',
        content: (
          <div className="!text-[11px]">
            <div className="!max-h-[280px] !overflow-auto !border !border-gray-200 !rounded-sm">
              <table className="!w-full">
                <thead className="!bg-gray-50">
                  <tr>
                    <th className="!text-left !px-2 !py-1">Renk</th>
                    <th className="!text-left !px-2 !py-1">Nakışlar</th>
                    <th className="!text-right !px-2 !py-1">Toplam</th>
                  </tr>
                </thead>
                <tbody>
                  {gruplar.map(([rid, t]) => (
                    <tr key={rid} className="!border-t !border-gray-100">
                      <td className="!px-2 !py-1">{renkAd.get(rid) ?? rid}</td>
                      <td className="!px-2 !py-1 !text-gray-500">{renkDetay.get(rid)?.join(', ')}</td>
                      <td className="!px-2 !py-1 !text-right">{fmt4(t)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="!mt-2 !flex !justify-between">
              <span>Ortalama (renk başına)</span>
              <span className="!font-semibold">{fmt4(ortalama)} {doviz}</span>
            </div>
            {karisikDoviz || kurBulunamadi ? (
              <div className="!mt-1 !text-[10px] !text-orange-500">
                {kurBulunamadi
                  ? `${doviz} kuru alınamadı; kur 1 kabul edildi.`
                  : 'Nakışlarda farklı döviz cinsleri var; ortalama tek dövizde toplanıyor.'} Gerekirse işçilik satırında düzeltin.
              </div>
            ) : null}
          </div>
        ),
        onOk: () => {
          const yeni: IscSatir = {
            ...bosIsc(doviz, kur),
            grupKodu: seciliGrup?.[0] ?? '',
            grupAdi: seciliGrup?.[1].ad ?? 'Nakış',
            aciklama: gruplar.length > 1 ? `Nakış ortalaması (${gruplar.length} renk)` : 'Nakış',
            adet: 1,
            birimFiyat: ortalama,
            suslemeKodu: nakislar.map((k) => k.susleme!.kod).join(',').slice(0, 50),
          }
          setIscilikler((prev) => {
            const kalanlar = prev.filter((s) => s.aciklama || num(s.birimFiyat) || num(s.adet) !== 1)
            return [...kalanlar, yeni]
          })
          message.success('Nakış maliyeti işçiliğe eklendi')
        },
      })
    } catch (e: any) {
      message.error(e?.message || 'Model reçetesi alınamadı')
    }
  }, [modelId, dovizCinsi, dovizKuru, kurTipi, tarih, message, modal])

  const handleSave = async () => {
    if (!modelId) { message.warning('Model seçin'); return }
    setSaving(true)
    try {
      const payload = {
        maliyetNo, tarih: tarih.format('YYYY-MM-DD'), modelId, cariHesapId,
        dovizCinsi, dovizKuru, verilenFiyat, verilenFiyatTL,
        ozelKod: ozelKod || null, erisimKodu: erisimKodu || null, aciklama: aciklama || null,
        urunGrami, uretimSuresi, uretimMaliyeti,
        bedenMaliyetOzeti: bedenOzetiJson(),
        hamMaddeler: hamMaddeler.filter((s) => s.malzemeId || s.malzemeKodu || num(s.birimFiyat) || num(s.kg) || num(s.mt) || num(s.adet)).map((s, i) => ({ ...s, sira: i, satirTutari: hesapHamTutar(s) })),
        iscilikler: iscilikler.filter((s) => s.aciklama || num(s.birimFiyat) || num(s.adet) !== 1).map((s, i) => ({ ...s, sira: i, satirTutari: hesapIscTutar(s) })),
        genelGiderler: genelGiderler.filter((s) => s.aciklama || num(s.birimFiyat) || num(s.miktar)).map((s, i) => ({ ...s, sira: i, satirTutari: hesapGidTutar(s) })),
      } as any
      if (id) { const r = await modelMaliyetCalismaApi.update(id, payload); setId(id); temizle(); message.success('Kaydedildi'); onKaydet?.(id, r) }
      else { const r = await modelMaliyetCalismaApi.create(payload); setId(r.id); temizle(); message.success('Oluşturuldu'); onKaydet?.(r.id, r) }
    } catch (e: any) { message.error(e?.message || 'Kaydetme hatası') }
    finally { setSaving(false) }
  }

  const handleSil = async () => {
    if (!id) return
    modal.confirm({
      title: 'Sil', content: `${maliyetNo} silinsin mi?`, okText: 'Sil', okButtonProps: { danger: true }, cancelText: 'Vazgeç',
      onOk: async () => { try { await modelMaliyetCalismaApi.remove(id); message.success('Silindi'); onClose() } catch { message.error('Silinemedi') } },
    })
  }

  const toolbarButtons = createToolbarButtons(
    { onSave: handleSave, onDelete: id ? handleSil : undefined },
    { save: { accent: kirli, disabled: saving || loading }, delete: { disabled: saving || loading } },
  )

  // Grid hücresi değişince ilgili state satırını güncelle: toplamlar (kar/zarar) anlık yeniden hesaplansın.
  const hucreDegisti = useCallback((tip: 'ham' | 'isc' | 'gid', e: any) => {
    if (!e.data || !e.colDef.field) return
    const { field, newValue } = e.colDef
    const satiriYaz = (patch: Record<string, unknown>) => {
      if (tip === 'ham') setHamMaddeler((p) => p.map((s) => (s.key === e.data.key ? { ...s, ...patch } : s)))
      else if (tip === 'isc') setIscilikler((p) => p.map((s) => (s.key === e.data.key ? { ...s, ...patch } : s)))
      else setGenelGiderler((p) => p.map((s) => (s.key === e.data.key ? { ...s, ...patch } : s)))
    }
    satiriYaz({ [field]: newValue })

    if (field !== 'dovizCinsi') return
    const api = e.api
    // Kur ağdan gelince yazılır; bu sırada kullanıcı başka hücre düzenliyorsa
    // rowData değişimi açık editörü sıfırlayacağı için düzenleme bitene kadar beklet.
    const satiriYazGuvenli = (patch: Record<string, unknown>) => {
      const odakta = () => {
        const el = document.activeElement as HTMLElement | null
        return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
      }
      const dene = (n = 0) => {
        if (((api?.getEditingCells?.().length ?? 0) > 0 || odakta()) && n < 50) { setTimeout(() => dene(n + 1), 200); return }
        satiriYaz(patch)
      }
      dene()
    }
    const d = newValue as string
    if (d === 'TRY') { kurCacheRef.current.TRY = 1; satiriYazGuvenli({ dovizKuru: 1 }); return }
    const onbellek = kurCacheRef.current[d]
    if (onbellek != null) satiriYazGuvenli({ dovizKuru: onbellek })
    const gun = tarih.format('YYYY-MM-DD')
    Promise.all([dovizApi.getKurlar(gun), dovizApi.getSonKurlar()]).then(([g, s]) => {
      const k = kurDegeri(g.find((x) => x.dovizKodu === d), kurTipi) ?? kurDegeri(s.find((x) => x.dovizKodu === d), kurTipi)
      if (k != null) { kurCacheRef.current[d] = k; satiriYazGuvenli({ dovizKuru: k }) }
    }).catch(() => {})
  }, [tarih, kurTipi])

  const baslikDovizDegistir = useCallback(async (v: string) => {
    const eski = dovizCinsi
    setDovizCinsi(v)
    const uygula = (k: number) => {
      setHamMaddeler((p) => p.map((s) => (s.dovizCinsi === eski || s.dovizCinsi === v) ? { ...s, dovizCinsi: v, dovizKuru: k } : s))
      setIscilikler((p) => p.map((s) => (s.dovizCinsi === eski || s.dovizCinsi === v) ? { ...s, dovizCinsi: v, dovizKuru: k } : s))
      setGenelGiderler((p) => p.map((s) => (s.dovizCinsi === eski || s.dovizCinsi === v) ? { ...s, dovizCinsi: v, dovizKuru: k } : s))
    }
    const onbellek = v === 'TRY' ? 1 : kurCacheRef.current[v]
    if (onbellek != null) { setDovizKuru(onbellek); uygula(onbellek) }
    const k = await kurGetir(v, tarih)
    if (k != null) uygula(k)
  }, [dovizCinsi, kurGetir, tarih])

  const hamCols = useMemo<ColDef<HamSatir>[]>(() => [
    {
      headerName: 'Grup Kod', field: 'grupKodu', width: 150, cellClass: '!p-0',
      cellRenderer: (p: any) => p.data ? (
        <SearchableMaliyetGrupSelect
          value={p.data.grupKodu}
          tur={HAM_GRUP_TURLERI}
          sadeceKod
          onChange={(kod, rec) => updateHam(p.data.key, { grupKodu: kod ?? '', grupAdi: rec?.ad ?? '' })}
        />
      ) : null,
    },
    { headerName: 'Grup Adı', field: 'grupAdi', width: 120 },
    {
      headerName: 'Malzeme Kod', field: 'malzemeKodu', width: 160, cellClass: '!p-0',
      cellRenderer: (p: any) => p.data ? (
        <SearchableMalzemeSelect
          value={p.data.malzemeKodu ?? ''}
          tipler={HAM_MALZEME_TIPLERI}
          onChange={(kod, rec) => updateHam(p.data.key, {
            malzemeKodu: kod ?? '',
            malzemeAdi: rec?.ad ?? '',
            malzemeId: rec?.id ?? null,
            tur: rec ? turForTip(rec.tip) : null,
            grupKodu: (rec as any)?.maliyetGrupKodu ?? p.data.grupKodu ?? '',
          })}
          className="!w-full"
          widthClass="!w-full"
        />
      ) : null,
    },
    { headerName: 'Malzeme Adı', field: 'malzemeAdi', width: 160 },
    { headerName: 'Tür', field: 'tur', width: 90, valueFormatter: (p) => maliyetGrupTurAdi(p.value) },
    { headerName: 'KG', field: 'kg', width: 80, type: 'rightAligned', cellRenderer: (p: any) => p.data ? <SayiHucre value={p.data.kg} onCommit={(v) => updateHam(p.data.key, { kg: v })} /> : null },
    { headerName: 'MT', field: 'mt', width: 80, type: 'rightAligned', cellRenderer: (p: any) => p.data ? <SayiHucre value={p.data.mt} onCommit={(v) => updateHam(p.data.key, { mt: v })} /> : null },
    { headerName: 'Adet', field: 'adet', width: 80, type: 'rightAligned', cellRenderer: (p: any) => p.data ? <SayiHucre value={p.data.adet} onCommit={(v) => updateHam(p.data.key, { adet: v })} /> : null },
    { headerName: 'Hesap Birimi', field: 'hesapBirimi', width: 100, cellRenderer: (p: any) => p.data ? <Select size="small" variant="borderless" allowClear value={p.data.hesapBirimi || undefined} className="!w-full !text-[11px]" options={[{ value: 'KG', label: 'KG' }, { value: 'MT', label: 'MT' }, { value: 'ADET', label: 'ADET' }]} onChange={(v) => updateHam(p.data.key, { hesapBirimi: v ?? null })} /> : null },
    { headerName: 'Birim Fiyat', field: 'birimFiyat', width: 100, type: 'rightAligned', cellRenderer: (p: any) => p.data ? <SayiHucre value={p.data.birimFiyat} onCommit={(v) => updateHam(p.data.key, { birimFiyat: v ?? 0 })} /> : null },
    { headerName: 'Döviz', field: 'dovizCinsi', width: 80, editable: true, cellEditor: 'agSelectCellEditor', cellEditorParams: { values: ['TRY', ...dovizler.map((d) => d.kod)] } },
    { headerName: 'Kur', field: 'dovizKuru', width: 90, type: 'rightAligned', cellRenderer: (p: any) => p.data ? <SayiHucre value={p.data.dovizKuru} onCommit={(v) => updateHam(p.data.key, { dovizKuru: v ?? 1 })} /> : null },
    { headerName: 'Miktar Bölen', field: 'miktarBolenAktif', width: 95, cellRenderer: (p: any) => p.data ? <label className="!flex !h-full !items-center !justify-center"><input type="checkbox" checked={!!p.data.miktarBolenAktif} onChange={(e) => updateHam(p.data.key, { miktarBolenAktif: e.target.checked })} /></label> : null },
    { headerName: 'Satır Tutarı (TL)', field: 'satirTutari', width: 120, type: 'rightAligned', valueGetter: (p) => hesapHamTutar(p.data as HamSatir), valueFormatter: (p) => fmt(num(p.value)) },
  ], [dovizler, updateHam])

  const iscCols = useMemo<ColDef<IscSatir>[]>(() => [
    {
      headerName: 'Grup Kod', field: 'grupKodu', width: 150, cellClass: '!p-0',
      cellRenderer: (p: any) => p.data ? (
        <SearchableMaliyetGrupSelect
          value={p.data.grupKodu}
          tur={ISC_GRUP_TURLERI}
          sadeceKod
          onChange={(kod, rec) => updateIsc(p.data.key, { grupKodu: kod ?? '', grupAdi: rec?.ad ?? '' })}
        />
      ) : null,
    },
    { headerName: 'Grup Adı', field: 'grupAdi', width: 130 },
    { headerName: 'Açıklama', field: 'aciklama', flex: 1, minWidth: 160, editable: true },
    { headerName: 'Adet', field: 'adet', width: 80, type: 'rightAligned', cellRenderer: (p: any) => p.data ? <SayiHucre value={p.data.adet} onCommit={(v) => updateIsc(p.data.key, { adet: v ?? 1 })} /> : null },
    { headerName: 'Birim Fiyat', field: 'birimFiyat', width: 100, type: 'rightAligned', cellRenderer: (p: any) => p.data ? <SayiHucre value={p.data.birimFiyat} onCommit={(v) => updateIsc(p.data.key, { birimFiyat: v ?? 0 })} /> : null },
    { headerName: 'Döviz', field: 'dovizCinsi', width: 80, editable: true, cellEditor: 'agSelectCellEditor', cellEditorParams: { values: ['TRY', ...dovizler.map((d) => d.kod)] } },
    { headerName: 'Kur', field: 'dovizKuru', width: 90, type: 'rightAligned', cellRenderer: (p: any) => p.data ? <SayiHucre value={p.data.dovizKuru} onCommit={(v) => updateIsc(p.data.key, { dovizKuru: v ?? 1 })} /> : null },
    { headerName: 'Satır Tutarı (TL)', field: 'satirTutari', width: 120, type: 'rightAligned', valueGetter: (p) => hesapIscTutar(p.data as IscSatir), valueFormatter: (p) => fmt(num(p.value)) },
    { headerName: 'Süsleme Kodu', field: 'suslemeKodu', width: 110, editable: true },
  ], [dovizler, updateIsc])

  const gidCols = useMemo<ColDef<GidSatir>[]>(() => [
    {
      headerName: 'Grup Kod', field: 'grupKodu', width: 150, cellClass: '!p-0',
      cellRenderer: (p: any) => p.data ? (
        <SearchableMaliyetGrupSelect
          value={p.data.grupKodu}
          tur={GID_GRUP_TURLERI}
          sadeceKod
          onChange={(kod, rec) => updateGid(p.data.key, { grupKodu: kod ?? '', grupAdi: rec?.ad ?? '' })}
        />
      ) : null,
    },
    { headerName: 'Grup Adı', field: 'grupAdi', width: 130 },
    { headerName: 'Açıklama', field: 'aciklama', flex: 1, minWidth: 160, editable: true },
    { headerName: 'Miktar', field: 'miktar', width: 90, type: 'rightAligned', cellRenderer: (p: any) => p.data ? <SayiHucre value={p.data.miktar} onCommit={(v) => updateGid(p.data.key, { miktar: v ?? 0 })} /> : null },
    { headerName: 'Birim Fiyat', field: 'birimFiyat', width: 100, type: 'rightAligned', cellRenderer: (p: any) => p.data ? <SayiHucre value={p.data.birimFiyat} onCommit={(v) => updateGid(p.data.key, { birimFiyat: v ?? 0 })} /> : null },
    { headerName: 'Döviz', field: 'dovizCinsi', width: 80, editable: true, cellEditor: 'agSelectCellEditor', cellEditorParams: { values: ['TRY', ...dovizler.map((d) => d.kod)] } },
    { headerName: 'Kur', field: 'dovizKuru', width: 90, type: 'rightAligned', cellRenderer: (p: any) => p.data ? <SayiHucre value={p.data.dovizKuru} onCommit={(v) => updateGid(p.data.key, { dovizKuru: v ?? 1 })} /> : null },
    { headerName: 'Satır Tutarı (TL)', field: 'satirTutari', width: 120, type: 'rightAligned', valueGetter: (p) => hesapGidTutar(p.data as GidSatir), valueFormatter: (p) => fmt(num(p.value)) },
  ], [dovizler, updateGid])

  const alan = ' !flex !items-center !gap-3'
  const etiket = ' !text-[12px] !text-[#6b7280] !w-28 !shrink-0'
  const input = ' !w-48 !text-[12px]'
  const bolumBaslik = ' !text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1'

  return (
    <div className="!flex !flex-col !h-full">
      <CardToolbar buttons={toolbarButtons} />
      <div className="!shrink-0 !p-3 !pb-0">
        <div className="!flex !gap-3 !items-start">
          <div className="!shrink-0 !border !border-gray-200 !rounded-sm !p-2">
            <div className={bolumBaslik}>Başlık Bilgileri</div>
            <div className="!flex !gap-6 !items-start">
              <div className="!space-y-0.5">
                <div className={alan}><div className={etiket}>Maliyet No</div><Input size="small" value={maliyetNo} onChange={(e) => setMaliyetNo(e.target.value)} className={input} /></div>
                <div className={alan}><div className={etiket}>Tarih</div><DatePicker size="small" value={tarih} onChange={(d) => d && setTarih(d)} format="DD.MM.YYYY" className={input} /></div>
                <div className={alan}><div className={etiket}>Model</div><div className="!w-48"><SearchableMalzemeSelect tip={5} value={modelKod || undefined} onChange={(kod, rec: any) => { const yeniModelId = rec?.id ?? null; setModelKod(kod); setModelId(yeniModelId); setModelAd(rec?.ad ?? ''); if (rec?.ureticiFirmaKodu) setCariKod(rec.ureticiFirmaKodu); if (yeniModelId && yeniModelId !== modelId && hamMaddeler.every(bosHamSatir)) void receteGetir(yeniModelId, true) }} className="!w-full" widthClass="!w-full" /></div></div>
                <div className={alan}><div className={etiket}>Model Adı</div><Input size="small" value={modelAd} readOnly className={`${input} !bg-gray-50`} /></div>
                <div className={alan}><div className={etiket}>Cari Hesap</div><div className="!w-48"><SearchableCariSelect value={cariKod || undefined} onChange={(kod, rec: any) => { setCariKod(kod); setCariHesapId(rec?.id ?? null) }} className="!w-full" widthClass="!w-full" /></div></div>
                <div className={alan}><div className={etiket}>Döviz</div><Select size="small" value={dovizCinsi} onChange={baslikDovizDegistir} options={dovizOpts} className={input} /></div>
                <div className={alan}><div className={etiket}>Döviz Kuru</div><InputNumber size="small" value={dovizKuru} onChange={(v) => setDovizKuru(parseSayi(v as string | number | null) || 1)} min={0} step={0.0001} className={input} /></div>
                <div className={alan}><div className={etiket}>Verilen Fiyat</div><InputNumber size="small" value={verilenFiyat} onChange={(v) => setVerilenFiyat(parseSayi(v as string | number | null))} min={0} className={input} /></div>
                <div className={alan}><div className={etiket}>Verilen Fiyat (TL)</div><Input size="small" value={fmt(verilenFiyatTL)} readOnly className={`${input} !bg-gray-50 !text-right`} /></div>
              </div>
              <div className="!space-y-0.5">
                <div className={alan}><div className={etiket}>Özel Kod</div><Input size="small" value={ozelKod} onChange={(e) => setOzelKod(e.target.value)} className={input} /></div>
                <div className={alan}><div className={etiket}>Erişim Kodu</div><Input size="small" value={erisimKodu} onChange={(e) => setErisimKodu(e.target.value)} className={input} /></div>
                <div className={alan}><div className={etiket}>Ürün Gramı</div><InputNumber size="small" value={urunGrami} onChange={(v) => setUrunGrami(v == null ? null : parseSayi(v as string | number))} className={input} /></div>
                <div className={alan}><div className={etiket}>Üretim Süresi</div><InputNumber size="small" value={uretimSuresi} onChange={(v) => setUretimSuresi(v == null ? null : parseSayi(v as string | number))} className={input} /></div>
                <div className={alan}><div className={etiket}>Üretim Maliyeti</div><InputNumber size="small" value={uretimMaliyeti} onChange={(v) => setUretimMaliyeti(v == null ? null : parseSayi(v as string | number))} className={input} /></div>
                <div className={alan}><div className={etiket}>Açıklama</div><Input size="small" value={aciklama} onChange={(e) => setAciklama(e.target.value)} className={input} /></div>
              </div>
            </div>
          </div>
          <div className="!ml-auto !flex !items-start !gap-3 !shrink-0">
            {bedenHesap && (
              <div className="!w-72 !shrink-0 !border !border-gray-200 !rounded-sm !p-2">
                <div className="!flex !items-center !justify-between !mb-1">
                  <div className={bolumBaslik}>Beden Bazlı Maliyet</div>
                  {bedenOturum && <Button size="small" onClick={bedenYansit} className="!text-[10px] !h-5">Satırlara yansıt</Button>}
                </div>
                <div className="!space-y-1 !text-[12px]">
                  {bedenHesap.rows.map((b) => (
                    <div key={b.id} className="!flex !items-center !gap-1.5">
                      <span className="!w-10 !text-[#6b7280]">{b.kod}</span>
                      <span className="!flex-1 !text-right">{fmt(b.birim)}</span>
                      <InputNumber size="small" min={0} max={100} value={bedenPaylari[b.id] ?? null} onChange={(v) => setBedenPaylari((p) => ({ ...p, [b.id]: parseSayi(v as string | number | null) }))} className="!w-16" />
                      <span className="!w-16 !text-right">{b.pay > 0 ? fmt(b.agirlikli) : '-'}</span>
                    </div>
                  ))}
                  <div className="!border-t !pt-1 !flex !justify-between !font-semibold"><span>Ağırlıklı Birim Maliyet</span><span>{fmt(bedenHesap.agirlikliToplam)}</span></div>
                  <div className={`!flex !justify-between ${verilenFiyatTL - bedenHesap.agirlikliToplam < 0 ? '!text-red-600' : '!text-green-600'}`}><span>Fiyat Farkı</span><span>{fmt(verilenFiyatTL - bedenHesap.agirlikliToplam)}</span></div>
                </div>
                <div className="!text-[10px] !text-[#9ca3af] !mt-1">Pay boşsa eşit dağıtılır; toplam %100 değilse otomatik normalize edilir. İşçilik ve genel gider her bedende ortaktır.</div>
              </div>
            )}
            <div className="!w-72 !shrink-0 !border !border-gray-200 !rounded-sm !p-2">
              <div className={bolumBaslik}>Kar / Zarar</div>
              <div className="!space-y-1 !text-[12px]">
                <div className="!flex !justify-between"><span className="!text-[#6b7280]">Ham Madde</span><span className="!font-medium">{fmt(hamToplam)}</span></div>
                <div className="!flex !justify-between"><span className="!text-[#6b7280]">İşçilik</span><span className="!font-medium">{fmt(iscToplam)}</span></div>
                <div className="!flex !justify-between"><span className="!text-[#6b7280]">Genel Gider</span><span className="!font-medium">{fmt(gidToplam)}</span></div>
                <div className="!border-t !pt-1 !flex !justify-between !font-semibold"><span>Toplam Maliyet</span><span>{fmt(toplamMaliyet)}</span></div>
                <div className="!flex !justify-between"><span className="!text-[#6b7280]">Verilen Fiyat (TL)</span><span className="!font-medium">{fmt(verilenFiyatTL)}</span></div>
                <div className={`!border-t !pt-1 !flex !justify-between !font-bold ${karZarar < 0 ? '!text-red-600' : '!text-green-600'}`}><span>Kar / Zarar</span><span>{fmt(karZarar)}</span></div>
                <div className={`!flex !justify-between !font-semibold ${karZarar < 0 ? '!text-red-600' : '!text-green-600'}`}><span>Marj %</span><span>{fmt(marj)}%</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="!flex-1 !overflow-auto !p-3 !space-y-3">
        <div className="!border !border-gray-200 !rounded-sm !p-2">
          <div className="!flex !items-center !justify-between !mb-1">
            <div className={bolumBaslik}>Ham Madde Maliyeti</div>
            <div className="!flex !items-center !gap-1.5">
              <Button size="small" type="dashed" icon={<DownloadOutlined />} onClick={() => receteGetir(modelId)} className="!text-[12px]">Modelden Getir</Button>
              <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={() => setHamMaddeler((p) => [...p, bosHam(dovizCinsi, dovizKuru)])} className="!text-[12px]">Satır Ekle</Button>
            </div>
          </div>
          <div style={{ height: 220 }}><DataGrid rowData={hamMaddeler} columnDefs={hamCols} domLayout="normal" storageKey="maliyetHamMadde" getRowId={(p: any) => p.data.key} onCellValueChanged={(e: any) => hucreDegisti('ham', e)} /></div>
        </div>
        <div className="!border !border-gray-200 !rounded-sm !p-2">
          <div className="!flex !items-center !justify-between !mb-1"><div className={bolumBaslik}>İşçilik Maliyeti</div><div className="!flex !gap-1"><Button size="small" type="dashed" icon={<DownloadOutlined />} onClick={nakisGetir} className="!text-[12px]">Nakışları Getir</Button><Button size="small" type="dashed" icon={<PlusOutlined />} onClick={() => setIscilikler((p) => [...p, bosIsc(dovizCinsi, dovizKuru)])} className="!text-[12px]">Satır Ekle</Button></div></div>
          <div style={{ height: 180 }}><DataGrid rowData={iscilikler} columnDefs={iscCols} domLayout="normal" storageKey="maliyetIscilik" getRowId={(p: any) => p.data.key} onCellValueChanged={(e: any) => hucreDegisti('isc', e)} /></div>
        </div>
        <div className="!border !border-gray-200 !rounded-sm !p-2">
          <div className="!flex !items-center !justify-between !mb-1"><div className={bolumBaslik}>Genel Giderler</div><Button size="small" type="dashed" icon={<PlusOutlined />} onClick={() => setGenelGiderler((p) => [...p, bosGid(dovizCinsi, dovizKuru)])} className="!text-[12px]">Satır Ekle</Button></div>
          <div style={{ height: 180 }}><DataGrid rowData={genelGiderler} columnDefs={gidCols} domLayout="normal" storageKey="maliyetGenelGider" getRowId={(p: any) => p.data.key} onCellValueChanged={(e: any) => hucreDegisti('gid', e)} /></div>
        </div>
      </div>
    </div>
  )
}
