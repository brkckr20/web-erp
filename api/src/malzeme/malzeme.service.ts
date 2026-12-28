import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateMalzemeDto } from './dto/create-malzeme.dto'
import { UpdateMalzemeDto } from './dto/update-malzeme.dto'
import { KopyalaMalzemeDto } from './dto/kopyala-malzeme.dto'

@Injectable()
export class MalzemeService {
  constructor(private prisma: PrismaService) {}

  private includeUretici = {
    kumasTuru: true,
    aksesuarTipi: true,
    markaRef: true,
    ureticiFirma: { select: { id: true, kod: true, ad: true } },
  }

  private formatResult(m: any) {
    const { ureticiFirma, ...rest } = m
    return { ...rest, cariAdi: ureticiFirma?.ad ?? null }
  }

  async findAll(tip?: number) {
    const where = tip != null ? { tip } : undefined
    const list = await this.prisma.malzeme.findMany({
      where,
      include: this.includeUretici,
      orderBy: { kod: 'asc' },
    })
    return list.map(this.formatResult)
  }

  async findOne(id: number) {
    const m = await this.prisma.malzeme.findUnique({
      where: { id },
      include: this.includeUretici,
    })
    if (!m) throw new NotFoundException('Malzeme bulunamadı')
    return this.formatResult(m)
  }

  async findByKod(kod: string) {
    const m = await this.prisma.malzeme.findUnique({
      where: { kod },
      include: this.includeUretici,
    })
    if (!m) throw new NotFoundException('Malzeme bulunamadı')
    return this.formatResult(m)
  }

  async nextKod(numaratorId: number) {
    const num = await this.prisma.numarator.findUnique({ where: { id: numaratorId } })
    if (!num) throw new NotFoundException('Numaratör bulunamadı')
    if (!num.kullanimda) throw new BadRequestException('Numaratör kullanımda değil')

    const yeniNo = num.sonNo + 1
    const kod = `${num.onEk}${String(yeniNo).padStart(3, '0')}`

    await this.prisma.numarator.update({
      where: { id: numaratorId },
      data: { sonNo: yeniNo },
    })

    return { kod }
  }

  private prepareData(data: any) {
    delete data.id
    delete data.createdAt
    delete data.updatedAt
    delete data.cariAdi
    delete data.ureticiFirma
    delete data.kalemler
    delete data.isEmriKalemler
    delete data.kkKalemler
    delete data.receteler
    delete data.receteKalemler
    delete data.malzemeBedenler
    delete data.malzemeKumasGruplari
    delete data.stickerSablonlari
    delete data.modelRenkleri
    delete data.markaRef
    delete data.grup
    delete data.kumasTuru
    delete data.numarator
    delete data.iplikNoRef
    delete data.iplikCinsiRef
    delete data.iplikKompozisyonRef
    delete data.aksesuarTipi
    delete data.maliyetGrup
    // boş string FK patlatır → null yap (alan zorunlu değil)
    if (data.ureticiFirmaKodu != null && String(data.ureticiFirmaKodu).trim() === '') {
      data.ureticiFirmaKodu = null
    }
    if (data.maliyetGrupKodu != null && String(data.maliyetGrupKodu).trim() === '') {
      data.maliyetGrupKodu = null
    }
    return data
  }

