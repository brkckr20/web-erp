import { Body, Controller, Get, Param, Post, ParseIntPipe } from '@nestjs/common'
import { Izin } from '../auth/izin.decorator'
import { PosService } from './pos.service'
import { PosSatisDto } from './dto/pos-satis.dto'

@Controller('pos')
@Izin('pos.goruntule')
export class PosController {
  constructor(private readonly service: PosService) {}

  @Get('ayarlar')
  ayarlar() {
    return this.service.ayarlar()
  }

  @Get('barkod/:kod')
  barkodAra(@Param('kod') kod: string) {
    return this.service.barkodAra(kod)
  }

  @Get('tarihce/:cariId')
  tarihce(@Param('cariId', ParseIntPipe) cariId: number) {
    return this.service.tarihce(cariId)
  }

  @Post('satis')
  @Izin('pos.kaydet')
  satis(@Body() dto: PosSatisDto) {
    return this.service.satisOlustur(dto)
  }
}
