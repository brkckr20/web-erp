export interface SubItem {
  key: string
  label: string
  isFavorite?: boolean
  isForm?: boolean
}

export interface Category {
  title: string
  items: SubItem[]
}

export interface Module {
  key: string
  label: string
  icon: string
  categories: Category[]
}

/** Planlamadan açılan üretime çıkış fişine taşınan kalem (yalnız gerekli alanlar). */
export interface StokFisiBaslangicKalem {
  malzemeKod: string
  malzemeAd: string
  barkod?: string
  partiNo?: string
  varyant1RenkId?: number | null
  varyant1RenkKod?: string
  varyant1RenkAd?: string
  bedenId?: number | null
  bedenKod?: string | null
  brutKg?: number
  kg?: number
  brutMt?: number
  mt?: number
  adet?: number
  hesapBirimi?: string
  aciklama?: string
}

export interface Tab {
  key: string
  label: string
  moduleKey: string
  isForm?: boolean
  closable?: boolean
  irsaliyeTipi?: string
  faturaTipi?: string
  ekranAdi?: string
  baslangicIrsaliyeIds?: number[]
  baslangicKaynakFaturaId?: number
  baslangicStokKalemleri?: StokFisiBaslangicKalem[]
  baslangicIrsaliyeKalemleri?: any[]
  depoKod?: string | null
  hesapKodu?: string
  initialData?: any
}

