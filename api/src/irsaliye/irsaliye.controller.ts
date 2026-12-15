import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  ParseIntPipe,
  Query,
  Request,
} from '@nestjs/common'
import { IrsaliyeService } from './irsaliye.service'
import { EIrsaliyeService } from './e-irsaliye.service'
import { CreateIrsaliyeDto } from './dto/create-irsaliye.dto'
import { UpdateIrsaliyeDto } from './dto/create-irsaliye.dto'
import { CreateIrsaliyeKalemDto } from './dto/create-irsaliye.dto'
import { UpdateIrsaliyeKalemDto } from './dto/create-irsaliye.dto'
import { Izin } from '../auth/izin.decorator'
import { SATINALMA_SIPARIS_ONAY_IZNI, SATINALMA_SIPARIS_ONAYLI_SIL_IZNI } from '../rol/ekran-tanimi'

@Controller('irsaliye')
@Izin('satis.goruntule', 'satinalma.goruntule', 'stok.goruntule')
export class IrsaliyeController {
  constructor(
    private readonly service: IrsaliyeService,
    private readonly eIrsaliyeService: EIrsaliyeService,
  ) {}

  @Get('next-irsaliye-no')
  nextIrsaliyeNo(@Query('irsaliyeTipi') irsaliyeTipi: string) {
    return this.service.nextIrsaliyeNo(irsaliyeTipi)
  }

  @Get()
  findAll(@Query('irsaliyeTipi') irsaliyeTipi?: string) {
    return this.service.findAll(irsaliyeTipi)
  }

  // :id rotasından ÖNCE tanımlı olmalı; aksi halde ParseIntPipe 400 döndürür.
  @Get('e-irsaliye-listesi')
  eIrsaliyeListesi() {
    return this.service.eIrsaliyeListesi()
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id)
  }

  @Post()
  @Izin('satis.kaydet', 'satinalma.kaydet', 'stok.kaydet')
  create(@Body() dto: CreateIrsaliyeDto) {
    return this.service.create(dto)
  }

  @Put(':id')
  @Izin('satis.kaydet', 'satinalma.kaydet', 'stok.kaydet')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateIrsaliyeDto) {
    return this.service.update(id, dto)
  }

  // Onay, kaydet izninden ayrı bir ekran iznine bağlıdır (ekran.satinalma.satinalma-siparis.onayla).
  @Put(':id/onay')
  @Izin(SATINALMA_SIPARIS_ONAY_IZNI)
  setOnay(
    @Request() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body('onaylandi') onaylandi: boolean,
  ) {
    return this.service.setOnay(id, onaylandi === true, req.user)
  }

  @Put(':id/tamamlandi')
  @Izin(SATINALMA_SIPARIS_ONAY_IZNI)
  setTamamlandi(
    @Param('id', ParseIntPipe) id: number,
    @Body('tamamlandi') tamamlandi: boolean,
  ) {
    return this.service.setTamamlandi(id, tamamlandi === true)
  }

  @Get(':id/kaynak-siparisler')
  kaynakSiparisler(@Param('id', ParseIntPipe) id: number) {
    return this.service.kaynakSiparisler(id)
  }

  // Onaylı 201 silme ayrı izne bağlıdır (ekran.satinalma.satinalma-siparis.onayliSil);
  // onaysız fişler eskisi gibi sil izniyle silinir.
  @Delete(':id')
  @Izin('satis.sil', 'satinalma.sil', 'stok.sil')
  remove(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    const izinler: string[] = Array.isArray(req.user?.izinler) ? req.user.izinler : []
    return this.service.remove(id, izinler.includes(SATINALMA_SIPARIS_ONAYLI_SIL_IZNI))
  }

  @Post(':id/e-irsaliye/olustur')
  @Izin('satis.kaydet', 'satinalma.kaydet')
  eIrsaliyeOlustur(
    @Request() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { xsltDosyaAdi?: string; seriId?: number; yenile?: boolean },
  ) {
    return this.eIrsaliyeService.olustur(id, req.user, body ?? {})
  }

  @Get(':id/e-irsaliye')
  eIrsaliyeGetir(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.eIrsaliyeService.payload(id, req.user.id)
  }

  @Post(':id/e-irsaliye/gonder')
  @Izin('satis.kaydet', 'satinalma.kaydet')
  eIrsaliyeGonder(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.eIrsaliyeService.gonder(id, req.user)
  }

  @Post(':id/e-irsaliye/iptal')
  @Izin('satis.iptal', 'satinalma.iptal')
  eIrsaliyeIptal(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.eIrsaliyeService.iptal(id, req.user)
  }

  @Post(':id/e-irsaliye/belge-no-sifirla')
  @Izin('satis.iptal', 'satinalma.iptal')
  eIrsaliyeBelgeNoSifirla(@Request() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.eIrsaliyeService.belgeNoSifirla(id, req.user)
  }

  @Put(':id/e-irsaliye/tasarim')
  @Izin('satis.kaydet', 'satinalma.kaydet')
  eIrsaliyeTasarimSec(
    @Request() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body('xsltDosyaAdi') xsltDosyaAdi: string,
  ) {
    return this.eIrsaliyeService.tasarimSec(id, req.user.id, xsltDosyaAdi)
  }

  @Get(':id/kalemler')
  findKalemler(@Param('id', ParseIntPipe) id: number) {
    return this.service.findKalemler(id)
  }

  @Post('kalem')
  @Izin('satis.kaydet', 'satinalma.kaydet', 'stok.kaydet')
  createKalem(@Body() dto: CreateIrsaliyeKalemDto) {
    return this.service.createKalem(dto)
  }

  @Put('kalem/:id')
  @Izin('satis.kaydet', 'satinalma.kaydet', 'stok.kaydet')
  updateKalem(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateIrsaliyeKalemDto) {
    return this.service.updateKalem(id, dto)
  }

  @Delete('kalem/:id')
  @Izin('satis.sil', 'satinalma.sil', 'stok.sil')
  removeKalem(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeKalem(id)
  }
}
