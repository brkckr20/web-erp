IF NOT EXISTS (SELECT 1 FROM [dbo].[numarator] WHERE [tip] = 'maliyet')
BEGIN
  INSERT INTO [dbo].[numarator] ([ad], [on_ek], [son_no], [kullanimda], [tip], [grup_kodu], [created_at], [updated_at])
  VALUES (N'Model Maliyet Çalışması', N'', 0, 1, N'maliyet', NULL, SYSUTCDATETIME(), SYSUTCDATETIME());
END
