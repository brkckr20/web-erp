// Ekran dokümanı: menüdeki her modül/ekranın ne iş yaptığını açıklar.
// Anahtar formatı: "<modulKey>/<ekranKey>" (web/src/data/modules.ts ile aynı).
// Yeni ekran açılınca buraya da açıklama eklenir; Ayarlar > Ekran Dokümanı buradan okur.
// GitHub'a push etmeden önce güncellenir (RULES.md).

export interface AlanBilgisi {
  ad: string
  anahtar?: string
  tip?: 'input' | 'select' | 'date' | 'number' | 'checkbox' | 'grid-kolonu' | 'diger'
  neYapar: string
  neredeKullanilir?: string
  zorunlu?: boolean
}

export interface ButonBilgisi {
  ad: string
  konum: 'toolbar' | 'form' | 'grid' | 'modal' | 'sag-tik'
  neYapar: string
  hangiDurumda?: string
}

export interface EkranBilgisi {
  aciklama: string
  detay?: string
  alanlar?: AlanBilgisi[]
  butonlar?: ButonBilgisi[]
}

export const MODUL_ACIKLAMALARI: Record<string, string> = {
  stok: 'Malzeme, mamul, depo, makine ve stok hareketlerinin yönetimi.',
  siparis: 'Model, renk, beden tanımları; sipariş girişi, maliyet, tedarik, planlama, kesim ve üretim hareketleri.',
  uretim: 'Üretim planlama ve iş emri yönetimi.',
  satinalma: 'Satın alma siparişi, fiyat teklifi, alım irsaliye ve faturaları.',
  satis: 'Cari hesap, satış irsaliye ve faturaları.',
  pos: 'Perakende satış noktası: POS satış, terminal ve kampanya tanımları.',
  muhasebe: 'Kasa/banka, cari hesap, muhasebe fişleri ve finansal raporlar.',
  'hizmet-talep': 'Alınan/verilen hizmet taleplerinin takibi.',
  ayarlar: 'Kullanıcı, rol, şirket, log, transfer ve program parametreleri.',
}

