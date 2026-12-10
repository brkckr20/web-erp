import { Controller, Get, Post, Put, Delete, Param, Body, ParseIntPipe, Query } from '@nestjs/common'
import { MalzemeService } from './malzeme.service'
import { CreateMalzemeDto } from './dto/create-malzeme.dto'
import { UpdateMalzemeDto } from './dto/update-malzeme.dto'
import { KopyalaMalzemeDto } from './dto/kopyala-malzeme.dto'

@Controller('malzeme')
export class MalzemeController {
  constructor(private readonly malzemeService: MalzemeService) {}

  @Get()
  findAll(@Query('tip') tip?: string) {
    return this.malzemeService.findAll(tip ? Number(tip) : undefined)
  }

  @Get('kod/:kod')
  findByKod(@Param('kod') kod: string) {
    return this.malzemeService.findByKod(kod)
  }

  @Get('next-kod/:numaratorId')
  nextKod(@Param('numaratorId', ParseIntPipe) numaratorId: number) {
    return this.malzemeService.nextKod(numaratorId)
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.malzemeService.findOne(id)
  }

  @Post()
  create(@Body() dto: CreateMalzemeDto) {
    return this.malzemeService.create(dto)
  }

  @Post(':id/kopyala')
  kopyala(@Param('id', ParseIntPipe) id: number, @Body() dto: KopyalaMalzemeDto) {
    return this.malzemeService.kopyala(id, dto)
  }

  @Get(':id/sticker-sablon')
  getStickerSablon(@Param('id', ParseIntPipe) id: number) {
    return this.malzemeService.getStickerSablon(id)
  }

  @Put(':id/sticker-sablon')
  saveStickerSablon(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { items: { bedenId: number; sira: number; deger?: string | null }[] },
  ) {
    return this.malzemeService.saveStickerSablon(id, body?.items ?? [])
  }

  @Put(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateMalzemeDto) {
    return this.malzemeService.update(id, dto)
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.malzemeService.remove(id)
  }
}
