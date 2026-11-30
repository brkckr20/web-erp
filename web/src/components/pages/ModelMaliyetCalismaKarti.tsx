'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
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
  const miktar = hb === 'KG' ? num(s.kg) : hb === 'MT' ? num(s.mt) : hb === 'ADET' ? num(s.adet) : 0
  const bolen = s.miktarBolenAktif && num(s.miktarBolen) > 0 ? (1 / num(s.miktarBolen)) : 1
  return Math.round((num(s.birimFiyat) * miktar * bolen * num(s.dovizKuru)) * 100) / 100
}
const hesapIscTutar = (s: IscSatir) => Math.round((num(s.adet) * num(s.birimFiyat) * num(s.dovizKuru)) * 100) / 100
const hesapGidTutar = (s: GidSatir) => Math.round((num(s.miktar) * num(s.birimFiyat) * num(s.dovizKuru)) * 100) / 100

const HAM_GRUP_TURLERI = ['iplik', 'aksesuar', 'kumas', 'diger']
const ISC_GRUP_TURLERI = ['iscilik', 'diger']
const GID_GRUP_TURLERI = ['genel_gider', 'diger']
const HAM_MALZEME_TIPLERI = [1, 2, 3, 4]
const TUR_BY_MALZEME_TIP: Record<number, string> = { 1: 'diger', 2: 'kumas', 3: 'iplik', 4: 'aksesuar' }
const turForTip = (tip?: number | null) => (tip == null ? null : (TUR_BY_MALZEME_TIP[tip] ?? 'diger'))

interface Props { id?: number; onClose: () => void; onKaydet?: (yeniId: number) => void; onKirliChange?: (kirli: boolean) => void }