export const modules: Module[] = [
  {
    key: 'stok',
    label: 'Malzeme Yönetimi',
    icon: '📦',
    categories: [
      {
        title: 'Tanımlamalar',
        items: [
          { key: 'kumas-kartlari', label: 'Kumaş Kartları', isForm: true },
          { key: 'iplik-kartlari', label: 'İplik Kartları', isForm: true },
          { key: 'aksesuar-kartlari', label: 'Aksesuar Kartları', isForm: true },
          { key: 'aksesuar-tipi-kartlari', label: 'Aksesuar Tipi Kartları', isForm: true },
          { key: 'malzeme-kartlari', label: 'Malzeme Kartları', isForm: true },
          { key: 'mamul-kartlari', label: 'Mamül Kartları', isForm: true },
          { key: 'proses-tanimlari', label: 'Proses Tanımları', isForm: true },
          { key: 'depo-tanimlari', label: 'Depo Tanımları', isForm: true },
          { key: 'raf-tanimlari', label: 'Raf Tanımları', isForm: true },
          { key: 'makina-kartlari', label: 'Makina Kartları', isForm: true },
          { key: 'hata-tanimlari', label: 'Hata Tanımları', isForm: true },
          { key: 'nakliyeci-tanimlari', label: 'Nakliyeci Tanımları', isForm: true },
          { key: 'numarator-tanimlari', label: 'Numaratör Tanımları', isForm: true },
        ],
      },
      {
        title: 'Stok İşlemleri',
        items: [
          { key: 'kalite-kontrol-giris', label: 'Kalite Kontrol Girişleri', isForm: true },
          { key: 'stok-hareket-fisleri', label: 'Malzeme Yönetim Fişleri', isForm: true },
          { key: 'e-irsaliye-listesi', label: 'e-İrsaliye Listesi' },
        ],
      },
      {
        title: 'Raporlar',
        items: [
          { key: 'depo-bazli-stok', label: 'Depo Bazlı Stok' },
          { key: 'depo-stok-detay', label: 'Depo Stok Detayı' },
          { key: 'barkod-stok-raporu', label: 'Barkod Stok Raporu' },
          { key: 'barkod-ekstresi', label: 'Barkod Ekstresi' },
        ],
      },
    ],
  },
  {
    key: 'siparis',
    label: 'Sipariş Yönetimi',
    icon: '📋',
    categories: [
      {
        title: 'Tanımlamalar',
        items: [
          { key: 'model-kartlari', label: 'Model Kartları', isForm: true },
          { key: 'renk-kartlari', label: 'Renk Kartları', isForm: true },
          { key: 'boyahane-renk-kartlari', label: 'Boyahane Renk Kartları', isForm: true },
          { key: 'baski-desen-kartlari', label: 'Desen Kartları', isForm: true },
          { key: 'marka-kartlari', label: 'Marka Kartları', isForm: true },
          { key: 'grup-kartlari', label: 'Grup Kartları', isForm: true },
          { key: 'maliyet-grup-kartlari', label: 'Maliyet Grup Kartları', isForm: true },
          { key: 'beden-tanimlari', label: 'Beden Tanımları', isForm: true },
          { key: 'gtip-tanimlari', label: 'GTİP Tanımları', isForm: true },
          { key: 'islem-kartlari', label: 'İşlem Kartları', isForm: true },
          { key: 'rota-tanimlari', label: 'Rota Tanımları', isForm: true },
          { key: 'susleme-kartlari', label: 'Süsleme Kartları', isForm: true },
        ],
      },
      {
        title: 'Hareketler',
        items: [
          { key: 'siparis-girisi', label: 'Sipariş Girişi', isForm: true },
          { key: 'model-maliyet-calismalari', label: 'Model Maliyet Çalışmaları', isForm: true },
          { key: 'fason-hareket', label: 'Fason Hareket Fişleri', isForm: true },
        ],
      },
      {
        title: 'Tedarik İşlemleri',
        items: [
          { key: 'kumas-tedarik', label: 'Kumaş Tedarik' },
          { key: 'iplik-tedarik', label: 'İplik Tedarik' },
          { key: 'aksesuar-tedarik', label: 'Aksesuar Tedarik' },
        ],
      },
      {
        title: 'Planlama',
        items: [
          { key: 'kumas-planlama', label: 'Kumaş Planlama' },
          { key: 'iplik-planlama', label: 'İplik Planlama' },
          { key: 'aksesuar-planlama', label: 'Aksesuar Planlama' },
        ],
      },
      {
        title: 'Kesim & Üretim İşlemleri',
        items: [
          { key: 'kesim-emri', label: 'Kesim Kartı', isForm: true },
          { key: 'iade-talepleri', label: 'İade Talepleri' },
          { key: 'uretim-hareket', label: 'Üretim Hareket Fişleri', isForm: true },
        ],
      },
      {
        title: 'Raporlar',
        items: [
          { key: 'kumas-tedarik-raporu', label: 'Kumaş Tedarik Raporu' },
          { key: 'barkod-raporu', label: 'Barkod Raporu' },
        ],
      },
    ],
  },
  {
    key: 'uretim',
    label: 'Üretim / Planlama',
    icon: '⚙️',
    categories: [
      {
        title: 'Planlama',
        items: [
          { key: 'is-emri-tanimlari', label: 'İş Emri Tanımları', isForm: true },
        ],
      },
    ],
  },
  {
    key: 'satinalma',
    label: 'Satın Alma',
    icon: '🛒',
    categories: [
      {
        title: 'Tanımlamalar',
        items: [
          { key: 'hizmet-kartlari', label: 'Alınan Hizmet Kartları', isForm: true },
        ],
      },
      {
        title: 'İşlemler',
        items: [
          { key: 'satinalma-siparis', label: 'Satın Alma Siparişi', isForm: true },
          { key: 'satinalma-fiyat-teklifleri', label: 'Satın Alma Fiyat Teklifleri' },
        ],
      },
      {
        title: 'İrsaliyeler',
        items: [
          { key: 'satinalma-kumas-irsaliyeleri', label: 'Kumaş İrsaliyeleri', isForm: true },
          { key: 'satinalma-iplik-irsaliyeleri', label: 'İplik İrsaliyeleri', isForm: true },
          { key: 'satinalma-aksesuar-irsaliyeleri', label: 'Aksesuar İrsaliyeleri', isForm: true },
          { key: 'satinalma-irsaliyeleri', label: 'Satın Alma İrsaliyeleri', isForm: true },
        ],
      },
      {
        title: 'Faturalar',
        items: [
          { key: 'satinalma-kumas-faturalari', label: 'Kumaş Faturaları', isForm: true },
          { key: 'satinalma-iplik-faturalari', label: 'İplik Faturaları', isForm: true },
          { key: 'satinalma-aksesuar-faturalari', label: 'Aksesuar Faturaları', isForm: true },
          { key: 'satinalma-faturalari', label: 'Satın Alma Faturaları', isForm: true },
        ],
      },
    ],
  },
  {
    key: 'satis',
    label: 'Satış / Dağıtım',
    icon: '🚚',
    categories: [
      {
        title: 'Tanımlamalar',
        items: [
          { key: 'cari-hesap-karti', label: 'Cari Hesap Kartı', isForm: true },
          { key: 'verilen-hizmet-kartlari', label: 'Verilen Hizmet Kartları', isForm: true },
        ],
      },
      {
        title: 'İrsaliyeler',
        items: [
          { key: 'kumas-irsaliyeleri', label: 'Kumaş İrsaliyeleri', isForm: true },
          { key: 'iplik-irsaliyeleri', label: 'İplik İrsaliyeleri', isForm: true },
          { key: 'aksesuar-irsaliyeleri', label: 'Aksesuar İrsaliyeleri', isForm: true },
          { key: 'satis-irsaliyeleri', label: 'Satış İrsaliyeleri', isForm: true },
        ],
      },
      {
        title: 'Faturalar',
        items: [
          { key: 'satis-kumas-faturalari', label: 'Kumaş Faturaları', isForm: true },
          { key: 'satis-iplik-faturalari', label: 'İplik Faturaları', isForm: true },
          { key: 'satis-aksesuar-faturalari', label: 'Aksesuar Faturaları', isForm: true },
          { key: 'satis-faturalari', label: 'Satış Faturaları', isForm: true },
        ],
      },
    ],
  },
  {
    key: 'pos',
    label: 'POS',
    icon: '🧾',
    categories: [
      {
        title: 'Satış',
        items: [
          { key: 'pos-satis', label: 'POS Satış', isForm: true },
        ],
      },
      {
        title: 'Tanımlamalar',
        items: [
          { key: 'pos-terminaller', label: 'POS Terminalleri', isForm: true },
          { key: 'pos-kampanyalar', label: 'Kampanya Tanımları', isForm: true },
        ],
      },
    ],
  },
  {
    key: 'muhasebe',
    label: 'Muhasebe / Finans',
    icon: '💰',
    categories: [
      {
        title: 'Tanımlamalar',
        items: [
          { key: 'kasa-hesaplari', label: 'Kasa Hesapları', isForm: true },
          { key: 'banka-hesaplari', label: 'Banka Hesapları', isForm: true },
          { key: 'doviz-tanimlari', label: 'Döviz Tanımları', isForm: true },
          { key: 'odeme-planlari', label: 'Ödeme Planları', isForm: true },
          { key: 'odeme-sekilleri', label: 'Ödeme Şekilleri', isForm: true },
          { key: 'masraf-yerleri', label: 'Masraf Yerleri', isForm: true },
          { key: 'hesap-plani', label: 'Hesap Planı', isForm: true },
          { key: 'muhasebe-entegrasyon-tanimlari', label: 'Muhasebe Entegrasyon Tanımları', isForm: true },
        ],
      },
      {
        title: 'Hareketler',
        items: [
          { key: 'cari-hesap-fisleri', label: 'Cari Hesap Fişleri', isForm: true },
          { key: 'banka-fisleri', label: 'Banka Fişleri', isForm: true },
          { key: 'muhasebe-fisleri', label: 'Muhasebe Fişleri', isForm: true },
        ],
      },
      {
        title: 'Raporlar',
        items: [
          { key: 'yevmiye-defteri', label: 'Yevmiye Defteri' },
          { key: 'mizan', label: 'Mizan' },
          { key: 'muavin-defteri', label: 'Muavin Defteri' },
          { key: 'gunluk-kasa', label: 'Günlük Kasa Raporu' },
          { key: 'cari-hesap-ekstresi', label: 'Cari Hesap Ekstresi' },
        ],
      },
      {
        title: 'İşlemler',
        items: [
          { key: 'doviz-kurlari', label: 'Döviz Kurları' },
        ],
      },
    ],
  },
  {
    key: 'hizmet-talep',
    label: 'Hizmet Talep',
    icon: '📋',
    categories: [
      {
        title: 'İşlemler',
        items: [
          { key: 'hizmet-talepleri', label: 'Hizmet Talepleri' },
        ],
      },
    ],
  },
  {
    key: 'ayarlar',
    label: 'Ayarlar',
    icon: '⚙️',
    categories: [
      {
        title: 'Tanımlar',
        items: [
          { key: 'ulke-tanimlari', label: 'Ülke Tanımları' },
          { key: 'il-tanimlari', label: 'İl Tanımları' },
          { key: 'ilce-tanimlari', label: 'İlçe Tanımları' },
        ],
      },
      {
        title: 'Sistem',
        items: [
          { key: 'kullanici-tanimlari', label: 'Kullanıcı Tanımları', isForm: true },
          { key: 'rol-yonetimi', label: 'Rol Yönetimi' },
          { key: 'sirket-tanimlari', label: 'Şirket Tanımları', isForm: true },
          { key: 'log-takibi', label: 'Log Takibi' },
          { key: 'ekran-dokumani', label: 'Ekran Dokümanı' },
          { key: 'logo-yonetimi', label: 'Logo Yönetimi' },
          { key: 'rapor-tasarimi', label: 'Rapor Tasarımı' },
        ],
      },
      {
        title: 'Transferler',
        items: [
          { key: 'renk-karti-transferi', label: 'Renk Kartı Transferi' },
          { key: 'susleme-karti-transferi', label: 'Nakış Kartı Transferi' },
          { key: 'baski-desen-karti-transferi', label: 'Baskı Desen Kartı Transferi' },
          { key: 'cari-hesap-transferi', label: 'Cari Hesap Kartı Transferi' },
          { key: 'muhasebe-hesap-transferi', label: 'Muhasebe Hesap Kartı Transferi' },
        ],
      },
      {
        title: 'Parametreler',
        items: [
          { key: 'malzeme-yonetim-parametreleri', label: 'Malzeme Yönetim Parametreleri', isForm: true },
          { key: 'siparis-parametreleri', label: 'Sipariş Parametreleri', isForm: true },
          { key: 'program-parametreleri', label: 'Program Parametreleri', isForm: true },
          { key: 'muhasebe-parametreleri', label: 'Muhasebe Parametreleri', isForm: true },
        ],
      },
    ],
  },
]
