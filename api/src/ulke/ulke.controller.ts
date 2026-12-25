import { Controller, Get, Post, Put, Delete, Param, Body, Query, ParseIntPipe } from '@nestjs/common'
import { Izin } from '../auth/izin.decorator'
import { UlkeService } from './ulke.service'
import { CreateUlkeDto } from './dto/create-ulke.dto'
import { UpdateUlkeDto } from './dto/update-ulke.dto'

@Controller('ulke')
@Izin('ekran.ayarlar.ulke-tanimlari.goruntule')
export class UlkeController {
  constructor(private readonly service: UlkeService) {}

  @Get()
  findAll(@Query('kullanimda') kullanimda?: string) {
    return this.service.findAll(kullanimda === undefined ? undefined : kullanimda === 'true')
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id)
  }

  @Post()
  @Izin('ekran.ayarlar.ulke-tanimlari.kaydet')
  create(@Body() dto: CreateUlkeDto) {
    return this.service.create(dto)
  }

  @Put(':id')
  @Izin('ekran.ayarlar.ulke-tanimlari.kaydet')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateUlkeDto) {
    return this.service.update(id, dto)
  }

  @Delete(':id')
  @Izin('ekran.ayarlar.ulke-tanimlari.sil')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id)
  }
}
