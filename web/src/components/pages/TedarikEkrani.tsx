'use client'

import { useState, useMemo, useCallback, useEffect } from 'react'
import { Select, Button, App, Spin, Dropdown } from 'antd'
import type { MenuProps } from 'antd'
import { CalculatorOutlined, WarningOutlined } from '@ant-design/icons'
import DataGrid from '@/components/shared/DataGrid'
import { siparisApi, type Siparis, type SiparisKalem } from '@/lib/siparis-api'
import { tedarikApi, type HesaplaSonuc } from '@/lib/tedarik-api'
import type { ColDef } from 'ag-grid-community'

export type TedarikTipi = 'kumas' | 'iplik' | 'aksesuar'

const TEDARIK_BASLIKLAR: Record<TedarikTipi, string> = {
  kumas: 'Kumaş Tedarik',
  iplik: 'İplik Tedarik',
  aksesuar: 'Aksesuar Tedarik',
}

interface TedarikEkraniProps {
  tip: TedarikTipi
  baslangicSiparisId?: number
}

interface SiparisOption {
  value: number
  label: string
}

interface KumasDetaySatir {
  id?: number
  kumasKod: string
  kumasAdi: string
  varyant: string
  renk: string
  adet: number
  birim: string
  netMetraj: number
  kfMetraj: number
}

interface KumasIhtiyacSatir {
  kumasKod: string
  kumasAdi: string
  varyant: string
  renk: string
  adet: number
  birim: string
  netMetraj: number
  kfMetraj: number
}

interface MalzemeDetaySatir {
  id?: number
  malzemeKodu: string
  malzemeAdi: string
  varyant: string
  renk: string
  beden: string
  miktar: number
  kfMiktar: number
  birim: string
}

interface MalzemeIhtiyacSatir {
  malzemeKodu: string
  malzemeAdi: string
  varyant: string
  renk: string
  beden: string
  miktar: number
  kfMiktar: number
  birim: string
}

interface SatirKaynak {
  id?: number
  malzemeKod: string
  malzemeAd: string
  kumasGrupKod?: string | null
  renkKod?: string | null
  renkAd?: string | null
  bedenKod?: string | null
  birim: string
  brutMiktar: number
  netMiktar: number
}

const fmt = (v: number | null | undefined, basamak = 2): string => {
  if (v === null || v === undefined || isNaN(v)) return ''
  return v.toLocaleString('tr-TR', { minimumFractionDigits: basamak, maximumFractionDigits: basamak })
}

// Aynı kumaş (varyant + renk) altındaki erişim kalemleri tek satırda kümülatif
// toplanır; kod/ad listeleri benzersiz ve virgülle ayrılmış olarak birleştirilir.
const birlestirDeger = (mevcut: string, yeni: string): string => {
  if (!yeni) return mevcut
  if (!mevcut) return yeni
  if (mevcut.split(', ').includes(yeni)) return mevcut
  return `${mevcut}, ${yeni}`
}

const kesimFazlasiYuzde = (siparis: Siparis | null): number => {
  if (!siparis?.kesimFazlasi) return 0
  const n = parseFloat(String(siparis.kesimFazlasi).replace('%', '').replace(',', '.'))
  return isNaN(n) ? 0 : n
}

/**
 * Miktarı olan renk satırlarında rengi seçilmemiş kumaş gruplarını döndürür.
 * Bu gruplar tedarik hesabına dahil edilmez; kullanıcı hesaplama ekranında uyarılır.
 */
const eksikRenkliKumasGruplari = (kalem: SiparisKalem | null): string[] => {
  const eksik = new Set<string>()
  for (const renk of kalem?.renkler ?? []) {
    const adet = (renk.bedenler ?? []).reduce((acc, b) => acc + (Number(b.miktar) || 0), 0)
    if (adet <= 0) continue
    for (const g of renk.kumasGruplari ?? []) {
      if (!g.renkId) eksik.add(g.kumasGrup?.kod ?? `#${g.kumasGrupId}`)
    }
  }
  return [...eksik]
}

