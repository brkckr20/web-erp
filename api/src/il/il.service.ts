import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateIlDto } from './dto/create-il.dto'
import { UpdateIlDto } from './dto/update-il.dto'

const tekilHata = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002'

const ilInclude = { ulke: { select: { id: true, ad: true, kod: true } } } as const

type IlWithUlke = Prisma.IlGetPayload<{ include: typeof ilInclude }>

const trKarsilastir = (a: string, b: string) => a.localeCompare(b, 'tr')

@Injectable()
export class IlService {
  constructor(private prisma: PrismaService) {}

  async findAll(kullanimda?: boolean, ulkeId?: number) {
    const where: Prisma.IlWhereInput = {}
    if (kullanimda !== undefined) where.kullanimda = kullanimda
    if (ulkeId !== undefined) where.ulkeId = ulkeId
    const list = await this.prisma.il.findMany({ where, include: ilInclude })
    // TR illeri plaka sırayla önce, sonrası ülke + şehir adına göre alfabetik.
    return (list as IlWithUlke[]).sort((a, b) => {
      const pa = a.plaka ?? Number.MAX_SAFE_INTEGER
      const pb = b.plaka ?? Number.MAX_SAFE_INTEGER
      if (pa !== pb) return pa - pb
      return trKarsilastir(a.ulke.ad, b.ulke.ad) || trKarsilastir(a.ad, b.ad)
    })
  }

  async findOne(id: number) {
    const il = await this.prisma.il.findUnique({ where: { id }, include: ilInclude })
    if (!il) throw new NotFoundException('Şehir bulunamadı')
    return il
  }

  async create(dto: CreateIlDto) {
    const ad = (dto.ad ?? '').trim()
    if (!ad) throw new BadRequestException('Şehir adı zorunludur')
    if (!Number.isInteger(dto.ulkeId) || dto.ulkeId <= 0) {
      throw new BadRequestException('Ülke seçiniz')
    }
    const ulke = await this.prisma.ulke.findUnique({ where: { id: dto.ulkeId } })
    if (!ulke) throw new BadRequestException('Ülke bulunamadı')
    const plaka = dto.plaka ?? null
    await this.plakaKontrol(plaka, ulke.kod, null)
    const maxId = await this.prisma.il.aggregate({ _max: { id: true } })
    const nextId = Number(maxId._max.id ?? 0) + 1
    try {
      return await this.prisma.il.create({
        data: { id: nextId, ulkeId: ulke.id, ad, plaka, kullanimda: dto.kullanimda ?? true },
        include: ilInclude,
      })
    } catch (e) {
      if (tekilHata(e)) throw new BadRequestException('Bu ülke içinde bu şehir adı zaten kayıtlı veya plaka kodu kullanımda')
      throw e
    }
  }

  async update(id: number, dto: UpdateIlDto) {
    const mevcut = (await this.findOne(id)) as IlWithUlke
    const data: Prisma.IlUpdateInput = {}
    let ulkeKod = mevcut.ulke.kod
    if (dto.ulkeId !== undefined) {
      if (!Number.isInteger(dto.ulkeId) || dto.ulkeId <= 0) {
        throw new BadRequestException('Ülke seçiniz')
      }
      const ulke = await this.prisma.ulke.findUnique({ where: { id: dto.ulkeId } })
      if (!ulke) throw new BadRequestException('Ülke bulunamadı')
      ulkeKod = ulke.kod
      data.ulke = { connect: { id: ulke.id } }
    }
    if (dto.ad !== undefined) {
      const ad = dto.ad.trim()
      if (!ad) throw new BadRequestException('Şehir adı zorunludur')
      data.ad = ad
    }
    if (dto.plaka !== undefined) {
      const plaka = dto.plaka ?? null
      await this.plakaKontrol(plaka, ulkeKod, id)
      data.plaka = plaka
    } else if (dto.ulkeId !== undefined && ulkeKod !== 'TR' && mevcut.plaka !== null) {
      throw new BadRequestException('Bu şehirde plaka kodu var; ülke değişmeden önce plaka kodunu kaldırın')
    }
    if (dto.kullanimda !== undefined) data.kullanimda = dto.kullanimda
    try {
      return await this.prisma.il.update({ where: { id }, data, include: ilInclude })
    } catch (e) {
      if (tekilHata(e)) throw new BadRequestException('Bu ülke içinde bu şehir adı zaten kayıtlı veya plaka kodu kullanımda')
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
    if (!il) throw new NotFoundException('Şehir bulunamadı')
    if (il._count.ilceler > 0) throw new BadRequestException('Önce bu şehre bağlı ilçeleri silmelisiniz')
    if (il._count.cariHesapAdresler + il._count.depolar + il._count.sirketAdresler > 0) {
      throw new BadRequestException('Bu şehir adres kayıtlarında kullanılıyor')
    }
    return this.prisma.il.delete({ where: { id } })
  }

  private async plakaKontrol(plaka: number | null, ulkeKod: string, hariçId: number | null) {
    if (plaka == null) return
    if (!Number.isInteger(plaka) || plaka < 1 || plaka > 81) {
      throw new BadRequestException('Plaka kodu 1-81 arasında olmalıdır')
    }
    if (ulkeKod !== 'TR') {
      throw new BadRequestException('Plaka kodu yalnızca Türkiye şehirleri için girilebilir')
    }
    const mevcut = await this.prisma.il.findFirst({
      where: { plaka, ...(hariçId != null ? { id: { not: hariçId } } : {}) },
    })
    if (mevcut) throw new BadRequestException(`Bu plaka kodu zaten kullanımda: ${mevcut.ad}`)
  }
}
