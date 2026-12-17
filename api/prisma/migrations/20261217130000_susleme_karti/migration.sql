-- Süsleme (nakış/baskı) kartı ve reçete nakış satırı bağlantısı.
IF OBJECT_ID(N'[dbo].[susleme]', N'U') IS NULL
BEGIN
  CREATE TABLE [dbo].[susleme] (
      [id] INT NOT NULL IDENTITY(1,1),
      [kod] NVARCHAR(50) NOT NULL,
      [ad] NVARCHAR(200) NOT NULL,
      [musteri_cari_id] INT NULL,
      [vurus_sayisi_4mm] INT NULL,
      [vurus_sayisi] INT NULL,
      [hedef_vurus_sayisi] INT NULL,
      [birim_fiyat] DECIMAL(18,4) NULL,
      [doviz_cinsi] VARCHAR(10) NULL,
      [kesim_fiyat] DECIMAL(18,4) NULL,
      [aplika_1] NVARCHAR(200) NULL,
      [aplika_2] NVARCHAR(200) NULL,
      [aplika_3] NVARCHAR(200) NULL,
      [aplika_4] NVARCHAR(200) NULL,
      [aplika_5] NVARCHAR(200) NULL,
      [aplika_6] NVARCHAR(200) NULL,
      [aplika_7] NVARCHAR(200) NULL,
      [aplika_8] NVARCHAR(200) NULL,
      [aplika_9] NVARCHAR(200) NULL,
      [aplika_10] NVARCHAR(200) NULL,
      [aciklama] NVARCHAR(1000) NULL,
      [kullanimda] BIT NOT NULL CONSTRAINT [susleme_kullanimda_df] DEFAULT 1,
      [created_at] DATETIME2 NOT NULL CONSTRAINT [susleme_created_at_df] DEFAULT CURRENT_TIMESTAMP,
      [updated_at] DATETIME2 NOT NULL,
      CONSTRAINT [susleme_pkey] PRIMARY KEY ([id]),
      CONSTRAINT [susleme_kod_key] UNIQUE NONCLUSTERED ([kod]),
      CONSTRAINT [susleme_musteri_cari_id_fkey] FOREIGN KEY ([musteri_cari_id])
        REFERENCES [dbo].[cari_hesap]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION
  );
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'susleme_ad_idx' AND object_id = OBJECT_ID(N'[dbo].[susleme]'))
BEGIN
  CREATE NONCLUSTERED INDEX [susleme_ad_idx] ON [dbo].[susleme]([ad]);
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'susleme_musteri_cari_id_idx' AND object_id = OBJECT_ID(N'[dbo].[susleme]'))
BEGIN
  CREATE NONCLUSTERED INDEX [susleme_musteri_cari_id_idx] ON [dbo].[susleme]([musteri_cari_id]);
END

IF COL_LENGTH('recete_kalem', 'susleme_id') IS NULL
BEGIN
  ALTER TABLE [dbo].[recete_kalem] ADD [susleme_id] INT NULL;
END

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'recete_kalem_susleme_id_fkey')
BEGIN
  ALTER TABLE [dbo].[recete_kalem]
    ADD CONSTRAINT [recete_kalem_susleme_id_fkey] FOREIGN KEY ([susleme_id])
      REFERENCES [dbo].[susleme]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'recete_kalem_susleme_id_idx' AND object_id = OBJECT_ID(N'[dbo].[recete_kalem]'))
BEGIN
  CREATE NONCLUSTERED INDEX [recete_kalem_susleme_id_idx] ON [dbo].[recete_kalem]([susleme_id]);
END