export default function ModelMaliyetCalismaKarti({ id: propId, onClose, onKaydet, onKirliChange }: Props) {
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
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const { kirli, temizle } = useKirli([maliyetNo, tarih, modelId, cariHesapId, dovizCinsi, dovizKuru, verilenFiyat, ozelKod, erisimKodu, aciklama, urunGrami, uretimSuresi, uretimMaliyeti, hamMaddeler, iscilikler, genelGiderler])
  useEffect(() => { onKirliChange?.(kirli) }, [kirli, onKirliChange])
  useEffect(() => { dovizApi.list().then((l) => setDovizler(l.filter((d) => d.kullanimda))).catch(() => {}); getMerkezKurTipi().then(setKurTipi).catch(() => {}) }, [])
  const dovizOpts = useMemo(() => { const o = dovizler.map((d) => ({ value: d.kod, label: `${d.kod} - ${d.ad}` })); if (!o.some((x) => x.value === 'TRY')) o.unshift({ value: 'TRY', label: 'TRY - Türk Lirası' }); return o }, [dovizler])

  const kurGetir = useCallback(async (doviz: string, t: Dayjs) => {
    if (doviz === 'TRY') { setDovizKuru(1); return 1 }
    try {
      const gun = t.format('YYYY-MM-DD')
      const [gunluk, son] = await Promise.all([dovizApi.getKurlar(gun), dovizApi.getSonKurlar()])
      const k = kurDegeri(gunluk.find((x) => x.dovizKodu === doviz), kurTipi) ?? kurDegeri(son.find((x) => x.dovizKodu === doviz), kurTipi)
      if (k == null) { message.warning(`${doviz} için kur bulunamadı`); return null }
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
  }, [])

  useEffect(() => {
    if (!propId) return
    setLoading(true)
    modelMaliyetCalismaApi.get(propId).then(doldur).catch(() => message.error('Maliyet çalışması yüklenemedi')).finally(() => { setLoading(false); temizle() })
  }, [propId, doldur, message, temizle])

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

  const modeldenGetir = useCallback(async () => {
    if (!modelId) { message.warning('Önce model seçin'); return }
    try {
      const recete = await modelReceteApi.getByMalzeme(modelId)
      const kalemler = (recete.kalemler ?? []).filter((k) => k.malzeme && [2, 3, 4].includes(k.malzeme.tip))
      if (!kalemler.length) { message.info('Model reçetesinde iplik/aksesuar/kumaş bulunamadı'); return }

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
      const yeni: HamSatir[] = []
      for (const k of kalemler) {
        if (!k.malzeme || mevcut.has(k.malzeme.id)) continue
        const miktar = (k.olculer ?? []).reduce((a, o) => a + num(o.miktar), 0) || null
        const birim = (k.malzeme.hesapBirimi ?? '').toLowerCase()
        const hesapBirimi = birim.includes('kg') ? 'KG' : birim.includes('mt') ? 'MT' : birim.includes('adet') ? 'ADET' : null
        const d = k.dovizCinsi || dovizCinsi
        yeni.push({
          key: nk(),
          grupKodu: '', grupAdi: '',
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
      if (!yeni.length) { message.info('Eklenecek yeni hammadde bulunamadı'); return }
      const kalanlar = hamMaddeler.filter((s) => s.malzemeId || s.malzemeKodu || num(s.birimFiyat) || num(s.kg) || num(s.mt) || num(s.adet))
      setHamMaddeler([...kalanlar, ...yeni])
      message.success(`${yeni.length} hammadde model reçetesinden eklendi`)
    } catch (e: any) {
      message.error(e?.message || 'Model reçetesi alınamadı')
    }
  }, [modelId, hamMaddeler, tarih, dovizCinsi, kurTipi, message])

  const handleSave = async () => {
    if (!modelId) { message.warning('Model seçin'); return }
    setSaving(true)
    try {
      const payload = {
        maliyetNo, tarih: tarih.format('YYYY-MM-DD'), modelId, cariHesapId,
        dovizCinsi, dovizKuru, verilenFiyat, verilenFiyatTL,
        ozelKod: ozelKod || null, erisimKodu: erisimKodu || null, aciklama: aciklama || null,
        urunGrami, uretimSuresi, uretimMaliyeti,
        hamMaddeler: hamMaddeler.filter((s) => s.malzemeId || s.malzemeKodu || num(s.birimFiyat) || num(s.kg) || num(s.mt) || num(s.adet)).map((s, i) => ({ ...s, sira: i, satirTutari: hesapHamTutar(s) })),
        iscilikler: iscilikler.filter((s) => s.aciklama || num(s.birimFiyat) || num(s.adet) !== 1).map((s, i) => ({ ...s, sira: i, satirTutari: hesapIscTutar(s) })),
        genelGiderler: genelGiderler.filter((s) => s.aciklama || num(s.birimFiyat) || num(s.miktar)).map((s, i) => ({ ...s, sira: i, satirTutari: hesapGidTutar(s) })),
      } as any
      if (id) { const r = await modelMaliyetCalismaApi.update(id, payload); doldur(r); temizle(); message.success('Kaydedildi') }
      else { const r = await modelMaliyetCalismaApi.create(payload); doldur(r); temizle(); message.success('Oluşturuldu'); onKaydet?.(r.id) }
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

  const onCellChangeKur = useCallback((e: any) => {
    if (e.colDef.field !== 'dovizCinsi') return
    const d = e.newValue
    if (d === 'TRY') { e.node.setDataValue('dovizKuru', 1); return }
    const gun = tarih.format('YYYY-MM-DD')
    Promise.all([dovizApi.getKurlar(gun), dovizApi.getSonKurlar()]).then(([g, s]) => {
      const k = kurDegeri(g.find((x) => x.dovizKodu === d), kurTipi) ?? kurDegeri(s.find((x) => x.dovizKodu === d), kurTipi)
      if (k != null) e.node.setDataValue('dovizKuru', k)
    }).catch(() => {})
  }, [tarih, kurTipi])

  const hamCols = useMemo<ColDef<HamSatir>[]>(() => [
    {
      headerName: 'Grup Kod', field: 'grupKodu', width: 150, cellClass: '!p-0',
      cellRenderer: (p: any) => p.data ? (
        <SearchableMaliyetGrupSelect
          value={p.data.grupKodu}
          tur={HAM_GRUP_TURLERI}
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
          })}
          className="!w-full"
          widthClass="!w-full"
        />
      ) : null,
    },
    { headerName: 'Malzeme Adı', field: 'malzemeAdi', width: 160 },
    { headerName: 'Tür', field: 'tur', width: 90, valueFormatter: (p) => maliyetGrupTurAdi(p.value) },
    { headerName: 'KG', field: 'kg', width: 80, editable: true, type: 'rightAligned', valueFormatter: (p) => p.value == null ? '' : fmt4(num(p.value)) },
    { headerName: 'MT', field: 'mt', width: 80, editable: true, type: 'rightAligned', valueFormatter: (p) => p.value == null ? '' : fmt4(num(p.value)) },
    { headerName: 'Adet', field: 'adet', width: 80, editable: true, type: 'rightAligned', valueFormatter: (p) => p.value == null ? '' : fmt4(num(p.value)) },
    { headerName: 'Hesap Birimi', field: 'hesapBirimi', width: 100, editable: true, cellEditor: 'agSelectCellEditor', cellEditorParams: { values: [null, 'KG', 'MT', 'ADET'] } },
    { headerName: 'Birim Fiyat', field: 'birimFiyat', width: 100, editable: true, type: 'rightAligned', valueFormatter: (p) => fmt4(num(p.value)) },
    { headerName: 'Döviz', field: 'dovizCinsi', width: 80, editable: true, cellEditor: 'agSelectCellEditor', cellEditorParams: { values: ['TRY', ...dovizler.map((d) => d.kod)] } },
    { headerName: 'Kur', field: 'dovizKuru', width: 90, editable: true, type: 'rightAligned', valueFormatter: (p) => Number(num(p.value)).toFixed(4) },
    { headerName: 'Miktar Bölen', field: 'miktarBolenAktif', width: 95, editable: true, cellRenderer: (p: any) => <input type="checkbox" checked={!!p.value} onChange={(e) => { p.node.setDataValue('miktarBolenAktif', e.target.checked) }} /> },
    { headerName: 'Bölen', field: 'miktarBolen', width: 80, editable: (p) => !!p.data?.miktarBolenAktif, type: 'rightAligned', valueFormatter: (p) => fmt4(num(p.value)) },
    { headerName: 'Satır Tutarı (TL)', field: 'satirTutari', width: 120, type: 'rightAligned', valueGetter: (p) => hesapHamTutar(p.data as HamSatir), valueFormatter: (p) => fmt(num(p.value)) },
  ], [dovizler, updateHam])

  const iscCols = useMemo<ColDef<IscSatir>[]>(() => [
    {
      headerName: 'Grup Kod', field: 'grupKodu', width: 150, cellClass: '!p-0',
      cellRenderer: (p: any) => p.data ? (
        <SearchableMaliyetGrupSelect
          value={p.data.grupKodu}
          tur={ISC_GRUP_TURLERI}
          onChange={(kod, rec) => updateIsc(p.data.key, { grupKodu: kod ?? '', grupAdi: rec?.ad ?? '' })}
        />
      ) : null,
    },
    { headerName: 'Grup Adı', field: 'grupAdi', width: 130 },
    { headerName: 'Açıklama', field: 'aciklama', flex: 1, minWidth: 160, editable: true },
    { headerName: 'Adet', field: 'adet', width: 80, editable: true, type: 'rightAligned', valueFormatter: (p) => fmt4(num(p.value)) },
    { headerName: 'Birim Fiyat', field: 'birimFiyat', width: 100, editable: true, type: 'rightAligned', valueFormatter: (p) => fmt4(num(p.value)) },
    { headerName: 'Döviz', field: 'dovizCinsi', width: 80, editable: true, cellEditor: 'agSelectCellEditor', cellEditorParams: { values: ['TRY', ...dovizler.map((d) => d.kod)] } },
    { headerName: 'Kur', field: 'dovizKuru', width: 90, editable: true, type: 'rightAligned', valueFormatter: (p) => Number(num(p.value)).toFixed(4) },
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
          onChange={(kod, rec) => updateGid(p.data.key, { grupKodu: kod ?? '', grupAdi: rec?.ad ?? '' })}
        />
      ) : null,
    },
    { headerName: 'Grup Adı', field: 'grupAdi', width: 130 },
    { headerName: 'Açıklama', field: 'aciklama', flex: 1, minWidth: 160, editable: true },
    { headerName: 'Miktar', field: 'miktar', width: 90, editable: true, type: 'rightAligned', valueFormatter: (p) => fmt4(num(p.value)) },
    { headerName: 'Birim Fiyat', field: 'birimFiyat', width: 100, editable: true, type: 'rightAligned', valueFormatter: (p) => fmt4(num(p.value)) },
    { headerName: 'Döviz', field: 'dovizCinsi', width: 80, editable: true, cellEditor: 'agSelectCellEditor', cellEditorParams: { values: ['TRY', ...dovizler.map((d) => d.kod)] } },
    { headerName: 'Kur', field: 'dovizKuru', width: 90, editable: true, type: 'rightAligned', valueFormatter: (p) => Number(num(p.value)).toFixed(4) },
    { headerName: 'Satır Tutarı (TL)', field: 'satirTutari', width: 120, type: 'rightAligned', valueGetter: (p) => hesapGidTutar(p.data as GidSatir), valueFormatter: (p) => fmt(num(p.value)) },
  ], [dovizler, updateGid])

  const alan = ' !flex !items-center !gap-3'
  const etiket = ' !text-[12px] !text-[#6b7280] !w-28 !shrink-0'
  const input = ' !w-48 !text-[12px]'
  const bolumBaslik = ' !text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-1'

  return (
    <div className="!flex !flex-col !h-full">
      <CardToolbar buttons={toolbarButtons} />
      <div className="!flex-1 !overflow-auto !p-3 !space-y-3">
        <div className="!flex !gap-3 !items-start">
          <div className="!shrink-0 !border !border-gray-200 !rounded-sm !p-2">
            <div className={bolumBaslik}>Başlık Bilgileri</div>
            <div className="!flex !gap-6 !items-start">
              <div className="!space-y-0.5">
                <div className={alan}><div className={etiket}>Maliyet No</div><Input size="small" value={maliyetNo} onChange={(e) => setMaliyetNo(e.target.value)} className={input} /></div>
                <div className={alan}><div className={etiket}>Tarih</div><DatePicker size="small" value={tarih} onChange={(d) => d && setTarih(d)} format="DD.MM.YYYY" className={input} /></div>
                <div className={alan}><div className={etiket}>Model</div><div className="!w-48"><SearchableMalzemeSelect tip={5} value={modelKod || undefined} onChange={(kod, rec: any) => { setModelKod(kod); setModelId(rec?.id ?? null); setModelAd(rec?.ad ?? ''); if (rec?.ureticiFirmaKodu) setCariKod(rec.ureticiFirmaKodu) }} className="!w-full" widthClass="!w-full" /></div></div>
                <div className={alan}><div className={etiket}>Model Adı</div><Input size="small" value={modelAd} readOnly className={`${input} !bg-gray-50`} /></div>
                <div className={alan}><div className={etiket}>Cari Hesap</div><div className="!w-48"><SearchableCariSelect value={cariKod || undefined} onChange={(kod, rec: any) => { setCariKod(kod); setCariHesapId(rec?.id ?? null) }} className="!w-full" widthClass="!w-full" /></div></div>
                <div className={alan}><div className={etiket}>Döviz</div><Select size="small" value={dovizCinsi} onChange={async (v) => { setDovizCinsi(v); const k = await kurGetir(v, tarih); if (k != null) { setHamMaddeler((p) => p.map((s) => s.dovizCinsi === dovizCinsi ? { ...s, dovizCinsi: v, dovizKuru: k } : s)); setIscilikler((p) => p.map((s) => s.dovizCinsi === dovizCinsi ? { ...s, dovizCinsi: v, dovizKuru: k } : s)); setGenelGiderler((p) => p.map((s) => s.dovizCinsi === dovizCinsi ? { ...s, dovizCinsi: v, dovizKuru: k } : s)) } }} options={dovizOpts} className={input} /></div>
                <div className={alan}><div className={etiket}>Döviz Kuru</div><InputNumber size="small" value={dovizKuru} onChange={(v) => setDovizKuru(num(v) || 1)} min={0} step={0.0001} className={input} /></div>
                <div className={alan}><div className={etiket}>Verilen Fiyat</div><InputNumber size="small" value={verilenFiyat} onChange={(v) => setVerilenFiyat(num(v))} min={0} className={input} /></div>
                <div className={alan}><div className={etiket}>Verilen Fiyat (TL)</div><Input size="small" value={fmt(verilenFiyatTL)} readOnly className={`${input} !bg-gray-50 !text-right`} /></div>
              </div>
              <div className="!space-y-0.5">
                <div className={alan}><div className={etiket}>Özel Kod</div><Input size="small" value={ozelKod} onChange={(e) => setOzelKod(e.target.value)} className={input} /></div>
                <div className={alan}><div className={etiket}>Erişim Kodu</div><Input size="small" value={erisimKodu} onChange={(e) => setErisimKodu(e.target.value)} className={input} /></div>
                <div className={alan}><div className={etiket}>Ürün Gramı</div><InputNumber size="small" value={urunGrami} onChange={(v) => setUrunGrami(v == null ? null : num(v))} className={input} /></div>
                <div className={alan}><div className={etiket}>Üretim Süresi</div><InputNumber size="small" value={uretimSuresi} onChange={(v) => setUretimSuresi(v == null ? null : num(v))} className={input} /></div>
                <div className={alan}><div className={etiket}>Üretim Maliyeti</div><InputNumber size="small" value={uretimMaliyeti} onChange={(v) => setUretimMaliyeti(v == null ? null : num(v))} className={input} /></div>
                <div className={alan}><div className={etiket}>Açıklama</div><Input size="small" value={aciklama} onChange={(e) => setAciklama(e.target.value)} className={input} /></div>
              </div>
            </div>
          </div>
          <div className="!ml-auto !w-72 !shrink-0 !border !border-gray-200 !rounded-sm !p-2">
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
        <div className="!border !border-gray-200 !rounded-sm !p-2">
          <div className="!flex !items-center !justify-between !mb-1">
            <div className={bolumBaslik}>Ham Madde Maliyeti</div>
            <div className="!flex !items-center !gap-1.5">
              <Button size="small" type="dashed" icon={<DownloadOutlined />} onClick={modeldenGetir} className="!text-[12px]">Modelden Getir</Button>
              <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={() => setHamMaddeler((p) => [...p, bosHam(dovizCinsi, dovizKuru)])} className="!text-[12px]">Satır Ekle</Button>
            </div>
          </div>
          <div style={{ height: 220 }}><DataGrid rowData={hamMaddeler} columnDefs={hamCols} domLayout="normal" storageKey="maliyetHamMadde" getRowId={(p: any) => p.data.key} onCellValueChanged={onCellChangeKur} /></div>
        </div>
        <div className="!border !border-gray-200 !rounded-sm !p-2">
          <div className="!flex !items-center !justify-between !mb-1"><div className={bolumBaslik}>İşçilik Maliyeti</div><Button size="small" type="dashed" icon={<PlusOutlined />} onClick={() => setIscilikler((p) => [...p, bosIsc(dovizCinsi, dovizKuru)])} className="!text-[12px]">Satır Ekle</Button></div>
          <div style={{ height: 180 }}><DataGrid rowData={iscilikler} columnDefs={iscCols} domLayout="normal" storageKey="maliyetIscilik" getRowId={(p: any) => p.data.key} onCellValueChanged={onCellChangeKur} /></div>
        </div>
        <div className="!border !border-gray-200 !rounded-sm !p-2">
          <div className="!flex !items-center !justify-between !mb-1"><div className={bolumBaslik}>Genel Giderler</div><Button size="small" type="dashed" icon={<PlusOutlined />} onClick={() => setGenelGiderler((p) => [...p, bosGid(dovizCinsi, dovizKuru)])} className="!text-[12px]">Satır Ekle</Button></div>
          <div style={{ height: 180 }}><DataGrid rowData={genelGiderler} columnDefs={gidCols} domLayout="normal" storageKey="maliyetGenelGider" getRowId={(p: any) => p.data.key} onCellValueChanged={onCellChangeKur} /></div>
        </div>
      </div>
    </div>
  )
}
