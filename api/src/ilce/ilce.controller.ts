import { Controller, Get, Post, Put, Delete, Param, Body, Query, ParseIntPipe } from '@nestjs/common'
import { Izin } from '../auth/izin.decorator'
import { IlceService } from './ilce.service'
import { CreateIlceDto } from './dto/create-ilce.dto'
import { UpdateIlceDto } from './dto/update-ilce.dto'

@Controller('ilce')
@Izin('ekran.ayarlar.ilce-tanimlari.goruntule')
export class IlceController {
  constructor(private readonly service: IlceService) {}

  @Get()
  findAll(@Query('ilId') ilId?: string, @Query('kullanimda') kullanimda?: string) {
    const ilIdNum = ilId !== undefined && ilId !== '' ? Number(ilId) : undefined
    return this.service.findAll(
      ilIdNum !== undefined && !isNaN(ilIdNum) ? ilIdNum : undefined,
      kullanimda === undefined ? undefined : kullanimda === 'true',
    )
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id)
  }

  @Post()
  @Izin('ekran.ayarlar.ilce-tanimlari.kaydet')
  create(@Body() dto: CreateIlceDto) {
    return this.service.create(dto)
  }

  @Put(':id')
  @Izin('ekran.ayarlar.ilce-tanimlari.kaydet')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateIlceDto) {
    return this.service.update(id, dto)
  }

  @Delete(':id')
  @Izin('ekran.ayarlar.ilce-tanimlari.sil')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id)
  }
}
