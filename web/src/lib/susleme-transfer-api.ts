import { api } from './api'
import type { TransferSatir, TransferSonuc } from './transfer-types'

export const suslemeTransferApi = {
  import: (satirlar: TransferSatir[]) =>
    api.post<TransferSonuc>('/susleme-transfer/import', { satirlar }),
}
