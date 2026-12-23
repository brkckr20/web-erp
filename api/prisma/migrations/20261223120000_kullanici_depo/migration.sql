-- Kullanıcıya birden fazla depo atanabilir; biri varsayılan seçilebilir.
IF OBJECT_ID(N'[dbo].[kullanici_depo]', N'U') IS NULL
BEGIN
  CREATE TABLE [dbo].[kullanici_depo] (
      [id] INT NOT NULL IDENTITY(1,1),
      [kullanici_id] INT NOT NULL,
      [depo_id] INT NOT NULL,
      [varsayilan] BIT NOT NULL CONSTRAINT [kullanici_depo_varsayilan_df] DEFAULT 0,
      [created_at] DATETIME2 NOT NULL CONSTRAINT [kullanici_depo_created_at_df] DEFAULT CURRENT_TIMESTAMP,
      [updated_at] DATETIME2 NOT NULL CONSTRAINT [kullanici_depo_updated_at_df] DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT [kullanici_depo_pkey] PRIMARY KEY ([id]),
      CONSTRAINT [kullanici_depo_kullanici_id_fkey] FOREIGN KEY ([kullanici_id])
        REFERENCES [dbo].[kullanici]([id]) ON DELETE CASCADE ON UPDATE NO ACTION,
      CONSTRAINT [kullanici_depo_depo_id_fkey] FOREIGN KEY ([depo_id])
        REFERENCES [dbo].[depo]([id]) ON DELETE CASCADE ON UPDATE NO ACTION
  );
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'kullanici_depo_kullanici_id_depo_id_key' AND object_id = OBJECT_ID(N'[dbo].[kullanici_depo]'))
BEGIN
  CREATE UNIQUE NONCLUSTERED INDEX [kullanici_depo_kullanici_id_depo_id_key] ON [dbo].[kullanici_depo]([kullanici_id], [depo_id]);
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'kullanici_depo_depo_id_idx' AND object_id = OBJECT_ID(N'[dbo].[kullanici_depo]'))
BEGIN
  CREATE NONCLUSTERED INDEX [kullanici_depo_depo_id_idx] ON [dbo].[kullanici_depo]([depo_id]);
END
