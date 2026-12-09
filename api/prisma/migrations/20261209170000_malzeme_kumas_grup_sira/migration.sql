-- Model varyant grubu sırası (kullanıcının belirlediği sıra; beden sıralaması ile aynı mantık).
IF COL_LENGTH('malzeme_kumas_grup', 'sira') IS NULL
BEGIN
  ALTER TABLE malzeme_kumas_grup ADD sira INT NULL;
END

EXEC(N'
;WITH sirali AS (
  SELECT mg.id AS id,
         ROW_NUMBER() OVER (PARTITION BY mg.malzeme_id ORDER BY kg.kod ASC, mg.id ASC) AS rn
  FROM malzeme_kumas_grup mg
  INNER JOIN kumas_grup kg ON kg.id = mg.kumas_grup_id
)
UPDATE mg
SET sira = sirali.rn
FROM malzeme_kumas_grup mg
INNER JOIN sirali ON sirali.id = mg.id;
');

EXEC(N'ALTER TABLE malzeme_kumas_grup ALTER COLUMN sira INT NOT NULL;');

IF NOT EXISTS (SELECT 1 FROM sys.default_constraints WHERE name = 'DF_malzeme_kumas_grup_sira')
BEGIN
  ALTER TABLE malzeme_kumas_grup ADD CONSTRAINT DF_malzeme_kumas_grup_sira DEFAULT 0 FOR sira;
END
