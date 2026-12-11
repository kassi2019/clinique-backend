-- Format des étiquettes code-barres (JSON), réglé sur le poste PHARMACIE
ALTER TABLE [dbo].[imprimantes] ADD [formatEtiquette] NVARCHAR(MAX) NULL;
