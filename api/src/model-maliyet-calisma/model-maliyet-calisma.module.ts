import { Module } from '@nestjs/common'
import { ModelMaliyetCalismaController } from './model-maliyet-calisma.controller'
import { ModelMaliyetCalismaService } from './model-maliyet-calisma.service'

@Module({
  controllers: [ModelMaliyetCalismaController],
  providers: [ModelMaliyetCalismaService],
})
export class ModelMaliyetCalismaModule {}
