'use client'

import { useEffect, useRef } from 'react'

interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  placeholder?: string
  minHeight?: number
}

const IZINLI_ETIKETLER = new Set([
  'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'BR', 'DIV', 'P', 'SPAN',
  'UL', 'OL', 'LI', 'BLOCKQUOTE', 'H1', 'H2', 'H3', 'H4', 'SUB', 'SUP',
])

function sanitizeHtml(html: string): string {
  if (!html || typeof document === 'undefined') return html || ''
  const kap = document.createElement('div')
  kap.innerHTML = html

  const temizle = (el: HTMLElement): Node[] => {
    const sonuc: Node[] = []
    Array.from(el.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        sonuc.push(child)
        return
      }
      if (child.nodeType !== Node.ELEMENT_NODE) return
      const cocuk = child as HTMLElement
      const tag = cocuk.tagName.toUpperCase()
      if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META'].includes(tag)) return
      const temizCocuklar = temizle(cocuk)
      if (IZINLI_ETIKETLER.has(tag)) {
        const yeni = document.createElement(tag.toLowerCase())
        temizCocuklar.forEach((n) => yeni.appendChild(n))
        sonuc.push(yeni)
      } else {
        sonuc.push(...temizCocuklar)
      }
    })
    return sonuc
  }

  const yeniKap = document.createElement('div')
  temizle(kap).forEach((n) => yeniKap.appendChild(n))
  return yeniKap.innerHTML
}

const ARACLAR: { cmd: string; etiket: string; baslik: string }[] = [
  { cmd: 'bold', etiket: 'K', baslik: 'Kalın' },
  { cmd: 'italic', etiket: 'İ', baslik: 'İtalik' },
  { cmd: 'underline', etiket: 'A', baslik: 'Altı Çizili' },
  { cmd: 'strikeThrough', etiket: 'S', baslik: 'Üstü Çizili' },
  { cmd: 'insertUnorderedList', etiket: '• Liste', baslik: 'Madde İşaretli Liste' },
  { cmd: 'insertOrderedList', etiket: '1. Liste', baslik: 'Numaralı Liste' },
  { cmd: 'removeFormat', etiket: 'Temizle', baslik: 'Biçimi Temizle' },
]

export default function RichTextEditor({
  value,
  onChange,
  placeholder = '',
  minHeight = 200,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = editorRef.current
    if (!el) return
    if (el.innerHTML === value) return
    el.innerHTML = sanitizeHtml(value || '')
  }, [value])

  const komut = (cmd: string) => {
    const el = editorRef.current
    if (!el) return
    el.focus()
    try {
      document.execCommand('styleWithCSS', false, 'false')
      document.execCommand(cmd, false)
    } catch { void 0 }
    onChange(el.innerHTML)
  }

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault()
    const metin = e.clipboardData.getData('text/plain')
    try {
      document.execCommand('insertText', false, metin)
    } catch { void 0 }
    onChange(editorRef.current?.innerHTML ?? '')
  }

  return (
    <div className="!flex !flex-col !h-full !min-h-0">
      <style>{`
        .rte-editor { outline: none; padding: 10px; font-size: 12px; line-height: 1.5; color: #333; overflow-y: auto; }
        .rte-editor:empty:before { content: attr(data-placeholder); color: #9ca3af; pointer-events: none; }
        .rte-editor ul { list-style: disc; padding-left: 20px; margin: 4px 0; }
        .rte-editor ol { list-style: decimal; padding-left: 20px; margin: 4px 0; }
        .rte-editor h1 { font-size: 18px; font-weight: 700; margin: 6px 0; }
        .rte-editor h2 { font-size: 16px; font-weight: 700; margin: 6px 0; }
        .rte-editor h3 { font-size: 14px; font-weight: 600; margin: 6px 0; }
        .rte-editor p { margin: 4px 0; }
        .rte-editor blockquote { border-left: 3px solid #d1d5db; padding-left: 8px; color: #6b7280; margin: 4px 0; }
      `}</style>
      <div className="!flex !items-center !gap-1 !flex-wrap !border-b !border-gray-200 !bg-gray-50 !px-2 !py-1 !shrink-0">
        {ARACLAR.map((arac) => (
          <button
            key={arac.cmd}
            type="button"
            title={arac.baslik}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => komut(arac.cmd)}
            className="!text-[11px] !px-2 !py-0.5 !border !border-gray-300 !rounded-sm !bg-white hover:!bg-gray-100 !text-[#333] !cursor-pointer"
          >
            {arac.etiket}
          </button>
        ))}
      </div>
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        className="rte-editor !flex-1 !min-h-0"
        style={{ minHeight }}
        onInput={(e) => onChange((e.currentTarget as HTMLDivElement).innerHTML)}
        onPaste={handlePaste}
      />
    </div>
  )
}