export default function TedarikEkrani({ tip, baslangicSiparisId }: TedarikEkraniProps) {
  const { message, modal } = App.useApp()
  const [siparisler, setSiparisler] = useState<SiparisOption[]>([])
  const [siparislerLoading, setSiparislerLoading] = useState(true)
  const [siparisId, setSiparisId] = useState<number | null>(null)
  const [siparis, setSiparis] = useState<Siparis | null>(null)
  const [siparisLoading, setSiparisLoading] = useState(false)
  const [modelKey, setModelKey] = useState<string | null>(null)
  const [hesaplamaLoading, setHesaplamaLoading] = useState(false)
  const [kayitLoading, setKayitLoading] = useState(false)
  const [detaySatirlar, setDetaySatirlar] = useState<(KumasDetaySatir | MalzemeDetaySatir)[]>([])
  const [ihtiyacSatirlar, setIhtiyacSatirlar] = useState<(KumasIhtiyacSatir | MalzemeIhtiyacSatir)[]>([])
  const [durum, setDurum] = useState('')
  const [seciliDetayId, setSeciliDetayId] = useState<number | null>(null)
  const [bayatMi, setBayatMi] = useState(false)

  useEffect(() => {
    let active = true
    siparisApi
      .list()
      .then((list) => {
        if (!active) return
        setSiparisler(
          list.map((s) => ({
            value: s.id,
            label: `${s.siparisNo}${s.cariHesap ? ' - ' + s.cariHesap.ad : ''}`,
          })),
        )
      })
      .catch(() => {
        if (active) setSiparisler([])
      })
      .finally(() => {
        if (active) setSiparislerLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const loadSiparis = async (id: number) => {
    setSiparisLoading(true)
    setModelKey(null)
    setDetaySatirlar([])
    setIhtiyacSatirlar([])
    setDurum('')
    try {
      const s = await siparisApi.get(id)
      setSiparis(s)
      setSiparisId(id)
    } catch {
      message.error('Sipariş yüklenemedi')
      setSiparis(null)
    } finally {
      setSiparisLoading(false)
    }
  }

  useEffect(() => {
    if (baslangicSiparisId) loadSiparis(baslangicSiparisId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baslangicSiparisId])

  const modeller = useMemo(() => {
    if (!siparis?.kalemler) return []
    const gorulen = new Set<number>()
    return (siparis.kalemler as SiparisKalem[]).filter((k) => {
      if (!k.malzeme) return false
      if (gorulen.has(k.malzeme.id)) return false
      gorulen.add(k.malzeme.id)
      return true
    }).map((k) => ({ key: `m-${k.malzeme!.id}`, kalem: k }))
  }, [siparis])

  const seciliKalem = useMemo(
    () => modeller.find((m) => m.key === modelKey)?.kalem ?? null,
    [modeller, modelKey],
  )

  const kfYuzde = useMemo(() => kesimFazlasiYuzde(siparis), [siparis])

  const uyarRenkEksik = useCallback(
    (kalem: SiparisKalem | null) => {
      const eksik = eksikRenkliKumasGruplari(kalem)
      if (!eksik.length) return
      message.warning({
        content: `Renk seçilmemiş kumaş grubu: ${eksik.join(', ')} — bu gruplar tedarik hesabına dahil edilmedi`,
        duration: 8,
      })
    },
    [message],
  )

  const gridlerDoldur = useCallback(
    (satirlar: SatirKaynak[]): { detaySayisi: number; ihtiyacSayisi: number } => {
      if (tip === 'kumas') {
        const detayList: KumasDetaySatir[] = satirlar
          .map((s) => ({
            id: s.id,
            kumasKod: s.malzemeKod,
            kumasAdi: s.malzemeAd,
            varyant: s.kumasGrupKod ?? '',
            renk: s.renkKod ? `${s.renkKod} - ${s.renkAd ?? ''}`.trim() : (s.renkAd ?? ''),
            adet: 0,
            birim: s.birim,
            netMetraj: Number(s.brutMiktar) || 0,
            kfMetraj: Number(s.netMiktar) || 0,
          }))
          .sort((a, b) => a.kumasKod.localeCompare(b.kumasKod) || a.renk.localeCompare(b.renk))
        setDetaySatirlar(detayList)
        const ihtiyacTopla = new Map<string, KumasIhtiyacSatir>()
        for (const s of satirlar) {
          const renk = s.renkKod ? `${s.renkKod} - ${s.renkAd ?? ''}`.trim() : (s.renkAd ?? '')
          const key = `${s.malzemeKod}|${renk}|${s.birim}`
          const mevcut = ihtiyacTopla.get(key)
          if (mevcut) {
            mevcut.netMetraj += Number(s.brutMiktar) || 0
            mevcut.kfMetraj += Number(s.netMiktar) || 0
          } else {
            ihtiyacTopla.set(key, {
              kumasKod: s.malzemeKod,
              kumasAdi: s.malzemeAd,
              varyant: renk,
              renk,
              adet: 0,
              birim: s.birim,
              netMetraj: Number(s.brutMiktar) || 0,
              kfMetraj: Number(s.netMiktar) || 0,
            })
          }
        }
        const ihtiyacList = [...ihtiyacTopla.values()].sort((a, b) =>
          a.kumasKod.localeCompare(b.kumasKod) || a.renk.localeCompare(b.renk),
        )
        setIhtiyacSatirlar(ihtiyacList)
        return { detaySayisi: detayList.length, ihtiyacSayisi: ihtiyacList.length }
      }
      const detayList: MalzemeDetaySatir[] = satirlar
        .map((s) => ({
          id: s.id,
          malzemeKodu: s.malzemeKod,
          malzemeAdi: s.malzemeAd,
          varyant: s.kumasGrupKod ?? '',
          renk: s.renkKod ? `${s.renkKod} - ${s.renkAd ?? ''}`.trim() : (s.renkAd ?? ''),
          beden: s.bedenKod ?? '',
          miktar: Number(s.brutMiktar) || 0,
          kfMiktar: Number(s.netMiktar) || 0,
          birim: s.birim,
        }))
        .sort((a, b) => a.malzemeKodu.localeCompare(b.malzemeKodu) || a.renk.localeCompare(b.renk))
      setDetaySatirlar(detayList)
      const ihtiyacTopla = new Map<string, MalzemeIhtiyacSatir>()
      for (const s of satirlar) {
        const varyant = s.kumasGrupKod ?? ''
        const renk = s.renkKod ? `${s.renkKod} - ${s.renkAd ?? ''}`.trim() : (s.renkAd ?? '')
        const beden = s.bedenKod ?? ''
        // Aynı malzemenin (varyant + renk + birim) satırları tek satırda toplanır.
        // Malzeme kodu anahtarda: renksiz aksesuarlar birbirine karışmasın.
        const key = `${s.malzemeKod}|${varyant}|${renk}|${s.birim}|${beden}`
        const mevcut = ihtiyacTopla.get(key)
        if (mevcut) {
          mevcut.miktar += Number(s.brutMiktar) || 0
          mevcut.kfMiktar += Number(s.netMiktar) || 0
          mevcut.malzemeKodu = birlestirDeger(mevcut.malzemeKodu, s.malzemeKod)
          mevcut.malzemeAdi = birlestirDeger(mevcut.malzemeAdi, s.malzemeAd)
          mevcut.beden = mevcut.beden || beden
        } else {
          ihtiyacTopla.set(key, {
            malzemeKodu: s.malzemeKod,
            malzemeAdi: s.malzemeAd,
            varyant,
            renk,
            beden,
            miktar: Number(s.brutMiktar) || 0,
            kfMiktar: Number(s.netMiktar) || 0,
            birim: s.birim,
          })
        }
      }
      const ihtiyacList = [...ihtiyacTopla.values()].sort((a, b) =>
        a.varyant.localeCompare(b.varyant) || a.renk.localeCompare(b.renk) || a.malzemeKodu.localeCompare(b.malzemeKodu),
      )
      setIhtiyacSatirlar(ihtiyacList)
      return { detaySayisi: detayList.length, ihtiyacSayisi: ihtiyacList.length }
    },
    [tip],
  )

  const kayitlariYukle = useCallback(
    async (kalem: SiparisKalem | null, sessiz = false) => {
      if (!siparisId || !kalem?.malzeme || !kalem.id) {
        setDetaySatirlar([])
        setIhtiyacSatirlar([])
        setSeciliDetayId(null)
        setBayatMi(false)
        return
      }
      setKayitLoading(true)
      if (!sessiz) uyarRenkEksik(kalem)
      try {
        const kayitlar = await tedarikApi.list(siparisId, tip, kalem.id)
        setSeciliDetayId(null)
        setBayatMi(kayitlar.some((k) => k.durum === 'guncel-degil'))
        if (kayitlar.length === 0) {
          setDetaySatirlar([])
          setIhtiyacSatirlar([])
          if (!sessiz) setDurum('Bu model için hesaplanmış kayıt yok — Hesapla ile hesaplayın')
          return
        }
        const { detaySayisi, ihtiyacSayisi } = gridlerDoldur(kayitlar)
        if (!sessiz) {
          setDurum(`${ihtiyacSayisi} ${tip} için ${detaySayisi} satır daha önce hesaplanmış kayıttan gösteriliyor`)
        }
      } catch {
        message.error('Kayıtlı tedarik sonucu yüklenemedi')
      } finally {
        setKayitLoading(false)
      }
    },
    [siparisId, tip, gridlerDoldur, uyarRenkEksik, message],
  )

  const modelOnChange = useCallback(
    async (key: string) => {
      setModelKey(key)
      setDetaySatirlar([])
      setIhtiyacSatirlar([])
      setDurum('')
      const kalem = modeller.find((m) => m.key === key)?.kalem ?? null
      await kayitlariYukle(kalem)
    },
    [modeller, kayitlariYukle],
  )

  const hesaplaKumas = useCallback(
    async (kalem: SiparisKalem | null) => {
      if (!kalem?.malzeme) {
        setDetaySatirlar([])
        setIhtiyacSatirlar([])
        setDurum('')
        return
      }
      if (!siparisId) {
        message.warning('Sipariş ID eksik')
        setDetaySatirlar([])
        setIhtiyacSatirlar([])
        setDurum('')
        return
      }
      setHesaplamaLoading(true)
      setDurum('')
      try {
        const sonuc: HesaplaSonuc = await tedarikApi.hesapla(siparisId, kalem.id ?? null)
        uyarRenkEksik(kalem)
        if (sonuc.uyarilar?.length) {
          message.warning(sonuc.uyarilar.join(' | '))
        }
        const { detaySayisi, ihtiyacSayisi } = gridlerDoldur(sonuc.satirlar)

        if (detaySayisi === 0) {
          setDurum('Seçili model için hesaplanacak veri bulunamadı (reçete miktarı veya sipariş beden adedi kontrol edin)')
        } else {
          // id'lerin dolması için kaydedilen kayıtları yeniden yükle (mesajı koru)
          await kayitlariYukle(kalem ?? null, true)
          setDurum(`${ihtiyacSayisi} kumaş için ${detaySayisi} satır hesaplandı; veritabanına kaydedildi`)
        }
      } catch (err) {
        message.error(err instanceof Error ? err.message : 'Hesaplama sırasında hata oluştu')
        setDetaySatirlar([])
        setIhtiyacSatirlar([])
        setDurum('')
      } finally {
        setHesaplamaLoading(false)
      }
    },
    [message, siparisId, gridlerDoldur, kayitlariYukle, uyarRenkEksik],
  )

  const hesaplaMalzeme = useCallback(
    async (kalem: SiparisKalem | null, hesapTip: 'iplik' | 'aksesuar') => {
      if (!kalem?.malzeme) {
        setDetaySatirlar([])
        setIhtiyacSatirlar([])
        setDurum('')
        return
      }
      if (!siparisId) {
        message.warning('Sipariş ID eksik')
        setDetaySatirlar([])
        setIhtiyacSatirlar([])
        setDurum('')
        return
      }
      setHesaplamaLoading(true)
      setDurum('')
      try {
        const sonuc: HesaplaSonuc = await tedarikApi.hesapla(siparisId, kalem.id ?? null, hesapTip)
        uyarRenkEksik(kalem)
        if (sonuc.uyarilar?.length) {
          message.warning(sonuc.uyarilar.join(' | '))
        }
        const { detaySayisi, ihtiyacSayisi } = gridlerDoldur(sonuc.satirlar)

        if (detaySayisi === 0) {
          setDurum('Seçili model için hesaplanacak veri bulunamadı (reçete miktarı veya sipariş beden adedi kontrol edin)')
        } else {
          // id'lerin dolması için kaydedilen kayıtları yeniden yükle (mesajı koru)
          await kayitlariYukle(kalem ?? null, true)
          setDurum(`${ihtiyacSayisi} ${hesapTip} için ${detaySayisi} satır hesaplandı; veritabanına kaydedildi`)
        }
      } catch (err) {
        message.error(err instanceof Error ? err.message : 'Hesaplama sırasında hata oluştu')
        setDetaySatirlar([])
        setIhtiyacSatirlar([])
        setDurum('')
      } finally {
        setHesaplamaLoading(false)
      }
    },
    [message, siparisId, gridlerDoldur, kayitlariYukle, uyarRenkEksik],
  )

  const handleHesapla = () => {
    if (!siparisId) {
      message.warning('Önce Order No seçin')
      return
    }
    if (!seciliKalem) {
      message.warning('Önce bir model seçin')
      return
    }
    if (tip === 'kumas') hesaplaKumas(seciliKalem)
    else hesaplaMalzeme(seciliKalem, tip)
  }

  const detayGridKolonlar = useMemo<ColDef[]>(() => {
    if (tip !== 'kumas') {
      return [
        { headerName: 'Malzeme Kodu', field: 'malzemeKodu', width: 140 },
        { headerName: 'Malzeme Adı', field: 'malzemeAdi', flex: 1, minWidth: 160 },
        { headerName: 'Varyant-1', field: 'varyant', width: 100 },
        { headerName: 'Renk', field: 'renk', width: 150 },
        { headerName: 'Beden', field: 'beden', width: 80 },
        { headerName: 'Miktar', field: tip === 'aksesuar' ? 'kfMiktar' : 'miktar', width: 100, cellClass: '!text-right', valueFormatter: (p) => fmt(p.value) },
        { headerName: 'Birim', field: 'birim', width: 80 },
      ]
    }
    return [
      { headerName: 'Kumaş Kodu', field: 'kumasKod', width: 130 },
      { headerName: 'Kumaş Adı', field: 'kumasAdi', flex: 1, minWidth: 140 },
      { headerName: 'Varyant-1', field: 'varyant', width: 90 },
      { headerName: 'Renk', field: 'renk', width: 150 },
      { headerName: 'Miktar', field: 'netMetraj', width: 120, cellClass: '!text-right', valueFormatter: (p) => fmt(p.value) },
      { headerName: 'Birim', field: 'birim', width: 80 },
      { headerName: 'KF Dahil (mt)', field: 'kfMetraj', width: 120, cellClass: '!text-right', valueFormatter: (p) => fmt(p.value) },
    ]
  }, [tip])

  const ihtiyacGridKolonlar = useMemo<ColDef[]>(() => {
    if (tip !== 'kumas') {
      return [
        { headerName: 'Malzeme Kodu', field: 'malzemeKodu', width: 240 },
        { headerName: 'Malzeme Adı', field: 'malzemeAdi', flex: 1, minWidth: 180 },
        { headerName: 'Varyant-1', field: 'varyant', width: 110 },
        { headerName: 'Renk', field: 'renk', width: 150 },
        { headerName: 'Beden', field: 'beden', width: 80 },
        { headerName: 'Miktar', field: tip === 'aksesuar' ? 'kfMiktar' : 'miktar', width: 110, cellClass: '!text-right', valueFormatter: (p) => fmt(p.value) },
        { headerName: 'Birim', field: 'birim', width: 80 },
      ]
    }
    return [
      { headerName: 'Kumaş Kodu', field: 'kumasKod', width: 130 },
      { headerName: 'Kumaş Adı', field: 'kumasAdi', flex: 1, minWidth: 140 },
      { headerName: 'Renk', field: 'renk', width: 150 },
      { headerName: 'Miktar', field: 'netMetraj', width: 130, cellClass: '!text-right', valueFormatter: (p) => fmt(p.value) },
      { headerName: 'Birim', field: 'birim', width: 80 },
      { headerName: 'KF Dahil (mt)', field: 'kfMetraj', width: 130, cellClass: '!text-right', valueFormatter: (p) => fmt(p.value) },
    ]
  }, [tip])

  const tedarikMenuItems: MenuProps['items'] = [
    { key: 'sil', label: 'Sil', danger: true, disabled: !seciliDetayId },
    {
      key: 'model-sil',
      label: 'Model Kayıtlarını Sil',
      disabled: !siparisId || !seciliKalem,
    },
    { key: 'tumu-sil', label: 'Siparişin Tümünü Sil', danger: true, disabled: !siparisId },
  ]

  const handleTedarikSil = async () => {
    if (!seciliDetayId) return
    modal.confirm({
      title: 'Tedarik Satırı Sil',
      content: 'Seçili tedarik kaydını silmek istediğinize emin misiniz?',
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await tedarikApi.remove(seciliDetayId)
          message.success('Tedarik kaydı silindi')
          await kayitlariYukle(seciliKalem)
        } catch (err) {
          message.error('Silinirken hata: ' + (err instanceof Error ? err.message : String(err)))
        }
      },
    })
  }

  const handleModelSil = async () => {
    if (!siparisId || !seciliKalem?.malzeme || !seciliKalem.id) return
    modal.confirm({
      title: 'Model Kayıtlarını Sil',
      content: `"${seciliKalem.malzeme.kod} - ${seciliKalem.malzeme.ad}" modelinin tüm ${TEDARIK_BASLIKLAR[tip].toLowerCase()} kayıtları silinecek. Onaylıyor musunuz?`,
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await tedarikApi.removeAll(siparisId, tip, seciliKalem.id!)
          message.success('Modelin tedarik kayıtları silindi')
          await kayitlariYukle(seciliKalem)
        } catch (err) {
          message.error('Silinirken hata: ' + (err instanceof Error ? err.message : String(err)))
        }
      },
    })
  }

  const handleTumunuSil = async () => {
    if (!siparisId) return
    modal.confirm({
      title: 'Siparişin Tüm Tedarik Kayıtlarını Sil',
      content: `Bu siparişe ait TÜM ${TEDARIK_BASLIKLAR[tip].toLowerCase()} kayıtları silinecek. Bu işlem geri alınamaz. Onaylıyor musunuz?`,
      okText: 'Evet, Hepsini Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          const sonuc = await tedarikApi.removeAll(siparisId, tip)
          message.success(`${sonuc.silinen} kayıt silindi`)
          setDetaySatirlar([])
          setIhtiyacSatirlar([])
          setSeciliDetayId(null)
          setDurum('Siparişin tüm tedarik kayıtları silindi')
        } catch (err) {
          message.error('Silinirken hata: ' + (err instanceof Error ? err.message : String(err)))
        }
      },
    })
  }

  const handleTedarikMenuClick: MenuProps['onClick'] = ({ key }) => {
    if (key === 'sil') return handleTedarikSil()
    if (key === 'model-sil') return handleModelSil()
    if (key === 'tumu-sil') return handleTumunuSil()
  }

  return (
    <Dropdown menu={{ items: tedarikMenuItems, onClick: handleTedarikMenuClick }} trigger={['contextMenu']}>
    <div className="!h-full !flex !flex-col !p-3">
      <div className="!bg-white !border !border-gray-200 !rounded-sm !flex-1 !flex !flex-col !overflow-hidden">
        <div className="!px-3 !pt-3 !pb-2 !border-b !border-gray-200 !flex-shrink-0">
          <div className="!text-[10px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider !mb-3">
            {TEDARIK_BASLIKLAR[tip]}
          </div>
          <div className="!flex !items-center !gap-3 !flex-wrap">
            <div className="!flex !items-center !gap-2">
              <label className="!text-[10px] !font-semibold !uppercase !w-16 !text-right !shrink-0">Order No</label>
              <Select
                showSearch
                size="small"
                loading={siparislerLoading}
                value={siparisId ?? undefined}
                placeholder="Sipariş ara / seç..."
                className="!w-64 !text-[11px]"
                optionFilterProp="label"
                options={siparisler}
                onChange={(id: number) => loadSiparis(id)}
              />
            </div>
            <div className="!flex !items-center !gap-2">
              <label className="!text-[10px] !font-semibold !uppercase !w-16 !text-right !shrink-0">Model Kodu</label>
              <Select
                size="small"
                loading={siparisLoading}
                value={modelKey ?? undefined}
                placeholder={siparisId ? 'Model seçin' : 'Önce Order No seçin'}
                className="!w-72 !text-[11px]"
                notFoundContent={siparisId ? 'Modele bağlı malzeme yok' : 'Order No seçilmedi'}
                options={modeller.map((m) => ({
                  value: m.key,
                  label: m.kalem.malzeme ? `${m.kalem.malzeme.kod} - ${m.kalem.malzeme.ad}` : m.key,
                }))}
                onChange={modelOnChange}
              />
            </div>
          </div>
          <div className="!flex !items-center !gap-3 !mt-2 !text-[11px]">
              <span className={durum ? '!text-[#b45309]' : '!text-[#9ca3af]'}>{durum || 'Hesaplama için model seçin'}</span>
              {tip === 'kumas' && kfYuzde > 0 && <span className="!text-[#9ca3af]">Kesim fazlası: %{kfYuzde} uygulandı</span>}
            </div>
        </div>

        <div className="!flex-1 !min-h-0 !overflow-y-auto">
          <Spin spinning={siparisLoading || kayitLoading}>
            <div className="!flex !flex-col !p-3 !gap-3">
            {bayatMi && (
              <div className="!flex !items-center !gap-2 !rounded-sm !border !border-[#fcd34d] !bg-[#fffbeb] !px-3 !py-1.5 !flex-shrink-0">
                <WarningOutlined style={{ color: '#d97706' }} />
                <span className="!text-[12px] !text-[#92400e]">
                  Bu modelin <span className="!font-semibold">{tip} tedarik hesabı güncel değil</span> —
                  sipariş bilgileri sonradan değiştirildi. Aşağıdaki miktarlar eski olabilir.
                </span>
                <Button
                  size="small"
                  type="primary"
                  icon={<CalculatorOutlined />}
                  loading={hesaplamaLoading}
                  onClick={handleHesapla}
                  className="!ml-auto !h-6 !text-[11px] !font-semibold !rounded-sm"
                  style={{ backgroundColor: '#f57c00' }}
                >
                  Şimdi Hesapla
                </Button>
              </div>
            )}
            <div className="!min-h-[300px] !border !border-gray-200 !rounded-sm !p-2">
              <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-2">
                Tedarik Detayları
              </div>
              <DataGrid
                rowData={detaySatirlar}
                columnDefs={detayGridKolonlar}
                domLayout="normal"
                enableColumnChooser={false}
                enableExcelExport={false}
                height={300}
                wrapperClassName="!min-h-[300px]"
                rowSelection="single"
                onCellContextMenu={(e) => {
                  const id = (e.data as { id?: number } | undefined)?.id
                  if (id) {
                    e.node?.setSelected(true)
                    setSeciliDetayId(id)
                  }
                }}
              />
            </div>
            <div className="!min-h-[180px] !border !border-gray-200 !rounded-sm !p-2">
              <div className="!text-[10px] !font-bold !text-[#333] !uppercase !tracking-wide !mb-2">
                Hesaplanan İhtiyaç
              </div>
              <DataGrid
                rowData={ihtiyacSatirlar}
                columnDefs={ihtiyacGridKolonlar}
                domLayout="normal"
                enableColumnChooser={false}
                enableExcelExport={false}
                height={180}
                wrapperClassName="!min-h-[180px]"
              />
            </div>
            </div>
          </Spin>
        </div>

        <div className="!px-3 !py-2 !border-t !border-gray-200 !flex !justify-end !flex-shrink-0">
          <Button
            type="primary"
            size="small"
            icon={<CalculatorOutlined />}
            loading={hesaplamaLoading}
            onClick={handleHesapla}
            className="!text-[11px]"
          >
            Hesapla
          </Button>
        </div>
      </div>
    </div>
    </Dropdown>
  )
}
