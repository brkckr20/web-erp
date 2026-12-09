IF OBJECT_ID('recete_kalem_renk', 'U') IS NULL
BEGIN
  CREATE TABLE recete_kalem_renk (
    id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_recete_kalem_renk PRIMARY KEY,
    recete_kalem_id INT NOT NULL,
    renk_id INT NOT NULL
  );
  CREATE UNIQUE INDEX UQ_recete_kalem_renk ON recete_kalem_renk(recete_kalem_id, renk_id);
END

IF COL_LENGTH('recete_kalem', 'renk_id') IS NOT NULL
BEGIN
  EXEC(N'
    INSERT INTO recete_kalem_renk(recete_kalem_id, renk_id)
    SELECT id, renk_id FROM recete_kalem
    WHERE renk_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM recete_kalem_renk rr
        WHERE rr.recete_kalem_id = recete_kalem.id AND rr.renk_id = recete_kalem.renk_id
      )
  ');

  IF EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_recete_kalem_renk')
  BEGIN
    ALTER TABLE recete_kalem DROP CONSTRAINT FK_recete_kalem_renk;
  END

  EXEC(N'ALTER TABLE recete_kalem DROP COLUMN renk_id');
END

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_recete_kalem_renksecim_kalem')
BEGIN
  ALTER TABLE recete_kalem_renk
    ADD CONSTRAINT FK_recete_kalem_renksecim_kalem FOREIGN KEY (recete_kalem_id) REFERENCES recete_kalem(id) ON DELETE CASCADE;
END

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_recete_kalem_renksecim_renk')
BEGIN
  ALTER TABLE recete_kalem_renk
    ADD CONSTRAINT FK_recete_kalem_renksecim_renk FOREIGN KEY (renk_id) REFERENCES renk(id);
END
