import { Module } from '@nestjs/common'
import { SuslemeTransferService } from './susleme-transfer.service'
import { SuslemeTransferController } from './susleme-transfer.controller'
import { PrismaService } from '../prisma/prisma.service'

@Module({
  controllers: [SuslemeTransferController],
  providers: [SuslemeTransferService, PrismaService],
})
export class SuslemeTransferModule {}
