-- KullaniciTasarim belge türü ayrımı: e-İrsaliye ve e-Fatura tasarımları aynı kullanıcıda tutulur.
IF COL_LENGTH(N'[dbo].[kullanici_tasarim]', N'belge_turu') IS NULL
BEGIN
  ALTER TABLE [dbo].[kullanici_tasarim] ADD [belge_turu] VARCHAR(20) NOT NULL
    CONSTRAINT [kullanici_tasarim_belge_turu_df] DEFAULT 'E_IRSALIYE';
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'kullanici_tasarim_kullanici_id_belge_turu_idx' AND object_id = OBJECT_ID(N'[dbo].[kullanici_tasarim]'))
BEGIN
  CREATE NONCLUSTERED INDEX [kullanici_tasarim_kullanici_id_belge_turu_idx]
    ON [dbo].[kullanici_tasarim]([kullanici_id], [belge_turu]);
END
