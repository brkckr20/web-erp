import { Body, Controller, Delete, Get, Param, Post, Put, Query, Req, ParseIntPipe } from '@nestjs/common'
import { Izin } from '../auth/izin.decorator'
import { PosService } from './pos.service'
import { PosSatisDto, PosTerminalDto, PosDegisimDto } from './dto/pos-satis.dto'

@Controller('pos')
@Izin('pos.goruntule')
export class PosController {
  constructor(private readonly service: PosService) {}

  @Get('ayarlar')
  ayarlar(@Query('terminalId') terminalId: string | undefined, @Req() req: { user?: { id?: number } }) {
    return this.service.ayarlar(terminalId ? Number(terminalId) : undefined, req.user?.id)
  }

  @Get('terminaller')
  terminaller(@Query('aktif') aktif?: string) {
    return this.service.terminaller(aktif === '1' || aktif === 'true')
  }

  @Post('terminal')
  @Izin('pos.kaydet')
  terminalKaydet(@Body() dto: PosTerminalDto) {
    return this.service.terminalKaydet(dto)
  }

  @Put('terminal/:id')
  @Izin('pos.kaydet')
  terminalGuncelle(@Param('id', ParseIntPipe) id: number, @Body() dto: PosTerminalDto) {
    return this.service.terminalKaydet(dto, id)
  }

  @Delete('terminal/:id')
  @Izin('pos.kaydet')
  terminalSil(@Param('id', ParseIntPipe) id: number) {
    return this.service.terminalSil(id)
  }

  @Get('barkod/:kod')
  barkodAra(@Param('kod') kod: string) {
    return this.service.barkodAra(kod)
  }

  @Get('tarihce/:cariId')
  tarihce(@Param('cariId', ParseIntPipe) cariId: number, @Query('tarih') tarih?: string) {
    return this.service.tarihce(cariId, tarih)
  }

  @Post('satis')
  @Izin('pos.kaydet')
  satis(@Body() dto: PosSatisDto, @Req() req: { user?: { id?: number } }) {
    return this.service.satisOlustur(dto, req.user?.id)
  }

  @Get('satis/:id/iade-detay')
  satisIadeDetay(@Param('id', ParseIntPipe) id: number) {
    return this.service.satisIadeDetay(id)
  }

  @Post('satis/:id/iade')
  @Izin('pos.kaydet')
  satisIade(@Param('id', ParseIntPipe) id: number, @Body() dto: { kalemler: { kaynakIrsaliyeKalemId: number; miktar: number }[] }) {
    return this.service.satisIade(id, dto)
  }

  @Post('satis/:id/degisim')
  @Izin('pos.kaydet')
  satisDegisim(@Param('id', ParseIntPipe) id: number, @Body() dto: PosDegisimDto, @Req() req: { user?: { id?: number } }) {
    return this.service.satisDegisim(id, dto, req.user?.id)
  }

  @Post('satis/:id/iptal')
  @Izin('pos.kaydet')
  satisIptal(@Param('id', ParseIntPipe) id: number) {
    return this.service.satisIptal(id)
  }
}
