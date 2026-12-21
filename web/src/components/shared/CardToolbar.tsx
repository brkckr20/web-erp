'use client'

import { Button, Tooltip } from 'antd'
import {
  PlusOutlined,
  SaveOutlined,
  StepBackwardOutlined,
  StepForwardOutlined,
  DeleteOutlined,
  PrinterOutlined,
} from '@ant-design/icons'
import { useSekmeYetkisi } from '@/context/SekmeYetkiContext'
import { YETKI_YOK, type EkranIslemi } from '@/lib/yetki'

// Buton → gerekli ekran işlemi. Menüde karşılığı olmayan sekmede kısıt uygulanmaz.
// Ekranı göremeyen kullanıcıya buton hiç gösterilmez; ekranı görüp işlemi yapamayana
// buton pasif + gerekçe gösterilir.
const BUTON_ISLEMI: Record<string, EkranIslemi> = {
  new: 'kaydet',
  save: 'kaydet',
  delete: 'sil',
  report: 'goruntule',
  'kur-farki': 'kaydet',
}

export interface ToolbarButton {
  key: string
  label: string
  icon?: React.ReactNode
  onClick: () => void
  disabled?: boolean
  danger?: boolean
  type?: 'default' | 'primary'
  hidden?: boolean
  /** Dikkat vurgusu (ör. kaydedilmemiş değişiklik): kırmızı ring. */
  accent?: boolean
}

const defaultIconMap: Record<string, React.ReactNode> = {
  new: <PlusOutlined />,
  save: <SaveOutlined />,
  previous: <StepBackwardOutlined />,
  next: <StepForwardOutlined />,
  delete: <DeleteOutlined />,
  report: <PrinterOutlined />,
}

export function createToolbarButtons(
  handlers: {
    onNew?: () => void
    onSave?: () => void
    onPrevious?: () => void
    onNext?: () => void
    onDelete?: () => void
    onReport?: () => void
  },
  overrides?: Partial<Record<string, Partial<Omit<ToolbarButton, 'key'>>>>,
): ToolbarButton[] {
  const defs: { key: string; label: string; type?: 'default' | 'primary'; danger?: boolean; condition?: boolean }[] = [
    { key: 'new', label: 'Yeni' },
    { key: 'save', label: 'Kaydet', type: 'primary' },
    { key: 'previous', label: 'Önceki' },
    { key: 'next', label: 'Sonraki' },
    { key: 'report', label: 'Rapor' },
    { key: 'delete', label: 'Sil', danger: true },
  ]

  const handlerMap: Record<string, () => void> = {
    new: handlers.onNew ?? (() => {}),
    save: handlers.onSave ?? (() => {}),
    previous: handlers.onPrevious ?? (() => {}),
    next: handlers.onNext ?? (() => {}),
    report: handlers.onReport ?? (() => {}),
    delete: handlers.onDelete ?? (() => {}),
  }

  return defs.map((def) => {
    const override = overrides?.[def.key]
    return {
      key: def.key,
      label: override?.label ?? def.label,
      icon: override?.icon ?? defaultIconMap[def.key],
      onClick: override?.onClick ?? handlerMap[def.key],
      disabled: override?.disabled ?? false,
      danger: override?.danger ?? def.danger ?? false,
      type: override?.type ?? def.type ?? 'default',
      hidden: override?.hidden ?? !handlerMap[def.key],
      accent: override?.accent ?? false,
    }
  })
}

interface CardToolbarProps {
  buttons: ToolbarButton[]
  className?: string
}

export default function CardToolbar({ buttons, className = '' }: CardToolbarProps) {
  const yetki = useSekmeYetkisi()
  const ekranGorunur = yetki('goruntule')
  return (
    <div className={`!flex !items-center !gap-1.5 !px-3 !py-1.5 !border-b !border-gray-200 !bg-[#F8F8F8] ${className}`}>
      {buttons
        .filter((b) => !b.hidden && ekranGorunur)
        .map((btn) => {
          const islem = BUTON_ISLEMI[btn.key]
          const izinli = !islem || yetki(islem)
          const dugme = (
            <Button
              type={btn.type}
              size="small"
              icon={btn.icon}
              onClick={btn.onClick}
              disabled={btn.disabled || !izinli}
              danger={btn.danger}
              className={`!text-[11px] !h-[26px] ${btn.accent ? '!ring-2 !ring-[#ef4444]/60 !border-[#ef4444]' : ''}`}
            >
              {btn.label}
            </Button>
          )
          return (
            <span key={btn.key} className="!inline-flex">
              {izinli ? (
                dugme
              ) : (
                <Tooltip title={YETKI_YOK}>
                  <span className="!inline-flex">{dugme}</span>
                </Tooltip>
              )}
            </span>
          )
        })}
    </div>
  )
}
