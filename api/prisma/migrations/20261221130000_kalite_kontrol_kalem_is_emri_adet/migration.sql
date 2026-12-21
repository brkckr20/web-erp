-- Kalite kontrol kalemine iş emri adet miktarı: iş emri miktarı adet bazlıysa KK fişinde görünsün.
IF COL_LENGTH(N'[dbo].[kalite_kontrol_kalem]', N'is_emri_adet') IS NULL
BEGIN
  ALTER TABLE [dbo].[kalite_kontrol_kalem] ADD [is_emri_adet] DECIMAL(18,4) NULL;
END
