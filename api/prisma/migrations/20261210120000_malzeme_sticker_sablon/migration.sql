BEGIN TRY
  BEGIN TRAN;

  IF OBJECT_ID(N'[dbo].[malzeme_sticker_sablon]', N'U') IS NULL
  BEGIN
    CREATE TABLE [dbo].[malzeme_sticker_sablon] (
      [id] INT NOT NULL IDENTITY(1,1),
      [malzeme_id] INT NOT NULL,
      [beden_id] INT NOT NULL,
      [sira] INT NOT NULL,
      [deger] NVARCHAR(200) NULL,
      [created_at] DATETIME2 NOT NULL CONSTRAINT [DF_malzeme_sticker_sablon_created_at] DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT [PK_malzeme_sticker_sablon] PRIMARY KEY CLUSTERED ([id]),
      CONSTRAINT [UQ_malzeme_sticker_sablon_malzeme_beden_sira] UNIQUE ([malzeme_id], [beden_id], [sira]),
      CONSTRAINT [FK_malzeme_sticker_sablon_malzeme] FOREIGN KEY ([malzeme_id]) REFERENCES [dbo].[malzeme]([id]) ON DELETE CASCADE,
      CONSTRAINT [FK_malzeme_sticker_sablon_beden] FOREIGN KEY ([beden_id]) REFERENCES [dbo].[beden]([id])
    );

    CREATE NONCLUSTERED INDEX [IX_malzeme_sticker_sablon_malzeme_id]
      ON [dbo].[malzeme_sticker_sablon]([malzeme_id]);
  END

  COMMIT TRAN;
END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0 ROLLBACK TRAN;
  THROW;
END CATCH;
