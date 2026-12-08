import { Body, Controller, Post } from '@nestjs/common'
import { BaskiDesenTransferService, type TransferSatir, type TransferSonuc } from './baski-desen-transfer.service'

@Controller('baski-desen-transfer')
export class BaskiDesenTransferController {
  constructor(private readonly service: BaskiDesenTransferService) {}

  @Post('import')
  importDesenler(@Body() body: { satirlar: TransferSatir[] }): Promise<TransferSonuc> {
    return this.service.importDesenler(body.satirlar ?? [])
  }
}
