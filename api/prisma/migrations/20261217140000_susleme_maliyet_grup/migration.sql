-- Süsleme kartına maliyet grubu (işçilik/maliyet raporları için).
IF COL_LENGTH('susleme', 'maliyet_grup_kodu') IS NULL
BEGIN
  ALTER TABLE [dbo].[susleme] ADD [maliyet_grup_kodu] NVARCHAR(50) NULL;
END
ELSE
BEGIN
  ALTER TABLE [dbo].[susleme] ALTER COLUMN [maliyet_grup_kodu] NVARCHAR(50) NULL;
END

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'susleme_maliyet_grup_kodu_fkey')
BEGIN
  ALTER TABLE [dbo].[susleme]
    ADD CONSTRAINT [susleme_maliyet_grup_kodu_fkey] FOREIGN KEY ([maliyet_grup_kodu])
      REFERENCES [dbo].[maliyet_grup]([kod]) ON DELETE SET NULL ON UPDATE NO ACTION;
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'susleme_maliyet_grup_kodu_idx' AND object_id = OBJECT_ID(N'[dbo].[susleme]'))
BEGIN
  CREATE NONCLUSTERED INDEX [susleme_maliyet_grup_kodu_idx] ON [dbo].[susleme]([maliyet_grup_kodu]);
END
