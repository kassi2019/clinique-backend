BEGIN TRY

BEGIN TRAN;

-- Gestion de la paie (module Finances) : salaire de base, bulletins mensuels, primes / retenues.
ALTER TABLE [dbo].[personnel] ADD [salaireBase] DECIMAL(18,2) NOT NULL CONSTRAINT [personnel_salaireBase_df] DEFAULT 0;

CREATE TABLE [dbo].[bulletins_paie] (
    [id] INT NOT NULL IDENTITY(1,1),
    [cliniqueId] INT NOT NULL,
    [numero] NVARCHAR(30) NOT NULL,
    [personnelId] INT NOT NULL,
    [mois] NVARCHAR(7) NOT NULL,
    [salaireBase] DECIMAL(18,2) NOT NULL CONSTRAINT [bulletins_paie_salaireBase_df] DEFAULT 0,
    [totalPrimes] DECIMAL(18,2) NOT NULL CONSTRAINT [bulletins_paie_totalPrimes_df] DEFAULT 0,
    [totalRetenues] DECIMAL(18,2) NOT NULL CONSTRAINT [bulletins_paie_totalRetenues_df] DEFAULT 0,
    [netAPayer] DECIMAL(18,2) NOT NULL CONSTRAINT [bulletins_paie_netAPayer_df] DEFAULT 0,
    [statut] NVARCHAR(15) NOT NULL CONSTRAINT [bulletins_paie_statut_df] DEFAULT 'BROUILLON',
    [datePaiement] DATE,
    [modePaiement] NVARCHAR(20),
    [observation] NVARCHAR(255),
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [bulletins_paie_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [bulletins_paie_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [bulletins_paie_cliniqueId_numero_key] UNIQUE NONCLUSTERED ([cliniqueId],[numero]),
    CONSTRAINT [bulletins_paie_personnelId_mois_key] UNIQUE NONCLUSTERED ([personnelId],[mois])
);
CREATE NONCLUSTERED INDEX [bulletins_paie_cliniqueId_mois_idx] ON [dbo].[bulletins_paie]([cliniqueId], [mois]);

CREATE TABLE [dbo].[lignes_bulletin] (
    [id] INT NOT NULL IDENTITY(1,1),
    [bulletinId] INT NOT NULL,
    [type] NVARCHAR(10) NOT NULL,
    [libelle] NVARCHAR(100) NOT NULL,
    [montant] DECIMAL(18,2) NOT NULL,
    [ordre] INT NOT NULL CONSTRAINT [lignes_bulletin_ordre_df] DEFAULT 0,
    CONSTRAINT [lignes_bulletin_pkey] PRIMARY KEY CLUSTERED ([id])
);
CREATE NONCLUSTERED INDEX [lignes_bulletin_bulletinId_idx] ON [dbo].[lignes_bulletin]([bulletinId]);

ALTER TABLE [dbo].[bulletins_paie] ADD CONSTRAINT [bulletins_paie_personnelId_fkey] FOREIGN KEY ([personnelId]) REFERENCES [dbo].[personnel]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE [dbo].[lignes_bulletin] ADD CONSTRAINT [lignes_bulletin_bulletinId_fkey] FOREIGN KEY ([bulletinId]) REFERENCES [dbo].[bulletins_paie]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
