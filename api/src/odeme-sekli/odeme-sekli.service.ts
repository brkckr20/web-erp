import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateOdemeSekliDto } from './dto/create-odeme-sekli.dto'
import { UpdateOdemeSekliDto } from './dto/update-odeme-sekli.dto'

const metin = (v?: string | null) => {
  const s = (v ?? '').trim()
  return s ? s : null
}

@Injectable()
export class OdemeSekliService {
  constructor(private prisma: PrismaService) {}

  findAll(kullanimda?: boolean) {
    return this.prisma.odemeSekli.findMany({
      where: kullanimda === undefined ? undefined : { kullanimda },
      orderBy: [{ sira: 'asc' }, { kod: 'asc' }],
    })
  }

  async findOne(id: number) {
    const kayit = await this.prisma.odemeSekli.findUnique({ where: { id } })
    if (!kayit) throw new NotFoundException('Ödeme şekli bulunamadı')
    return kayit
  }

  async findByKod(kod: string) {
    const kayit = await this.prisma.odemeSekli.findUnique({ where: { kod } })
    if (!kayit) throw new NotFoundException(`Ödeme şekli bulunamadı: ${kod}`)
    return kayit
  }

  async create(dto: CreateOdemeSekliDto) {
    const veri = await this.veri(dto)
    try {
      return await this.prisma.odemeSekli.create({ data: veri })
    } catch (e) {
      if (this.tekilHata(e)) throw new BadRequestException(`Bu kod zaten kullanımda: ${veri.kod}`)
      throw e
    }
  }

  async update(id: number, dto: UpdateOdemeSekliDto) {
    await this.findOne(id)
    const veri = await this.veri(dto)
    try {
      return await this.prisma.odemeSekli.update({ where: { id }, data: veri })
    } catch (e) {
      if (this.tekilHata(e)) throw new BadRequestException(`Bu kod zaten kullanımda: ${veri.kod}`)
      throw e
    }
  }

  async remove(id: number) {
    await this.findOne(id)
    return this.prisma.odemeSekli.delete({ where: { id } })
  }

  private async veri(dto: CreateOdemeSekliDto | UpdateOdemeSekliDto) {
    const kod = (dto.kod ?? '').trim()
    const ad = (dto.ad ?? '').trim()
    if (!kod) throw new BadRequestException('Kod zorunludur')
    if (!ad) throw new BadRequestException('Ad zorunludur')
    const hesapKodu = metin(dto.hesapKodu)
    if (hesapKodu) {
      const hesap = await this.prisma.muhasebeHesap.findUnique({ where: { kod: hesapKodu }, select: { kod: true } })
      if (!hesap) throw new BadRequestException(`Hesap planında bulunamadı: ${hesapKodu}`)
    }
    return {
      kod,
      ad,
      erisimKodu: metin(dto.erisimKodu),
      ozelKod: metin(dto.ozelKod),
      hesapKodu,
      kasaTipi: dto.kasaTipi === true,
      sira: Number(dto.sira ?? 0) || 0,
      kullanimda: dto.kullanimda !== false,
      aciklama: metin(dto.aciklama),
    }
  }

  private tekilHata(e: unknown) {
    return e instanceof Error && e.message.includes('Unique constraint failed')
  }
}
