import { Module } from '@nestjs/common'
import { DovizService } from './doviz.service'
import { DovizController } from './doviz.controller'
import { PrismaService } from '../prisma/prisma.service'
import { ParametreService } from '../parametre/parametre.service'

@Module({
  controllers: [DovizController],
  providers: [DovizService, PrismaService, ParametreService],
})
export class DovizModule {}
