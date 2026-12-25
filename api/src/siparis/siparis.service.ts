import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSiparisDto } from './dto/create-siparis.dto';
import { UpdateSiparisDto } from './dto/create-siparis.dto';
import { BAYAT } from '../tedarik/tedarik.constants';

/** Siparişe bağlı sayılabilecek irsaliye tipleri ve etiketleri (silme uyarısı için) */
const SIPARIS_BAGLI_IRSALIYE_TIPLERI: Record<string, string> = {
  '1': '1-Mal Alım İrsaliyesi',
  '201': '201-Satın Alma Siparişi',
};

const SIPARIS_DURUM_KODLARI = ['bekliyor', 'onaylandi', 'calisiyor', 'iptal'] as const;
type SiparisDurumKodu = (typeof SIPARIS_DURUM_KODLARI)[number];

function gecerliDurum(durum: string): SiparisDurumKodu {
  if (!SIPARIS_DURUM_KODLARI.includes(durum as SiparisDurumKodu)) {
    throw new BadRequestException('Geçersiz sipariş durumu');
  }
  return durum as SiparisDurumKodu;
}

function onayliDurum(durum: SiparisDurumKodu): boolean {
  return durum === 'onaylandi' || durum === 'calisiyor';
}

function tarihTR(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
}

interface KalemImzali {
  id: number;
  malzemeId: number | null;
  sira: number;
  miktar?: unknown;
  renkler?: {
    kumasGruplari?: { kumasGrupId: number; renkId: number | null }[];
    bedenler?: { bedenId: number; miktar?: unknown }[];
  }[];
}

/** Prisma Decimal / string / number farkını gidermek için sayıyı normalize eder */
function imzaSayi(v: unknown): string {
  if (v === null || v === undefined || v === '') return ''
  const n = Number(v)
  return Number.isFinite(n) ? String(n) : String(v)
}

/**
 * Tedarik hesabını etkileyen kalem içeriğinin kısa imzası.
 * Sipariş kaydedildiğinde eski/yeni imza karşılaştırılıp tedarik kayıtlarının
 * bayat olup olmadığına karar veriliyor.
 */
export function kalemImzasi(kalem: KalemImzali): string {
  const renkler = (kalem.renkler ?? [])
    .map((r) => {
      const gruplar = (r.kumasGruplari ?? [])
        .map((g) => `${g.kumasGrupId}:${g.renkId ?? ''}`)
        .sort()
        .join(',')
      const bedenler = (r.bedenler ?? [])
        .map((b) => `${b.bedenId}:${imzaSayi(b.miktar)}`)
        .sort()
        .join(',')
      return `${gruplar}|${bedenler}`
    })
    .sort()
    .join(';')
  return `${kalem.malzemeId ?? ''}:${imzaSayi(kalem.miktar)}#${renkler}`
}

const FULL_INCLUDE = {
  cariHesap: true,
  numarator: true,
  setGruplari: { orderBy: { sira: 'asc' as const } },
  kalemler: {
    orderBy: { sira: 'asc' },
    include: {
      malzeme: true,
      renkler: {
        orderBy: { sira: 'asc' },
        include: {
          kumasGruplari: { include: { kumasGrup: true, renk: true, desen: true } },
          bedenler: {
            orderBy: { sira: 'asc' },
            include: { beden: true, stickerler: { orderBy: { sira: 'asc' } } },
          },
        },
      },
    },
  },
  aciklamalar: true,
} satisfies Prisma.SiparisInclude;

@Injectable()
export class SiparisService {
  constructor(private prisma: PrismaService) {}

