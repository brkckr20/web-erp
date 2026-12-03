import { Module } from '@nestjs/common'
import { MamulController } from './mamul.controller'
import { MamulService } from './mamul.service'
import { PrismaModule } from '../prisma/prisma.module'

@Module({
  imports: [PrismaModule],
  controllers: [MamulController],
  providers: [MamulService],
})
export class MamulModule {}
