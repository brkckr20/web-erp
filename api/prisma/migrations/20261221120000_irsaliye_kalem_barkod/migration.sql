-- 134-Fasona Çıkış: çoklu ham barkod/top detayları tek satırın altında tutulur.
IF OBJECT_ID(N'[dbo].[irsaliye_kalem_barkod]', N'U') IS NULL
BEGIN
  CREATE TABLE [dbo].[irsaliye_kalem_barkod] (
      [id] INT NOT NULL IDENTITY(1,1),
      [irsaliye_kalem_id] INT NOT NULL,
      [sira] INT NULL,
      [barkod] VARCHAR(100) NULL,
      [parti_no] VARCHAR(100) NULL,
      [top_no] INT NULL,
      [kg] DECIMAL(18,4) NULL,
      [mt] DECIMAL(18,4) NULL,
      [adet] DECIMAL(18,4) NULL,
      [miktar] DECIMAL(18,4) NULL,
      [birim] VARCHAR(20) NULL,
      [created_at] DATETIME2 NOT NULL CONSTRAINT [irsaliye_kalem_barkod_created_at_df] DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT [irsaliye_kalem_barkod_pkey] PRIMARY KEY ([id]),
      CONSTRAINT [irsaliye_kalem_barkod_irsaliye_kalem_id_fkey] FOREIGN KEY ([irsaliye_kalem_id])
        REFERENCES [dbo].[irsaliye_kalem]([id]) ON DELETE CASCADE ON UPDATE NO ACTION
  );
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'irsaliye_kalem_barkod_irsaliye_kalem_id_idx' AND object_id = OBJECT_ID(N'[dbo].[irsaliye_kalem_barkod]'))
BEGIN
  CREATE NONCLUSTERED INDEX [irsaliye_kalem_barkod_irsaliye_kalem_id_idx] ON [dbo].[irsaliye_kalem_barkod]([irsaliye_kalem_id]);
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'irsaliye_kalem_barkod_barkod_idx' AND object_id = OBJECT_ID(N'[dbo].[irsaliye_kalem_barkod]'))
BEGIN
  CREATE NONCLUSTERED INDEX [irsaliye_kalem_barkod_barkod_idx] ON [dbo].[irsaliye_kalem_barkod]([barkod]);
END
