-- Depo kartına "Kesim Kaynak Deposu" bayrağı: 140-Üretime Çıkış fişleri kesim kartında yalnız bu depolardan listelenir.
-- NOT: SQL Server aynı batch'te yeni eklenen kolonu derlemez; başlangıç UPDATE'leri (kod 03, 04) migrate sonrası ayrı çalıştırıldı.
ALTER TABLE [dbo].[depo] ADD [kesim_kaynak_deposu] BIT NOT NULL DEFAULT 0;
