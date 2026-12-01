-- Tüm kumaşları (tip=2) "Kumaş" maliyet grubuna bağlar.
-- Maliyet Grubu: kod=KUMAS, tur=kumas (Select bu değeri kullanır).

IF NOT EXISTS (SELECT 1 FROM maliyet_grup WHERE kod = 'KUMAS')
    INSERT INTO maliyet_grup (kod, ad, tur, kullanimda, created_at, updated_at)
    VALUES ('KUMAS', N'Kumaş', 'kumas', 1, SYSDATETIME(), SYSDATETIME());

UPDATE malzeme
SET maliyet_grup_kodu = 'KUMAS'
WHERE tip = 2
  AND (maliyet_grup_kodu IS NULL OR maliyet_grup_kodu = '');
