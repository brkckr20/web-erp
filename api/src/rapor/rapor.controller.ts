import { Controller, Get, Param, Query } from '@nestjs/common';
import { RaporService } from './rapor.service';

@Controller('rapor')
export class RaporController {
  constructor(private readonly raporService: RaporService) {}

  @Get('depo-bazli-stok')
  depoBazliStok() {
    return this.raporService.depoBazliStok();
  }

  @Get('depo-stok-detay')
  depoStokDetay() {
    return this.raporService.depoStokDetay();
  }

  @Get('depo-barkod-stok')
  depoBarkodStokTum() {
    return this.raporService.depoBarkodStok();
  }

  @Get('depo-barkod-stok/:depoKod')
  depoBarkodStok(@Param('depoKod') depoKod: string) {
    return this.raporService.depoBarkodStok(depoKod);
  }

  @Get('malzeme-stok-ekstresi/:malzemeKod')
  malzemeStokEkstresi(@Param('malzemeKod') malzemeKod: string) {
    return this.raporService.malzemeStokEkstresi(malzemeKod);
  }

  @Get('barkod-raporu')
  barkodRaporu() {
    return this.raporService.barkodRaporu();
  }

  @Get('barkod-ekstresi/:barkod')
  barkodEkstresi(@Param('barkod') barkod: string) {
    return this.raporService.barkodEkstresi(barkod);
  }

  @Get('yevmiye-defteri')
  yevmiyeDefteri(
    @Query('baslangic') baslangic?: string,
    @Query('bitis') bitis?: string,
    @Query('fisTipi') fisTipi?: string,
  ) {
    return this.raporService.yevmiyeDefteri({ baslangic, bitis, fisTipi });
  }

  @Get('mizan')
  mizan(
    @Query('baslangic') baslangic?: string,
    @Query('bitis') bitis?: string,
    @Query('derinlik') derinlik?: string,
  ) {
    return this.raporService.mizan({ baslangic, bitis, derinlik });
  }

  @Get('muavin')
  muavin(
    @Query('hesapKodu') hesapKodu?: string,
    @Query('baslangic') baslangic?: string,
    @Query('bitis') bitis?: string,
  ) {
    return this.raporService.muavin({ hesapKodu, baslangic, bitis });
  }

  @Get('gunluk-kasa')
  gunlukKasa(@Query('tarih') tarih?: string) {
    return this.raporService.gunlukKasa({ tarih });
  }
}
