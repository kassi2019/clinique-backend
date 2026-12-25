BEGIN TRY

BEGIN TRAN;

-- Prestation de caisse liée à un produit de la pharmacie (carnets...) :
-- l'encaissement sort le produit du stock, l'annulation le remet.
ALTER TABLE [dbo].[prestations] ADD [medicamentId] INT;
ALTER TABLE [dbo].[mouvements_stock] ADD [passagePrestationId] INT;

CREATE NONCLUSTERED INDEX [mouvements_stock_passagePrestationId_idx] ON [dbo].[mouvements_stock]([passagePrestationId]);

ALTER TABLE [dbo].[prestations] ADD CONSTRAINT [prestations_medicamentId_fkey] FOREIGN KEY ([medicamentId]) REFERENCES [dbo].[medicaments]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
