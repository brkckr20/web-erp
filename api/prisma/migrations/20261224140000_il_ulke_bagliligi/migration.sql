-- Il tablosu ulke tablosuna baglanir: her sehir bir ulkeye baglidir, plaka opsiyoneldir.
-- Yabanci sehirler icin ulke secimiyle serbest id uretilir; TR illeri plaka kodunu korur.

-- Referans tablo: yoksa olustur.
IF OBJECT_ID(N'[dbo].[ulke]', N'U') IS NULL
BEGIN
  CREATE TABLE [dbo].[ulke] (
      [id] INT NOT NULL IDENTITY(1,1),
      [kod] NVARCHAR(10) NOT NULL,
      [ad] NVARCHAR(100) NOT NULL,
      [dili] NVARCHAR(50) NULL,
      [telefon_kodu] NVARCHAR(8) NULL,
      [ab_uyesi] BIT NOT NULL CONSTRAINT [ulke_ab_uyesi_df] DEFAULT 0,
      [kullanimda] BIT NOT NULL CONSTRAINT [ulke_kullanimda_df] DEFAULT 1,
      [created_at] DATETIME2 NOT NULL CONSTRAINT [ulke_created_at_df] DEFAULT CURRENT_TIMESTAMP,
      [updated_at] DATETIME2 NOT NULL,
      CONSTRAINT [ulke_pkey] PRIMARY KEY ([id]),
      CONSTRAINT [ulke_kod_key] UNIQUE NONCLUSTERED ([kod]),
      CONSTRAINT [ulke_ad_key] UNIQUE NONCLUSTERED ([ad])
  );
END

-- Türkiye kaydi (yoksa eklenir).
IF NOT EXISTS (SELECT 1 FROM [dbo].[ulke] WHERE [kod] = N'TR')
BEGIN
  INSERT INTO [dbo].[ulke] ([kod], [ad], [dili], [telefon_kodu], [ab_uyesi], [kullanimda], [created_at], [updated_at])
  VALUES (N'TR', N'Türkiye', N'Türkçe', N'+90', 0, 1, SYSUTCDATETIME(), SYSUTCDATETIME());
END

-- plaka + ulke_id kolonlari (zaten varsa yoksay).
BEGIN TRY
  EXEC(N'ALTER TABLE [dbo].[il] ADD [plaka] INT NULL');
END TRY
BEGIN CATCH END CATCH;

BEGIN TRY
  EXEC(N'ALTER TABLE [dbo].[il] ADD [ulke_id] INT NULL');
END TRY
BEGIN CATCH END CATCH;

-- Mevcut 81 il: plaka = id (1-81 araligi), ulke = Türkiye.
-- Dynamic SQL: kolonlar calisma aninda eklendigi icin derleme aninda bilinmez.
EXEC(N'UPDATE [dbo].[il] SET [plaka] = [id] WHERE [plaka] IS NULL AND [id] BETWEEN 1 AND 81');
EXEC(N'UPDATE [dbo].[il] SET [ulke_id] = (SELECT TOP 1 [id] FROM [dbo].[ulke] WHERE [kod] = N''TR'') WHERE [ulke_id] IS NULL');
EXEC(N'ALTER TABLE [dbo].[il] ALTER COLUMN [ulke_id] INT NOT NULL');

-- FK: ulke_id -> ulke.id
BEGIN TRY
  EXEC(N'ALTER TABLE [dbo].[il] ADD CONSTRAINT [il_ulke_id_fkey] FOREIGN KEY ([ulke_id]) REFERENCES [dbo].[ulke]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION');
END TRY
BEGIN CATCH END CATCH;

-- Eski global unique constraint'i kaldir, yerine ulke+ad unique'i koy.
IF EXISTS (SELECT 1 FROM sys.key_constraints WHERE name = N'il_ad_key')
BEGIN
  ALTER TABLE [dbo].[il] DROP CONSTRAINT [il_ad_key];
END

IF NOT EXISTS (SELECT 1 FROM sys.key_constraints WHERE name = N'il_ulke_id_ad_key')
BEGIN
  EXEC(N'ALTER TABLE [dbo].[il] ADD CONSTRAINT [il_ulke_id_ad_key] UNIQUE NONCLUSTERED ([ulke_id],[ad])');
END

-- Plaka opsiyonel: filtered unique index (NULL degerler coklu olabilir).
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'il_plaka_key' AND object_id = OBJECT_ID(N'[dbo].[il]'))
BEGIN
  EXEC(N'CREATE UNIQUE NONCLUSTERED INDEX [il_plaka_key] ON [dbo].[il]([plaka]) WHERE [plaka] IS NOT NULL');
END
