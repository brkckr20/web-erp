-- Virman (fiş tipi 5): cari hesap fişi satırları cari hesapsız olabilir (hesaptan hesapa aktarma).
DECLARE @fk NVARCHAR(258);
SELECT @fk = fk.name
FROM sys.foreign_keys fk
JOIN sys.foreign_key_columns fkc ON fk.object_id = fkc.constraint_object_id
JOIN sys.columns c ON c.object_id = fkc.parent_object_id AND c.column_id = fkc.parent_column_id
WHERE fk.parent_object_id = OBJECT_ID(N'[dbo].[cari_hesap_hareket]') AND c.name = N'cari_hesap_id';

IF @fk IS NOT NULL
  EXEC(N'ALTER TABLE [dbo].[cari_hesap_hareket] DROP CONSTRAINT [' + @fk + N']');

ALTER TABLE [dbo].[cari_hesap_hareket] ALTER COLUMN [cari_hesap_id] INT NULL;

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'cari_hesap_hareket_cari_hesap_id_fkey')
  EXEC(N'ALTER TABLE [dbo].[cari_hesap_hareket] ADD CONSTRAINT [cari_hesap_hareket_cari_hesap_id_fkey] FOREIGN KEY ([cari_hesap_id]) REFERENCES [dbo].[cari_hesap] ([id]) ON DELETE NO ACTION');
