import { Module } from '@nestjs/common'
import { OdemeSekliController } from './odeme-sekli.controller'
import { OdemeSekliService } from './odeme-sekli.service'

@Module({
  controllers: [OdemeSekliController],
  providers: [OdemeSekliService],
  exports: [OdemeSekliService],
})
export class OdemeSekliModule {}
