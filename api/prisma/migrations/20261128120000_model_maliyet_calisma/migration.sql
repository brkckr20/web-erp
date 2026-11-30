CREATE TABLE [dbo].[model_maliyet_calisma] (
    [id] INT NOT NULL IDENTITY(1,1),
    [maliyet_no] NVARCHAR(20) NOT NULL,
    [tarih] DATE NOT NULL,
    [model_id] INT NOT NULL,
    [cari_hesap_id] INT,
    [doviz_cinsi] NVARCHAR(10) NOT NULL CONSTRAINT [DF_model_maliyet_calisma_doviz_cinsi] DEFAULT 'TRY',
    [doviz_kuru] DECIMAL(18,6) NOT NULL CONSTRAINT [DF_model_maliyet_calisma_doviz_kuru] DEFAULT 1,
    [verilen_fiyat] DECIMAL(18,4) NOT NULL CONSTRAINT [DF_model_maliyet_calisma_verilen_fiyat] DEFAULT 0,
    [verilen_fiyat_tl] DECIMAL(18,2) NOT NULL CONSTRAINT [DF_model_maliyet_calisma_verilen_fiyat_tl] DEFAULT 0,
    [ozel_kod] NVARCHAR(50),
    [erisim_kodu] NVARCHAR(50),
    [aciklama] NVARCHAR(1000),
    [urun_grami] DECIMAL(18,4),
    [uretim_suresi] DECIMAL(18,4),
    [uretim_maliyeti] DECIMAL(18,2),
    [created_at] DATETIME2 NOT NULL CONSTRAINT [DF_model_maliyet_calisma_created_at] DEFAULT CURRENT_TIMESTAMP,
    [updated_at] DATETIME2 NOT NULL,
    CONSTRAINT [PK_model_maliyet_calisma] PRIMARY KEY ([id]),
    CONSTRAINT [UQ_model_maliyet_calisma_maliyet_no] UNIQUE ([maliyet_no]),
    CONSTRAINT [FK_model_maliyet_calisma_model] FOREIGN KEY ([model_id]) REFERENCES [dbo].[malzeme]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT [FK_model_maliyet_calisma_cari] FOREIGN KEY ([cari_hesap_id]) REFERENCES [dbo].[cari_hesap]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[model_maliyet_ham_madde] (
    [id] INT NOT NULL IDENTITY(1,1),
    [calisma_id] INT NOT NULL,
    [grup_kodu] NVARCHAR(50),
    [grup_adi] NVARCHAR(200),
    [malzeme_id] INT,
    [malzeme_kodu] NVARCHAR(50),
    [malzeme_adi] NVARCHAR(200),
    [kg] DECIMAL(18,4),
    [mt] DECIMAL(18,4),
    [adet] DECIMAL(18,4),
    [hesap_birimi] NVARCHAR(10),
    [birim_fiyat] DECIMAL(18,4) NOT NULL CONSTRAINT [DF_model_maliyet_ham_madde_birim_fiyat] DEFAULT 0,
    [doviz_cinsi] NVARCHAR(10) NOT NULL CONSTRAINT [DF_model_maliyet_ham_madde_doviz_cinsi] DEFAULT 'TRY',
    [doviz_kuru] DECIMAL(18,6) NOT NULL CONSTRAINT [DF_model_maliyet_ham_madde_doviz_kuru] DEFAULT 1,
    [miktar_bolen_aktif] BIT NOT NULL CONSTRAINT [DF_model_maliyet_ham_madde_miktar_bolen_aktif] DEFAULT 0,
    [miktar_bolen] DECIMAL(18,4) NOT NULL CONSTRAINT [DF_model_maliyet_ham_madde_miktar_bolen] DEFAULT 1,
    [satir_tutari] DECIMAL(18,2) NOT NULL CONSTRAINT [DF_model_maliyet_ham_madde_satir_tutari] DEFAULT 0,
    [sira] INT NOT NULL CONSTRAINT [DF_model_maliyet_ham_madde_sira] DEFAULT 0,
    CONSTRAINT [PK_model_maliyet_ham_madde] PRIMARY KEY ([id]),
    CONSTRAINT [FK_model_maliyet_ham_madde_calisma] FOREIGN KEY ([calisma_id]) REFERENCES [dbo].[model_maliyet_calisma]([id]) ON DELETE CASCADE,
    CONSTRAINT [FK_model_maliyet_ham_madde_malzeme] FOREIGN KEY ([malzeme_id]) REFERENCES [dbo].[malzeme]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE TABLE [dbo].[model_maliyet_iscilik] (
    [id] INT NOT NULL IDENTITY(1,1),
    [calisma_id] INT NOT NULL,
    [grup_kodu] NVARCHAR(50),
    [grup_adi] NVARCHAR(200),
    [aciklama] NVARCHAR(500),
    [adet] DECIMAL(18,4) NOT NULL CONSTRAINT [DF_model_maliyet_iscilik_adet] DEFAULT 1,
    [birim_fiyat] DECIMAL(18,4) NOT NULL CONSTRAINT [DF_model_maliyet_iscilik_birim_fiyat] DEFAULT 0,
    [doviz_cinsi] NVARCHAR(10) NOT NULL CONSTRAINT [DF_model_maliyet_iscilik_doviz_cinsi] DEFAULT 'TRY',
    [doviz_kuru] DECIMAL(18,6) NOT NULL CONSTRAINT [DF_model_maliyet_iscilik_doviz_kuru] DEFAULT 1,
    [satir_tutari] DECIMAL(18,2) NOT NULL CONSTRAINT [DF_model_maliyet_iscilik_satir_tutari] DEFAULT 0,
    [susleme_kodu] NVARCHAR(50),
    [sira] INT NOT NULL CONSTRAINT [DF_model_maliyet_iscilik_sira] DEFAULT 0,
    CONSTRAINT [PK_model_maliyet_iscilik] PRIMARY KEY ([id]),
    CONSTRAINT [FK_model_maliyet_iscilik_calisma] FOREIGN KEY ([calisma_id]) REFERENCES [dbo].[model_maliyet_calisma]([id]) ON DELETE CASCADE
);

CREATE TABLE [dbo].[model_maliyet_genel_gider] (
    [id] INT NOT NULL IDENTITY(1,1),
    [calisma_id] INT NOT NULL,
    [grup_kodu] NVARCHAR(50),
    [grup_adi] NVARCHAR(200),
    [aciklama] NVARCHAR(500),
    [miktar] DECIMAL(18,4) NOT NULL CONSTRAINT [DF_model_maliyet_genel_gider_miktar] DEFAULT 0,
    [birim_fiyat] DECIMAL(18,4) NOT NULL CONSTRAINT [DF_model_maliyet_genel_gider_birim_fiyat] DEFAULT 0,
    [doviz_cinsi] NVARCHAR(10) NOT NULL CONSTRAINT [DF_model_maliyet_genel_gider_doviz_cinsi] DEFAULT 'TRY',
    [doviz_kuru] DECIMAL(18,6) NOT NULL CONSTRAINT [DF_model_maliyet_genel_gider_doviz_kuru] DEFAULT 1,
    [satir_tutari] DECIMAL(18,2) NOT NULL CONSTRAINT [DF_model_maliyet_genel_gider_satir_tutari] DEFAULT 0,
    [sira] INT NOT NULL CONSTRAINT [DF_model_maliyet_genel_gider_sira] DEFAULT 0,
    CONSTRAINT [PK_model_maliyet_genel_gider] PRIMARY KEY ([id]),
    CONSTRAINT [FK_model_maliyet_genel_gider_calisma] FOREIGN KEY ([calisma_id]) REFERENCES [dbo].[model_maliyet_calisma]([id]) ON DELETE CASCADE
);

CREATE INDEX [IX_model_maliyet_calisma_model_id] ON [dbo].[model_maliyet_calisma]([model_id]);
CREATE INDEX [IX_model_maliyet_calisma_cari_hesap_id] ON [dbo].[model_maliyet_calisma]([cari_hesap_id]);
CREATE INDEX [IX_model_maliyet_calisma_tarih] ON [dbo].[model_maliyet_calisma]([tarih]);
CREATE INDEX [IX_model_maliyet_ham_madde_calisma_id] ON [dbo].[model_maliyet_ham_madde]([calisma_id]);
CREATE INDEX [IX_model_maliyet_ham_madde_malzeme_id] ON [dbo].[model_maliyet_ham_madde]([malzeme_id]);
CREATE INDEX [IX_model_maliyet_iscilik_calisma_id] ON [dbo].[model_maliyet_iscilik]([calisma_id]);
CREATE INDEX [IX_model_maliyet_genel_gider_calisma_id] ON [dbo].[model_maliyet_genel_gider]([calisma_id]);