  private readonly aksesuarTipAlanlari: Record<string, string[]> = {
    'ara karton': ['cinsi', 'ebat', 'marka'],
    'askı': ['cinsi', 'renk', 'ebat', 'ureticiKodu', 'marka', 'ozellik1'],
    'çıt çıt': ['cinsi', 'renk', 'ebat', 'ureticiKodu', 'ozellik1', 'ozellik2', 'marka'],
    'dantel': ['cinsi', 'desenKodu', 'ebat'],
    'ekstrafor': ['cinsi', 'renk', 'ozellik1', 'ebat'],
    'fermuar': ['cinsi', 'renk', 'ebat', 'ureticiKodu', 'ozellik1', 'ozellik2', 'ozellik3'],
    'genel': ['cinsi', 'ebat', 'renk', 'ozellik1'],
    'grogren': ['cinsi', 'renk', 'ebat', 'ozellik1'],
    'kordon': ['cinsi', 'ebat', 'renk', 'ozellik1', 'ozellik2', 'ozellik3'],
    'kursör': ['cinsi', 'ebat', 'renk', 'ozellik1', 'ozellik2', 'ureticiKodu'],
    'etiket': ['cinsi', 'renk', 'ebat', 'ureticiKodu', 'derece', 'ozellik1', 'ozellik2', 'ozellik3', 'ozellik4'],
    'paket kartı': ['cinsi', 'renk', 'ureticiKodu', 'ebat', 'ozellik1', 'ozellik2', 'ozellik3', 'ozellik4'],
    'kapaklı poşet': ['cinsi', 'enOlcu', 'boyOlcu', 'kapak', 'micron', 'adetAgirlik', 'ozellik1', 'ozellik2'],
    'koli': ['ebat', 'ozellik1'],
    'kutu': ['cinsi', 'ebat', 'renk', 'ozellik1', 'ozellik2', 'ozellik3', 'ozellik4'],
    'lastik': ['cinsi', 'ebat', 'renk', 'ozellik1'],
    'ponpon': ['cinsi', 'ebat'],
    'poşet': ['cinsi', 'enOlcu', 'boyOlcu', 'renk', 'ozellik1', 'ozellik2', 'micron', 'adetAgirlik'],
    'püskül': ['cinsi', 'ebat'],
    'pvc çanta': ['cinsi', 'ebat', 'renk', 'ozellik1', 'ozellik2', 'micron'],
    'saçak': ['cinsi', 'ebat', 'model'],
    'saten kurdela': ['cinsi', 'ebat', 'renk', 'ozellik1'],
    'sticker': ['cinsi', 'ebat', 'renk', 'marka', 'ozellik1', 'ozellik2', 'ozellik3'],
  }
  private readonly aksesuarVarsayilanAlanlar = ['cinsi', 'renk', 'ebat', 'ureticiKodu', 'marka', 'ozellik1']
  private readonly aksesuarAlanMap: Record<string, string> = {
    cinsi: 'cinsi',
    renk: 'renk',
    ebat: 'ebat',
    desenKodu: 'desenKodu',
    ureticiKodu: 'ureticiUrunKodu',
    marka: 'markaId',
    ozellik1: 'ozellik1',
    ozellik2: 'ozellik2',
    ozellik3: 'ozellik3',
    ozellik4: 'ozellik4',
    derece: 'derece',
    enOlcu: 'enOlcu',
    boyOlcu: 'boyOlcu',
    kapak: 'kapak',
    micron: 'micron',
    adetAgirlik: 'adetAgirlik',
    model: 'model',
  }

  private mukerrerDeger(v: unknown) {
    if (v == null) return null
    if (typeof v === 'string') {
      const t = v.trim()
      return t === '' ? null : t
    }
    return v
  }

  private async aksesuarMukerrerKontrol(veri: any, haricId?: number) {
    if (Number(veri.tip) !== 4) return
    const tipId = veri.aksesuarTipiId ?? null
    let alanlar = this.aksesuarVarsayilanAlanlar
    if (tipId != null) {
      const tip = await this.prisma.aksesuarTipi.findUnique({ where: { id: Number(tipId) }, select: { ad: true } })
      const ad = (tip?.ad ?? '').trim().toLocaleLowerCase('tr')
      if (ad && this.aksesuarTipAlanlari[ad]) alanlar = this.aksesuarTipAlanlari[ad]
    }
    const alanlarDb = [...new Set(alanlar.map((a) => this.aksesuarAlanMap[a]).filter(Boolean))]
    const select: Record<string, boolean> = { id: true, kod: true }
    for (const f of alanlarDb) select[f] = true
    const adaylar = await this.prisma.malzeme.findMany({
      where: {
        tip: 4,
        ...(tipId != null ? { aksesuarTipiId: Number(tipId) } : { aksesuarTipiId: null }),
        ...(haricId ? { id: { not: haricId } } : {}),
      },
      select: select as any,
    })
    const mevcut = adaylar.find((m: any) =>
      alanlarDb.every((f) => this.mukerrerDeger(m[f]) === this.mukerrerDeger(veri[f])),
    )
    if (mevcut) {
      throw new BadRequestException(`Aynı özelliklere sahip aksesuar zaten kayıtlı: ${mevcut.kod}`)
    }
  }

