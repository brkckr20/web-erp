import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateVerilenHizmetDto } from './dto/create-verilen-hizmet.dto'
import { UpdateVerilenHizmetDto } from './dto/update-verilen-hizmet.dto'

@Injectable()
export class VerilenHizmetService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.verilenHizmet.findMany({ orderBy: { kod: 'asc' } })
  }

  async findOne(id: number) {
    const kayit = await this.prisma.verilenHizmet.findUnique({ where: { id } })
    if (!kayit) throw new NotFoundException('Verilen hizmet bulunamadı')
    return kayit
  }

  async findByKod(kod: string) {
    const kayit = await this.prisma.verilenHizmet.findUnique({ where: { kod } })
    if (!kayit) throw new NotFoundException('Verilen hizmet bulunamadı')
    return kayit
  }

  async create(dto: CreateVerilenHizmetDto) {
    if (!dto.kod?.trim()) throw new BadRequestException('Kod zorunludur')
    if (!dto.ad?.trim()) throw new BadRequestException('Ad zorunludur')
    try {
      return await this.prisma.verilenHizmet.create({
        data: {
          kod: dto.kod.trim(),
          ad: dto.ad.trim(),
          erisimKodu: dto.erisimKodu?.trim() || null,
          ozelKod: dto.ozelKod?.trim() || null,
          aciklama: dto.aciklama?.trim() || null,
          kullanimda: dto.kullanimda ?? true,
        },
      })
    } catch (e) {
      this.kodHatasiniCevir(e)
      throw e
    }
  }

  async update(id: number, dto: UpdateVerilenHizmetDto) {
    await this.findOne(id)
    const data: any = { ...dto }
    if (dto.kod !== undefined) {
      if (!dto.kod.trim()) throw new BadRequestException('Kod zorunludur')
      data.kod = dto.kod.trim()
    }
    if (dto.ad !== undefined) {
      if (!dto.ad.trim()) throw new BadRequestException('Ad zorunludur')
      data.ad = dto.ad.trim()
    }
    if (dto.erisimKodu !== undefined) data.erisimKodu = dto.erisimKodu?.trim() || null
    if (dto.ozelKod !== undefined) data.ozelKod = dto.ozelKod?.trim() || null
    if (dto.aciklama !== undefined) data.aciklama = dto.aciklama?.trim() || null
    try {
      return await this.prisma.verilenHizmet.update({ where: { id }, data })
    } catch (e) {
      this.kodHatasiniCevir(e)
      throw e
    }
  }

  async remove(id: number) {
    await this.findOne(id)
    const kullanim = await this.prisma.faturaKalem.count({ where: { verilenHizmetId: id } })
    if (kullanim > 0) throw new BadRequestException('Bu verilen hizmet fatura kalemlerinde kullanılıyor, silinemez')
    return this.prisma.verilenHizmet.delete({ where: { id } })
  }

  private kodHatasiniCevir(e: unknown) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      throw new BadRequestException('Bu kod zaten kullanılıyor')
    }
  }
}
