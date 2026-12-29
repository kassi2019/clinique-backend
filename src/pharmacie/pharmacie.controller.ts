import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Onglet } from '../auth/onglet.decorator';
import { OngletGuard } from '../auth/onglet.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { OrdonnanceExterneDto, PharmacieService } from './pharmacie.service';
import { utilisateurFiltre } from '../common/filtre-periode';
import { GardePharmacieGuard } from '../garde-pharmacie/garde-pharmacie.guard';

// Droits par onglet : @Onglet(...) sur les routes propres à un onglet ; les lectures
// partagées (stocks, alertes, péremptions…) restent ouvertes au module.
// GardePharmacieGuard : toute écriture exige une garde prise (reprise validée), sauf administrateur.
@UseGuards(JwtAuthGuard, OngletGuard, GardePharmacieGuard)
@Controller('pharmacie')
export class PharmacieController {
  constructor(private pharmacieService: PharmacieService) {}

  // ── Ordonnances (§9.1) ──

  @Onglet('PHARMACIE.ORDONNANCES')
  @Get('ordonnances')
  rechercherOrdonnances(
    @Query('code') code?: string,
    @Query('cliniqueId', ParseIntPipe) cliniqueId?: number,
    @Query('medecinId') medecinId?: string,
    @Query('statut') statut?: string,
    @Query('debut') debut?: string,
    @Query('fin') fin?: string,
    @Query('heureDebut') heureDebut?: string,
    @Query('heureFin') heureFin?: string,
  ) {
    if (!cliniqueId) return { liste: true, ordonnances: [] };
    return this.pharmacieService.rechercherOrdonnances(code ?? '', cliniqueId, {
      medecinId: medecinId ? Number(medecinId) : undefined,
      statut,
      debut,
      fin,
      heureDebut,
      heureFin,
    });
  }

  /** Détail d'une ordonnance (par identifiant d'ordonnance). */
  @Onglet('PHARMACIE.ORDONNANCES')
  @Get('ordonnances/:id')
  detailOrdonnance(@Param('id', ParseIntPipe) id: number) {
    return this.pharmacieService.detailOrdonnance(id);
  }

  /** Dispense les médicaments d'une ordonnance (sortie de stock FEFO). */
  @Onglet('PHARMACIE.ORDONNANCES')
  @Post('ordonnances/:id/dispenser')
  dispenser(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: { lignes: { prescriptionId: number; quantiteDelivree: number }[] },
    @Req() req,
  ) {
    return this.pharmacieService.dispenser(id, dto.lignes ?? [], req.user.id);
  }

  // ── Ordonnances externes (prescrites hors du centre) ──

  /** Saisie + sortie de stock + règlement d'une ordonnance externe, en une validation. */
  @Onglet('PHARMACIE.ORDONNANCES', 'PHARMACIE.EXTERNES')
  @Post('ordonnances-externes')
  creerOrdonnanceExterne(@Body() dto: OrdonnanceExterneDto, @Req() req) {
    return this.pharmacieService.creerOrdonnanceExterne(dto, req.user.id);
  }

  /** Rapport dédié des ordonnances externes (défaut : aujourd'hui). */
  @Onglet('PHARMACIE.EXTERNES')
  @Get('ordonnances-externes')
  ordonnancesExternes(
    @Query('cliniqueId', ParseIntPipe) cliniqueId: number,
    @Query('debut') debut?: string,
    @Query('fin') fin?: string,
    @Query('heureDebut') heureDebut?: string,
    @Query('heureFin') heureFin?: string,
    @Query('utilisateurId') utilisateurId?: string,
  ) {
    return this.pharmacieService.ordonnancesExternes(cliniqueId, {
      debut,
      fin,
      heureDebut,
      heureFin,
      utilisateurId: utilisateurFiltre(utilisateurId),
    });
  }

  /** Liste du filtre « Utilisateur » du rapport des ordonnances externes. */
  @Onglet('PHARMACIE.EXTERNES')
  @Get('ordonnances-externes/utilisateurs')
  vendeursExternes(@Query('cliniqueId', ParseIntPipe) cliniqueId: number) {
    return this.pharmacieService.vendeurs(cliniqueId);
  }

  /** Recherche rapide d'un patient (nom, code, téléphone) avec son assurance active. */
  @Onglet('PHARMACIE.ORDONNANCES', 'PHARMACIE.EXTERNES')
  @Get('ordonnances-externes/patients')
  rechercherPatientsExterne(
    @Query('cliniqueId', ParseIntPipe) cliniqueId: number,
    @Query('q') q?: string,
  ) {
    return this.pharmacieService.rechercherPatientsExterne(cliniqueId, q ?? '');
  }

