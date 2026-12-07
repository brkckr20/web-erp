import { Controller, Get, Post, Put, Delete, Param, Body, ParseIntPipe } from '@nestjs/common'
import { BaskiDesenService } from './baski-desen.service'
import { CreateBaskiDesenDto } from './dto/create-baski-desen.dto'
import { UpdateBaskiDesenDto } from './dto/update-baski-desen.dto'

@Controller('baski-desen')
export class BaskiDesenController {
  constructor(private readonly service: BaskiDesenService) {}

  @Get()
  findAll() { return this.service.findAll() }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) { return this.service.findOne(id) }

  @Post()
  create(@Body() dto: CreateBaskiDesenDto) { return this.service.create(dto) }

  @Put(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateBaskiDesenDto) {
    return this.service.update(id, dto)
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) { return this.service.remove(id) }
}
