import { Controller, Post, Body } from '@nestjs/common'
import { SuslemeTransferService, TransferSatir, TransferSonuc } from './susleme-transfer.service'

@Controller('susleme-transfer')
export class SuslemeTransferController {
  constructor(private readonly suslemeTransferService: SuslemeTransferService) {}

  @Post('import')
  importSuslemeler(@Body() body: { satirlar: TransferSatir[] }): Promise<TransferSonuc> {
    return this.suslemeTransferService.importSuslemeler(body.satirlar ?? [])
  }
}
