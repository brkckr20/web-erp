export const BARKOD_KUMULE_KEY = 'malzemeYonetim.barkod.kumule'

export function getBarkodKumule(): boolean {
  if (typeof window === 'undefined') return false
  return localStorage.getItem(BARKOD_KUMULE_KEY) === '1'
}

export function setBarkodKumule(v: boolean) {
  localStorage.setItem(BARKOD_KUMULE_KEY, v ? '1' : '0')
}
