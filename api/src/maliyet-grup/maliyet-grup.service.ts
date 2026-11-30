import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateMaliyetGrupDto } from './dto/create-maliyet-grup.dto'
import { UpdateMaliyetGrupDto } from './dto/update-maliyet-grup.dto'

@Injectable()
export class MaliyetGrupService {
  constructor(private prisma: PrismaService) {}

  findAll(tur?: string) {
    const turler = tur?.split(',').map((t) => t.trim()).filter(Boolean)
    return this.prisma.maliyetGrup.findMany({
      where: turler?.length ? { tur: { in: turler } } : undefined,
      orderBy: { kod: 'asc' },
    })
  }

  async findOne(id: number) {
    const g = await this.prisma.maliyetGrup.findUnique({ where: { id } })
    if (!g) throw new NotFoundException('Maliyet grubu bulunamadı')
    return g
  }

  async findByKod(kod: string) {
    const g = await this.prisma.maliyetGrup.findUnique({ where: { kod } })
    if (!g) throw new NotFoundException('Maliyet grubu bulunamadı')
    return g
  }

  async create(dto: CreateMaliyetGrupDto) {
    return this.prisma.maliyetGrup.create({
      data: {
        kod: dto.kod,
        ad: dto.ad,
        tur: dto.tur ?? 'diger',
        kullanimda: dto.kullanimda ?? true,
      },
    })
  }

  async update(id: number, dto: UpdateMaliyetGrupDto) {
    await this.findOne(id)
    return this.prisma.maliyetGrup.update({ where: { id }, data: dto })
  }

  async remove(id: number) {
    await this.findOne(id)
    return this.prisma.maliyetGrup.delete({ where: { id } })
  }
}
