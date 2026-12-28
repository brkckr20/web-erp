'use client'

import { api } from './api'

export interface Irsaliye {
  id: number
  irsaliyeNo: string
  irsaliyeTipi: string
  irsaliyeTarihi: string | null
  aciklama: string | null
  faturaNo: string | null
  faturaTarihi: string | null
  faturaId?: number | null
  /** Doluysa: 202-Fason Talimatı'ndan oluşmuş irsaliyedir (134). İlişkisiz skaler FK. */
  talimatId?: number | null
  sevkNo: string | null
  sevkTarihi: string | null
  terminTarihi: string | null
  onaylandi: boolean
  /** Onayı veren kullanıcı (kod - ad) ve onay zamanı; yalnızca 201 siparişte dolar. */
  onaylayan?: string | null
  onayTarihi?: string | null
  tamamlandi: boolean
  kayitYapan: string | null
  kayitTarihi: string | null
  guncelleyen: string | null
  guncellemeTarihi: string | null
  cariHesapId: number | null
  depoId: number | null
  fasonTipiId: number | null
  yetkili: string | null
  dovizCinsi?: string | null
  dovizKuru?: number | null
  eIrsaliyeDurum?: string | null
  ettnNo?: string | null
  eIrsaliyeNo?: string | null
  xsltDosyaAdi?: string | null
  nakliyeciId?: number | null
  nakliyeciUnvan?: string | null
  nakliyeciAd?: string | null
  nakliyeciSoyad?: string | null
  nakliyeciTc?: string | null
  nakliyeciPlaka?: string | null
  nakliyeci?: { id: number; unvan: string } | null
  cariHesap?: { id: number; kod: string; ad: string } | null
  depo?: { id: number; kod: string; ad: string } | null
  fasonTipi?: { id: number; ad: string } | null
  kalemler?: IrsaliyeKalem[]
}

