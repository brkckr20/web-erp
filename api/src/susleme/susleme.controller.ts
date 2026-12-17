import { Controller, Get, Post, Put, Delete, Param, Body, Query } from '@nestjs/common'
import { SuslemeService } from './susleme.service'
import { CreateSuslemeDto } from './dto/create-susleme.dto'
import { UpdateSuslemeDto } from './dto/update-susleme.dto'

@Controller('susleme')
export class SuslemeController {
  constructor(private readonly service: SuslemeService) {}

  @Get()
  findAll(@Query('q') q?: string) {
    return this.service.findAll(q)
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(+id)
  }

  @Post()
  create(@Body() dto: CreateSuslemeDto) {
    return this.service.create(dto)
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateSuslemeDto) {
    return this.service.update(+id, dto)
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(+id)
  }
}
