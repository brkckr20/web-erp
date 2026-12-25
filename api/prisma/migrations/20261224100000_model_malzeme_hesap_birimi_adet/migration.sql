-- Model kartından oluşturulan malzemelerde (tip = 5) hesap birimi varsayılanı Adet olur.
UPDATE [dbo].[malzeme]
SET [hesap_birimi] = 'adet'
WHERE [tip] = 5
  AND ([hesap_birimi] IS NULL OR [hesap_birimi] = '');
