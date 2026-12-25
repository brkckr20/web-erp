import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateUlkeDto } from './dto/create-ulke.dto'
import { UpdateUlkeDto } from './dto/update-ulke.dto'

const tekilHata = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002'

@Injectable()
export class UlkeService {
  constructor(private prisma: PrismaService) {}

  findAll(kullanimda?: boolean) {
    return this.prisma.ulke.findMany({
      where: kullanimda === undefined ? {} : { kullanimda },
      orderBy: { ad: 'asc' },
    })
  }

  async findOne(id: number) {
    const ulke = await this.prisma.ulke.findUnique({ where: { id } })
    if (!ulke) throw new NotFoundException('Ülke bulunamadı')
    return ulke
  }

  async create(dto: CreateUlkeDto) {
    const kod = (dto.kod ?? '').trim().toUpperCase()
    const ad = (dto.ad ?? '').trim()
    if (!kod) throw new BadRequestException('Ülke kodu zorunludur')
    if (!ad) throw new BadRequestException('Ülke adı zorunludur')
    try {
      return await this.prisma.ulke.create({
        data: {
          kod,
          ad,
          dili: (dto.dili ?? '').trim() || null,
          telefonKodu: (dto.telefonKodu ?? '').trim() || null,
          abUyesi: dto.abUyesi ?? false,
          kullanimda: dto.kullanimda ?? true,
        },
      })
    } catch (e) {
      if (tekilHata(e)) throw new BadRequestException('Bu ülke kodu veya adı zaten kayıtlı')
      throw e
    }
  }

  async update(id: number, dto: UpdateUlkeDto) {
    const mevcut = await this.findOne(id)
    const data: Prisma.UlkeUpdateInput = {}
    if (dto.kod !== undefined) {
      const kod = dto.kod.trim().toUpperCase()
      if (!kod) throw new BadRequestException('Ülke kodu zorunludur')
      data.kod = kod
    }
    if (dto.ad !== undefined) {
      const ad = dto.ad.trim()
      if (!ad) throw new BadRequestException('Ülke adı zorunludur')
      data.ad = ad
    }
    if (dto.dili !== undefined) data.dili = (dto.dili ?? '').trim() || null
    if (dto.telefonKodu !== undefined) data.telefonKodu = (dto.telefonKodu ?? '').trim() || null
    if (dto.abUyesi !== undefined) data.abUyesi = dto.abUyesi
    if (dto.kullanimda !== undefined) data.kullanimda = dto.kullanimda
    try {
      const guncellenen = await this.prisma.ulke.update({ where: { id }, data })
      // Adresler ülke adını metin olarak tutar; yeniden adlandırmada mevcut kayıtlar da taşınır.
      if (guncellenen.ad !== mevcut.ad) await this.adresUlkeYenile(mevcut.ad, guncellenen.ad)
      return guncellenen
    } catch (e) {
      if (tekilHata(e)) throw new BadRequestException('Bu ülke kodu veya adı zaten kayıtlı')
      throw e
    }
  }

  async remove(id: number) {
    const ulke = await this.findOne(id)
    const sehirSayisi = await this.prisma.il.count({ where: { ulkeId: id } })
    if (sehirSayisi > 0) throw new BadRequestException('Bu ülkeye ait şehir tanımları var; önce onları silin')
    const kullanim =
      (await this.prisma.cariHesapAdres.count({ where: { ulke: ulke.ad } })) +
      (await this.prisma.depo.count({ where: { ulke: ulke.ad } }))
    if (kullanim > 0) throw new BadRequestException('Bu ülke adres kayıtlarında kullanılıyor')
    return this.prisma.ulke.delete({ where: { id } })
  }

  private async adresUlkeYenile(eskiAd: string, yeniAd: string) {
    await this.prisma.$transaction([
      this.prisma.cariHesapAdres.updateMany({ where: { ulke: eskiAd }, data: { ulke: yeniAd } }),
      this.prisma.depo.updateMany({ where: { ulke: eskiAd }, data: { ulke: yeniAd } }),
    ])
  }
}
