import { loadEnvFile } from 'node:process'
import { PrismaClient } from '@prisma/client'
import {
  EKRAN_ISLEMLERI,
  EKRAN_TANIMLARI,
  SATINALMA_SIPARIS_ONAY_IZNI,
  SATINALMA_SIPARIS_ONAYLI_SIL_IZNI,
  ekranIzinKodu,
} from '../src/rol/ekran-tanimi'

try {
  loadEnvFile('.env')
} catch {
  // .env yoksa mevcut ortam değişkenleri kullanılır
}

const prisma = new PrismaClient()

const ISLEM_ADLARI: Record<string, string> = {
  goruntule: 'Görüntüle',
  kaydet: 'Kaydet',
  sil: 'Sil',
  iptal: 'İptal',
}

// Ekran izni yoksa ekler, adı değişmişse günceller. Tekrar çalıştırılabilir.
async function ekranIzinleriniYaz(): Promise<number> {
  let yazilan = 0
  for (const modul of EKRAN_TANIMLARI) {
    for (const ekran of modul.ekranlar) {
      for (const islem of EKRAN_ISLEMLERI) {
        const kod = ekranIzinKodu(modul.modul, ekran.key, islem)
        const ad = `${modul.ad} - ${ekran.ad} - ${ISLEM_ADLARI[islem]}`
        await prisma.izin.upsert({
          where: { kod },
          create: { kod, ad },
          update: { ad },
        })
        yazilan++
      }
      // Ekranın standart işlemler dışındaki izinleri (ör. 201 sipariş onayı).
      for (const ek of ekran.ekIslemler ?? []) {
        const kod = ekranIzinKodu(modul.modul, ekran.key, ek.key)
        const ad = `${modul.ad} - ${ekran.ad} - ${ek.ad}`
        await prisma.izin.upsert({
          where: { kod },
          create: { kod, ad },
          update: { ad },
        })
        yazilan++
      }
    }
  }
  return yazilan
}

// Mevcut modül izinlerinden ekran izinlerine geçiş: rol "stok.goruntule" alıyorsa
// stok modülündeki tüm ekranların "goruntule" iznini de alır (mevcut yetki korunur).
async function rolGecisiniUygula(): Promise<{ rol: string; eklenen: number }[]> {
  const sonuc: { rol: string; eklenen: number }[] = []
  const ekranIzinleri = await prisma.izin.findMany({
    where: { kod: { startsWith: 'ekran.' } },
    select: { id: true, kod: true },
  })
  const idByKod = new Map(ekranIzinleri.map((i) => [i.kod, i.id]))

  const roller = await prisma.rol.findMany({
    include: { izinler: { select: { izin: { select: { kod: true } } } } },
  })

  for (const rol of roller) {
    const mevcut = new Set(rol.izinler.map((r) => r.izin.kod))
    const eklenecek: number[] = []
    for (const kod of mevcut) {
      if (kod.startsWith('ekran.')) continue
      const [modul, islem] = kod.split('.')
      if (!modul || !islem || !(EKRAN_ISLEMLERI as readonly string[]).includes(islem)) continue
      for (const tanim of EKRAN_TANIMLARI.filter((t) => t.modul === modul)) {
        for (const ekran of tanim.ekranlar) {
          const ekranKod = ekranIzinKodu(modul, ekran.key, islem)
          const id = idByKod.get(ekranKod)
          if (id && !mevcut.has(ekranKod)) {
            mevcut.add(ekranKod)
            eklenecek.push(id)
          }
        }
      }
    }
    if (eklenecek.length > 0) {
      await prisma.rolIzin.createMany({
        data: eklenecek.map((izinId) => ({ rolId: rol.id, izinId })),
      })
    }
    sonuc.push({ rol: rol.ad, eklenen: eklenecek.length })
  }
  return sonuc
}

// Bir ek izin (ör. onayla / onayliSil) hiçbir role atanmamışsa, aynı ekranın kaynak
// işlem izni olan rollere verilir (ör. onayla/onayliSil → kaydet izni olan roller:
// Yönetici, Satınalma). Rol Yönetimi'nden kaldırılan yetki geri gelmez; yalnızca izin
// tüm rollerden düşmüşse yeniden dağıtılır.
async function ekIzinDevral(hedefIzinKod: string, kaynakIslem: string): Promise<number> {
  const hedef = await prisma.izin.findUnique({ where: { kod: hedefIzinKod } })
  if (!hedef) return 0
  const atanmis = await prisma.rolIzin.count({ where: { izinId: hedef.id } })
  if (atanmis > 0) return 0
  const kaynak = await prisma.izin.findUnique({
    where: { kod: ekranIzinKodu('satinalma', 'satinalma-siparis', kaynakIslem) },
  })
  if (!kaynak) return 0
  const roller = await prisma.rolIzin.findMany({ where: { izinId: kaynak.id }, select: { rolId: true } })
  if (roller.length === 0) return 0
  await prisma.rolIzin.createMany({
    data: roller.map((r) => ({ rolId: r.rolId, izinId: hedef.id })),
  })
  return roller.length
}

// Menüden kaldırılan ekranların izinlerini temizler: tanımda olmayan
// ekran.* izinleri ve bunların rol atamaları silinir. Tekrar çalıştırılabilir.
async function eskiEkranIzinleriniTemizle(): Promise<number> {
  const gecerli = new Set<string>()
  for (const modul of EKRAN_TANIMLARI) {
    for (const ekran of modul.ekranlar) {
      for (const islem of EKRAN_ISLEMLERI) gecerli.add(ekranIzinKodu(modul.modul, ekran.key, islem))
      for (const ek of ekran.ekIslemler ?? []) gecerli.add(ekranIzinKodu(modul.modul, ekran.key, ek.key))
    }
  }
  const tum = await prisma.izin.findMany({
    where: { kod: { startsWith: 'ekran.' } },
    select: { id: true, kod: true },
  })
  const silinecek = tum.filter((i) => !gecerli.has(i.kod))
  if (silinecek.length === 0) return 0
  const ids = silinecek.map((i) => i.id)
  await prisma.rolIzin.deleteMany({ where: { izinId: { in: ids } } })
  await prisma.izin.deleteMany({ where: { id: { in: ids } } })
  return silinecek.length
}

async function main() {
  const temizlenen = await eskiEkranIzinleriniTemizle()
  const yazilan = await ekranIzinleriniYaz()
  if (temizlenen > 0) console.log(`Kaldırılan ekran izinleri temizlendi: ${temizlenen}`)
  const onayRolSayisi = await ekIzinDevral(SATINALMA_SIPARIS_ONAY_IZNI, 'kaydet')
  if (onayRolSayisi > 0) console.log(`Onay izni ${onayRolSayisi} role verildi`)
  // Onaylı 201 silme izni: onaylayabilen rollere verilir (onaylısını da onaylayan siler).
  const onayliSilRolSayisi = await ekIzinDevral(SATINALMA_SIPARIS_ONAYLI_SIL_IZNI, 'onayla')
  if (onayliSilRolSayisi > 0) console.log(`Onaylı silme izni ${onayliSilRolSayisi} role verildi`)
  const rolSonuc = await rolGecisiniUygula()
  const toplam = await prisma.izin.count()
  console.log(`Ekran izinleri yazıldı: ${yazilan} | tablodaki toplam izin: ${toplam}`)
  for (const r of rolSonuc) {
    console.log(`  ${r.rol}: +${r.eklenen} ekran izni`)
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
