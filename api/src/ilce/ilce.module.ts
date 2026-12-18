import { Module } from '@nestjs/common'
import { IlceController } from './ilce.controller'
import { IlceService } from './ilce.service'

@Module({
  controllers: [IlceController],
  providers: [IlceService],
})
export class IlceModule {}
