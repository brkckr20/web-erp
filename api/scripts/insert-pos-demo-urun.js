const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const URUNLER = [
  { kod: 'JRN0001', ad: 'Kırmızı Kız kazak 2-3 Yaş', renk: 'Kırmızı', fiyat: 499.0 },
  { kod: 'JRN0002', ad: 'Mavi Erkek Çocuk Sweatshirt 3-4 Yaş', renk: 'Mavi', fiyat: 379.9 },
  { kod: 'JRN0003', ad: 'Pembe Kız Çocuk Elbise 1-2 Yaş', renk: 'Pembe', fiyat: 289.5 },
  { kod: 'JRN0004', ad: 'Antrasit Çocuk Mont 5-6 Yaş', renk: 'Antrasit', fiyat: 749.0 },
  { kod: 'JRN0005', ad: 'Beyaz Çocuk Tişört Basic 4-5 Yaş', renk: 'Beyaz', fiyat: 129.9 },
  { kod: 'JRN0006', ad: 'Yeşil Çocuk Eşofman Altı 6-7 Yaş', renk: 'Yeşil', fiyat: 259.0 },
]

async function main() {
  for (const [i, u] of URUNLER.entries()) {
    const malzeme = await prisma.malzeme.upsert({
      where: { kod: u.kod },
      update: { ad: u.ad, barkod: u.kod, kullanimda: true },
      create: {
        kod: u.kod,
        ad: u.ad,
        barkod: u.kod,
        pluKodu: String(10001 + i),
        tip: 1,
        hesapBirimi: 'Adet',
        renk: u.renk,
        kategori: 'Çocuk Giyim',
        malzemeTuru: 'Hazır Giyim',
        kullanimda: true,
      },
      select: { id: true, kod: true, ad: true },
    })

    const mevcutFiyat = await prisma.malzemeFiyat.findFirst({
      where: { malzemeId: malzeme.id, kullanimda: true },
      select: { id: true },
    })
    const fiyatData = { fiyat: u.fiyat, dovizCinsi: 'TRY', dovizKuru: 1, baslangic: null, bitis: null, kullanimda: true }
    if (mevcutFiyat) {
      await prisma.malzemeFiyat.update({ where: { id: mevcutFiyat.id }, data: fiyatData })
    } else {
      await prisma.malzemeFiyat.create({ data: { malzemeId: malzeme.id, aciklama: 'POS satış fiyatı', tarih: new Date(), ...fiyatData } })
    }
    console.log(`${malzeme.kod} - ${malzeme.ad} → ${u.fiyat.toFixed(2).replace('.', ',')} TL`)
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
