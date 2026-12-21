-- Kur farkı faturası: dövizli fatura altyapısı + verilen hizmet kartı.
IF OBJECT_ID(N'[dbo].[verilen_hizmet]', N'U') IS NULL
BEGIN
  CREATE TABLE [dbo].[verilen_hizmet] (
    [id] INT IDENTITY(1,1) NOT NULL,
    [kod] VARCHAR(50) NOT NULL,
    [ad] VARCHAR(200) NOT NULL,
    [erisim_kodu] VARCHAR(50) NULL,
    [ozel_kod] VARCHAR(50) NULL,
    [aciklama] VARCHAR(1000) NULL,
    [kullanimda] BIT NOT NULL CONSTRAINT [verilen_hizmet_kullanimda_df] DEFAULT (1),
    [created_at] DATETIME2 NOT NULL CONSTRAINT [verilen_hizmet_created_at_df] DEFAULT (CURRENT_TIMESTAMP),
    [updated_at] DATETIME2 NOT NULL,
    CONSTRAINT [verilen_hizmet_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [verilen_hizmet_kod_key] UNIQUE ([kod])
  );
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'verilen_hizmet_ozel_kod_idx' AND object_id = OBJECT_ID(N'[dbo].[verilen_hizmet]'))
  CREATE INDEX [verilen_hizmet_ozel_kod_idx] ON [dbo].[verilen_hizmet]([ozel_kod]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'verilen_hizmet_created_at_idx' AND object_id = OBJECT_ID(N'[dbo].[verilen_hizmet]'))
  CREATE INDEX [verilen_hizmet_created_at_idx] ON [dbo].[verilen_hizmet]([created_at]);

IF COL_LENGTH(N'[dbo].[fatura]', N'doviz_cinsi') IS NULL
BEGIN
  ALTER TABLE [dbo].[fatura] ADD [doviz_cinsi] VARCHAR(10) NULL;
END

IF COL_LENGTH(N'[dbo].[fatura]', N'doviz_kuru') IS NULL
BEGIN
  ALTER TABLE [dbo].[fatura] ADD [doviz_kuru] DECIMAL(18,6) NULL;
END

IF COL_LENGTH(N'[dbo].[fatura]', N'kur_tarihi') IS NULL
BEGIN
  ALTER TABLE [dbo].[fatura] ADD [kur_tarihi] DATE NULL;
END

IF COL_LENGTH(N'[dbo].[fatura]', N'kaynak_fatura_id') IS NULL
BEGIN
  ALTER TABLE [dbo].[fatura] ADD [kaynak_fatura_id] INT NULL;
END

IF COL_LENGTH(N'[dbo].[fatura]', N'kaynak_matrah_doviz') IS NULL
BEGIN
  ALTER TABLE [dbo].[fatura] ADD [kaynak_matrah_doviz] DECIMAL(18,2) NULL;
END

IF COL_LENGTH(N'[dbo].[fatura]', N'kaynak_kur') IS NULL
BEGIN
  ALTER TABLE [dbo].[fatura] ADD [kaynak_kur] DECIMAL(18,6) NULL;
END

IF COL_LENGTH(N'[dbo].[fatura]', N'yeni_kur') IS NULL
BEGIN
  ALTER TABLE [dbo].[fatura] ADD [yeni_kur] DECIMAL(18,6) NULL;
END

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'fatura_kaynak_fatura_id_fkey' AND parent_object_id = OBJECT_ID(N'[dbo].[fatura]'))
BEGIN
  ALTER TABLE [dbo].[fatura] ADD CONSTRAINT [fatura_kaynak_fatura_id_fkey] FOREIGN KEY ([kaynak_fatura_id]) REFERENCES [dbo].[fatura]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'fatura_kaynak_fatura_id_idx' AND object_id = OBJECT_ID(N'[dbo].[fatura]'))
  CREATE INDEX [fatura_kaynak_fatura_id_idx] ON [dbo].[fatura]([kaynak_fatura_id]);

IF COL_LENGTH(N'[dbo].[fatura_kalem]', N'verilen_hizmet_id') IS NULL
BEGIN
  ALTER TABLE [dbo].[fatura_kalem] ADD [verilen_hizmet_id] INT NULL;
END

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'fatura_kalem_verilen_hizmet_id_fkey' AND parent_object_id = OBJECT_ID(N'[dbo].[fatura_kalem]'))
BEGIN
  ALTER TABLE [dbo].[fatura_kalem] ADD CONSTRAINT [fatura_kalem_verilen_hizmet_id_fkey] FOREIGN KEY ([verilen_hizmet_id]) REFERENCES [dbo].[verilen_hizmet]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;
END
