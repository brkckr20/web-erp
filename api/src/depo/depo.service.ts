import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateDepoDto } from './dto/create-depo.dto'
import { UpdateDepoDto } from './dto/update-depo.dto'
import { ilIlceAdlari, ulkeAdlariEslesiyor } from '../il/adres-il-ilce.util'

@Injectable()
export class DepoService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.depo.findMany({ orderBy: { kod: 'asc' } })
  }

  // Oturumdaki kullanıcının fiş ekranlarında seçebileceği depolar.
  // Atama yapılmışsa yalnızca atanan aktif depolar; yoksa tüm aktif depolar.
  async atananlar(kullaniciId: number) {
    const atamalar = await this.prisma.kullaniciDepo.findMany({
      where: { kullaniciId },
      include: { depo: true },
      orderBy: [{ varsayilan: 'desc' }, { depo: { kod: 'asc' } }],
    })
    if (atamalar.length > 0) {
      const aktif = atamalar.filter((a) => a.depo.durum)
      const varsayilan = aktif.find((a) => a.varsayilan)
      return {
        depolar: aktif.map((a) => a.depo),
        varsayilanDepoKod: varsayilan?.depo.kod ?? null,
      }
    }
    const depolar = await this.prisma.depo.findMany({
      where: { durum: true },
      orderBy: { kod: 'asc' },
    })
    return { depolar, varsayilanDepoKod: null }
  }

  async findOne(id: number) {
    const depo = await this.prisma.depo.findUnique({ where: { id } })
    if (!depo) throw new NotFoundException('Depo bulunamadı')
    return depo
  }

  async findByKod(kod: string) {
    const depo = await this.prisma.depo.findUnique({ where: { kod } })
    if (!depo) throw new NotFoundException('Depo bulunamadı')
    return depo
  }

  // FK seçilmişse il/ilçe adlarını metin kolonlarına da yazar (geriye dönük uyumluluk).
  private async depoVerisi<T extends { ilId?: number | null; ilceId?: number | null; ulke?: string | null; sehir?: string | null; ilce?: string | null }>(dto: T) {
    const { ilId, ilceId, ...rest } = dto
    const adlar = await ilIlceAdlari(this.prisma, ilId, ilceId)
    const ulkeTexti = (dto.ulke ?? '').trim()
    if (ilId != null && ulkeTexti && adlar.ulkeAd && !ulkeAdlariEslesiyor(ulkeTexti, adlar.ulkeAd)) {
      throw new BadRequestException(`Seçilen şehir (${adlar.ilAd}) ${adlar.ulkeAd} ülkesine ait; depoda seçili ülke: ${ulkeTexti}`)
    }
    return {
      ...rest,
      ...(ilId !== undefined ? { ilId, sehir: adlar.ilAd } : {}),
      ...(ilceId !== undefined ? { ilceId, ilce: adlar.ilceAd } : {}),
    }
  }

  async create(dto: CreateDepoDto) {
    const data = await this.depoVerisi(dto)
    return this.prisma.depo.create({ data })
  }

  async update(id: number, dto: UpdateDepoDto) {
    await this.findOne(id)
    const data = await this.depoVerisi(dto)
    return this.prisma.depo.update({ where: { id }, data })
  }

  async remove(id: number) {
    await this.findOne(id)
    return this.prisma.depo.delete({ where: { id } })
  }
}
