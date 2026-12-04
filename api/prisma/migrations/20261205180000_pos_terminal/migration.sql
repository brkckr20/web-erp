-- POS terminali (kasa noktası): konumun deposu + kasası burada tanımlanır.

CREATE TABLE pos_terminal (
  id INT IDENTITY(1,1) NOT NULL,
  kod VARCHAR(20) NOT NULL,
  ad NVARCHAR(200) NOT NULL,
  depo_id INT NULL,
  kasa_kodu VARCHAR(50) NULL,
  varsayilan_cari VARCHAR(50) NULL,
  aktif BIT NOT NULL DEFAULT 1,
  sira INT NOT NULL DEFAULT 0,
  created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
  updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT pk_pos_terminal PRIMARY KEY (id),
  CONSTRAINT uq_pos_terminal_kod UNIQUE (kod),
  CONSTRAINT fk_pos_terminal_depo FOREIGN KEY (depo_id) REFERENCES depo(id)
);

-- Mevcut POS parametreleriyle uyumlu başlangıç terminali.
INSERT INTO pos_terminal (kod, ad, aktif, sira) VALUES ('PTS01', 'Merkez', 1, 1);
