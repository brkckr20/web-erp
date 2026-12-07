import { Module } from '@nestjs/common'
import { BaskiDesenController } from './baski-desen.controller'
import { BaskiDesenService } from './baski-desen.service'

@Module({
  controllers: [BaskiDesenController],
  providers: [BaskiDesenService],
})
export class BaskiDesenModule {}
