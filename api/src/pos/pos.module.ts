import { Module } from '@nestjs/common'
import { IrsaliyeModule } from '../irsaliye/irsaliye.module'
import { CariHesapFisModule } from '../cari-hesap-fis/cari-hesap-fis.module'
import { ParametreModule } from '../parametre/parametre.module'
import { PosController } from './pos.controller'
import { PosService } from './pos.service'

@Module({
  imports: [IrsaliyeModule, CariHesapFisModule, ParametreModule],
  controllers: [PosController],
  providers: [PosService],
})
export class PosModule {}
