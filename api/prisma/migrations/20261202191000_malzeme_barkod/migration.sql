-- POS barkod okuma: malzeme kartındaki barkod alanı artık kalıcı
ALTER TABLE [dbo].[malzeme] ADD [barkod] NVARCHAR(100) NULL;
CREATE INDEX [malzeme_barkod_idx] ON [dbo].[malzeme]([barkod]);
