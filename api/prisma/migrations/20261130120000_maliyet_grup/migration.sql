CREATE TABLE [dbo].[maliyet_grup] (
    [id] INT NOT NULL IDENTITY(1,1),
    [kod] NVARCHAR(50) NOT NULL,
    [ad] NVARCHAR(200) NOT NULL,
    [tur] NVARCHAR(20) NOT NULL CONSTRAINT [DF_maliyet_grup_tur] DEFAULT 'diger',
    [kullanimda] BIT NOT NULL CONSTRAINT [DF_maliyet_grup_kullanimda] DEFAULT 1,
    [created_at] DATETIME2 NOT NULL CONSTRAINT [DF_maliyet_grup_created_at] DEFAULT CURRENT_TIMESTAMP,
    [updated_at] DATETIME2 NOT NULL,
    CONSTRAINT [PK_maliyet_grup] PRIMARY KEY ([id]),
    CONSTRAINT [UQ_maliyet_grup_kod] UNIQUE ([kod])
);

CREATE INDEX [IX_maliyet_grup_tur] ON [dbo].[maliyet_grup]([tur]);

ALTER TABLE [dbo].[model_maliyet_ham_madde] ADD [tur] NVARCHAR(20);
