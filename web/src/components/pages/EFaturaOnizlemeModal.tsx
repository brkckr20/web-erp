'use client'

import { useEffect, useRef, useState } from 'react'
import { Modal, Button, Alert, Spin, App, Tag, Dropdown, Select } from 'antd'
import { PrinterOutlined, FilePdfOutlined, SendOutlined, CodeOutlined } from '@ant-design/icons'
import { toCanvas } from '@bwip-js/browser'
import { eFaturaApi, type EFaturaPayload } from '@/lib/e-fatura-api'
import { hataMetni } from '@/lib/hata'

interface EFaturaOnizlemeModalProps {
  open: boolean
  fisId: number | null
  onClose: () => void
  onChanged?: () => void
}

/**
 * Chrome 158 (17 Kasım 2026) tarayıcıdan XSLTProcessor'ı kaldırdı. Yerel motor
 * yoksa aynı API'yi sunan JS motoru (@tradik/xslt-processor) yüklenir.
 */
type XsltMotoru = {
  importStylesheet: (style: Node) => void
  transformToFragment: (source: Node, output: Document) => DocumentFragment | null
}

async function xsltMotoru(): Promise<new () => XsltMotoru> {
  if (typeof XSLTProcessor !== 'undefined') return XSLTProcessor as unknown as new () => XsltMotoru
  const mod = await import('@tradik/xslt-processor')
  return mod.XSLTProcessor as unknown as new () => XsltMotoru
}

/** iframe belgesi ilk karede hazır olmayabilir; kısa süre bekler. */
async function iframeBelgesi(iframe: HTMLIFrameElement | null, timeoutMs = 2000): Promise<Document | null> {
  if (!iframe) return null
  const bitis = performance.now() + timeoutMs
  for (;;) {
    const doc = iframe.contentDocument
    if (doc) return doc
    if (performance.now() > bitis) return null
    await new Promise((r) => setTimeout(r, 30))
  }
}

const durumRengi = (durum: string | null) => {
  if (durum === 'Dosya Gönderildi') return 'green'
  if (durum === 'İptal') return 'red'
  if (durum === 'Dosya Oluşturuldu') return 'blue'
  return 'default'
}

const VARSAYILAN_XSLT = 'IhracatFaturasi.xslt'

const turEtiketi = (tur: string | null) => {
  if (tur === 'E_FATURA') return 'e-Fatura'
  if (tur === 'E_ARSIV') return 'e-Arşiv'
  return '-'
}

