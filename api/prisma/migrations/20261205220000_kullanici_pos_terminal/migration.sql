-- Kullanici -> POS terminali bağları: giriş yapan kullanıcı kendi kasa noktasını taşır.

ALTER TABLE kullanici ADD pos_terminal_id INT NULL;

ALTER TABLE kullanici
  ADD CONSTRAINT fk_kullanici_pos_terminal FOREIGN KEY (pos_terminal_id) REFERENCES pos_terminal(id);
