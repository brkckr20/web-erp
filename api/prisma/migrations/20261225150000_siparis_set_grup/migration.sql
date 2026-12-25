-- Sipariş set grupları (set grubu başlığı + renk satırında grup kodu/içi miktar)
CREATE TABLE [dbo].[siparis_set_grup] (
    [id] INT IDENTITY(1,1) NOT NULL,
    [siparis_id] INT NOT NULL,
    [kod] VARCHAR(20) NOT NULL,
    [doviz_cinsi] VARCHAR(10) NULL,
    [doviz_fiyati] DECIMAL(18,4) NULL,
    [doviz_kuru] DECIMAL(18,6) NULL,
    [fiyat] DECIMAL(18,4) NULL,
    [tutar] DECIMAL(18,2) NULL,
    [sira] INT NOT NULL CONSTRAINT [siparis_set_grup_sira_df] DEFAULT 0,
    [created_at] DATETIME2 NOT NULL CONSTRAINT [siparis_set_grup_created_at_df] DEFAULT CURRENT_TIMESTAMP,
    [updated_at] DATETIME2 NOT NULL,
    CONSTRAINT [siparis_set_grup_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [siparis_set_grup_siparis_id_fkey] FOREIGN KEY ([siparis_id]) REFERENCES [dbo].[siparis]([id]) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE NONCLUSTERED INDEX [siparis_set_grup_siparis_id_kod_key] ON [dbo].[siparis_set_grup]([siparis_id], [kod]);
CREATE NONCLUSTERED INDEX [siparis_set_grup_siparis_id_idx] ON [dbo].[siparis_set_grup]([siparis_id]);

ALTER TABLE [dbo].[siparis_renk] ADD [set_grup_kodu] VARCHAR(20) NULL;
ALTER TABLE [dbo].[siparis_renk] ADD [set_ici_miktar] DECIMAL(18,4) NOT NULL CONSTRAINT [siparis_renk_set_ici_miktar_df] DEFAULT 1;
