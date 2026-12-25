-- Dövizli belgelerde tutarlar TL bazlı: satir_tutari her zaman TL, doviz_tutari döviz cinsi tutar.
IF COL_LENGTH(N'[dbo].[irsaliye]', N'doviz_cinsi') IS NULL
BEGIN
  ALTER TABLE [dbo].[irsaliye] ADD [doviz_cinsi] VARCHAR(10) NULL;
END

IF COL_LENGTH(N'[dbo].[irsaliye]', N'doviz_kuru') IS NULL
BEGIN
  ALTER TABLE [dbo].[irsaliye] ADD [doviz_kuru] DECIMAL(18,6) NULL;
END

IF COL_LENGTH(N'[dbo].[fatura_kalem]', N'doviz_tutari') IS NULL
BEGIN
  ALTER TABLE [dbo].[fatura_kalem] ADD [doviz_tutari] DECIMAL(18,2) NULL;
END

IF COL_LENGTH(N'[dbo].[irsaliye_kalem]', N'doviz_tutari') IS NULL
BEGIN
  ALTER TABLE [dbo].[irsaliye_kalem] ADD [doviz_tutari] DECIMAL(18,2) NULL;
END

-- Yeni kolonlara aynı batch içinde referans verilebilmesi için güncellemeler dinamik SQL ile
-- çalıştırılır (SQL Server batch'i çalıştırmadan önce derler).
-- İrsaliye döviz başlığı, bağlı faturadan devralınır (otomatik oluşan irsaliyeler).
EXEC(N'
UPDATE i
SET i.doviz_cinsi = f.doviz_cinsi,
    i.doviz_kuru = f.doviz_kuru
FROM [dbo].[irsaliye] i
JOIN [dbo].[fatura] f ON f.id = i.fatura_id
WHERE i.doviz_kuru IS NULL
  AND f.doviz_kuru IS NOT NULL;
');

-- Mevcut dövizli fatura kalemleri: eski satir_tutari döviz cinsindendi → doviz_tutari'na taşınır,
-- satir_tutari TL'ye çevrilir (idempotent: yalnız doviz_tutari boş satırlar).
EXEC(N'
UPDATE fk
SET fk.doviz_tutari = fk.satir_tutari,
    fk.satir_tutari = ROUND(fk.satir_tutari * f.doviz_kuru, 2)
FROM [dbo].[fatura_kalem] fk
JOIN [dbo].[fatura] f ON f.id = fk.fatura_id
WHERE fk.doviz_tutari IS NULL
  AND fk.satir_tutari IS NOT NULL
  AND UPPER(LTRIM(RTRIM(ISNULL(fk.doviz, '''')))) NOT IN (''TL'', ''TRY'', '''')
  AND f.doviz_kuru IS NOT NULL
  AND f.doviz_kuru > 0;
');

EXEC(N'
UPDATE ik
SET ik.doviz_tutari = ik.satir_tutari,
    ik.satir_tutari = ROUND(ik.satir_tutari * i.doviz_kuru, 2)
FROM [dbo].[irsaliye_kalem] ik
JOIN [dbo].[irsaliye] i ON i.id = ik.irsaliye_id
WHERE ik.doviz_tutari IS NULL
  AND ik.satir_tutari IS NOT NULL
  AND UPPER(LTRIM(RTRIM(ISNULL(ik.doviz, '''')))) NOT IN (''TL'', ''TRY'', '''')
  AND i.doviz_kuru IS NOT NULL
  AND i.doviz_kuru > 0;
');

-- TL satırlarda döviz tutarı = TL tutar.
EXEC(N'UPDATE [dbo].[fatura_kalem] SET [doviz_tutari] = [satir_tutari] WHERE [doviz_tutari] IS NULL;');
EXEC(N'UPDATE [dbo].[irsaliye_kalem] SET [doviz_tutari] = [satir_tutari] WHERE [doviz_tutari] IS NULL;');
