-- POS kısmi iade: iade satırı kaynak satış satırına bağlanır; tek-iade unique kuralı kalkar.
DROP INDEX IF EXISTS [irsaliye_pos_iade_kaynak_uq] ON [dbo].[irsaliye];

ALTER TABLE [dbo].[irsaliye_kalem] ADD [kaynak_irsaliye_kalem_id] INT NULL;

CREATE NONCLUSTERED INDEX [irsaliye_kalem_kaynak_irsaliye_kalem_id_idx]
  ON [dbo].[irsaliye_kalem]([kaynak_irsaliye_kalem_id]);
