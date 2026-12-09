import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateModelKumasGrupDto } from './dto/create-model-kumas-grup.dto'
import { SiralamaModelKumasGrupDto } from './dto/siralama-model-kumas-grup.dto'

@Injectable()
export class ModelKumasGrupService {
  constructor(private prisma: PrismaService) {}

  async findByMalzeme(malzemeId: number) {
    return this.prisma.malzemeKumasGrup.findMany({
      where: { malzemeId },
      include: { kumasGrup: true },
      orderBy: [{ sira: 'asc' }, { id: 'asc' }],
    })
  }

  async add(dto: CreateModelKumasGrupDto) {
    const malzeme = await this.prisma.malzeme.findUnique({
      where: { id: dto.malzemeId },
      select: { id: true },
    })
    if (!malzeme) {
      throw new NotFoundException('Malzeme bulunamadı, önce modeli kaydedin')
    }
    const exists = await this.prisma.malzemeKumasGrup.findUnique({
      where: { malzemeId_kumasGrupId: { malzemeId: dto.malzemeId, kumasGrupId: dto.kumasGrupId } },
    })
    if (exists) return exists
    const son = await this.prisma.malzemeKumasGrup.findFirst({
      where: { malzemeId: dto.malzemeId },
      orderBy: { sira: 'desc' },
      select: { sira: true },
    })
    return this.prisma.malzemeKumasGrup.create({
      data: { malzemeId: dto.malzemeId, kumasGrupId: dto.kumasGrupId, sira: (son?.sira ?? 0) + 1 },
      include: { kumasGrup: true },
    })
  }

  async sirala(dto: SiralamaModelKumasGrupDto) {
    const mevcut = await this.prisma.malzemeKumasGrup.findMany({
      where: { malzemeId: dto.malzemeId },
      select: { kumasGrupId: true },
    })
    const mevcutSet = new Set(mevcut.map((m) => m.kumasGrupId))
    if (dto.kumasGrupIds.length !== mevcutSet.size || dto.kumasGrupIds.some((id) => !mevcutSet.has(id))) {
      throw new BadRequestException('Varyant grubu listesi modele ait güncel kayıtlarla eşleşmiyor')
    }
    await this.prisma.$transaction(
      dto.kumasGrupIds.map((kumasGrupId, i) =>
        this.prisma.malzemeKumasGrup.update({
          where: { malzemeId_kumasGrupId: { malzemeId: dto.malzemeId, kumasGrupId } },
          data: { sira: i + 1 },
        }),
      ),
    )
    return this.findByMalzeme(dto.malzemeId)
  }

  async remove(malzemeId: number, kumasGrupId: number) {
    return this.prisma.malzemeKumasGrup.delete({
      where: { malzemeId_kumasGrupId: { malzemeId, kumasGrupId } },
    })
  }
}