  private async ureticiKoduKontrol(kod: string | null | undefined) {
    if (kod == null) return
    const cari = await this.prisma.cariHesap.findUnique({ where: { kod }, select: { id: true } })
    if (!cari) {
      throw new BadRequestException(`"${kod}" cari kodu bulunamadı. Önce cari kartı açın veya alanı boş bırakın.`)
    }
  }

  private async maliyetGrupKoduKontrol(kod: string | null | undefined) {
    if (kod == null) return
    const grup = await this.prisma.maliyetGrup.findUnique({ where: { kod }, select: { id: true } })
    if (!grup) {
      throw new BadRequestException(`"${kod}" maliyet grup kodu bulunamadı. Önce maliyet grubu tanımlayın veya alanı boş bırakın.`)
    }
  }

  private sayiyaCevir(v: unknown): number | null {
    if (v == null) return null
    const s = String(v).trim().replace(',', '.')
    if (!s) return null
    const n = Number(s)
    return Number.isFinite(n) ? n : null
  }

  /** Poşet birim ağırlığı: EN × BOY × MİKRON / 1000. Ölçüler eksik/bozuksa null (eski davranış). */
  private hesaplaAdetAgirlik(en: unknown, boy: unknown, micron: unknown): number | null {
    const e = this.sayiyaCevir(en)
    const b = this.sayiyaCevir(boy)
    const m = this.sayiyaCevir(micron)
    if (e == null || b == null || m == null || e <= 0 || b <= 0 || m <= 0) return null
    return Math.round(((e * b * m) / 1000) * 1e6) / 1e6
  }

  async create(dto: CreateMalzemeDto) {
    const data = this.prepareData(dto as any)
    if (Number(data.tip) === 5 && !String(data.hesapBirimi ?? '').trim()) {
      data.hesapBirimi = 'adet'
    }
    data.adetAgirlik = this.hesaplaAdetAgirlik(data.enOlcu, data.boyOlcu, data.micron)
    await this.ureticiKoduKontrol(data.ureticiFirmaKodu)
    await this.maliyetGrupKoduKontrol(data.maliyetGrupKodu)
    await this.aksesuarMukerrerKontrol(data)
    if (!data.maliyetGrupKodu && Number(data.tip) === 2) {
      const kumasGrubu = await this.prisma.maliyetGrup.findFirst({ where: { tur: 'kumas', kullanimda: true }, orderBy: { kod: 'asc' }, select: { kod: true } })
      if (kumasGrubu) data.maliyetGrupKodu = kumasGrubu.kod
    }
    return this.prisma.malzeme.create({
      data: { ...data, kayitYapan: (dto as any).kayitYapan || null },
    })
  }

  async update(id: number, dto: UpdateMalzemeDto) {
    const mevcut = await this.findOne(id)
    const data = this.prepareData(dto as any)
    if (Number(data.tip ?? mevcut.tip) === 5) {
      const hesapBos = 'hesapBirimi' in data
        ? !String(data.hesapBirimi ?? '').trim()
        : !String(mevcut.hesapBirimi ?? '').trim()
      if (hesapBos) data.hesapBirimi = 'adet'
    }
    const en = 'enOlcu' in data ? data.enOlcu : mevcut.enOlcu
    const boy = 'boyOlcu' in data ? data.boyOlcu : mevcut.boyOlcu
    const micron = 'micron' in data ? data.micron : mevcut.micron
    data.adetAgirlik = this.hesaplaAdetAgirlik(en, boy, micron)
    await this.ureticiKoduKontrol(data.ureticiFirmaKodu)
    await this.maliyetGrupKoduKontrol(data.maliyetGrupKodu)
    await this.aksesuarMukerrerKontrol({ ...mevcut, ...data }, id)
    return this.prisma.malzeme.update({ where: { id }, data })
  }

