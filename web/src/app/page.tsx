'use client'

import { Button, Card, Row, Col } from 'antd'
import { ArrowRightOutlined } from '@ant-design/icons'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { depoApi } from '@/lib/depo-api'
import { dovizApi, getMerkezKurTipi, kurDegeri, type DovizKuruSatir, type KurTipi } from '@/lib/doviz-api'
import { irsaliyeApi, type Irsaliye } from '@/lib/irsaliye-api'
import { siparisApi } from '@/lib/siparis-api'

interface SonHareket {
  key: string
  id: number
  tarih: string | null
  fisNo: string
  fisTipi: string
  kaynak: 'İrsaliye' | 'Stok'
  cari: string
  kg: number
  mt: number
  adet: number
  tutar: number
}

// Tüm fişler (irsaliye + malzeme yönetim fişleri) irsaliye tablosuna yazılır.
// Backend'de /stok-hareket-fisi endpoint'i yok, o yüzden tek kaynak GET /irsaliye'dir.
const IRS_GIRIS = new Set(['1', '2', '3', '4', '5', '9', '11', '12', '10', '16', '17', '18', '40', '101', '20'])
const IRS_CIKIS = new Set(['8', '120', '121', '123', '134', '122', '124', '130', '131', '132', '135', '136', '137', '140', '99'])

const irsaliyeTipiMap: Record<string, string> = {
  '1': '1-Mal Alım İrsaliyesi','2': '2-Perakende Satış İade İrsaliyesi','3': '3-Toptan Satış İade İrsaliyesi','4': '4-Konsinye Çıkış İade İrsaliyesi','5': '5-Konsinye Giriş İrsaliyesi','6': '6-Fasona Giriş İrsaliyesi','7': '7-Alınan Fiyat Farkı İrsaliyesi','8': '8-Konsinye Satır İrsaliyesi','9': '9-Müstahsil İrsaliyesi','10': '10-Üretim Fişi','11': '11-Fasondan Giriş İrsaliyesi','12': '12-Fason Çıkış İade İrsaliyesi','16': '16-Sayım Fişi','17': '17-Depo Transfer Giriş','18': '18-Özel Fiş (Giriş)','20': '20-Karma Koli Üretim','21': '21-Karma Koli Sarf Bozma','22': '22-Alınan Hizmet İrsaliyesi','23': '23-Verilen Hizmet İadesi','40': '40-Üretimden İade','92': '92-Serbest Meslek Makbuzu','99': '99-Sayım Farkı Noksanı','101': '101-Sayım Farkı Fazlası','120': '120-Toptan Satış İrsaliyesi','121': '121-Perakende Satır İrsaliyesi','122': '122-Mal Alım İade İrsaliyesi','123': '123-Konsinye Çıkış İrsaliyesi','124': '124-Konsinye Giriş İade İrsaliyesi','125': '125-Fason Giriş İrsaliyesi','126': '126-Verilen Fiyat Farkı İrsaliyesi','130': '130-Sarf Fişi','131': '131-Fire Fişi','132': '132-Özel Fiş (Çıkış)','133': '133-Fasona Giriş İade İrsaliyesi','134': '134-Fasona Çıkış İrsaliyesi','135': '135-Transfer Çıkış','136': '136-Karma Koli Sarf','137': '137-Karma Koli Bozma','138': '138-Verilen Hizmet İrsaliyesi','139': '139-Alınan Hizmet İadesi','140': '140-Üretime Çıkış Fişi','192': '192-Serbest Meslek Makbuzu','201': '201-Satın Alma Siparişi','202': '202-Fason Talimatı'
}

const ayniAy = (d: string | null, now: Date) => {
  if (!d) return false
  const dt = new Date(d)
  if (isNaN(dt.getTime())) return false
  return dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth()
}

const formatTarihKisa = (d: string | null) => {
  if (!d) return '-'
  const dt = new Date(d)
  if (isNaN(dt.getTime())) return '-'
  return dt.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit' })
}

