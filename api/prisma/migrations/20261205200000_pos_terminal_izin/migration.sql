-- POS Terminalleri ekran izinleri: mevcut POS Satış izin kalıbının aynısı üretilir
-- ve aynı rollere verilir (Yönetici/Satış tümü, diğerleri sahip oldukları işlem kadarı).

INSERT INTO izin (kod, ad)
SELECT REPLACE(i.kod, '.pos-satis.', '.pos-terminaller.'),
       REPLACE(i.ad, 'POS Satış', 'POS Terminalleri')
FROM izin i
WHERE i.kod LIKE 'ekran.pos.pos-satis.%'
  AND NOT EXISTS (
    SELECT 1 FROM izin x WHERE x.kod = REPLACE(i.kod, '.pos-satis.', '.pos-terminaller.')
  );

INSERT INTO rol_izin (rolId, izinId)
SELECT ri.rolId, ni.id
FROM rol_izin ri
JOIN izin oi ON oi.id = ri.izinId AND oi.kod LIKE 'ekran.pos.pos-satis.%'
JOIN izin ni ON ni.kod = REPLACE(oi.kod, '.pos-satis.', '.pos-terminaller.')
WHERE NOT EXISTS (
  SELECT 1 FROM rol_izin y WHERE y.rolId = ri.rolId AND y.izinId = ni.id
);
