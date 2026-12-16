-- e-İrsaliye tasarımlarına fiş tipi / fiş alt tipi (fason tipi) kapsamı.
-- Boş irsaliye_tipi = tüm fiş tipleri, boş fason_tipi_id = tüm alt tipler.
IF COL_LENGTH('kullanici_tasarim', 'irsaliye_tipi') IS NULL
BEGIN
  ALTER TABLE [dbo].[kullanici_tasarim] ADD [irsaliye_tipi] VARCHAR(10) NULL;
END

IF COL_LENGTH('kullanici_tasarim', 'fason_tipi_id') IS NULL
BEGIN
  ALTER TABLE [dbo].[kullanici_tasarim] ADD [fason_tipi_id] INT NULL;
END

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_kullanici_tasarim_fason_tipi')
BEGIN
  ALTER TABLE [dbo].[kullanici_tasarim]
    ADD CONSTRAINT [FK_kullanici_tasarim_fason_tipi] FOREIGN KEY ([fason_tipi_id])
      REFERENCES [dbo].[fason_tipi]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_kullanici_tasarim_kullanici_tip' AND object_id = OBJECT_ID(N'[dbo].[kullanici_tasarim]'))
BEGIN
  CREATE NONCLUSTERED INDEX [IX_kullanici_tasarim_kullanici_tip] ON [dbo].[kullanici_tasarim]([kullanici_id], [irsaliye_tipi]);
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_kullanici_tasarim_fason_tipi_id' AND object_id = OBJECT_ID(N'[dbo].[kullanici_tasarim]'))
BEGIN
  CREATE NONCLUSTERED INDEX [IX_kullanici_tasarim_fason_tipi_id] ON [dbo].[kullanici_tasarim]([fason_tipi_id]);
END
