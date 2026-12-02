-- POS ödeme şekilleri tanımı
CREATE TABLE [dbo].[odeme_sekli] (
  [id] INT IDENTITY(1,1) NOT NULL,
  [kod] NVARCHAR(50) NOT NULL,
  [ad] NVARCHAR(200) NOT NULL,
  [erisim_kodu] NVARCHAR(50) NULL,
  [ozel_kod] NVARCHAR(50) NULL,
  [hesap_kodu] NVARCHAR(50) NULL,
  [kasa_tipi] BIT NOT NULL DEFAULT 0,
  [sira] INT NOT NULL DEFAULT 0,
  [kullanimda] BIT NOT NULL DEFAULT 1,
  [aciklama] NVARCHAR(500) NULL,
  [created_at] DATETIME2(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  [updated_at] DATETIME2(3) NOT NULL,
  CONSTRAINT [odeme_sekli_pkey] PRIMARY KEY ([id]),
  CONSTRAINT [odeme_sekli_kod_key] UNIQUE ([kod])
);
CREATE INDEX [odeme_sekli_kod_idx] ON [dbo].[odeme_sekli]([kod]);
CREATE INDEX [odeme_sekli_created_at_idx] ON [dbo].[odeme_sekli]([created_at]);
