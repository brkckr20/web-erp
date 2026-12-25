import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateIlceDto } from './dto/create-ilce.dto'
import { UpdateIlceDto } from './dto/update-ilce.dto'

const tekilHata = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002'

const ilOzet = { select: { id: true, ad: true, ulke: { select: { ad: true, kod: true } } } }

@Injectable()
export class IlceService {
  constructor(private prisma: PrismaService) {}

  findAll(ilId?: number, kullanimda?: boolean) {
    return this.prisma.ilce.findMany({
      where: {
        ...(ilId !== undefined ? { ilId } : {}),
        ...(kullanimda !== undefined ? { kullanimda } : {}),
      },
      include: { il: ilOzet },
      orderBy: [{ ilId: 'asc' }, { ad: 'asc' }],
    })
  }

  async findOne(id: number) {
    const ilce = await this.prisma.ilce.findUnique({ where: { id }, include: { il: ilOzet } })
    if (!ilce) throw new NotFoundException('İlçe bulunamadı')
    return ilce
  }

  private async ilDogrula(ilId: number) {
    const il = await this.prisma.il.findUnique({ where: { id: ilId } })
    if (!il) throw new BadRequestException(`İl bulunamadı: ${ilId}`)
  }

  async create(dto: CreateIlceDto) {
    const ad = (dto.ad ?? '').trim()
    if (!ad) throw new BadRequestException('İlçe adı zorunludur')
    if (!Number.isInteger(dto.ilId)) throw new BadRequestException('İl seçilmelidir')
    await this.ilDogrula(dto.ilId)
    try {
      return await this.prisma.ilce.create({
        data: { ilId: dto.ilId, ad, kullanimda: dto.kullanimda ?? true },
        include: { il: ilOzet },
      })
    } catch (e) {
      if (tekilHata(e)) throw new BadRequestException('Bu ilçe bu ilde zaten kayıtlı')
      throw e
    }
  }

  async update(id: number, dto: UpdateIlceDto) {
    await this.findOne(id)
    const data: Prisma.IlceUpdateInput = {}
    if (dto.ilId !== undefined) {
      await this.ilDogrula(dto.ilId)
      data.il = { connect: { id: dto.ilId } }
    }
    if (dto.ad !== undefined) {
      const ad = dto.ad.trim()
      if (!ad) throw new BadRequestException('İlçe adı zorunludur')
      data.ad = ad
    }
    if (dto.kullanimda !== undefined) data.kullanimda = dto.kullanimda
    try {
      return await this.prisma.ilce.update({ where: { id }, data, include: { il: ilOzet } })
    } catch (e) {
      if (tekilHata(e)) throw new BadRequestException('Bu ilçe bu ilde zaten kayıtlı')
      throw e
    }
  }

  async remove(id: number) {
    const ilce = await this.prisma.ilce.findUnique({
      where: { id },
      include: {
        _count: { select: { cariHesapAdresler: true, depolar: true, sirketAdresler: true } },
      },
    })
    if (!ilce) throw new NotFoundException('İlçe bulunamadı')
    if (ilce._count.cariHesapAdresler + ilce._count.depolar + ilce._count.sirketAdresler > 0) {
      throw new BadRequestException('Bu ilçe adres kayıtlarında kullanılıyor')
    }
    return this.prisma.ilce.delete({ where: { id } })
  }
}
