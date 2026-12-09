import type { DepoBarkodSatir } from './depo-bazli-stok-api'

export interface BarkodGrupSatir extends DepoBarkodSatir {
  _grup: true
  _key: string
  _children: DepoBarkodSatir[]
  _count: number
}

export type BarkodListeSatir = DepoBarkodSatir | BarkodGrupSatir

export function isBarkodGrup(r: BarkodListeSatir): r is BarkodGrupSatir {
  return (r as any)._grup === true
}

export function barkodGrupKey(r: DepoBarkodSatir): string {
  return [
    r.depoKod ?? '',
    r.malzemeKod ?? '',
    r.varyant1RenkId ?? '',
    r.varyant2RenkId ?? '',
    r.boyahaneRenkId ?? '',
    r.partiNo ?? '',
    r.birim ?? '',
  ].join('|')
}

export function kumuleBarkodlar(rows: DepoBarkodSatir[]): BarkodListeSatir[] {
  const map = new Map<string, DepoBarkodSatir[]>()
  for (const r of rows) {
    const k = barkodGrupKey(r)
    const arr = map.get(k)
    if (arr) arr.push(r)
    else map.set(k, [r])
  }
  const out: BarkodListeSatir[] = []
  for (const [k, arr] of map.entries()) {
    if (arr.length === 1) {
      out.push(arr[0])
      continue
    }
    const first = arr[0]
    out.push({
      ...first,
      barkod: `${arr.length} barkod`,
      topNo: null,
      kg: arr.reduce((s, x) => s + (Number(x.kg) || 0), 0),
      mt: arr.reduce((s, x) => s + (Number(x.mt) || 0), 0),
      adet: arr.reduce((s, x) => s + (Number(x.adet) || 0), 0),
      toplam: arr.reduce((s, x) => s + (Number(x.toplam) || 0), 0),
      kalan: arr.reduce((s, x) => s + (Number(x.kalan) || 0), 0),
      _grup: true,
      _key: k,
      _children: arr,
      _count: arr.length,
    })
  }
  return out
}

export function acilacakBarkodlar(rows: BarkodListeSatir[]): DepoBarkodSatir[] {
  const out: DepoBarkodSatir[] = []
  for (const r of rows) {
    if (isBarkodGrup(r)) out.push(...r._children)
    else out.push(r)
  }
  return out
}

export function kumuleDepoBarkodSatir(rows: DepoBarkodSatir[]): DepoBarkodSatir[] {
  const map = new Map<string, DepoBarkodSatir>()
  for (const r of rows) {
    const k = barkodGrupKey(r)
    const prev = map.get(k)
    if (!prev) { map.set(k, { ...r }); continue }
    map.set(k, {
      ...prev,
      barkod: null,
      topNo: null,
      kg: (Number(prev.kg) || 0) + (Number(r.kg) || 0),
      mt: (Number(prev.mt) || 0) + (Number(r.mt) || 0),
      adet: (Number(prev.adet) || 0) + (Number(r.adet) || 0),
      toplam: (Number(prev.toplam) || 0) + (Number(r.toplam) || 0),
      kalan: (Number(prev.kalan) || 0) + (Number(r.kalan) || 0),
    })
  }
  return [...map.values()]
}

export function kumuleBaslangicKalemler<T extends {
  malzemeKod: string; barkod?: string | null; partiNo?: string | null;
  varyant1RenkId?: number | null; depoKod?: string | null; birim?: string;
  kg?: number; mt?: number; adet?: number; netKg?: number | null; netMt?: number | null;
  miktar?: number; brutMiktar?: number | null; aciklama?: string;
}>(rows: T[]): T[] {
  const map = new Map<string, T>()
  for (const r of rows) {
    const k = [r.depoKod ?? '', r.malzemeKod ?? '', r.varyant1RenkId ?? '', r.partiNo ?? '', r.birim ?? ''].join('|')
    const prev = map.get(k)
    if (!prev) { map.set(k, { ...r }); continue }
    const n = { ...prev } as any
    if (typeof n.kg === 'number' || typeof r.kg === 'number') n.kg = (Number(n.kg) || 0) + (Number(r.kg) || 0)
    if (typeof n.mt === 'number' || typeof r.mt === 'number') n.mt = (Number(n.mt) || 0) + (Number(r.mt) || 0)
    if (typeof n.adet === 'number' || typeof r.adet === 'number') n.adet = (Number(n.adet) || 0) + (Number(r.adet) || 0)
    if (typeof n.netKg === 'number' || typeof r.netKg === 'number') n.netKg = (Number(n.netKg) || 0) + (Number((r as any).netKg) || 0)
    if (typeof n.netMt === 'number' || typeof r.netMt === 'number') n.netMt = (Number(n.netMt) || 0) + (Number((r as any).netMt) || 0)
    if (typeof n.miktar === 'number' || typeof r.miktar === 'number') n.miktar = (Number(n.miktar) || 0) + (Number(r.miktar) || 0)
    if (typeof n.brutMiktar === 'number' || typeof r.brutMiktar === 'number') n.brutMiktar = (Number(n.brutMiktar) || 0) + (Number((r as any).brutMiktar) || 0)
    n.barkod = undefined
    n.aciklama = [n.aciklama, r.aciklama].filter(Boolean).join(' | ').slice(0, 500)
    map.set(k, n)
  }
  return [...map.values()]
}

