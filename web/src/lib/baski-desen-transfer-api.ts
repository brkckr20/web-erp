import { api } from './api'
import type { TransferSatir, TransferSonuc } from './transfer-types'

export const baskiDesenTransferApi = {
  import: (satirlar: TransferSatir[]) =>
    api.post<TransferSonuc>('/baski-desen-transfer/import', { satirlar }),
}