  async nextSiparisNo(numaratorId: number): Promise<{ siparisNo: string }> {
    const numarator = await this.prisma.numarator.findUnique({
      where: { id: numaratorId },
    });
    if (!numarator) throw new NotFoundException('Numaratör bulunamadı');
    const year = new Date().getFullYear().toString().slice(-2);
    const prefix = `${numarator.onEk}${year}-`;
    // numaratorId filtresi kullanma: eski kayıtlarda numaratorId boş kalmış olabilir;
    // ön ek zaten numaratörü tanımlıyor
    const last = await this.prisma.siparis.findFirst({
      where: { siparisNo: { startsWith: prefix } },
      orderBy: { siparisNo: 'desc' },
      select: { siparisNo: true },
    });
    let sonNo: number | null = null;
    if (last?.siparisNo) {
      const m = last.siparisNo.match(/(\d+)\s*$/);
      if (m) sonNo = parseInt(m[1], 10);
    }
    // Bu ön ekte hiç sipariş yoksa 1'den başla (numarator.sonNo'ya bakma;
    // tüm siparişler silinmişse numara baştan başlamalı)
    if (sonNo === null) sonNo = 0;
    const yeniNo = sonNo + 1;
    await this.prisma.numarator.update({
      where: { id: numaratorId },
      data: { sonNo: yeniNo },
    });
    return {
      siparisNo: `${prefix}${String(yeniNo).padStart(4, '0')}`,
    };
  }

  findAll() {
    return this.prisma.siparis.findMany({
      orderBy: { siparisNo: 'desc' },
      include: {
        cariHesap: true,
        numarator: true,
        kalemler: true,
        aciklamalar: true,
      },
    });
  }

