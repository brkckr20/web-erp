-- Set tanımları ve sipariş setleri (set sipariş)
CREATE TABLE [dbo].[set_tanim] (
    [id] INT IDENTITY(1,1) NOT NULL,
    [kod] VARCHAR(50) NOT NULL,
    [ad] VARCHAR(200) NOT NULL,
    [aciklama] NVARCHAR(1000) NULL,
    [aktif] BIT NOT NULL CONSTRAINT [set_tanim_aktif_df] DEFAULT 1,
    [created_at] DATETIME2 NOT NULL CONSTRAINT [set_tanim_created_at_df] DEFAULT CURRENT_TIMESTAMP,
    [updated_at] DATETIME2 NOT NULL,
    CONSTRAINT [set_tanim_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [set_tanim_kod_key] UNIQUE NONCLUSTERED ([kod])
);

CREATE NONCLUSTERED INDEX [set_tanim_aktif_idx] ON [dbo].[set_tanim]([aktif]);

CREATE TABLE [dbo].[set_kalem] (
    [id] INT IDENTITY(1,1) NOT NULL,
    [set_id] INT NOT NULL,
    [malzeme_id] INT NOT NULL,
    [miktar] DECIMAL(18,4) NOT NULL CONSTRAINT [set_kalem_miktar_df] DEFAULT 1,
    [aciklama] NVARCHAR(1000) NULL,
    [sira] INT NOT NULL CONSTRAINT [set_kalem_sira_df] DEFAULT 0,
    [created_at] DATETIME2 NOT NULL CONSTRAINT [set_kalem_created_at_df] DEFAULT CURRENT_TIMESTAMP,
    [updated_at] DATETIME2 NOT NULL,
    CONSTRAINT [set_kalem_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [set_kalem_set_id_fkey] FOREIGN KEY ([set_id]) REFERENCES [dbo].[set_tanim]([id]) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT [set_kalem_malzeme_id_fkey] FOREIGN KEY ([malzeme_id]) REFERENCES [dbo].[malzeme]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE NONCLUSTERED INDEX [set_kalem_set_id_idx] ON [dbo].[set_kalem]([set_id]);
CREATE NONCLUSTERED INDEX [set_kalem_malzeme_id_idx] ON [dbo].[set_kalem]([malzeme_id]);

CREATE TABLE [dbo].[siparis_set] (
    [id] INT IDENTITY(1,1) NOT NULL,
    [siparis_id] INT NOT NULL,
    [set_id] INT NOT NULL,
    [adet] DECIMAL(18,4) NOT NULL CONSTRAINT [siparis_set_adet_df] DEFAULT 1,
    [aciklama] NVARCHAR(1000) NULL,
    [doviz_cinsi] VARCHAR(10) NULL,
    [doviz_fiyati] DECIMAL(18,4) NULL,
    [doviz_kuru] DECIMAL(18,6) NULL,
    [fiyat] DECIMAL(18,4) NULL,
    [tutar] DECIMAL(18,2) NULL,
    [sira] INT NOT NULL CONSTRAINT [siparis_set_sira_df] DEFAULT 0,
    [created_at] DATETIME2 NOT NULL CONSTRAINT [siparis_set_created_at_df] DEFAULT CURRENT_TIMESTAMP,
    [updated_at] DATETIME2 NOT NULL,
    CONSTRAINT [siparis_set_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [siparis_set_siparis_id_fkey] FOREIGN KEY ([siparis_id]) REFERENCES [dbo].[siparis]([id]) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT [siparis_set_set_id_fkey] FOREIGN KEY ([set_id]) REFERENCES [dbo].[set_tanim]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE NONCLUSTERED INDEX [siparis_set_siparis_id_idx] ON [dbo].[siparis_set]([siparis_id]);
CREATE NONCLUSTERED INDEX [siparis_set_set_id_idx] ON [dbo].[siparis_set]([set_id]);

ALTER TABLE [dbo].[siparis_kalem] ADD [siparis_set_id] INT NULL;
ALTER TABLE [dbo].[siparis_kalem] ADD CONSTRAINT [siparis_kalem_siparis_set_id_fkey] FOREIGN KEY ([siparis_set_id]) REFERENCES [dbo].[siparis_set]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;
CREATE NONCLUSTERED INDEX [siparis_kalem_siparis_set_id_idx] ON [dbo].[siparis_kalem]([siparis_set_id]);
