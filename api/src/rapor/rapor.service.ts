import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RaporService {
  constructor(private prisma: PrismaService) {}

  async depoBazliStok() {
    const rows = await this.prisma.$queryRaw<
      {
        depoKod: string;
        depoAd: string;
        malzemeKod: string;
        malzemeAd: string;
        brutKg: unknown;
        kg: unknown;
        brutMt: unknown;
        mt: unknown;
        adet: unknown;
      }[]
    >`
      SELECT
        d.kod AS depoKod,
        d.ad  AS depoAd,
        m.kod AS malzemeKod,
        m.ad  AS malzemeAd,
        SUM(
          CASE
            WHEN i.irsaliye_tipi IN ('1','5','6','9','11','22','122','124','125','133','139','10','16','17','18','20','21','40','101')
              THEN ISNULL(ik.brut_agirlik, 0)
            WHEN i.irsaliye_tipi IN ('2','3','4','8','12','23','120','121','123','126','134','138','192','99','130','131','132','135','136','137','140')
              THEN -ISNULL(ik.brut_agirlik, 0)
            ELSE 0
          END
        ) AS brutKg,
        SUM(
          CASE
            WHEN i.irsaliye_tipi IN ('1','5','6','9','11','22','122','124','125','133','139','10','16','17','18','20','21','40','101')
              THEN ISNULL(ik.net_agirlik, 0)
            WHEN i.irsaliye_tipi IN ('2','3','4','8','12','23','120','121','123','126','134','138','192','99','130','131','132','135','136','137','140')
              THEN -ISNULL(ik.net_agirlik, 0)
            ELSE 0
          END
        ) AS kg,
        SUM(
          CASE
            WHEN i.irsaliye_tipi IN ('1','5','6','9','11','22','122','124','125','133','139','10','16','17','18','20','21','40','101')
              THEN ISNULL(ik.brut_metre, 0)
            WHEN i.irsaliye_tipi IN ('2','3','4','8','12','23','120','121','123','126','134','138','192','99','130','131','132','135','136','137','140')
              THEN -ISNULL(ik.brut_metre, 0)
            ELSE 0
          END
        ) AS brutMt,
        SUM(
          CASE
            WHEN i.irsaliye_tipi IN ('1','5','6','9','11','22','122','124','125','133','139','10','16','17','18','20','21','40','101')
              THEN ISNULL(ik.net_metre, 0)
            WHEN i.irsaliye_tipi IN ('2','3','4','8','12','23','120','121','123','126','134','138','192','99','130','131','132','135','136','137','140')
              THEN -ISNULL(ik.net_metre, 0)
            ELSE 0
          END
        ) AS mt,
        SUM(
          CASE
            WHEN i.irsaliye_tipi IN ('1','5','6','9','11','22','122','124','125','133','139','10','16','17','18','20','21','40','101')
              THEN ISNULL(ik.adet, 0)
            WHEN i.irsaliye_tipi IN ('2','3','4','8','12','23','120','121','123','126','134','138','192','99','130','131','132','135','136','137','140')
              THEN -ISNULL(ik.adet, 0)
            ELSE 0
          END
        ) AS adet
      FROM irsaliye_kalem ik
      JOIN irsaliye i   ON i.id = ik.irsaliye_id
      JOIN malzeme m    ON m.id = ik.malzeme_id
      LEFT JOIN depo d  ON d.id = i.depo_id
      WHERE i.tamamlandi = 1
        AND d.kod IS NOT NULL
        AND ISNULL(ik.tip, 'Malzeme') <> 'Hizmet'
        AND ISNULL(m.tip, 0) <> 6
      GROUP BY d.kod, d.ad, m.kod, m.ad
      HAVING
        ABS(SUM(
          CASE
            WHEN i.irsaliye_tipi IN ('1','5','6','9','11','22','122','124','125','133','139','10','16','17','18','20','21','40','101')
              THEN ISNULL(ik.net_agirlik, 0)
            WHEN i.irsaliye_tipi IN ('2','3','4','8','12','23','120','121','123','126','134','138','192','99','130','131','132','135','136','137','140')
              THEN -ISNULL(ik.net_agirlik, 0)
            ELSE 0
          END
        )) > 0.0001
        OR ABS(SUM(
          CASE
            WHEN i.irsaliye_tipi IN ('1','5','6','9','11','22','122','124','125','133','139','10','16','17','18','20','21','40','101')
              THEN ISNULL(ik.net_metre, 0)
            WHEN i.irsaliye_tipi IN ('2','3','4','8','12','23','120','121','123','126','134','138','192','99','130','131','132','135','136','137','140')
              THEN -ISNULL(ik.net_metre, 0)
            ELSE 0
          END
        )) > 0.0001
        OR ABS(SUM(
          CASE
            WHEN i.irsaliye_tipi IN ('1','5','6','9','11','22','122','124','125','133','139','10','16','17','18','20','21','40','101')
              THEN ISNULL(ik.adet, 0)
            WHEN i.irsaliye_tipi IN ('2','3','4','8','12','23','120','121','123','126','134','138','192','99','130','131','132','135','136','137','140')
              THEN -ISNULL(ik.adet, 0)
            ELSE 0
          END
        )) > 0.0001
      ORDER BY d.kod, m.kod
    `;

    return rows.map((r) => ({
      depoKod: r.depoKod,
      depoAd: r.depoAd,
      malzemeKod: r.malzemeKod,
      malzemeAd: r.malzemeAd,
      brutKg: Number(r.brutKg) || 0,
      kg: Number(r.kg) || 0,
      brutMt: Number(r.brutMt) || 0,
      mt: Number(r.mt) || 0,
      adet: Number(r.adet) || 0,
    }));
  }

  // Depo × Malzeme × Renk (varyant1) × Sipariş × Parti × Takip kırılımlı stok.
  // Giriş/çıkış mantığı depoBazliStok ile aynıdır; yalnızca GROUP BY detaylıdır.
  // Renk/sipariş/parti girilmemiş satırlar ilgili kolonda NULL gelir (ekranda '-').
  async depoStokDetay() {
    const GIRIS = `('1','5','6','9','11','22','122','124','125','133','139','10','16','17','18','20','21','40','101')`
    const CIKIS = `('2','3','4','8','12','23','120','121','123','126','134','138','192','99','130','131','132','135','136','137','140')`
    const rows = await this.prisma.$queryRawUnsafe<
      {
        depoKod: string;
        depoAd: string;
        malzemeKod: string;
        malzemeAd: string;
        renkKod: string | null;
        renkAd: string | null;
        siparisNo: string | null;
        partiNo: string | null;
        barkod: string | null;
        beden: string | null;
        kg: unknown;
        mt: unknown;
        adet: unknown;
      }[]
    >(`
      SELECT
        d.kod AS depoKod,
        d.ad  AS depoAd,
        m.kod AS malzemeKod,
        m.ad  AS malzemeAd,
        r.kod AS renkKod,
        r.ad  AS renkAd,
        -- Sipariş: önce kalemin direkt bağı, yoksa gruptaki satırların tahsislerindeki
        -- sipariş noları (tekse o, çoksa virgüllü liste). İkisi de yoksa NULL.
        (
          SELECT STRING_AGG(x.no, ', ') WITHIN GROUP (ORDER BY x.no)
          FROM (
            SELECT s2.siparis_no AS no
            FROM irsaliye_kalem ik2
            JOIN irsaliye i2 ON i2.id = ik2.irsaliye_id
            JOIN depo d2 ON d2.id = i2.depo_id
            JOIN malzeme m2 ON m2.id = ik2.malzeme_id
            LEFT JOIN renk r2 ON r2.id = ik2.varyant1_renk_id
            LEFT JOIN siparis_kalem sk2 ON sk2.id = ik2.siparis_kalem_id
            LEFT JOIN siparis s2 ON s2.id = sk2.siparis_id
            WHERE i2.tamamlandi = 1
              AND ISNULL(ik2.tip, 'Malzeme') <> 'Hizmet'
              AND d2.kod = d.kod
              AND m2.kod = m.kod
              AND ISNULL(r2.kod, '') = ISNULL(r.kod, '')
              AND ISNULL(ik2.parti_no, '') = ISNULL(ik.parti_no, '')
              AND s2.siparis_no IS NOT NULL
            UNION
            SELECT t.siparis_no AS no
            FROM irsaliye_kalem_tahsis t
            JOIN irsaliye_kalem ik2 ON ik2.id = t.irsaliye_kalem_id
            JOIN irsaliye i2 ON i2.id = ik2.irsaliye_id
            JOIN depo d2 ON d2.id = i2.depo_id
            JOIN malzeme m2 ON m2.id = ik2.malzeme_id
            LEFT JOIN renk r2 ON r2.id = ik2.varyant1_renk_id
            WHERE i2.tamamlandi = 1
              AND ISNULL(ik2.tip, 'Malzeme') <> 'Hizmet'
              AND d2.kod = d.kod
              AND m2.kod = m.kod
              AND ISNULL(r2.kod, '') = ISNULL(r.kod, '')
              AND ISNULL(ik2.parti_no, '') = ISNULL(ik.parti_no, '')
              AND t.siparis_no IS NOT NULL
          ) x
        ) AS siparisNo,
        ik.parti_no AS partiNo,
        -- Barkod: mamul varyant barkodu (malzeme+renk+beden anahtarıyla). Beden,
        -- barkoda bagli bedendir (irsaliye kalemindeki ebat).
        mv.barkod AS barkod,
        ik.ebat AS beden,
        SUM(
          CASE
            WHEN i.irsaliye_tipi IN ${GIRIS}
              THEN ISNULL(ik.net_agirlik, 0)
            WHEN i.irsaliye_tipi IN ${CIKIS}
              THEN -ISNULL(ik.net_agirlik, 0)
            ELSE 0
          END
        ) AS kg,
        SUM(
          CASE
            WHEN i.irsaliye_tipi IN ${GIRIS}
              THEN ISNULL(ik.net_metre, 0)
            WHEN i.irsaliye_tipi IN ${CIKIS}
              THEN -ISNULL(ik.net_metre, 0)
            ELSE 0
          END
        ) AS mt,
        SUM(
          CASE
            WHEN i.irsaliye_tipi IN ${GIRIS}
              THEN ISNULL(ik.adet, 0)
            WHEN i.irsaliye_tipi IN ${CIKIS}
              THEN -ISNULL(ik.adet, 0)
            ELSE 0
          END
        ) AS adet
      FROM irsaliye_kalem ik
      JOIN irsaliye i   ON i.id = ik.irsaliye_id
      JOIN malzeme m    ON m.id = ik.malzeme_id
      LEFT JOIN depo d  ON d.id = i.depo_id
      LEFT JOIN renk r  ON r.id = ik.varyant1_renk_id
      LEFT JOIN beden bd ON bd.kod = ik.ebat
      LEFT JOIN mamul_varyant mv ON mv.mamul_id = m.id AND mv.renk_id = ik.varyant1_renk_id AND mv.beden_id = bd.id
      WHERE i.tamamlandi = 1
        AND d.kod IS NOT NULL
        AND ISNULL(ik.tip, 'Malzeme') <> 'Hizmet'
        AND ISNULL(m.tip, 0) <> 6
      GROUP BY d.kod, d.ad, m.kod, m.ad, r.kod, r.ad, ik.parti_no, mv.barkod, ik.ebat
      ORDER BY d.kod, m.kod, r.kod, ik.parti_no, ik.ebat
    `)

    return rows.map((r) => ({
      depoKod: r.depoKod,
      depoAd: r.depoAd,
      malzemeKod: r.malzemeKod,
      malzemeAd: r.malzemeAd,
      renkKod: r.renkKod,
      renkAd: r.renkAd,
      siparisNo: r.siparisNo,
      partiNo: r.partiNo,
      barkod: r.barkod ?? null,
      beden: r.beden ?? null,
      kg: Number(r.kg) || 0,
      mt: Number(r.mt) || 0,
      adet: Number(r.adet) || 0,
    }))
  }

  async malzemeStokEkstresi(malzemeKod: string) {
    const rows = await this.prisma.$queryRaw<
      {
        tarih: Date;
        irsaliyeId: number;
        irsaliyeTipi: string;
        fasonTipiAd: string | null;
        irsaliyeNo: string;
        depoKod: string | null;
        depoAd: string | null;
        brutAgirlik: unknown;
        netAgirlik: unknown;
        brutMetre: unknown;
        netMetre: unknown;
        adet: unknown;
        olcuBirimi: string | null;
        birimFiyat: unknown;
        satirTutari: unknown;
        aciklama: string | null;
        cariAd: string | null;
        barkodSayisi: unknown;
      }[]
    >`
      SELECT
        i.irsaliye_tarihi   AS tarih,
        i.id                AS irsaliyeId,
        i.irsaliye_tipi     AS irsaliyeTipi,
        ft.ad               AS fasonTipiAd,
        i.irsaliye_no       AS irsaliyeNo,
        d.kod               AS depoKod,
        d.ad                AS depoAd,
        SUM(ik.brut_agirlik) AS brutAgirlik,
        SUM(ik.net_agirlik)  AS netAgirlik,
        SUM(ik.brut_metre)   AS brutMetre,
        SUM(ik.net_metre)    AS netMetre,
        SUM(ik.adet)         AS adet,
        MAX(ik.olcu_birimi)  AS olcuBirimi,
        CASE WHEN MIN(ik.birim_fiyat) = MAX(ik.birim_fiyat)
             THEN MIN(ik.birim_fiyat) END AS birimFiyat,
        SUM(ik.satir_tutari) AS satirTutari,
        MAX(a.aciklamalar)   AS aciklama,
        MAX(ch.ad)           AS cariAd,
        SUM(bd.adet)         AS barkodSayisi
      FROM irsaliye_kalem ik
      CROSS APPLY (
        SELECT COUNT(DISTINCT x.barkod) AS adet
        FROM (
          SELECT NULLIF(ik.takip_no, '') AS barkod
          UNION ALL
          SELECT NULLIF(b.barkod, '') AS barkod
          FROM irsaliye_kalem_barkod b
          WHERE b.irsaliye_kalem_id = ik.id
        ) x
        WHERE x.barkod IS NOT NULL
      ) bd
      JOIN irsaliye i          ON i.id = ik.irsaliye_id
      JOIN malzeme m           ON m.id = ik.malzeme_id
      LEFT JOIN fason_tipi ft  ON ft.id = i.fason_tipi_id
      LEFT JOIN depo d         ON d.id = i.depo_id
      LEFT JOIN cari_hesap ch  ON ch.id = i.cari_hesap_id
      LEFT JOIN (
        SELECT d2.irsaliye_id, d2.malzeme_id,
               STRING_AGG(d2.aciklama, ' | ') WITHIN GROUP (ORDER BY d2.aciklama) AS aciklamalar
        FROM (
          SELECT DISTINCT ik2.irsaliye_id, ik2.malzeme_id, ik2.aciklama
          FROM irsaliye_kalem ik2
          JOIN malzeme m2 ON m2.id = ik2.malzeme_id
          WHERE m2.kod = ${malzemeKod}
            AND ISNULL(ik2.tip, 'Malzeme') <> 'Hizmet'
            AND ISNULL(ik2.aciklama, '') <> ''
        ) d2
        GROUP BY d2.irsaliye_id, d2.malzeme_id
      ) a ON a.irsaliye_id = i.id AND a.malzeme_id = ik.malzeme_id
      WHERE m.kod = ${malzemeKod}
        AND i.tamamlandi = 1
        AND ISNULL(ik.tip, 'Malzeme') <> 'Hizmet'
        AND ISNULL(m.tip, 0) <> 6
      GROUP BY i.id, i.irsaliye_tarihi, i.irsaliye_tipi, ft.ad, i.irsaliye_no, d.kod, d.ad, ch.ad
      ORDER BY i.irsaliye_tarihi DESC, i.irsaliye_no DESC
    `;

    const girisTipleri = ['1', '5', '6', '9', '11', '22', '122', '124', '125', '133', '139', '10', '16', '17', '18', '20', '21', '40', '101'];

    return rows.map((r) => {
      const birim = (r.olcuBirimi || '').toUpperCase();
      let miktar = 0;
      if (birim.includes('KG')) {
        miktar = Number(r.netAgirlik) || Number(r.brutAgirlik) || 0;
      } else if (birim.includes('MT') || birim.includes('M ')) {
        miktar = Number(r.netMetre) || Number(r.brutMetre) || 0;
      } else {
        miktar = Number(r.adet) || 0;
      }

      return {
        tarih: r.tarih,
        irsaliyeId: Number(r.irsaliyeId),
        irsaliyeTipi: r.irsaliyeTipi,
        fasonTipiAd: r.fasonTipiAd ?? null,
        irsaliyeNo: r.irsaliyeNo,
        depoKod: r.depoKod,
        depoAd: r.depoAd,
        brutKg: Number(r.brutAgirlik) || 0,
        kg: Number(r.netAgirlik) || 0,
        brutMt: Number(r.brutMetre) || 0,
        mt: Number(r.netMetre) || 0,
        adet: Number(r.adet) || 0,
        olcuBirimi: r.olcuBirimi,
        birimFiyat: r.birimFiyat == null ? null : Number(r.birimFiyat),
        satirTutari: Number(r.satirTutari) || 0,
        aciklama: r.aciklama,
        cariAd: r.cariAd,
        barkodSayisi: Number(r.barkodSayisi) || 0,
        yon: girisTipleri.includes(r.irsaliyeTipi) ? 'Giriş' : 'Çıkış',
        miktar,
      };
    });
  }

  async depoBarkodStok(depoKod?: string) {
    const GIRIS = `('1','5','6','9','11','22','122','124','125','133','139','10','16','17','18','20','21','40','101')`
    const CIKIS = `('2','3','4','8','12','23','120','121','123','126','134','138','192','99','130','131','132','135','136','137','140')`
    const depoFiltre = depoKod ? `AND d.kod = '${depoKod.replace(/'/g, "''")}'` : ''
    const rows = await this.prisma.$queryRawUnsafe<
      {
        depoKod: string;
        depoAd: string;
        malzemeKod: string;
        malzemeAd: string;
        varyant1RenkId: number | null;
        renkKod: string | null;
        renkAd: string | null;
        varyant2RenkId: number | null;
        varyant2RenkKod: string | null;
        varyant2RenkAd: string | null;
        boyahaneRenkId: number | null;
        boyahaneRenkKod: string | null;
        boyahaneRenkAd: string | null;
        partiNo: string | null;
        barkod: string | null;
        topNo: number | null;
        netKg: number | null;
        netMt: number | null;
        adet: number | null;
        fisNo: string;
        birim: 'mt' | 'kg' | 'adet';
        toplam: unknown;
        kalan: unknown;
        kalanMt: unknown;
        kalanKg: unknown;
        kalanAdet: unknown;
      }[]
    >(`
      WITH stok_kalan AS (
        SELECT
          d.kod AS depoKod,
          m.kod AS malzemeKod,
          r.kod AS renkKod,
          ik.parti_no AS partiNo,
          SUM(
            CASE
              WHEN i.irsaliye_tipi IN ${GIRIS} THEN ISNULL(ik.net_metre,0)
              WHEN i.irsaliye_tipi IN ${CIKIS} THEN -ISNULL(ik.net_metre,0)
              ELSE 0
            END
          ) AS netMt
        FROM irsaliye_kalem ik
        JOIN irsaliye i ON i.id = ik.irsaliye_id
        JOIN depo d ON d.id = i.depo_id
        JOIN malzeme m ON m.id = ik.malzeme_id
        LEFT JOIN renk r ON r.id = ik.varyant1_renk_id
        WHERE i.tamamlandi = 1 ${depoFiltre}
          AND ISNULL(ik.tip, 'Malzeme') <> 'Hizmet'
          AND ISNULL(m.tip, 0) <> 6
        GROUP BY d.kod, m.kod, r.kod, ik.parti_no
        -- Stok mt, kg veya adet üzerinden pozitif olabilir; yalnızca mt'ye bakmak
        -- kg/adet ile stoğa giren barkodları rapordan düşürüyordu.
        HAVING SUM(
          CASE
            WHEN i.irsaliye_tipi IN ${GIRIS} THEN ISNULL(ik.net_metre,0)
            WHEN i.irsaliye_tipi IN ${CIKIS} THEN -ISNULL(ik.net_metre,0)
            ELSE 0
          END
        ) > 0
        OR SUM(
          CASE
            WHEN i.irsaliye_tipi IN ${GIRIS} THEN ISNULL(ik.net_agirlik,0)
            WHEN i.irsaliye_tipi IN ${CIKIS} THEN -ISNULL(ik.net_agirlik,0)
            ELSE 0
          END
        ) > 0
        OR SUM(
          CASE
            WHEN i.irsaliye_tipi IN ${GIRIS} THEN ISNULL(ik.adet,0)
            WHEN i.irsaliye_tipi IN ${CIKIS} THEN -ISNULL(ik.adet,0)
            ELSE 0
          END
        ) > 0
      ),
      -- Barkod bazında çıkışta kullanılan miktar. Kilit artık "bir kez kullanıldı"
      -- değil: kalan miktar > 0 olduğu sürece barkod listede kalır (kısmi kullanım).
      barkod_kullanim AS (
        SELECT
          x.takipNo AS takipNo,
          SUM(x.kullanilanMt)   AS kullanilanMt,
          SUM(x.kullanilanKg)   AS kullanilanKg,
          SUM(x.kullanilanAdet) AS kullanilanAdet
        FROM (
          SELECT
            ik2.takip_no AS takipNo,
            ISNULL(ik2.net_metre, 0)   AS kullanilanMt,
            ISNULL(ik2.net_agirlik, 0) AS kullanilanKg,
            ISNULL(ik2.adet, 0)        AS kullanilanAdet
          FROM irsaliye_kalem ik2
          JOIN irsaliye i2 ON i2.id = ik2.irsaliye_id
          JOIN depo d2 ON d2.id = i2.depo_id
          WHERE i2.tamamlandi = 1
            AND ISNULL(ik2.tip, 'Malzeme') <> 'Hizmet'
            ${depoKod ? `AND d2.kod = '${depoKod.replace(/'/g, "''")}'` : ''}
            AND i2.irsaliye_tipi IN ${CIKIS}
            AND ik2.takip_no IS NOT NULL
            -- POS satis satirlari mamul barkodu tasiyabilir; ham KK barkodu tuketimi sayilmaz.
            AND NOT (i2.irsaliye_tipi = '121' AND i2.kayit_yapan = 'POS')
          UNION ALL
          SELECT
            b.barkod AS takipNo,
            ISNULL(b.mt, 0)   AS kullanilanMt,
            ISNULL(b.kg, 0)   AS kullanilanKg,
            ISNULL(b.adet, 0) AS kullanilanAdet
          FROM irsaliye_kalem_barkod b
          JOIN irsaliye_kalem ik2 ON ik2.id = b.irsaliye_kalem_id
          JOIN irsaliye i2 ON i2.id = ik2.irsaliye_id
          JOIN depo d2 ON d2.id = i2.depo_id
          WHERE i2.tamamlandi = 1
            AND ISNULL(ik2.tip, 'Malzeme') <> 'Hizmet'
            ${depoKod ? `AND d2.kod = '${depoKod.replace(/'/g, "''")}'` : ''}
            AND i2.irsaliye_tipi IN ${CIKIS}
            AND b.barkod IS NOT NULL
            AND NOT (i2.irsaliye_tipi = '121' AND i2.kayit_yapan = 'POS')
        ) x
        GROUP BY x.takipNo
      )
      SELECT
        d.kod AS depoKod,
        d.ad AS depoAd,
        m.kod AS malzemeKod,
        m.ad AS malzemeAd,
        r.id AS varyant1RenkId,
        r.kod AS renkKod,
        r.ad AS renkAd,
        r2.id AS varyant2RenkId,
        r2.kod AS varyant2RenkKod,
        r2.ad AS varyant2RenkAd,
        br.id AS boyahaneRenkId,
        br.kod AS boyahaneRenkKod,
        br.ad AS boyahaneRenkAd,
        ik.parti_no AS partiNo,
        kk.barkod AS barkod,
        kk.top_no AS topNo,
        kk.net_agirlik AS netKg,
        kk.net_metre AS netMt,
        kk.adet AS adet,
        k.fis_no AS fisNo,
        -- Ana birim: metraj varsa mt, yoksa kg, yoksa adet üzerinden kalan hesaplanır.
        CASE
          WHEN ISNULL(kk.net_metre, 0) > 0 THEN 'mt'
          WHEN ISNULL(kk.net_agirlik, 0) > 0 THEN 'kg'
          ELSE 'adet'
        END AS birim,
        CASE
          WHEN ISNULL(kk.net_metre, 0) > 0 THEN kk.net_metre
          WHEN ISNULL(kk.net_agirlik, 0) > 0 THEN kk.net_agirlik
          ELSE ISNULL(kk.adet, 0)
        END AS toplam,
        CASE
          WHEN ISNULL(kk.net_metre, 0) > 0 THEN kk.net_metre - ISNULL(bk.kullanilanMt, 0)
          WHEN ISNULL(kk.net_agirlik, 0) > 0 THEN kk.net_agirlik - ISNULL(bk.kullanilanKg, 0)
          ELSE ISNULL(kk.adet, 0) - ISNULL(bk.kullanilanAdet, 0)
        END AS kalan,
        ISNULL(kk.net_metre, 0) - ISNULL(bk.kullanilanMt, 0) AS kalanMt,
        ISNULL(kk.net_agirlik, 0) - ISNULL(bk.kullanilanKg, 0) AS kalanKg,
        ISNULL(kk.adet, 0) - ISNULL(bk.kullanilanAdet, 0) AS kalanAdet
      FROM kalite_kontrol_kalem kk
      JOIN kalite_kontrol k ON k.id = kk.fis_id
      JOIN irsaliye_kalem ik ON ik.id = kk.irsaliye_kalem_id
      JOIN irsaliye i ON i.id = ik.irsaliye_id
      JOIN depo d ON d.id = i.depo_id
      JOIN malzeme m ON m.id = ik.malzeme_id
      LEFT JOIN renk r ON r.id = ik.varyant1_renk_id
      LEFT JOIN renk r2 ON r2.id = ik.varyant2_renk_id
      LEFT JOIN renk br ON br.id = ik.boyahane_renk_id
      LEFT JOIN barkod_kullanim bk ON bk.takipNo = kk.barkod
      JOIN stok_kalan s ON s.depoKod = d.kod
        AND s.malzemeKod = m.kod
        AND ISNULL(s.renkKod,'') = ISNULL(r.kod,'')
        AND ISNULL(s.partiNo,'') = ISNULL(ik.parti_no,'')
      WHERE i.tamamlandi = 1
        ${depoFiltre}
        AND kk.aktarildi = 1
        AND kk.barkod IS NOT NULL
        AND (
          (ISNULL(kk.net_metre, 0) - ISNULL(bk.kullanilanMt, 0)) > 0
          OR (ISNULL(kk.net_agirlik, 0) - ISNULL(bk.kullanilanKg, 0)) > 0
          OR (ISNULL(kk.adet, 0) - ISNULL(bk.kullanilanAdet, 0)) > 0
        )

      UNION ALL

      SELECT
        d.kod AS depoKod,
        d.ad AS depoAd,
        m.kod AS malzemeKod,
        m.ad AS malzemeAd,
        r.id AS varyant1RenkId,
        r.kod AS renkKod,
        r.ad AS renkAd,
        r2.id AS varyant2RenkId,
        r2.kod AS varyant2RenkKod,
        r2.ad AS varyant2RenkAd,
        br.id AS boyahaneRenkId,
        br.kod AS boyahaneRenkKod,
        br.ad AS boyahaneRenkAd,
        ik.parti_no AS partiNo,
        ik.takip_no AS barkod,
        kk.top_no AS topNo,
        ISNULL(kk.net_agirlik, ik.net_agirlik) AS netKg,
        ISNULL(kk.net_metre, ik.net_metre) AS netMt,
        ISNULL(kk.adet, ik.adet) AS adet,
        ISNULL(k.fis_no, i.irsaliye_no) AS fisNo,
        CASE
          WHEN ISNULL(ISNULL(kk.net_metre, ik.net_metre), 0) > 0 THEN 'mt'
          WHEN ISNULL(ISNULL(kk.net_agirlik, ik.net_agirlik), 0) > 0 THEN 'kg'
          ELSE 'adet'
        END AS birim,
        CASE
          WHEN ISNULL(ISNULL(kk.net_metre, ik.net_metre), 0) > 0 THEN ISNULL(kk.net_metre, ik.net_metre)
          WHEN ISNULL(ISNULL(kk.net_agirlik, ik.net_agirlik), 0) > 0 THEN ISNULL(kk.net_agirlik, ik.net_agirlik)
          ELSE ISNULL(kk.adet, ik.adet)
        END AS toplam,
        CASE
          WHEN ISNULL(ISNULL(kk.net_metre, ik.net_metre), 0) > 0
            THEN ISNULL(kk.net_metre, ik.net_metre) - ISNULL(bk.kullanilanMt, 0)
          WHEN ISNULL(ISNULL(kk.net_agirlik, ik.net_agirlik), 0) > 0
            THEN ISNULL(kk.net_agirlik, ik.net_agirlik) - ISNULL(bk.kullanilanKg, 0)
          ELSE ISNULL(kk.adet, ik.adet) - ISNULL(bk.kullanilanAdet, 0)
        END AS kalan,
        ISNULL(ISNULL(kk.net_metre, ik.net_metre), 0) - ISNULL(bk.kullanilanMt, 0) AS kalanMt,
        ISNULL(ISNULL(kk.net_agirlik, ik.net_agirlik), 0) - ISNULL(bk.kullanilanKg, 0) AS kalanKg,
        ISNULL(ISNULL(kk.adet, ik.adet), 0) - ISNULL(bk.kullanilanAdet, 0) AS kalanAdet
      FROM irsaliye_kalem ik
      JOIN irsaliye i ON i.id = ik.irsaliye_id
      JOIN depo d ON d.id = i.depo_id
      JOIN malzeme m ON m.id = ik.malzeme_id
      LEFT JOIN renk r ON r.id = ik.varyant1_renk_id
      LEFT JOIN renk r2 ON r2.id = ik.varyant2_renk_id
      LEFT JOIN renk br ON br.id = ik.boyahane_renk_id
      OUTER APPLY (
        SELECT TOP 1 kkx.*
        FROM kalite_kontrol_kalem kkx
        WHERE kkx.barkod = ik.takip_no
        ORDER BY kkx.id DESC
      ) kk
      LEFT JOIN kalite_kontrol k ON k.id = kk.fis_id
      LEFT JOIN barkod_kullanim bk ON bk.takipNo = ik.takip_no
      JOIN stok_kalan s ON s.depoKod = d.kod
        AND s.malzemeKod = m.kod
        AND ISNULL(s.renkKod,'') = ISNULL(r.kod,'')
        AND ISNULL(s.partiNo,'') = ISNULL(ik.parti_no,'')
      WHERE i.tamamlandi = 1
        ${depoFiltre}
        AND ISNULL(ik.tip, 'Malzeme') <> 'Hizmet'
        AND ISNULL(m.tip, 0) <> 6
        AND i.irsaliye_tipi IN ${GIRIS}
        AND ik.takip_no IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM kalite_kontrol_kalem kk2
          WHERE kk2.barkod = ik.takip_no AND kk2.aktarildi = 1 AND kk2.irsaliye_kalem_id IS NOT NULL
        )
        AND (
          (ISNULL(ISNULL(kk.net_metre, ik.net_metre), 0) - ISNULL(bk.kullanilanMt, 0)) > 0
          OR (ISNULL(ISNULL(kk.net_agirlik, ik.net_agirlik), 0) - ISNULL(bk.kullanilanKg, 0)) > 0
          OR (ISNULL(kk.adet, ik.adet) - ISNULL(bk.kullanilanAdet, 0)) > 0
        )

      UNION ALL

      -- 10-Üretim tek satır + alt tablo: ana satırda takip_no yoktur; her barkod
      -- detayı ayrı stok satırı olarak gösterilir.
      SELECT
        d.kod AS depoKod,
        d.ad AS depoAd,
        m.kod AS malzemeKod,
        m.ad AS malzemeAd,
        r.id AS varyant1RenkId,
        r.kod AS renkKod,
        r.ad AS renkAd,
        r2.id AS varyant2RenkId,
        r2.kod AS varyant2RenkKod,
        r2.ad AS varyant2RenkAd,
        br.id AS boyahaneRenkId,
        br.kod AS boyahaneRenkKod,
        br.ad AS boyahaneRenkAd,
        ISNULL(NULLIF(b.parti_no, ''), ik.parti_no) AS partiNo,
        b.barkod AS barkod,
        kk.top_no AS topNo,
        ISNULL(kk.net_agirlik, b.kg) AS netKg,
        ISNULL(kk.net_metre, b.mt) AS netMt,
        ISNULL(kk.adet, b.adet) AS adet,
        ISNULL(k.fis_no, i.irsaliye_no) AS fisNo,
        CASE
          WHEN ISNULL(ISNULL(kk.net_metre, b.mt), 0) > 0 THEN 'mt'
          WHEN ISNULL(ISNULL(kk.net_agirlik, b.kg), 0) > 0 THEN 'kg'
          ELSE 'adet'
        END AS birim,
        CASE
          WHEN ISNULL(ISNULL(kk.net_metre, b.mt), 0) > 0 THEN ISNULL(kk.net_metre, b.mt)
          WHEN ISNULL(ISNULL(kk.net_agirlik, b.kg), 0) > 0 THEN ISNULL(kk.net_agirlik, b.kg)
          ELSE ISNULL(kk.adet, b.adet)
        END AS toplam,
        CASE
          WHEN ISNULL(ISNULL(kk.net_metre, b.mt), 0) > 0
            THEN ISNULL(kk.net_metre, b.mt) - ISNULL(bk.kullanilanMt, 0)
          WHEN ISNULL(ISNULL(kk.net_agirlik, b.kg), 0) > 0
            THEN ISNULL(kk.net_agirlik, b.kg) - ISNULL(bk.kullanilanKg, 0)
          ELSE ISNULL(kk.adet, b.adet) - ISNULL(bk.kullanilanAdet, 0)
        END AS kalan,
        ISNULL(ISNULL(kk.net_metre, b.mt), 0) - ISNULL(bk.kullanilanMt, 0) AS kalanMt,
        ISNULL(ISNULL(kk.net_agirlik, b.kg), 0) - ISNULL(bk.kullanilanKg, 0) AS kalanKg,
        ISNULL(ISNULL(kk.adet, b.adet), 0) - ISNULL(bk.kullanilanAdet, 0) AS kalanAdet
      FROM irsaliye_kalem_barkod b
      JOIN irsaliye_kalem ik ON ik.id = b.irsaliye_kalem_id
      JOIN irsaliye i ON i.id = ik.irsaliye_id
      JOIN depo d ON d.id = i.depo_id
      JOIN malzeme m ON m.id = ik.malzeme_id
      LEFT JOIN renk r ON r.id = ik.varyant1_renk_id
      LEFT JOIN renk r2 ON r2.id = ik.varyant2_renk_id
      LEFT JOIN renk br ON br.id = ik.boyahane_renk_id
      OUTER APPLY (
        SELECT TOP 1 kkx.*
        FROM kalite_kontrol_kalem kkx
        WHERE kkx.barkod = b.barkod
        ORDER BY kkx.id DESC
      ) kk
      LEFT JOIN kalite_kontrol k ON k.id = kk.fis_id
      LEFT JOIN barkod_kullanim bk ON bk.takipNo = b.barkod
      JOIN stok_kalan s ON s.depoKod = d.kod
        AND s.malzemeKod = m.kod
        AND ISNULL(s.renkKod,'') = ISNULL(r.kod,'')
        AND ISNULL(s.partiNo,'') = ISNULL(ISNULL(NULLIF(b.parti_no, ''), ik.parti_no), '')
      WHERE i.tamamlandi = 1
        ${depoFiltre}
        AND ISNULL(ik.tip, 'Malzeme') <> 'Hizmet'
        AND ISNULL(m.tip, 0) <> 6
        AND i.irsaliye_tipi IN ${GIRIS}
        AND ik.takip_no IS NULL
        AND b.barkod IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM kalite_kontrol_kalem kk2
          WHERE kk2.barkod = b.barkod AND kk2.aktarildi = 1 AND kk2.irsaliye_kalem_id IS NOT NULL
        )
        AND (
          (ISNULL(ISNULL(kk.net_metre, b.mt), 0) - ISNULL(bk.kullanilanMt, 0)) > 0
          OR (ISNULL(ISNULL(kk.net_agirlik, b.kg), 0) - ISNULL(bk.kullanilanKg, 0)) > 0
          OR (ISNULL(ISNULL(kk.adet, b.adet), 0) - ISNULL(bk.kullanilanAdet, 0)) > 0
        )
      ORDER BY malzemeKod, renkKod, partiNo, topNo
    `);
    return rows.map(r => ({
      depoKod: r.depoKod,
      depoAd: r.depoAd,
      malzemeKod: r.malzemeKod,
      malzemeAd: r.malzemeAd,
      varyant1RenkId: r.varyant1RenkId ?? null,
      renkKod: r.renkKod,
      renkAd: r.renkAd,
      varyant2RenkId: (r as any).varyant2RenkId ?? null,
      varyant2RenkKod: (r as any).varyant2RenkKod ?? null,
      varyant2RenkAd: (r as any).varyant2RenkAd ?? null,
      boyahaneRenkId: (r as any).boyahaneRenkId ?? null,
      boyahaneRenkKod: (r as any).boyahaneRenkKod ?? null,
      boyahaneRenkAd: (r as any).boyahaneRenkAd ?? null,
      partiNo: r.partiNo,
      barkod: r.barkod,
      topNo: r.topNo,
      kg: Number(r.kalanKg ?? r.netKg) || 0,
      mt: Number(r.kalanMt ?? r.netMt) || 0,
      adet: Number(r.kalanAdet ?? r.adet) || 0,
      fisNo: r.fisNo,
      birim: r.birim,
      toplam: Number(r.toplam) || 0,
      kalan: Number(r.kalan) || 0,
    }));
  }

  async barkodEkstresi(barkod: string) {
    type Row = {
      tarih: Date;
      irsaliyeId: number;
      irsaliyeTipi: string;
      fasonTipiAd: string | null;
      irsaliyeNo: string;
      depoKod: string | null;
      depoAd: string | null;
      cariAd: string | null;
      malzemeKod: string | null;
      malzemeAd: string | null;
      renkKod: string | null;
      renkAd: string | null;
      partiNo: string | null;
      brutAgirlik: unknown;
      netAgirlik: unknown;
      brutMetre: unknown;
      netMetre: unknown;
      adet: unknown;
      olcuBirimi: string | null;
      aciklama: string | null;
      sira: number;
    };

    const rows = await this.prisma.$queryRaw<Row[]>`
      SELECT * FROM (
        SELECT
          i.irsaliye_tarihi AS tarih,
          i.id              AS irsaliyeId,
          i.irsaliye_tipi   AS irsaliyeTipi,
          ft.ad             AS fasonTipiAd,
          i.irsaliye_no     AS irsaliyeNo,
          d.kod             AS depoKod,
          d.ad              AS depoAd,
          ch.ad             AS cariAd,
          m.kod             AS malzemeKod,
          m.ad              AS malzemeAd,
          r.kod             AS renkKod,
          r.ad              AS renkAd,
          ik.parti_no       AS partiNo,
          ik.brut_agirlik   AS brutAgirlik,
          ik.net_agirlik    AS netAgirlik,
          ik.brut_metre     AS brutMetre,
          ik.net_metre      AS netMetre,
          ik.adet           AS adet,
          ik.olcu_birimi    AS olcuBirimi,
          ik.aciklama       AS aciklama,
          ik.id             AS sira
        FROM irsaliye_kalem ik
        JOIN irsaliye i          ON i.id = ik.irsaliye_id
        LEFT JOIN fason_tipi ft  ON ft.id = i.fason_tipi_id
        LEFT JOIN malzeme m      ON m.id = ik.malzeme_id
        LEFT JOIN depo d         ON d.id = i.depo_id
        LEFT JOIN cari_hesap ch  ON ch.id = i.cari_hesap_id
        LEFT JOIN renk r         ON r.id = ik.varyant1_renk_id
        WHERE ik.takip_no = ${barkod}
          AND i.tamamlandi = 1
          AND ISNULL(ik.tip, 'Malzeme') <> 'Hizmet'
          AND ISNULL(m.tip, 0) <> 6
        UNION ALL
        -- 134 tek satır + alt tablo: her ham barkodun çıkışı ayrı satır olarak görünür.
        SELECT
          i.irsaliye_tarihi AS tarih,
          i.id              AS irsaliyeId,
          i.irsaliye_tipi   AS irsaliyeTipi,
          ft.ad             AS fasonTipiAd,
          i.irsaliye_no     AS irsaliyeNo,
          d.kod             AS depoKod,
          d.ad              AS depoAd,
          ch.ad             AS cariAd,
          m.kod             AS malzemeKod,
          m.ad              AS malzemeAd,
          r.kod             AS renkKod,
          r.ad              AS renkAd,
          b.parti_no        AS partiNo,
          CAST(NULL AS decimal(18,4)) AS brutAgirlik,
          b.kg              AS netAgirlik,
          CAST(NULL AS decimal(18,4)) AS brutMetre,
          b.mt              AS netMetre,
          b.adet            AS adet,
          COALESCE(b.birim, ik.olcu_birimi) AS olcuBirimi,
          ik.aciklama       AS aciklama,
          b.id              AS sira
        FROM irsaliye_kalem_barkod b
        JOIN irsaliye_kalem ik ON ik.id = b.irsaliye_kalem_id
        JOIN irsaliye i          ON i.id = ik.irsaliye_id
        LEFT JOIN fason_tipi ft  ON ft.id = i.fason_tipi_id
        LEFT JOIN malzeme m      ON m.id = ik.malzeme_id
        LEFT JOIN depo d         ON d.id = i.depo_id
        LEFT JOIN cari_hesap ch  ON ch.id = i.cari_hesap_id
        LEFT JOIN renk r         ON r.id = ik.varyant1_renk_id
        WHERE b.barkod = ${barkod}
          AND i.tamamlandi = 1
          AND ISNULL(ik.tip, 'Malzeme') <> 'Hizmet'
          AND ISNULL(m.tip, 0) <> 6
      ) x
      ORDER BY x.tarih ASC, x.irsaliyeNo ASC, x.sira ASC
    `;

    // KK'dan üretilen barkodlar (11 giriş vb.): barkod kalite_kontrol_kalem'da tutulur,
    // irsaliye_kalem.takip_no boş olabilir. Bu yüzden KK kaydını da giriş olarak ekle.
    const kkRows = await this.prisma.$queryRaw<Row[]>`
      SELECT
        i.irsaliye_tarihi AS tarih,
        i.id              AS irsaliyeId,
        i.irsaliye_tipi   AS irsaliyeTipi,
        ft.ad             AS fasonTipiAd,
        i.irsaliye_no     AS irsaliyeNo,
        d.kod             AS depoKod,
        d.ad              AS depoAd,
        ch.ad             AS cariAd,
        m.kod             AS malzemeKod,
        m.ad              AS malzemeAd,
        r.kod             AS renkKod,
        r.ad              AS renkAd,
        ik.parti_no       AS partiNo,
        CAST(NULL AS decimal(18,4)) AS brutAgirlik,
        kk.net_agirlik    AS netAgirlik,
        CAST(NULL AS decimal(18,4)) AS brutMetre,
        kk.net_metre      AS netMetre,
        kk.adet           AS adet,
        ik.olcu_birimi    AS olcuBirimi,
        COALESCE(kk.aciklama, ik.aciklama) AS aciklama,
        kk.id             AS sira
      FROM kalite_kontrol_kalem kk
      JOIN kalite_kontrol k       ON k.id = kk.fis_id
      JOIN irsaliye i             ON i.id = k.irsaliye_id
      LEFT JOIN fason_tipi ft     ON ft.id = i.fason_tipi_id
      LEFT JOIN irsaliye_kalem ik ON ik.id = kk.irsaliye_kalem_id
      LEFT JOIN malzeme m         ON m.id = ik.malzeme_id
      LEFT JOIN depo d            ON d.id = COALESCE(k.depo_id, i.depo_id)
      LEFT JOIN cari_hesap ch     ON ch.id = COALESCE(k.cari_hesap_id, i.cari_hesap_id)
      LEFT JOIN renk r            ON r.id = ik.varyant1_renk_id
      WHERE kk.barkod = ${barkod}
        AND kk.aktarildi = 1
        AND i.tamamlandi = 1
    `;

    const merged = [...rows, ...kkRows].sort((a, b) => {
      const ta = new Date(a.tarih).getTime() - new Date(b.tarih).getTime();
      if (ta !== 0) return ta;
      const no = String(a.irsaliyeNo).localeCompare(String(b.irsaliyeNo), 'tr');
      if (no !== 0) return no;
      return (a.sira ?? 0) - (b.sira ?? 0);
    });

    const girisTipleri = ['1', '5', '6', '9', '11', '22', '122', '124', '125', '133', '139', '10', '16', '17', '18', '20', '21', '40', '101'];
    let bakiye = 0;
    return merged.map((r) => {
      const birim = (r.olcuBirimi || '').toUpperCase();
      let miktar = 0;
      if (birim === 'KG') miktar = Number(r.netAgirlik) || 0;
      else if (birim === 'MT') miktar = Number(r.netMetre) || 0;
      else if (birim === 'AD' || birim === 'ADET') miktar = Number(r.adet) || 0;
      else miktar = Number(r.netAgirlik) || Number(r.netMetre) || Number(r.adet) || 0;
      const yon: 'Giriş' | 'Çıkış' = girisTipleri.includes(r.irsaliyeTipi) ? 'Giriş' : 'Çıkış';
      bakiye = yon === 'Giriş' ? bakiye + miktar : bakiye - miktar;
      return {
        tarih: r.tarih,
        irsaliyeId: r.irsaliyeId,
        irsaliyeTipi: r.irsaliyeTipi,
        fasonTipiAd: r.fasonTipiAd ?? null,
        irsaliyeNo: r.irsaliyeNo,
        depoKod: r.depoKod,
        depoAd: r.depoAd,
        cariAd: r.cariAd,
        malzemeKod: r.malzemeKod,
        malzemeAd: r.malzemeAd,
        renkKod: r.renkKod,
        renkAd: r.renkAd,
        partiNo: r.partiNo,
        brutKg: Number(r.brutAgirlik) || 0,
        kg: Number(r.netAgirlik) || 0,
        brutMt: Number(r.brutMetre) || 0,
        mt: Number(r.netMetre) || 0,
        adet: Number(r.adet) || 0,
        olcuBirimi: r.olcuBirimi,
        aciklama: r.aciklama,
        yon,
        miktar,
        bakiye,
      };
    });
  }

  async yevmiyeDefteri(params: { baslangic?: string; bitis?: string; fisTipi?: string }) {
    const baslangic = params.baslangic ? new Date(params.baslangic) : null;
    const bitis = params.bitis ? new Date(params.bitis) : null;
    if (bitis) bitis.setHours(23, 59, 59, 999);

    const fisler = await this.prisma.muhasebeFis.findMany({
      where: {
        ...(params.fisTipi ? { fisTipi: params.fisTipi } : {}),
        ...((baslangic || bitis)
          ? { fisTarihi: { ...(baslangic ? { gte: baslangic } : {}), ...(bitis ? { lte: bitis } : {}) } }
          : {}),
      },
      include: { satirlar: { orderBy: { id: 'asc' } } },
      orderBy: [{ fisTarihi: 'asc' }, { fisNo: 'asc' }, { id: 'asc' }],
    });

    return fisler.map((fis, index) => ({
      maddeNo: index + 1,
      fisId: fis.id,
      fisTipi: fis.fisTipi,
      fisNo: fis.fisNo,
      fisTarihi: fis.fisTarihi,
      belgeNo: fis.belgeNo,
      aciklama: fis.aciklama,
      satirlar: fis.satirlar.map((s) => ({
        id: s.id,
        hesapKodu: s.hesapKodu,
        hesapAdi: s.hesapAdi,
        aciklama: s.aciklama,
        detay: s.belgeNo ?? s.aciklama ?? '',
        borc: Number(s.borc) || 0,
        alacak: Number(s.alacak) || 0,
      })),
    }));
  }

  /** Mizan: dönem açılışı + dönem içi borç/alacak + kapanış (derinlik: hesap kodu kesim seviyesi). */
  async mizan(params: { baslangic?: string; bitis?: string; derinlik?: string }) {
    const baslangic = params.baslangic ? new Date(params.baslangic) : null;
    if (baslangic) baslangic.setHours(0, 0, 0, 0);
    const bitis = params.bitis ? new Date(params.bitis) : null;
    if (bitis) bitis.setHours(23, 59, 59, 999);

    const araTarih = (ops: { lt?: Date; gte?: Date; lte?: Date }) => ({ fis: { fisTarihi: ops } });
    const [acilis, donem] = await Promise.all([
      baslangic
        ? this.prisma.muhasebeFisSatir.groupBy({
            by: ['hesapKodu'],
            where: araTarih({ lt: baslangic }),
            _sum: { borc: true, alacak: true },
          })
        : Promise.resolve([]),
      this.prisma.muhasebeFisSatir.groupBy({
        by: ['hesapKodu'],
        where:
          baslangic || bitis
            ? araTarih({ ...(baslangic ? { gte: baslangic } : {}), ...(bitis ? { lte: bitis } : {}) })
            : {},
        _sum: { borc: true, alacak: true },
      }),
    ]);

    const derinlik = Math.min(Math.max(Number(params.derinlik) || 4, 1), 4);
    const kes = (kod: string) => kod.split('-').slice(0, derinlik).join('-');

    const kar = new Map<string, { acB: number; acA: number; b: number; a: number }>();
    const ekle = (kod: string, alan: 'acB' | 'acA' | 'b' | 'a', v: number) => {
      const k = kes(kod);
      const s = kar.get(k) ?? { acB: 0, acA: 0, b: 0, a: 0 };
      s[alan] += v;
      kar.set(k, s);
    };
    const yu = (v: unknown) => Math.round((Number(v ?? 0) + Number.EPSILON) * 100) / 100;
    for (const r of acilis) {
      const net = yu(r._sum.borc) - yu(r._sum.alacak);
      if (net >= 0) ekle(r.hesapKodu, 'acB', net);
      else ekle(r.hesapKodu, 'acA', -net);
    }
    for (const r of donem) {
      ekle(r.hesapKodu, 'b', yu(r._sum.borc));
      ekle(r.hesapKodu, 'a', yu(r._sum.alacak));
    }

    const hesaplar = await this.prisma.muhasebeHesap.findMany({ select: { kod: true, ad: true } });
    const adMap = new Map(hesaplar.map((h) => [h.kod, h.ad]));

    const satirlar = [...kar.entries()]
      .sort(([x], [y]) => x.localeCompare(y, 'tr'))
      .map(([kod, s]) => {
        const b = yu(s.b);
        const a = yu(s.a);
        const acB = yu(s.acB);
        const acA = yu(s.acA);
        const kapanisNet = yu(acB - acA + b - a);
        return {
          hesapKodu: kod,
          hesapAdi: adMap.get(kod) ?? kod,
          acilisBorc: acB,
          acilisAlacak: acA,
          borc: b,
          alacak: a,
          kapanisBorc: kapanisNet > 0 ? kapanisNet : 0,
          kapanisAlacak: kapanisNet < 0 ? -kapanisNet : 0,
        };
      })
      .filter((s) => s.acilisBorc || s.acilisAlacak || s.borc || s.alacak);

    const toplam = satirlar.reduce(
      (t, s) => ({
        acilisBorc: t.acilisBorc + s.acilisBorc,
        acilisAlacak: t.acilisAlacak + s.acilisAlacak,
        borc: t.borc + s.borc,
        alacak: t.alacak + s.alacak,
        kapanisBorc: t.kapanisBorc + s.kapanisBorc,
        kapanisAlacak: t.kapanisAlacak + s.kapanisAlacak,
      }),
      { acilisBorc: 0, acilisAlacak: 0, borc: 0, alacak: 0, kapanisBorc: 0, kapanisAlacak: 0 },
    );
    return { satirlar, toplam };
  }

  /** Muavin defteri: tek hesabın açılış dahil hareket dökümü ve yürüyen bakiyesi. */
  async muavin(params: { hesapKodu?: string; baslangic?: string; bitis?: string }) {
    const hesapKodu = (params.hesapKodu ?? '').trim();
    if (!hesapKodu) throw new Error('Hesap kodu zorunludur');
    const hesap = await this.prisma.muhasebeHesap.findUnique({
      where: { kod: hesapKodu },
      select: { kod: true, ad: true },
    });
    if (!hesap) throw new Error(`Hesap planında bulunamadı: ${hesapKodu}`);

    const baslangic = params.baslangic ? new Date(params.baslangic) : null;
    if (baslangic) baslangic.setHours(0, 0, 0, 0);
    const bitis = params.bitis ? new Date(params.bitis) : null;
    if (bitis) bitis.setHours(23, 59, 59, 999);

    const yu = (v: unknown) => Math.round((Number(v ?? 0) + Number.EPSILON) * 100) / 100;
    const [devirAgg, kayitlar] = await Promise.all([
      baslangic
        ? this.prisma.muhasebeFisSatir.aggregate({
            where: { hesapKodu, fis: { fisTarihi: { lt: baslangic } } },
            _sum: { borc: true, alacak: true },
          })
        : Promise.resolve(null),
      this.prisma.muhasebeFisSatir.findMany({
        where: {
          hesapKodu,
          ...(baslangic || bitis
            ? { fis: { fisTarihi: { ...(baslangic ? { gte: baslangic } : {}), ...(bitis ? { lte: bitis } : {}) } } }
            : {}),
        },
        include: {
          fis: { select: { id: true, fisTipi: true, fisNo: true, fisTarihi: true, belgeNo: true } },
          cariHesap: { select: { kod: true, ad: true } },
        },
        orderBy: [{ fis: { fisTarihi: 'asc' } }, { fis: { fisNo: 'asc' } }, { id: 'asc' }],
      }),
    ]);

    // Karşı taraf: cari varsa adı, yoksa aynı fişteki zıt yönlü satır(lar)ın hesap adı.
    const fisIdler = [...new Set(kayitlar.map((s) => s.fis.id))];
    const kardesler = fisIdler.length
      ? await this.prisma.muhasebeFisSatir.findMany({
          where: { fisId: { in: fisIdler }, hesapKodu: { not: hesapKodu } },
          select: { fisId: true, hesapAdi: true, hesapKodu: true, borc: true, alacak: true },
        })
      : [];
    const karsiMap = new Map<number, string>();
    for (const s of kayitlar) {
      if (s.cariHesap?.ad) {
        karsiMap.set(s.id, s.cariHesap.ad);
        continue;
      }
      const karsit = s.borc?.toNumber() ? 'alacak' : 'borc';
      const adlar = kardesler
        .filter((k) => k.fisId === s.fis.id && (karsit === 'alacak' ? Number(k.alacak) > 0 : Number(k.borc) > 0))
        .map((k) => k.hesapAdi || k.hesapKodu);
      karsiMap.set(s.id, [...new Set(adlar)].join(', '));
    }

    const devirB = yu(devirAgg?._sum.borc);
    const devirA = yu(devirAgg?._sum.alacak);
    let bakiyeKur = Math.round((devirB - devirA) * 100);

    const satirlar: Record<string, unknown>[] = [];
    if (baslangic && (devirB || devirA)) {
      satirlar.push({
        id: -1,
        tarih: baslangic,
        fisTipi: null,
        fisNo: null,
        aciklama: 'Açılış / Devir',
        karsi: '',
        borc: devirB,
        alacak: devirA,
        bakiye: bakiyeKur / 100,
      });
    }
    let tb = 0;
    let ta = 0;
    for (const s of kayitlar) {
      const b = yu(s.borc);
      const a = yu(s.alacak);
      tb += b;
      ta += a;
      bakiyeKur += Math.round(b * 100) - Math.round(a * 100);
      satirlar.push({
        id: s.id,
        fisId: s.fis.id,
        tarih: s.fis.fisTarihi,
        fisTipi: s.fis.fisTipi,
        fisNo: s.fis.fisNo,
        belgeNo: s.belgeNo ?? s.fis.belgeNo,
        aciklama: s.aciklama ?? '',
        karsi: karsiMap.get(s.id) ?? '',
        borc: b,
        alacak: a,
        bakiye: bakiyeKur / 100,
      });
    }
    return {
      hesap,
      devir: { borc: devirB, alacak: devirA },
      satirlar,
      toplam: { borc: yu(tb), alacak: yu(ta) },
      bakiye: bakiyeKur / 100,
    };
  }

  /** Günlük kasa raporu: seçilen gün için her kasa/banka kartında açılış/giriş/çıkış/virman/kapanış. */
  async gunlukKasa(params: { tarih?: string }) {
    const gun = params.tarih ? new Date(params.tarih) : new Date();
    if (isNaN(gun.getTime())) throw new Error('Tarih geçersiz');
    const bas = new Date(gun);
    bas.setHours(0, 0, 0, 0);
    const bit = new Date(gun);
    bit.setHours(23, 59, 59, 999);
    const yu = (v: unknown) => Math.round((Number(v ?? 0) + Number.EPSILON) * 100) / 100;

    const kartlar = await this.prisma.kasaBankaHesap.findMany({
      where: { kullanimda: true, muhasebeHesapKodu: { not: null } },
      orderBy: { kod: 'asc' },
    });
    const kodlar = kartlar.map((k) => k.muhasebeHesapKodu!.trim());

    const [acilisAgg, gunluk] = await Promise.all([
      this.prisma.muhasebeFisSatir.groupBy({
        by: ['hesapKodu'],
        where: { hesapKodu: { in: kodlar }, fis: { fisTarihi: { lt: bas } } },
        _sum: { borc: true, alacak: true },
      }),
      this.prisma.muhasebeFisSatir.findMany({
        where: { hesapKodu: { in: kodlar }, fis: { fisTarihi: { gte: bas, lte: bit } } },
        include: { fis: { select: { kaynakTuru: true, kaynakId: true } } },
        orderBy: { id: 'asc' },
      }),
    ]);

    // Virman satırlarını ayırmak için cari hesap fişi tipleri.
    const cariFisIds = [
      ...new Set(
        gunluk
          .filter((s) => s.fis.kaynakTuru === 'CARI_HESAP_FIS' && s.fis.kaynakId != null)
          .map((s) => s.fis.kaynakId as number),
      ),
    ];
    const virmanIds = new Set(
      cariFisIds.length
        ? (
            await this.prisma.cariHesapFis.findMany({
              where: { id: { in: cariFisIds }, fisTipi: '5' },
              select: { id: true },
            })
          ).map((f) => f.id)
        : [],
    );

    const grupla = () => ({ acilisB: 0, acilisA: 0, giris: 0, cikis: 0, virmanGiris: 0, virmanCikis: 0 });
    const harita = new Map<string, ReturnType<typeof grupla>>();
    for (const kod of kodlar) harita.set(kod, grupla());

    for (const r of acilisAgg) {
      const g = harita.get(r.hesapKodu);
      if (!g) continue;
      g.acilisB += yu(r._sum.borc);
      g.acilisA += yu(r._sum.alacak);
    }
    for (const s of gunluk) {
      const g = harita.get(s.hesapKodu);
      if (!g) continue;
      const virman = s.fis.kaynakTuru === 'CARI_HESAP_FIS' && s.fis.kaynakId != null && virmanIds.has(s.fis.kaynakId);
      const b = yu(s.borc);
      const a = yu(s.alacak);
      if (virman) {
        g.virmanGiris += b;
        g.virmanCikis += a;
      } else {
        g.giris += b;
        g.cikis += a;
      }
    }

    const satirlar = kartlar.map((k) => {
      const kod = k.muhasebeHesapKodu!.trim();
      const g = harita.get(kod) ?? grupla();
      const acilis = yu(g.acilisB - g.acilisA);
      const kapanis = yu(acilis + g.giris - g.cikis + g.virmanGiris - g.virmanCikis);
      return {
        kartId: k.id,
        kod: k.kod,
        ad: k.ad,
        tip: k.tip,
        muhasebeHesapKodu: kod,
        acilis,
        giris: yu(g.giris),
        cikis: yu(g.cikis),
        virmanGiris: yu(g.virmanGiris),
        virmanCikis: yu(g.virmanCikis),
        kapanis,
      };
    });

    const toplamSatir = {
      kod: '',
      ad: 'GENEL TOPLAM',
      tip: '',
      acilis: yu(satirlar.reduce((a, s) => a + s.acilis, 0)),
      giris: yu(satirlar.reduce((a, s) => a + s.giris, 0)),
      cikis: yu(satirlar.reduce((a, s) => a + s.cikis, 0)),
      virmanGiris: yu(satirlar.reduce((a, s) => a + s.virmanGiris, 0)),
      virmanCikis: yu(satirlar.reduce((a, s) => a + s.virmanCikis, 0)),
      kapanis: yu(satirlar.reduce((a,s) => a + s.kapanis, 0)),
    };
    return { tarih: bas, satirlar, toplam: toplamSatir };
  }

  async barkodRaporu() {
    const rows = await this.prisma.$queryRaw<
      {
        siparisNo: string;
        modelAd: string;
        sticker1: string;
        sticker2: string;
        sticker3: string;
        sticker4: string;
        sticker5: string;
        sticker6: string;
        sticker7: string;
        sticker8: string;
        sticker9: string;
        sticker10: string;
        renkBedenAciklama: string;
        varyant1Kod: string;
        varyant1Ad: string;
        beden: string;
        barkod: string;
        adet: unknown;
      }[]
    >`
      SELECT
        s.siparis_no AS siparisNo,
        ISNULL(m.ad, '') AS modelAd,
        ISNULL(st.sticker1, '') AS sticker1,
        ISNULL(st.sticker2, '') AS sticker2,
        ISNULL(st.sticker3, '') AS sticker3,
        ISNULL(st.sticker4, '') AS sticker4,
        ISNULL(st.sticker5, '') AS sticker5,
        ISNULL(st.sticker6, '') AS sticker6,
        ISNULL(st.sticker7, '') AS sticker7,
        ISNULL(st.sticker8, '') AS sticker8,
        ISNULL(st.sticker9, '') AS sticker9,
        ISNULL(st.sticker10, '') AS sticker10,
        ISNULL(rb.aciklama, '') AS renkBedenAciklama,
        ISNULL(v1.varyant1Kod, '') AS varyant1Kod,
        ISNULL(v1.varyant1Ad, '') AS varyant1Ad,
        ISNULL(b.kod, '') AS beden,
        ISNULL(rb.barkod, '') AS barkod,
        ISNULL(rb.miktar, 0) AS adet
      FROM siparis s
      JOIN siparis_kalem sk ON sk.siparis_id = s.id
      JOIN siparis_renk sr ON sr.siparis_kalem_id = sk.id
      JOIN siparis_renk_beden rb ON rb.siparis_renk_id = sr.id
      LEFT JOIN malzeme m ON m.id = sk.malzeme_id
      LEFT JOIN beden b ON b.id = rb.beden_id
      OUTER APPLY (
        SELECT
          MAX(CASE WHEN x.sira = 1 THEN x.deger END) AS sticker1,
          MAX(CASE WHEN x.sira = 2 THEN x.deger END) AS sticker2,
          MAX(CASE WHEN x.sira = 3 THEN x.deger END) AS sticker3,
          MAX(CASE WHEN x.sira = 4 THEN x.deger END) AS sticker4,
          MAX(CASE WHEN x.sira = 5 THEN x.deger END) AS sticker5,
          MAX(CASE WHEN x.sira = 6 THEN x.deger END) AS sticker6,
          MAX(CASE WHEN x.sira = 7 THEN x.deger END) AS sticker7,
          MAX(CASE WHEN x.sira = 8 THEN x.deger END) AS sticker8,
          MAX(CASE WHEN x.sira = 9 THEN x.deger END) AS sticker9,
          MAX(CASE WHEN x.sira = 10 THEN x.deger END) AS sticker10
        FROM (
          SELECT
            y.sira,
            y.deger,
            ROW_NUMBER() OVER (PARTITION BY y.sira ORDER BY y.oncelik) AS rn
          FROM (
            SELECT os.sira, os.deger, 0 AS oncelik
            FROM siparis_sticker os
            WHERE os.siparis_renk_beden_id = rb.id
            UNION ALL
            SELECT ms.sira, ms.deger, 1 AS oncelik
            FROM malzeme_sticker_sablon ms
            WHERE ms.malzeme_id = sk.malzeme_id AND ms.beden_id = rb.beden_id
          ) y
          WHERE NULLIF(LTRIM(RTRIM(y.deger)), '') IS NOT NULL
        ) x
        WHERE x.rn = 1
      ) st
      OUTER APPLY (
        SELECT TOP 1
          COALESCE(r.kod, bd.kod, '') AS varyant1Kod,
          COALESCE(r.ad, bd.ad, '') AS varyant1Ad
        FROM siparis_renk_kumas_grup skg
        LEFT JOIN malzeme_kumas_grup mkg
          ON mkg.malzeme_id = sk.malzeme_id AND mkg.kumas_grup_id = skg.kumas_grup_id
        LEFT JOIN renk r ON r.id = skg.renk_id
        LEFT JOIN baski_desen bd ON bd.id = skg.desen_id
        WHERE skg.siparis_renk_id = sr.id
          AND (skg.renk_id IS NOT NULL OR skg.desen_id IS NOT NULL)
        ORDER BY ISNULL(mkg.sira, 2147483647), skg.kumas_grup_id, skg.id
      ) v1
      WHERE ISNULL(rb.miktar, 0) > 0
      ORDER BY s.siparis_no DESC, sk.sira, sr.sira, rb.sira, rb.id
    `;

    return rows.map((r) => ({
      siparisNo: r.siparisNo ?? '',
      modelAd: r.modelAd ?? '',
      sticker1: r.sticker1 ?? '',
      sticker2: r.sticker2 ?? '',
      sticker3: r.sticker3 ?? '',
      sticker4: r.sticker4 ?? '',
      sticker5: r.sticker5 ?? '',
      sticker6: r.sticker6 ?? '',
      sticker7: r.sticker7 ?? '',
      sticker8: r.sticker8 ?? '',
      sticker9: r.sticker9 ?? '',
      sticker10: r.sticker10 ?? '',
      renkBedenAciklama: r.renkBedenAciklama ?? '',
      varyant1Kod: r.varyant1Kod ?? '',
      varyant1Ad: r.varyant1Ad ?? '',
      beden: r.beden ?? '',
      barkod: r.barkod ?? '',
      adet: Number(r.adet) || 0,
    }));
  }
}