  /** Modeli reçete/ölçü, beden ve kumaş gruplarıyla birlikte yeni kod/ad ile kopyalar. */
  async getStickerSablon(malzemeId: number) {
    await this.findOne(malzemeId)
    return this.prisma.malzemeStickerSablon.findMany({
      where: { malzemeId },
      orderBy: [{ bedenId: 'asc' }, { sira: 'asc' }],
      select: { bedenId: true, sira: true, deger: true },
    })
  }

  async saveStickerSablon(
    malzemeId: number,
    items: { bedenId: number; sira: number; deger?: string | null }[],
  ) {
    await this.findOne(malzemeId)
    const cleaned = (items ?? [])
      .map((i) => ({
        bedenId: Number(i.bedenId),
        sira: Number(i.sira),
        deger: i.deger == null ? null : String(i.deger),
      }))
      .filter((i) => Number.isInteger(i.bedenId) && i.bedenId > 0 && Number.isInteger(i.sira) && i.sira >= 1 && i.sira <= 10)

    const dolu = cleaned.filter((i) => i.deger && i.deger.trim() !== '')

    await this.prisma.$transaction(async (tx) => {
      await tx.malzemeStickerSablon.deleteMany({ where: { malzemeId } })
      if (dolu.length > 0) {
        await tx.malzemeStickerSablon.createMany({
          data: dolu.map((i) => ({ malzemeId, bedenId: i.bedenId, sira: i.sira, deger: i.deger })),
        })
      }
    })

    return { ok: true }
  }

  async kopyala(id: number, dto: KopyalaMalzemeDto) {
    const kaynak = await this.prisma.malzeme.findUnique({ where: { id } })
    if (!kaynak) throw new NotFoundException('Model bulunamadı')

    const kod = (dto.kod ?? '').trim()
    const ad = (dto.ad ?? '').trim()
    if (!kod || !ad) throw new BadRequestException('Kod ve ad zorunludur')

    const mevcut = await this.prisma.malzeme.findUnique({ where: { kod } })
    if (mevcut) throw new BadRequestException(`Bu kod zaten kullanılıyor: ${kod}`)

    return this.prisma.$transaction(async (tx) => {
      const data: any = { ...kaynak }
      delete data.id
      delete data.createdAt
      delete data.updatedAt
      data.kod = kod
      data.ad = ad
      data.kullanimda = true
      if (Number(data.tip) === 5 && !String(data.hesapBirimi ?? '').trim()) {
        data.hesapBirimi = 'adet'
      }

      const yeni = await tx.malzeme.create({ data })

      const bedenler = await tx.malzemeBeden.findMany({
        where: { malzemeId: id },
        orderBy: [{ sira: 'asc' }, { id: 'asc' }],
      })
      if (bedenler.length > 0) {
        await tx.malzemeBeden.createMany({
          data: bedenler.map((b) => ({ malzemeId: yeni.id, bedenId: b.bedenId, sira: b.sira })),
        })
      }

      const kumasGruplari = await tx.malzemeKumasGrup.findMany({ where: { malzemeId: id } })
      if (kumasGruplari.length > 0) {
        await tx.malzemeKumasGrup.createMany({
          data: kumasGruplari.map((g) => ({ malzemeId: yeni.id, kumasGrupId: g.kumasGrupId })),
        })
      }

      const stickerSablon = await tx.malzemeStickerSablon.findMany({ where: { malzemeId: id } })
      if (stickerSablon.length > 0) {
        await tx.malzemeStickerSablon.createMany({
          data: stickerSablon.map((s) => ({ malzemeId: yeni.id, bedenId: s.bedenId, sira: s.sira, deger: s.deger })),
        })
      }

      const modelRenkleri = await tx.modelRenk.findMany({
        where: { malzemeId: id },
        include: {
          kumasGruplari: true,
          bedenler: { include: { stickerler: true } },
        },
        orderBy: [{ sira: 'asc' }, { id: 'asc' }],
      })
      for (const r of modelRenkleri) {
        await tx.modelRenk.create({
          data: {
            malzemeId: yeni.id,
            sira: r.sira,
            kumasGruplari: {
              create: r.kumasGruplari.map((g) => ({
                kumasGrupId: g.kumasGrupId,
                renkId: g.renkId,
                desenId: g.desenId,
              })),
            },
            bedenler: {
              create: r.bedenler.map((b) => ({
                bedenId: b.bedenId,
                aciklama: b.aciklama,
                barkod: b.barkod,
                stickerler: {
                  create: b.stickerler.map((s) => ({ sira: s.sira, deger: s.deger })),
                },
              })),
            },
          },
        })
      }

      const recete = await tx.modelRecete.findFirst({
        where: { malzemeId: id },
        include: { kalemler: { include: { olculer: true } } },
      })
      if (recete) {
        const yeniRecete = await tx.modelRecete.create({
          data: { malzemeId: yeni.id, aciklama: recete.aciklama },
        })
        for (const kalem of recete.kalemler) {
          const kalemData: any = { ...kalem }
          delete kalemData.id
          delete kalemData.receteId
          delete kalemData.createdAt
          delete kalemData.updatedAt
          delete kalemData.olculer
          const olculer = kalem.olculer.map((o) => ({
            bedenId: o.bedenId,
            metraj: o.metraj,
            en: o.en,
            boy: o.boy,
            miktar: o.miktar,
          }))
          await tx.receteKalem.create({
            data: { ...kalemData, receteId: yeniRecete.id, olculer: { create: olculer } },
          })
        }
      }

      return yeni
    }, { timeout: 30000 })
  }

