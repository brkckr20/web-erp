'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import { Layout, ConfigProvider, App, Spin } from 'antd'
import dynamic from 'next/dynamic'
import type { ComponentType } from 'react'
import trTR from 'antd/locale/tr_TR'
import { useAuth } from '@/context/AuthContext'
import { SekmeYetkiProvider } from '@/context/SekmeYetkiContext'
import { ekranYetkisi, sekmeEkrani } from '@/lib/yetki'
import LoginPage from '@/components/pages/LoginPage'
import Sidebar from './Sidebar'
import MegaMenu from './MegaMenu'
import TabBar from './TabBar'
import { Module, Tab, type StokFisiBaslangicKalem } from '@/data/modules'
import type { IrsaliyeBaslangicKalem } from '@/components/pages/IrsaliyeKarti'
import FaturaListesi, { faturaTipiLabelMap } from '@/components/pages/FaturaListesi'


// Ekranlar sekmeye tıklayınca yüklenen ayrı chunk olarak derlenir (ilk açılış ve dev derleme süresi kısalır).
const ekranYukleniyor = <div className="!h-64 !flex !items-center !justify-center"><Spin /></div>
const dinamikEkran = <P,>(f: () => Promise<{ default: ComponentType<P> }>) =>
  dynamic(f, { ssr: false, loading: () => ekranYukleniyor })

const DepoKarti = dinamikEkran(() => import('@/components/pages/DepoKarti'))
const DepoListesi = dinamikEkran(() => import('@/components/pages/DepoListesi'))
const KasaBankaHesapKarti = dinamikEkran(() => import('@/components/pages/KasaBankaHesapKarti'))
const KasaBankaHesapListesi = dinamikEkran(() => import('@/components/pages/KasaBankaHesapListesi'))
const OdemePlanKarti = dinamikEkran(() => import('@/components/pages/OdemePlanKarti'))
const OdemePlanListesi = dinamikEkran(() => import('@/components/pages/OdemePlanListesi'))
const MuhasebeFisleriListesi = dinamikEkran(() => import('@/components/pages/MuhasebeFisleriListesi'))
const MuhasebeFisKarti = dinamikEkran(() => import('@/components/pages/MuhasebeFisKarti'))
const CariHesapFisleriListesi = dinamikEkran(() => import('@/components/pages/CariHesapFisleriListesi'))
const CariHesapFisKarti = dinamikEkran(() => import('@/components/pages/CariHesapFisKarti'))
const BankaFisleriListesi = dinamikEkran(() => import('@/components/pages/BankaFisleriListesi'))
const BankaFisKarti = dinamikEkran(() => import('@/components/pages/BankaFisKarti'))
const CariHesapEkstre = dinamikEkran(() => import('@/components/pages/CariHesapEkstre'))
const MasrafYeriKarti = dinamikEkran(() => import('@/components/pages/MasrafYeriKarti'))
const MasrafYeriListesi = dinamikEkran(() => import('@/components/pages/MasrafYeriListesi'))
const OdemeSekilleriListesi = dinamikEkran(() => import('@/components/pages/OdemeSekilleriListesi'))
const PosTerminalleriListesi = dinamikEkran(() => import('@/components/pages/PosTerminalleriListesi'))
const KampanyaTanilari = dinamikEkran(() => import('@/components/pages/KampanyaTanilari'))
const OdemeSekliKarti = dinamikEkran(() => import('@/components/pages/OdemeSekliKarti'))
const PosEkran = dinamikEkran(() => import('@/components/pages/PosEkran'))
const HesapPlaniListesi = dinamikEkran(() => import('@/components/pages/HesapPlaniListesi'))
const HesapPlaniKarti = dinamikEkran(() => import('@/components/pages/HesapPlaniKarti'))
const MuhasebeHesapTransferi = dinamikEkran(() => import('@/components/pages/MuhasebeHesapTransferi'))
const MuhasebeEntegrasyonTanimlari = dinamikEkran(() => import('@/components/pages/MuhasebeEntegrasyonTanimlari'))
const RafKarti = dinamikEkran(() => import('@/components/pages/RafKarti'))
const RafListesi = dinamikEkran(() => import('@/components/pages/RafListesi'))
const KullaniciKarti = dinamikEkran(() => import('@/components/pages/KullaniciKarti'))
const KullaniciListesi = dinamikEkran(() => import('@/components/pages/KullaniciListesi'))
const RolKarti = dinamikEkran(() => import('@/components/pages/RolKarti'))
const RolListesi = dinamikEkran(() => import('@/components/pages/RolListesi'))
const MalzemeKarti = dinamikEkran(() => import('@/components/pages/MalzemeKarti'))
const MalzemeListesi = dinamikEkran(() => import('@/components/pages/MalzemeListesi'))
const MamulListesi = dinamikEkran(() => import('@/components/pages/MamulListesi'))
const MamulKarti = dinamikEkran(() => import('@/components/pages/MamulKarti'))
const MakinaKarti = dinamikEkran(() => import('@/components/pages/MakinaKarti'))
const MakinaListesi = dinamikEkran(() => import('@/components/pages/MakinaListesi'))
const MalzemeYonetimFisleriListesi = dinamikEkran(() => import('@/components/pages/MalzemeYonetimFisleriListesi'))
const MalzemeYonetimFisleriKarti = dinamikEkran(() => import('@/components/pages/StokHareketFisiKarti'))
const DepoBazliStok = dinamikEkran(() => import('@/components/pages/DepoBazliStok'))
const DepoStokDetay = dinamikEkran(() => import('@/components/pages/DepoStokDetay'))
const CariHesapKarti = dinamikEkran(() => import('@/components/pages/CariHesapKarti'))
const CariHesapListesi = dinamikEkran(() => import('@/components/pages/CariHesapListesi'))
const KaliteKontrolListesi = dinamikEkran(() => import('@/components/pages/KaliteKontrolListesi'))
const KaliteKontrolKarti = dinamikEkran(() => import('@/components/pages/KaliteKontrolKarti'))
const HataTanimKarti = dinamikEkran(() => import('@/components/pages/HataTanimKarti'))
const HataTanimListesi = dinamikEkran(() => import('@/components/pages/HataTanimListesi'))
const NakliyeciKarti = dinamikEkran(() => import('@/components/pages/NakliyeciKarti'))
const NakliyeciListesi = dinamikEkran(() => import('@/components/pages/NakliyeciListesi'))
const IsEmriKarti = dinamikEkran(() => import('@/components/pages/IsEmriKarti'))
const IsEmriListesi = dinamikEkran(() => import('@/components/pages/IsEmriListesi'))
const KumasListesi = dinamikEkran(() => import('@/components/pages/KumasListesi'))
const KumasKarti = dinamikEkran(() => import('@/components/pages/KumasKarti'))
const RotaListesi = dinamikEkran(() => import('@/components/pages/RotaListesi'))
const RotaKarti = dinamikEkran(() => import('@/components/pages/RotaKarti'))
const IplikListesi = dinamikEkran(() => import('@/components/pages/IplikListesi'))
const IplikKarti = dinamikEkran(() => import('@/components/pages/IplikKarti'))
const NumaratorListesi = dinamikEkran(() => import('@/components/pages/NumaratorListesi'))
const NumaratorKarti = dinamikEkran(() => import('@/components/pages/NumaratorKarti'))
const RenkKarti = dinamikEkran(() => import('@/components/pages/RenkKarti'))
const RenkListesi = dinamikEkran(() => import('@/components/pages/RenkListesi'))
const IlTanimlari = dinamikEkran(() => import('@/components/pages/IlTanimlari'))
const IlceTanimlari = dinamikEkran(() => import('@/components/pages/IlceTanimlari'))
const UlkeTanimlari = dinamikEkran(() => import('@/components/pages/UlkeTanimlari'))
const SuslemeKarti = dinamikEkran(() => import('@/components/pages/SuslemeKarti'))
const SuslemeListesi = dinamikEkran(() => import('@/components/pages/SuslemeListesi'))
const BoyahaneRenkKarti = dinamikEkran(() => import('@/components/pages/BoyahaneRenkKarti'))
const BoyahaneRenkListesi = dinamikEkran(() => import('@/components/pages/BoyahaneRenkListesi'))
const BaskiDesenKarti = dinamikEkran(() => import('@/components/pages/BaskiDesenKarti'))
const BaskiDesenListesi = dinamikEkran(() => import('@/components/pages/BaskiDesenListesi'))
const ModelKarti = dinamikEkran(() => import('@/components/pages/ModelKarti'))
const ModelListesi = dinamikEkran(() => import('@/components/pages/ModelListesi'))
const MarkaKarti = dinamikEkran(() => import('@/components/pages/MarkaKarti'))
const MarkaListesi = dinamikEkran(() => import('@/components/pages/MarkaListesi'))
const GrupKarti = dinamikEkran(() => import('@/components/pages/GrupKarti'))
const GrupListesi = dinamikEkran(() => import('@/components/pages/GrupListesi'))
const MaliyetGrupKarti = dinamikEkran(() => import('@/components/pages/MaliyetGrupKarti'))
const MaliyetGrupListesi = dinamikEkran(() => import('@/components/pages/MaliyetGrupListesi'))
const BedenKarti = dinamikEkran(() => import('@/components/pages/BedenKarti'))
const BedenListesi = dinamikEkran(() => import('@/components/pages/BedenListesi'))
const GtipListesi = dinamikEkran(() => import('@/components/pages/GtipListesi'))
const GtipKarti = dinamikEkran(() => import('@/components/pages/GtipKarti'))
const AksesuarTipiListesi = dinamikEkran(() => import('@/components/pages/AksesuarTipiListesi'))
const AksesuarTipiKarti = dinamikEkran(() => import('@/components/pages/AksesuarTipiKarti'))
const AksesuarListesi = dinamikEkran(() => import('@/components/pages/AksesuarListesi'))
const AksesuarKarti = dinamikEkran(() => import('@/components/pages/AksesuarKarti'))
const DovizListesi = dinamikEkran(() => import('@/components/pages/DovizListesi'))
const DovizKarti = dinamikEkran(() => import('@/components/pages/DovizKarti'))
const DovizKurlari = dinamikEkran(() => import('@/components/pages/DovizKurlari'))
const ModelMaliyetCalismaListesi = dinamikEkran(() => import('@/components/pages/ModelMaliyetCalismaListesi'))
const ModelMaliyetCalismaKarti = dinamikEkran(() => import('@/components/pages/ModelMaliyetCalismaKarti'))
const SiparisGirisi = dinamikEkran(() => import('@/components/pages/SiparisGirisi'))
const SiparisKarti = dinamikEkran(() => import('@/components/pages/SiparisKarti'))
const TedarikEkrani = dinamikEkran(() => import('@/components/pages/TedarikEkrani'))
const UretimHareketGirisi = dinamikEkran(() => import('@/components/pages/UretimHareketGirisi'))
const IslemListesi = dinamikEkran(() => import('@/components/pages/IslemListesi'))
const IslemKarti = dinamikEkran(() => import('@/components/pages/IslemKarti'))
const KesimKarti = dinamikEkran(() => import('@/components/pages/KesimKarti'))
const IadeTalepleri = dinamikEkran(() => import('@/components/pages/IadeTalepleri'))
const KumasPlanlama = dinamikEkran(() => import('@/components/pages/KumasPlanlama'))
const KumasTedarikRaporu = dinamikEkran(() => import('@/components/pages/KumasTedarikRaporu'))
const BarkodRaporu = dinamikEkran(() => import('@/components/pages/BarkodRaporu'))
const IplikPlanlama = dinamikEkran(() => import('@/components/pages/IplikPlanlama'))
const AksesuarPlanlama = dinamikEkran(() => import('@/components/pages/AksesuarPlanlama'))
const IrsaliyeListesi = dinamikEkran(() => import('@/components/pages/IrsaliyeListesi'))
const EIrsaliyeListesi = dinamikEkran(() => import('@/components/pages/EIrsaliyeListesi'))
const IrsaliyeKarti = dinamikEkran(() => import('@/components/pages/IrsaliyeKarti'))
const FaturaKarti = dinamikEkran(() => import('@/components/pages/FaturaKarti'))
const MalzemeYonetimParametreleri = dinamikEkran(() => import('@/components/pages/MalzemeYonetimParametreleri'))
const SiparisParametreleri = dinamikEkran(() => import('@/components/pages/SiparisParametreleri'))
const ProgramParametreleri = dinamikEkran(() => import('@/components/pages/ProgramParametreleri'))
const MuhasebeParametreleri = dinamikEkran(() => import('@/components/pages/MuhasebeParametreleri'))
const RenkKartiTransferi = dinamikEkran(() => import('@/components/pages/RenkKartiTransferi'))
const SuslemeKartiTransferi = dinamikEkran(() => import('@/components/pages/SuslemeKartiTransferi'))
const BaskiDesenKartiTransferi = dinamikEkran(() => import('@/components/pages/BaskiDesenKartiTransferi'))
const CariHesapKartiTransferi = dinamikEkran(() => import('@/components/pages/CariHesapKartiTransferi'))
const LogoYonetimi = dinamikEkran(() => import('@/components/pages/LogoYonetimi'))
const SirketListesi = dinamikEkran(() => import('@/components/pages/SirketListesi'))
const SirketKarti = dinamikEkran(() => import('@/components/pages/SirketKarti'))
const SablonListesi = dinamikEkran(() => import('@/components/pages/SablonListesi'))
const SablonEditori = dinamikEkran(() => import('@/components/pages/SablonEditori'))
const MalzemeStokEkstresi = dinamikEkran(() => import('@/components/pages/MalzemeStokEkstresi'))
const BarkodEkstresi = dinamikEkran(() => import('@/components/pages/BarkodEkstresi'))
const BarkodStokRaporu = dinamikEkran(() => import('@/components/pages/BarkodStokRaporu'))
const YevmiyeDefteri = dinamikEkran(() => import('@/components/pages/YevmiyeDefteri'))
const MizanRaporu = dinamikEkran(() => import('@/components/pages/MizanRaporu'))
const MuavinDefteri = dinamikEkran(() => import('@/components/pages/MuavinDefteri'))
const GunlukKasaRaporu = dinamikEkran(() => import('@/components/pages/GunlukKasaRaporu'))
const HizmetTalepListesi = dinamikEkran(() => import('@/components/pages/HizmetTalepListesi'))
const HizmetTalepKarti = dinamikEkran(() => import('@/components/pages/HizmetTalepKarti'))
const SatinalmaFiyatTeklifListesi = dinamikEkran(() => import('@/components/pages/SatinalmaFiyatTeklifListesi'))
const SatinalmaFiyatTeklifKarti = dinamikEkran(() => import('@/components/pages/SatinalmaFiyatTeklifKarti'))
const HizmetListesi = dinamikEkran(() => import('@/components/pages/HizmetListesi'))
const HizmetKarti = dinamikEkran(() => import('@/components/pages/HizmetKarti'))
const VerilenHizmetListesi = dinamikEkran(() => import('@/components/pages/VerilenHizmetListesi'))
const VerilenHizmetKarti = dinamikEkran(() => import('@/components/pages/VerilenHizmetKarti'))
const LogTakibi = dinamikEkran(() => import('@/components/pages/LogTakibi'))
const EkranDokumani = dinamikEkran(() => import('@/components/pages/EkranDokumani'))

