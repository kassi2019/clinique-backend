import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Tx = Prisma.TransactionClient;

/** Utilisateur tel que chargé à la connexion (rôle + habilitations + clinique). */
export interface UtilisateurGarde {
  id: number;
  role: { code: string; habilitations: { module: { code: string } }[] };
  personnel: { cliniqueId: number; nom: string; prenom: string };
}

const N = (v: unknown) => Number(v ?? 0);
const nomComplet = (u?: { personnel: { prenom: string; nom: string } } | null) =>
  u ? `${u.personnel.prenom} ${u.personnel.nom}`.trim() : null;
const selectNom = { select: { id: true, matricule: true, personnel: { select: { nom: true, prenom: true } } } };

/**
 * Garde et passation de la pharmacie.
 *
 * - Concerne tout utilisateur ayant accès au module Pharmacie, sauf l'administrateur.
 * - Un seul titulaire à la fois par clinique. Statuts : REPRISE (connecté, passation à
 *   valider, ventes bloquées) → EN_COURS (ventes autorisées) → CLOTUREE (stock photographié).
 * - La passation ne modifie jamais le stock : les écarts sont seulement rapportés.
 */
@Injectable()
export class GardePharmacieService {
  constructor(private prisma: PrismaService) {}

  /** Utilisateur soumis à la garde : module Pharmacie (ou aucune restriction), hors administrateur. */
  static estSoumis(u: { role: { code: string; habilitations: { module: { code: string } }[] } }) {
    if (u.role.code === 'ADMINISTRATEUR') return false;
    const modules = u.role.habilitations.map((h) => h.module.code);
    return modules.length === 0 || modules.includes('PHARMACIE');
  }

  private async chargerUtilisateur(utilisateurId: number): Promise<UtilisateurGarde> {
    const u = await this.prisma.utilisateur.findUnique({
      where: { id: utilisateurId },
      select: {
        id: true,
        role: { select: { code: true, habilitations: { select: { module: { select: { code: true } } } } } },
        personnel: { select: { cliniqueId: true, nom: true, prenom: true } },
      },
    });
    if (!u) throw new NotFoundException('Utilisateur introuvable.');
    return u;
  }

