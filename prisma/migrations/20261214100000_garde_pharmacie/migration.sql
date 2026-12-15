BEGIN TRY

BEGIN TRAN;

-- Garde et passation de la pharmacie (photo du stock à la clôture, reprise par l'utilisateur suivant).
ALTER TABLE [dbo].[utilisateurs] ADD [sessionsRevoqueesLe] DATETIME2;

CREATE TABLE [dbo].[gardes_pharmacie] (
    [id] INT NOT NULL IDENTITY(1,1),
    [cliniqueId] INT NOT NULL,
    [utilisateurId] INT NOT NULL,
    [statut] NVARCHAR(20) NOT NULL CONSTRAINT [gardes_pharmacie_statut_df] DEFAULT 'REPRISE',
    [debut] DATETIME2 NOT NULL CONSTRAINT [gardes_pharmacie_debut_df] DEFAULT CURRENT_TIMESTAMP,
    [priseLe] DATETIME2,
    [gardePrecedenteId] INT,
    [clotureLe] DATETIME2,
    [clotureMode] NVARCHAR(20),
    [clotureParId] INT,
    [recap] NVARCHAR(max),
    [passationStatut] NVARCHAR(20),
    [repriseParId] INT,
    [repriseLe] DATETIME2,
    [nbEcarts] INT NOT NULL CONSTRAINT [gardes_pharmacie_nbEcarts_df] DEFAULT 0,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [gardes_pharmacie_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [gardes_pharmacie_pkey] PRIMARY KEY CLUSTERED ([id])
);

CREATE TABLE [dbo].[lignes_garde_pharmacie] (
    [id] INT NOT NULL IDENTITY(1,1),
    [gardeId] INT NOT NULL,
    [ordre] INT NOT NULL CONSTRAINT [lignes_garde_pharmacie_ordre_df] DEFAULT 0,
    [medicamentId] INT NOT NULL,
    [lotId] INT,
    [medicamentNom] NVARCHAR(200) NOT NULL,
    [forme] NVARCHAR(100),
    [dosage] NVARCHAR(100),
    [numeroLot] NVARCHAR(100),
    [datePeremption] DATE,
    [stockSysteme] INT NOT NULL,
    [stockVerifie] INT,
    [ecart] INT NOT NULL CONSTRAINT [lignes_garde_pharmacie_ecart_df] DEFAULT 0,
    [observation] NVARCHAR(500),
    CONSTRAINT [lignes_garde_pharmacie_pkey] PRIMARY KEY CLUSTERED ([id])
);

CREATE NONCLUSTERED INDEX [gardes_pharmacie_cliniqueId_statut_idx] ON [dbo].[gardes_pharmacie]([cliniqueId], [statut]);
CREATE NONCLUSTERED INDEX [gardes_pharmacie_utilisateurId_statut_idx] ON [dbo].[gardes_pharmacie]([utilisateurId], [statut]);
CREATE NONCLUSTERED INDEX [lignes_garde_pharmacie_gardeId_idx] ON [dbo].[lignes_garde_pharmacie]([gardeId]);

ALTER TABLE [dbo].[gardes_pharmacie] ADD CONSTRAINT [gardes_pharmacie_utilisateurId_fkey] FOREIGN KEY ([utilisateurId]) REFERENCES [dbo].[utilisateurs]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE [dbo].[gardes_pharmacie] ADD CONSTRAINT [gardes_pharmacie_clotureParId_fkey] FOREIGN KEY ([clotureParId]) REFERENCES [dbo].[utilisateurs]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE [dbo].[gardes_pharmacie] ADD CONSTRAINT [gardes_pharmacie_repriseParId_fkey] FOREIGN KEY ([repriseParId]) REFERENCES [dbo].[utilisateurs]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE [dbo].[lignes_garde_pharmacie] ADD CONSTRAINT [lignes_garde_pharmacie_gardeId_fkey] FOREIGN KEY ([gardeId]) REFERENCES [dbo].[gardes_pharmacie]([id]) ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
