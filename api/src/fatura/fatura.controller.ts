import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  ParseIntPipe,
  Query,
  Request,
} from '@nestjs/common'
import { FaturaService } from './fatura.service'
import { EFaturaService } from './e-fatura.service'
import { CreateFaturaDto } from './dto/create-fatura.dto'
import { UpdateFaturaDto } from './dto/create-fatura.dto'
import { Izin } from '../auth/izin.decorator'

@Controller('fatura')
@Izin('satis.goruntule', 'satinalma.goruntule')
export class FaturaController {
  constructor(
    private readonly service: FaturaService,
    private readonly eFaturaService: EFaturaService,
  ) {}

  @Get('next-fatura-no')
  nextFaturaNo(@Query('faturaTipi') faturaTipi: string) {
    return this.service.nextFaturaNo(faturaTipi)
  }

  @Get('baglanabilir-irsaliyeler')
  baglanabilirIrsaliyeler(@Query('cariHesapId') cariHesapId?: string) {
    return this.service.baglanabilirIrsaliyeler(
      cariHesapId ? parseInt(cariHesapId, 10) : undefined,
    )
  }

  @Get('by-no')
  findByNo(@Query('faturaTipi') faturaTipi: string, @Query('faturaNo') faturaNo: string) {
    return this.service.findByNo(faturaTipi, faturaNo)
  }

  @Get()
  findAll(@Query('faturaTipi') faturaTipi?: string) {
    return this.service.findAll(faturaTipi)
  }

  @Get(':id/e-fatura')
  eFaturaGetir(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.eFaturaService.payload(id, req.user?.id)
  }

  @Post(':id/e-fatura/olustur')
  @Izin('satis.kaydet', 'satinalma.kaydet')
  eFaturaOlustur(
    @Request() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { xsltDosyaAdi?: string; seriId?: number; yenile?: boolean },
  ) {
    return this.eFaturaService.olustur(id, req.user, body ?? {})
  }

  @Post(':id/e-fatura/gonder')
  @Izin('satis.kaydet', 'satinalma.kaydet')
  eFaturaGonder(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.eFaturaService.gonder(id, req.user)
  }

  @Post(':id/e-fatura/iptal')
  @Izin('satis.iptal', 'satinalma.iptal')
  eFaturaIptal(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.eFaturaService.iptal(id, req.user)
  }

  @Post(':id/e-fatura/belge-no-sifirla')
  @Izin('satis.iptal', 'satinalma.iptal')
  eFaturaBelgeNoSifirla(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.eFaturaService.belgeNoSifirla(id, req.user)
  }

  @Put(':id/e-fatura/tasarim')
  @Izin('satis.kaydet', 'satinalma.kaydet')
  eFaturaTasarimSec(
    @Request() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { xsltDosyaAdi?: string },
  ) {
    return this.eFaturaService.tasarimSec(id, req.user.id, body?.xsltDosyaAdi ?? '')
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id)
  }

  @Post()
  @Izin('satis.kaydet', 'satinalma.kaydet')
  create(@Body() dto: CreateFaturaDto) {
    return this.service.create(dto)
  }

  @Put(':id')
  @Izin('satis.kaydet', 'satinalma.kaydet')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateFaturaDto) {
    return this.service.update(id, dto)
  }

  @Delete(':id')
  @Izin('satis.sil', 'satinalma.sil')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id)
  }
}
