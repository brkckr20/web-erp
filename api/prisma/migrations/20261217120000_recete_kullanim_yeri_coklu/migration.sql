-- Model reçetesi "Kullanım Yeri" tek metinden çoklu seçime geçti.
-- Eski kullanim_yeri değerleri yeni tabloya taşınır ve kolon kaldırılır.
IF OBJECT_ID(N'[dbo].[recete_kalem_kullanim_yeri]', N'U') IS NULL
BEGIN
  CREATE TABLE [dbo].[recete_kalem_kullanim_yeri] (
      [id] INT NOT NULL IDENTITY(1,1),
      [kalem_id] INT NOT NULL,
      [islem_kod] NVARCHAR(50) NOT NULL,
      CONSTRAINT [recete_kalem_kullanim_yeri_pkey] PRIMARY KEY ([id]),
      CONSTRAINT [recete_kalem_kullanim_yeri_kalem_id_fkey] FOREIGN KEY ([kalem_id])
        REFERENCES [dbo].[recete_kalem]([id]) ON DELETE CASCADE ON UPDATE NO ACTION
  );
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'recete_kalem_kullanim_yeri_kalem_id_idx' AND object_id = OBJECT_ID(N'[dbo].[recete_kalem_kullanim_yeri]'))
BEGIN
  CREATE NONCLUSTERED INDEX [recete_kalem_kullanim_yeri_kalem_id_idx] ON [dbo].[recete_kalem_kullanim_yeri]([kalem_id]);
END

IF COL_LENGTH('recete_kalem', 'kullanim_yeri') IS NOT NULL
BEGIN
  INSERT INTO [dbo].[recete_kalem_kullanim_yeri] ([kalem_id], [islem_kod])
  SELECT [rk].[id], LTRIM(RTRIM([rk].[kullanim_yeri]))
  FROM [dbo].[recete_kalem] AS [rk]
  WHERE [rk].[kullanim_yeri] IS NOT NULL
    AND LTRIM(RTRIM([rk].[kullanim_yeri])) <> ''
    AND NOT EXISTS (
      SELECT 1 FROM [dbo].[recete_kalem_kullanim_yeri] AS [ky]
      WHERE [ky].[kalem_id] = [rk].[id]
        AND [ky].[islem_kod] = LTRIM(RTRIM([rk].[kullanim_yeri]))
    );

  ALTER TABLE [dbo].[recete_kalem] DROP COLUMN [kullanim_yeri];
END
