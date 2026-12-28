import { Module } from '@nestjs/common'
import { ModelRenkController } from './model-renk.controller'
import { ModelRenkService } from './model-renk.service'

@Module({
  controllers: [ModelRenkController],
  providers: [ModelRenkService],
  exports: [ModelRenkService],
})
export class ModelRenkModule {}
