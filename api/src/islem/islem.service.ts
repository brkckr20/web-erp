import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateIslemDto } from './dto/create-islem.dto'
import { UpdateIslemDto } from './dto/update-islem.dto'

@Injectable()
export class IslemService {
  constructor(private prisma: PrismaService) {}

  private readonly hizmetMalzemeInclude = {
    hizmetMalzeme: { select: { id: true, kod: true, ad: true } },
  } as const

  findAll(tip?: number) {
    return this.prisma.islem.findMany({
      where: tip != null ? { tip } : undefined,
      orderBy: { sira: 'asc' },
      include: this.hizmetMalzemeInclude,
    })
  }

  async findOne(id: number) {
    const row = await this.prisma.islem.findUnique({ where: { id }, include: this.hizmetMalzemeInclude })
    if (!row) throw new NotFoundException('İşlem bulunamadı')
    return row
  }

  private async hizmetMalzemeDogrula(hizmetMalzemeId?: number | null) {
    if (hizmetMalzemeId == null) return null
    const malzeme = await this.prisma.malzeme.findUnique({
      where: { id: hizmetMalzemeId },
      select: { id: true, tip: true },
    })
    if (!malzeme) throw new BadRequestException('Alınan hizmet kartı bulunamadı')
    if (malzeme.tip !== 6) throw new BadRequestException('Seçilen malzeme Hizmet tipinde olmalıdır')
    return malzeme.id
  }

  async create(dto: CreateIslemDto) {
    const hizmetMalzemeId = await this.hizmetMalzemeDogrula(dto.hizmetMalzemeId)
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const kodlar = await tx.$queryRaw<{ kod: string }[]>`
            SELECT [kod] FROM [dbo].[islem] WITH (UPDLOCK, HOLDLOCK)
          `
          const max = kodlar
            .map((r) => parseInt(String(r.kod ?? '').trim(), 10))
            .filter((n) => Number.isFinite(n))
            .reduce((m, n) => Math.max(m, n), 0)
          const kod = String(max + 1).padStart(2, '0')
          return tx.islem.create({
            data: {
              kod,
              ad: (dto.ad ?? '').trim(),
              birim: dto.birim?.trim() ? dto.birim.trim() : null,
              sira: dto.sira ?? 0,
              aktif: dto.aktif ?? true,
              tip: dto.tip ?? 1,
              varsayilan: dto.varsayilan ?? false,
              hizmetMalzemeId,
            },
            include: this.hizmetMalzemeInclude,
          })
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      )
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Kod çakışması oluştu, tekrar deneyin')
      }
      throw e
    }
  }

  async update(id: number, dto: UpdateIslemDto) {
    await this.findOne(id)
    const hizmetMalzemeId =
      dto.hizmetMalzemeId !== undefined ? await this.hizmetMalzemeDogrula(dto.hizmetMalzemeId) : undefined
    return this.prisma.islem.update({
      where: { id },
      data: {
        ...(dto.ad !== undefined ? { ad: dto.ad.trim() } : {}),
        ...(dto.birim !== undefined ? { birim: dto.birim?.trim() ? dto.birim.trim() : null } : {}),
        ...(dto.sira !== undefined ? { sira: dto.sira } : {}),
        ...(dto.aktif !== undefined ? { aktif: dto.aktif } : {}),
        ...(dto.tip !== undefined ? { tip: dto.tip } : {}),
        ...(dto.varsayilan !== undefined ? { varsayilan: dto.varsayilan } : {}),
        ...(hizmetMalzemeId !== undefined ? { hizmetMalzemeId } : {}),
      },
      include: this.hizmetMalzemeInclude,
    })
  }

  async remove(id: number) {
    await this.findOne(id)
    return this.prisma.islem.delete({ where: { id } })
  }
}
