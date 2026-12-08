import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { DepoModule } from './depo/depo.module';
import { DepoRafModule } from './depo-raf/depo-raf.module';
import { KullaniciModule } from './kullanici/kullanici.module';
import { AuthModule } from './auth/auth.module';
import { MalzemeModule } from './malzeme/malzeme.module';
import { MakinaModule } from './makina/makina.module';
import { CariHesapModule } from './cari-hesap/cari-hesap.module';
import { KolonSecimiModule } from './kolon-secimi/kolon-secimi.module';
import { KaliteKontrolModule } from './kalite-kontrol/kalite-kontrol.module';
import { HataTanimModule } from './hata-tanim/hata-tanim.module';
import { IsEmriModule } from './is-emri/is-emri.module';
import { NumaratorModule } from './numarator/numarator.module';
import { OzellikKodlamaModule } from './ozellik-kodlama/ozellik-kodlama.module';
import { RenkModule } from './renk/renk.module';
import { MarkaModule } from './marka/marka.module';
import { GrupModule } from './grup/grup.module';
import { BedenModule } from './beden/beden.module';
import { ModelReceteModule } from './model-recete/model-recete.module';
import { ModelBedenModule } from './model-bedens/model-beden.module';
import { KumasGrupModule } from './kumas-grup/kumas-grup.module';
import { BaskiDesenModule } from './baski-desen/baski-desen.module';
import { ModelKumasGrupModule } from './model-kumas-grup/model-kumas-grup.module';
import { GtipModule } from './gtip/gtip.module';
import { AksesuarTipiModule } from './aksesuar-tipi/aksesuar-tipi.module';
import { MalzemeEkModule } from './malzeme-ek/malzeme-ek.module';
import { DovizModule } from './doviz/doviz.module';
import { MalzemeFiyatModule } from './malzeme-fiyat/malzeme-fiyat.module';
import { IrsaliyeModule } from './irsaliye/irsaliye.module';
import { FaturaModule } from './fatura/fatura.module';
import { FasonTipiModule } from './fason-tipi/fason-tipi.module';
import { SiparisModule } from './siparis/siparis.module';
import { TedarikModule } from './tedarik/tedarik.module';
import { ParametreModule } from './parametre/parametre.module';
import { RenkTransferModule } from './renk-transfer/renk-transfer.module';
import { BaskiDesenTransferModule } from './baski-desen-transfer/baski-desen-transfer.module';
import { CariTransferModule } from './cari-transfer/cari-transfer.module';
import { IadeTalepModule } from './iade-talep/iade-talep.module';
import { KumasTalepModule } from './kumas-talep/kumas-talep.module';
import { KesimModule } from './kesim/kesim.module';
import { UretimHareketModule } from './uretim-hareket/uretim-hareket.module';
import { BarkodModule } from './barkod/barkod.module';
import { LogoModule } from './logo/logo.module';
import { SablonModule } from './sablon/sablon.module';
import { RaporModule } from './rapor/rapor.module';
import { HizmetTalepModule } from './hizmet-talep/hizmet-talep.module';
import { FiyatTeklifModule } from './fiyat-teklif/fiyat-teklif.module';
import { IslemModule } from './islem/islem.module';
import { RotaModule } from './rota/rota.module';
import { AuditModule } from './audit/audit.module';
import { SirketModule } from './sirket/sirket.module';
import { NakliyeciModule } from './nakliyeci/nakliyeci.module';
import { RolModule } from './rol/rol.module';
import { KasaBankaHesapModule } from './kasa-banka-hesap/kasa-banka-hesap.module';
import { OdemePlanModule } from './odeme-plan/odeme-plan.module';
import { CariHesapFisModule } from './cari-hesap-fis/cari-hesap-fis.module';
import { BankaFisModule } from './banka-fis/banka-fis.module';
import { MasrafYeriModule } from './masraf-yeri/masraf-yeri.module';
import { MuhasebeHesapModule } from './muhasebe-hesap/muhasebe-hesap.module';
import { MuhasebeFisModule } from './muhasebe-fis/muhasebe-fis.module';
import { MuhasebeEntegrasyonModule } from './muhasebe-entegrasyon/muhasebe-entegrasyon.module';
import { ModelMaliyetCalismaModule } from './model-maliyet-calisma/model-maliyet-calisma.module';
import { MaliyetGrupModule } from './maliyet-grup/maliyet-grup.module';
import { OdemeSekliModule } from './odeme-sekli/odeme-sekli.module';
import { PosModule } from './pos/pos.module';
import { MamulModule } from './mamul/mamul.module';

@Module({
  imports: [ScheduleModule.forRoot(), PrismaModule, DepoModule, DepoRafModule, KullaniciModule, AuthModule, MalzemeModule, MakinaModule, CariHesapModule, KolonSecimiModule, KaliteKontrolModule, HataTanimModule, IsEmriModule, NumaratorModule, OzellikKodlamaModule, RenkModule, MarkaModule, GrupModule, BedenModule, ModelReceteModule, ModelBedenModule, KumasGrupModule, BaskiDesenModule, ModelKumasGrupModule, GtipModule, AksesuarTipiModule, MalzemeEkModule, DovizModule, MalzemeFiyatModule, IrsaliyeModule, FaturaModule, FasonTipiModule, SiparisModule, TedarikModule, ParametreModule, RenkTransferModule, BaskiDesenTransferModule, CariTransferModule, IadeTalepModule, KumasTalepModule, KesimModule, UretimHareketModule, BarkodModule, LogoModule, SablonModule, RaporModule, HizmetTalepModule, FiyatTeklifModule, IslemModule, RotaModule, AuditModule, SirketModule, NakliyeciModule, RolModule, KasaBankaHesapModule, OdemePlanModule,     CariHesapFisModule, BankaFisModule, MasrafYeriModule, MuhasebeHesapModule, MuhasebeFisModule, MuhasebeEntegrasyonModule, ModelMaliyetCalismaModule, MaliyetGrupModule, OdemeSekliModule, PosModule, MamulModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
