'use client'

import { Input, App, Dropdown, Modal, Table, Button } from 'antd'
import type { MenuProps } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import {
  ReloadOutlined,
  SearchOutlined,
  ShoppingCartOutlined,
  InboxOutlined,
  ApartmentOutlined,
  ExportOutlined,
  ProfileOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { useCallback, useState, useMemo, useEffect, useRef } from 'react'
import type { ColDef, CellContextMenuEvent } from 'ag-grid-community'
import DataGrid, { DataGridHandle } from '@/components/shared/DataGrid'
import { tedarikApi, type KumasPlanlamaSatir, type KumasHareketSatiri } from '@/lib/tedarik-api'
import { fasonTipiApi, parseKategoriler, type FasonTipi } from '@/lib/fason-tipi-api'
import type { IrsaliyeBaslangicKalem } from '@/components/pages/IrsaliyeKarti'
import { baslangicKalemleriBirlestir } from '@/components/pages/IrsaliyeKarti'
import type { StokFisiBaslangicKalem } from '@/data/modules'
import { irsaliyeFisTipiEtiketi } from '@/data/irsaliye-fis-tipleri'

export default function IplikPlanlama({ onYeniSatinalmaSiparis, onIrsaliyeAc, onFasonTalimat, onMalAlimIrsaliye, onUretimeCikis }: { onYeniSatinalmaSiparis?: (kalemler: IrsaliyeBaslangicKalem[]) => void; onIrsaliyeAc?: (info: { id: number; irsaliyeTipi: string; irsaliyeNo: string }) => void; onFasonTalimat?: (fasonTipiId: number, kalemler: IrsaliyeBaslangicKalem[]) => void; onMalAlimIrsaliye?: (kalemler: IrsaliyeBaslangicKalem[]) => void; onUretimeCikis?: (kalemler: StokFisiBaslangicKalem[]) => void }) {
  const [satirlar, setSatirlar] = useState<KumasPlanlamaSatir[]>([])
  const [arama, setArama] = useState('')
  const [fasonTipleri, setFasonTipleri] = useState<FasonTipi[]>([])
  const { message } = App.useApp()
  const gridRef = useRef<DataGridHandle>(null)
  const [hareketSatir, setHareketSatir] = useState<KumasPlanlamaSatir | null>(null)
  const [hareketler, setHareketler] = useState<KumasHareketSatiri[]>([])
  const [hareketLoading, setHareketLoading] = useState(false)
  const [guncelleniyor, setGuncelleniyor] = useState(false)
  const [hareketContextMenu, setHareketContextMenu] = useState<{ x: number; y: number; satir: KumasHareketSatiri } | null>(null)

  const hareketAc = useCallback((r: KumasPlanlamaSatir) => {
    setHareketSatir(r)
    setHareketler([])
    setHareketLoading(true)
    tedarikApi
      .planlamaIplikHareketler(r.siparisNo, r.malzemeKod)
      .then(setHareketler)
      .catch((err: unknown) =>
        message.error('Hareketler yüklenemedi: ' + (err instanceof Error ? err.message : String(err))),
      )
      .finally(() => setHareketLoading(false))
  }, [message])

  const detayaGit = useCallback((r: KumasHareketSatiri) => {
    setHareketSatir(null)
    setHareketContextMenu(null)
    onIrsaliyeAc?.({ id: r.irsaliyeId, irsaliyeTipi: r.fisTipi, irsaliyeNo: r.fisNo })
  }, [onIrsaliyeAc])

  const hareketColumns = useMemo<ColumnsType<KumasHareketSatiri>>(() => [
    {
      title: 'Fiş No',
      dataIndex: 'fisNo',
      width: 130,
    },
    {
      title: 'Fiş Tipi',
      dataIndex: 'fisTipi',
      width: 180,
      ellipsis: true,
      render: (v: string) => irsaliyeFisTipiEtiketi(v),
    },
    {
      title: 'Tarih',
      dataIndex: 'fisTarihi',
      width: 100,
      render: (v: string) => (v ? new Date(v).toLocaleDateString('tr-TR') : ''),
    },
    {
      title: 'Miktar',
      dataIndex: 'miktar',
      width: 110,
      align: 'right',
      render: (v: number, r) =>
        Number(v).toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) +
        (r.birim ? ' ' + r.birim : ''),
    },
    {
      title: 'Depo',
      dataIndex: 'depoAd',
      width: 140,
      ellipsis: true,
    },
    {
      title: 'Cari',
      dataIndex: 'cariAd',
      width: 160,
      ellipsis: true,
    },
    {
      title: 'Açıklama',
      dataIndex: 'aciklama',
      ellipsis: true,
    },
    {
      title: '',
      key: 'detay',
      width: 110,
      fixed: 'right' as const,
      render: (_: unknown, r: KumasHareketSatiri) => (
        <Button size="small" icon={<ExportOutlined />} onClick={() => detayaGit(r)}>
          Detaya Git
        </Button>
      ),
    },
  ], [detayaGit])

  const load = useCallback(() => {
    return tedarikApi
      .planlamaIplik()
      .then(setSatirlar)
      .catch((err: unknown) =>
        message.error('Veriler yüklenemedi: ' + (err instanceof Error ? err.message : String(err))),
      )
  }, [message])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    fasonTipiApi
      .list()
      .then(setFasonTipleri)
      .catch(() => setFasonTipleri([]))
  }, [])

  const filtrelenmis = useMemo(() => {
    const q = arama.trim().toLowerCase()
    if (!q) return satirlar
    return satirlar.filter(
      (r) =>
        r.siparisNo.toLowerCase().includes(q) ||
        (r.modelKod ?? '').toLowerCase().includes(q) ||
        (r.modelAd ?? '').toLowerCase().includes(q) ||
        (r.musteriAd ?? '').toLowerCase().includes(q) ||
        r.malzemeKod.toLowerCase().includes(q) ||
        r.malzemeAd.toLowerCase().includes(q) ||
        (r.islem ?? '').toLowerCase().includes(q) ||
        r.varyant1.toLowerCase().includes(q) ||
        r.varyant1Aciklama.toLowerCase().includes(q),
    )
  }, [satirlar, arama])

  const bayatSatirlar = useMemo(() => filtrelenmis.filter((r) => r.guncelMi === false), [filtrelenmis])
  const bayatSiparisSayisi = useMemo(
    () => new Set(bayatSatirlar.map((r) => r.siparisNo)).size,
    [bayatSatirlar],
  )

  const bayatlariGuncelle = useCallback(() => {
    Modal.confirm({
      title: 'Bayat tedarik hesapları güncellensin mi?',
      content: `${bayatSatirlar.length} satır (${bayatSiparisSayisi} sipariş) güncel sipariş bilgilerine göre yeniden hesaplanacak.`,
      okText: 'Yeniden Hesapla',
      cancelText: 'Vazgeç',
      onOk: async () => {
        setGuncelleniyor(true)
        try {
          const sonuc = await tedarikApi.guncelleBayatlar()
          await load()
          if (sonuc.hataSayisi > 0) {
            message.warning(
              `${sonuc.guncellenen} kalem güncellendi, ${sonuc.hataSayisi} kalemde hata oluştu`,
            )
          } else {
            message.success(`${sonuc.guncellenen} kalemin tedarik hesabı güncellendi`)
          }
        } catch (err) {
          message.error(
            'Hesaplama yapılamadı: ' + (err instanceof Error ? err.message : String(err)),
          )
        } finally {
          setGuncelleniyor(false)
        }
      },
    })
  }, [bayatSatirlar.length, bayatSiparisSayisi, load, message])

  const columns = useMemo<ColDef<KumasPlanlamaSatir>[]>(() => [
    { headerName: 'Sipariş No', field: 'siparisNo', width: 110, resizable: true },
    {
      headerName: 'Model Kodu - Adı',
      width: 200,
      resizable: true,
      flex: 1,
      minWidth: 160,
      valueGetter: (p) => [p.data?.modelKod, p.data?.modelAd].filter(Boolean).join(' - ') || '',
    },
    {
      headerName: 'Sipariş Miktarı',
      field: 'siparisMiktar',
      width: 110,
      type: 'rightAligned',
      resizable: true,
      valueFormatter: (p) => Number(p.value).toLocaleString('tr-TR', { maximumFractionDigits: 2 }),
    },
    { headerName: 'Müşteri Adı', field: 'musteriAd', width: 180, resizable: true },
    { headerName: 'Malzeme Kodu', field: 'malzemeKod', width: 130, resizable: true },
    { headerName: 'Malzeme Adı', field: 'malzemeAd', width: 160, resizable: true },
    { headerName: 'İşlem', field: 'islem', width: 140, resizable: true },
    { headerName: 'Varyant-1', field: 'varyant1', width: 190, resizable: true },
    { headerName: 'Varyant-1 Açıklama', field: 'varyant1Aciklama', width: 190, resizable: true },
    {
      headerName: 'Gereken Miktar',
      field: 'gerekenMiktar',
      width: 120,
      type: 'rightAligned',
      resizable: true,
      valueFormatter: (p) =>
        Number(p.value).toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
    },
    {
      headerName: 'Renkli Stok (Kg)',
      field: 'renkliStokKg',
      width: 120,
      type: 'rightAligned',
      resizable: true,
      valueFormatter: (p) => Number(p.value || 0).toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
    },
    {
      headerName: 'Renkli Stok (Mt)',
      field: 'renkliStokMt',
      width: 120,
      type: 'rightAligned',
      resizable: true,
      valueFormatter: (p) => Number(p.value || 0).toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
    },
    {
      headerName: 'Renkli Stok (Adet)',
      field: 'renkliStokAdet',
      width: 125,
      type: 'rightAligned',
      resizable: true,
      valueFormatter: (p) => Number(p.value || 0).toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
    },
    {
      headerName: 'Ham Stok (Kg)',
      field: 'hamStokKg',
      width: 110,
      type: 'rightAligned',
      resizable: true,
      valueFormatter: (p) => Number(p.value || 0).toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
    },
    {
      headerName: 'Ham Stok (Mt)',
      field: 'hamStokMt',
      width: 110,
      type: 'rightAligned',
      resizable: true,
      valueFormatter: (p) => Number(p.value || 0).toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
    },
    {
      headerName: 'Ham Stok (Adet)',
      field: 'hamStokAdet',
      width: 115,
      type: 'rightAligned',
      resizable: true,
      valueFormatter: (p) => Number(p.value || 0).toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
    },
    {
      headerName: 'Tahsis Edilen',
      field: 'tahsisEdilen',
      width: 115,
      type: 'rightAligned',
      resizable: true,
      valueFormatter: (p) =>
        Number(p.value || 0).toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
    },
    {
      headerName: 'Free Stok',
      field: 'freeStok',
      width: 110,
      type: 'rightAligned',
      resizable: true,
      valueFormatter: (p) =>
        Number(p.value || 0).toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
      cellStyle: (p) => (Number(p.value || 0) > 0 ? { backgroundColor: '#cffafe', color: '#155e75', fontWeight: 600 } : undefined),
    },
    {
      headerName: 'Boyada Bekleyen',
      field: 'boyaGiden',
      width: 130,
      type: 'rightAligned',
      resizable: true,
      valueFormatter: (p) =>
        Number(p.value || 0).toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
      cellStyle: (p) => (Number(p.value || 0) > 0 ? { backgroundColor: '#ede9fe', color: '#5b21b6', fontWeight: 600 } : undefined),
    },
    {
      headerName: 'Açık',
      field: 'acikMiktar',
      width: 110,
      type: 'rightAligned',
      resizable: true,
      valueFormatter: (p) =>
        Number(p.value || 0).toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
    },
    {
      headerName: 'Öneri',
      width: 150,
      resizable: true,
      valueGetter: (p) => {
        if (p.data?.oneri === 'STOK') return 'Stoktan Karşıla'
        if (p.data?.oneri === 'BOYADA') return 'Boyada Bekliyor'
        if (p.data?.oneri === 'HAM_BOYA') return 'Hamı Boyaya Gönder'
        if (p.data?.oneri === 'FREE_TAHSIS') return 'Free Stoktan Tahsis Et'
        return 'Temin Gerekli'
      },
      cellStyle: (p) => {
        if (p.data?.oneri === 'STOK') return { backgroundColor: '#dcfce7', color: '#166534', fontWeight: 600 }
        if (p.data?.oneri === 'BOYADA') return { backgroundColor: '#ede9fe', color: '#5b21b6', fontWeight: 600 }
        if (p.data?.oneri === 'HAM_BOYA') return { backgroundColor: '#ffedd5', color: '#9a3412', fontWeight: 600 }
        if (p.data?.oneri === 'FREE_TAHSIS') return { backgroundColor: '#cffafe', color: '#155e75', fontWeight: 600 }
        return { backgroundColor: '#fee2e2', color: '#991b1b', fontWeight: 600 }
      },
    },
  ], [])

  const sorguMetni = arama.trim() ? ` - "${arama.trim()}"` : ''

  const contextMenuItems: MenuProps['items'] = [
    { key: 'satinalma-talimat', label: 'Satın Alma Siparişi Oluştur', icon: <ShoppingCartOutlined /> },
    { key: 'satinalma-talimat-birlesik', label: 'Satın Alma Siparişi Oluştur (Birleştirilmiş)', icon: <ShoppingCartOutlined /> },
    { key: 'ham-satinalma-talimat', label: 'Ham Satın Alma Siparişi Oluştur', icon: <ShoppingCartOutlined /> },
    { key: 'mal-alim-irsaliye', label: 'Mal Alım İrsaliyesi Oluştur', icon: <InboxOutlined /> },
    {
      key: 'fason',
      label: 'Fason İşlemleri',
      icon: <ApartmentOutlined />,
      children: fasonTipleri
        .filter((f) => parseKategoriler(f.kategoriler).includes('iplik'))
        .map((f) => ({ key: `fason:${f.id}`, label: f.ad })),
    },
    { key: 'uretime-cikis', label: 'Üretime Çıkış İrsaliyesi Oluştur', icon: <ExportOutlined /> },
    { type: 'divider' },
    { key: 'hareket-detaylari', label: 'Hareket Detayları', icon: <ProfileOutlined /> },
  ]

  // Seçili planlama satırlarını fiş kalemlerine çevirir. İplik tarafında birim kg'dir.
  // Aynı iplik + renkteki satırlar tek kalemde birleşir (miktar toplanır);
  // kaynaklar tahsis listesinde saklanır (202 satırında sağ tık -> Tahsis Detayları).
  // varyant1 = sipariş iplik rengi, 202-Fason Talimatı'nda görünür (planlama bilgisi);
  // 134'e aktarılırken düşer -> çıkış ham/varyantsız, 11 girişinde boyahane kartı seçilir.
  const satirlariKalemeCevir = (satirlar: KumasPlanlamaSatir[]): IrsaliyeBaslangicKalem[] =>
    baslangicKalemleriBirlestir(
      satirlar.map((r) => {
        const miktar = Number(r.gerekenMiktar) || 0
        return {
          malzemeKod: r.malzemeKod,
          malzemeAd: r.malzemeAd,
          miktar,
          birim: 'kg',
          aciklama: `${r.siparisNo}${r.modelKod ? ' - ' + r.modelKod : ''}`,
          siparisKalemId: r.siparisKalemId ?? null,
          varyant1RenkId: r.varyant1RenkId ?? null,
          varyant1RenkKod: r.varyant1 || null,
          varyant1RenkAd: r.varyant1Aciklama || null,
          tahsis: [
            {
              siparisKalemId: r.siparisKalemId ?? null,
              siparisNo: r.siparisNo ?? '',
              modelKod: r.modelKod ?? '',
              miktar,
            },
          ],
        }
      }),
    )

  // 140-Üretime Çıkış Fişi kalemleri: miktar birime göre kg/mt/adet alanına yazılır.
  const satirlariStokFisineCevir = (satirlar: KumasPlanlamaSatir[]): StokFisiBaslangicKalem[] =>
    satirlar
      .map((r) => {
        const miktar = Number(r.gerekenMiktar) || 0
        const base: StokFisiBaslangicKalem = {
          malzemeKod: r.malzemeKod,
          malzemeAd: r.malzemeAd,
          varyant1RenkId: r.varyant1RenkId ?? null,
          varyant1RenkKod: r.varyant1 || '',
          varyant1RenkAd: r.varyant1Aciklama ?? '',
          aciklama: `${r.siparisNo}${r.modelKod ? ' - ' + r.modelKod : ''}`,
        }
        const birim = (r.birim || 'adet').toLowerCase()
        if (birim === 'kg') return { ...base, kg: miktar, hesapBirimi: 'kg' }
        if (birim === 'mt') return { ...base, mt: miktar, hesapBirimi: 'mt' }
        return { ...base, adet: miktar, hesapBirimi: 'adet' }
      })
      .filter((k) => ((k.kg ?? 0) || (k.mt ?? 0) || (k.adet ?? 0)) > 0)

  const handleMenuClick: MenuProps['onClick'] = ({ key }) => {
    if (key === 'satinalma-talimat' || key === 'ham-satinalma-talimat' || key === 'satinalma-talimat-birlesik') {
      const secili = gridRef.current?.api?.getSelectedRows() as KumasPlanlamaSatir[] | undefined
      if (!secili || secili.length === 0) {
        message.warning('Önce satır seçin (çoklu seçim için Ctrl+click)')
        return
      }
      const ham = key === 'ham-satinalma-talimat'
      let kalemler: IrsaliyeBaslangicKalem[] = secili.map((r) => {
        const miktar = Number(r.gerekenMiktar) || 0
        const kalem: IrsaliyeBaslangicKalem = {
          malzemeKod: r.malzemeKod,
          malzemeAd: r.malzemeAd,
          miktar,
          birim: 'kg',
          aciklama: `${r.siparisNo}${r.modelKod ? ' - ' + r.modelKod : ''}`,
          siparisKalemId: r.siparisKalemId ?? null,
          tahsis: [
            {
              siparisKalemId: r.siparisKalemId ?? null,
              siparisNo: r.siparisNo ?? '',
              modelKod: r.modelKod ?? '',
              miktar,
            },
          ],
        }
        if (!ham) {
          kalem.varyant1RenkId = r.varyant1RenkId ?? null
          kalem.varyant1RenkKod = r.varyant1 || null
          kalem.varyant1RenkAd = r.varyant1Aciklama || null
        }
        return kalem
      })
      // Birleştirilmiş seçenek: aynı iplik+renk tek satırda toplanır (tahsis detayı korunur).
      if (key === 'satinalma-talimat-birlesik') kalemler = baslangicKalemleriBirlestir(kalemler)
      const olustur = () => onYeniSatinalmaSiparis?.(kalemler)
      const bayatSayisi = secili.filter((r) => r.guncelMi === false).length
      if (bayatSayisi > 0) {
        Modal.confirm({
          title: 'Seçili satırların tedarik hesabı güncel değil',
          content: `${bayatSayisi} satır için sipariş bilgileri sonradan değişmiş, miktarlar eski olabilir. Yine de devam edilsin mi?`,
          okText: 'Yine de Devam Et',
          cancelText: 'Vazgeç',
          onOk: olustur,
        })
        return
      }
      olustur()
      return
    }
    if (key === 'mal-alim-irsaliye') {
      const secili = gridRef.current?.api?.getSelectedRows() as KumasPlanlamaSatir[] | undefined
      if (!secili || secili.length === 0) {
        message.warning('Önce satır seçin (çoklu seçim için Ctrl+click)')
        return
      }
      const kalemler = satirlariKalemeCevir(secili)
      const olustur = () => onMalAlimIrsaliye?.(kalemler)
      const bayatSayisi = secili.filter((r) => r.guncelMi === false).length
      if (bayatSayisi > 0) {
        Modal.confirm({
          title: 'Seçili satırların tedarik hesabı güncel değil',
          content: `${bayatSayisi} satır için sipariş bilgileri sonradan değişmiş, miktarlar eski olabilir. Yine de devam edilsin mi?`,
          okText: 'Yine de Devam Et',
          cancelText: 'Vazgeç',
          onOk: olustur,
        })
        return
      }
      olustur()
      return
    }
    if (key === 'uretime-cikis') {
      const secili = gridRef.current?.api?.getSelectedRows() as KumasPlanlamaSatir[] | undefined
      if (!secili || secili.length === 0) {
        message.warning('Önce satır seçin (çoklu seçim için Ctrl+click)')
        return
      }
      const kalemler = satirlariStokFisineCevir(secili)
      if (kalemler.length === 0) {
        message.warning('Seçili satırlarda çıkışa konu Miktar yok')
        return
      }
      onUretimeCikis?.(kalemler)
      return
    }
    if (key === 'hareket-detaylari') {
      const secili = gridRef.current?.api?.getSelectedRows() as KumasPlanlamaSatir[] | undefined
      if (!secili || secili.length === 0) {
        message.warning('Önce satır seçin')
        return
      }
      hareketAc(secili[0])
      return
    }
    if (key.startsWith('fason:')) {
      const fasonId = Number(key.slice('fason:'.length))
      const fason = fasonTipleri.find((f) => f.id === fasonId)
      if (!fason) return
      const secili = gridRef.current?.api?.getSelectedRows() as KumasPlanlamaSatir[] | undefined
      if (!secili || secili.length === 0) {
        message.warning('Önce satır seçin (çoklu seçim için Ctrl+click)')
        return
      }
      // Fason Talimatı (202): fiş alt tipi seçilen fason tipiyle (readonly) gelir.
      onFasonTalimat?.(fasonId, satirlariKalemeCevir(secili))
      return
    }
  }

  return (
    <>
    <Dropdown
      menu={{ items: contextMenuItems, onClick: handleMenuClick }}
      trigger={['contextMenu']}
    >
      <div className="!p-3 !flex !flex-col !h-full">
        <div className="!flex !items-center !justify-between !mb-3">
          <div className="!text-[10px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider">
            İplik Planlama
          </div>
          <div className="!flex !items-center !gap-1.5">
            <Input
              size="small"
              placeholder="Sipariş / Model / Müşteri / Malzeme ara..."
              allowClear
              prefix={<SearchOutlined style={{ fontSize: 12, color: '#9ca3af' }} />}
              value={arama}
              onChange={(e) => setArama(e.target.value)}
              className="!w-64 !text-[12px]"
            />
            <button
              type="button"
              onClick={load}
              className="!text-[12px] !h-7 !px-2 !border !border-gray-300 !rounded !bg-white hover:!bg-gray-50 !flex !items-center !gap-1"
            >
              <ReloadOutlined /> Yenile
            </button>
          </div>
        </div>

        {bayatSatirlar.length > 0 && (
          <div className="!mb-2 !flex !items-center !gap-2 !rounded-sm !border !border-[#fcd34d] !bg-[#fffbeb] !px-3 !py-1.5 !flex-shrink-0">
            <WarningOutlined style={{ color: '#d97706' }} />
            <span className="!text-[12px] !text-[#92400e]">
              <span className="!font-semibold">{bayatSatirlar.length} satırın</span> tedarik hesabı
              güncel değil — {bayatSiparisSayisi} siparişte bilgiler değiştirilmiş. Turuncu
              işaretli satırlarla satın alma yapmayın.
            </span>
            <Button
              size="small"
              type="primary"
              loading={guncelleniyor}
              onClick={bayatlariGuncelle}
              className="!ml-auto !h-6 !text-[12px] !font-semibold !rounded-sm"
              style={{ backgroundColor: '#f57c00' }}
            >
              Yeniden Hesapla
            </Button>
          </div>
        )}

        <div className="!flex-1 !min-h-0" style={{ minHeight: 300 }}>
          <div className="!bg-white !rounded-sm !h-full !flex !flex-col">
            <div className="!flex-1 !min-h-0" style={{ minHeight: 250 }}>
              <DataGrid
                ref={gridRef}
                rowData={filtrelenmis}
                columnDefs={columns}
                domLayout="normal"
                storageKey="iplik-planlama"
                exportFileName="iplik-planlama"
                enableRowSelection
                getRowClass={(p) => (p.data?.guncelMi === false ? 'bayat-satir' : '')}
                onCellContextMenu={(e: CellContextMenuEvent<KumasPlanlamaSatir>) => {
                  e.node?.setSelected(true)
                }}
              />
            </div>
            <div className="!border-t !border-gray-200 !px-3 !py-2 !flex !items-center !justify-between !bg-[#fafafa] !flex-shrink-0">
              <span className="!text-[11px] !text-[#9ca3af]">
                Toplam {satirlar.length} kayıt{sorguMetni}
              </span>
              <span className="!text-[11px] !text-[#9ca3af] !tabular-nums">
                Görüntülenen: {filtrelenmis.length}
              </span>
            </div>
          </div>
        </div>
      </div>
      </Dropdown>

      <Modal
        open={!!hareketSatir}
        onCancel={() => { setHareketSatir(null); setHareketContextMenu(null) }}
        footer={null}
        width="100vw"
        style={{ top: 0, maxWidth: '100vw', paddingBottom: 0 }}
        styles={{ body: { height: 'calc(100vh - 70px)', overflowY: 'auto' } }}
        title={
          hareketSatir
            ? `Hareket Detayları - ${hareketSatir.siparisNo} / ${hareketSatir.malzemeKod}`
            : 'Hareket Detayları'
        }
        afterClose={() => setHareketContextMenu(null)}
      >
        <div>
          <Table<KumasHareketSatiri>
            size="small"
            columns={hareketColumns}
            dataSource={hareketler}
            loading={hareketLoading}
            rowKey={(r) => r.kalemId}
            pagination={{ pageSize: 25, size: 'small', showSizeChanger: false }}
            locale={{ emptyText: 'Hareket bulunamadı' }}
            onRow={(record) => ({
              onContextMenu: (e) => {
                e.preventDefault()
                setHareketContextMenu({ x: e.clientX, y: e.clientY, satir: record })
              },
            })}
          />
          {hareketContextMenu && (
            <div
              className="fixed z-50 bg-white border border-gray-200 rounded shadow-lg py-1"
              style={{ left: hareketContextMenu.x, top: hareketContextMenu.y }}
            >
              <div
                className="px-4 py-1.5 text-[12px] hover:bg-blue-50 cursor-pointer"
                onClick={() => {
                  onIrsaliyeAc?.({
                    id: hareketContextMenu.satir.irsaliyeId,
                    irsaliyeTipi: hareketContextMenu.satir.fisTipi,
                    irsaliyeNo: hareketContextMenu.satir.fisNo,
                  })
                  setHareketSatir(null)
                  setHareketContextMenu(null)
                }}
              >
                Detaya Git
              </div>
            </div>
          )}
        </div>
      </Modal>
    </>
  )
}
