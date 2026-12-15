-- İşlem ve prosesler tek kod serisini paylaşır.
-- Genel (tip=1) kodlar 01-06 olarak kalır; proses (tip=2) kodları 07-13'e taşınır.
UPDATE [dbo].[islem]
SET [kod] = N'__TMP__' + [kod]
WHERE [tip] = 2;

UPDATE [dbo].[islem]
SET [kod] = CASE [kod]
  WHEN N'__TMP__01' THEN N'07' -- Turbang
  WHEN N'__TMP__02' THEN N'08' -- Egalize
  WHEN N'__TMP__03' THEN N'09' -- Enzim
  WHEN N'__TMP__04' THEN N'10' -- Silikon
  WHEN N'__TMP__06' THEN N'11' -- Hidrofil
  WHEN N'__TMP__07' THEN N'12' -- Tkr & Sly
  WHEN N'__TMP__08' THEN N'13' -- Hav Yönü
  ELSE [kod]
END
WHERE [tip] = 2
  AND [kod] IN (N'__TMP__01', N'__TMP__02', N'__TMP__03', N'__TMP__04', N'__TMP__06', N'__TMP__07', N'__TMP__08');

-- Rota operasyonlarındaki proses kodu referanslarını yeni kodlara güncelle.
UPDATE [dbo].[rota_operasyon]
SET [operasyon_kodu] = CASE [operasyon_adi]
  WHEN N'Turbang' THEN N'07'
  WHEN N'Egalize' THEN N'08'
  WHEN N'Enzim' THEN N'09'
  WHEN N'Silikon' THEN N'10'
  WHEN N'Hidrofil' THEN N'11'
  WHEN N'Tkr & Sly' THEN N'12'
  WHEN N'Hav Yönü' THEN N'13'
  ELSE [operasyon_kodu]
END
WHERE ([operasyon_adi] = N'Turbang' AND [operasyon_kodu] = N'01')
   OR ([operasyon_adi] = N'Egalize' AND [operasyon_kodu] = N'02')
   OR ([operasyon_adi] = N'Enzim' AND [operasyon_kodu] = N'03')
   OR ([operasyon_adi] = N'Silikon' AND [operasyon_kodu] = N'04')
   OR ([operasyon_adi] = N'Hidrofil' AND [operasyon_kodu] = N'06')
   OR ([operasyon_adi] = N'Tkr & Sly' AND [operasyon_kodu] = N'07')
   OR ([operasyon_adi] = N'Hav Yönü' AND [operasyon_kodu] = N'08');

-- Üretim hareketlerindeki proses kodu referanslarını yeni kodlara güncelle.
UPDATE [dbo].[uretim_hareket]
SET [islem_kod] = CASE [islem_ad]
  WHEN N'Turbang' THEN N'07'
  WHEN N'Egalize' THEN N'08'
  WHEN N'Enzim' THEN N'09'
  WHEN N'Silikon' THEN N'10'
  WHEN N'Hidrofil' THEN N'11'
  WHEN N'Tkr & Sly' THEN N'12'
  WHEN N'Hav Yönü' THEN N'13'
  ELSE [islem_kod]
END
WHERE ([islem_ad] = N'Turbang' AND [islem_kod] = N'01')
   OR ([islem_ad] = N'Egalize' AND [islem_kod] = N'02')
   OR ([islem_ad] = N'Enzim' AND [islem_kod] = N'03')
   OR ([islem_ad] = N'Silikon' AND [islem_kod] = N'04')
   OR ([islem_ad] = N'Hidrofil' AND [islem_kod] = N'06')
   OR ([islem_ad] = N'Tkr & Sly' AND [islem_kod] = N'07')
   OR ([islem_ad] = N'Hav Yönü' AND [islem_kod] = N'08');

-- (kod, tip) benzersizliğini kaldır, kodu tek başına benzersiz yap.
IF EXISTS (SELECT 1 FROM sys.key_constraints WHERE [name] = N'islem_kod_tip_key' AND [parent_object_id] = OBJECT_ID(N'[dbo].[islem]'))
BEGIN
  ALTER TABLE [dbo].[islem] DROP CONSTRAINT [islem_kod_tip_key];
END

IF NOT EXISTS (SELECT 1 FROM sys.key_constraints WHERE [name] = N'islem_kod_key' AND [parent_object_id] = OBJECT_ID(N'[dbo].[islem]'))
BEGIN
  ALTER TABLE [dbo].[islem] ADD CONSTRAINT [islem_kod_key] UNIQUE ([kod]);
END
