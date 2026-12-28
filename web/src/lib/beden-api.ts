'use client'

import { api } from './api'

export interface Beden {
  id: number
  kod: string
  sira: number
  kullanimda: boolean
  createdAt: string
  updatedAt: string
}

export type BedenFormData = Omit<Beden, 'id' | 'createdAt' | 'updatedAt'>

export const bedenApi = {
  list: () => api.get<Beden[]>('/beden'),
  get: (id: number) => api.get<Beden>(`/beden/${id}`),
  create: (data: BedenFormData) => api.post<Beden>('/beden', data),
  update: (id: number, data: Partial<BedenFormData>) => api.put<Beden>(`/beden/${id}`, data),
  delete: (id: number) => api.delete<void>(`/beden/${id}`),
}

let bedenKodlariCache: Map<number, string> | null = null

export async function bedenKodlariGetir(): Promise<Map<number, string>> {
  if (bedenKodlariCache) return bedenKodlariCache
  try {
    const list = await bedenApi.list()
    bedenKodlariCache = new Map(list.map((b) => [b.id, b.kod]))
  } catch {
    return new Map()
  }
  return bedenKodlariCache
}

export function bedenKodlariTemizle() {
  bedenKodlariCache = null
}
