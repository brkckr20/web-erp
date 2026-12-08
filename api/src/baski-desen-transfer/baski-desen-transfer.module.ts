import { Module } from '@nestjs/common'
import { BaskiDesenTransferController } from './baski-desen-transfer.controller'
import { BaskiDesenTransferService } from './baski-desen-transfer.service'

@Module({
  controllers: [BaskiDesenTransferController],
  providers: [BaskiDesenTransferService],
})
export class BaskiDesenTransferModule {}