export default function Home() {
  const onFisAc = (info: { id: number; irsaliyeTipi: string; irsaliyeNo: string }) => {
    window.dispatchEvent(new CustomEvent('erp:open-fis', { detail: info }))
  }
  const [aktifDepo, setAktifDepo] = useState<number | null>(null)
  const [aktifSiparis, setAktifSiparis] = useState<number | null>(null)
  const [sonHareketler, setSonHareketler] = useState<SonHareket[]>([])
  const [hareketYukleniyor, setHareketYukleniyor] = useState(true)
  const [buAyGiris, setBuAyGiris] = useState<number | null>(null)
  const [buAyCikis, setBuAyCikis] = useState<number | null>(null)
  const [kurlar, setKurlar] = useState<DovizKuruSatir[]>([])
  const [kurTipi, setKurTipi] = useState<KurTipi>('satis')

  const yenile = useCallback(async (sessiz = false) => {
    if (!sessiz) setHareketYukleniyor(true)
    const [depoRes, kurRes, kurTipRes, siparisRes, irsaliyeRes] = await Promise.allSettled([
      depoApi.list(),
      dovizApi.getSonKurlar(),
      getMerkezKurTipi(),
      siparisApi.list(),
      irsaliyeApi.list(),
    ])

    if (depoRes.status === 'fulfilled') setAktifDepo(depoRes.value.filter((d) => d.durum).length)
    if (kurRes.status === 'fulfilled') setKurlar(kurRes.value)
    if (kurTipRes.status === 'fulfilled') setKurTipi(kurTipRes.value)
    if (siparisRes.status === 'fulfilled') {
      setAktifSiparis(siparisRes.value.filter((s) => !s.tamamlandi && s.durum !== 'kapatildi' && s.durum !== 'iptal').length)
    }

    if (irsaliyeRes.status === 'fulfilled') {
      const rows: SonHareket[] = []
      for (const i of irsaliyeRes.value as Irsaliye[]) {
        const kalemler = i.kalemler ?? []
        rows.push({
          key: `irsaliye-${i.id}`,
          id: i.id,
          tarih: i.irsaliyeTarihi,
          fisNo: i.irsaliyeNo,
          fisTipi: i.irsaliyeTipi,
          kaynak: 'İrsaliye',
          cari: i.cariHesap?.ad ?? i.cariHesap?.kod ?? '',
          kg: kalemler.reduce((a, k) => a + (Number(k.netAgirlik) || 0), 0),
          mt: kalemler.reduce((a, k) => a + (Number(k.netMetre) || 0), 0),
          adet: kalemler.reduce((a, k) => a + (Number(k.adet) || 0), 0),
          tutar: kalemler.reduce((a, k) => a + (Number(k.satirTutari) || 0), 0),
        })
      }
      rows.sort((a, b) => {
        const ta = a.tarih ? new Date(a.tarih).getTime() : 0
        const tb = b.tarih ? new Date(b.tarih).getTime() : 0
        return tb - ta
      })
      setSonHareketler(rows.slice(0, 20))
      const now = new Date()
      let giris = 0
      let cikis = 0
      for (const i of irsaliyeRes.value as Irsaliye[]) {
        if (!ayniAy(i.irsaliyeTarihi, now)) continue
        const tip = String(i.irsaliyeTipi)
        if (IRS_GIRIS.has(tip)) giris++
        else if (IRS_CIKIS.has(tip)) cikis++
      }
      setBuAyGiris(giris)
      setBuAyCikis(cikis)
    }
    setHareketYukleniyor(false)
  }, [])

  useEffect(() => {
    void yenile()
  }, [yenile])

  useEffect(() => {
    const onRefresh = () => { void yenile(true) }
    window.addEventListener('erp:dashboard-refresh', onRefresh)
    return () => window.removeEventListener('erp:dashboard-refresh', onRefresh)
  }, [yenile])

  const formatKur = (v: number | null) =>
    v == null ? '—' : v.toLocaleString('tr-TR', { minimumFractionDigits: 4, maximumFractionDigits: 4 })

  const stats = useMemo(() => {
    const usd = kurlar.find((k) => k.dovizKodu === 'USD')
    const eur = kurlar.find((k) => k.dovizKodu === 'EUR')
    const altTip: KurTipi = kurTipi === 'alis' ? 'satis' : 'alis'
    const altLabel = altTip === 'alis' ? 'Alış' : 'Satış'
    return [
      { label: 'Aktif Sipariş', value: aktifSiparis === null ? '—' : String(aktifSiparis), color: '#0ea5e9' },
      { label: 'Bu Ay Giriş', value: buAyGiris === null ? '—' : String(buAyGiris), color: '#10b981' },
      { label: 'Bu Ay Çıkış', value: buAyCikis === null ? '—' : String(buAyCikis), color: '#ef4444' },
      { label: 'Aktif Depo', value: aktifDepo === null ? '—' : String(aktifDepo), color: '#3b82f6' },
      {
        label: `USD${usd?.tarih ? ' · ' + formatTarihKisa(usd.tarih) : ''}`,
        value: formatKur(kurDegeri(usd, kurTipi)),
        sub: usd ? `${altLabel} ${formatKur(kurDegeri(usd, altTip))}` : undefined,
        color: '#8b5cf6',
      },
      {
        label: `EUR${eur?.tarih ? ' · ' + formatTarihKisa(eur.tarih) : ''}`,
        value: formatKur(kurDegeri(eur, kurTipi)),
        sub: eur ? `${altLabel} ${formatKur(kurDegeri(eur, altTip))}` : undefined,
        color: '#f59e0b',
      },
    ]
  }, [aktifDepo, aktifSiparis, buAyGiris, buAyCikis, kurlar, kurTipi])

  return (
    <div className="!p-3">
      <div className="!text-xs !font-semibold !text-[#6b7280] !uppercase !tracking-wider !mb-3">
        Yönetim Paneli
      </div>

      <Row gutter={[8, 8]}>
        {stats.map((s) => (
          <Col flex="1 1 0" key={s.label}>
            <Card
              className="!rounded-sm !shadow-none"
              styles={{ body: { padding: '10px 12px' } }}
            >
              <div className="!text-[10px] !text-[#9ca3af] !uppercase !tracking-wide !mb-1">
                {s.label}
              </div>
              <div className="!text-xl !font-bold" style={{ color: s.color }}>
                {s.value}
              </div>
              <div className="!text-[10px] !text-[#9ca3af] !mt-0.5">{'sub' in s ? (s.sub ?? ' ') : ' '}</div>
            </Card>
          </Col>
        ))}
      </Row>

      <Card
        className="!mt-3 !rounded-sm !shadow-none"
        styles={{ body: { padding: '10px 12px' } }}
      >
        <div className="!text-[11px] !text-[#9ca3af]">
          Sol menüden bir modül seçerek başlayın.
        </div>
      </Card>

      <Card
        className="!mt-3 !rounded-sm !shadow-none"
        styles={{ body: { padding: '10px 12px' } }}
      >
        <div className="!text-[10px] !font-semibold !text-[#6b7280] !uppercase !tracking-wider !mb-2">
          Son Hareketler
        </div>
        <table className="!w-full !text-[11px]">
          <thead>
            <tr className="!text-[#9ca3af] !border-b !border-gray-100">
              <th className="!text-left !font-medium !pb-1">Tarih</th>
              <th className="!text-left !font-medium !pb-1">Fiş No</th>
              <th className="!text-left !font-medium !pb-1">Fiş Tipi</th>
              <th className="!text-left !font-medium !pb-1">Cari</th>
              <th className="!text-right !font-medium !pb-1">Kg</th>
              <th className="!text-right !font-medium !pb-1">Mt</th>
              <th className="!text-right !font-medium !pb-1">Adet</th>
              <th className="!text-right !font-medium !pb-1">Tutar</th>
              <th className="!text-right !font-medium !pb-1 !w-[72px]"></th>
            </tr>
          </thead>
          <tbody>
            {hareketYukleniyor ? (
              <tr><td colSpan={9} className="!py-2 !text-center !text-[#9ca3af]">Yükleniyor...</td></tr>
            ) : sonHareketler.length === 0 ? (
              <tr><td colSpan={9} className="!py-2 !text-center !text-[#9ca3af]">Hareket bulunamadı</td></tr>
            ) : sonHareketler.map((row) => {
              const renk = row.kaynak === 'İrsaliye' ? '#10b981' : '#3b82f6'
              return (
              <tr key={row.key} className="!border-b !border-gray-50 hover:!bg-[#fafafa]">
                <td className="!py-1 !text-[#6b7280]">{formatTarihKisa(row.tarih)}</td>
                <td className="!py-1 !font-medium !text-[#374151]">{row.fisNo}</td>
                <td className="!py-1">
                  <span className="!text-[10px] !font-semibold !px-1.5 !py-0.5 !rounded" style={{ color: renk, backgroundColor: renk + '15' }}>
                    {irsaliyeTipiMap[row.fisTipi] ?? row.fisTipi}
                  </span>
                </td>
                <td className="!py-1 !text-[#374151]">{row.cari || '-'}</td>
                <td className="!py-1 !text-right">{row.kg ? row.kg.toFixed(2) : '-'}</td>
                <td className="!py-1 !text-right">{row.mt ? row.mt.toFixed(2) : '-'}</td>
                <td className="!py-1 !text-right">{row.adet ? String(row.adet) : '-'}</td>
                <td className="!py-1 !text-right !font-medium">{row.tutar ? row.tutar.toFixed(2) : '-'}</td>
                <td className="!py-1 !text-right">
                  <Button
                    size="small"
                    type="link"
                    icon={<ArrowRightOutlined />}
                    className="!text-[11px] !px-0 !h-auto"
                    onClick={() => onFisAc?.({ id: row.id, irsaliyeTipi: row.fisTipi, irsaliyeNo: row.fisNo })}
                  >
                    Detay
                  </Button>
                </td>
              </tr>
              )
            })}
          </tbody>
        </table>
      </Card>
    </div>
  )
}
