-- e-Fatura / e-Arşiv simülasyonu: fatura belge bilgileri ve işlem geçmişi.
IF COL_LENGTH(N'[dbo].[fatura]', N'e_fatura_durum') IS NULL
BEGIN
  ALTER TABLE [dbo].[fatura] ADD
    [e_fatura_durum] VARCHAR(30) NULL,
    [ettn_no] VARCHAR(50) NULL,
    [e_fatura_no] VARCHAR(50) NULL,
    [e_fatura_turu] VARCHAR(30) NULL,
    [xslt_dosya_adi] VARCHAR(200) NULL,
    [e_fatura_xml] NVARCHAR(MAX) NULL;
END

IF OBJECT_ID(N'[dbo].[e_fatura_log]', N'U') IS NULL
BEGIN
  CREATE TABLE [dbo].[e_fatura_log] (
      [id] INT NOT NULL IDENTITY(1,1),
      [fatura_id] INT NOT NULL,
      [islem] VARCHAR(30) NOT NULL,
      [durum] VARCHAR(30) NULL,
      [ettn_no] VARCHAR(50) NULL,
      [e_fatura_no] VARCHAR(50) NULL,
      [mesaj] NVARCHAR(1000) NULL,
      [kullanici_id] INT NULL,
      [kullanici_ad] NVARCHAR(200) NULL,
      [created_at] DATETIME2 NOT NULL CONSTRAINT [e_fatura_log_created_at_df] DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT [e_fatura_log_pkey] PRIMARY KEY CLUSTERED ([id]),
      CONSTRAINT [e_fatura_log_fatura_id_fkey] FOREIGN KEY ([fatura_id])
        REFERENCES [dbo].[fatura]([id]) ON DELETE CASCADE ON UPDATE NO ACTION
  );
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'e_fatura_log_fatura_id_idx' AND object_id = OBJECT_ID(N'[dbo].[e_fatura_log]'))
BEGIN
  CREATE NONCLUSTERED INDEX [e_fatura_log_fatura_id_idx] ON [dbo].[e_fatura_log]([fatura_id]);
END