const TEMEL_BILGILER: Record<string, EkranBilgisi> = {
  'stok/kumas-kartlari': { aciklama: 'Kumaş malzeme kartları; kumaş grup, özellik, beden ve fiyat bilgileri.', detay: 'Özellik kodlama girişinde aynı ad engellenir; liste en yeni kayıt önce gelir ve başlıktan sıralanabilir. Kumaş adı seçilen özelliklerden sırayla üretilir (numaratör adı, tür, gr/m2, ebat, en, boy, ipliği boyalı, organik); maliyet grubu ve hesap birimi isimde yer almaz. Kartta “Tedarik Hesaplama Birimi” seçilir; boşsa sırasıyla malzeme hesap birimi, kumaş grubu hesap birimi, miktar bölenine göre ADET/MT varsayılanı kullanılır.' },
  'stok/iplik-kartlari': { aciklama: 'İplik malzeme kartları; özellik ve tedarik bilgileri.', detay: 'Özellik kodlama girişinde aynı ad engellenir; liste en yeni kayıt önce gelir ve başlıktan sıralanabilir. İplik Kartı Genel sekmesindeki İplik No, İplik Cinsi, Organik, İplik Kompozisyon ve Maliyet Grubu alanları alt alta sıralanır. Listede sağ tık menüsünde Yeni ve Düzenle bulunur.' },
  'stok/aksesuar-kartlari': { aciklama: 'Aksesuar malzeme kartları.', detay: 'Özellik kodlama girişinde aynı ad engellenir; liste en yeni kayıt önce gelir ve başlıktan sıralanabilir. Aksesuar adı tip adı + tipin alan sırasına göre üretilir (ör. Çıt Çıt: cinsi, renk, ebat, üretici kodu, özellikler, marka); hesap birimi ve maliyet grubu isimde yer almaz. Yeni açılan tüm aksesuar kartlarında Maliyet Grubu varsayılan olarak 02 - Aksesuar Maliyeti seçili gelir; mevcut kayıtlarda kayıtlı değer korunur. Aynı tipte ve tipin kullandığı özellik alanları birebir aynı olan aksesuar kaydedilemez (hem kartta hem sunucuda kontrol edilir; “Aynı özelliklere sahip aksesuar zaten kayıtlı” uyarısı verilir). “Beden Bazlı Takip” açık olan aksesuarlarda tedarik ihtiyacı malzeme + beden üzerinden hesaplanır.' },
  'stok/aksesuar-tipi-kartlari': { aciklama: 'Aksesuar tiplerinin tanımlandığı ekran.' },
  'stok/malzeme-kartlari': { aciklama: 'Genel malzeme kartları; birim, beden ve özellik kodlaması.' },
  'stok/mamul-kartlari': { aciklama: 'Mamul kartları ve renk/beden varyantları (barkod üretimi dahil).' },
  'stok/proses-tanimlari': { aciklama: 'Üretim proses/işlem tanımları.' },
  'stok/depo-tanimlari': { aciklama: 'Depo kartları; çok depo, sanal/antrepo/showroom gibi depo tipleri.', detay: 'Adres bölümündeki Şehir ve İlçe alanları Ayarlar → İl Tanımları / İlçe Tanımları listelerinden seçilir; şehir listesi seçilen ülkeye göre filtrelenir (ülke boşsa yalnızca Türkiye listelenir), ülke değişince uyumsuz şehir/ilçe seçimi temizlenir; şehir seçilmeden ilçe seçilemez.' },
  'stok/raf-tanimlari': { aciklama: 'Depo raf tanımları; kat, raf tipi ve kapasite.' },
  'stok/makina-kartlari': { aciklama: 'Makine envanteri; kapasite, bakım periyodu ve lokasyon.' },
  'stok/hata-tanimlari': { aciklama: 'Kalite kontrol hata kodları ve tanımları.' },
  'stok/nakliyeci-tanimlari': { aciklama: 'Nakliyeci/şoför tanımları ve araç plakaları.' },
  'stok/numarator-tanimlari': { aciklama: 'Belge numaratörleri; seri ve numara üretimi.' },
  'stok/kalite-kontrol-giris': { aciklama: 'Fasondan gelen malların kalite kontrol fişleri; top/barkod, hata ve fire kaydı.', detay: '11-Fasondan Giriş kalemleri top top kontrol edilir; hatalı miktar ve fire kaydedilir, sağlam toplar stoka aktarılır. Kalemde iş emri miktarı (adet) tutulur ve iş emrine taşınır. Stok kontrolü hem irsaliye satırındaki takip no’yu hem de 10/134 tek satır + alt tablo barkodlarını okur; stokta olan top tekrar stoğa alınamaz.' },
  'stok/stok-hareket-fisleri': { aciklama: 'Malzeme yönetim fişleri; tüm stok hareket tipleri (giriş, çıkış, transfer, fason, sayım).', detay: 'İrsaliye tipi seçilir (1, 11, 134, 135, 16 gibi). Kalemlerde brüt/net kg-mt ve adet tutulur; fason çıkış/giriş zinciri kaynak kalemle izlenir. 10-Üretim fişinde "Kalite Kontrol Girişleri" ile KK’dan aktarılan barkodlar malzeme + KK fişi + iş emri bazında tek satırda toplanır; detaylar alt tabloda (KK Fiş No / İş Emri No) tutulur. Eski çok satırlı 10 kayıtları gruplu gösterilir, kaydetmede eski satır düzeni korunur. 134’te “Ham Barkoddan Seç” uygun barkod bulamazsa satır miktarları sıfırlanmaz; yalnızca uyarı verilir. Kalemlerde Beden kolonu gösterilir ve kaydetmede beden bilgisi taşınır.' },
  'stok/e-irsaliye-listesi': { aciklama: 'e-İrsaliye durumları, ETTN numaraları, gönderim logları ve tasarım seçimi.' },
  'stok/depo-bazli-stok': { aciklama: 'Depo bazında stok özeti.', detay: 'Stok bakiyesi net kg, mt ve adet üzerinden ayrı ayrı hesaplanır; herhangi biri pozitif olan satırlar listelenir.' },
  'stok/depo-stok-detay': { aciklama: 'Depo ve malzeme bazında stok detayı.' },
  'stok/barkod-stok-raporu': { aciklama: 'Barkod bazında stok miktarları.', detay: 'Depo, malzeme, varyant rengi, boyahane renk kodu/adı, parti ve barkod kırılımında kalan kg/mt/adet gösterilir. Stok mt, kg veya adet üzerinden pozitif olabilir. Sağ tık ile barkod ekstresi açılır; seçili barkodlar Malzeme Yönetimi veya Satış/Dağıtım fişlerine aktarılır. 134’e aktarımda aynı depo + malzeme + renk + parti + birim barkodları tek satır + alt tablo olarak kümüle edilir; boyahane renk bilgisi de taşınır.' },
  'stok/barkod-ekstresi': { aciklama: 'Tek bir barkodun hareket ekstresi.' },

  'siparis/model-kartlari': { aciklama: 'Ürün modeli tanımları; model kumaş grupları, beden kırılımı ve reçete (kumaş/iplik/aksesuar) girişi.', detay: 'Model kartından oluşturulan malzemenin hesap birimi varsayılan olarak Adet gelir (kayıt boş bırakılırsa API tarafından `adet` olarak tamamlanır). Genel sekmesinden sonraki “Açıklama” sekmesinde zengin metin (kalın, italik, altı çizili, üstü çizili, listeler) olarak model açıklaması girilir; `malzeme.aciklama` alanında NVarChar(MAX) saklanır. Reçete satırlarında çoklu renk seçimi kumaş, iplik ve aksesuar tiplerinde yapılabilir; seçilen renkler model reçetesine kaydedilir. Kullanım Yeri alanı da çoklu seçimdir (ör. kumaş kesimde kullanılıp dikime gönderilebilir) ve her üç gridde tutulur. Nakış sekmesinde Süsleme Kartları’ndan seçim + renk seçimi yapılır; bir ürüne birden fazla nakış satırı eklenebilir. Aksesuar sekmesindeki reçete satırlarında serbest metin “Malzeme Özellik” alanı bulunur; yalnız bilgi/rapor amaçlıdır, Excel çıktısına kolon olarak yansır. Reçete Detayı sekmesinden sonra “Model Renkleri” sekmesi bulunur; alt sekmelerde her kumaş grubu için renk/desen seçimi (Renkler), beden bazlı barkod (Barkod), beden bazlı açıklama (Açıklamalar) ve 10 değerlik sticker şablonu (Sticker; hücreye çift tıklanır) tanımlanır. Kaydet ile model renkleri sunucuya yazılır; model kaydedilmeden eklenen beden taslakları ilk kayıtta kalıcılaşır. Sticker değerleri yalnızca Model Renkleri → Sticker alt sekmesinden girilir; eski üst seviye “Sticker Detayları” sekmesi kaldırılmıştır. Genel sekmesindeki 3 görsel yuvasından dolu olanlara sağ tık menüsü (“Resmi Büyüt”) açılır; seçilince büyük modalda görsel gösterilir ve “İndir” butonuyla dosya indirilir.' },
  'siparis/renk-kartlari': { aciklama: 'Müşteri renk tanımları.' },
  'siparis/boyahane-renk-kartlari': { aciklama: 'Boyahane hedef renkleri.' },
  'siparis/baski-desen-kartlari': { aciklama: 'Baskı desen tanımları.' },
  'siparis/marka-kartlari': { aciklama: 'Marka tanımları.' },
  'siparis/grup-kartlari': { aciklama: 'Malzeme grubu tanımları.' },
  'siparis/maliyet-grup-kartlari': { aciklama: 'Maliyet grubu tanımları.' },
  'siparis/beden-tanimlari': { aciklama: 'Beden tanımları.' },
  'siparis/gtip-tanimlari': { aciklama: 'GTİP (gümrük tarife) tanımları.' },
  'siparis/islem-kartlari': { aciklama: 'İşlem/proses kartları.' },
  'siparis/rota-tanimlari': { aciklama: 'Üretim rotası ve operasyon sırası; operasyon birim fiyatları.', detay: 'Operasyonlar sekmesi, Kumaş Kartı Genel sekmesiyle aynı sekme stiline (gri pasif/beyaz aktif sekme, turuncu üst çizgi) sahiptir.' },
  'siparis/susleme-kartlari': { aciklama: 'Süsleme (nakış/baskı) kartları; model reçetesindeki nakış satırları buradan seçilir.', detay: 'Kod, ad, müşteri firma, 4mm vuruş, vuruş, hedef vuruş, birim fiyat, döviz, kesim fiyat, Aplika-1…10 ve açıklama tutulur. Reçetede yalnız süsleme seçilir; vuruş, fiyat ve aplika bilgileri raporlarda karttan çözülür. Vuruş sayıları tam sayıdır ve binlik ayraçla gösterilir.' },
  'siparis/siparis-girisi': { aciklama: 'Sipariş girişi; model, renk, beden, kumaş grubu ve sticker.', detay: 'Sipariş → kalem → renk → beden kırılımıyla miktar ve fiyat girilir; her beden için barkod/sticker üretilir. Sipariş Formu şablonunda her modelin renk/beden matrisinin altında o modele ait Kumaş İhtiyacı ve Aksesuar İhtiyacı tabloları (tedarik_ihtiyac) basılır; hesap güncel değilse satırda Guncel Degil notu görünür. Alt sekmelerdeki gridler kalan yüksekliğe sığar (yatay kaydırma çubuğu görünür kalır); Genel/Detay içeriği kısa ekranlarda kendi içinde dikey kaydırılır. Renk/Beden Detayları alt sekmelerindeki dinamik beden kolon başlıkları farklı renkle (`#FFF4E0` zemin, `#9A5B00` metin) gösterilir. Sipariş kartında genel sağ tık menüsünde “Model Kartı” yer almaz; “Model Kartı” yalnızca Model Bilgileri gridindeki bir modele sağ tıklandığında Tedarik İşlemleri ve Onaylama İşlemleri ile aynı tek menüde yer alır. Renk / Beden Detayları gridinde sağ tık menüsünde “Model Renkleri”nin yanında “Tedarik İşlemleri” (Kumaş/İplik/Aksesuar Tedarik) ve “Onaylama İşlemleri” de yer alır; sipariş henüz kaydedilmemişse bu seçenekler uyarı vermez, sistem önce siparişi otomatik kaydeder ve ardından tedarik ekranını açar veya sipariş durumunu günceller. “Model Renkleri” yalnızca Renk / Beden Detayları gridinde sağ tık menüsünde çıkar ve seçili modelin tanımlı renk satırları (renk/desen, beden barkod/açıklama/sticker) siparişe kopya olarak eklenir; kullanıcı yalnız adet ve fiyat girer, modeldeki sonraki değişiklikler mevcut siparişi etkilemez. Sticker modalındaki “Modelden Aktar”, seçili sipariş renk satırıyla eşleşen model renginin beden sticker değerlerini model renklerinden aktarır. Sipariş Formu Tüm Detaylar raporunda başlık altında Set Grupları (set grubu, renkler, set adedi, set içi miktar; uyumsuzlukta en küçük adet ve “(uyumsuz)” notu) tablosu, renk/beden matrisinin ilk sütununda [KOD] set rozeti ve Renk Beden Barkod Detayları tablosunda Set Grubu kolonu gösterilir. Model Bilgileri gridindeki Açıklama alanına model kartından gelen zengin metin (HTML) düz metne çevrilerek aktarılır; `&lt;b&gt;` gibi etiketler görünmez.' },
  'siparis/model-maliyet-calismalari': { aciklama: 'Model maliyet çalışmaları; hammadde, işçilik ve genel gider ile planlanan maliyet.', detay: 'İşçilik bölümündeki “Nakışları Getir”, model reçetesindeki nakışları renk bazında toplar, renk başına ortalamayı hesaplar ve onayla işçilik satırına ekler. Süsleme fiyatları Süsleme Kartları’ndan gelir. Listede sağ tık menüsü: Yeni, Düzenle, Sil, Yenile.' },
  'siparis/fason-hareket': { aciklama: 'Fason hareket fişleri; talimat, çıkış ve giriş zinciri.', detay: '202 fason talimatı → 134 fasona çıkış → 11 fasondan giriş akışı; gelen/giden/kalan bakiye bu zincirden hesaplanır. 134 çıkışında seçilen çoklu ham barkod/toplar tek satırın altında (`irsaliye_kalem_barkod`) tutulur; 11 girişine miktar/top toplamı aktarılır ve yeni KK barkodlarıyla devam edilir. 202-Fason Talimatı form/rapor şablonları bu ekran adı altında listelenir.' },
  'siparis/kumas-tedarik': { aciklama: 'Kumaş tedarik ihtiyaç ve karşılama ekranı.', detay: 'Hesapla düğmesi sabit alt çubukta durur; başlık ve grid içeriği kalan alanda dikey kaydırılır, küçük ekranlarda düğme görünür kalır.' },
  'siparis/iplik-tedarik': { aciklama: 'İplik tedarik ihtiyaç ve karşılama ekranı.', detay: 'Hesapla düğmesi sabit alt çubukta durur; başlık ve grid içeriği kalan alanda dikey kaydırılır, küçük ekranlarda düğme görünür kalır.' },
  'siparis/aksesuar-tedarik': { aciklama: 'Aksesuar tedarik ihtiyaç ve karşılama ekranı.', detay: 'Hesapla düğmesi sabit alt çubukta durur; başlık ve grid içeriği kalan alanda dikey kaydırılır, küçük ekranlarda düğme görünür kalır.' },
  'siparis/kumas-planlama': { aciklama: 'Kumaş tedarik planlama.', detay: 'Hareket Detayları ve Tahsis Kaynakları tablolarında Fiş Tipi yanında Fiş Alt Tipi (fason tipi) gösterilir; kaynak fişler sipariş/renk filtresiyle listelenir.' },
  'siparis/iplik-planlama': { aciklama: 'İplik tedarik planlama.' },
  'siparis/aksesuar-planlama': { aciklama: 'Aksesuar tedarik planlama.', detay: 'Free Stok ve Tahsisli renk bazlı hesaplanır: satırın rengi + renksiz (NULL) ortak stok havuzu; diğer renklerin stoğu sayılmaz. Beden bazlı takipte satırlar malzeme + beden kırılımlı gelir; gridde Beden kolonu gösterilir ve beden bilgisi irsaliye/stok fişi kalemlerine taşınır.' },
  'siparis/kesim-emri': { aciklama: 'Kesim kartı; pastal, beden planı, kumaş tüketimi ve fire.', detay: 'Sipariş renk/beden planından kesim yapılır; kumaş tüketimi ve fire oranı hesaplanır, kesim sonucu üretime aktarılır.' },
  'siparis/iade-talepleri': { aciklama: 'İade talepleri ve onay durumları.' },
  'siparis/uretim-hareket': { aciklama: 'Üretim hareket fişleri; rota operasyonlarına göre giden/gelen adet.', detay: 'Her operasyon için giden/gelen miktar, kalite ve birim fiyat kaydedilir; hizmet sevki irsaliye kalemine bağlanır. Hareket listesi tarih aralığına göre filtrelenebilir ve kolon başlıkları sürüklenerek genişletilebilir.' },
  'siparis/kumas-tedarik-raporu': { aciklama: 'Kumaş tedarik durum raporu.' },
  'siparis/barkod-raporu': {
    aciklama: 'Sipariş bazlı renk-beden barkod, sticker ve adet listesi.',
    detay:
      'Satır = sipariş renk-beden (miktar > 0). Kolonlar: Sipariş No, Model Adı, Sticker-1…10 (yalnız sipariş sticker değeri), Renk Beden Açıklama, Varyant-1 Kod/Ad (sipariş girişindeki ilk dolu kumaş grubu rengi; desen ise desen kod/adı), Beden, Renk Beden Barkod, Adet. Grid kolon filtreleri, kolon ayarları ve Excel aktarımı DataGrid üzerinden çalışır.',
  },

  'uretim/is-emri-tanimlari': { aciklama: 'İş emri tanımları; sipariş no, malzeme ve kg/mt/adet.' },

  'satinalma/hizmet-kartlari': { aciklama: 'Alınan hizmet kartları.' },
  'satinalma/satinalma-siparis': { aciklama: '201-Satın Alma Siparişi; onay akışı ve onaylı sil.' },
  'satinalma/satinalma-fiyat-teklifleri': { aciklama: 'Tedarikçi fiyat teklifleri.' },
  'satinalma/satinalma-kumas-irsaliyeleri': { aciklama: 'Kumaş alım irsaliyeleri.' },
  'satinalma/satinalma-iplik-irsaliyeleri': { aciklama: 'İplik alım irsaliyeleri.' },
  'satinalma/satinalma-aksesuar-irsaliyeleri': { aciklama: 'Aksesuar alım irsaliyeleri.' },
  'satinalma/satinalma-irsaliyeleri': { aciklama: 'Genel satın alma irsaliyeleri.', detay: 'Listede İrsaliye Tipi yanında Fiş Alt Tipi (fason tipi) kolonu gösterilir; fason dışı tiplerde alan boş (“-”) gelir. Faturadan otomatik oluşan irsaliyeler (`fatura_id` dolu) silinemez/değiştirilemez; denendiğinde fatura numarasını içeren uyarı gösterilir, işlem fatura kartından yapılır.' },
  'satinalma/satinalma-kumas-faturalari': { aciklama: 'Kumaş alım faturaları.' },
  'satinalma/satinalma-iplik-faturalari': { aciklama: 'İplik alım faturaları.' },
  'satinalma/satinalma-aksesuar-faturalari': { aciklama: 'Aksesuar alım faturaları.' },
  'satinalma/satinalma-faturalari': { aciklama: 'Genel satın alma faturaları.' },

  'satis/verilen-hizmet-kartlari': { aciklama: 'Verilen hizmet kartları; verilen kur farkı faturası kalemlerinde kullanılır.' },
  'satis/cari-hesap-karti': { aciklama: 'Cari hesap kartı; adres, iletişim, risk limiti ve ödeme planı.', detay: 'Adres satırlarındaki Şehir ve İlçe alanları Ayarlar → İl Tanımları / İlçe Tanımları listelerinden, Ülke alanı Ayarlar → Ülke Tanımları listesinden seçilir; şehir listesi seçilen ülkeye göre filtrelenir (ülke boşsa yalnızca Türkiye listelenir), ülke değişince uyumsuz şehir/ilçe seçimi temizlenir; şehir seçilmeden ilçe seçilemez.' },
  'satis/kumas-irsaliyeleri': { aciklama: 'Kumaş satış irsaliyeleri.' },
  'satis/iplik-irsaliyeleri': { aciklama: 'İplik satış irsaliyeleri.' },
  'satis/aksesuar-irsaliyeleri': { aciklama: 'Aksesuar satış irsaliyeleri.' },
  'satis/satis-irsaliyeleri': { aciklama: 'Satış irsaliyeleri; sevk bilgisi, nakliyeci ve e-İrsaliye.', detay: 'Irsaliye tipleri (120 toptan, 121 perakende, 134 fason çıkış vb.) aynı karttan yönetilir; e-İrsaliye üretimi ve XSLT tasarımı buradadır. Listede İrsaliye Tipi yanında Fiş Alt Tipi (fason tipi) kolonu gösterilir. Döviz Bilgileri bölümünde döviz cinsi ve kur girilir (TL ise kur temizlenir, dövizliyse kur zorunludur); kalem satırları kendi dövizinde hesaplanır, TL karşılığı Tutar, döviz karşılığı Döviz Tutarı kolonunda tutulur. Yeni eklenen satırın döviz cinsi başlıktaki döviz cinsinden gelir. Alt toplamlar tr-TR biçimindedir (1.234.567,89); dövizli irsaliyede sağda matrah/KDV/KDV dahil genel toplamın döviz karşılıkları gösterilir. e-İrsaliye XSLT’sinde Boyahane Renk No hücresi renk kodu + adı olarak basılır ve kalem tablosu başlıkları ortalanır. Otomatik kur, irsaliye tarihinden bir önceki günün satış kuru olarak doldurulur. e-İrsaliye XML’inde para birimi (DocumentCurrencyCode), kur (PricingExchangeRate) ve satır bazında LineExtensionAmount/BasePrice yer alır; tasarımlarda (burak-e-irsaliye, 140-default, 134-isletme-default) kalemlerde Birim Fiyat/Tutar kolonları ile dipte Toplam Tutar (döviz cinsiyle) ve Döviz Kuru basılır. Kalemlerde Beden kolonu gösterilir; beden bilgisi kalemle birlikte taşınır. Faturadan otomatik oluşan irsaliyeler (`fatura_id` dolu) bu ekrandan silinemez/değiştirilemez; denendiğinde fatura numarasını içeren uyarı gösterilir, işlem fatura kartından yapılır.' },
  'satis/satis-kumas-faturalari': { aciklama: 'Kumaş satış faturaları.' },
  'satis/satis-iplik-faturalari': { aciklama: 'İplik satış faturaları.' },
  'satis/satis-aksesuar-faturalari': { aciklama: 'Aksesuar satış faturaları.' },
  'satis/satis-faturalari': { aciklama: 'Genel satış faturaları.', detay: 'Dövizli faturada döviz cinsi ve kur girilir; kalem satırları kendi dövizinde hesaplanır, TL karşılığı Tutar, döviz karşılığı Döviz Tutarı kolonunda tutulur (TL faturada ikisi aynıdır). Yeni eklenen satırın döviz cinsi başlıktaki döviz cinsinden gelir. İrsaliyeden fatura oluşturulurken döviz bilgisi irsaliyeden devralınır. 127-Verilen Kur Farkı Faturası dövizli satış faturasından seçilerek kesilir; kaynak kur, yeni kur ve KDV kaynaktan alınır, tek hizmet satırı otomatik oluşur. Alınan kur farkı faturası 107 tipiyle satın alma faturalarında kesilir; entegrasyonda KUR_FARKI hesap tipi (yoksa 646/656) kullanılır. 120/121 faturalarda kart sekmelidir (Genel + e-Fatura); e-Fatura sekmesinde durum, belge no, ETTN ve XSLT gösterilir. Araç çubuğundaki Kur Farkı Faturası Oluştur ve e-Fatura düğmeleri kaldırılmıştır; e-Fatura işlemleri sağ tık e-Fatura İşlemleri menüsünden yapılır (oluştur/yeniden oluştur, görüntüle, gönder, belge no sıfırla, boşa düşür); tür şirket e-Fatura etiketine göre E_FATURA veya E_ARSIV olur, numara kullanıcının E_FATURA serisinden alınır. Alt toplamlar tr-TR biçimindedir (1.234.567,89); dövizli faturada sağda matrah/KDV/KDV dahil genel toplamın döviz karşılıkları gösterilir. IhracatFaturasi.xslt kalem tablosunda Mal/Hizmet hücresi satır açıklamasını, açıklama yoksa malzeme adını basar; satır notu varsa aynı hücrede ` | ` ile eklenir; ayrı Açıklama kolonu ve malzeme/model kodu gösterilmez. Otomatik kur, fatura tarihinden bir önceki günün satış kurudur; kur tarihi olarak bir önceki gün kaydedilir ve kur farkı faturalarında yeni kur da bu kurala göre hesaplanır. Fatura ve irsaliye kartlarındaki kur alanları her zaman 4 ondalık gösterir. IhracatFaturasi.xslt kalem tablosunda Kur kolonu basılır; Birim Fiyat/Matrah/KDV/Toplam başlıkları para birimini gösterir. Kalemlerde Beden kolonu gösterilir; beden bilgisi fatura kalemine taşınır."}' },

  'pos/pos-satis': { aciklama: 'POS satış ekranı; barkod okutma, sepet, iade, değişim ve iptal.', detay: 'Terminal/kasa bağlamı kullanıcıdan gelir; satış 121 irsaliyesi üretir. İade ve değişim kaynak satış kalemine bağlanır.' },
  'pos/pos-terminaller': { aciklama: 'POS terminali tanımları; bağlı depo ve kasa.' },
  'pos/pos-kampanyalar': { aciklama: 'POS kampanya tanımları.' },

  'muhasebe/kasa-hesaplari': { aciklama: 'Kasa hesabı tanımları.' },
  'muhasebe/banka-hesaplari': { aciklama: 'Banka hesabı tanımları.' },
  'muhasebe/doviz-tanimlari': { aciklama: 'Döviz cinsleri.' },
  'muhasebe/odeme-planlari': { aciklama: 'Ödeme planları ve taksit satırları.' },
  'muhasebe/odeme-sekilleri': { aciklama: 'Ödeme şekilleri ve muhasebe karşılıkları.' },
  'muhasebe/masraf-yerleri': { aciklama: 'Masraf yeri tanımları.' },
  'muhasebe/hesap-plani': { aciklama: 'Tek düzen hesap planı.' },
  'muhasebe/muhasebe-entegrasyon-tanimlari': { aciklama: 'Fatura/irsaliye tipine göre muhasebe hesap eşleştirmeleri.' },
  'muhasebe/cari-hesap-fisleri': { aciklama: 'Cari hesap fişleri; tahsilat, ödeme ve mahsup.' },
  'muhasebe/banka-fisleri': { aciklama: 'Banka fişleri; havale, EFT ve banka hareketleri.' },
  'muhasebe/muhasebe-fisleri': { aciklama: 'Mahsup fişleri; muhasebe kayıtları.' },
  'muhasebe/yevmiye-defteri': { aciklama: 'Yevmiye defteri raporu.' },
  'muhasebe/mizan': { aciklama: 'Mizan raporu; dönem borç/alacak bakiyeleri.' },
  'muhasebe/muavin-defteri': { aciklama: 'Hesap bazında muavin defteri.' },
  'muhasebe/gunluk-kasa': { aciklama: 'Günlük kasa raporu.' },
  'muhasebe/cari-hesap-ekstresi': { aciklama: 'Cari hesap ekstresi; hareket ve bakiye.' },
  'muhasebe/doviz-kurlari': { aciklama: 'Döviz kurları; tarihli kur girişi.' },

  'hizmet-talep/hizmet-talepleri': { aciklama: 'Hizmet talepleri; notlar ve dosya ekleri.' },

  'ayarlar/ulke-tanimlari': { aciklama: 'Ülke tanımları; ülke kodu, ülke adı, dili, telefon kodu ve AB üyeliği.', detay: 'Ülke kodu ve ülke adı benzersizdir; kod büyük harfe çevrilerek saklanır. Cari hesap adresi ve depo formlarındaki Ülke alanı bu listeden (yalnız kullanımdaki ülkeler) seçilir. Ülke adı değiştirildiğinde adres kayıtlarındaki eski ad otomatik olarak yeni ada taşınır; adı adreslerde kullanılan veya kendisine bağlı şehir tanımı bulunan ülke silinemez.' },
  'ayarlar/il-tanimlari': { aciklama: 'Şehir tanımları; şehir bir ülkeye bağlıdır, plaka kodu yalnızca Türkiye şehirleri için opsiyoneldir.', detay: 'Ülke seçimi zorunludur; ülke + şehir adı birlikte benzersizdir, böylece aynı ad farklı ülkelerde tanımlanabilir. Plaka kodu boş bırakılabilir; girilecekse 1-81 aralığında olmalı ve yalnızca Türkiye (TR) şehrine verilebilir, plakalar kendi arasında benzersizdir. Adres formlarındaki Şehir seçimleri bu listeden beslenir ve seçilen ülkeye göre filtrelenir (ülke boşsa yalnızca Türkiye listelenir). Bir şehir, bağlı ilçeler veya adres kayıtları varken silinemez; plakası olan şehir başka ülkeye taşınamaz (önce plaka kaldırılmalıdır).' },
  'ayarlar/ilce-tanimlari': { aciklama: 'İlçe tanımları; ile bağlı ilçe listesi ve il filtresi.', detay: 'İlçe seçimleri ile göre filtrelenir; adres formlarında il seçildikten sonra o ile bağlı ilçeler listelenir. Aynı ilde aynı ilçe adı tekrar edemez; adres kayıtlarında kullanılan ilçe silinemez.' },
  'ayarlar/kullanici-tanimlari': { aciklama: 'Kullanıcı kartları; rol, depolar, e-Belge serileri ve e-Belge tasarımları.', detay: 'Kullanıcıya seri, rol, depo ataması ve belge türü bazlı tasarımlar atanır. Depo ataması yapılırsa fiş ekranlarında yalnız atanan aktif depolar listelenir; biri varsayılan depo olarak seçilir. Tasarımlarda belge türü (e-İrsaliye/e-Fatura) seçilir; e-İrsaliye tasarımında fiş tipi + fason alt tipi kapsamı vardır, e-Fatura tasarımında ek kapsam yoktur. Varsayılan tasarım her belge türünde ilgili belgede otomatik seçilir.' },
  'ayarlar/rol-yonetimi': { aciklama: 'Rol ve ekran izinleri.' },
  'ayarlar/sirket-tanimlari': { aciklama: 'Şirket bilgileri; ünvan, adres, IBAN ve web.', detay: 'Adres satırlarındaki İl ve İlçe alanları Ayarlar → İl Tanımları / İlçe Tanımları listelerinden seçilir; il seçilmeden ilçe seçilemez.' },
  'ayarlar/log-takibi': { aciklama: 'Audit log görüntüleme; tablo, tarih ve kullanıcı filtreleri.', detay: 'Liste satırları ekrana sığmayacak kadar arttığında sağda dikey kaydırma çubuğu çıkar. Satır genişletildiğinde değişen alanlar “eski → yeni” biçiminde listelenir; ilişki alanı bağlantıları (ör. cariHesap) id yerine hedef kaydın kod ve adıyla gösterilir.' },
  'ayarlar/logo-yonetimi': { aciklama: 'Şirket logo ve görsellerinin yönetimi.' },
  'ayarlar/rapor-tasarimi': { aciklama: 'Rapor şablonları ve sorgu tasarımı.' },
  'ayarlar/renk-karti-transferi': { aciklama: 'Renk kartlarının içe aktarımı.' },
  'ayarlar/susleme-karti-transferi': { aciklama: 'Nakış/süsleme kartlarının Excel’den içe aktarımı.', detay: 'Excel sütunları eşlenir; Kod ve Ad zorunludur. Müşteri Cari Kodu girilirse cari hesap koduyla eşleştirilir, bulunamazsa satır atlanır. Maliyet Grubu Kodu girilirse maliyet grubuyla eşleştirilir, bulunamazsa satır atlanır. Vuruş sayıları tam sayı, fiyatlar ondalık olarak okunur. Sistemde aynı kod varsa veya Excel içinde kod tekrarlanırsa satır atlanır; sonuç ekranında eklenen/atlanan satırlar ve nedenleri listelenir.' },
  'ayarlar/baski-desen-karti-transferi': { aciklama: 'Baskı desen kartlarının içe aktarımı.' },
  'ayarlar/cari-hesap-transferi': { aciklama: 'Cari hesap kartlarının içe aktarımı.' },
  'ayarlar/muhasebe-hesap-transferi': { aciklama: 'Muhasebe hesap planının içe aktarımı.' },
  'ayarlar/malzeme-yonetim-parametreleri': { aciklama: 'Malzeme yönetimi program parametreleri.' },
  'ayarlar/siparis-parametreleri': { aciklama: 'Sipariş modülü parametreleri.' },
  'ayarlar/program-parametreleri': { aciklama: 'Genel program parametreleri (ör. log saklama süresi).' },
  'ayarlar/muhasebe-parametreleri': { aciklama: 'Muhasebe modülü parametreleri.' },
  'ayarlar/ekran-dokumani': { aciklama: 'Bu ekran: modül/ekran açıklamalarını gösterir; modül modül veya tümü PDF olarak alınabilir.' },
}

