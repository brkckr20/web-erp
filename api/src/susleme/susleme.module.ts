import { Module } from '@nestjs/common'
import { SuslemeController } from './susleme.controller'
import { SuslemeService } from './susleme.service'

@Module({
  controllers: [SuslemeController],
  providers: [SuslemeService],
  exports: [SuslemeService],
})
export class SuslemeModule {}
