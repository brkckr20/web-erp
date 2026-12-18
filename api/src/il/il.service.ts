import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateIlDto } from './dto/create-il.dto'
import { UpdateIlDto } from './dto/update-il.dto'

const tekilHata = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002'

@Injectable()
export class IlService {
  constructor(private prisma: PrismaService) {}

  findAll(kullanimda?: boolean) {
    return this.prisma.il.findMany({
      where: kullanimda === undefined ? undefined : { kullanimda },
      orderBy: { id: 'asc' },
    })
  }

  async findOne(id: number) {
    const il = await this.prisma.il.findUnique({ where: { id } })
    if (!il) throw new NotFoundException('İl bulunamadı')
    return il
  }

  async create(dto: CreateIlDto) {
    const ad = (dto.ad ?? '').trim()
    if (!ad) throw new BadRequestException('İl adı zorunludur')
    if (!Number.isInteger(dto.id) || dto.id <= 0) {
      throw new BadRequestException('Plaka kodu pozitif tam sayı olmalıdır')
    }
    try {
      return await this.prisma.il.create({
        data: { id: dto.id, ad, kullanimda: dto.kullanimda ?? true },
      })
    } catch (e) {
      if (tekilHata(e)) throw new BadRequestException('Bu plaka kodu veya il adı zaten kayıtlı')
      throw e
    }
  }

  async update(id: number, dto: UpdateIlDto) {
    await this.findOne(id)
    const data: Prisma.IlUpdateInput = {}
    if (dto.ad !== undefined) {
      const ad = dto.ad.trim()
      if (!ad) throw new BadRequestException('İl adı zorunludur')
      data.ad = ad
    }
    if (dto.kullanimda !== undefined) data.kullanimda = dto.kullanimda
    try {
      return await this.prisma.il.update({ where: { id }, data })
    } catch (e) {
      if (tekilHata(e)) throw new BadRequestException('Bu il adı zaten kayıtlı')
      throw e
    }
  }

  async remove(id: number) {
    const il = await this.prisma.il.findUnique({
      where: { id },
      include: {
        _count: {
          select: { ilceler: true, cariHesapAdresler: true, depolar: true, sirketAdresler: true },
        },
      },
    })
    if (!il) throw new NotFoundException('İl bulunamadı')
    if (il._count.ilceler > 0) throw new BadRequestException('Önce bu ile bağlı ilçeleri silmelisiniz')
    if (il._count.cariHesapAdresler + il._count.depolar + il._count.sirketAdresler > 0) {
      throw new BadRequestException('Bu il adres kayıtlarında kullanılıyor')
    }
    return this.prisma.il.delete({ where: { id } })
  }
}
