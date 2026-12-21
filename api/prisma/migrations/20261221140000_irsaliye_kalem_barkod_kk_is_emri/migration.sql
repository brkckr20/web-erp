-- 10-Üretim fişi: KK'dan elle aktarılan barkodun KK fişi ve iş emri bilgisi.
IF COL_LENGTH(N'[dbo].[irsaliye_kalem_barkod]', N'kk_fis_no') IS NULL
BEGIN
  ALTER TABLE [dbo].[irsaliye_kalem_barkod] ADD [kk_fis_no] VARCHAR(100) NULL;
END

IF COL_LENGTH(N'[dbo].[irsaliye_kalem_barkod]', N'is_emri_no') IS NULL
BEGIN
  ALTER TABLE [dbo].[irsaliye_kalem_barkod] ADD [is_emri_no] VARCHAR(100) NULL;
END
