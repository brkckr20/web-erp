import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateSuslemeDto } from './dto/create-susleme.dto'
import { UpdateSuslemeDto } from './dto/update-susleme.dto'

const INCLUDE = {
  musteriCari: { select: { id: true, kod: true, ad: true } },
  maliyetGrup: { select: { kod: true, ad: true } },
}

@Injectable()
export class SuslemeService {
  constructor(private prisma: PrismaService) {}

  findAll(q?: string) {
    const ara = q?.trim()
    return this.prisma.susleme.findMany({
      where: ara
        ? { OR: [{ kod: { contains: ara } }, { ad: { contains: ara } }] }
        : undefined,
      include: INCLUDE,
      orderBy: { kod: 'asc' },
    })
  }

  async findOne(id: number) {
    const s = await this.prisma.susleme.findUnique({ where: { id }, include: INCLUDE })
    if (!s) throw new NotFoundException('Süsleme bulunamadı')
    return s
  }

  async create(dto: CreateSuslemeDto) {
    const kod = dto.kod?.trim()
    const ad = dto.ad?.trim()
    if (!kod) throw new BadRequestException('Süsleme kodu zorunludur')
    if (!ad) throw new BadRequestException('Süsleme adı zorunludur')
    const mevcut = await this.prisma.susleme.findUnique({ where: { kod } })
    if (mevcut) throw new BadRequestException(`"${kod}" kodlu süsleme zaten kayıtlı`)
    return this.prisma.susleme.create({
      data: { ...dto, kod, ad },
      include: INCLUDE,
    })
  }

  async update(id: number, dto: UpdateSuslemeDto) {
    await this.findOne(id)
    const kod = dto.kod?.trim()
    const ad = dto.ad?.trim()
    if (dto.kod !== undefined && !kod) throw new BadRequestException('Süsleme kodu zorunludur')
    if (dto.ad !== undefined && !ad) throw new BadRequestException('Süsleme adı zorunludur')
    if (kod) {
      const mevcut = await this.prisma.susleme.findFirst({ where: { kod, NOT: { id } } })
      if (mevcut) throw new BadRequestException(`"${kod}" kodlu süsleme zaten kayıtlı`)
    }
    return this.prisma.susleme.update({
      where: { id },
      data: { ...dto, ...(kod ? { kod } : {}), ...(ad ? { ad } : {}) },
      include: INCLUDE,
    })
  }

  async remove(id: number) {
    await this.findOne(id)
    const kullanim = await this.prisma.receteKalem.count({ where: { suslemeId: id } })
    if (kullanim > 0) throw new BadRequestException('Bu süsleme reçetede kullanılıyor, silinemez')
    return this.prisma.susleme.delete({ where: { id } })
  }
}
