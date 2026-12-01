-- AlterTable
IF COL_LENGTH('dbo.malzeme', 'maliyet_grup_kodu') IS NULL
    ALTER TABLE [dbo].[malzeme] ADD [maliyet_grup_kodu] NVARCHAR(50) NULL;

-- CreateIndex
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_malzeme_maliyet_grup_kodu' AND object_id = OBJECT_ID('dbo.malzeme'))
    EXEC sp_executesql N'CREATE INDEX [IX_malzeme_maliyet_grup_kodu] ON [dbo].[malzeme]([maliyet_grup_kodu])';

-- AddForeignKey
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_malzeme_maliyet_grup_maliyet_grup_kodu')
    EXEC sp_executesql N'ALTER TABLE [dbo].[malzeme] ADD CONSTRAINT [FK_malzeme_maliyet_grup_maliyet_grup_kodu] FOREIGN KEY ([maliyet_grup_kodu]) REFERENCES [dbo].[maliyet_grup]([kod]) ON DELETE SET NULL ON UPDATE NO ACTION';
