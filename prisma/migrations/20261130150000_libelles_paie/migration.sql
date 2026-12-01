BEGIN TRY

BEGIN TRAN;

-- Paie : libellés de primes / retenues paramétrables, chacun rattaché à un seul type.
CREATE TABLE [dbo].[libelles_paie] (
    [id] INT NOT NULL IDENTITY(1,1),
    [libelle] NVARCHAR(100) NOT NULL,
    [type] NVARCHAR(10) NOT NULL,
    [actif] BIT NOT NULL CONSTRAINT [libelles_paie_actif_df] DEFAULT 1,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [libelles_paie_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [libelles_paie_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [libelles_paie_libelle_key] UNIQUE NONCLUSTERED ([libelle])
);

-- Libellés proposés jusqu'ici par l'application.
INSERT INTO [dbo].[libelles_paie] ([libelle], [type], [updatedAt]) VALUES
    (N'PRIME DE TRANSPORT', N'PRIME', CURRENT_TIMESTAMP),
    (N'PRIME DE RENDEMENT', N'PRIME', CURRENT_TIMESTAMP),
    (N'PRIME DE GARDE', N'PRIME', CURRENT_TIMESTAMP),
    (N'HEURES SUPPLÉMENTAIRES', N'PRIME', CURRENT_TIMESTAMP),
    (N'INDEMNITÉ DE LOGEMENT', N'PRIME', CURRENT_TIMESTAMP),
    (N'AVANCE SUR SALAIRE', N'RETENUE', CURRENT_TIMESTAMP),
    (N'ABSENCE', N'RETENUE', CURRENT_TIMESTAMP),
    (N'REMBOURSEMENT DE PRÊT', N'RETENUE', CURRENT_TIMESTAMP);

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