const { Content } = Layout

// Fatura kartından açılan irsaliyenin rapor ekranı, irsaliyenin kendi menüsüne göre seçilir.
const satinalmaIrsaliyeTipleri = new Set(['1', '5', '6', '7', '9', '11', '22', '92', '122', '124', '133', '139'])
const irsaliyeEkranAdi = (irsaliyeTipi: string) =>
  irsaliyeTipi === '201'
    ? 'satinalma-siparis'
    : irsaliyeTipi === '202'
      ? 'fason-hareket'
      : satinalmaIrsaliyeTipleri.has(irsaliyeTipi)
        ? 'satinalma-irsaliyeleri'
        : 'satis-irsaliyeleri'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { token, loading, kullanici } = useAuth()
  const DASHBOARD_TAB: Tab = { key: 'dashboard', label: 'Yönetim Paneli', moduleKey: 'dashboard', closable: false }
  const [selectedModule, setSelectedModule] = useState<Module | null>(null)
  const [tabs, setTabs] = useState<Tab[]>([DASHBOARD_TAB])
  const [activeTab, setActiveTab] = useState<string | null>('dashboard')
  const [maliyetListeV, setMaliyetListeV] = useState(0)
  const [yeniSiparisKey, setYeniSiparisKey] = useState(0)
  const [satinalmaBaslangicKalemler, setSatinalmaBaslangicKalemler] = useState<IrsaliyeBaslangicKalem[]>([])
  const [baslangicTalimatId, setBaslangicTalimatId] = useState<number | null>(null)
  // Her "yeni" irsaliye sekmesinin kendi remount sayacı: yeni belge açıldığında yalnızca
  // O sekme yeniden mount edilir; kaynak sekmenin (örn. 202) form durumu korunur.
  const [irsaliyeYeniVersiyon, setIrsaliyeYeniVersiyon] = useState<Record<string, number>>({})
  const { modal, message } = App.useApp()
  /** Sekme anahtarı -> kaydedilmemiş değişiklik var mı? */
  const [kirliSekmeler, setKirliSekmeler] = useState<Record<string, boolean>>({})

  // Çıkışta veya başka kullanıcı girişinde önceki kullanıcının sekmeleri açık kalmasın.
  useEffect(() => {
    setTabs([{ key: 'dashboard', label: 'Yönetim Paneli', moduleKey: 'dashboard', closable: false }])
    setActiveTab('dashboard')
    setSelectedModule(null)
    setKirliSekmeler({})
  }, [kullanici?.id])

  const setKirli = (key: string, kirli: boolean) =>
    setKirliSekmeler((prev) => {
      if (Boolean(prev[key]) === kirli) return prev
      if (!kirli) {
        if (!(key in prev)) return prev
        const next = { ...prev }
        delete next[key]
        return next
      }
      return { ...prev, [key]: true }
    })

  const handleModuleSelect = (mod: Module) => {
    setSelectedModule((prev) => (prev?.key === mod.key ? null : mod))
  }

  const handleSubItemClick = useCallback((tab: Tab) => {
    const ekran = sekmeEkrani(tab)
    if (ekran && !ekranYetkisi(kullanici?.izinler, ekran.modul, ekran.ekran, 'goruntule')) {
      message.warning('Bu ekrana erişim yetkiniz yok')
      return
    }
    setTabs((prev) => {
      const exists = prev.find((t) => t.key === tab.key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(tab.key)
  }, [kullanici?.izinler, message])

  const handleTabChange = (key: string) => {
    setActiveTab(key)
  }

  const openMuavinDefteri = useCallback((hesapKodu: string) => {
    const key = 'muavin-defteri-' + hesapKodu
    setTabs((prev) => {
      const tab: Tab = {
        key,
        label: `Muavin Defteri - ${hesapKodu}`,
        moduleKey: 'muhasebe',
        hesapKodu,
      }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openDepoKarti = useCallback((kod: string) => {
    const key = 'depo-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Depo Kartı - ' + kod, moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniDepo = useCallback(() => {
    const key = 'depo-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Depo Kartı', moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openKasaHesapKarti = useCallback((kod: string) => {
    const key = 'kasa-hesabi-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Kasa Hesabı - ' + kod, moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniKasaHesap = useCallback(() => {
    const key = 'kasa-hesabi-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Kasa Hesabı', moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openBankaHesapKarti = useCallback((kod: string) => {
    const key = 'banka-hesabi-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Banka Hesabı - ' + kod, moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniBankaHesap = useCallback(() => {
    const key = 'banka-hesabi-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Banka Hesabı', moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openOdemePlaniKarti = useCallback((id: number) => {
    const key = 'odeme-plani-karti-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Ödeme Planı - ' + id, moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniOdemePlani = useCallback(() => {
    const key = 'odeme-plani-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Ödeme Planı', moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openMasrafYeriKarti = useCallback((id: number) => {
    const key = 'masraf-yeri-karti-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Masraf Yeri - ' + id, moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniMasrafYeri = useCallback(() => {
    const key = 'masraf-yeri-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Masraf Yeri', moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openOdemeSekliKarti = useCallback((id: number) => {
    const key = 'odeme-sekli-karti-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Ödeme Şekli - ' + id, moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniOdemeSekli = useCallback(() => {
    const key = 'odeme-sekli-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Ödeme Şekli', moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openHesapPlaniKarti = useCallback((id: number) => {
    const key = 'hesap-plani-karti-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Muhasebe Hesabı - ' + id, moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniHesapPlani = useCallback(() => {
    const key = 'hesap-plani-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Muhasebe Hesabı', moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openMuhasebeFisKarti = useCallback((id: number) => {
    const key = 'muhasebe-fisi-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Muhasebe Fişi - ' + id, moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniMuhasebeFisi = useCallback((fisTipi: string) => {
    const key = 'muhasebe-fisi-yeni-' + fisTipi
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Muhasebe Fişi', moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openCariHesapFisKarti = useCallback((id: number) => {
    const key = 'cari-hesap-fisi-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Cari Hesap Fişi - ' + id, moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniCariHesapFisi = useCallback((fisTipi: string) => {
    const key = 'cari-hesap-fisi-yeni-' + fisTipi
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Cari Hesap Fişi', moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openBankaFisKarti = useCallback((id: number) => {
    const key = 'banka-fisi-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Banka Fişi - ' + id, moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniBankaFisi = useCallback((fisTipi: string) => {
    const key = 'banka-fisi-yeni-' + fisTipi
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Banka Fişi', moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openRafKarti = useCallback((id: number) => {
    const key = 'raf-karti-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Raf Kartı - ' + id, moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniRaf = useCallback(() => {
    const key = 'raf-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Raf Kartı', moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openKullaniciKarti = useCallback((kod: string) => {
    const key = 'kullanici-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Kullanıcı Kartı - ' + kod, moduleKey: 'ayarlar', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniKullanici = useCallback(() => {
    const key = 'kullanici-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Kullanıcı Kartı', moduleKey: 'ayarlar', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openRolKarti = useCallback((id: number) => {
    const key = 'rol-karti-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Rol Kartı - ' + id, moduleKey: 'ayarlar', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniRol = useCallback(() => {
    const key = 'rol-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Rol', moduleKey: 'ayarlar', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const fisTipiLabelMap: Record<string, string> = {
    '10': '10-Üretim Fişi', '16': '16-Sayım Fişi', '17': '17-Depo Transfer Giriş',
    '18': '18-Özel Fiş (Giriş)', '20': '20-Karma Koli Üretim', '21': '21-Karma Koli Sarf Bozma',
    '40': '40-Üretimden İade', '99': '99-Sayım Farkı Noksanı', '101': '101-Sayım Farkı Fazlası',
    '130': '130-Sarf Fişi', '131': '131-Fire Fişi', '132': '132-Özel Fiş (Çıkış)',
    '135': '135-Transfer Çıkış', '136': '136-Karma Koli Sarf', '137': '137-Karma Koli Bozma',
    '140': '140-Üretime Çıkış Fişi',
  }

  const irsaliyeTipiLabelMap: Record<string, string> = {
    '1': '1-Mal Alım İrsaliyesi',
    '2': '2-Perakende Satış İade İrsaliyesi',
    '3': '3-Toptan Satış İade İrsaliyesi',
    '4': '4-Konsinye Çıkış İade İrsaliyesi',
    '5': '5-Konsinye Giriş İrsaliyesi',
    '6': '6-Fasona Giriş İrsaliyesi',
    '7': '7-Alınan Fiyat Farkı İrsaliyesi',
    '8': '8-Konsinye Satır İrsaliyesi',
    '9': '9-Müstahsil İrsaliyesi',
    '11': '11-Fasondan Giriş İrsaliyesi',
    '12': '12-Fason Çıkış İade İrsaliyesi',
    '22': '22-Alınan Hizmet İrsaliyesi',
    '23': '23-Verilen Hizmet İadesi',
    '92': '92-Serbest Meslek Makbuzu',
    '120': '120-Toptan Satış İrsaliyesi',
    '121': '121-Perakende Satır İrsaliyesi',
    '122': '122-Mal Alım İade İrsaliyesi',
    '123': '123-Konsinye Çıkış İrsaliyesi',
    '124': '124-Konsinye Giriş İade İrsaliyesi',
    '125': '125-Fason Giriş İrsaliyesi',
    '126': '126-Verilen Fiyat Farkı İrsaliyesi',
    '133': '133-Fasona Giriş İade İrsaliyesi',
    '134': '134-Fasona Çıkış İrsaliyesi',
    '138': '138-Verilen Hizmet İrsaliyesi',
    '139': '139-Alınan Hizmet İadesi',
    '192': '192-Serbest Meslek Makbuzu',
    '201': '201-Satın Alma Siparişi',
    '202': '202-Fason Talimatı',
  }

  const openYeniIrsaliye = useCallback(
    (
      irsaliyeTipi: string,
      fasonTipiId?: number | null,
      baslangicKalemler?: IrsaliyeBaslangicKalem[],
      ekranAdiParam?: string,
    ) => {
      // Planlamadan/rapordan doldurulmuş kalemlerle açılan fişler.
      // Boş "Yeni" açılışta önceki aktarım kalıntısı taşınmasın.
      if (baslangicKalemler !== undefined) {
        setSatinalmaBaslangicKalemler(baslangicKalemler ?? [])
      } else {
        setSatinalmaBaslangicKalemler([])
        setBaslangicTalimatId(null)
      }
      const label = irsaliyeTipiLabelMap[irsaliyeTipi] || 'Satış İrsaliyesi'
      // Sekme başlığında fiş tipi açıkça görünür: "Yeni Fason Talimatı (202)".
      const fisAdi = label.replace(/^\d+-/, '')
      const tabLabel = `Yeni ${fisAdi} (${irsaliyeTipi})`
      const key = 'satis-irsaliye-yeni-' + irsaliyeTipi + (fasonTipiId ? '-ft' + fasonTipiId : '')
      // Kalem aktarımı varsa hedef sekmeyi yeniden mount et (yeni kalemler uygulanır).
      // Kaynak sekmeler etkilenmez (yalnızca bu sekmenin sayacı artar).
      if (baslangicKalemler !== undefined) {
        setIrsaliyeYeniVersiyon((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }))
      }
      // Yeni ekranda da rapor şablonları bulunsun diye listedeki ekranAdi aynen taşınır.
      // Çağıran liste parametreyle ekranAdi verebilir; verilmezse fiş tipine göre düşülür.
      // Tip 1 (Mal Alım) satın alma irsaliyeleri; 201 satın alma siparişi; 202 fason
      // talimatı (fason-hareket ekranı); 134 ise satış irsaliyeleri listesinde görünür
      // (Boya Talimatı / Çıkış Formu şablonları oradadır).
      const ekranAdi =
        ekranAdiParam ??
        (irsaliyeTipi === '1'
          ? 'satinalma-irsaliyeleri'
          : irsaliyeTipi === '134'
            ? 'satis-irsaliyeleri'
            : irsaliyeTipi === '201'
              ? 'satinalma-siparis'
              : irsaliyeTipi === '202'
                ? 'fason-hareket'
                : undefined)
      setTabs((prev) => {
        const tab: Tab = { key, label: tabLabel, moduleKey: 'satis', isForm: true, ekranAdi, baslangicIrsaliyeKalemleri: baslangicKalemler }
        const exists = prev.find((t) => t.key === key)
        if (!exists) return [...prev, tab]
        if (baslangicKalemler !== undefined) return prev.map((t) => (t.key === key ? { ...t, baslangicIrsaliyeKalemleri: baslangicKalemler } : t))
        return prev
      })
      setActiveTab(key)
    },
    [irsaliyeTipiLabelMap],
  )

  const openYeniSatinalmaSiparis = useCallback(
    (kalemler: IrsaliyeBaslangicKalem[]) => {
      openYeniIrsaliye('201', null, kalemler)
    },
    [openYeniIrsaliye],
  )

  const handleCreateIrsaliye = useCallback(
    (irsaliyeTipi: string, kalemler: IrsaliyeBaslangicKalem[], fasonTipiId?: number | null, talimatId?: number | null) => {
      setBaslangicTalimatId(talimatId ?? null)
      openYeniIrsaliye(irsaliyeTipi, fasonTipiId ?? null, kalemler)
    },
    [openYeniIrsaliye],
  )

  // Kumaş/İplik planlamadan Fason Talimatı (202) açar. Alt tip seçilen fason tipiyle gelir.
  const openFasonTalimat = useCallback(
    (fasonTipiId: number, kalemler: IrsaliyeBaslangicKalem[]) => {
      openYeniIrsaliye('202', fasonTipiId, kalemler)
    },
    [openYeniIrsaliye],
  )

  const openIrsaliyeKarti = useCallback(
    (info: { id: number; irsaliyeTipi: string; irsaliyeNo: string; ekranAdi?: string }) => {
      const key = 'satis-irsaliye-karti-' + info.id
      const label = (irsaliyeTipiLabelMap[info.irsaliyeTipi] || info.irsaliyeTipi) + '-' + info.irsaliyeNo
      setTabs((prev) => {
        const tab: Tab = { key, label, moduleKey: 'satis', isForm: true, irsaliyeTipi: info.irsaliyeTipi, ekranAdi: info.ekranAdi }
        const exists = prev.find((t) => t.key === key)
        if (!exists) return [...prev, tab]
        // Kayıt başka bir girişten açılmışsa rapor ekranı, son açıldığı bağlama göre güncellenir.
        if (!info.ekranAdi || exists.ekranAdi === info.ekranAdi) return prev
        return prev.map((t) => (t.key === key ? { ...t, ekranAdi: info.ekranAdi } : t))
      })
      setActiveTab(key)
    },
    [irsaliyeTipiLabelMap],
  )

  // Fatura kartındaki bağlı irsaliye etiketi ekran adı taşımaz; doğrusu tipine göre burada eklenir.
  const openIrsaliyeFromFatura = useCallback(
    (info: { id: number; irsaliyeTipi: string; irsaliyeNo: string }) => {
      openIrsaliyeKarti({ ...info, ekranAdi: irsaliyeEkranAdi(info.irsaliyeTipi) })
    },
    [openIrsaliyeKarti],
  )

  // İrsaliye silinince sekme kapanmaz: aynı yerde, aynı fiş tipinde boş "yeni" formuna döner.
  const handleIrsaliyeKartiDeleted = useCallback((tabKey: string, irsaliyeTipi: string) => {
    const yeniKey = 'satis-irsaliye-yeni-' + irsaliyeTipi
    const fisAdi = (irsaliyeTipiLabelMap[irsaliyeTipi] || 'Satış İrsaliyesi').replace(/^\d+-/, '')
    setKirli(tabKey, false)
    // Boş "yeni" form: önceki planlama aktarımı/talimat bağlantısı taşınmaz.
    setSatinalmaBaslangicKalemler([])
    setBaslangicTalimatId(null)
    setTabs((prev) => {
      if (prev.some((t) => t.key === yeniKey)) return prev.filter((t) => t.key !== tabKey)
      return prev.map((t) =>
        t.key === tabKey ? { ...t, key: yeniKey, label: `Yeni ${fisAdi} (${irsaliyeTipi})` } : t,
      )
    })
    setActiveTab(yeniKey)
  }, [irsaliyeTipiLabelMap])

  const openYeniFatura = useCallback(
    (faturaTipi: string, fasonTipiId?: number | null, irsaliyeIds?: number[], kaynakFaturaId?: number) => {
      const label = faturaTipiLabelMap[faturaTipi] || faturaTipi
      const key = `fatura-yeni-${faturaTipi}${fasonTipiId ? `-ft${fasonTipiId}` : ''}${irsaliyeIds?.length ? `-irs${irsaliyeIds.join('_')}` : ''}${kaynakFaturaId ? `-kaynak${kaynakFaturaId}` : ''}`
      setTabs((prev) => {
        const tab: Tab = { key, label: 'Yeni ' + label, moduleKey: 'satis', isForm: true, baslangicIrsaliyeIds: irsaliyeIds, baslangicKaynakFaturaId: kaynakFaturaId }
        const exists = prev.find((t) => t.key === key)
        if (!exists) return [...prev, tab]
        return prev
      })
      setActiveTab(key)
    },
    [],
  )

  const openFaturaKarti = useCallback(
    (info: { id: number; faturaTipi: string; faturaNo: string; ekranAdi?: string }) => {
      const key = 'fatura-karti-' + info.id
      const label = (faturaTipiLabelMap[info.faturaTipi] || info.faturaTipi) + '-' + info.faturaNo
      setTabs((prev) => {
        const tab: Tab = { key, label, moduleKey: 'satis', isForm: true, faturaTipi: info.faturaTipi, ekranAdi: info.ekranAdi }
        const exists = prev.find((t) => t.key === key)
        if (!exists) return [...prev, tab]
        return prev
      })
      setActiveTab(key)
    },
    [],
  )

  const handleCreateFatura = useCallback(
    (info: { faturaTipi: string; irsaliyeIds: number[]; fasonTipiId?: number | null }) => {
      openYeniFatura(info.faturaTipi, info.fasonTipiId ?? null, info.irsaliyeIds)
    },
    [openYeniFatura],
  )

  const handleKurFarkiOlustur = useCallback(
    (info: { faturaTipi: string; kaynakFaturaId: number }) => {
      openYeniFatura(info.faturaTipi, null, undefined, info.kaynakFaturaId)
    },
    [openYeniFatura],
  )

  const openYeniMalzemeYonetimFisi = useCallback((irsaliyeTipi: string, baslangicKalemler?: StokFisiBaslangicKalem[]) => {
    const label = fisTipiLabelMap[irsaliyeTipi] || 'Malzeme Yönetim Fişi'
    const key = baslangicKalemler?.length
      ? 'malzeme-yonetim-fisi-yeni-' + irsaliyeTipi + '-' + Date.now()
      : 'malzeme-yonetim-fisi-yeni-' + irsaliyeTipi
    setTabs((prev) => [
      ...prev,
      { key, label: 'Yeni ' + label, moduleKey: 'stok', isForm: true, baslangicStokKalemleri: baslangicKalemler },
    ])
    setActiveTab(key)
  }, [])

  const openUretimeCikis = useCallback((kalemler: StokFisiBaslangicKalem[]) => {
    const key = 'uretime-cikis-yeni-' + Date.now()
    setTabs((prev) => [
      ...prev,
      {
        key,
        label: 'Yeni ' + (fisTipiLabelMap['140'] || '140-Üretime Çıkış Fişi'),
        moduleKey: 'stok',
        isForm: true,
        baslangicStokKalemleri: kalemler,
      },
    ])
    setActiveTab(key)
  }, [])

  const openMalzemeYonetimFisiKarti = useCallback(
    (info: { id: number; irsaliyeTipi: string; irsaliyeNo: string }) => {
      const key = 'malzeme-yonetim-fisi-karti-' + info.id
      const label = (fisTipiLabelMap[info.irsaliyeTipi] || info.irsaliyeTipi) + '-' + info.irsaliyeNo
      setTabs((prev) => {
        const tab: Tab = { key, label, moduleKey: 'stok', isForm: true }
        const exists = prev.find((t) => t.key === key)
        if (!exists) return [...prev, tab]
        return prev
      })
      setActiveTab(key)
    },
    [],
  )

  // e-İrsaliye listesi karışık tipler taşır: malzeme fişleri (130 vb.) Stok Hareket
  // Fişi kartında, satış tipleri İrsaliye kartında açılır. Tüm e-İrsaliye tipleri
  // satış irsaliyeleri ekranına ait olduğu için rapor şablonları da o ekrandan gelir.
  const openFisKarti = useCallback(
    (info: { id: number; irsaliyeTipi: string; irsaliyeNo: string }) => {
      if (fisTipiLabelMap[info.irsaliyeTipi]) openMalzemeYonetimFisiKarti(info)
      else openIrsaliyeKarti({ ...info, ekranAdi: 'satis-irsaliyeleri' })
    },
    [fisTipiLabelMap, openMalzemeYonetimFisiKarti, openIrsaliyeKarti],
  )

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ id: number; irsaliyeTipi: string; irsaliyeNo: string }>).detail
      if (detail?.id) openFisKarti(detail)
    }
    window.addEventListener('erp:open-fis', handler as EventListener)
    return () => window.removeEventListener('erp:open-fis', handler as EventListener)
  }, [openFisKarti])

  const prevActiveTabRef = useRef<string | null>('dashboard')
  useEffect(() => {
    if (activeTab === 'dashboard' && prevActiveTabRef.current !== 'dashboard') {
      window.dispatchEvent(new Event('erp:dashboard-refresh'))
    }
    prevActiveTabRef.current = activeTab
  }, [activeTab])

  const handleMalzemeYonetimFisiDeleted = useCallback((irsaliyeTipi: string) => {
    const currentKey = activeTab
    if (currentKey) setKirli(currentKey, false)
    setTabs((prev) => prev.filter((t) => t.key !== currentKey))
    openYeniMalzemeYonetimFisi(irsaliyeTipi)
  }, [activeTab, openYeniMalzemeYonetimFisi])

  const openMalzemeKarti = useCallback((kod: string) => {
    const key = 'malzeme-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Malzeme Kartı - ' + kod, moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openMamulKarti = useCallback((mamulId: number, kod: string) => {
    const key = 'mamul-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Mamül Kartı - ' + kod, moduleKey: 'stok', isForm: true, initialData: mamulId }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev.map((t) => (t.key === key ? tab : t))
    })
    setActiveTab(key)
  }, [])

  const openYeniMamul = useCallback(() => {
    const key = 'mamul-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Mamül Kartı', moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openMalzemeStokEkstresi = useCallback((kod: string, depoKod?: string | null) => {
    const key = 'malzeme-stok-ekstresi-' + kod
    setTabs((prev) => {
      const exists = prev.find((t) => t.key === key)
      const tab: Tab = { key, label: 'Ekstre - ' + kod, moduleKey: 'stok', isForm: true, depoKod }
      if (!exists) return [...prev, tab]
      return prev.map((t) => (t.key === key ? tab : t))
    })
    setActiveTab(key)
  }, [])

  const openBarkodEkstresi = useCallback((barkod?: string) => {
    const b = (barkod || '').trim()
    const key = b ? 'barkod-ekstresi-' + b : 'barkod-ekstresi'
    const tab: Tab = { key, label: b ? 'Barkod Ekstresi - ' + b : 'Barkod Ekstresi', moduleKey: 'stok', isForm: true }
    setTabs((prev) => (prev.find((t) => t.key === key) ? prev : [...prev, tab]))
    setActiveTab(key)
  }, [])

  const openHizmetKarti = useCallback((kod: string) => {
    const key = 'hizmet-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Hizmet Kartı - ' + kod, moduleKey: 'satinalma', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniHizmet = useCallback(() => {
    const key = 'hizmet-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Hizmet Kartı', moduleKey: 'satinalma', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openVerilenHizmetKarti = useCallback((id: number) => {
    const key = 'verilen-hizmet-karti-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Verilen Hizmet - ' + id, moduleKey: 'satis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniVerilenHizmet = useCallback(() => {
    const key = 'verilen-hizmet-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Verilen Hizmet', moduleKey: 'satis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniMalzeme = useCallback(() => {
    const key = 'malzeme-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Malzeme Kartı', moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openMakinaKarti = useCallback((kod: string) => {
    const key = 'makina-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Makina Kartı - ' + kod, moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniMakina = useCallback(() => {
    const key = 'makina-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Makina Kartı', moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openCariHesapKarti = useCallback((kod: string) => {
    const key = 'cari-hesap-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Cari Hesap Kartı - ' + kod, moduleKey: 'satis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniCariHesap = useCallback(() => {
    const key = 'cari-hesap-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Cari Hesap Kartı', moduleKey: 'satis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openSirketKarti = useCallback((sirketId: number) => {
    const key = 'sirket-karti-' + sirketId
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Şirket Kartı - ' + sirketId, moduleKey: 'ayarlar', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniSirket = useCallback(() => {
    const key = 'sirket-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Şirket Kartı', moduleKey: 'ayarlar', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniKaliteKontrol = useCallback(() => {
    const key = 'kalite-kontrol-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Kalite Kontrol Fişi', moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openKaliteKontrolKarti = useCallback((id: number) => {
    const key = 'kalite-kontrol-karti-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Kalite Kontrol Fişi - ' + id, moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openHataTanimKarti = useCallback((kod: string) => {
    const key = 'hata-tanim-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Hata Tanım Kartı - ' + kod, moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniHataTanim = useCallback(() => {
    const key = 'hata-tanim-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Hata Tanım Kartı', moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openNakliyeciKarti = useCallback((id: number) => {
    const key = 'nakliyeci-karti-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Nakliyeci Kartı - ' + id, moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniNakliyeci = useCallback(() => {
    const key = 'nakliyeci-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Nakliyeci Kartı', moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openKumasKarti = useCallback((kod: string) => {
    const key = 'kumas-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Kumaş Kartı - ' + kod, moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniKumas = useCallback(() => {
    const key = 'kumas-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Kumaş Kartı', moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openRotaKarti = useCallback((kod: string) => {
    const key = 'rota-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Rota Kartı - ' + kod, moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniRota = useCallback(() => {
    const key = 'rota-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Rota Kartı', moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openIplikKarti = useCallback((kod: string) => {
    const key = 'iplik-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'İplik Kartı - ' + kod, moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniIplik = useCallback(() => {
    const key = 'iplik-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni İplik Kartı', moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openNumaratorKarti = useCallback((id: number) => {
    const key = 'numarator-karti-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Numaratör Kartı - ' + id, moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniNumarator = useCallback(() => {
    const key = 'numarator-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Numaratör Kartı', moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openIslemKarti = useCallback((kod: string) => {
    const key = 'islem-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'İşlem Kartı - ' + kod, moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniIslem = useCallback(() => {
    const key = 'islem-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni İşlem Kartı', moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openProsesKarti = useCallback((kod: string) => {
    const key = 'proses-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Proses Kartı - ' + kod, moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniProses = useCallback(() => {
    const key = 'proses-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Proses Kartı', moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openIsEmriKarti = useCallback((kod: string) => {
    const key = 'is-emri-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'İş Emri Kartı - ' + kod, moduleKey: 'uretim', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniIsEmri = useCallback(() => {
    const key = 'is-emri-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni İş Emri Kartı', moduleKey: 'uretim', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openRenkKarti = useCallback((kod: string) => {
    const key = 'renk-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Renk Kartı - ' + kod, moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniRenk = useCallback(() => {
    const key = 'renk-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Renk Kartı', moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openSuslemeKarti = useCallback((id: number, kod: string) => {
    const key = 'susleme-karti-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Süsleme Kartı - ' + kod, moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniSusleme = useCallback(() => {
    const key = 'susleme-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Süsleme Kartı', moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openDovizKarti = useCallback((kod: string) => {
    const key = 'doviz-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Döviz Kartı - ' + kod, moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniDoviz = useCallback(() => {
    const key = 'doviz-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Döviz Kartı', moduleKey: 'muhasebe', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openBoyahaneRenkKarti = useCallback((kod: string) => {
    const key = 'boyahane-renk-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Boyahane Renk Kartı - ' + kod, moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniBoyahaneRenk = useCallback(() => {
    const key = 'boyahane-renk-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Boyahane Renk Kartı', moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openModelKarti = useCallback((kod: string) => {
    const key = 'model-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Model Kartı - ' + kod, moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniModel = useCallback(() => {
    const key = 'model-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Model Kartı', moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openModelMaliyetCalisma = useCallback((id: number, no: string) => {
    const key = `model-maliyet-calisma-${id}`
    setTabs((prev) => {
      const tab: Tab = { key, label: `Maliyet Çalışması - ${no}`, moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniModelMaliyetCalisma = useCallback(() => {
    const key = 'model-maliyet-calisma-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Maliyet Çalışması', moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openMarkaKarti = useCallback((kod: string) => {
    const key = 'marka-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Marka Kartı - ' + kod, moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniMarka = useCallback(() => {
    const key = 'marka-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Marka Kartı', moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openBaskiDesenKarti = useCallback((kod: string) => {
    const key = 'baski-desen-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Desen Kartı - ' + kod, moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniBaskiDesen = useCallback(() => {
    const key = 'baski-desen-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Desen Kartı', moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openGrupKarti = useCallback((kod: string) => {
    const key = 'grup-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Grup Kartı - ' + kod, moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniGrup = useCallback(() => {
    const key = 'grup-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Grup Kartı', moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openMaliyetGrupKarti = useCallback((kod: string) => {
    const key = 'maliyet-grup-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Maliyet Grup Kartı - ' + kod, moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniMaliyetGrup = useCallback(() => {
    const key = 'maliyet-grup-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Maliyet Grup Kartı', moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openBedenKarti = useCallback((kod: string) => {
    const key = 'beden-tanim-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Beden Kartı - ' + kod, moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniBeden = useCallback(() => {
    const key = 'beden-tanim-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Beden Kartı', moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openGtipKarti = useCallback((kod: string) => {
    const key = 'gtip-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'GTİP Kartı - ' + kod, moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniGtip = useCallback(() => {
    const key = 'gtip-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni GTİP Kartı', moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openAksesuarTipiKarti = useCallback((id: number) => {
    const key = 'aksesuar-tipi-karti-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Aksesuar Tipi Kartı - ' + id, moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniAksesuarTipi = useCallback(() => {
    const key = 'aksesuar-tipi-karti-yeni'
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Aksesuar Tipi Kartı', moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openSiparisKarti = useCallback((id: number, siparisNo: string) => {
    const key = 'siparis-karti-' + id
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Sipariş Kartı - ' + siparisNo, moduleKey: 'siparis', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniSiparis = useCallback(() => {
    const key = 'siparis-karti-yeni'
    setYeniSiparisKey((k) => k + 1)
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Yeni Sipariş', moduleKey: 'siparis', isForm: true }
      return [...prev.filter((t) => t.key !== key), tab]
    })
    setActiveTab(key)
  }, [])

  const openTedarik = useCallback(
    (tip: 'kumas' | 'iplik' | 'aksesuar', siparisId: number, siparisNo: string) => {
      const key = `tedarik-${tip}-${siparisId}`
      const ad = tip === 'kumas' ? 'Kumaş' : tip === 'iplik' ? 'İplik' : 'Aksesuar'
      setTabs((prev) => {
        if (prev.some((t) => t.key === key)) return prev
        const tab: Tab = { key, label: `${ad} Tedarik - ${siparisNo}`, moduleKey: 'siparis', isForm: true }
        return [...prev, tab]
      })
      setActiveTab(key)
    },
    [],
  )

  const openAksesuarKarti = useCallback((kod: string) => {
    const key = 'aksesuar-karti-' + kod
    setTabs((prev) => {
      const tab: Tab = { key, label: 'Aksesuar Kartı - ' + kod, moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  const openYeniAksesuar = useCallback((tipId?: number, tipAd?: string) => {
    const key = tipId ? `aksesuar-karti-yeni-${tipId}` : 'aksesuar-karti-yeni'
    const label = tipAd ? `Yeni ${tipAd}` : 'Yeni Aksesuar Kartı'
    setTabs((prev) => {
      const tab: Tab = { key, label, moduleKey: 'stok', isForm: true }
      const exists = prev.find((t) => t.key === key)
      if (!exists) return [...prev, tab]
      return prev
    })
    setActiveTab(key)
  }, [])

  // `zorla`: kayıt silindikten sonra çağrılır; "kaydedilmemiş değişiklik" onayı sorulmaz.
  const handleTabClose = (key: string, zorla = false) => {
    if (key === 'dashboard') return
    const dashboard: Tab = { key: 'dashboard', label: 'Yönetim Paneli', moduleKey: 'dashboard', closable: false }
    const closeTabNow = () => {
      setKirli(key, false)
      setTabs((prev) => {
        const idx = prev.findIndex((t) => t.key === key)
        let next = prev.filter((t) => t.key !== key)
        if (next.length === 0) next = [dashboard]

        if (key === activeTab) {
          const newIdx = Math.min(idx, next.length - 1)
          setActiveTab(next[newIdx]?.key ?? 'dashboard')
        }
        return next
      })
    }

    if (!zorla && kirliSekmeler[key]) {
      modal.confirm({
        title: 'Kaydedilmemiş değişiklikler',
        content: 'Bu ekranda kaydedilmemiş değişiklikler var. Yine de kapatılsın mı?',
        okText: 'Yine de kapat',
        okButtonProps: { danger: true },
        cancelText: 'Vazgeç',
        onOk: closeTabNow,
      })
      return
    }
    closeTabNow()
  }

  const renderTabContent = (tab: Tab) => {
    if (tab.key === 'dashboard') {
      return <div className="!h-full !overflow-auto">{children}</div>
    }
    if (tab.key === 'kasa-hesaplari') {
      return <KasaBankaHesapListesi tip="kasa" onSelect={openKasaHesapKarti} onNew={openYeniKasaHesap} />
    }
    if (tab.key === 'banka-hesaplari') {
      return <KasaBankaHesapListesi tip="banka" onSelect={openBankaHesapKarti} onNew={openYeniBankaHesap} />
    }
    if (tab.key === 'kasa-hesabi-karti-yeni') {
      return <KasaBankaHesapKarti tip="kasa" onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('kasa-hesabi-karti-')) {
      return <KasaBankaHesapKarti tip="kasa" kod={tab.key.replace('kasa-hesabi-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'banka-hesabi-karti-yeni') {
      return <KasaBankaHesapKarti tip="banka" onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('banka-hesabi-karti-')) {
      return <KasaBankaHesapKarti tip="banka" kod={tab.key.replace('banka-hesabi-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'odeme-planlari') {
      return <OdemePlanListesi onSelect={openOdemePlaniKarti} onNew={openYeniOdemePlani} />
    }
    if (tab.key === 'odeme-plani-karti-yeni') {
      return <OdemePlanKarti onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('odeme-plani-karti-')) {
      const planId = Number(tab.key.replace('odeme-plani-karti-', ''))
      if (!isNaN(planId)) return <OdemePlanKarti id={planId} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'masraf-yerleri') {
      return <MasrafYeriListesi onSelect={openMasrafYeriKarti} onNew={openYeniMasrafYeri} />
    }
    if (tab.key === 'masraf-yeri-karti-yeni') {
      return <MasrafYeriKarti onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('masraf-yeri-karti-')) {
      const masrafYeriId = Number(tab.key.replace('masraf-yeri-karti-', ''))
      if (!isNaN(masrafYeriId)) return <MasrafYeriKarti id={masrafYeriId} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'odeme-sekilleri') {
      return <OdemeSekilleriListesi onSelect={openOdemeSekliKarti} onNew={openYeniOdemeSekli} />
    }
    if (tab.key === 'odeme-sekli-karti-yeni') {
      return <OdemeSekliKarti onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('odeme-sekli-karti-')) {
      const odemeSekliId = Number(tab.key.replace('odeme-sekli-karti-', ''))
      if (!isNaN(odemeSekliId)) return <OdemeSekliKarti id={odemeSekliId} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'pos-satis') {
      return <PosEkran onOpenCariKarti={openCariHesapKarti} />
    }
    if (tab.key === 'pos-terminaller') {
      return <PosTerminalleriListesi />
    }
    if (tab.key === 'pos-kampanyalar') {
      return <KampanyaTanilari />
    }
    if (tab.key === 'hesap-plani') {
      return <HesapPlaniListesi onSelect={openHesapPlaniKarti} onNew={openYeniHesapPlani} />
    }
    if (tab.key === 'muhasebe-entegrasyon-tanimlari') {
      return <MuhasebeEntegrasyonTanimlari />
    }
    if (tab.key === 'hesap-plani-karti-yeni') {
      return <HesapPlaniKarti onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('hesap-plani-karti-')) {
      const hesapId = Number(tab.key.replace('hesap-plani-karti-', ''))
      if (!isNaN(hesapId)) return <HesapPlaniKarti id={hesapId} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'cari-hesap-ekstresi') {
      return (
        <CariHesapEkstre
          onAcFatura={openFaturaKarti}
          onAcBankaFisi={openBankaFisKarti}
          onAcCariHesapFisi={openCariHesapFisKarti}
          onAcMuhasebeFisi={openMuhasebeFisKarti}
        />
      )
    }
    if (tab.key === 'cari-hesap-fisleri') {
      return <CariHesapFisleriListesi onSelect={openCariHesapFisKarti} onNew={openYeniCariHesapFisi} />
    }
    if (tab.key.startsWith('cari-hesap-fisi-yeni-')) {
      return <CariHesapFisKarti key={tab.key} fisTipi={tab.key.replace('cari-hesap-fisi-yeni-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('cari-hesap-fisi-')) {
      const fisId = Number(tab.key.replace('cari-hesap-fisi-', ''))
      if (!isNaN(fisId)) return <CariHesapFisKarti key={tab.key} id={fisId} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'banka-fisleri') {
      return <BankaFisleriListesi onSelect={openBankaFisKarti} onNew={openYeniBankaFisi} />
    }
    if (tab.key.startsWith('banka-fisi-yeni-')) {
      return <BankaFisKarti key={tab.key} fisTipi={tab.key.replace('banka-fisi-yeni-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('banka-fisi-')) {
      const fisId = Number(tab.key.replace('banka-fisi-', ''))
      if (!isNaN(fisId)) return <BankaFisKarti key={tab.key} id={fisId} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'muhasebe-fisleri') {
      return <MuhasebeFisleriListesi onSelect={openMuhasebeFisKarti} onNew={openYeniMuhasebeFisi} />
    }
    if (tab.key.startsWith('muhasebe-fisi-yeni-')) {
      return <MuhasebeFisKarti key={tab.key} fisTipi={tab.key.replace('muhasebe-fisi-yeni-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('muhasebe-fisi-')) {
      const fisId = Number(tab.key.replace('muhasebe-fisi-', ''))
      if (!isNaN(fisId)) return <MuhasebeFisKarti key={tab.key} id={fisId} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'depo-tanimlari') {
      return <DepoListesi onSelect={openDepoKarti} onNew={openYeniDepo} />
    }
    if (tab.key === 'raf-tanimlari') {
      return <RafListesi onSelect={openRafKarti} onNew={openYeniRaf} />
    }
    if (tab.key === 'raf-karti-yeni') {
      return <RafKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('raf-karti-') && !tab.key.startsWith('raf-karti-yeni')) {
      const rafId = Number(tab.key.replace('raf-karti-', ''))
      if (!isNaN(rafId)) return <RafKarti id={rafId} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'depo-karti-yeni') {
      return <DepoKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('depo-karti-')) {
      return <DepoKarti kod={tab.key.replace('depo-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'ulke-tanimlari') {
      return <UlkeTanimlari />
    }
    if (tab.key === 'il-tanimlari') {
      return <IlTanimlari />
    }
    if (tab.key === 'ilce-tanimlari') {
      return <IlceTanimlari />
    }
    if (tab.key === 'kullanici-tanimlari') {
      return <KullaniciListesi onSelect={openKullaniciKarti} onNew={openYeniKullanici} />
    }
    if (tab.key === 'rol-yonetimi') {
      return <RolListesi onSelect={openRolKarti} onNew={openYeniRol} />
    }
    if (tab.key === 'sirket-tanimlari') {
      return <SirketListesi onSelect={openSirketKarti} onNew={openYeniSirket} />
    }
    if (tab.key === 'sirket-karti-yeni') {
      return <SirketKarti onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('sirket-karti-')) {
      const sirketId = Number(tab.key.replace('sirket-karti-', ''))
      if (!isNaN(sirketId)) return <SirketKarti id={sirketId} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'log-takibi') {
      return <LogTakibi />
    }
    if (tab.key === 'ekran-dokumani') {
      return <EkranDokumani />
    }
    if (tab.key === 'kullanici-karti-yeni') {
      return <KullaniciKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'rol-karti-yeni') {
      return <RolKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('rol-karti-') && !tab.key.startsWith('rol-karti-yeni')) {
      const rolId = Number(tab.key.replace('rol-karti-', ''))
      if (!isNaN(rolId)) return <RolKarti id={rolId} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('kullanici-karti-')) {
      return <KullaniciKarti kod={tab.key.replace('kullanici-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'malzeme-yonetim-parametreleri') {
      return <MalzemeYonetimParametreleri />
    }
    if (tab.key === 'siparis-parametreleri') {
      return <SiparisParametreleri />
    }
    if (tab.key === 'program-parametreleri') {
      return <ProgramParametreleri />
    }
    if (tab.key === 'muhasebe-parametreleri') {
      return <MuhasebeParametreleri />
    }
    if (tab.key === 'renk-karti-transferi') {
      return <RenkKartiTransferi />
    }
    if (tab.key === 'susleme-karti-transferi') {
      return <SuslemeKartiTransferi />
    }
    if (tab.key === 'baski-desen-karti-transferi') {
      return <BaskiDesenKartiTransferi />
    }
    if (tab.key === 'cari-hesap-transferi') {
      return <CariHesapKartiTransferi />
    }
    if (tab.key === 'muhasebe-hesap-transferi') {
      return <MuhasebeHesapTransferi />
    }
    if (tab.key === 'logo-yonetimi') {
      return <LogoYonetimi />
    }
    if (tab.key === 'hizmet-talepleri') {
      return (
        <HizmetTalepListesi
          onOpen={(talepId) => {
            const key = talepId ? `hizmet-talep-${talepId}` : 'hizmet-talep-yeni'
            setTabs((prev) => {
              const t: Tab = { key, label: talepId ? `Talep #${talepId}` : 'Yeni Talep', moduleKey: 'hizmet-talep', isForm: true }
              const exists = prev.find((x) => x.key === t.key)
              if (!exists) return [...prev, t]
              return prev
            })
            setActiveTab(key)
          }}
        />
      )
    }
    if (tab.key === 'hizmet-talep-yeni') {
      return (
        <HizmetTalepKarti
          onKirliChange={(b) => setKirli('hizmet-talep-yeni', b)}
          onClose={() => {
            setTabs((prev) => prev.filter((t) => t.key !== 'hizmet-talep-yeni'))
            setActiveTab('hizmet-talepleri')
          }}
          onKaydet={(yeniId) => {
            const key = `hizmet-talep-${yeniId}`
            setTabs((prev) => {
              const filtered = prev.filter((t) => t.key !== 'hizmet-talep-yeni')
              const t: Tab = { key, label: `Talep #${yeniId}`, moduleKey: 'hizmet-talep', isForm: true }
              const exists = filtered.find((x) => x.key === key)
              if (exists) return filtered
              return [...filtered, t]
            })
            setActiveTab(key)
          }}
        />
      )
    }
    if (tab.key.startsWith('hizmet-talep-') && tab.key !== 'hizmet-talepleri' && tab.key !== 'hizmet-talep-yeni') {
      const talepId = Number(tab.key.replace('hizmet-talep-', ''))
      if (!isNaN(talepId)) {
        return (
          <HizmetTalepKarti
            id={talepId}
            onKirliChange={(b) => setKirli(tab.key, b)}
            onClose={() => {
              setTabs((prev) => prev.filter((t) => t.key !== tab.key))
              setActiveTab('hizmet-talepleri')
            }}
          />
        )
      }
    }
    if (tab.key === 'rapor-tasarimi') {
      return (
        <SablonListesi
          onYeni={() => {
            setTabs((prev) => {
              const t: Tab = { key: 'rapor-tasarimi-yeni', label: 'Yeni Rapor', moduleKey: 'ayarlar', isForm: true }
              const exists = prev.find((x) => x.key === t.key)
              if (!exists) return [...prev, t]
              return prev
            })
            setActiveTab('rapor-tasarimi-yeni')
          }}
          onDuzenle={(id) => {
            const key = 'rapor-tasarimi-' + id
            setTabs((prev) => {
              const t: Tab = { key, label: 'Rapor Düzenle - ' + id, moduleKey: 'ayarlar', isForm: true }
              const exists = prev.find((x) => x.key === key)
              if (!exists) return [...prev, t]
              return prev
            })
            setActiveTab(key)
          }}
        />
      )
    }
    if (tab.key === 'rapor-tasarimi-yeni') {
      return (
        <SablonEditori
          geriDon={() => {
            setTabs((prev) => prev.filter((t) => t.key !== 'rapor-tasarimi-yeni'))
            setActiveTab('rapor-tasarimi')
          }}
        />
      )
    }
    if (tab.key.startsWith('rapor-tasarimi-') && tab.key !== 'rapor-tasarimi') {
      const id = Number(tab.key.replace('rapor-tasarimi-', ''))
      if (!isNaN(id)) {
        return (
          <SablonEditori
            sablonId={id}
            geriDon={() => {
              setTabs((prev) => prev.filter((t) => t.key !== tab.key))
              setActiveTab('rapor-tasarimi')
            }}
          />
        )
      }
    }
    if (tab.key === 'stok-hareket-fisleri') {
      return <MalzemeYonetimFisleriListesi onNew={openYeniMalzemeYonetimFisi} onSelect={openMalzemeYonetimFisiKarti} />
    }
    if (tab.key === 'e-irsaliye-listesi') {
      return <EIrsaliyeListesi active={activeTab === tab.key} onFisGoruntule={openFisKarti} />
    }
    if (tab.key === 'depo-bazli-stok') {
      return <DepoBazliStok onStokEkstresi={openMalzemeStokEkstresi} />
    }
    if (tab.key === 'depo-stok-detay') {
      return <DepoStokDetay onStokEkstresi={openMalzemeStokEkstresi} />
    }
    if (tab.key.startsWith('uretime-cikis-yeni-')) {
      return (
        <MalzemeYonetimFisleriKarti
          fisTipi="140"
          baslangicKalemler={tab.baslangicStokKalemleri}
          onKirliChange={(b) => setKirli(tab.key, b)}
        />
      )
    }
    if (tab.key.startsWith('malzeme-yonetim-fisi-yeni-')) {
      const fisTipi = tab.key.replace('malzeme-yonetim-fisi-yeni-', '').split('-')[0]
      return <MalzemeYonetimFisleriKarti fisTipi={fisTipi} baslangicKalemler={tab.baslangicStokKalemleri} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('malzeme-yonetim-fisi-karti-')) {
      const fisId = Number(tab.key.replace('malzeme-yonetim-fisi-karti-', ''))
      return <MalzemeYonetimFisleriKarti id={fisId} onDeleted={(ft) => handleMalzemeYonetimFisiDeleted(ft)} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'malzeme-kartlari') {
      return <MalzemeListesi onSelect={openMalzemeKarti} onNew={openYeniMalzeme} onStokEkstresi={openMalzemeStokEkstresi} />
    }
    if (tab.key === 'mamul-kartlari') {
      return <MamulListesi onSelect={openMamulKarti} onNew={openYeniMamul} />
    }
    if (tab.key === 'mamul-karti-yeni') {
      return <MamulKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('mamul-karti-')) {
      const mamulId = Number(tab.initialData)
      if (!mamulId) return null
      return <MamulKarti id={mamulId} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'hizmet-kartlari') {
      return <HizmetListesi onSelect={openHizmetKarti} onNew={openYeniHizmet} />
    }
    if (tab.key === 'verilen-hizmet-kartlari') {
      return <VerilenHizmetListesi onSelect={openVerilenHizmetKarti} onNew={openYeniVerilenHizmet} />
    }
    if (tab.key === 'verilen-hizmet-karti-yeni') {
      return <VerilenHizmetKarti onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('verilen-hizmet-karti-')) {
      const verilenHizmetId = Number(tab.key.replace('verilen-hizmet-karti-', ''))
      if (!isNaN(verilenHizmetId)) return <VerilenHizmetKarti id={verilenHizmetId} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'hizmet-karti-yeni') {
      return <HizmetKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('hizmet-karti-')) {
      return <HizmetKarti kod={tab.key.replace('hizmet-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'malzeme-karti-yeni') {
      return <MalzemeKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('malzeme-karti-') && !tab.key.startsWith('malzeme-karti-yeni')) {
      return <MalzemeKarti kod={tab.key.replace('malzeme-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('malzeme-stok-ekstresi-')) {
      return <MalzemeStokEkstresi malzemeKod={tab.key.replace('malzeme-stok-ekstresi-', '')} depoKod={tab.depoKod ?? undefined} onFisAc={openFisKarti} />
    }
    if (tab.key === 'barkod-stok-raporu') {
      return (
        <BarkodStokRaporu
          onBarkodEkstresi={openBarkodEkstresi}
          onOpenMalzemeYonetimFisi={openYeniMalzemeYonetimFisi}
          onOpenSatisIrsaliye={(tip, fasonTipiId, kalemler) => openYeniIrsaliye(tip, fasonTipiId, kalemler)}
        />
      )
    }
    if (tab.key === 'barkod-ekstresi') {
      return <BarkodEkstresi onFisAc={openFisKarti} />
    }
    if (tab.key.startsWith('barkod-ekstresi-')) {
      return <BarkodEkstresi barkod={tab.key.replace('barkod-ekstresi-', '')} onFisAc={openFisKarti} />
    }
    if (tab.key === 'yevmiye-defteri') {
      return <YevmiyeDefteri />
    }
    if (tab.key === 'mizan') {
      return <MizanRaporu onAcMuavin={openMuavinDefteri} />
    }
    if (tab.key === 'muavin-defteri') {
      return <MuavinDefteri />
    }
    if (tab.key.startsWith('muavin-defteri-')) {
      const kod = tab.key.replace('muavin-defteri-', '')
      return <MuavinDefteri key={tab.key} hesapKodu={tab.hesapKodu ?? kod} />
    }
    if (tab.key === 'gunluk-kasa') {
      return <GunlukKasaRaporu />
    }
    if (tab.key === 'makina-kartlari') {
      return <MakinaListesi onSelect={openMakinaKarti} onNew={openYeniMakina} />
    }
    if (tab.key === 'makina-karti-yeni') {
      return <MakinaKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('makina-karti-')) {
      return <MakinaKarti kod={tab.key.replace('makina-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'cari-hesap-karti') {
      return <CariHesapListesi onSelect={openCariHesapKarti} onNew={openYeniCariHesap} />
    }
    if (tab.key === 'cari-hesap-karti-yeni') {
      return <CariHesapKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('cari-hesap-karti-')) {
      return <CariHesapKarti kod={tab.key.replace('cari-hesap-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'kalite-kontrol-giris') {
      return <KaliteKontrolListesi onNew={openYeniKaliteKontrol} onSelect={openKaliteKontrolKarti} />
    }
    if (tab.key === 'kalite-kontrol-karti-yeni') {
      return <KaliteKontrolKarti active={activeTab === tab.key} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('kalite-kontrol-karti-')) {
      const kkId = Number(tab.key.replace('kalite-kontrol-karti-', ''))
      return <KaliteKontrolKarti id={kkId} active={activeTab === tab.key} onDeleted={() => handleTabClose(tab.key, true)} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'is-emri-tanimlari') {
      return <IsEmriListesi onSelect={openIsEmriKarti} onNew={openYeniIsEmri} />
    }
    if (tab.key === 'is-emri-karti-yeni') {
      return <IsEmriKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('is-emri-karti-')) {
      return <IsEmriKarti kod={tab.key.replace('is-emri-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'kumas-kartlari') {
      return <KumasListesi onSelect={openKumasKarti} onNew={openYeniKumas} />
    }
    if (tab.key === 'kumas-karti-yeni') {
      return <KumasKarti isNew onOpenSiparis={openSiparisKarti} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('kumas-karti-')) {
      return <KumasKarti kod={tab.key.replace('kumas-karti-', '')} onOpenSiparis={openSiparisKarti} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'rota-tanimlari') {
      return <RotaListesi onSelect={openRotaKarti} onNew={openYeniRota} />
    }
    if (tab.key === 'rota-karti-yeni') {
      return <RotaKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('rota-karti-')) {
      return <RotaKarti kod={tab.key.replace('rota-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'iplik-kartlari') {
      return <IplikListesi onSelect={openIplikKarti} onNew={openYeniIplik} />
    }
    if (tab.key === 'iplik-karti-yeni') {
      return <IplikKarti isNew onOpenSiparis={openSiparisKarti} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('iplik-karti-')) {
      return <IplikKarti kod={tab.key.replace('iplik-karti-', '')} onOpenSiparis={openSiparisKarti} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'numarator-tanimlari') {
      return <NumaratorListesi onSelect={openNumaratorKarti} onNew={openYeniNumarator} />
    }
    if (tab.key === 'numarator-karti-yeni') {
      return <NumaratorKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('numarator-karti-')) {
      return <NumaratorKarti id={Number(tab.key.replace('numarator-karti-', ''))} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'hata-tanimlari') {
      return <HataTanimListesi onSelect={openHataTanimKarti} onNew={openYeniHataTanim} />
    }
    if (tab.key === 'hata-tanim-karti-yeni') {
      return <HataTanimKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('hata-tanim-karti-')) {
      return <HataTanimKarti kod={tab.key.replace('hata-tanim-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'nakliyeci-tanimlari') {
      return <NakliyeciListesi onSelect={openNakliyeciKarti} onNew={openYeniNakliyeci} />
    }
    if (tab.key === 'nakliyeci-karti-yeni') {
      return <NakliyeciKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('nakliyeci-karti-')) {
      return <NakliyeciKarti id={Number(tab.key.replace('nakliyeci-karti-', ''))} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'renk-kartlari') {
      return <RenkListesi onSelect={openRenkKarti} onNew={openYeniRenk} />
    }
    if (tab.key === 'renk-karti-yeni') {
      return <RenkKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('renk-karti-')) {
      return <RenkKarti kod={tab.key.replace('renk-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'susleme-kartlari') {
      return <SuslemeListesi onSelect={openSuslemeKarti} onNew={openYeniSusleme} />
    }
    if (tab.key === 'susleme-karti-yeni') {
      return <SuslemeKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('susleme-karti-')) {
      return <SuslemeKarti id={Number(tab.key.replace('susleme-karti-', ''))} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'doviz-tanimlari') {
      return <DovizListesi onSelect={openDovizKarti} onNew={openYeniDoviz} />
    }
    if (tab.key === 'doviz-karti-yeni') {
      return <DovizKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('doviz-karti-')) {
      return <DovizKarti kod={tab.key.replace('doviz-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'doviz-kurlari') {
      return <DovizKurlari />
    }
    if (tab.key === 'model-maliyet-calismalari') {
      return <ModelMaliyetCalismaListesi key={maliyetListeV} onSelect={openModelMaliyetCalisma} onNew={openYeniModelMaliyetCalisma} />
    }
    if (tab.key === 'model-maliyet-calisma-yeni') {
      return <ModelMaliyetCalismaKarti onClose={() => handleTabClose(tab.key)} onKaydet={(yeniId, kayit) => { const key = `model-maliyet-calisma-${yeniId}`; setTabs((prev) => { const filtered = prev.filter((t) => t.key !== tab.key); if (filtered.find((t) => t.key === key)) return filtered; return [...filtered, { key, label: 'Maliyet Çalışması', moduleKey: 'siparis', isForm: true, initialData: kayit }] }); setKirli(tab.key, false); setMaliyetListeV((v) => v + 1); setActiveTab(key) }} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('model-maliyet-calisma-')) {
      const id = Number(tab.key.replace('model-maliyet-calisma-', ''))
      return <ModelMaliyetCalismaKarti id={id} initialData={tab.initialData} onClose={() => handleTabClose(tab.key)} onKaydet={() => setMaliyetListeV((v) => v + 1)} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'boyahane-renk-kartlari') {
      return <BoyahaneRenkListesi onSelect={openBoyahaneRenkKarti} onNew={openYeniBoyahaneRenk} />
    }
    if (tab.key === 'boyahane-renk-karti-yeni') {
      return <BoyahaneRenkKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('boyahane-renk-karti-')) {
      return <BoyahaneRenkKarti kod={tab.key.replace('boyahane-renk-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'baski-desen-kartlari') {
      return <BaskiDesenListesi onSelect={openBaskiDesenKarti} onNew={openYeniBaskiDesen} />
    }
    if (tab.key === 'baski-desen-karti-yeni') {
      return <BaskiDesenKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('baski-desen-karti-')) {
      return <BaskiDesenKarti kod={tab.key.replace('baski-desen-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'model-kartlari') {
      return <ModelListesi onSelect={openModelKarti} onNew={openYeniModel} />
    }
    if (tab.key === 'model-karti-yeni') {
      return <ModelKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('model-karti-')) {
      return <ModelKarti kod={tab.key.replace('model-karti-', '')} onOpenSiparis={openSiparisKarti} onKopyalandi={openModelKarti} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'marka-kartlari') {
      return <MarkaListesi onSelect={openMarkaKarti} onNew={openYeniMarka} />
    }
    if (tab.key === 'marka-karti-yeni') {
      return <MarkaKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('marka-karti-')) {
      return <MarkaKarti kod={tab.key.replace('marka-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'grup-kartlari') {
      return <GrupListesi onSelect={openGrupKarti} onNew={openYeniGrup} />
    }
    if (tab.key === 'grup-karti-yeni') {
      return <GrupKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('grup-karti-')) {
      return <GrupKarti kod={tab.key.replace('grup-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'maliyet-grup-kartlari') {
      return <MaliyetGrupListesi onSelect={openMaliyetGrupKarti} onNew={openYeniMaliyetGrup} />
    }
    if (tab.key === 'maliyet-grup-karti-yeni') {
      return <MaliyetGrupKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('maliyet-grup-karti-')) {
      return <MaliyetGrupKarti kod={tab.key.replace('maliyet-grup-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'beden-tanimlari') {
      return <BedenListesi onSelect={openBedenKarti} onNew={openYeniBeden} />
    }
    if (tab.key === 'beden-tanim-yeni') {
      return <BedenKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('beden-tanim-')) {
      return <BedenKarti kod={tab.key.replace('beden-tanim-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'gtip-tanimlari') {
      return <GtipListesi onSelect={openGtipKarti} onNew={openYeniGtip} />
    }
    if (tab.key === 'gtip-karti-yeni') {
      return <GtipKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('gtip-karti-')) {
      return <GtipKarti kod={tab.key.replace('gtip-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'aksesuar-tipi-kartlari') {
      return <AksesuarTipiListesi onSelect={openAksesuarTipiKarti} onNew={openYeniAksesuarTipi} />
    }
    if (tab.key === 'aksesuar-tipi-karti-yeni') {
      return <AksesuarTipiKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('aksesuar-tipi-karti-')) {
      return <AksesuarTipiKarti id={Number(tab.key.replace('aksesuar-tipi-karti-', ''))} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'aksesuar-kartlari') {
      return <AksesuarListesi onSelect={openAksesuarKarti} onNew={openYeniAksesuar} onNewTipi={openYeniAksesuarTipi} />
    }
    if (tab.key === 'aksesuar-karti-yeni') {
      return <AksesuarKarti isNew onOpenSiparis={openSiparisKarti} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('aksesuar-karti-yeni-')) {
      const tipId = Number(tab.key.replace('aksesuar-karti-yeni-', ''))
      return <AksesuarKarti isNew selectedTipId={tipId} onOpenSiparis={openSiparisKarti} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('aksesuar-karti-')) {
      return <AksesuarKarti kod={tab.key.replace('aksesuar-karti-', '')} onOpenSiparis={openSiparisKarti} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'siparis-girisi') {
      return <SiparisGirisi onSelect={openSiparisKarti} onNew={openYeniSiparis} onTedarik={openTedarik} />
    }
    {
      const m = tab.key.match(/^tedarik-(kumas|iplik|aksesuar)-(\d+)$/)
      if (m) {
        return (
          <TedarikEkrani
            key={tab.key}
            tip={m[1] as 'kumas' | 'iplik' | 'aksesuar'}
            baslangicSiparisId={Number(m[2])}
          />
        )
      }
    }
    if (tab.key === 'kumas-tedarik') {
      return <TedarikEkrani tip="kumas" />
    }
    if (tab.key === 'iplik-tedarik') {
      return <TedarikEkrani tip="iplik" />
    }
    if (tab.key === 'aksesuar-tedarik') {
      return <TedarikEkrani tip="aksesuar" />
    }
    if (tab.key === 'kumas-planlama') {
      return (
        <KumasPlanlama
          onYeniSatinalmaSiparis={openYeniSatinalmaSiparis}
          onFasonTalimat={openFasonTalimat}
          onMalAlimIrsaliye={(kalemler) => openYeniIrsaliye('1', null, kalemler)}
          onIsEmriAc={openIsEmriKarti}
          onUretimeCikis={openUretimeCikis}
          onHareketDetayAc={(irsaliyeId, fisTipi, fisNo) => {
            const tip = String(fisTipi)
            const no = fisNo || String(irsaliyeId)
            if (tip === '201') return openIrsaliyeKarti({ id: irsaliyeId, irsaliyeTipi: tip, irsaliyeNo: no, ekranAdi: 'satinalma-siparis' })
            if (tip === '202') return openIrsaliyeKarti({ id: irsaliyeId, irsaliyeTipi: tip, irsaliyeNo: no, ekranAdi: 'fason-hareket' })
            if (fisTipiLabelMap[tip]) return openMalzemeYonetimFisiKarti({ id: irsaliyeId, irsaliyeTipi: tip, irsaliyeNo: no })
            return openIrsaliyeKarti({ id: irsaliyeId, irsaliyeTipi: tip, irsaliyeNo: no, ekranAdi: irsaliyeEkranAdi(tip) })
          }}
        />
      )
    }
    if (tab.key === 'iplik-planlama') {
      return <IplikPlanlama onYeniSatinalmaSiparis={openYeniSatinalmaSiparis} onIrsaliyeAc={openIrsaliyeKarti} onFasonTalimat={openFasonTalimat} onMalAlimIrsaliye={(kalemler) => openYeniIrsaliye('1', null, kalemler)} onUretimeCikis={openUretimeCikis} />
    }
    if (tab.key === 'aksesuar-planlama') {
      return <AksesuarPlanlama onYeniSatinalmaSiparis={openYeniSatinalmaSiparis} onIrsaliyeAc={openIrsaliyeKarti} onFasonTalimat={openFasonTalimat} onMalAlimIrsaliye={(kalemler) => openYeniIrsaliye('1', null, kalemler)} onUretimeCikis={openUretimeCikis} />
    }
    if (tab.key === 'siparis-karti-yeni') {
      return <SiparisKarti isNew key={`yeni-${yeniSiparisKey}`} onTedarik={openTedarik} onModelKartAc={openModelKarti} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('siparis-karti-')) {
      return <SiparisKarti id={Number(tab.key.replace('siparis-karti-', ''))} onTedarik={openTedarik} onModelKartAc={openModelKarti} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'uretim-hareket') {
      return <UretimHareketGirisi />
    }
    if (tab.key === 'islem-kartlari') {
      return <IslemListesi onSelect={openIslemKarti} onNew={openYeniIslem} />
    }
    if (tab.key === 'islem-karti-yeni') {
      return <IslemKarti isNew onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('islem-karti-')) {
      return <IslemKarti kod={tab.key.replace('islem-karti-', '')} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'proses-tanimlari') {
      return <IslemListesi sabitTip={2} onSelect={openProsesKarti} onNew={openYeniProses} />
    }
    if (tab.key === 'proses-karti-yeni') {
      return <IslemKarti isNew sabitTip={2} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key.startsWith('proses-karti-')) {
      return <IslemKarti kod={tab.key.replace('proses-karti-', '')} sabitTip={2} onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'kumas-tedarik-raporu') {
      return <KumasTedarikRaporu />
    }
    if (tab.key === 'barkod-raporu') {
      return <BarkodRaporu />
    }
    if (tab.key === 'kesim-emri') {
      return <KesimKarti onKirliChange={(b) => setKirli(tab.key, b)} />
    }
    if (tab.key === 'iade-talepleri') {
      return <IadeTalepleri onIrsaliyeAc={openIrsaliyeKarti} />
    }
    if (tab.key === 'satis-irsaliyeleri') {
      return <IrsaliyeListesi onNew={(tip, ft) => openYeniIrsaliye(tip, ft, undefined, 'satis-irsaliyeleri')} onSelect={openIrsaliyeKarti} onCreateFatura={(info) => openYeniFatura(info.faturaTipi, null, info.irsaliyeIds)} />
    }
    if (tab.key === 'satinalma-irsaliyeleri') {
      return <IrsaliyeListesi mod="satinalma" onNew={(tip, ft) => openYeniIrsaliye(tip, ft, undefined, 'satinalma-irsaliyeleri')} onSelect={openIrsaliyeKarti} onCreateFatura={(info) => openYeniFatura(info.faturaTipi, null, info.irsaliyeIds)} />
    }
    // Kategori bazlı irsaliye listeleri: aynı liste, malzeme türüne (kumaş/iplik/aksesuar) göre filtrelenir.
    {
      const kategoriEslesme: Record<string, { mod: 'satis' | 'satinalma'; kategori: 'kumas' | 'iplik' | 'aksesuar'; ekran: string }> = {
        'kumas-irsaliyeleri': { mod: 'satis', kategori: 'kumas', ekran: 'satis-irsaliyeleri' },
        'iplik-irsaliyeleri': { mod: 'satis', kategori: 'iplik', ekran: 'satis-irsaliyeleri' },
        'aksesuar-irsaliyeleri': { mod: 'satis', kategori: 'aksesuar', ekran: 'satis-irsaliyeleri' },
        'satinalma-kumas-irsaliyeleri': { mod: 'satinalma', kategori: 'kumas', ekran: 'satinalma-irsaliyeleri' },
        'satinalma-iplik-irsaliyeleri': { mod: 'satinalma', kategori: 'iplik', ekran: 'satinalma-irsaliyeleri' },
        'satinalma-aksesuar-irsaliyeleri': { mod: 'satinalma', kategori: 'aksesuar', ekran: 'satinalma-irsaliyeleri' },
      }
      const es = kategoriEslesme[tab.key]
      if (es) {
        return (
          <IrsaliyeListesi
            mod={es.mod}
            kategori={es.kategori}
            onNew={(tip, ft) => openYeniIrsaliye(tip, ft, undefined, es.ekran)}
            onSelect={openIrsaliyeKarti}
            onCreateFatura={(info) => openYeniFatura(info.faturaTipi, null, info.irsaliyeIds)}
          />
        )
      }
    }
    if (tab.key === 'satinalma-siparis') {
      return <IrsaliyeListesi mod="satinalma-siparis" onNew={() => openYeniSatinalmaSiparis([])} onSelect={openIrsaliyeKarti} />
    }
    if (tab.key === 'satinalma-fiyat-teklifleri') {
      return (
        <SatinalmaFiyatTeklifListesi
          onOpen={(teklifId) => {
            const key = teklifId ? `satinalma-fiyat-teklif-${teklifId}` : 'satinalma-fiyat-teklif-yeni'
            setTabs((prev) => {
              const t: Tab = { key, label: teklifId ? `SFT #${teklifId}` : 'Yeni Fiyat Teklifi', moduleKey: 'satinalma', isForm: true }
              if (!prev.find((x) => x.key === key)) return [...prev, t]
              return prev
            })
            setActiveTab(key)
          }}
        />
      )
    }
    if (tab.key === 'satinalma-fiyat-teklif-yeni') {
      return (
        <SatinalmaFiyatTeklifKarti
          onKirliChange={(b) => setKirli('satinalma-fiyat-teklif-yeni', b)}
          onClose={() => {
            setTabs((prev) => prev.filter((t) => t.key !== 'satinalma-fiyat-teklif-yeni'))
            setActiveTab('satinalma-fiyat-teklifleri')
          }}
          onKaydet={(yeniId) => {
            const key = `satinalma-fiyat-teklif-${yeniId}`
            setTabs((prev) => {
              const filtered = prev.filter((t) => t.key !== 'satinalma-fiyat-teklif-yeni')
              const t: Tab = { key, label: `SFT #${yeniId}`, moduleKey: 'satinalma', isForm: true }
              if (filtered.find((x) => x.key === key)) return filtered
              return [...filtered, t]
            })
            setActiveTab(key)
          }}
        />
      )
    }
    if (tab.key.startsWith('satinalma-fiyat-teklif-')) {
      const teklifId = Number(tab.key.replace('satinalma-fiyat-teklif-', ''))
      if (!isNaN(teklifId)) {
        return (
          <SatinalmaFiyatTeklifKarti
            id={teklifId}
            onKirliChange={(b) => setKirli(tab.key, b)}
            onClose={() => {
              setTabs((prev) => prev.filter((t) => t.key !== tab.key))
              setActiveTab('satinalma-fiyat-teklifleri')
            }}
          />
        )
      }
    }
    // Fason Hareket Fişleri -> Fason Talimatı (202) listesi, alt tip Fason Tipleri'nden seçilir.
    if (tab.key === 'fason-hareket') {
      return <IrsaliyeListesi mod="fason-hareket" onNew={openYeniIrsaliye} onSelect={openIrsaliyeKarti} />
    }
    if (tab.key.startsWith('satis-irsaliye-yeni-')) {
      const match = tab.key.match(/^satis-irsaliye-yeni-(\d+)(?:-ft(\d+))?$/)
      const irsaliyeTipi = match?.[1] ?? tab.key.replace('satis-irsaliye-yeni-', '')
      const fasonTipiId = match?.[2] ? Number(match[2]) : null
      const isYeniSatinalma = irsaliyeTipi === '201' || irsaliyeTipi === '1' || irsaliyeTipi === '202' || irsaliyeTipi === '134'
      const tabBaslangic = (tab.baslangicIrsaliyeKalemleri as any[] | undefined) ?? []
      const baslangic = tabBaslangic.length > 0 ? tabBaslangic : satinalmaBaslangicKalemler
      const hasBaslangic = baslangic.length > 0
      return (
        <IrsaliyeKarti
          key={hasBaslangic ? `yeniirs-${irsaliyeYeniVersiyon[tab.key] ?? 0}` : undefined}
          irsaliyeTipi={irsaliyeTipi}
          fasonTipiId={fasonTipiId}
          ekranAdi={tab.ekranAdi}
          baslangicKalemler={hasBaslangic ? (baslangic as any) : undefined}
          baslangicTalimatId={irsaliyeTipi === '134' ? baslangicTalimatId : undefined}
          onCreateIrsaliye={handleCreateIrsaliye}
          onCreateFatura={handleCreateFatura}
          onOpenIrsaliye={openIrsaliyeKarti}
          onKirliChange={(b) => setKirli(tab.key, b)}
        />
      )
    }
    if (tab.key.startsWith('satis-irsaliye-karti-')) {
      const irsaliyeId = Number(tab.key.replace('satis-irsaliye-karti-', ''))
      return <IrsaliyeKarti id={irsaliyeId} irsaliyeTipi={tab.irsaliyeTipi} ekranAdi={tab.ekranAdi} onDeleted={(tip) => handleIrsaliyeKartiDeleted(tab.key, tip)} onKirliChange={(b) => setKirli(tab.key, b)} onCreateIrsaliye={handleCreateIrsaliye} onCreateFatura={handleCreateFatura} onOpenFatura={openFaturaKarti} onOpenIrsaliye={openIrsaliyeKarti} />
    }
    // Faturalar: satis-/satinalma- + [kumas|iplik|aksesuar]- + faturalari
    if (tab.key.endsWith('-faturalari')) {
      const mod = tab.key.startsWith('satinalma-') ? 'satinalma' : 'satis'
      const kategori = tab.key.includes('-kumas-') ? 'kumas' : tab.key.includes('-iplik-') ? 'iplik' : tab.key.includes('-aksesuar-') ? 'aksesuar' : 'genel'
      return <FaturaListesi mod={mod} kategori={kategori} onNew={openYeniFatura} onSelect={openFaturaKarti} />
    }
    if (tab.key.startsWith('fatura-yeni-')) {
      const match = tab.key.match(/^fatura-yeni-(\d+)(?:-ft(\d+))?(?:-irs[\d_]*)?(?:-kaynak(\d+))?$/)
      const faturaTipi = match?.[1] ?? tab.key.replace('fatura-yeni-', '')
      const fasonTipiId = match?.[2] ? Number(match[2]) : null
      return (
        <FaturaKarti
          key={tab.key}
          faturaTipi={faturaTipi}
          fasonTipiId={fasonTipiId}
          ekranAdi={tab.ekranAdi}
          baslangicIrsaliyeIds={tab.baslangicIrsaliyeIds}
          baslangicKaynakFaturaId={tab.baslangicKaynakFaturaId}
          onKurFarkiOlustur={handleKurFarkiOlustur}
          onDeleted={() => handleTabClose(tab.key, true)}
          onOpenIrsaliye={openIrsaliyeFromFatura}
          onOpenCariHesapFis={openMuhasebeFisKarti}
          onKirliChange={(b) => setKirli(tab.key, b)}
        />
      )
    }
    if (tab.key.startsWith('fatura-karti-')) {
      const faturaId = Number(tab.key.replace('fatura-karti-', ''))
      return <FaturaKarti id={faturaId} faturaTipi={tab.faturaTipi} ekranAdi={tab.ekranAdi} onKurFarkiOlustur={handleKurFarkiOlustur} onDeleted={() => handleTabClose(tab.key, true)} onKirliChange={(b) => setKirli(tab.key, b)} onOpenIrsaliye={openIrsaliyeFromFatura} onOpenCariHesapFis={openMuhasebeFisKarti} />
    }
    return (
      <div className="!p-3">
        <div className="!text-[10px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider !mb-3">
          {tab.label}
        </div>
        <div className="!bg-white !rounded-sm !p-4">
          <div className="!text-[11px] !text-[#6b7280]">
            {tab.label} sayfası henüz oluşturulmadı.
          </div>
        </div>
      </div>
    )
  }

  const tabPanels = tabs.map((tab) => (
    <div key={tab.key} style={{ display: activeTab === tab.key ? 'block' : 'none', height: '100%' }}>
      <SekmeYetkiProvider ekran={sekmeEkrani(tab)}>{renderTabContent(tab)}</SekmeYetkiProvider>
    </div>
  ))

  return (
    <ConfigProvider
      locale={trTR}
      theme={{
        token: {
          fontFamily: 'var(--font-inter), "Segoe UI", system-ui, -apple-system, sans-serif',
          fontSize: 12,
          borderRadius: 4,
          padding: 8,
          margin: 8,
        },
      }}
    >
      <App>
        {loading ? (
          <div className="!min-h-screen !flex !items-center !justify-center !bg-[#f0f0f0]">
            <Spin />
          </div>
        ) : !token ? (
          <LoginPage />
        ) : (
          <Layout className="!h-screen">
            <Sidebar
              selectedModule={selectedModule?.key ?? null}
              onModuleSelect={handleModuleSelect}
            />

            {selectedModule && (
              <MegaMenu
                module={selectedModule}
                onClose={() => setSelectedModule(null)}
                onSubItemClick={handleSubItemClick}
              />
            )}

            <Layout style={{ marginLeft: 178 }} className="!overflow-hidden">
              <TabBar
                tabs={tabs}
                activeKey={activeTab}
                onTabChange={handleTabChange}
                onTabClose={handleTabClose}
                kirliKeys={kirliSekmeler}
              />
              <Content className="!p-0 !bg-[#F0F0F0] !flex-1 !overflow-hidden">
                {activeTab ? tabPanels : children}
              </Content>
            </Layout>
          </Layout>
        )}
      </App>
    </ConfigProvider>
  )
}
