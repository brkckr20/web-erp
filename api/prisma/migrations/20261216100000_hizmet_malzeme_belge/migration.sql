-- İşlem kartına alınan hizmet kartı (Malzeme.tip=6) bağlantısı.
IF COL_LENGTH('islem', 'hizmet_malzeme_id') IS NULL
BEGIN
  ALTER TABLE [dbo].[islem] ADD [hizmet_malzeme_id] INT NULL;
END

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_islem_hizmet_malzeme')
BEGIN
  ALTER TABLE [dbo].[islem]
    ADD CONSTRAINT [FK_islem_hizmet_malzeme] FOREIGN KEY ([hizmet_malzeme_id]) REFERENCES [dbo].[malzeme]([id]) ON DELETE NO ACTION;
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_islem_hizmet_malzeme_id' AND object_id = OBJECT_ID(N'[dbo].[islem]'))
BEGIN
  CREATE NONCLUSTERED INDEX [IX_islem_hizmet_malzeme_id] ON [dbo].[islem]([hizmet_malzeme_id]);
END

-- Üretim işçilik hizmet akışı için fason tipi: İşletme.
IF NOT EXISTS (SELECT 1 FROM [dbo].[fason_tipi] WHERE [ad] = N'İşletme')
BEGIN
  INSERT INTO [dbo].[fason_tipi] ([ad], [kategoriler], [kullanimda], [created_at], [updated_at])
  VALUES (N'İşletme', N'diger', 1, GETDATE(), GETDATE());
END

-- Üretim hareketi ↔ irsaliye/fatura kalemi bağlantısı.
IF OBJECT_ID(N'[dbo].[uretim_hareket_belge]', N'U') IS NULL
BEGIN
  CREATE TABLE [dbo].[uretim_hareket_belge] (
    [id] INT NOT NULL IDENTITY(1,1),
    [uretim_hareket_id] INT NOT NULL,
    [irsaliye_kalem_id] INT NULL,
    [fatura_kalem_id] INT NULL,
    [miktar] INT NOT NULL,
    [created_at] DATETIME2 NOT NULL CONSTRAINT [DF_uretim_hareket_belge_created_at] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [PK_uretim_hareket_belge] PRIMARY KEY CLUSTERED ([id])
  );
END

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_uretim_hareket_belge_hareket')
BEGIN
  ALTER TABLE [dbo].[uretim_hareket_belge]
    ADD CONSTRAINT [FK_uretim_hareket_belge_hareket] FOREIGN KEY ([uretim_hareket_id]) REFERENCES [dbo].[uretim_hareket]([id]) ON DELETE NO ACTION;
END

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_uretim_hareket_belge_irsaliye_kalem')
BEGIN
  ALTER TABLE [dbo].[uretim_hareket_belge]
    ADD CONSTRAINT [FK_uretim_hareket_belge_irsaliye_kalem] FOREIGN KEY ([irsaliye_kalem_id]) REFERENCES [dbo].[irsaliye_kalem]([id]) ON DELETE NO ACTION;
END

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_uretim_hareket_belge_fatura_kalem')
BEGIN
  ALTER TABLE [dbo].[uretim_hareket_belge]
    ADD CONSTRAINT [FK_uretim_hareket_belge_fatura_kalem] FOREIGN KEY ([fatura_kalem_id]) REFERENCES [dbo].[fatura_kalem]([id]) ON DELETE NO ACTION;
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_uretim_hareket_belge_hareket' AND object_id = OBJECT_ID(N'[dbo].[uretim_hareket_belge]'))
BEGIN
  CREATE NONCLUSTERED INDEX [IX_uretim_hareket_belge_hareket] ON [dbo].[uretim_hareket_belge]([uretim_hareket_id]);
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_uretim_hareket_belge_irsaliye_kalem' AND object_id = OBJECT_ID(N'[dbo].[uretim_hareket_belge]'))
BEGIN
  CREATE NONCLUSTERED INDEX [IX_uretim_hareket_belge_irsaliye_kalem] ON [dbo].[uretim_hareket_belge]([irsaliye_kalem_id]);
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_uretim_hareket_belge_fatura_kalem' AND object_id = OBJECT_ID(N'[dbo].[uretim_hareket_belge]'))
BEGIN
  CREATE NONCLUSTERED INDEX [IX_uretim_hareket_belge_fatura_kalem] ON [dbo].[uretim_hareket_belge]([fatura_kalem_id]);
END
