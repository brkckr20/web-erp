import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateBaskiDesenDto } from './dto/create-baski-desen.dto'
import { UpdateBaskiDesenDto } from './dto/update-baski-desen.dto'

@Injectable()
export class BaskiDesenService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.baskiDesen.findMany({ orderBy: { kod: 'asc' } })
  }

  async findOne(id: number) {
    const r = await this.prisma.baskiDesen.findUnique({ where: { id } })
    if (!r) throw new NotFoundException('Baskı deseni bulunamadı')
    return r
  }

  create(dto: CreateBaskiDesenDto) {
    return this.prisma.baskiDesen.create({ data: dto })
  }

  async update(id: number, dto: UpdateBaskiDesenDto) {
    await this.findOne(id)
    return this.prisma.baskiDesen.update({ where: { id }, data: dto })
  }

  async remove(id: number) {
    await this.findOne(id)
    return this.prisma.baskiDesen.delete({ where: { id } })
  }
}
