import { Controller, Get, Post, Put, Delete, Param, Body, ParseIntPipe } from '@nestjs/common'
import { ModelMaliyetCalismaService } from './model-maliyet-calisma.service'
import { CreateModelMaliyetCalismaDto } from './dto/create-model-maliyet-calisma.dto'
import { UpdateModelMaliyetCalismaDto } from './dto/update-model-maliyet-calisma.dto'

@Controller('model-maliyet-calisma')
export class ModelMaliyetCalismaController {
  constructor(private readonly service: ModelMaliyetCalismaService) {}

  @Get()
  findAll() {
    return this.service.findAll()
  }

  @Get('next-no')
  async nextNo() {
    return { maliyetNo: await this.service.nextNo() }
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id)
  }

  @Post()
  create(@Body() dto: CreateModelMaliyetCalismaDto) {
    return this.service.create(dto)
  }

  @Put(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateModelMaliyetCalismaDto) {
    return this.service.update(id, dto)
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id)
  }
}
