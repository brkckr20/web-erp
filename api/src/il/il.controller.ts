import { Controller, Get, Post, Put, Delete, Param, Body, Query, ParseIntPipe } from '@nestjs/common'
import { Izin } from '../auth/izin.decorator'
import { IlService } from './il.service'
import { CreateIlDto } from './dto/create-il.dto'
import { UpdateIlDto } from './dto/update-il.dto'

@Controller('il')
@Izin('ekran.ayarlar.il-tanimlari.goruntule')
export class IlController {
  constructor(private readonly service: IlService) {}

  @Get()
  findAll(@Query('kullanimda') kullanimda?: string, @Query('ulkeId') ulkeId?: string) {
    return this.service.findAll(
      kullanimda === undefined ? undefined : kullanimda === 'true',
      ulkeId === undefined || ulkeId === '' ? undefined : Number(ulkeId),
    )
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id)
  }

  @Post()
  @Izin('ekran.ayarlar.il-tanimlari.kaydet')
  create(@Body() dto: CreateIlDto) {
    return this.service.create(dto)
  }

  @Put(':id')
  @Izin('ekran.ayarlar.il-tanimlari.kaydet')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateIlDto) {
    return this.service.update(id, dto)
  }

  @Delete(':id')
  @Izin('ekran.ayarlar.il-tanimlari.sil')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id)
  }
}
