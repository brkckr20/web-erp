import { BadRequestException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

export interface IlIlceAdlari {
  ilAd: string | null
  ilceAd: string | null
  ulkeAd: string | null
}

/**
 * Adres kayıtlarındaki il_id / ilce_id alanlarını doğrular ve metin karşılıklarını döndürür.
 * Metin kolonları (sehir/ilce veya il/ilce) geriye dönük uyumluluk için FK ile senkron tutulur.
 */
export async function ilIlceAdlari(
  prisma: PrismaService,
  ilId?: number | null,
  ilceId?: number | null,
): Promise<IlIlceAdlari> {
  if (ilceId != null && ilId == null) {
    throw new BadRequestException('Şehir seçilmeden ilçe seçilemez')
  }

  const il =
    ilId != null
      ? await prisma.il.findUnique({ where: { id: ilId }, include: { ulke: { select: { ad: true } } } })
      : null
  if (ilId != null && !il) throw new BadRequestException(`Şehir bulunamadı: ${ilId}`)

  const ilce = ilceId != null ? await prisma.ilce.findUnique({ where: { id: ilceId } }) : null
  if (ilceId != null && !ilce) throw new BadRequestException(`İlçe bulunamadı: ${ilceId}`)

  if (il && ilce && ilce.ilId !== il.id) {
    throw new BadRequestException('Seçilen ilçe seçilen şehre ait değil')
  }

  return { ilAd: il?.ad ?? null, ilceAd: ilce?.ad ?? null, ulkeAd: il?.ulke?.ad ?? null }
}

export const ulkeAdlariEslesiyor = (a: string, b: string) =>
  a.trim().toLocaleLowerCase('tr') === b.trim().toLocaleLowerCase('tr')
