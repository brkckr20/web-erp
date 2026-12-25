-- Ülke Tanımları (boş açılır; kayıtlar kullanıcı tarafından eklenir)
CREATE TABLE [ulke] (
    [id] INT IDENTITY(1,1) NOT NULL,
    [kod] NVARCHAR(10) NOT NULL,
    [ad] NVARCHAR(100) NOT NULL,
    [dili] NVARCHAR(50) NULL,
    [telefon_kodu] NVARCHAR(8) NULL,
    [ab_uyesi] BIT NOT NULL DEFAULT CAST(0 AS BIT),
    [kullanimda] BIT NOT NULL DEFAULT CAST(1 AS BIT),
    [created_at] DATETIME2 NOT NULL DEFAULT CURRENT_TIMESTAMP,
    [updated_at] DATETIME2 NOT NULL,
    CONSTRAINT [ulke_pkey] PRIMARY KEY ([id]),
    CONSTRAINT [ulke_kod_key] UNIQUE ([kod]),
    CONSTRAINT [ulke_ad_key] UNIQUE ([ad])
);