export interface IrsaliyeKalem {
  id?: number
  irsaliyeId?: number
  malzemeId: number | null
  tip?: string | null
  takipNo?: string | null
  partiNo?: string | null
  brutAgirlik?: number | null
  netAgirlik?: number | null
  brutMetre?: number | null
  netMetre?: number | null
  adet?: number | null
  olcuBirimi?: string | null
  miktar: number | null
  birimFiyat: number | null
  doviz: string | null
  kdv: number | null
  /** Fiyat KDV dahil mi girildi? (iskonto matraha göre uygulanır) */
  kdvDahil?: boolean | null
  /** Satır iskontosu: oran (%) ve/veya tutar (₺). */
  iskontoOrani?: number | null
  iskontoTutari?: number | null
  satirTutari: number | null
  /** Satırın döviz cinsinden toplam tutarı (KDV dahil); satirTutari her zaman TL'dir. */
  dovizTutari?: number | null
  aciklama: string | null
  uuid: string | null
  /** Fason akışında kalemin bağlandığı sipariş kalemi (fire raporu için). */
  siparisKalemId?: number | null
  /** Bu kalemin üretildiği kaynak irsaliye kalemi (202→134, 134→11). */
  kaynakKalemId?: number | null
  /** Hizmet satırının bağlandığı üretim hareketi (yalnızca tip=Hizmet). */
  uretimHareketId?: number | null
  /** Hizmet satırının bağlandığı üretim hareketleri (model/beden/sipariş/rengi taşır). */
  uretimHareketBelgeleri?: {
    id: number
    uretimHareketId: number
    miktar: number
    uretimHareket?: {
      id: number
      siparisNo: string
      modelKod: string
      modelAd: string | null
      renkAd: string
      beden: string
    } | null
  }[]
  /** Sipariş kaleminin ilk rengi (kumaş grup renk sırasına göre). */
  ilkRenk?: string | null
  /** Fason kumaş bilgileri: istenen gramaj (18,4), ebat, top sayısı. */
  istenenGram?: number | string | null
  ebat?: string | null
  topSayisi?: number | null
  /** 134-Fasona Çıkış: tek satırın altındaki ham barkod/top detayları. */
  barkodDetaylari?: {
    id?: number
    sira?: number | null
    barkod?: string | null
    partiNo?: string | null
    topNo?: number | null
    kg?: number | string | null
    mt?: number | string | null
    adet?: number | string | null
    miktar?: number | string | null
    birim?: string | null
    kkFisNo?: string | null
    isEmriNo?: string | null
  }[]
  /** Fason fire'ı: sunucu hesaplar (brüt − net), readonly. */
  fire?: number | null
  /** Kalite kontrol gerekmez mi? (11-Fasondan Giriş). true ise kalem "Kalite Bekleyen" listesine girmez. */
  kaliteYapilmayacak?: boolean | null
  /** 11-Fasondan Giriş: KK barkodları bağlıysa kullanıcı girişi yerine KK toplamı gösterilir. */
  sanalAgirlik?: number | string | null
  sanalMetre?: number | string | null
  sanalAdet?: number | null
  sanalTopSayisi?: number | null
  kkBarkodVar?: boolean | null
  /**
   * Boyahane hedef rengi (Boyahane Renk Kartı, Renk.tip=2). varyant1 = sipariş/müşteri
   * rengi, varyant2 = baskı deseni (kartı yok, sonraki aşama) olarak ayrılmıştır.
   */
  boyahaneRenkId?: number | null
  bedenId?: number | null
  varyant1RenkId?: number | null
  varyant2RenkId?: number | null
  varyant1Renk?: { id: number; kod: string; ad: string } | null
  varyant2Renk?: { id: number; kod: string; ad: string } | null
  boyahaneRenk?: { id: number; kod: string; ad: string } | null
  beden?: { id: number; kod: string } | null
  malzeme?: { id: number; kod: string; ad: string; barkod?: string | null; tip?: number } | null
  /** Birleşmiş 202 talimat satırının sipariş/model dağılımı (salt-okunur). */
  tahsisler?: IrsaliyeKalemTahsis[]
  /** Serbest ham stoktan sipariş kalemine yapılan elle tahsisler (salt-okunur). */
  stokTahsisleri?: IrsaliyeKalemTahsis[]
  /** Satıra seçilen prosesler (İşlem kartları, sıralı). */
  islemler?: { islemId?: number; sira?: number; islem?: { id: number; kod: string; ad: string } | null }[]
  /** Kaydetmede/aktarımda taşınan proses listesi. */
  prosesler?: { islemId: number; ad?: string; sira?: number }[]
}

export interface IrsaliyeKalemTahsis {
  id?: number
  irsaliyeKalemId?: number
  siparisKalemId?: number | null
  siparisNo?: string | null
  modelKod?: string | null
  miktar: number | string | null
}

export type IrsaliyeFormData = Omit<Irsaliye, 'id' | 'kalemler'>

export const irsaliyeApi = {
  nextIrsaliyeNo: (irsaliyeTipi: string) =>
    api.get<{ irsaliyeNo: string }>(`/irsaliye/next-irsaliye-no?irsaliyeTipi=${encodeURIComponent(irsaliyeTipi)}`),
  list: () => api.get<Irsaliye[]>('/irsaliye'),
  get: (id: number) => api.get<Irsaliye>(`/irsaliye/${id}`),
  create: (data: IrsaliyeFormData & { kalemler?: IrsaliyeKalem[] }) =>
    api.post<Irsaliye>('/irsaliye', data),
  update: (id: number, data: Partial<IrsaliyeFormData> & { kalemler?: IrsaliyeKalem[] }) =>
    api.put<Irsaliye>(`/irsaliye/${id}`, data),
  remove: (id: number) => api.delete<void>(`/irsaliye/${id}`),
  setOnay: (id: number, onaylandi: boolean) =>
    api.put<Irsaliye>(`/irsaliye/${id}/onay`, { onaylandi }),
  setTamamlandi: (id: number, tamamlandi: boolean) =>
    api.put<Irsaliye>(`/irsaliye/${id}/tamamlandi`, { tamamlandi }),
  kaynakSiparisler: (id: number) =>
    api.get<{ id: number; irsaliyeNo: string | null; irsaliyeTipi: string; tamamlandi: boolean }[]>(`/irsaliye/${id}/kaynak-siparisler`),
}