  // Anciennes routes (par consultation), gardées pour les applications non mises à jour
  @Onglet('PHARMACIE.ORDONNANCES')
  @Get('consultations/:id')
  async detailOrdonnanceConsultation(@Param('id', ParseIntPipe) id: number) {
    return this.pharmacieService.detailOrdonnance(
      await this.pharmacieService.ordonnanceDeConsultation(id),
    );
  }

  @Onglet('PHARMACIE.ORDONNANCES')
  @Post('dispensations/:consultationId')
  async dispenserConsultation(
    @Param('consultationId', ParseIntPipe) consultationId: number,
    @Body() dto: { lignes: { prescriptionId: number; quantiteDelivree: number }[] },
    @Req() req,
  ) {
    return this.pharmacieService.dispenser(
      await this.pharmacieService.ordonnanceDeConsultation(consultationId),
      dto.lignes ?? [],
      req.user.id,
    );
  }

  @Onglet('PHARMACIE.ORDONNANCES')
  @Post('dispensations/:id/cloturer')
  cloturer(@Param('id', ParseIntPipe) id: number) {
    return this.pharmacieService.cloturer(id);
  }

  /** Encaissement à la caisse pharmacie + reçu imprimé. */
  @Onglet('PHARMACIE.ORDONNANCES')
  @Post('dispensations/:id/payer')
  payer(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: { modePaiement: string; type?: string; motif?: string },
    @Req() req,
  ) {
    return this.pharmacieService.payer(id, dto.modePaiement, req.user.id, {
      type: dto.type,
      motif: dto.motif,
    });
  }

  /** Crédits pharmacie non réglés + cas sociaux. */
  @Onglet('PHARMACIE.CREDITS')
  @Get('credits')
  credits(@Query('cliniqueId', ParseIntPipe) cliniqueId: number) {
    return this.pharmacieService.credits(cliniqueId);
  }

  /** Encaisse un crédit pharmacie. */
  @Onglet('PHARMACIE.CREDITS')
  @Post('paiements/:id/regler')
  reglerCredit(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: { modePaiement: string },
  ) {
    return this.pharmacieService.reglerCredit(id, dto.modePaiement);
  }

  @UseGuards(RolesGuard)
  @Roles('ADMINISTRATEUR')
  @Post('paiements/:id/annuler')
  annulerPaiement(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: { motif: string },
  ) {
    return this.pharmacieService.annulerPaiement(id, dto.motif);
  }

  // ── Stocks (§9.2) ──

  @Get('stocks')
  stocks(
    @Query('cliniqueId', ParseIntPipe) cliniqueId?: number,
    @Query('search') search?: string,
  ) {
    if (!cliniqueId) return [];
    return this.pharmacieService.stocks(cliniqueId, search);
  }

  @Onglet('PHARMACIE.STOCKS')
  @Post('entrees')
  entrerStock(@Body() dto: any, @Req() req) {
    return this.pharmacieService.entrerStock(dto, req.user.id);
  }

  @Onglet('PHARMACIE.STOCKS')
  @Post('inventaire')
  inventaire(@Body() dto: any, @Req() req) {
    return this.pharmacieService.inventaire(dto, req.user.id);
  }

  /** Fiche d'inventaire : lots comptés sur la période (jour courant par défaut). */
  @Onglet('PHARMACIE.STOCKS')
  @Get('inventaires/fiche')
  ficheInventaire(
    @Query('cliniqueId', ParseIntPipe) cliniqueId: number,
    @Query('debut') debut?: string,
    @Query('fin') fin?: string,
  ) {
    return this.pharmacieService.ficheInventaire(cliniqueId, debut, fin);
  }

  /** Stock avec le fournisseur de chaque lot (onglet « Par fournisseur ») ; période facultative. */
  @Onglet('PHARMACIE.STOCKS')
  @Get('stock-fournisseurs')
  stockParFournisseur(
    @Query('cliniqueId', ParseIntPipe) cliniqueId: number,
    @Query('debut') debut?: string,
    @Query('fin') fin?: string,
  ) {
    return this.pharmacieService.stockParFournisseur(cliniqueId, debut, fin);
  }

  /** Renseigne ou corrige le fournisseur d'un ou plusieurs lots. */
  @Onglet('PHARMACIE.STOCKS')
  @Post('lots/fournisseur')
  definirFournisseurLots(@Body() dto: { cliniqueId: number; lotIds: number[]; fournisseur: string }) {
    return this.pharmacieService.definirFournisseurLots(Number(dto.cliniqueId), dto.lotIds, dto.fournisseur);
  }

  /** Inventaire groupé : valide plusieurs lots en une seule fois. */
  @Onglet('PHARMACIE.STOCKS')
  @Post('lots/inventaire-multiple')
  inventaireMultiple(
    @Body() dto: { lignes: { lotId: number; quantiteReelle: number; numeroLot?: string; datePeremption?: string }[] },
    @Req() req,
  ) {
    return this.pharmacieService.inventaireMultiple(dto.lignes ?? [], req.user.id);
  }