export default function EFaturaOnizlemeModal({ open, fisId, onClose, onChanged }: EFaturaOnizlemeModalProps) {
  const { message } = App.useApp()
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [payload, setPayload] = useState<EFaturaPayload | null>(null)
  const [loading, setLoading] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [renderHata, setRenderHata] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [tasarimDegisiyor, setTasarimDegisiyor] = useState(false)

  const xslt = payload?.eFatura.xsltDosyaAdi || VARSAYILAN_XSLT

  useEffect(() => {
    if (!open || fisId == null) return
    let active = true
    setLoading(true)
    setPayload(null)
    setHata(null)
    setRenderHata(null)
    eFaturaApi
      .get(fisId)
      .then((p) => {
        if (active) setPayload(p)
      })
      .catch((e) => {
        if (active) setHata(hataMetni(e, 'e-Fatura yüklenemedi'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [open, fisId])

  // Saklanan XML, XSLT ile tarayıcıda HTML'e dönüştürülür (XSLT 1.0).
  useEffect(() => {
    const xml = payload?.eFatura.xml
    if (!open || !xml || !xslt || loading) return
    let active = true
    setRenderHata(null)
    let asama = 'tasarım dosyası okunamadı'
    ;(async () => {
      try {
        const res = await fetch(`/xslt/${encodeURI(xslt)}`, { cache: 'no-store' })
        if (!res.ok) throw new Error(`/xslt/${xslt} bulunamadı (HTTP ${res.status})`)
        const xsltText = await res.text()
        if (!active) return

        asama = 'e-Fatura XML ayrıştırılamadı'
        const xmlDoc = new DOMParser().parseFromString(xml, 'application/xml')
        if (xmlDoc.getElementsByTagName('parsererror').length > 0) {
          throw new Error('e-Fatura XML ayrıştırılamadı')
        }
        asama = `tasarım dosyası ayrıştırılamadı (${xslt})`
        const xsltDoc = new DOMParser().parseFromString(xsltText, 'application/xml')
        if (xsltDoc.getElementsByTagName('parsererror').length > 0) {
          throw new Error('XSLT dosyası ayrıştırılamadı')
        }

        asama = `tasarım motoru yüklenemedi (${xslt})`
        const Motor = await xsltMotoru()
        if (!active) return
        asama = `tasarım uygulanamadı (${xslt})`
        const processor = new Motor()
        processor.importStylesheet(xsltDoc)
        const doc = await iframeBelgesi(iframeRef.current)
        if (!active) return
        if (!doc) throw new Error('Önizleme alanı hazır değil')

        doc.open()
        doc.write(
          '<!doctype html><html><head><meta charset="utf-8"><style>' +
            '@page{size:A4;margin:10mm}' +
            'html,body{margin:0;padding:0;background:#fff}' +
            'body{font-family:Arial,Helvetica,sans-serif;color:#000}' +
            'img{max-width:100%}' +
            '</style></head><body></body></html>',
        )
        doc.close()
        const frag = processor.transformToFragment(xmlDoc, doc)
        if (!frag) throw new Error('dönüşüm sonucu boş')
        const govde = doc.body ?? doc.documentElement
        if (!govde) throw new Error('Önizleme gövdesi oluşturulamadı')
        govde.replaceChildren(doc.importNode(frag, true))

        for (const el of Array.from(doc.querySelectorAll('canvas[data-qr]'))) {
          const veri = el.getAttribute('data-qr')
          if (!veri) continue
          try {
            toCanvas(el as HTMLCanvasElement, { bcid: 'qrcode', text: veri, scale: 3 })
          } catch {
            // karekod üretilemediyse önizleme devam eder
          }
        }
      } catch (e) {
        if (active) setRenderHata(`${asama}: ${hataMetni(e, 'bilinmeyen hata')}`)
      }
    })()
    return () => {
      active = false
    }
  }, [open, payload?.eFatura.xml, xslt, loading])

  const xmlVar = Boolean(payload?.eFatura.xml)
  const belgeNo = payload?.eFatura.eFaturaNo ?? null
  const durum = payload?.eFatura.durum ?? null
  const gonderildi = durum === 'Dosya Gönderildi'
  const iptalMi = durum === 'İptal'
  const olusturuldu = Boolean(belgeNo) && !iptalMi
  const hazir = olusturuldu && xmlVar && !renderHata

  const tasarimSecenekleri = (() => {
    const liste = (payload?.tasarimlar ?? []).map((t) => ({
      value: t.xsltDosyaAdi,
      label: `${t.ad} (${t.xsltDosyaAdi})${t.varsayilan ? ' ★' : ''}`,
    }))
    if (!liste.some((t) => t.value === xslt)) {
      liste.push({ value: xslt, label: `${xslt} (varsayılan)` })
    }
    return liste
  })()

  const tasarimDegistir = async (yeniXslt: string) => {
    if (fisId == null || !payload || yeniXslt === xslt) return
    setTasarimDegisiyor(true)
    try {
      const p = await eFaturaApi.tasarimSec(fisId, yeniXslt)
      setPayload(p)
      onChanged?.()
    } catch (e) {
      message.error(hataMetni(e))
    } finally {
      setTasarimDegisiyor(false)
    }
  }

  const gonder = async () => {
    if (fisId == null) return
    setSending(true)
    try {
      const p = await eFaturaApi.gonder(fisId)
      setPayload(p)
      message.success('e-Fatura gönderildi (simülasyon)')
      onChanged?.()
    } catch (e) {
      message.error(hataMetni(e))
    } finally {
      setSending(false)
    }
  }

  const xmlKopyala = async () => {
    const xml = payload?.eFatura.xml
    if (!xml) return
    try {
      await navigator.clipboard.writeText(xml)
      message.success('XML panoya kopyalandı')
    } catch {
      message.error('XML panoya kopyalanamadı')
    }
  }

  const xmlIndir = () => {
    const xml = payload?.eFatura.xml
    if (!xml) return
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${payload?.eFatura.eFaturaNo || 'e-fatura'}.xml`
    a.click()
    URL.revokeObjectURL(url)
  }

  const xmlMenuItems = [
    { key: 'kopyala', label: 'Panoya Kopyala', disabled: !xmlVar, onClick: xmlKopyala },
    { key: 'indir', label: 'XML İndir', disabled: !xmlVar, onClick: xmlIndir },
  ]

  const yazdir = (pdf: boolean) => {
    const win = iframeRef.current?.contentWindow
    if (!win) return
    if (pdf) message.info('Yazdırma penceresinde hedef olarak "PDF olarak kaydet"i seçin')
    win.focus()
    win.print()
  }

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="e-Fatura Önizleme"
      width="82%"
      style={{ top: 24 }}
      destroyOnHidden
      styles={{ body: { padding: 0 } }}
      afterClose={() => {
        setPayload(null)
        setHata(null)
        setRenderHata(null)
      }}
      footer={[
        <Button key="yazdir" icon={<PrinterOutlined />} disabled={!hazir} onClick={() => yazdir(false)}>
          Yazdır
        </Button>,
        <Button key="pdf" icon={<FilePdfOutlined />} disabled={!hazir} onClick={() => yazdir(true)}>
          PDF olarak kaydet
        </Button>,
        <Button
          key="gonder"
          type="primary"
          icon={<SendOutlined />}
          disabled={!hazir || gonderildi}
          loading={sending}
          onClick={gonder}
        >
          Gönder
        </Button>,
        <Button key="kapat" onClick={onClose}>
          Kapat
        </Button>,
      ]}
    >
      <div className="!flex !flex-col" style={{ height: '72vh' }}>
        <div className="!border-b !border-gray-200 !bg-[#fafafa] !px-3 !py-2 !flex !flex-wrap !gap-x-5 !gap-y-1 !items-center !flex-shrink-0">
          <div className="!flex !items-center !gap-1.5">
            <span className="!text-[10px] !text-[#9ca3af] !uppercase">Fatura</span>
            <span className="!text-[11px] !font-semibold">{payload?.fis.fisNo || '-'}</span>
          </div>
          <div className="!flex !items-center !gap-1.5">
            <span className="!text-[10px] !text-[#9ca3af] !uppercase">Cari</span>
            <span className="!text-[11px] !font-semibold">{payload?.fis.cariAd || '-'}</span>
          </div>
          <div className="!flex !items-center !gap-1.5">
            <span className="!text-[10px] !text-[#9ca3af] !uppercase">Belge No</span>
            <span className="!text-[11px] !font-semibold !text-[#f57c00]">{payload?.eFatura.eFaturaNo || '-'}</span>
          </div>
          <div className="!flex !items-center !gap-1.5">
            <span className="!text-[10px] !text-[#9ca3af] !uppercase">Tür</span>
            <span className="!text-[11px] !font-semibold">{turEtiketi(payload?.eFatura.eFaturaTuru ?? null)}</span>
          </div>
          <div className="!flex !items-center !gap-1.5">
            <span className="!text-[10px] !text-[#9ca3af] !uppercase">Durum</span>
            {payload?.eFatura.durum ? (
              <Tag color={durumRengi(payload.eFatura.durum)} className="!text-[10px] !m-0">
                {payload.eFatura.durum}
              </Tag>
            ) : (
              <span className="!text-[11px]">-</span>
            )}
          </div>
          <div className="!ml-auto !flex !items-center !gap-2">
            <span className="!text-[10px] !text-[#9ca3af] !uppercase">Tasarım</span>
            <Select
              size="small"
              value={xslt}
              options={tasarimSecenekleri}
              onChange={tasarimDegistir}
              disabled={!olusturuldu || !xmlVar || tasarimDegisiyor}
              loading={tasarimDegisiyor}
              showSearch
              optionFilterProp="label"
              className="!min-w-[260px] !text-[11px]"
              popupMatchSelectWidth={false}
            />
            <Dropdown menu={{ items: xmlMenuItems }} trigger={['click']}>
              <Button size="small" icon={<CodeOutlined />} disabled={!xmlVar}>
                XML
              </Button>
            </Dropdown>
          </div>
        </div>

        {hata ? (
          <div className="!p-4">
            <Alert type="error" showIcon title="e-Fatura yüklenemedi" description={hata} />
          </div>
        ) : loading ? (
          <div className="!flex-1 !flex !items-center !justify-center">
            <Spin />
          </div>
        ) : !xmlVar ? (
          <div className="!flex-1 !flex !flex-col !items-center !justify-center !gap-3">
            <div className="!text-[12px] !text-[#6b7280]">
              {olusturuldu
                ? 'Bu belgenin XML içeriği yok.'
                : 'Bu fatura için henüz e-Fatura / e-Arşiv oluşturulmadı.'}
            </div>
          </div>
        ) : renderHata ? (
          <div className="!p-4">
            <Alert type="warning" showIcon title="Tasarım uygulanamadı" description={renderHata} />
          </div>
        ) : (
          <iframe ref={iframeRef} title="e-Fatura" className="!flex-1 !w-full !border-0" />
        )}
      </div>
    </Modal>
  )
}
