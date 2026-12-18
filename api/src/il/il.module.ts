import { Module } from '@nestjs/common'
import { IlController } from './il.controller'
import { IlService } from './il.service'

@Module({
  controllers: [IlController],
  providers: [IlService],
})
export class IlModule {}
