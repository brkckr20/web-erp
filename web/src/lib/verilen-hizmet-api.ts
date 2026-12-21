import { api } from './api'

export interface VerilenHizmet {
  id: number
  kod: string
  ad: string
  erisimKodu: string | null
  ozelKod: string | null
  aciklama: string | null
  kullanimda: boolean
  createdAt?: string
  updatedAt?: string
}

export interface VerilenHizmetFormData {
  kod: string
  ad: string
  erisimKodu?: string | null
  ozelKod?: string | null
  aciklama?: string | null
  kullanimda?: boolean
}

export const verilenHizmetApi = {
  list: () => api.get<VerilenHizmet[]>('/verilen-hizmet'),
  getById: (id: number) => api.get<VerilenHizmet>(`/verilen-hizmet/${id}`),
  getByKod: (kod: string) =>
    api.get<VerilenHizmet>(`/verilen-hizmet/by-kod/${encodeURIComponent(kod)}`),
  create: (data: VerilenHizmetFormData) => api.post<VerilenHizmet>('/verilen-hizmet', data),
  update: (id: number, data: Partial<VerilenHizmetFormData>) =>
    api.put<VerilenHizmet>(`/verilen-hizmet/${id}`, data),
  remove: (id: number) => api.delete<void>(`/verilen-hizmet/${id}`),
}
