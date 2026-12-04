import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common'
import { MamulService } from './mamul.service'
import { KaydetMamulDto } from './dto/kaydet-mamul.dto'

@Controller('mamul')
export class MamulController {
  constructor(private readonly mamulService: MamulService) {}

  @Get()
  list(@Query('q') q?: string, @Query('markaId') markaId?: string) {
    return this.mamulService.list(q, markaId ? Number(markaId) : undefined)
  }

  @Get('onerilen-kod')
  onerilenKod() {
    return this.mamulService.onerilenKod()
  }

  @Get('barkod-uret')
  barkodUret(@Query('onek') onek: string, @Query('adet') adet?: string) {
    return this.mamulService.barkodUret(onek, adet ? Number(adet) : 1)
  }

  @Get(':id')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.mamulService.detail(id)
  }

  @Post()
  kaydet(@Body() dto: KaydetMamulDto) {
    return this.mamulService.kaydet(dto)
  }

  @Delete(':id/fiziksel')
  fizikselSil(@Param('id', ParseIntPipe) id: number) {
    return this.mamulService.fizikselSil(id)
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.mamulService.remove(id)
  }
}