  /**
   * Ouverture de la garde (à la connexion, ou à l'entrée dans la pharmacie).
   * - Garde déjà ouverte par cet utilisateur : il la reprend telle quelle.
   * - Garde ouverte par un autre : refus (409 GARDE_EN_COURS) sauf si `forcer` ; alors
   *   l'autre est déconnecté et sa garde clôturée automatiquement (« clôture non faite »).
   * - Sinon : nouvelle garde en REPRISE de la dernière garde clôturée (EN_COURS directement
   *   s'il n'y a jamais eu de garde).
   */
  async ouvrir(utilisateur: UtilisateurGarde, forcer = false) {
    if (!GardePharmacieService.estSoumis(utilisateur)) return null;
    const cliniqueId = utilisateur.personnel.cliniqueId;

    return this.prisma.$transaction(
      async (tx) => {
        const ouverte = await tx.gardePharmacie.findFirst({
          where: { cliniqueId, statut: { in: ['REPRISE', 'EN_COURS'] } },
          include: { titulaire: selectNom },
          orderBy: { id: 'desc' },
        });
        if (ouverte?.utilisateurId === utilisateur.id) return ouverte;

        if (ouverte) {
          const titulaire = nomComplet(ouverte.titulaire) ?? ouverte.titulaire.matricule;
          if (!forcer) {
            throw new ConflictException({
              statusCode: 409,
              code: 'GARDE_EN_COURS',
              titulaire,
              message:
                ouverte.statut === 'EN_COURS'
                  ? `${titulaire} est en garde à la pharmacie et n'a pas clôturé. Voulez-vous le déconnecter ?`
                  : `${titulaire} est connecté à la pharmacie (reprise de garde en cours). Voulez-vous le déconnecter ?`,
            });
          }
          if (ouverte.statut === 'EN_COURS') {
            await this.cloturerDansTx(tx, ouverte.id, 'AUTOMATIQUE', utilisateur.id);
          } else {
            // Reprise jamais validée : aucune vente n'a eu lieu, la garde est simplement retirée.
            await tx.gardePharmacie.delete({ where: { id: ouverte.id } });
          }
          await tx.utilisateur.update({
            where: { id: ouverte.utilisateurId },
            data: { sessionsRevoqueesLe: new Date() },
          });
        }

        const aReprendre = await tx.gardePharmacie.findFirst({
          where: { cliniqueId, statut: 'CLOTUREE', passationStatut: 'A_FAIRE' },
          orderBy: { id: 'desc' },
        });
        return tx.gardePharmacie.create({
          data: aReprendre
            ? { cliniqueId, utilisateurId: utilisateur.id, statut: 'REPRISE', gardePrecedenteId: aReprendre.id }
            : { cliniqueId, utilisateurId: utilisateur.id, statut: 'EN_COURS', priseLe: new Date() },
          include: { titulaire: selectNom },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30000 },
    );
  }

  /** Ouverture depuis l'écran pharmacie (utilisateur déjà connecté). */
  async ouvrirPourUtilisateur(utilisateurId: number, forcer = false) {
    await this.ouvrir(await this.chargerUtilisateur(utilisateurId), forcer);
    return this.etat(utilisateurId);
  }

  /** Garde ouverte (REPRISE / EN_COURS) de l'utilisateur, s'il en a une. */
  gardeOuverte(utilisateurId: number) {
    return this.prisma.gardePharmacie.findFirst({
      where: { utilisateurId, statut: { in: ['REPRISE', 'EN_COURS'] } },
      orderBy: { id: 'desc' },
    });
  }

  /** L'utilisateur peut-il vendre / sortir des produits ? (administrateur : toujours) */
  async peutEcrire(user: { id: number; role: string }) {
    if (user.role === 'ADMINISTRATEUR') return true;
    const n = await this.prisma.gardePharmacie.count({
      where: { utilisateurId: user.id, statut: 'EN_COURS' },
    });
    return n > 0;
  }

  /** État de la garde pour l'écran pharmacie. */
  async etat(utilisateurId: number) {
    const u = await this.chargerUtilisateur(utilisateurId);
    if (!GardePharmacieService.estSoumis(u)) return { soumis: false, statut: 'EXEMPTE', garde: null };
    const garde = await this.gardeOuverte(utilisateurId);
    if (!garde) return { soumis: true, statut: 'AUCUNE', garde: null };
    let passation = null;
    if (garde.statut === 'REPRISE' && garde.gardePrecedenteId) {
      passation = await this.resumeGarde(garde.gardePrecedenteId);
    }
    return {
      soumis: true,
      statut: garde.statut,
      garde: { id: garde.id, statut: garde.statut, debut: garde.debut, priseLe: garde.priseLe },
      passation,
    };
  }

  private async resumeGarde(id: number) {
    const g = await this.prisma.gardePharmacie.findUnique({
      where: { id },
      include: { titulaire: selectNom, cloturePar: selectNom, _count: { select: { lignes: true } } },
    });
    if (!g) return null;
    return {
      id: g.id,
      titulaire: nomComplet(g.titulaire),
      debut: g.priseLe ?? g.debut,
      clotureLe: g.clotureLe,
      clotureMode: g.clotureMode,
      cloturePar: nomComplet(g.cloturePar),
      nbLignes: g._count.lignes,
    };
  }

  // ─────────────── Clôture ───────────────

  /** « Clôturer ma garde » : photo du stock, ventes verrouillées. */
  async cloturer(utilisateurId: number) {
    const garde = await this.prisma.gardePharmacie.findFirst({
      where: { utilisateurId, statut: { in: ['REPRISE', 'EN_COURS'] } },
      orderBy: { id: 'desc' },
    });
    if (!garde) throw new BadRequestException("Vous n'avez pas de garde ouverte.");
    if (garde.statut === 'REPRISE') {
      // Rien vendu : la garde n'a jamais commencé, la passation reste à faire par le suivant.
      await this.prisma.gardePharmacie.delete({ where: { id: garde.id } });
      return { cloturee: false, message: "Reprise non validée : aucune garde à clôturer." };
    }
    await this.prisma.$transaction((tx) => this.cloturerDansTx(tx, garde.id, 'MANUELLE', null), {
      timeout: 60000,
    });
    return { cloturee: true, gardeId: garde.id, message: 'Garde clôturée.' };
  }

  private async cloturerDansTx(tx: Tx, gardeId: number, mode: 'MANUELLE' | 'AUTOMATIQUE', parId: number | null) {
    const garde = await tx.gardePharmacie.findUniqueOrThrow({ where: { id: gardeId } });
    const fin = new Date();
    const lignes = await this.photoStock(tx, garde.cliniqueId);
    if (lignes.length) {
      await tx.ligneGardePharmacie.createMany({
        data: lignes.map((l, i) => ({ ...l, gardeId, ordre: i + 1 })),
      });
    }
    const recap = await this.calculerRecap(tx, garde.cliniqueId, garde.priseLe ?? garde.debut, fin);
    await tx.gardePharmacie.update({
      where: { id: gardeId },
      data: {
        statut: 'CLOTUREE',
        clotureLe: fin,
        clotureMode: mode,
        clotureParId: parId,
        passationStatut: 'A_FAIRE',
        recap: JSON.stringify(recap),
      },
    });
  }

  /** Une ligne par lot en stock (périmés compris), plus le stock sans lot éventuel. */
  private async photoStock(tx: Tx, cliniqueId: number) {
    const medicaments = await tx.medicament.findMany({
      where: { cliniqueId },
      include: {
        lots: {
          where: { quantiteRestante: { gt: 0 } },
          orderBy: [{ datePeremption: 'asc' }, { id: 'asc' }],
        },
      },
      orderBy: [{ nom: 'asc' }, { dosage: 'asc' }],
    });
    const lignes: Omit<Prisma.LigneGardePharmacieCreateManyInput, 'gardeId'>[] = [];
    for (const m of medicaments) {
      const base = { medicamentId: m.id, medicamentNom: m.nom, forme: m.forme, dosage: m.dosage };
      for (const l of m.lots) {
        lignes.push({
          ...base,
          lotId: l.id,
          numeroLot: l.numeroLot,
          datePeremption: l.datePeremption,
          stockSysteme: l.quantiteRestante,
        });
      }
      const sansLot = m.stock - m.lots.reduce((s, l) => s + l.quantiteRestante, 0);
      if (sansLot > 0) lignes.push({ ...base, stockSysteme: sansLot });
    }
    return lignes;
  }

  /** Récapitulatif de la garde : mouvements de stock et caisse pharmacie sur la période. */
  private async calculerRecap(tx: Tx, cliniqueId: number, debut: Date, fin: Date) {
    const periode = { gte: debut, lte: fin };
    const deLaClinique = {
      OR: [{ consultation: { passage: { cliniqueId } } }, { ordonnanceExterne: { cliniqueId } }],
    };

    const mouvements = await tx.mouvementStock.groupBy({
      by: ['type'],
      where: { createdAt: periode, medicament: { cliniqueId } },
      _sum: { quantite: true },
      _count: { _all: true },
    });
    const mvt = (type: string) => mouvements.find((m) => m.type === type);

    const ventes = await tx.pharmaciePaiement.findMany({
      where: { createdAt: periode, dispensation: deLaClinique },
      select: { type: true, statut: true, montantTotal: true, montantAssurance: true },
    });
    const valides = ventes.filter((v) => v.statut === 'VALIDE');
    const somme = (l: { montantTotal: unknown }[]) => l.reduce((s, v) => s + N(v.montantTotal), 0);
    const parType = (t: string) => valides.filter((v) => v.type === t);

    // Recettes encaissées pendant la garde (ventes comptant + crédits réglés)
    const encaisses = await tx.pharmaciePaiement.findMany({
      where: { regleLe: periode, statut: 'VALIDE', dispensation: deLaClinique },
      select: { modePaiement: true, montantEncaisse: true, type: true },
    });
    const parMode: Record<string, number> = {};
    for (const e of encaisses) {
      parMode[e.modePaiement] = (parMode[e.modePaiement] ?? 0) + N(e.montantEncaisse);
    }
    const annules = await tx.pharmaciePaiement.findMany({
      where: { dateAnnulation: periode, statut: 'ANNULE', dispensation: deLaClinique },
      select: { montantTotal: true },
    });

    return {
      debut,
      fin,
      stock: {
        sortiesDispensees: Math.abs(N(mvt('SORTIE')?._sum.quantite)),
        retraits: Math.abs(N(mvt('RETRAIT')?._sum.quantite)),
        entrees: N(mvt('ENTREE')?._sum.quantite),
        ajustementsInventaire: N(mvt('INVENTAIRE')?._sum.quantite),
      },
      ventes: {
        nombre: valides.length,
        montantTotal: somme(valides),
        partAssurance: valides.reduce((s, v) => s + N(v.montantAssurance), 0),
        comptant: somme(parType('COMPTANT')),
        credit: somme(parType('CREDIT')),
        casSocial: somme(parType('CAS_SOCIAL')),
      },
      recettes: {
        total: Object.values(parMode).reduce((s, v) => s + v, 0),
        parMode,
        dontCreditsRegles: encaisses
          .filter((e) => e.type === 'CREDIT')
          .reduce((s, e) => s + N(e.montantEncaisse), 0),
      },
      annulations: { nombre: annules.length, montant: somme(annules) },
    };
  }

  // ─────────────── Fiche de passation ───────────────

  /**
   * Fiche de stock d'une garde clôturée (photo + écarts + récap).
   * Administrateur : toute garde. Autres : la garde qu'ils sont en train de reprendre.
   */
  async fiche(gardeId: number, user: { id: number; role: string }) {
    if (user.role !== 'ADMINISTRATEUR') {
      const maGarde = await this.gardeOuverte(user.id);
      if (maGarde?.statut !== 'REPRISE' || maGarde.gardePrecedenteId !== gardeId) {
        throw new ForbiddenException("Vous n'avez pas accès à cette fiche de passation.");
      }
    }
    const g = await this.prisma.gardePharmacie.findUnique({
      where: { id: gardeId },
      include: {
        titulaire: selectNom,
        cloturePar: selectNom,
        reprisePar: selectNom,
        lignes: { orderBy: { ordre: 'asc' } },
      },
    });
    if (!g || g.statut !== 'CLOTUREE') throw new NotFoundException('Garde clôturée introuvable.');
    return {
      id: g.id,
      titulaire: nomComplet(g.titulaire),
      titulaireMatricule: g.titulaire.matricule,
      debut: g.priseLe ?? g.debut,
      clotureLe: g.clotureLe,
      clotureMode: g.clotureMode,
      cloturePar: nomComplet(g.cloturePar),
      passationStatut: g.passationStatut,
      reprisePar: nomComplet(g.reprisePar),
      repriseLe: g.repriseLe,
      nbEcarts: g.nbEcarts,
      duplicata: g.passationStatut === 'VALIDEE',
      recap: g.recap ? JSON.parse(g.recap) : null,
      lignes: g.lignes.map((l) => ({
        id: l.id,
        ordre: l.ordre,
        medicamentId: l.medicamentId,
        lotId: l.lotId,
        medicament: l.medicamentNom,
        forme: l.forme,
        dosage: l.dosage,
        numeroLot: l.numeroLot,
        datePeremption: l.datePeremption,
        stockSysteme: l.stockSysteme,
        stockVerifie: l.stockVerifie,
        ecart: l.ecart,
        observation: l.observation,
      })),
    };
  }

  // ─────────────── Reprise ───────────────

  /**
   * Validation de la reprise : seules les lignes avec écart (ou observation) sont saisies.
   * La passation devient définitive (non modifiable) et les ventes se débloquent.
   * Le stock n'est PAS modifié.
   */
  async validerReprise(
    utilisateurId: number,
    saisies: { ligneId: number; stockVerifie?: number | null; observation?: string | null }[],
  ) {
    return this.prisma.$transaction(
      async (tx) => {
        const garde = await tx.gardePharmacie.findFirst({
          where: { utilisateurId, statut: 'REPRISE' },
          orderBy: { id: 'desc' },
        });
        if (!garde) throw new BadRequestException("Vous n'avez pas de reprise de garde en attente.");
        const precedente = garde.gardePrecedenteId
          ? await tx.gardePharmacie.findUnique({
              where: { id: garde.gardePrecedenteId },
              include: { lignes: true },
            })
          : null;
        if (!precedente || precedente.passationStatut !== 'A_FAIRE') {
          throw new BadRequestException('Cette passation a déjà été validée.');
        }

        const lignesParId = new Map(precedente.lignes.map((l) => [l.id, l]));
        const vues = new Set<number>();
        let nbEcarts = 0;
        for (const s of saisies ?? []) {
          const ligne = lignesParId.get(Number(s.ligneId));
          if (!ligne) throw new BadRequestException('Ligne de la fiche introuvable.');
          if (vues.has(ligne.id)) throw new BadRequestException('Une même ligne est saisie deux fois.');
          vues.add(ligne.id);
          const aQuantite = s.stockVerifie !== null && s.stockVerifie !== undefined && `${s.stockVerifie}` !== '';
          const verifie = aQuantite ? Number(s.stockVerifie) : null;
          if (verifie !== null && (!Number.isInteger(verifie) || verifie < 0)) {
            throw new BadRequestException(`Stock vérifié invalide pour ${ligne.medicamentNom}.`);
          }
          const observation = s.observation?.toString().trim().slice(0, 500) || null;
          if (verifie === null && !observation) continue;
          const ecart = verifie === null ? 0 : verifie - ligne.stockSysteme;
          if (ecart !== 0) nbEcarts++;
          await tx.ligneGardePharmacie.update({
            where: { id: ligne.id },
            data: { stockVerifie: verifie, ecart, observation },
          });
        }

        const maintenant = new Date();
        await tx.gardePharmacie.update({
          where: { id: precedente.id },
          data: { passationStatut: 'VALIDEE', repriseParId: utilisateurId, repriseLe: maintenant, nbEcarts },
        });
        await tx.gardePharmacie.update({
          where: { id: garde.id },
          data: { statut: 'EN_COURS', priseLe: maintenant },
        });
        return { valide: true, gardeId: garde.id, passationId: precedente.id, nbEcarts };
      },
      { timeout: 60000 },
    );
  }

  // ─────────────── Rapport (administrateur) ───────────────

  /** Passations d'une période (gardes clôturées), avec écarts rattachés au titulaire sortant. */
  async rapport(cliniqueId: number, debut?: string, fin?: string) {
    const where: Prisma.GardePharmacieWhereInput = { cliniqueId, statut: 'CLOTUREE' };
    const bornes: Prisma.DateTimeNullableFilter = {};
    if (debut) bornes.gte = new Date(`${debut}T00:00:00`);
    if (fin) bornes.lte = new Date(`${fin}T23:59:59.999`);
    if (debut || fin) where.clotureLe = bornes;

    const gardes = await this.prisma.gardePharmacie.findMany({
      where,
      include: {
        titulaire: selectNom,
        cloturePar: selectNom,
        reprisePar: selectNom,
        lignes: { where: { OR: [{ ecart: { not: 0 } }, { observation: { not: null } }] }, orderBy: { ordre: 'asc' } },
      },
      orderBy: { clotureLe: 'desc' },
    });
    const enCours = await this.prisma.gardePharmacie.findFirst({
      where: { cliniqueId, statut: { in: ['REPRISE', 'EN_COURS'] } },
      include: { titulaire: selectNom },
      orderBy: { id: 'desc' },
    });

    const lignes = gardes.map((g) => {
      const recap = g.recap ? JSON.parse(g.recap) : null;
      const manquants = g.lignes.filter((l) => l.ecart < 0).reduce((s, l) => s + l.ecart, 0);
      const excedents = g.lignes.filter((l) => l.ecart > 0).reduce((s, l) => s + l.ecart, 0);
      return {
        id: g.id,
        titulaire: nomComplet(g.titulaire),
        debut: g.priseLe ?? g.debut,
        clotureLe: g.clotureLe,
        clotureMode: g.clotureMode,
        cloturePar: nomComplet(g.cloturePar),
        passationStatut: g.passationStatut,
        reprisePar: nomComplet(g.reprisePar),
        repriseLe: g.repriseLe,
        nbEcarts: g.nbEcarts,
        manquants,
        excedents,
        recettes: recap?.recettes?.total ?? 0,
        ventes: recap?.ventes?.montantTotal ?? 0,
        ecarts: g.lignes.map((l) => ({
          medicament: [l.medicamentNom, l.forme, l.dosage].filter(Boolean).join(' '),
          numeroLot: l.numeroLot,
          stockSysteme: l.stockSysteme,
          stockVerifie: l.stockVerifie,
          ecart: l.ecart,
          observation: l.observation,
        })),
      };
    });

    // Synthèse par titulaire sortant
    const parAgent = new Map<string, { titulaire: string; gardes: number; nonCloturees: number; ecarts: number; manquants: number; excedents: number }>();
    for (const l of lignes) {
      const cle = l.titulaire ?? '?';
      const a = parAgent.get(cle) ?? { titulaire: cle, gardes: 0, nonCloturees: 0, ecarts: 0, manquants: 0, excedents: 0 };
      a.gardes++;
      if (l.clotureMode === 'AUTOMATIQUE') a.nonCloturees++;
      a.ecarts += l.nbEcarts;
      a.manquants += l.manquants;
      a.excedents += l.excedents;
      parAgent.set(cle, a);
    }

    return {
      enCours: enCours
        ? { id: enCours.id, titulaire: nomComplet(enCours.titulaire), statut: enCours.statut, debut: enCours.priseLe ?? enCours.debut }
        : null,
      gardes: lignes,
      parAgent: [...parAgent.values()].sort((a, b) => a.titulaire.localeCompare(b.titulaire)),
    };
  }
}
