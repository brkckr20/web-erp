ALTER TABLE baski_desen ADD
  aciklama VARCHAR(1000) NULL,
  renk VARCHAR(50) NULL,
  cari_kodu VARCHAR(50) NULL,
  talep_tarihi DATETIME2 NULL,
  okey_tarihi DATETIME2 NULL,
  fiyat DECIMAL(18,4) NULL,
  doviz_cinsi VARCHAR(10) NULL;

ALTER TABLE baski_desen ADD CONSTRAINT fk_baski_desen_cari
  FOREIGN KEY (cari_kodu) REFERENCES cari_hesap(kod);

CREATE INDEX ix_baski_desen_cari_kodu ON baski_desen(cari_kodu);