  /** Üretim Hareket Fişleri ekranı için siparişlerin kalem→model→renk→beden özeti. */
  findAllUretimHareket() {
    return this.prisma.siparis.findMany({
      orderBy: { siparisNo: 'desc' },
      select: {
        siparisNo: true,
        kalemler: {
          select: {
            malzeme: { select: { id: true, kod: true, ad: true, operasyonKodu: true } },
            renkler: {
              select: {
                kumasGruplari: {
                  select: {
                    kumasGrup: { select: { kod: true } },
                    renk: { select: { kod: true, ad: true } },
                  },
                },
                bedenler: {
                  select: {
                    bedenId: true,
                    miktar: true,
                    beden: { select: { kod: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
  }

  async findOne(id: number) {
    const siparis = await this.prisma.siparis.findUnique({
      where: { id },
      include: FULL_INCLUDE,
    });
    if (!siparis) throw new NotFoundException('Sipariş bulunamadı');
    return siparis;
  }

  async findBySiparisNo(siparisNo: string) {
    const siparis = await this.prisma.siparis.findUnique({
      where: { siparisNo },
      include: FULL_INCLUDE,
    });
    if (!siparis) throw new NotFoundException('Sipariş bulunamadı');
    return siparis;
  }

  /** Bir modele ait siparişleri, beden miktarları toplamıyla listeler. */
  async findByModel(malzemeId: number) {
    const kalemler = await this.prisma.siparisKalem.findMany({
      where: { malzemeId },
      select: {
        siparisId: true,
        renkler: { select: { bedenler: { select: { miktar: true } } } },
      },
    });
    return this.siparisOzetFromKalemler(kalemler);
  }

  /** Bir malzemenin (kumaş/aksesuar/iplik) reçetelerde kullanıldığı modeller üzerinden siparişleri listeler. */
  async findByMalzeme(malzemeId: number) {
    const receteKalemler = await this.prisma.receteKalem.findMany({
      where: { malzemeId },
      select: { recete: { select: { malzemeId: true } } },
    });
    const modelIds = [...new Set(receteKalemler.map((k) => k.recete?.malzemeId).filter((id): id is number => !!id))];
    if (modelIds.length === 0) return [];

    const kalemler = await this.prisma.siparisKalem.findMany({
      where: { malzemeId: { in: modelIds } },
      select: {
        siparisId: true,
        renkler: { select: { bedenler: { select: { miktar: true } } } },
      },
    });
    return this.siparisOzetFromKalemler(kalemler);
  }

  private async siparisOzetFromKalemler(
    kalemler: { siparisId: number; renkler: { bedenler: { miktar: any }[] }[] }[],
  ) {
    if (kalemler.length === 0) return [];

    const miktarlar = new Map<number, number>();
    for (const kalem of kalemler) {
      let toplam = 0;
      for (const renk of kalem.renkler) {
        for (const beden of renk.bedenler) {
          toplam += Number(beden.miktar ?? 0);
        }
      }
      miktarlar.set(kalem.siparisId, (miktarlar.get(kalem.siparisId) ?? 0) + toplam);
    }

    const siparisler = await this.prisma.siparis.findMany({
      where: { id: { in: [...miktarlar.keys()] } },
      orderBy: [{ tarih: 'desc' }, { siparisNo: 'desc' }],
      select: {
        id: true,
        siparisNo: true,
        tarih: true,
        cariHesap: { select: { ad: true } },
      },
    });

    return siparisler.map((s) => ({
      id: s.id,
      siparisNo: s.siparisNo,
      tarih: s.tarih,
      musteri: s.cariHesap?.ad ?? null,
      miktar: miktarlar.get(s.id) ?? 0,
    }));
  }

  async create(dto: CreateSiparisDto) {
    const { kalemler, setGruplari, aciklamalar, numaratorId, ...rest } = dto as any;
    const data: any = { ...rest };
    if (dto.tarih) data.tarih = new Date(dto.tarih);
    if (dto.istemeTarihi) data.istemeTarihi = new Date(dto.istemeTarihi);
    if (dto.mIstemeTarihi) data.mIstemeTarihi = new Date(dto.mIstemeTarihi);
    if (dto.kayitTarihi) data.kayitTarihi = new Date(dto.kayitTarihi);
    if (dto.guncellemeTarihi)
      data.guncellemeTarihi = new Date(dto.guncellemeTarihi);
    if (numaratorId) {
      data.numaratorId = numaratorId;
      if (!dto.siparisNo) {
        const { siparisNo } = await this.nextSiparisNo(numaratorId);
        data.siparisNo = siparisNo;
      }
    }

    const kaydet = () =>
      this.prisma.$transaction(async (tx) => {
        const siparis = await tx.siparis.create({ data });
        await this.createChildren(tx, siparis.id, kalemler, aciklamalar, setGruplari);
        return this.findOneTx(tx, siparis.id);
      });

    try {
      return await kaydet();
    } catch (e) {
      // Önden alınan numara bu arada başka kayıtta tüketildiyse taze numara üret ve bir kez daha dene
      if ((e as any)?.code === 'P2002' && numaratorId) {
        const { siparisNo } = await this.nextSiparisNo(numaratorId);
        data.siparisNo = siparisNo;
        return kaydet();
      }
      throw e;
    }
  }

  async update(id: number, dto: UpdateSiparisDto) {
    const mevcut = await this.findOne(id);
    const { kalemler, setGruplari, aciklamalar, ...rest } = dto as any;
    const data: any = { ...rest };
    delete data.siparisNo;
    delete data.numaratorId;
    if (dto.tarih) data.tarih = new Date(dto.tarih);
    if (dto.istemeTarihi) data.istemeTarihi = new Date(dto.istemeTarihi);
    if (dto.mIstemeTarihi) data.mIstemeTarihi = new Date(dto.mIstemeTarihi);
    if (dto.kayitTarihi) data.kayitTarihi = new Date(dto.kayitTarihi);
    if (dto.guncellemeTarihi)
      data.guncellemeTarihi = new Date(dto.guncellemeTarihi);

    // kesim fazlası net (fire) miktarını doğrudan etkiliyor: değiştiyse
    // siparişe bağlı tüm tedarik hesapları bayat sayılır
    const kesimFazlasiDegisti =
      (data.kesimFazlasi ?? null) !== (mevcut.kesimFazlasi ?? null);

    return this.prisma.$transaction(async (tx) => {
      await tx.siparis.update({ where: { id }, data });
      if (Array.isArray(kalemler)) {
        const eskiKalemler = await tx.siparisKalem.findMany({
          where: { siparisId: id },
          orderBy: { sira: 'asc' },
          include: {
            renkler: { include: { kumasGruplari: true, bedenler: true } },
          },
        });

        await tx.siparisKalem.deleteMany({ where: { siparisId: id } });
        await tx.siparisSetGrup.deleteMany({ where: { siparisId: id } });
        await tx.siparisAciklama.deleteMany({ where: { siparisId: id } });
        await this.createChildren(tx, id, kalemler, aciklamalar, setGruplari);

        // Kalemler silinip yeni id'lerle yaratıldığı için tedarik kayıtlarını
        // Sipariş kalemleri yeniden oluşturulduğu için ID'ler değişir; tedarik
        // kayıtları yeni kalem ID'lerine remap edilir. Sipariş kaydı tedarik silmez:
        // eşleşmeyen/eski kalem kayıtları bayat işaretlenir. Gerçek senkron
        // (eklenen/güncellenen/düşen satır) tekrar "Hesapla" ile yapılır.
        const yeniKalemler = await tx.siparisKalem.findMany({
          where: { siparisId: id },
          orderBy: { sira: 'asc' },
          include: {
            renkler: { include: { kumasGruplari: true, bedenler: true } },
          },
        });

        await this.tedarikKalemleriBagla(tx, id, eskiKalemler, yeniKalemler, kesimFazlasiDegisti);
      }
      return this.findOneTx(tx, id);
    });
  }

  private async tedarikKalemleriBagla(
    tx: Prisma.TransactionClient,
    siparisId: number,
    eskiKalemler: KalemImzali[],
    yeniKalemler: KalemImzali[],
    tumunuBayatla: boolean,
  ) {
    const eski = eskiKalemler.map((k) => ({ id: k.id, malzemeId: k.malzemeId, sira: k.sira, imza: kalemImzasi(k) }));
    const yeni = yeniKalemler.map((k) => ({ id: k.id, malzemeId: k.malzemeId, sira: k.sira, imza: kalemImzasi(k) }));

    // Aynı model siparişte birden fazla kez geçebiliyor: önce aynı sıradaki
    // eşleşmeyi dene, kalmayanları aynı modelin sırasıyla eşleştir.
    const kullanilan = new Set<number>();
    const eslesme = new Map<number, number>(); // eskiKalemId -> yeniKalemId
    for (const e of eski) {
      const aday = yeni.find((y) => !kullanilan.has(y.id) && y.malzemeId === e.malzemeId && y.sira === e.sira)
        ?? yeni.find((y) => !kullanilan.has(y.id) && y.malzemeId === e.malzemeId);
      if (!aday) continue;
      kullanilan.add(aday.id);
      eslesme.set(e.id, aday.id);
    }

    for (const [eskiId, yeniId] of eslesme) {
      const degisti = eski.find((e) => e.id === eskiId)!.imza !== yeni.find((y) => y.id === yeniId)!.imza;
      await tx.tedarikIhtiyac.updateMany({
        where: { siparisId, siparisKalemId: eskiId },
        data: { siparisKalemId: yeniId, ...(degisti ? { durum: BAYAT } : {}) },
      });
    }

    // Eşleşmeyen (siparişten çıkarılan) kalemlerin tedarik kayıtları silinmez;
    // bayat işaretlenir. Gerçek temizlik "Hesapla" ile yapılır.
    const eslesmeyenEskiIdler = eski.filter((e) => !eslesme.has(e.id)).map((e) => e.id);
    if (eslesmeyenEskiIdler.length) {
      await tx.tedarikIhtiyac.updateMany({
        where: { siparisId, siparisKalemId: { in: eslesmeyenEskiIdler } },
        data: { durum: BAYAT },
      });
    }

    if (tumunuBayatla) {
      await tx.tedarikIhtiyac.updateMany({
        where: { siparisId },
        data: { durum: BAYAT },
      });
    }
  }

  async setDurum(id: number, durum: string) {
    const kod = gecerliDurum(durum);
    const mevcut = await this.prisma.siparis.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!mevcut) throw new NotFoundException('Sipariş bulunamadı');
    return this.prisma.siparis.update({
      where: { id },
      data: { durum: kod, onaylandi: onayliDurum(kod) },
      select: { id: true, siparisNo: true, onaylandi: true, durum: true },
    });
  }

  async setDurumToplu(idler: number[], durum: string) {
    if (!Array.isArray(idler) || idler.length === 0) {
      return { guncellenen: 0 };
    }
    const kod = gecerliDurum(durum);
    const sonuc = await this.prisma.siparis.updateMany({
      where: { id: { in: idler } },
      data: { durum: kod, onaylandi: onayliDurum(kod) },
    });
    return { guncellenen: sonuc.count };
  }

  async remove(id: number) {
    const siparis = await this.findOne(id);
    // Siparişe bağlı satın alma siparişi / mal alım irsaliyesi varsa silmeye izin verme
    // (bağlantı şu aşamada kalem açıklamasındaki sipariş numarası üzerinden kuruluyor)
    const bagliKalemler = await this.prisma.irsaliyeKalem.findMany({
      where: {
        irsaliye: { irsaliyeTipi: { in: ['1', '201'] } },
        aciklama: { contains: siparis.siparisNo },
      },
      select: {
        id: true,
        irsaliye: { select: { id: true, irsaliyeNo: true, irsaliyeTipi: true, irsaliyeTarihi: true } },
      },
    });
    if (bagliKalemler.length > 0) {
      // Aynı fişteki kalemler tekilleştirilir; fiş tipi + no + tarih ile detay verilir.
      const fisler = new Map<number, { no: string; tip: string; tarih: Date; kalemSayisi: number }>();
      for (const k of bagliKalemler) {
        const f = k.irsaliye;
        const mevcut = fisler.get(f.id);
        if (mevcut) mevcut.kalemSayisi += 1;
        else
          fisler.set(f.id, {
            no: f.irsaliyeNo ?? `#${f.id}`,
            tip: SIPARIS_BAGLI_IRSALIYE_TIPLERI[f.irsaliyeTipi] ?? `${f.irsaliyeTipi}-İrsaliye`,
            tarih: f.irsaliyeTarihi,
            kalemSayisi: 1,
          });
      }
      const detay = [...fisler.values()]
        .sort((a, b) => a.tarih.getTime() - b.tarih.getTime())
        .map((f) => `• ${f.tip} — No: ${f.no}, Tarih: ${tarihTR(f.tarih)} (${f.kalemSayisi} kalem)`)
        .join('\n');
      throw new ConflictException(
        `"${siparis.siparisNo}" siparişine bağlı ${fisler.size} adet satın alma/alım belgesi bulunduğu için silinemez.\n` +
          `Bağlı belgeler:\n${detay}\nÖnce ilgili belgeleri silmelisiniz.`,
      );
    }

    const tedarikSayisi = await this.prisma.tedarikIhtiyac.count({
      where: { siparisId: id },
    });
    if (tedarikSayisi > 0) {
      throw new ConflictException(
        `"${siparis.siparisNo}" siparişine ait ${tedarikSayisi} adet tedarik hesaplama kaydı bulunduğu için silinemez.\n` +
          `Önce tedarik kayıtlarını silmelisiniz.`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.tedarikIhtiyac.deleteMany({ where: { siparisId: id } });
      await tx.siparisKalem.deleteMany({ where: { siparisId: id } });
      await tx.siparisSetGrup.deleteMany({ where: { siparisId: id } });
      await tx.siparisAciklama.deleteMany({ where: { siparisId: id } });
      return tx.siparis.delete({ where: { id } });
    });
  }

  private async createChildren(
    tx: Prisma.TransactionClient,
    siparisId: number,
    kalemler?: any[],
    aciklamalar?: any[],
    setGruplari?: any[],
  ) {
    const grupKodlari = new Set<string>();
    let grupSira = 0;
    const grupOlustur = async (kod: string, veri?: any) => {
      const { id: _gid, ...grupData } = veri ?? {};
      await tx.siparisSetGrup.create({
        data: {
          ...grupData,
          kod,
          sira: grupData.sira ?? grupSira,
          siparisId,
        },
      });
      grupKodlari.add(kod);
      grupSira++;
    };
    if (Array.isArray(setGruplari)) {
      for (const g of setGruplari) {
        const kod = String(g?.kod ?? '').trim().toUpperCase();
        if (!kod) throw new BadRequestException('Set grubu kodu zorunludur');
        if (grupKodlari.has(kod)) {
          throw new BadRequestException(`Set grubu kodu birden fazla kullanılamaz: ${kod}`);
        }
        await grupOlustur(kod, g);
      }
    }
    if (Array.isArray(kalemler)) {
      for (const k of kalemler) {
        const {
          id: _id,
          renkler,
          malzeme: _malzeme,
          siparisSetId: _eskiSetId,
          setAnahtar: _eskiSetAnahtar,
          ...kalemData
        } = k;
        const kalem = await tx.siparisKalem.create({
          data: { ...kalemData, siparisId },
        });
        if (Array.isArray(renkler)) {
          for (const r of renkler) {
            const { id: _rid, kumasGruplari, bedenler, ...renkData } = r;
            if (renkData.istemeTarihi)
              renkData.istemeTarihi = new Date(renkData.istemeTarihi);
            const setGrupKoduHam =
              typeof renkData.setGrupKodu === 'string'
                ? renkData.setGrupKodu.trim().toUpperCase()
                : '';
            const setGrupKodu = setGrupKoduHam || null;
            if (setGrupKodu && !grupKodlari.has(setGrupKodu)) {
              await grupOlustur(setGrupKodu);
            }
            const setIciMiktarHam = Number(renkData.setIciMiktar);
            const setIciMiktar =
              Number.isFinite(setIciMiktarHam) && setIciMiktarHam > 0 ? setIciMiktarHam : 1;
            const renk = await tx.siparisRenk.create({
              data: {
                ...renkData,
                setGrupKodu,
                setIciMiktar,
                siparisKalemId: kalem.id,
              },
            });
            if (Array.isArray(kumasGruplari)) {
              for (const g of kumasGruplari) {
                const { id: _gid, kumasGrup: _kg, renk: _rk, desen: _ds, ...grupData } = g;
                await tx.siparisRenkKumasGrup.create({
                  data: { ...grupData, siparisRenkId: renk.id },
                });
              }
            }
            if (Array.isArray(bedenler)) {
              for (const b of bedenler) {
                const { id: _bid, stickerler, beden: _bd, ...bedenData } = b;
                const beden = await tx.siparisRenkBeden.create({
                  data: { ...bedenData, siparisRenkId: renk.id },
                });
                if (Array.isArray(stickerler)) {
                  for (const s of stickerler) {
                    const { id: _sid, ...stickerData } = s;
                    await tx.siparisSticker.create({
                      data: {
                        ...stickerData,
                        siparisRenkBedenId: beden.id,
                      },
                    });
                  }
                }
              }
            }
          }
        }
      }
    }
    if (Array.isArray(aciklamalar)) {
      for (const a of aciklamalar) {
        const { id: _aid, ...aciklamaData } = a;
        await tx.siparisAciklama.create({
          data: { ...aciklamaData, siparisId },
        });
      }
    }
  }

  private findOneTx(tx: Prisma.TransactionClient, id: number) {
    return tx.siparis.findUnique({
      where: { id },
      include: FULL_INCLUDE,
    });
  }
}
