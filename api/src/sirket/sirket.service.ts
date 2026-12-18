import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateSirketDto, SirketAdresDto, UpdateSirketDto } from './dto/create-sirket.dto'
import { ilIlceAdlari } from '../il/adres-il-ilce.util'

const include = {
  adresler: { orderBy: { sira: 'asc' as const } },
  webler: { orderBy: { sira: 'asc' as const } },
  ibanlar: { orderBy: { sira: 'asc' as const } },
}

@Injectable()
export class SirketService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.sirket.findMany({ orderBy: { ad: 'asc' }, include })
  }

  async findOne(id: number) {
    const item = await this.prisma.sirket.findUnique({ where: { id }, include })
    if (!item) throw new NotFoundException('Şirket bulunamadı')
    return item
  }

  // FK seçilmişse il/ilçe adlarını metin kolonlarına da yazar (geriye dönük uyumluluk).
  private async adresleriCoz(adresler?: SirketAdresDto[]) {
    if (!adresler?.length) return adresler
    const sonuc: SirketAdresDto[] = []
    for (const a of adresler) {
      const { ilId, ilceId, ...rest } = a
      const adlar = await ilIlceAdlari(this.prisma, ilId, ilceId)
      sonuc.push({
        ...rest,
        ...(ilId !== undefined ? { ilId, il: adlar.ilAd } : {}),
        ...(ilceId !== undefined ? { ilceId, ilce: adlar.ilceAd } : {}),
      })
    }
    return sonuc
  }

  async create(dto: CreateSirketDto) {
    const { adresler, webler, ibanlar, ...sirket } = dto
    const cozulenAdresler = await this.adresleriCoz(adresler)
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.sirket.create({ data: sirket })
      if (cozulenAdresler?.length) {
        for (const [i, a] of cozulenAdresler.entries()) {
          const { id: _id, ...rest } = a
          await tx.sirketAdres.create({ data: { ...rest, sira: rest.sira ?? i, sirketId: created.id } })
        }
      }
      if (webler?.length) {
        for (const [i, w] of webler.entries()) {
          const { id: _id, ...rest } = w
          await tx.sirketWeb.create({ data: { ...rest, sira: rest.sira ?? i, sirketId: created.id } })
        }
      }
      if (ibanlar?.length) {
        for (const [i, b] of ibanlar.entries()) {
          const { id: _id, ...rest } = b
          await tx.sirketIban.create({ data: { ...rest, sira: rest.sira ?? i, sirketId: created.id } })
        }
      }
      return tx.sirket.findUnique({ where: { id: created.id }, include })
    })
  }

  async update(id: number, dto: UpdateSirketDto) {
    await this.findOne(id)
    const { adresler, webler, ibanlar, ...sirket } = dto
    const cozulenAdresler = Array.isArray(adresler) ? await this.adresleriCoz(adresler) : adresler
    return this.prisma.$transaction(async (tx) => {
      await tx.sirket.update({ where: { id }, data: sirket })
      if (Array.isArray(cozulenAdresler)) {
        await tx.sirketAdres.deleteMany({ where: { sirketId: id } })
        for (const [i, a] of cozulenAdresler.entries()) {
          const { id: _id, ...rest } = a
          await tx.sirketAdres.create({ data: { ...rest, sira: rest.sira ?? i, sirketId: id } })
        }
      }
      if (Array.isArray(webler)) {
        await tx.sirketWeb.deleteMany({ where: { sirketId: id } })
        for (const [i, w] of webler.entries()) {
          const { id: _id, ...rest } = w
          await tx.sirketWeb.create({ data: { ...rest, sira: rest.sira ?? i, sirketId: id } })
        }
      }
      if (Array.isArray(ibanlar)) {
        await tx.sirketIban.deleteMany({ where: { sirketId: id } })
        for (const [i, b] of ibanlar.entries()) {
          const { id: _id, ...rest } = b
          await tx.sirketIban.create({ data: { ...rest, sira: rest.sira ?? i, sirketId: id } })
        }
      }
      return tx.sirket.findUnique({ where: { id }, include })
    })
  }

  async remove(id: number) {
    await this.findOne(id)
    return this.prisma.$transaction(async (tx) => {
      await tx.sirketAdres.deleteMany({ where: { sirketId: id } })
      await tx.sirketWeb.deleteMany({ where: { sirketId: id } })
      await tx.sirketIban.deleteMany({ where: { sirketId: id } })
      return tx.sirket.delete({ where: { id } })
    })
  }
}
