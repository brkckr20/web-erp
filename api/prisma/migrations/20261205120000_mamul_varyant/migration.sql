-- Mamül varyantı artık ayrı malzeme kaydı değil: fiyat + barkod mamul_varyant tablosunda yaşıyor.

CREATE TABLE mamul_varyant (
  id INT IDENTITY(1,1) NOT NULL,
  mamul_id INT NOT NULL,
  renk_id INT NOT NULL,
  beden_id INT NOT NULL,
  fiyat DECIMAL(18,4) NULL,
  barkod VARCHAR(50) NULL,
  created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
  updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT pk_mamul_varyant PRIMARY KEY (id),
  CONSTRAINT uq_mamul_varyant_kombinasyon UNIQUE (mamul_id, renk_id, beden_id),
  CONSTRAINT fk_mamul_varyant_malzeme FOREIGN KEY (mamul_id) REFERENCES malzeme(id) ON DELETE CASCADE,
  CONSTRAINT fk_mamul_varyant_renk FOREIGN KEY (renk_id) REFERENCES renk(id),
  CONSTRAINT fk_mamul_varyant_beden FOREIGN KEY (beden_id) REFERENCES beden(id)
);

CREATE UNIQUE INDEX ix_mamul_varyant_barkod ON mamul_varyant (barkod) WHERE barkod IS NOT NULL;

-- Mevcut varyant malzeme kayıtlarını (fiyat + barkod) yeni tabloya taşı.
INSERT INTO mamul_varyant (mamul_id, renk_id, beden_id, fiyat, barkod)
SELECT p.id, r.id, b.id, f.fiyat, v.barkod
FROM malzeme v
JOIN malzeme p ON p.kod = v.ozel_kod AND p.tip = 7
CROSS APPLY (SELECT TOP 1 id FROM renk WHERE ad = v.renk ORDER BY kod) r
CROSS APPLY (SELECT TOP 1 id FROM beden WHERE kod = v.ebat ORDER BY sira) b
OUTER APPLY (
  SELECT TOP 1 fiyat FROM malzeme_fiyat
  WHERE malzeme_id = v.id AND kullanimda = 1 AND fiyat IS NOT NULL
  ORDER BY tarih DESC, id DESC
) f
WHERE v.tip = 1 AND v.ozel_kod IS NOT NULL;

-- Eski varyant malzeme kayıtlarını temizle; bir belgeye dokunanlar kalır ve pasife alınır.
DECLARE @aile TABLE (id INT PRIMARY KEY);
INSERT INTO @aile (id)
SELECT v.id
FROM malzeme v
INNER JOIN malzeme p ON p.kod = v.ozel_kod AND p.tip = 7
WHERE v.tip = 1;

DECLARE @kullanilan TABLE (id INT PRIMARY KEY);
INSERT INTO @kullanilan (id)
SELECT DISTINCT malzeme_id FROM (
  SELECT malzeme_id FROM irsaliye_kalem WHERE malzeme_id IS NOT NULL
  UNION SELECT malzeme_id FROM siparis_kalem WHERE malzeme_id IS NOT NULL
  UNION SELECT malzeme_id FROM fatura_kalem WHERE malzeme_id IS NOT NULL
  UNION SELECT malzeme_id FROM is_emri_kalem WHERE malzeme_id IS NOT NULL
  UNION SELECT malzeme_id FROM kalite_kontrol_kalem WHERE malzeme_id IS NOT NULL
  UNION SELECT malzeme_id FROM recete_kalem WHERE malzeme_id IS NOT NULL
  UNION SELECT malzeme_id FROM model_recete WHERE malzeme_id IS NOT NULL
  UNION SELECT malzeme_id FROM model_maliyet_ham_madde WHERE malzeme_id IS NOT NULL
  UNION SELECT malzeme_id FROM stok_tahsis WHERE malzeme_id IS NOT NULL
  UNION SELECT malzeme_id FROM tedarik_ihtiyac WHERE malzeme_id IS NOT NULL
) k
WHERE malzeme_id IN (SELECT id FROM @aile);

DELETE FROM malzeme_beden WHERE malzeme_id IN (SELECT id FROM @aile WHERE id NOT IN (SELECT id FROM @kullanilan));
DELETE FROM malzeme_ek WHERE malzeme_id IN (SELECT id FROM @aile WHERE id NOT IN (SELECT id FROM @kullanilan));
DELETE FROM malzeme_fiyat WHERE malzeme_id IN (SELECT id FROM @aile WHERE id NOT IN (SELECT id FROM @kullanilan));
DELETE FROM malzeme_kumas_grup WHERE malzeme_id IN (SELECT id FROM @aile WHERE id NOT IN (SELECT id FROM @kullanilan));
DELETE FROM malzeme WHERE id IN (SELECT id FROM @aile WHERE id NOT IN (SELECT id FROM @kullanilan));

UPDATE malzeme SET kullanimda = 0 WHERE id IN (SELECT id FROM @kullanilan);
