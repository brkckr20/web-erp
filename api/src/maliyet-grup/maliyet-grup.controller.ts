import { Controller, Get, Post, Put, Delete, Param, Body, ParseIntPipe, Query } from '@nestjs/common'
import { MaliyetGrupService } from './maliyet-grup.service'
import { CreateMaliyetGrupDto } from './dto/create-maliyet-grup.dto'
import { UpdateMaliyetGrupDto } from './dto/update-maliyet-grup.dto'

@Controller('maliyet-grup')
export class MaliyetGrupController {
  constructor(private readonly service: MaliyetGrupService) {}

  @Get()
  findAll(@Query('tur') tur?: string) {
    return this.service.findAll(tur)
  }

  @Get('kod/:kod')
  findByKod(@Param('kod') kod: string) {
    return this.service.findByKod(kod)
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id)
  }

  @Post()
  create(@Body() dto: CreateMaliyetGrupDto) {
    return this.service.create(dto)
  }

  @Put(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateMaliyetGrupDto) {
    return this.service.update(id, dto)
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id)
  }
}
