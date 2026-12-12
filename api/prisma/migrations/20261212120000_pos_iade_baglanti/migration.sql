-- POS iade/iptal izlenebilirligi: irsaliye ve cari hesap fisi kaynak irsaliyeye baglanir.
ALTER TABLE [dbo].[irsaliye] ADD [kaynak_irsaliye_id] INT NULL;
ALTER TABLE [dbo].[cari_hesap_fis] ADD [kaynak_irsaliye_id] INT NULL;

CREATE NONCLUSTERED INDEX [irsaliye_kaynak_irsaliye_id_idx] ON [dbo].[irsaliye]([kaynak_irsaliye_id]);
CREATE NONCLUSTERED INDEX [cari_hesap_fis_kaynak_irsaliye_id_idx] ON [dbo].[cari_hesap_fis]([kaynak_irsaliye_id]);

-- Ayni POS satisi icin ikinci iade irsaliyesini DB seviyesinde engeller (cifte iptal yarisi).
CREATE UNIQUE NONCLUSTERED INDEX [irsaliye_pos_iade_kaynak_uq]
  ON [dbo].[irsaliye]([kaynak_irsaliye_id])
  WHERE [kaynak_irsaliye_id] IS NOT NULL AND [irsaliye_tipi] = '2';
