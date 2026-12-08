import { Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateBaskiDesenDto } from './dto/create-baski-desen.dto'
import { UpdateBaskiDesenDto } from './dto/update-baski-desen.dto'

@Injectable()
export class BaskiDesenService {
  constructor(private prisma: PrismaService) {}

  private readonly select = {
    id: true,
    kod: true,
    ad: true,
    aciklama: true,
    renk: true,
    cariKodu: true,
    talepTarihi: true,
    okeyTarihi: true,
    fiyat: true,
    dovizCinsi: true,
    kullanimda: true,
    createdAt: true,
    updatedAt: true,
    cariHesap: { select: { ad: true } },
  }

  private format(r: any) {
    const { cariHesap, ...rest } = r
    return { ...rest, cariAdi: cariHesap?.ad ?? null }
  }

  private toData(dto: CreateBaskiDesenDto | UpdateBaskiDesenDto) {
    const data: any = { ...dto }
    if ('cariKodu' in dto) data.cariKodu = dto.cariKodu || null
    if ('talepTarihi' in dto) data.talepTarihi = dto.talepTarihi ? new Date(dto.talepTarihi) : null
    if ('okeyTarihi' in dto) data.okeyTarihi = dto.okeyTarihi ? new Date(dto.okeyTarihi) : null
    if ('fiyat' in dto) data.fiyat = dto.fiyat === null || dto.fiyat === undefined ? null : new Prisma.Decimal(dto.fiyat)
    return data
  }

  async findAll() {
    const list = await this.prisma.baskiDesen.findMany({ select: this.select, orderBy: { kod: 'asc' } })
    return list.map((r) => this.format(r))
  }

  async findOne(id: number) {
    const r = await this.prisma.baskiDesen.findUnique({ where: { id }, select: this.select })
    if (!r) throw new NotFoundException('Baskı deseni bulunamadı')
    return this.format(r)
  }

  async create(dto: CreateBaskiDesenDto) {
    const r = await this.prisma.baskiDesen.create({ data: this.toData(dto), select: this.select })
    return this.format(r)
  }

  async update(id: number, dto: UpdateBaskiDesenDto) {
    await this.prisma.baskiDesen.findUniqueOrThrow({ where: { id } }).catch(() => {
      throw new NotFoundException('Baskı deseni bulunamadı')
    })
    const r = await this.prisma.baskiDesen.update({ where: { id }, data: this.toData(dto), select: this.select })
    return this.format(r)
  }

  async remove(id: number) {
    await this.prisma.baskiDesen.findUniqueOrThrow({ where: { id } }).catch(() => {
      throw new NotFoundException('Baskı deseni bulunamadı')
    })
    return this.prisma.baskiDesen.delete({ where: { id } })
  }
}
