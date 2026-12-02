import { Controller, Get, Post, Put, Delete, Param, Body, Query, ParseIntPipe } from '@nestjs/common'
import { Izin } from '../auth/izin.decorator'
import { OdemeSekliService } from './odeme-sekli.service'
import { CreateOdemeSekliDto } from './dto/create-odeme-sekli.dto'
import { UpdateOdemeSekliDto } from './dto/update-odeme-sekli.dto'

@Controller('odeme-sekli')
@Izin('muhasebe.goruntule')
export class OdemeSekliController {
  constructor(private readonly service: OdemeSekliService) {}

  @Get()
  findAll(@Query('kullanimda') kullanimda?: string) {
    return this.service.findAll(kullanimda === undefined ? undefined : kullanimda === 'true')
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
  @Izin('muhasebe.kaydet')
  create(@Body() dto: CreateOdemeSekliDto) {
    return this.service.create(dto)
  }

  @Put(':id')
  @Izin('muhasebe.kaydet')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateOdemeSekliDto) {
    return this.service.update(id, dto)
  }

  @Delete(':id')
  @Izin('muhasebe.sil')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id)
  }
}
