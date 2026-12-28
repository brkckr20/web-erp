ALTER TABLE [dbo].[malzeme] ADD [beden_takip] BIT NOT NULL CONSTRAINT [malzeme_beden_takip_df] DEFAULT 0;
ALTER TABLE [dbo].[tedarik_ihtiyac] ADD [beden_id] INT NULL, [beden_kod] NVARCHAR(20) NULL;
ALTER TABLE [dbo].[irsaliye_kalem] ADD [beden_id] INT NULL;
ALTER TABLE [dbo].[fatura_kalem] ADD [beden_id] INT NULL;
ALTER TABLE [dbo].[stok_tahsis] ADD [beden_id] INT NULL;
CREATE NONCLUSTERED INDEX [irsaliye_kalem_beden_id_idx] ON [dbo].[irsaliye_kalem]([beden_id]);
CREATE NONCLUSTERED INDEX [fatura_kalem_beden_id_idx] ON [dbo].[fatura_kalem]([beden_id]);
CREATE NONCLUSTERED INDEX [stok_tahsis_beden_id_idx] ON [dbo].[stok_tahsis]([beden_id]);
