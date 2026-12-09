IF COL_LENGTH('recete_kalem', 'renk_id') IS NULL
BEGIN
  ALTER TABLE recete_kalem ADD renk_id INT NULL;
END

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_recete_kalem_renk')
BEGIN
  ALTER TABLE recete_kalem
    ADD CONSTRAINT FK_recete_kalem_renk FOREIGN KEY (renk_id) REFERENCES renk(id);
END
