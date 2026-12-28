-- Model bazlı beden sticker şablonu (malzeme_sticker_sablon) kaldırıldı.
-- Mevcut şablon değerleri, aynı modelin renk satırlarının beden sticker'larına taşınır;
-- ardından tablo silinir. Renk satırı olmayan modellerin eski şablonları taşınamaz.
IF OBJECT_ID(N'[dbo].[malzeme_sticker_sablon]', N'U') IS NOT NULL
BEGIN
  IF OBJECT_ID(N'[dbo].[model_renk_sticker]', N'U') IS NOT NULL
  BEGIN
    -- Şablonu olan ama model_renk_beden kaydı olmayan renk/beden eşleşmelerini oluştur.
    INSERT INTO [dbo].[model_renk_beden]
      ([model_renk_id], [beden_id], [aciklama], [barkod], [created_at], [updated_at])
    SELECT DISTINCT
      mr.[id], ms.[beden_id], NULL, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    FROM [dbo].[malzeme_sticker_sablon] ms
    JOIN [dbo].[model_renk] mr ON mr.[malzeme_id] = ms.[malzeme_id]
    WHERE ms.[deger] IS NOT NULL
      AND LTRIM(RTRIM(ms.[deger])) <> ''
      AND ms.[sira] BETWEEN 1 AND 10
      AND NOT EXISTS (
        SELECT 1 FROM [dbo].[model_renk_beden] mrb
        WHERE mrb.[model_renk_id] = mr.[id] AND mrb.[beden_id] = ms.[beden_id]
      );

    -- Şablon değerlerini renk bazlı sticker tablosuna kopyala (mevcut değeri ezmez).
    INSERT INTO [dbo].[model_renk_sticker]
      ([model_renk_beden_id], [sira], [deger], [created_at])
    SELECT
      mrb.[id], ms.[sira], ms.[deger], CURRENT_TIMESTAMP
    FROM [dbo].[malzeme_sticker_sablon] ms
    JOIN [dbo].[model_renk] mr ON mr.[malzeme_id] = ms.[malzeme_id]
    JOIN [dbo].[model_renk_beden] mrb
      ON mrb.[model_renk_id] = mr.[id] AND mrb.[beden_id] = ms.[beden_id]
    WHERE ms.[deger] IS NOT NULL
      AND LTRIM(RTRIM(ms.[deger])) <> ''
      AND ms.[sira] BETWEEN 1 AND 10
      AND NOT EXISTS (
        SELECT 1 FROM [dbo].[model_renk_sticker] s
        WHERE s.[model_renk_beden_id] = mrb.[id] AND s.[sira] = ms.[sira]
      );
  END

  DROP TABLE [dbo].[malzeme_sticker_sablon];
END
