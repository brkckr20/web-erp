import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateOzellikKodlamaDto } from './dto/create-ozellik-kodlama.dto'
import { UpdateOzellikKodlamaDto } from './dto/update-ozellik-kodlama.dto'

function ayniAd(a: string, b: string) {
  return a.trim().toLocaleLowerCase('tr-TR') === b.trim().toLocaleLowerCase('tr-TR')
}

@Injectable()
export class OzellikKodlamaService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.ozellikKodlama.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] })
  }

  findByKategori(kategori: string) {
    return this.prisma.ozellikKodlama.findMany({
      where: { kategori },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    })
  }

  async findOne(id: number) {
    const o = await this.prisma.ozellikKodlama.findUnique({ where: { id } })
    if (!o) throw new NotFoundException('OzellikKodlama bulunamadı')
    return o
  }

  async create(dto: CreateOzellikKodlamaDto) {
    const ad = dto.ad.trim()
    const mevcut = await this.prisma.ozellikKodlama.findMany({
      where: { kategori: dto.kategori },
      select: { ad: true },
    })
    if (mevcut.some((o) => ayniAd(o.ad, ad))) {
      throw new ConflictException(`"${ad}" bu kategoride zaten kayıtlı`)
    }
    return this.prisma.ozellikKodlama.create({ data: { ...dto, ad } })
  }

  async update(id: number, dto: UpdateOzellikKodlamaDto) {
    const mevcutKayit = await this.findOne(id)
    const ad = dto.ad?.trim() ?? mevcutKayit.ad
    const kategori = dto.kategori ?? mevcutKayit.kategori
    const ayniKategori = await this.prisma.ozellikKodlama.findMany({
      where: { kategori, NOT: { id } },
      select: { ad: true },
    })
    if (ayniKategori.some((o) => ayniAd(o.ad, ad))) {
      throw new ConflictException(`"${ad}" bu kategoride zaten kayıtlı`)
    }
    return this.prisma.ozellikKodlama.update({ where: { id }, data: { ...dto, ad, kategori } })
  }

  async remove(id: number) {
    await this.findOne(id)
    return this.prisma.ozellikKodlama.delete({ where: { id } })
  }
}
