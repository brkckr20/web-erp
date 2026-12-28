import { Body, Controller, Get, Put, Query } from '@nestjs/common'
import { ModelRenkService } from './model-renk.service'
import { KaydetModelRenkDto } from './dto/kaydet-model-renk.dto'

@Controller('model-renk')
export class ModelRenkController {
  constructor(private service: ModelRenkService) {}

  @Get()
  findByMalzeme(@Query('malzemeId') malzemeId: string) {
    return this.service.findByMalzeme(Number(malzemeId))
  }

  @Put()
  kaydet(@Body() dto: KaydetModelRenkDto) {
    return this.service.kaydet(dto)
  }
}
