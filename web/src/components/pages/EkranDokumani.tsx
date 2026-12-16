'use client'

import { useMemo, useState } from 'react'
import { App, Button } from 'antd'
import { FilePdfOutlined } from '@ant-design/icons'
import { modules, type Module } from '@/data/modules'
import {
  EKRAN_BILGILERI,
  MODUL_ACIKLAMALARI,
  type AlanBilgisi,
  type ButonBilgisi,
  type EkranBilgisi,
} from '@/data/ekran-dokumani'
import { generatePdf } from '@/lib/reports/pdf-common'

const KONUM_ETIKET: Record<ButonBilgisi['konum'], string> = {
  toolbar: 'Araç çubuğu',
  form: 'Form',
  grid: 'Liste',
  modal: 'Modal',
  'sag-tik': 'Sağ tık',
}

const ALAN_TIP_ETIKET: Record<NonNullable<AlanBilgisi['tip']>, string> = {
  input: 'Metin',
  select: 'Seçim',
  date: 'Tarih',
  number: 'Sayı',
  checkbox: 'Onay',
  'grid-kolonu': 'Liste kolonu',
  diger: 'Diğer',
}

const ekranBilgisi = (modul: string, ekran: string): EkranBilgisi | undefined =>
  EKRAN_BILGILERI[`${modul}/${ekran}`]

const butonlarAyrik = (bilgi?: EkranBilgisi) => ({
  butonlar: bilgi?.butonlar?.filter((b) => b.konum !== 'sag-tik') ?? [],
  menu: bilgi?.butonlar?.filter((b) => b.konum === 'sag-tik') ?? [],
})

const alanSatiri = (a: AlanBilgisi) =>
  `${a.ad}${a.tip ? ` (${ALAN_TIP_ETIKET[a.tip]})` : ''}: ${a.neYapar}` +
  (a.neredeKullanilir ? ` Kullanıldığı yer: ${a.neredeKullanilir}.` : '') +
  (a.zorunlu ? ' Zorunlu.' : '')

const butonSatiri = (b: ButonBilgisi) =>
  `${b.ad} [${KONUM_ETIKET[b.konum]}]: ${b.neYapar}` + (b.hangiDurumda ? ` Durum: ${b.hangiDurumda}.` : '')

function pdfIcerik(moduller: Module[]) {
  const icerik: any[] = []
  for (const mod of moduller) {
    icerik.push({ text: mod.label, style: 'modul' })
    if (MODUL_ACIKLAMALARI[mod.key]) icerik.push({ text: MODUL_ACIKLAMALARI[mod.key], style: 'modulAciklama' })
    for (const kat of mod.categories) {
      icerik.push({ text: kat.title, style: 'kategori' })
      for (const item of kat.items) {
        const bilgi = ekranBilgisi(mod.key, item.key)
        icerik.push({ text: item.label, style: 'ekran' })
        icerik.push({ text: bilgi?.aciklama ?? 'Açıklama eklenmedi.', style: 'aciklama' })
        if (bilgi?.detay) icerik.push({ text: bilgi.detay, style: 'detay' })
        if (bilgi?.alanlar?.length) {
          icerik.push({ text: 'Alanlar', style: 'altBaslik' })
          icerik.push({ ul: bilgi.alanlar.map(alanSatiri), style: 'liste' })
        }
        if (bilgi?.butonlar?.length) {
          icerik.push({ text: 'Butonlar / Menü', style: 'altBaslik' })
          icerik.push({ ul: bilgi.butonlar.map(butonSatiri), style: 'liste' })
        }
      }
    }
  }
  return icerik
}

const pdfStilleri = {
  baslik: { fontSize: 16, bold: true, color: '#333333' },
  tarih: { fontSize: 9, color: '#6b7280', margin: [0, 2, 0, 14] as [number, number, number, number] },
  modul: { fontSize: 13, bold: true, color: '#FF9933', margin: [0, 12, 0, 2] as [number, number, number, number] },
  modulAciklama: { fontSize: 9, italics: true, color: '#374151', margin: [0, 0, 0, 4] as [number, number, number, number] },
  kategori: { fontSize: 10, bold: true, color: '#111827', margin: [0, 6, 0, 2] as [number, number, number, number] },
  ekran: { fontSize: 10, bold: true, color: '#374151', margin: [0, 3, 0, 0] as [number, number, number, number] },
  aciklama: { fontSize: 9, color: '#4b5563' },
  detay: { fontSize: 8.5, color: '#6b7280', italics: true, margin: [10, 1, 0, 0] as [number, number, number, number] },
  altBaslik: { fontSize: 8.5, bold: true, color: '#9ca3af', margin: [10, 3, 0, 1] as [number, number, number, number] },
  liste: { fontSize: 8.5, color: '#4b5563', margin: [18, 0, 0, 0] as [number, number, number, number] },
}

