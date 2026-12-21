import { Controller, Get, Post, Put, Delete, Param, Body, ParseIntPipe } from '@nestjs/common'
import { Izin } from '../auth/izin.decorator'
import { VerilenHizmetService } from './verilen-hizmet.service'
import { CreateVerilenHizmetDto } from './dto/create-verilen-hizmet.dto'
import { UpdateVerilenHizmetDto } from './dto/update-verilen-hizmet.dto'

@Controller('verilen-hizmet')
@Izin('satis.goruntule')
export class VerilenHizmetController {
  constructor(private readonly service: VerilenHizmetService) {}

  @Get()
  findAll() {
    return this.service.findAll()
  }

  @Get('by-kod/:kod')
  findByKod(@Param('kod') kod: string) {
    return this.service.findByKod(kod)
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id)
  }

  @Post()
  @Izin('satis.kaydet')
  create(@Body() dto: CreateVerilenHizmetDto) {
    return this.service.create(dto)
  }

  @Put(':id')
  @Izin('satis.kaydet')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateVerilenHizmetDto) {
    return this.service.update(id, dto)
  }

  @Delete(':id')
  @Izin('satis.sil')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id)
  }
}
