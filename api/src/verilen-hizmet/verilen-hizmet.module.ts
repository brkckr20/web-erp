import { Module } from '@nestjs/common'
import { VerilenHizmetController } from './verilen-hizmet.controller'
import { VerilenHizmetService } from './verilen-hizmet.service'

@Module({
  controllers: [VerilenHizmetController],
  providers: [VerilenHizmetService],
})
export class VerilenHizmetModule {}