function Tablo({ basliklar, satirlar }: { basliklar: string[]; satirlar: React.ReactNode[][] }) {
  return (
    <div className="!overflow-x-auto">
      <table className="!w-full !text-[11px] !border-collapse">
        <thead>
          <tr className="!bg-gray-50 !text-[#6b7280] !text-left">
            {basliklar.map((b) => (
              <th key={b} className="!border !border-gray-200 !px-2 !py-1 !font-semibold !whitespace-nowrap">
                {b}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {satirlar.map((satir, i) => (
            <tr key={i} className="!align-top hover:!bg-gray-50">
              {satir.map((hucre, j) => (
                <td key={j} className="!border !border-gray-200 !px-2 !py-1 !text-[#374151]">
                  {hucre}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function EkranDokumani() {
  const { message } = App.useApp()
  const [seciliModul, setSeciliModul] = useState(modules[0]?.key ?? '')
  const [seciliEkran, setSeciliEkran] = useState<string>(modules[0]?.categories[0]?.items[0]?.key ?? '')
  const [sekme, setSekme] = useState('genel')
  const [pdfAliniyor, setPdfAliniyor] = useState(false)

  const modul = useMemo(() => modules.find((m) => m.key === seciliModul) ?? modules[0], [seciliModul])
  const ekran = useMemo(() => {
    const item = modul?.categories.flatMap((c) => c.items).find((i) => i.key === seciliEkran)
    return item ?? modul?.categories[0]?.items[0]
  }, [modul, seciliEkran])
  const bilgi = modul && ekran ? ekranBilgisi(modul.key, ekran.key) : undefined
  const { butonlar, menu } = butonlarAyrik(bilgi)

  const modulSec = (key: string) => {
    setSeciliModul(key)
    const m = modules.find((x) => x.key === key)
    setSeciliEkran(m?.categories[0]?.items[0]?.key ?? '')
    setSekme('genel')
  }

  const ekranSec = (key: string) => {
    setSeciliEkran(key)
    setSekme('genel')
  }

  const pdfAl = async (moduller: Module[], dosyaAdi: string, baslik: string) => {
    setPdfAliniyor(true)
    try {
      await generatePdf(
        {
          pageSize: 'A4',
          pageMargins: [40, 40, 40, 40],
          info: { title: baslik },
          defaultStyle: { font: 'Roboto' },
          content: [
            { text: baslik, style: 'baslik' },
            { text: `Oluşturma: ${new Date().toLocaleString('tr-TR')}`, style: 'tarih' },
            ...pdfIcerik(moduller),
          ],
          styles: pdfStilleri,
        },
        dosyaAdi,
      )
    } catch {
      message.error('PDF oluşturulamadı')
    } finally {
      setPdfAliniyor(false)
    }
  }

  const modulPdf = () => {
    if (!modul) return
    pdfAl([modul], `ekran-dokumani-${modul.key}.pdf`, `Ekran Dokümanı - ${modul.label}`)
  }

  const tumPdf = () => pdfAl(modules, 'ekran-dokumani-tumu.pdf', 'Ekran Dokümanı')

  const sekmeler = [
    { key: 'genel', label: 'Genel' },
    { key: 'alanlar', label: `Alanlar (${bilgi?.alanlar?.length ?? 0})` },
    { key: 'butonlar', label: `Butonlar (${butonlar.length})` },
    { key: 'menu', label: `Sağ Tık (${menu.length})` },
  ]

  return (
    <div className="!h-full !flex !flex-col">
      <div className="!flex !items-center !justify-between !px-3 !py-2 !border-b !border-gray-200 !bg-white !flex-shrink-0">
        <div className="!text-[10px] !font-semibold !text-[#9ca3af] !uppercase !tracking-wider">
          Ekran Dokümanı
        </div>
        <div className="!flex !items-center !gap-1.5">
          <Button size="small" icon={<FilePdfOutlined />} loading={pdfAliniyor} onClick={modulPdf}>
            Modülü PDF
          </Button>
          <Button size="small" type="primary" icon={<FilePdfOutlined />} loading={pdfAliniyor} onClick={tumPdf}>
            Tümünü PDF
          </Button>
        </div>
      </div>

      <div className="!flex-1 !flex !min-h-0 !bg-white">
        <div className="!w-52 !border-r !border-gray-200 !overflow-y-auto !flex-shrink-0">
          {modules.map((m) => (
            <button
              key={m.key}
              onClick={() => modulSec(m.key)}
              className={
                '!w-full !text-left !px-3 !py-2 !text-[11px] !border-b !border-gray-100 ' +
                (m.key === seciliModul
                  ? '!bg-[#FFF4E5] !text-[#FF9933] !font-semibold'
                  : '!bg-white !text-[#333] hover:!bg-gray-50')
              }
            >
              <span className="!mr-1">{m.icon}</span>
              {m.label}
            </button>
          ))}
        </div>

        <div className="!w-64 !border-r !border-gray-200 !overflow-y-auto !flex-shrink-0">
          {modul?.categories.map((kat) => (
            <div key={kat.title}>
              <div className="!px-3 !pt-2 !pb-1 !text-[9px] !font-bold !uppercase !tracking-wider !text-[#9ca3af]">
                {kat.title}
              </div>
              {kat.items.map((item) => (
                <button
                  key={item.key}
                  onClick={() => ekranSec(item.key)}
                  className={
                    '!w-full !text-left !px-4 !py-1.5 !text-[11px] ' +
                    (item.key === ekran?.key
                      ? '!bg-[#FFF4E5] !text-[#FF9933] !font-semibold'
                      : '!text-[#333] hover:!bg-gray-50')
                  }
                >
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </div>

        <div className="!flex-1 !min-w-0 !overflow-y-auto !p-4">
          {modul && ekran ? (
            <div className="!max-w-4xl">
              <div className="!text-[10px] !uppercase !tracking-wider !text-[#9ca3af]">{modul.label}</div>
              <div className="!text-[16px] !font-semibold !text-[#333] !mb-2">{ekran.label}</div>

              <div className="!flex !items-center !gap-1 !mb-3 !border-b !border-gray-200">
                {sekmeler.map((s) => (
                  <button
                    key={s.key}
                    onClick={() => setSekme(s.key)}
                    className={
                      '!px-3 !py-1.5 !text-[11px] !border-b-2 -!mb-px ' +
                      (s.key === sekme
                        ? '!border-[#FF9933] !text-[#FF9933] !font-semibold'
                        : '!border-transparent !text-[#6b7280] hover:!text-[#333]')
                    }
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {sekme === 'genel' && (
                <div className="!space-y-3">
                  <div className="!text-[12px] !text-[#4b5563]">{bilgi?.aciklama ?? 'Açıklama eklenmedi.'}</div>
                  {bilgi?.detay && (
                    <div className="!border !border-gray-200 !rounded-sm !p-3 !bg-gray-50 !text-[11px] !text-[#374151]">
                      {bilgi.detay}
                    </div>
                  )}
                  <div className="!text-[10px] !text-[#9ca3af]">
                    Ekran anahtarı: {modul.key}/{ekran.key}
                  </div>
                </div>
              )}

              {sekme === 'alanlar' &&
                (bilgi?.alanlar?.length ? (
                  <Tablo
                    basliklar={['Alan', 'Tip', 'Ne yapar', 'Nerede kullanılır', 'Zorunlu']}
                    satirlar={bilgi.alanlar.map((a) => [
                      <div key="ad">
                        <div className="!font-semibold">{a.ad}</div>
                        {a.anahtar && <div className="!text-[9px] !text-[#9ca3af]">{a.anahtar}</div>}
                      </div>,
                      a.tip ? ALAN_TIP_ETIKET[a.tip] : '-',
                      a.neYapar,
                      a.neredeKullanilir ?? '-',
                      a.zorunlu ? 'Evet' : '-',
                    ])}
                  />
                ) : (
                  <BosMesaj />
                ))}

              {sekme === 'butonlar' &&
                (butonlar.length ? (
                  <Tablo
                    basliklar={['Buton', 'Konum', 'Ne yapar', 'Durum']}
                    satirlar={butonlar.map((b) => [
                      <span key="ad" className="!font-semibold">{b.ad}</span>,
                      KONUM_ETIKET[b.konum],
                      b.neYapar,
                      b.hangiDurumda ?? '-',
                    ])}
                  />
                ) : (
                  <BosMesaj />
                ))}

              {sekme === 'menu' &&
                (menu.length ? (
                  <Tablo
                    basliklar={['Menü Öğesi', 'Ne yapar', 'Durum']}
                    satirlar={menu.map((b) => [
                      <span key="ad" className="!font-semibold">{b.ad}</span>,
                      b.neYapar,
                      b.hangiDurumda ?? '-',
                    ])}
                  />
                ) : (
                  <BosMesaj />
                ))}
            </div>
          ) : (
            <div className="!text-[11px] !text-[#9ca3af]">Soldan bir modül ve ekran seçin.</div>
          )}
        </div>
      </div>
    </div>
  )
}

function BosMesaj() {
  return (
    <div className="!text-[11px] !text-[#9ca3af]">
      Bu ekran için alan/buton açıklaması henüz eklenmedi.
    </div>
  )
}
