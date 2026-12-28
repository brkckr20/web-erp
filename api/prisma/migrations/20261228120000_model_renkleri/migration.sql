-- Model renkleri: model bazlı renk/colorway satırları, kumaş grubu seçimleri,
-- beden bazlı barkod/açıklama ve sticker değerleri.
CREATE TABLE [dbo].[model_renk] (
    [id] INT IDENTITY(1,1) NOT NULL,
    [malzeme_id] INT NOT NULL,
    [sira] INT NOT NULL CONSTRAINT [model_renk_sira_df] DEFAULT 0,
    [created_at] DATETIME2 NOT NULL CONSTRAINT [model_renk_created_at_df] DEFAULT CURRENT_TIMESTAMP,
    [updated_at] DATETIME2 NOT NULL,
    CONSTRAINT [model_renk_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [model_renk_malzeme_id_fkey] FOREIGN KEY ([malzeme_id]) REFERENCES [dbo].[malzeme]([id]) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE NONCLUSTERED INDEX [model_renk_malzeme_id_idx] ON [dbo].[model_renk]([malzeme_id]);

CREATE TABLE [dbo].[model_renk_kumas_grup] (
    [id] INT IDENTITY(1,1) NOT NULL,
    [model_renk_id] INT NOT NULL,
    [kumas_grup_id] INT NOT NULL,
    [renk_id] INT NULL,
    [desen_id] INT NULL,
    CONSTRAINT [model_renk_kumas_grup_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [model_renk_kumas_grup_model_renk_id_fkey] FOREIGN KEY ([model_renk_id]) REFERENCES [dbo].[model_renk]([id]) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT [model_renk_kumas_grup_kumas_grup_id_fkey] FOREIGN KEY ([kumas_grup_id]) REFERENCES [dbo].[kumas_grup]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [model_renk_kumas_grup_renk_id_fkey] FOREIGN KEY ([renk_id]) REFERENCES [dbo].[renk]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [model_renk_kumas_grup_desen_id_fkey] FOREIGN KEY ([desen_id]) REFERENCES [dbo].[baski_desen]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE UNIQUE NONCLUSTERED INDEX [model_renk_kumas_grup_model_renk_id_kumas_grup_id_key] ON [dbo].[model_renk_kumas_grup]([model_renk_id], [kumas_grup_id]);

CREATE TABLE [dbo].[model_renk_beden] (
    [id] INT IDENTITY(1,1) NOT NULL,
    [model_renk_id] INT NOT NULL,
    [beden_id] INT NOT NULL,
    [aciklama] NVARCHAR(1000) NULL,
    [barkod] VARCHAR(100) NULL,
    [created_at] DATETIME2 NOT NULL CONSTRAINT [model_renk_beden_created_at_df] DEFAULT CURRENT_TIMESTAMP,
    [updated_at] DATETIME2 NOT NULL,
    CONSTRAINT [model_renk_beden_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [model_renk_beden_model_renk_id_fkey] FOREIGN KEY ([model_renk_id]) REFERENCES [dbo].[model_renk]([id]) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT [model_renk_beden_beden_id_fkey] FOREIGN KEY ([beden_id]) REFERENCES [dbo].[beden]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE UNIQUE NONCLUSTERED INDEX [model_renk_beden_model_renk_id_beden_id_key] ON [dbo].[model_renk_beden]([model_renk_id], [beden_id]);
CREATE NONCLUSTERED INDEX [model_renk_beden_model_renk_id_idx] ON [dbo].[model_renk_beden]([model_renk_id]);

CREATE TABLE [dbo].[model_renk_sticker] (
    [id] INT IDENTITY(1,1) NOT NULL,
    [model_renk_beden_id] INT NOT NULL,
    [sira] INT NOT NULL,
    [deger] NVARCHAR(200) NULL,
    [created_at] DATETIME2 NOT NULL CONSTRAINT [model_renk_sticker_created_at_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [model_renk_sticker_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [model_renk_sticker_model_renk_beden_id_fkey] FOREIGN KEY ([model_renk_beden_id]) REFERENCES [dbo].[model_renk_beden]([id]) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE NONCLUSTERED INDEX [model_renk_sticker_model_renk_beden_id_sira_key] ON [dbo].[model_renk_sticker]([model_renk_beden_id], [sira]);
