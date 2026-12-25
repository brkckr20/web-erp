import { Module } from '@nestjs/common'
import { UlkeController } from './ulke.controller'
import { UlkeService } from './ulke.service'

@Module({
  controllers: [UlkeController],
  providers: [UlkeService],
})
export class UlkeModule {}