  /** Lots d'un médicament (sous-onglet Inventaire, stock réel par lot). */
  @Get('lots/:medicamentId')
  lots(@Param('medicamentId', ParseIntPipe) medicamentId: number) {
    return this.pharmacieService.lots(medicamentId);
  }

  /** Tous les lots de la clinique, groupés par médicament (sous-onglet Inventaire). */
  @Onglet('PHARMACIE.STOCKS')
  @Get('lots')
  lotsClinique(@Query('cliniqueId', ParseIntPipe) cliniqueId: number) {
    return this.pharmacieService.lotsClinique(cliniqueId);
  }

  /** Inventaire par lot : le stock réel saisi devient le stock actuel du lot. */
  @Onglet('PHARMACIE.STOCKS')
  @Post('lots/:id/inventaire')
  inventaireLot(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: { quantiteReelle: number; commentaire?: string; numeroLot?: string; datePeremption?: string },
    @Req() req,
  ) {
    return this.pharmacieService.inventaireLot(id, Number(dto.quantiteReelle) || 0, dto.commentaire, req.user.id, {
      numeroLot: dto.numeroLot,
      datePeremption: dto.datePeremption,
    });
  }

  /** Récapitulatif des sorties par produit sur une période (onglet Mouvements). */
  @Onglet('PHARMACIE.STOCKS')
  @Get('sorties')
  recapSorties(
    @Query('cliniqueId', ParseIntPipe) cliniqueId: number,
    @Query('debut') debut?: string,
    @Query('fin') fin?: string,
    @Query('medicamentIds') medicamentIds?: string,
    @Query('categorie') categorie?: string,
    @Query('heureDebut') heureDebut?: string,
    @Query('heureFin') heureFin?: string,
    @Query('utilisateurId') utilisateurId?: string,
  ) {
    const ids = (medicamentIds ?? '')
      .split(',')
      .map((v) => parseInt(v, 10))
      .filter((v) => v > 0);
    const cat = categorie === 'MEDICAMENTS' || categorie === 'CONSOMMABLES' ? categorie : 'TOUS';
    return this.pharmacieService.recapSorties(cliniqueId, debut, fin, ids, cat, {
      heureDebut,
      heureFin,
      utilisateurId: utilisateurFiltre(utilisateurId),
    });
  }

  /** Entrées de stock ou ajustements (+/−) sur une période (onglet Mouvements). */
  @Onglet('PHARMACIE.STOCKS')
  @Get('mouvements-stock')
  mouvementsStock(
    @Query('cliniqueId', ParseIntPipe) cliniqueId: number,
    @Query('nature') nature?: string,
    @Query('debut') debut?: string,
    @Query('fin') fin?: string,
    @Query('medicamentIds') medicamentIds?: string,
    @Query('sens') sens?: string,
    @Query('origine') origine?: string,
    @Query('heureDebut') heureDebut?: string,
    @Query('heureFin') heureFin?: string,
    @Query('utilisateurId') utilisateurId?: string,
  ) {
    const ids = (medicamentIds ?? '')
      .split(',')
      .map((v) => parseInt(v, 10))
      .filter((v) => v > 0);
    return this.pharmacieService.mouvementsStock(cliniqueId, nature === 'AJUSTEMENTS' ? 'AJUSTEMENTS' : 'ENTREES', {
      debut,
      fin,
      heureDebut,
      heureFin,
      utilisateurId: utilisateurFiltre(utilisateurId),
      medicamentIds: ids,
      sens: sens === 'PLUS' || sens === 'MOINS' ? sens : undefined,
      origine: origine === 'INVENTAIRE' || origine === 'RETRAIT' ? origine : undefined,
    });
  }

  @Onglet('PHARMACIE.STOCKS')
  @Get('mouvements/:medicamentId')
  mouvements(
    @Param('medicamentId', ParseIntPipe) medicamentId: number,
    @Query('debut') debut?: string,
    @Query('fin') fin?: string,
    @Query('heureDebut') heureDebut?: string,
    @Query('heureFin') heureFin?: string,
    @Query('utilisateurId') utilisateurId?: string,
    @Query('type') type?: string,
  ) {
    return this.pharmacieService.mouvements(medicamentId, {
      debut,
      fin,
      heureDebut,
      heureFin,
      utilisateurId: utilisateurFiltre(utilisateurId),
      type,
    });
  }

  @Get('alertes')
  alertes(@Query('cliniqueId', ParseIntPipe) cliniqueId?: number) {
    if (!cliniqueId) return { stockBas: [], peremptions: [] };
    return this.pharmacieService.alertes(cliniqueId);
  }