const DETAYLAR: Record<string, Partial<EkranBilgisi>> = {
  'stok/stok-hareket-fisleri': {
    alanlar: [
      { ad: 'Fiş Tipi', anahtar: 'irsaliyeTipi', tip: 'select', zorunlu: true, neYapar: 'Hareketin türünü belirler (1-Mal Alım, 11-Fasondan Giriş, 134-Fasona Çıkış, 135-Transfer, 16-Sayım gibi).', neredeKullanilir: 'Stok yönü, e-İrsaliye ve muhasebe entegrasyonu' },
      { ad: 'Tarih', anahtar: 'irsaliyeTarihi', tip: 'date', zorunlu: true, neYapar: 'Fişin stok hareket tarihi.' },
      { ad: 'Cari Hesap', anahtar: 'cariHesapId', tip: 'select', neYapar: 'Malın geldiği/gittiği hesap.', neredeKullanilir: 'Fason, satın alma ve satış fişleri' },
      { ad: 'Depo', anahtar: 'depoId', tip: 'select', neYapar: 'Hareketin yapıldığı depo; giriş/çıkış yönüne göre kaynak veya hedef.' },
      { ad: 'Fason Tipi', anahtar: 'fasonTipiId', tip: 'select', neYapar: 'Fason fişlerinde hangi sürece ait olduğunu belirtir.', neredeKullanilir: '134/11 fişleri, e-İrsaliye tasarım kapsamı' },
      { ad: 'Kalemler', anahtar: 'kalemler', tip: 'grid-kolonu', neYapar: 'Malzeme, barkod, varyant, brüt/net kg-mt, adet, hesap birimi, birim fiyat, KDV ve açıklama satırları.' },
    ],
    butonlar: [
      { ad: 'Yeni', konum: 'toolbar', neYapar: 'Boş stok fişi açar.' },
      { ad: 'Düzenle', konum: 'toolbar', neYapar: 'Seçili fişi düzenlemek üzere açar.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Sil', konum: 'toolbar', neYapar: 'Seçili fişi siler.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Gönder', konum: 'toolbar', neYapar: 'Çıkış tipli fişlerde e-İrsaliye gönderimini başlatır.' },
      { ad: 'Kaydet', konum: 'form', neYapar: 'Fiş başlığını ve kalemleri kaydeder.', hangiDurumda: 'Form kirliyken' },
      { ad: 'Ekle', konum: 'grid', neYapar: 'Kalem listesine yeni satır ekler.' },
    ],
  },
  'satis/satis-irsaliyeleri': {
    alanlar: [
      { ad: 'Cari Hesap', anahtar: 'cariHesapId', tip: 'select', zorunlu: true, neYapar: 'İrsaliyenin kesildiği müşteri/tedarikçi hesabı.' },
      { ad: 'Depo', anahtar: 'depoId', tip: 'select', neYapar: 'Çıkışın yapıldığı depo.' },
      { ad: 'Tarih', anahtar: 'irsaliyeTarihi', tip: 'date', zorunlu: true, neYapar: 'İrsaliye tarihi.' },
      { ad: 'Fason Tipi', anahtar: 'fasonTipiId', tip: 'select', neYapar: 'Fason çıkışlarında süreç tipi.', neredeKullanilir: '134 fişleri, e-İrsaliye tasarım kapsamı' },
      { ad: 'Nakliyeci / Plaka', anahtar: 'nakliyeciId', tip: 'select', neYapar: 'Taşıyıcı tanımı ve plaka; sevk bilgisinde kullanılır.' },
      { ad: 'Sevk No / Sevk Tarihi', anahtar: 'sevkNo', tip: 'input', neYapar: 'Sevk belgesi numarası ve tarihi.' },
      { ad: 'Termin Tarihi', anahtar: 'terminTarihi', tip: 'date', neYapar: 'Teslim termin tarihi.' },
      { ad: 'Yetkili', anahtar: 'yetkili', tip: 'input', neYapar: 'İrsaliyeyi teslim eden yetkili.' },
      { ad: 'Döviz Cinsi', anahtar: 'dovizCinsi', tip: 'select', neYapar: 'İrsaliye döviz cinsi (TL veya döviz tanımları). TL seçilirse kur temizlenir.', neredeKullanilir: 'Kalem döviz tutarı ve TL karşılığı hesabı' },
      { ad: 'Kur', anahtar: 'dovizKuru', tip: 'number', neYapar: 'Dövizli irsaliyede 1 dövizin TL karşılığı; döviz cinsi seçilince güncel kurdan otomatik gelir, dövizli irsaliyede zorunludur.' },
      { ad: 'Açıklama', anahtar: 'aciklama', tip: 'input', neYapar: 'Fiş açıklaması.' },
    ],
    butonlar: [
      { ad: 'Yeni', konum: 'toolbar', neYapar: 'Yeni irsaliye açar; tip ve fason alt tipi seçilir.' },
      { ad: 'Düzenle', konum: 'toolbar', neYapar: 'Seçili irsaliyeyi açar.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Sil', konum: 'toolbar', neYapar: 'Seçili irsaliyeyi siler.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Gönder', konum: 'toolbar', neYapar: 'e-İrsaliye gönderimini başlatır.' },
      { ad: 'Kaydet', konum: 'form', neYapar: 'İrsaliye başlığını ve kalemlerini kaydeder.' },
      { ad: 'Onayla (Kesinleşti)', konum: 'form', neYapar: '201 satın alma siparişinde onaylar ve kaydı kilitler.', hangiDurumda: 'Yalnızca 201 tipinde ve yetkili rolde' },
      { ad: 'e-İrsaliye işlemleri', konum: 'modal', neYapar: 'e-İrsaliye oluşturma, yenileme ve iptal işlemleri.' },
    ],
  },
  'siparis/fason-hareket': {
    alanlar: [
      { ad: 'Fiş Tipi', anahtar: 'irsaliyeTipi', tip: 'select', zorunlu: true, neYapar: '202-Fason Talimatı, 134-Fasona Çıkış ve 11-Fasondan Giriş zincirini belirler.', neredeKullanilir: 'Gelen/giden/kalan fason bakiyesi' },
      { ad: 'Fasoncu (Cari)', anahtar: 'cariHesapId', tip: 'select', zorunlu: true, neYapar: 'İşi yapan fasoncu.' },
      { ad: 'Depo', anahtar: 'depoId', tip: 'select', neYapar: 'Çıkış veya giriş deposu.' },
      { ad: 'Fason Tipi', anahtar: 'fasonTipiId', tip: 'select', neYapar: 'Boya, tamir, işletme gibi fason süreci.' },
      { ad: 'Tarih', anahtar: 'irsaliyeTarihi', tip: 'date', zorunlu: true, neYapar: 'Fiş tarihi.' },
      { ad: 'Kalemler', anahtar: 'kalemler', tip: 'grid-kolonu', neYapar: 'Malzeme, varyant, brüt/net kg-mt, adet, top sayısı, istenen gram/en ve ebat.' },
    ],
    butonlar: [
      { ad: 'Yeni', konum: 'toolbar', neYapar: 'Yeni fason hareket fişi açar.' },
      { ad: 'Düzenle', konum: 'toolbar', neYapar: 'Seçili fişi açar.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Sil', konum: 'toolbar', neYapar: 'Seçili fişi siler.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Gönder', konum: 'toolbar', neYapar: 'e-İrsaliye gönderimini başlatır.' },
      { ad: 'Kaydet', konum: 'form', neYapar: 'Fişi ve kalemleri kaydeder.' },
    ],
  },
  'satinalma/satinalma-siparis': {
    alanlar: [
      { ad: 'Cari Hesap', anahtar: 'cariHesapId', tip: 'select', zorunlu: true, neYapar: 'Siparişin verildiği tedarikçi.' },
      { ad: 'Tarih', anahtar: 'irsaliyeTarihi', tip: 'date', zorunlu: true, neYapar: 'Sipariş tarihi.' },
      { ad: 'Termin Tarihi', anahtar: 'terminTarihi', tip: 'date', neYapar: 'Beklenen teslim tarihi.' },
      { ad: 'Depo', anahtar: 'depoId', tip: 'select', neYapar: 'Teslim alınacak depo.' },
      { ad: 'Açıklama', anahtar: 'aciklama', tip: 'input', neYapar: 'Sipariş açıklaması.' },
      { ad: 'Kalemler', anahtar: 'kalemler', tip: 'grid-kolonu', neYapar: 'Malzeme, miktar, birim fiyat, KDV ve teslim bilgileri.' },
    ],
    butonlar: [
      { ad: 'Yeni', konum: 'toolbar', neYapar: 'Yeni 201 satın alma siparişi açar.' },
      { ad: 'Düzenle', konum: 'toolbar', neYapar: 'Seçili siparişi açar.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Sil', konum: 'toolbar', neYapar: 'Seçili siparişi siler.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Onayla (Kesinleşti)', konum: 'form', neYapar: 'Siparişi onaylar; onaydan sonra düzenleme kilitlenir.', hangiDurumda: 'Onay yetkisi olan rolde' },
      { ad: 'Onaylı Sil', konum: 'form', neYapar: 'Onaylanmış siparişi yetkili olarak siler.', hangiDurumda: 'Ayrı onaylı silme izniyle' },
      { ad: 'Kaydet', konum: 'form', neYapar: 'Siparişi kaydeder.' },
    ],
  },
  'satis/satis-faturalari': {
    alanlar: [
      { ad: 'Fatura Tipi', anahtar: 'faturaTipi', tip: 'select', zorunlu: true, neYapar: 'Satış/toptan/perakende gibi fatura türünü belirler.' },
      { ad: 'Fatura No', anahtar: 'faturaNo', tip: 'input', zorunlu: true, neYapar: 'Fatura numarası.' },
      { ad: 'Tarih', anahtar: 'faturaTarihi', tip: 'date', zorunlu: true, neYapar: 'Fatura tarihi.' },
      { ad: 'Cari Hesap', anahtar: 'cariHesapId', tip: 'select', zorunlu: true, neYapar: 'Faturanın kesildiği müşteri.' },
      { ad: 'Depo', anahtar: 'depoId', tip: 'select', neYapar: 'Mal çıkışının yapıldığı depo.' },
      { ad: 'Sevk No / Sevk Tarihi', anahtar: 'sevkNo', tip: 'input', neYapar: 'Sevk belgesi bilgisi.' },
      { ad: 'Yetkili', anahtar: 'yetkili', tip: 'input', neYapar: 'Faturayı düzenleyen yetkili.' },
      { ad: 'Döviz Cinsi', anahtar: 'dovizCinsi', tip: 'select', neYapar: 'Fatura döviz cinsi (TL veya döviz tanımları). TL seçilirse kur temizlenir.', neredeKullanilir: 'Kalem döviz tutarı ve TL karşılığı hesabı' },
      { ad: 'Kur', anahtar: 'dovizKuru', tip: 'number', neYapar: 'Dövizli faturada 1 dövizin TL karşılığı; döviz cinsi seçilince güncel kurdan otomatik gelir, dövizli faturada zorunludur.' },
      { ad: 'Kalemler', anahtar: 'kalemler', tip: 'grid-kolonu', neYapar: 'Malzeme, varyant, barkod, brüt/net kg-mt, adet, birim fiyat, döviz, KDV, iskonto, tutar ve döviz tutarı.' },
    ],
    butonlar: [
      { ad: 'Yeni', konum: 'toolbar', neYapar: 'Yeni fatura açar.' },
      { ad: 'Düzenle', konum: 'toolbar', neYapar: 'Seçili faturayı açar.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Sil', konum: 'toolbar', neYapar: 'Seçili faturayı siler.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Kaydet', konum: 'form', neYapar: 'Faturayı ve kalemlerini kaydeder.' },
    ],
  },
  'siparis/siparis-girisi': {
    alanlar: [
      { ad: 'Sipariş No', anahtar: 'siparisNo', tip: 'input', zorunlu: true, neYapar: 'Sipariş numarası (numaratörden üretilir).' },
      { ad: 'Tarih', anahtar: 'tarih', tip: 'date', zorunlu: true, neYapar: 'Sipariş tarihi.' },
      { ad: 'Cari Hesap', anahtar: 'cariHesapId', tip: 'select', zorunlu: true, neYapar: 'Siparişi veren müşteri.' },
      { ad: 'Müşteri Order No', anahtar: 'musteriOrderNo', tip: 'input', neYapar: 'Müşterinin kendi sipariş numarası.' },
      { ad: 'Müşteri Sipariş No', anahtar: 'musteriSiparisNo', tip: 'input', neYapar: 'Model Bilgileri gridinde her model satırı için müşteri sipariş numarası.' },
      { ad: 'Sertifika', anahtar: 'sertifika', tip: 'select', neYapar: 'Ürün sertifikası.' },
      { ad: 'İsteme Tarihi', anahtar: 'istemeTarihi', tip: 'date', neYapar: 'Müşterinin istediği teslim tarihi.' },
      { ad: 'Müşteri Temsilcisi', anahtar: 'musteriTemsilcisi', tip: 'input', neYapar: 'Siparişi takip eden temsilci.' },
      { ad: 'Kalemler', anahtar: 'kalemler', tip: 'grid-kolonu', neYapar: 'Model, renk, beden, kumaş grubu, miktar ve fiyat kırılımı; beden barkod/sticker üretimi.' },
      { ad: 'Set Grubu', anahtar: 'setGrupKodu', tip: 'input', neYapar: 'Renk/Beden gridinde satır başına serbest set grubu kodu (A, B, C…; büyük harfe çevrilir). Aynı koddaki renkler aynı seti oluşturur; farklı modeller ve aynı renk birden fazla grupta yer alabilir.' },
      { ad: 'Set İçi Miktar', anahtar: 'setIciMiktar', tip: 'number', neYapar: 'Bu renk/beden satırının bir sette kaç adet yer aldığı (varsayılan 1). Set adedi = renk toplamı / set içi miktar.' },
      { ad: 'Set Grupları Paneli', anahtar: 'setGruplari', tip: 'diger', neYapar: 'Model Bilgileri başlığındaki Set Grupları düğmesiyle sağdan açılan Drawer; grupları, renkleri, türetilen set adetlerini, uyuşmazlık uyarısını ve set fiyatı (döviz/TL/kur) alanlarını gösterir. Genel sekmesinde dikey yer kaplamaz, küçük ekranlarda Renk/Beden Detayları görünür kalır. Set tutarı satırlara miktar oranıyla dağıtılır; uyuşmazlıkta en küçük adet esas alınır.' },
    ],
    butonlar: [
      { ad: 'Yeni', konum: 'toolbar', neYapar: 'Yeni sipariş açar.' },
      { ad: 'Düzenle', konum: 'toolbar', neYapar: 'Seçili siparişi açar.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Sil', konum: 'toolbar', neYapar: 'Seçili siparişi siler.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Onaylama İşlemleri', konum: 'toolbar', neYapar: 'Sipariş onaylama / onay kaldırma işlemleri.' },
      { ad: 'Kaydet', konum: 'form', neYapar: 'Siparişi, kalemlerini, renk/beden satırlarını ve set gruplarını kaydeder.' },
      { ad: 'Set Grupları (n)', konum: 'grid', neYapar: 'Model Bilgileri başlığındaki düğme; set grubu panelini sağdan Drawer olarak açar. Grup sayısını gösterir, uyuşmazlık varsa uyarı simgesi taşır; grup yoksa pasiftir.' },
      { ad: '+ Satır Ekle', konum: 'grid', neYapar: 'Model Bilgileri gridine yeni model satırı ekler.' },
      { ad: '+ Renk Ekle', konum: 'grid', neYapar: 'Seçili model için Renk/Beden gridine yeni satır ekler; Set Grubu ve Set İçi Miktar alanları bu satırda girilir.' },
      { ad: 'Tedarik İşlemleri', konum: 'sag-tik', neYapar: 'Kumaş Tedarik, İplik Tedarik veya Aksesuar Tedarik ekranını sipariş için açar; sipariş henüz kaydedilmemişse önce otomatik kaydedilir.', hangiDurumda: 'Model Bilgileri veya Renk / Beden Detayları gridinde sağ tık' },
      { ad: 'Onaylama İşlemleri', konum: 'sag-tik', neYapar: 'Sipariş durumunu Bekliyor / Onaylandı / Çalışıyor / İptal olarak günceller; sipariş henüz kaydedilmemişse önce otomatik kaydedilir.', hangiDurumda: 'Model Bilgileri veya Renk / Beden Detayları gridinde sağ tık' },
      { ad: 'Model Renkleri', konum: 'sag-tik', neYapar: 'Seçili modelin tanımlı renk satırlarını (renk/desen, beden barkod/açıklama/sticker) siparişe kopya olarak ekler.', hangiDurumda: 'Renk / Beden Detayları gridinde sağ tık' },
    ],
  },
  'siparis/kesim-emri': {
    alanlar: [
      { ad: 'Sipariş / Model / Renk', anahtar: 'siparis', tip: 'select', neYapar: 'Kesimin hangi sipariş, model ve renk için yapılacağını belirler.' },
      { ad: 'Kumaş', anahtar: 'kumas', tip: 'select', neYapar: 'Kesilecek kumaş ve parti bilgisi.' },
      { ad: 'Beden Planı', anahtar: 'bedenler', tip: 'grid-kolonu', neYapar: 'Renk/beden bazında kesilecek miktarlar.' },
      { ad: 'Planlanan Miktar', anahtar: 'planlananMiktar', tip: 'number', neYapar: 'Toplam kesim planı.' },
      { ad: 'Fire Oranı', anahtar: 'fireOrani', tip: 'number', neYapar: 'Kumaş fire oranı; tüketim hesabına yansır.' },
      { ad: 'Manuel Fire', anahtar: 'manuelFire', tip: 'checkbox', neYapar: 'Fireyi otomatik yerine elle belirlemeyi sağlar.' },
    ],
    butonlar: [
      { ad: 'Temizle', konum: 'form', neYapar: 'Formu sıfırlar.' },
      { ad: 'Düzenle', konum: 'grid', neYapar: 'Seçili kesim satırını düzenler.' },
      { ad: 'İade Oluştur', konum: 'grid', neYapar: 'Kesimden kalan kumaş için iade fişi oluşturur.' },
      { ad: 'Sil', konum: 'grid', neYapar: 'Seçili kesim kaydını siler.' },
    ],
  },
  'siparis/uretim-hareket': {
    alanlar: [
      { ad: 'Sipariş No', anahtar: 'siparisNo', tip: 'input', neYapar: 'Hareketin bağlı olduğu sipariş.' },
      { ad: 'Model', anahtar: 'modelKod', tip: 'select', neYapar: 'Üretilen model.' },
      { ad: 'Renk', anahtar: 'renkAd', tip: 'select', neYapar: 'Ürün rengi.' },
      { ad: 'Beden', anahtar: 'beden', tip: 'select', neYapar: 'Ürün bedeni.' },
      { ad: 'Rota / Operasyon', anahtar: 'rotaOperasyonId', tip: 'select', neYapar: 'Hangi üretim aşamasında olduğunu belirler.', neredeKullanilir: 'Aşama bazlı üretim değeri ve maliyet' },
      { ad: 'İşlem', anahtar: 'islemKod', tip: 'select', neYapar: 'Yapılan üretim işlemi (kesim, nakış, dikim gibi).' },
      { ad: 'Yön', anahtar: 'yon', tip: 'select', neYapar: 'Gidiş (üretime verme) veya dönüş (üretimden alma).' },
      { ad: 'Miktar', anahtar: 'miktar', tip: 'number', neYapar: 'Giden/gelen ürün adedi.' },
      { ad: 'Kalite', anahtar: 'kalite', tip: 'select', neYapar: 'Sağlam, 2. kalite, defolu gibi kalite sonucu.' },
      { ad: 'Birim Fiyat / Döviz / Kur', anahtar: 'birimFiyat', tip: 'number', neYapar: 'Fason veya iç üretim birim fiyatı; üretim değeri hesabında kullanılır.' },
      { ad: 'Cari', anahtar: 'cariKod', tip: 'select', neYapar: 'Fason işi yapan cari hesap.' },
      { ad: 'Tarih', anahtar: 'tarih', tip: 'date', neYapar: 'Hareket tarihi.' },
      { ad: 'Barkod', anahtar: 'barkod', tip: 'input', neYapar: 'Ürün barkodu.' },
      { ad: 'Tarih Aralığı (liste)', anahtar: 'baslangic/bitis', tip: 'date', neYapar: 'Alttaki hareket listesini seçilen tarih aralığına göre sunucudan filtreler.' },
    ],
    butonlar: [
      { ad: 'Kaydet', konum: 'form', neYapar: 'Üretim hareketini kaydeder.' },
      { ad: 'Sil', konum: 'form', neYapar: 'Seçili hareketi siler.' },
      { ad: 'Yeni', konum: 'form', neYapar: 'Yeni hareket satırı açar.' },
    ],
  },
  'siparis/susleme-kartlari': {
    alanlar: [
      { ad: 'Kodu', anahtar: 'kod', tip: 'input', zorunlu: true, neYapar: 'Benzersiz süsleme kodu.' },
      { ad: 'Adı', anahtar: 'ad', tip: 'input', zorunlu: true, neYapar: 'Süsleme adı.' },
      { ad: 'Müşteri Firma', anahtar: 'musteriCariId', tip: 'select', neYapar: 'Süslemenin ait olduğu müşteri/cari hesap (aranabilir).' },
      { ad: 'Maliyet Grubu', anahtar: 'maliyetGrupKodu', tip: 'select', neYapar: 'Nakışın maliyet ve raporlarda kullanılacağı maliyet grubu (işçilik türlü gruplar).' },
      { ad: '4mm Vuruş / Vuruş / Hedef Vuruş', anahtar: 'vurusSayisi4mm', tip: 'number', neYapar: 'Nakış vuruş adetleri; tam sayı, ekranda 6.141 gibi binlik ayraçla gösterilir.' },
      { ad: 'Birim Fiyat / Döviz', anahtar: 'birimFiyat', tip: 'number', neYapar: 'Nakış birim fiyatı ve döviz cinsi; maliyet ve raporlarda kullanılır.' },
      { ad: 'Kesim Fiyat', anahtar: 'kesimFiyat', tip: 'number', neYapar: 'Aplika/kesim fiyatı.' },
      { ad: 'Aplika-1…10', anahtar: 'aplika1', tip: 'input', neYapar: 'Aplika bilgileri (serbest metin).' },
      { ad: 'Açıklama', anahtar: 'aciklama', tip: 'input', neYapar: 'Ek açıklama.' },
      { ad: 'Kullanımda', anahtar: 'kullanimda', tip: 'checkbox', neYapar: 'Kartın aktif/pasif durumu.' },
    ],
    butonlar: [
      { ad: 'Yeni', konum: 'toolbar', neYapar: 'Yeni süsleme kartı açar.' },
      { ad: 'Kaydet', konum: 'toolbar', neYapar: 'Kartı oluşturur/günceller.' },
      { ad: 'Önceki / Sonraki', konum: 'toolbar', neYapar: 'Liste sırasında gezinir.' },
      { ad: 'Sil', konum: 'toolbar', neYapar: 'Kartı siler.', hangiDurumda: 'Reçetede kullanılmıyorsa' },
      { ad: 'Yeni (sağ tık)', konum: 'sag-tik', neYapar: 'Yeni kart açar.' },
      { ad: 'Düzenle (sağ tık)', konum: 'sag-tik', neYapar: 'Seçili kartı açar.' },
    ],
  },
  'stok/kalite-kontrol-giris': {
    alanlar: [
      { ad: 'Fiş No', anahtar: 'fisNo', tip: 'input', zorunlu: true, neYapar: 'Kalite kontrol fiş numarası.' },
      { ad: 'Tarih', anahtar: 'fisTarihi', tip: 'date', zorunlu: true, neYapar: 'Kontrol tarihi.' },
      { ad: 'Cari Hesap', anahtar: 'cariHesapId', tip: 'select', neYapar: 'Malın geldiği fasoncu/tedarikçi.' },
      { ad: 'Depo', anahtar: 'depoId', tip: 'select', neYapar: 'Kontrolün yapıldığı depo.' },
      { ad: 'Barkod', anahtar: 'barkod', tip: 'input', neYapar: 'Top barkodu; bir top = bir kalite kontrol satırı.' },
      { ad: 'Top No', anahtar: 'topNo', tip: 'number', neYapar: 'Parti içindeki top sırası; etiketle eşleşir.' },
      { ad: 'Net Kg / Net Mt / Adet', anahtar: 'netAgirlik', tip: 'number', neYapar: 'Topun net ölçüleri.' },
      { ad: 'Hata Miktarı', anahtar: 'hataMiktar', tip: 'number', neYapar: 'Hatalı miktar; fire ve kalite sonucunu etkiler.' },
      { ad: 'Hatalar', anahtar: 'hatalar', tip: 'grid-kolonu', neYapar: 'Hata tanımı ve miktarı.' },
      { ad: 'İş Emri No', anahtar: 'isEmriNo', tip: 'input', neYapar: 'Topun bağlı olduğu iş emri.' },
    ],
    butonlar: [
      { ad: 'Yeni', konum: 'toolbar', neYapar: 'Yeni kalite kontrol fişi açar.' },
      { ad: 'Düzenle', konum: 'toolbar', neYapar: 'Seçili fişi açar.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Sil', konum: 'toolbar', neYapar: 'Seçili fişi siler.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Kaydet', konum: 'form', neYapar: 'Fişi ve top kontrollerini kaydeder.' },
      { ad: 'Kalite Bekleyen', konum: 'modal', neYapar: '11-Fasondan Giriş kalemlerinden kontrole alınacakları listeler; “Seçilenleri Satır Olarak Ekle” ile karta ekler.' },
      { ad: '11 Aktarım', konum: 'grid', neYapar: 'Seçili KK barkod satırlarını 11-Fasondan Giriş kalemine aktarır.', hangiDurumda: 'Aktarılacak satır seçiliyken' },
    ],
  },
  'muhasebe/muhasebe-fisleri': {
    alanlar: [
      { ad: 'Fiş Tipi', anahtar: 'fisTipi', tip: 'select', zorunlu: true, neYapar: 'Mahsup fişi türünü belirler.' },
      { ad: 'Fiş No', anahtar: 'fisNo', tip: 'number', zorunlu: true, neYapar: 'Fiş numarası.' },
      { ad: 'Tarih', anahtar: 'fisTarihi', tip: 'date', zorunlu: true, neYapar: 'Fiş tarihi.' },
      { ad: 'Belge No', anahtar: 'belgeNo', tip: 'input', neYapar: 'Dayanak belge numarası.' },
      { ad: 'Açıklama', anahtar: 'aciklama', tip: 'input', neYapar: 'Fiş açıklaması.' },
      { ad: 'Masraf Yeri', anahtar: 'masrafYeriId', tip: 'select', neYapar: 'Masraf merkezi.' },
      { ad: 'Satırlar', anahtar: 'satirlar', tip: 'grid-kolonu', neYapar: 'Hesap kodu, cari hesap, açıklama, vade, miktar, döviz/kur, borç ve alacak.' },
    ],
    butonlar: [
      { ad: 'Yeni', konum: 'toolbar', neYapar: 'Yeni muhasebe fişi açar.' },
      { ad: 'Düzenle', konum: 'toolbar', neYapar: 'Seçili fişi açar.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Sil', konum: 'toolbar', neYapar: 'Seçili fişi siler.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Kaydet', konum: 'form', neYapar: 'Fişi ve satırlarını kaydeder.' },
    ],
  },
  'pos/pos-satis': {
    alanlar: [
      { ad: 'Barkod Arama', anahtar: 'barkod', tip: 'input', neYapar: 'Ürünü barkodla sepete ekler.', neredeKullanilir: 'Satış ve iade' },
      { ad: 'Sepet', anahtar: 'sepet', tip: 'grid-kolonu', neYapar: 'Satılacak ürün, miktar ve fiyat satırları.' },
      { ad: 'Cari Hesap', anahtar: 'cariId', tip: 'select', neYapar: 'Perakende müşteri hesabı.' },
      { ad: 'Ödeme Şekli', anahtar: 'odemeSekli', tip: 'select', neYapar: 'Nakit, kart, hediye çeki gibi tahsilat kanalı; muhasebe karşılığı ödeme şekli kartından gelir.' },
      { ad: 'Kasa', anahtar: 'kasaKodu', tip: 'select', neYapar: 'Tahsilatın yazılacağı kasa.' },
    ],
    butonlar: [
      { ad: 'Yeni Satış', konum: 'form', neYapar: 'Sepeti temizleyip yeni satışa başlar.' },
      { ad: 'İade', konum: 'form', neYapar: 'Geçmiş satıştan iade işlemi başlatır.' },
      { ad: 'SATIŞ', konum: 'form', neYapar: 'Ödeme tamamlanınca satışı kaydeder (121 irsaliyesi üretir).', hangiDurumda: 'Sepet dolu ve kalan tutar 0 iken' },
      { ad: 'Ödeme Ekle', konum: 'form', neYapar: 'Seçilen ödeme şekliyle tahsilat satırı ekler.' },
      { ad: 'Değiştir', konum: 'form', neYapar: 'Satıştan ürün değişimi başlatır.' },
      { ad: 'İptal', konum: 'form', neYapar: 'Mevcut satışı iptal eder.' },
      { ad: 'Kapat', konum: 'modal', neYapar: 'Açık pencereyi/oturumu kapatır.' },
    ],
  },
  'ayarlar/ulke-tanimlari': {
    alanlar: [
      { ad: 'Ülke Kodu', anahtar: 'kod', tip: 'input', zorunlu: true, neYapar: 'Kısa ülke kodu (TR, DE...); büyük harfe çevrilir ve benzersizdir.' },
      { ad: 'Ülke Adı', anahtar: 'ad', tip: 'input', zorunlu: true, neYapar: 'Ülke adı (benzersiz).', neredeKullanilir: 'Cari hesap adresi ve depo formlarındaki ülke seçimi' },
      { ad: 'Dili', anahtar: 'dili', tip: 'input', neYapar: 'Ülkenin dili (ör. Türkçe).' },
      { ad: 'Kodu', anahtar: 'telefonKodu', tip: 'input', neYapar: 'Uluslararası telefon ülke kodu (ör. +90).' },
      { ad: 'AB Üyesi', anahtar: 'abUyesi', tip: 'checkbox', neYapar: 'Avrupa Birliği üyesi olup olmadığını belirtir.' },
      { ad: 'Kullanımda', anahtar: 'kullanimda', tip: 'checkbox', neYapar: 'Ülkenin seçim listelerinde yer alıp almayacağını belirler.' },
    ],
    butonlar: [
      { ad: 'Yeni Ülke Tanımı Ekle', konum: 'toolbar', neYapar: 'Yeni ülke kaydı için pencere açar.' },
      { ad: 'Kaydet / Güncelle', konum: 'modal', neYapar: 'Ülke tanımını kaydeder.' },
       { ad: 'Sil', konum: 'grid', neYapar: 'Ülkeyi siler.', hangiDurumda: 'Adı adres kayıtlarında kullanılmıyorken ve kendisine bağlı şehir tanımı yokken' },
    ],
  },
  'ayarlar/il-tanimlari': {
    alanlar: [
      { ad: 'Ülke', anahtar: 'ulkeId', tip: 'select', zorunlu: true, neYapar: 'Şehrin bağlı olduğu ülke (Ülke Tanımları listesinden).', neredeKullanilir: 'Adres formlarındaki şehir listesinin ülke filtresi' },
      { ad: 'Şehir Adı', anahtar: 'ad', tip: 'input', zorunlu: true, neYapar: 'Şehir adı; ülke içinde benzersizdir.', neredeKullanilir: 'Adres formlarındaki şehir seçimi' },
      { ad: 'Plaka Kodu', anahtar: 'plaka', tip: 'input', neYapar: 'Türkiye şehirleri için plaka kodu (1-81, benzersiz); yabancı şehirlerde boş bırakılır.' },
      { ad: 'Kullanımda', anahtar: 'kullanimda', tip: 'checkbox', neYapar: 'Şehrin seçim listelerinde yer alıp almayacağını belirler.' },
    ],
    butonlar: [
      { ad: 'Yeni Şehir Tanımı Ekle', konum: 'toolbar', neYapar: 'Yeni şehir kaydı için pencere açar (Ülke → Şehir Adı → isteğe bağlı Plaka).' },
      { ad: 'Kaydet / Güncelle', konum: 'modal', neYapar: 'Şehir tanımını kaydeder.' },
      { ad: 'Sil', konum: 'grid', neYapar: 'Şehri siler.', hangiDurumda: 'Bağlı ilçe veya adres kaydı yokken' },
    ],
  },
  'ayarlar/ilce-tanimlari': {
    alanlar: [
      { ad: 'İl', anahtar: 'ilId', tip: 'select', zorunlu: true, neYapar: 'İlçenin bağlı olduğu il.', neredeKullanilir: 'Adres formlarındaki ilçe seçimi' },
      { ad: 'İlçe Adı', anahtar: 'ad', tip: 'input', zorunlu: true, neYapar: 'İlçe adı (aynı ilde tekil).', neredeKullanilir: 'Adres formlarındaki ilçe seçimi' },
      { ad: 'Kullanımda', anahtar: 'kullanimda', tip: 'checkbox', neYapar: 'İlçenin tanımda aktif olup olmadığını belirler.' },
      { ad: 'İl Filtresi', anahtar: 'filtreIlId', tip: 'select', neYapar: 'Listeyi seçilen ile göre daraltır.' },
    ],
    butonlar: [
      { ad: 'Yeni İlçe Tanımı Ekle', konum: 'toolbar', neYapar: 'Yeni ilçe kaydı için pencere açar.' },
      { ad: 'Kaydet / Güncelle', konum: 'modal', neYapar: 'İlçe tanımını kaydeder.' },
      { ad: 'Sil', konum: 'grid', neYapar: 'İlçeyi siler.', hangiDurumda: 'Adres kayıtlarında kullanılmıyorken' },
    ],
  },
  'ayarlar/kullanici-tanimlari': {
    alanlar: [
      { ad: 'Kod', anahtar: 'kod', tip: 'input', zorunlu: true, neYapar: 'Kullanıcı kodu.' },
      { ad: 'Ad', anahtar: 'ad', tip: 'input', zorunlu: true, neYapar: 'Kullanıcı adı.' },
      { ad: 'Giriş Kodu', anahtar: 'girisKodu', tip: 'input', neYapar: 'Girişte kullanılan kod.' },
      { ad: 'Şifre', anahtar: 'sifre', tip: 'input', neYapar: 'Giriş şifresi (hashlenerek saklanır).' },
      { ad: 'Roller', anahtar: 'rolIdler', tip: 'select', neYapar: 'Kullanıcının yetkilerini belirleyen roller.', neredeKullanilir: 'Ekran ve işlem izinleri' },
      { ad: 'Cari Hesap Kodu', anahtar: 'cariHesapKodu', tip: 'select', neYapar: 'Kullanıcıya bağlı cari hesap.' },
      { ad: 'Kasa Kodu', anahtar: 'kasaKodu', tip: 'select', neYapar: 'Varsayılan kasa.' },
      { ad: 'POS Terminali', anahtar: 'posTerminalId', tip: 'select', neYapar: 'Kullanıcının POS kasa noktası.' },
      { ad: 'Kullanıcı Depoları', anahtar: 'depolar', tip: 'grid-kolonu', neYapar: 'Kullanıcının fiş ekranlarında görebileceği depolar ve varsayılan depo seçimi; boşsa tüm aktif depolar listelenir.' },
      { ad: 'e-Belge Serileri', anahtar: 'seriler', tip: 'grid-kolonu', neYapar: 'e-Fatura/e-İrsaliye numara serileri.' },
      { ad: 'e-Belge Tasarımları', anahtar: 'tasarimlar', tip: 'grid-kolonu', neYapar: 'Belge türü (e-İrsaliye/e-Fatura) ve XSLT tasarımları; e-İrsaliyede fiş tipi + fason alt tipi kapsamı, varsayılan seçimi.' },
    ],
    butonlar: [
      { ad: 'Yeni', konum: 'toolbar', neYapar: 'Yeni kullanıcı kartı açar.' },
      { ad: 'Düzenle', konum: 'toolbar', neYapar: 'Seçili kullanıcıyı açar.', hangiDurumda: 'Satır seçiliyken' },
      { ad: 'Kaydet', konum: 'form', neYapar: 'Kullanıcıyı, rolleri, serileri ve tasarımları kaydeder.' },
      { ad: 'Sil', konum: 'form', neYapar: 'Kullanıcıyı siler.', hangiDurumda: 'Silme izniyle' },
    ],
  },
  'stok/depo-bazli-stok': {
    alanlar: [
      { ad: 'Depo', anahtar: 'depoKod', tip: 'select', neYapar: 'Stokları depoya göre filtreler.' },
      { ad: 'Arama', anahtar: 'arama', tip: 'input', neYapar: 'Malzeme kodu/adına göre filtreler.' },
    ],
    butonlar: [
      { ad: 'Malzeme Ekstresi', konum: 'sag-tik', neYapar: 'Sağ tıklanan malzemenin (varsa seçili depo) stok ekstresini açar.' },
    ],
  },
  'stok/barkod-stok-raporu': {
    alanlar: [
      { ad: 'Depo', anahtar: 'depoKod', tip: 'select', neYapar: 'Barkod stoklarını depoya göre filtreler.' },
    ],
    butonlar: [
      { ad: 'Barkod Ekstresi', konum: 'sag-tik', neYapar: 'Sağ tıklanan barkodun hareket ekstresini açar.', hangiDurumda: 'Barkod seçiliyken' },
      { ad: 'Malzeme Yönetimi', konum: 'sag-tik', neYapar: 'Seçili barkodları fiş tipine göre yeni malzeme yönetim fişine aktarır (alt fiş tipleri listelenir).' },
      { ad: 'Satış / Dağıtım', konum: 'sag-tik', neYapar: 'Seçili barkodları satış irsaliyesi tipine göre açar; fason alt tiplerinde fason tipi seçilir.' },
    ],
  },
}

export const EKRAN_BILGILERI: Record<string, EkranBilgisi> = Object.fromEntries(
  Object.entries(TEMEL_BILGILER).map(([anahtar, bilgi]) => [anahtar, { ...bilgi, ...DETAYLAR[anahtar] }]),
)
