import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { KaydetModelRenkDto } from './dto/kaydet-model-renk.dto'

function pozitifSayi(v: unknown): number | null {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : null
}

@Injectable()
export class ModelRenkService {
  constructor(private prisma: PrismaService) {}

  async findByMalzeme(malzemeId: number) {
    return this.prisma.modelRenk.findMany({
      where: { malzemeId },
      include: {
        kumasGruplari: {
          include: {
            renk: { select: { id: true, kod: true, ad: true, renk: true } },
            desen: { select: { id: true, kod: true, ad: true, renk: true } },
          },
        },
        bedenler: {
          include: {
            stickerler: { orderBy: { sira: 'asc' }, select: { sira: true, deger: true } },
          },
          orderBy: { bedenId: 'asc' },
        },
      },
      orderBy: [{ sira: 'asc' }, { id: 'asc' }],
    })
  }

  async kaydet(dto: KaydetModelRenkDto) {
    const malzemeId = pozitifSayi(dto?.malzemeId)
    if (!malzemeId) throw new NotFoundException('Model bulunamadı')
    const malzeme = await this.prisma.malzeme.findUnique({
      where: { id: malzemeId },
      select: { id: true },
    })
    if (!malzeme) throw new NotFoundException('Model bulunamadı')

    const satirlar = Array.isArray(dto.renkler) ? dto.renkler : []
    await this.prisma.$transaction(async (tx) => {
      await tx.modelRenk.deleteMany({ where: { malzemeId } })
      for (let i = 0; i < satirlar.length; i++) {
        const satir = satirlar[i] ?? {}
        const gruplar = new Map<number, { kumasGrupId: number; renkId: number | null; desenId: number | null }>()
        for (const g of satir.kumasGruplari ?? []) {
          const kumasGrupId = pozitifSayi(g?.kumasGrupId)
          if (!kumasGrupId) continue
          const renkId = pozitifSayi(g?.renkId)
          const desenId = pozitifSayi(g?.desenId)
          if (!renkId && !desenId) continue
          gruplar.set(kumasGrupId, { kumasGrupId, renkId: renkId ?? null, desenId: desenId ?? null })
        }

        const bedenler = new Map<number, { bedenId: number; aciklama: string | null; barkod: string | null; stickerler: { sira: number; deger: string }[] }>()
        for (const b of satir.bedenler ?? []) {
          const bedenId = pozitifSayi(b?.bedenId)
          if (!bedenId) continue
          const aciklama = b?.aciklama == null ? '' : String(b.aciklama).trim()
          const barkod = b?.barkod == null ? '' : String(b.barkod).trim()
          const stickerler = (b?.stickerler ?? [])
            .map((s) => ({
              sira: Number(s?.sira),
              deger: s?.deger == null ? '' : String(s.deger).trim(),
            }))
            .filter((s) => Number.isInteger(s.sira) && s.sira >= 1 && s.sira <= 10 && s.deger !== '')
          if (!aciklama && !barkod && stickerler.length === 0) continue
          bedenler.set(bedenId, {
            bedenId,
            aciklama: aciklama || null,
            barkod: barkod || null,
            stickerler,
          })
        }

        if (gruplar.size === 0 && bedenler.size === 0) continue

        await tx.modelRenk.create({
          data: {
            malzemeId,
            sira: i + 1,
            ...(gruplar.size
              ? { kumasGruplari: { create: [...gruplar.values()] } }
              : {}),
            ...(bedenler.size
              ? {
                  bedenler: {
                    create: [...bedenler.values()].map((b) => ({
                      bedenId: b.bedenId,
                      aciklama: b.aciklama,
                      barkod: b.barkod,
                      ...(b.stickerler.length ? { stickerler: { create: b.stickerler } } : {}),
                    })),
                  },
                }
              : {}),
          },
        })
      }
    }, { timeout: 30000 })

    return this.findByMalzeme(malzemeId)
  }
}