  /** Recalcule les seuils automatiques (consommation 60 j ÷ 120) de tous les médicaments. */
  @Onglet('PHARMACIE.STOCKS')
  @Post('seuils/recalculer')
  recalculerSeuils(@Query('cliniqueId', ParseIntPipe) cliniqueId: number) {
    return this.pharmacieService.recalculerTousSeuils(cliniqueId);
  }

  // ─── Retraits / péremptions / points financiers ───

  /** Retire une quantité d'un lot (retour fournisseur, périmé, casse, perte…). */
  @Onglet('PHARMACIE.STOCKS')
  @Post('lots/:id/retrait')
  retirerLot(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: { quantite: number; motif: string; commentaire?: string },
    @Req() req,
  ) {
    return this.pharmacieService.retirerLot(id, dto, req.user.id);
  }

  /** Lots dont la péremption arrive dans les N prochains jours (badge d'alerte). */
  @Get('peremptions')
  peremptionsProches(
    @Query('cliniqueId', ParseIntPipe) cliniqueId?: number,
    @Query('jours') jours?: string,
  ) {
    if (!cliniqueId) return [];
    return this.pharmacieService.peremptionsProches(cliniqueId, jours ? Number(jours) : 30);
  }

  /** Retire automatiquement les lots périmés (déclenchement manuel ; la tâche nocturne le fait aussi). */
  @Onglet('PHARMACIE.STOCKS')
  @Post('perimes/retirer-auto')
  retirerPerimesAuto(@Query('cliniqueId', ParseIntPipe) cliniqueId: number) {
    return this.pharmacieService.retirerPerimesAuto(cliniqueId);
  }

  /** Historique des retraits (rapport des périmés/pertes/casses). */
  @Onglet('PHARMACIE.FINANCIER')
  @Get('retraits')
  retraits(
    @Query('cliniqueId', ParseIntPipe) cliniqueId?: number,
    @Query('debut') debut?: string,
    @Query('fin') fin?: string,
  ) {
    if (!cliniqueId) return [];
    return this.pharmacieService.retraits(cliniqueId, debut, fin);
  }

  /** Points financiers de la pharmacie (reçus, vendus, perdus, restants, correctifs). */
  @Onglet('PHARMACIE.FINANCIER')
  @Get('financier')
  pointsFinanciers(
    @Query('cliniqueId', ParseIntPipe) cliniqueId?: number,
    @Query('debut') debut?: string,
    @Query('fin') fin?: string,
    @Query('heureDebut') heureDebut?: string,
    @Query('heureFin') heureFin?: string,
  ) {
    if (!cliniqueId) return { recus: 0, vendus: 0, perdus: 0, correctifs: 0, restants: 0, periode: {} };
    return this.pharmacieService.pointsFinanciers(cliniqueId, debut, fin, heureDebut, heureFin);
  }

  /** Détail d'un bloc financier (liste des lignes qui composent le montant). */
  @Onglet('PHARMACIE.FINANCIER')
  @Get('financier/detail')
  detailFinancier(
    @Query('cliniqueId', ParseIntPipe) cliniqueId?: number,
    @Query('type') type?: string,
    @Query('debut') debut?: string,
    @Query('fin') fin?: string,
    @Query('heureDebut') heureDebut?: string,
    @Query('heureFin') heureFin?: string,
  ) {
    if (!cliniqueId || !type) return [];
    return this.pharmacieService.detailFinancier(cliniqueId, type, debut, fin, heureDebut, heureFin);
  }

  // ── Consommables (§9.3) ──

  @Get('consommables')
  consommables(@Query('cliniqueId', ParseIntPipe) cliniqueId?: number) {
    if (!cliniqueId) return [];
    return this.pharmacieService.consommables(cliniqueId);
  }

  @UseGuards(RolesGuard)
  @Roles('ADMINISTRATEUR')
  @Post('consommables')
  creerConsommable(@Body() dto: any) {
    return this.pharmacieService.creerConsommable(dto);
  }

  @UseGuards(RolesGuard)
  @Roles('ADMINISTRATEUR')
  @Post('consommables/:id/maj')
  majConsommable(@Param('id', ParseIntPipe) id: number, @Body() dto: any) {
    return this.pharmacieService.majConsommable(id, dto);
  }

  @Onglet('PHARMACIE.STOCKS')
  @Post('consommables/:id/mouvement')
  mouvementConsommable(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: { type: string; quantite: number; commentaire?: string },
    @Req() req,
  ) {
    return this.pharmacieService.mouvementConsommable(id, dto, req.user.id);
  }

  @Onglet('PHARMACIE.STOCKS')
  @Get('consommables/:id/mouvements')
  mouvementsConsommable(@Param('id', ParseIntPipe) id: number) {
    return this.pharmacieService.mouvementsConsommable(id);
  }
}