  async remove(id: number) {
    const malzeme = await this.findOne(id)
    const [siparisSayi, irsaliyeSayi, isEmriSayi, receteSayi, siparisler] = await Promise.all([
      this.prisma.siparisKalem.count({ where: { malzemeId: id } }),
      this.prisma.irsaliyeKalem.count({ where: { malzemeId: id } }),
      this.prisma.isEmriKalem.count({ where: { malzemeId: id } }),
      this.prisma.receteKalem.count({ where: { malzemeId: id } }),
      this.prisma.siparisKalem.findMany({
        where: { malzemeId: id },
        select: { siparis: { select: { siparisNo: true } } },
        take: 5,
      }),
    ])
    const kullanimlar: string[] = []
    if (siparisSayi > 0) {
      const nolar = [...new Set(siparisler.map((s) => s.siparis?.siparisNo).filter(Boolean))].slice(0, 5)
      kullanimlar.push(
        `${siparisSayi} sipariş kalemi${nolar.length > 0 ? ` (${nolar.join(', ')}${siparisSayi > nolar.length ? ', ...' : ''})` : ''}`,
      )
    }
    if (irsaliyeSayi > 0) kullanimlar.push(`${irsaliyeSayi} irsaliye kalemi`)
    if (isEmriSayi > 0) kullanimlar.push(`${isEmriSayi} iş emri kalemi`)
    if (receteSayi > 0) kullanimlar.push(`${receteSayi} reçete kalemi`)
    if (kullanimlar.length > 0) {
      throw new BadRequestException(
        `"${malzeme.kod}" silinemez, kullanımda: ${kullanimlar.join(', ')}. Önce ilgili kayıtları silin veya kartı pasife alın.`,
      )
    }
    try {
      return await this.prisma.malzeme.delete({ where: { id } })
    } catch (e: any) {
      if (e?.code === 'P2003') {
        throw new BadRequestException(
          `"${malzeme.kod}" silinemez, başka kayıtlarda kullanılıyor. Önce ilgili kayıtları silin veya kartı pasife alın.`,
        )
      }
      throw e
    }
  }
}
