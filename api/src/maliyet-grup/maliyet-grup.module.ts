import { Module } from '@nestjs/common'
import { MaliyetGrupController } from './maliyet-grup.controller'
import { MaliyetGrupService } from './maliyet-grup.service'
import { PrismaModule } from '../prisma/prisma.module'

@Module({
  imports: [PrismaModule],
  controllers: [MaliyetGrupController],
  providers: [MaliyetGrupService],
})
export class MaliyetGrupModule {}
