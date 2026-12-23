import { Module } from '@nestjs/common'
import { FaturaController } from './fatura.controller'
import { FaturaService } from './fatura.service'
import { EFaturaService } from './e-fatura.service'

@Module({
  controllers: [FaturaController],
  providers: [FaturaService, EFaturaService],
  exports: [FaturaService],
})
export class FaturaModule {}
