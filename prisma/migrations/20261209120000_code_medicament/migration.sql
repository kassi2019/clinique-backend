-- Code-barres des médicaments (étiquettes collées sur les boîtes + scan en pharmacie).

-- 1. Colonne nullable d'abord
ALTER TABLE [dbo].[medicaments] ADD [code] NVARCHAR(50) NULL;

-- 2. Reprise : chaque médicament existant reçoit son code MED + id sur 6 chiffres.
-- EXEC dynamique : dans un batch unique, SQL Server compile le DML contre le schéma
-- d'AVANT le batch — la colonne ajoutée ci-dessus serait invisible.
EXEC(N'UPDATE [dbo].[medicaments] SET [code] = N''MED'' + RIGHT(N''000000'' + CAST([id] AS NVARCHAR(10)), 6)');

-- 3. Obligatoire et unique par clinique (conforme au schéma : @@unique([cliniqueId, code]))
EXEC(N'ALTER TABLE [dbo].[medicaments] ALTER COLUMN [code] NVARCHAR(50) NOT NULL');
EXEC(N'ALTER TABLE [dbo].[medicaments] ADD CONSTRAINT [medicaments_cliniqueId_code_key] UNIQUE NONCLUSTERED ([cliniqueId], [code])');
