-- Codes médicaments NUMÉRIQUES uniquement (scan fiable quelle que soit la langue
-- du clavier de la douchette).
-- Tout code contenant autre chose que des chiffres (MED000123, codes saisis avec
-- des lettres…) devient le code automatique : « 20 » + id sur 7 chiffres (200000123).
-- Les codes fabricant déjà numériques (EAN…) sont conservés.
-- ⚠ Les étiquettes « MED… » déjà collées sur les boîtes sont à réimprimer.
UPDATE [dbo].[medicaments]
SET [code] = N'20' + RIGHT(N'0000000' + CAST([id] AS NVARCHAR(10)), 7)
WHERE [code] LIKE N'%[^0-9]%';
