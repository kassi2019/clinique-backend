import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * =============================================================================
 * GESTION DE LA PAIE (module Finances, onglet FINANCES.PAIE) — paie simple
 * =============================================================================
 * Même fonctionnement que la gestion de la paie de l'application pharmacie :
 * - salaire de base mensuel de chaque membre du personnel ;
 * - un BULLETIN par personne et par mois (AAAA-MM) : salaire de base + PRIMES
 *   − RETENUES (avance, absence, prêt…) = NET À PAYER. Pas de calcul
 *   automatique des cotisations (CNPS, ITS…) ;
 * - cycle : BROUILLON (modifiable, supprimable) -> VALIDE -> PAYE (date, mode).
 *   Un bulletin validé peut être remis en brouillon tant qu'il n'est pas payé.
 * - le libellé d'une prime ou retenue se choisit dans la liste paramétrée
 *   (libelles_paie), où chaque libellé est rattaché à un seul type.
 * Les agents payés à la vacation restent gérés dans « Fiches de vacation ».
 * =============================================================================
 */
export const MOIS_PAIE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const MODES_PAIEMENT_PAIE = ['ESPECES', 'VIREMENT', 'MOBILE_MONEY', 'CHEQUE'];

export interface LigneBulletinSaisie {
  type: 'PRIME' | 'RETENUE';
  libelle: string;
  montant: number;
}

const arrondi = (n: number) => Math.round(n * 100) / 100;

const INCLURE = {
  personnel: {
    select: {
      id: true,
      matricule: true,
      nom: true,
      prenom: true,
      fonction: true,
      dateEmbauche: true,
      service: { select: { nom: true } },
    },
  },
  lignes: { orderBy: [{ type: 'asc' }, { ordre: 'asc' }] },
} satisfies Prisma.BulletinPaieInclude;

type BulletinBrut = Prisma.BulletinPaieGetPayload<{ include: typeof INCLURE }>;

/** Montants en nombres (les Decimal Prisma arrivent en texte côté navigateur). */
function formater(b: BulletinBrut) {
  return {
    ...b,
    salaireBase: Number(b.salaireBase),
    totalPrimes: Number(b.totalPrimes),
    totalRetenues: Number(b.totalRetenues),
    netAPayer: Number(b.netAPayer),
    lignes: b.lignes.map((l) => ({ ...l, montant: Number(l.montant) })),
  };
}

const nomComplet = (p: { nom: string; prenom: string }) => `${p.nom} ${p.prenom}`.trim();

@Injectable()
export class PaieService {
  constructor(private prisma: PrismaService) {}

  /** Personnel de la clinique avec son salaire de base (actifs et inactifs). */
  async salaires(cliniqueId: number) {
    const liste = await this.prisma.personnel.findMany({
      where: { cliniqueId },
      select: {
        id: true,
        matricule: true,
        nom: true,
        prenom: true,
        fonction: true,
        photo: true,
        statut: true,
        dateEmbauche: true,
        salaireBase: true,
        service: { select: { nom: true } },
      },
      orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
    });
    return liste.map((p) => ({ ...p, actif: p.statut === 'ACTIF', salaireBase: Number(p.salaireBase) }));
  }

  /**
   * Nouveau salaire de base. Les bulletins encore en BROUILLON de la personne qui
   * reprenaient l'ancien salaire suivent le nouveau (net recalculé) ; un brouillon dont
   * la base a été changée à la main, ou un bulletin validé / payé, ne bouge pas.
   */
  async modifierSalaire(personnelId: number, salaireBase: number) {
    const p = await this.prisma.personnel.findUnique({ where: { id: personnelId } });
    if (!p) throw new NotFoundException('Membre du personnel introuvable.');
    const nouveau = arrondi(salaireBase);
    await this.prisma.personnel.update({ where: { id: personnelId }, data: { salaireBase: nouveau } });
    const brouillons = await this.prisma.bulletinPaie.findMany({
      where: { personnelId, statut: 'BROUILLON', salaireBase: p.salaireBase },
      select: { id: true },
    });
    for (const b of brouillons) await this.appliquerBase(b.id, nouveau);
    return { ok: true, brouillonsMisAJour: brouillons.length };
  }

  /** Change la base d'un bulletin et recalcule son net (primes et retenues inchangées). */
  private async appliquerBase(bulletinId: number, salaireBase: number) {
    const b = await this.prisma.bulletinPaie.findUnique({ where: { id: bulletinId } });
    if (!b) return;
    const netAPayer = arrondi(salaireBase + Number(b.totalPrimes) - Number(b.totalRetenues));
    await this.prisma.bulletinPaie.update({
      where: { id: bulletinId },
      data: { salaireBase, netAPayer: Math.max(0, netAPayer) },
    });
  }

  async bulletins(cliniqueId: number, filtres: { mois?: string; personnelId?: number; annee?: string }) {
    const where: Prisma.BulletinPaieWhereInput = { cliniqueId };
    if (filtres.mois) where.mois = filtres.mois;
    else if (filtres.annee) where.mois = { startsWith: `${filtres.annee}-` };
    if (filtres.personnelId) where.personnelId = filtres.personnelId;
    const liste = await this.prisma.bulletinPaie.findMany({
      where,
      include: INCLURE,
      orderBy: [{ mois: 'desc' }, { personnel: { nom: 'asc' } }],
    });
    return liste.map(formater);
  }

  /**
   * Prépare la paie du mois : un bulletin brouillon pour chaque membre du personnel actif
   * qui n'en a pas encore, et mise à jour des brouillons existants avec le salaire de base
   * actuel (les bulletins validés ou payés ne changent pas).
   */
  async preparer(cliniqueId: number, mois: string) {
    const [personnes, existants] = await Promise.all([
      this.prisma.personnel.findMany({
        where: { cliniqueId, statut: 'ACTIF' },
        select: { id: true, salaireBase: true },
      }),
      this.prisma.bulletinPaie.findMany({
        where: { cliniqueId, mois },
        select: { id: true, personnelId: true, statut: true, salaireBase: true },
      }),
    ]);
    const dejaFaits = new Set(existants.map((b) => b.personnelId));
    const aCreer = personnes.filter((p) => !dejaFaits.has(p.id));
    for (const p of aCreer) await this.creerBulletin(cliniqueId, p.id, mois, Number(p.salaireBase));

    const salaires = new Map(personnes.map((p) => [p.id, Number(p.salaireBase)]));
    let misAJour = 0;
    for (const b of existants) {
      const salaire = salaires.get(b.personnelId);
      if (b.statut !== 'BROUILLON' || salaire === undefined || salaire === Number(b.salaireBase)) continue;
      await this.appliquerBase(b.id, salaire);
      misAJour++;
    }
    const nonModifiables = existants.filter(
      (b) => b.statut !== 'BROUILLON' && salaires.has(b.personnelId) && salaires.get(b.personnelId) !== Number(b.salaireBase),
    ).length;
    return { crees: aCreer.length, existants: existants.length, misAJour, nonModifiables };
  }

  /** Bulletin d'une personne précise. */
  async nouveau(personnelId: number, mois: string) {
    const p = await this.prisma.personnel.findUnique({ where: { id: personnelId } });
    if (!p) throw new NotFoundException('Membre du personnel introuvable.');
    const existe = await this.prisma.bulletinPaie.findUnique({
      where: { personnelId_mois: { personnelId, mois } },
    });
    if (existe) throw new BadRequestException(`${nomComplet(p)} a déjà un bulletin pour ce mois.`);
    const b = await this.creerBulletin(p.cliniqueId, personnelId, mois, Number(p.salaireBase));
    return this.trouver(b.id);
  }

  async modifier(
    id: number,
    dto: { salaireBase?: number; lignes?: LigneBulletinSaisie[]; observation?: string | null },
  ) {
    const avant = await this.trouver(id);
    if (avant.statut !== 'BROUILLON') {
      throw new BadRequestException('Seul un bulletin en brouillon se modifie (remettez-le en brouillon).');
    }
    const salaireBase = arrondi(dto.salaireBase ?? avant.salaireBase);
    const lignes: LigneBulletinSaisie[] = (
      dto.lignes ?? avant.lignes.map((l) => ({ type: l.type as 'PRIME' | 'RETENUE', libelle: l.libelle, montant: l.montant }))
    ).map((l) => ({ type: l.type, libelle: l.libelle.trim().toUpperCase(), montant: arrondi(Number(l.montant)) }));
    if (dto.lignes) await this.verifierLibelles(lignes, avant.lignes);
    const totalPrimes = arrondi(lignes.filter((l) => l.type === 'PRIME').reduce((s, l) => s + l.montant, 0));
    const totalRetenues = arrondi(lignes.filter((l) => l.type === 'RETENUE').reduce((s, l) => s + l.montant, 0));
    const netAPayer = arrondi(salaireBase + totalPrimes - totalRetenues);
    if (netAPayer < 0) {
      throw new BadRequestException('Le net à payer ne peut pas être négatif : vérifiez les retenues.');
    }

    await this.prisma.$transaction(async (tx) => {
      if (dto.lignes) {
        await tx.ligneBulletin.deleteMany({ where: { bulletinId: id } });
        if (lignes.length) {
          await tx.ligneBulletin.createMany({
            data: lignes.map((l, ordre) => ({ bulletinId: id, type: l.type, libelle: l.libelle, montant: l.montant, ordre })),
          });
        }
      }
      await tx.bulletinPaie.update({
        where: { id },
        data: {
          salaireBase,
          totalPrimes,
          totalRetenues,
          netAPayer,
          ...(dto.observation !== undefined
            ? { observation: dto.observation?.trim() ? dto.observation.trim().toUpperCase() : null }
            : {}),
        },
      });
    });
    return this.trouver(id);
  }

  async supprimer(id: number) {
    const b = await this.trouver(id);
    if (b.statut !== 'BROUILLON') throw new BadRequestException('Seul un bulletin en brouillon peut être supprimé.');
    await this.prisma.bulletinPaie.delete({ where: { id } });
    return { message: 'Bulletin supprimé.' };
  }

  async changerStatut(
    id: number,
    action: 'valider' | 'brouillon' | 'payer',
    paiement?: { datePaiement: string; modePaiement: string },
  ) {
    const b = await this.trouver(id);
    const attendu = action === 'valider' ? 'BROUILLON' : 'VALIDE';
    if (b.statut !== attendu) {
      const messages = {
        valider: 'Seul un bulletin en brouillon peut être validé.',
        brouillon: 'Seul un bulletin validé (non payé) peut être remis en brouillon.',
        payer: 'Validez le bulletin avant d’enregistrer son paiement.',
      };
      throw new BadRequestException(messages[action]);
    }
    const data: Prisma.BulletinPaieUpdateInput =
      action === 'valider'
        ? { statut: 'VALIDE' }
        : action === 'brouillon'
          ? { statut: 'BROUILLON' }
          : { statut: 'PAYE', datePaiement: new Date(paiement!.datePaiement), modePaiement: paiement!.modePaiement };
    await this.prisma.bulletinPaie.update({ where: { id }, data });
    return this.trouver(id);
  }

  /** Valide tous les brouillons du mois. */
  async validerMois(cliniqueId: number, mois: string) {
    const r = await this.prisma.bulletinPaie.updateMany({
      where: { cliniqueId, mois, statut: 'BROUILLON' },
      data: { statut: 'VALIDE' },
    });
    return { valides: r.count };
  }

  // ───────── Paramètres : libellés des primes et retenues ─────────

  libelles() {
    return this.prisma.libellePaie.findMany({ orderBy: [{ type: 'asc' }, { libelle: 'asc' }] });
  }

  async creerLibelle(dto: { libelle: string; type: 'PRIME' | 'RETENUE' }) {
    const libelle = await this.libelleDisponible(dto.libelle);
    return this.prisma.libellePaie.create({ data: { libelle, type: dto.type } });
  }

  /** Les bulletins existants gardent le libellé et le type enregistrés avec eux. */
  async modifierLibelle(id: number, dto: { libelle?: string; type?: 'PRIME' | 'RETENUE'; actif?: boolean }) {
    await this.trouverLibelle(id);
    const libelle = dto.libelle === undefined ? undefined : await this.libelleDisponible(dto.libelle, id);
    return this.prisma.libellePaie.update({ where: { id }, data: { libelle, type: dto.type, actif: dto.actif } });
  }

  async supprimerLibelle(id: number) {
    await this.trouverLibelle(id);
    await this.prisma.libellePaie.delete({ where: { id } });
    return { message: 'Libellé supprimé.' };
  }

  private async trouverLibelle(id: number) {
    const l = await this.prisma.libellePaie.findUnique({ where: { id } });
    if (!l) throw new NotFoundException('Libellé introuvable.');
    return l;
  }

  /** Libellé mis en forme (majuscules, espaces) ; refuse un libellé déjà rattaché à un type. */
  private async libelleDisponible(saisi: string, saufId?: number) {
    const libelle = saisi.trim().replace(/\s+/g, ' ').toUpperCase();
    if (!libelle) throw new BadRequestException('Le libellé est obligatoire.');
    const existe = await this.prisma.libellePaie.findUnique({ where: { libelle } });
    if (existe && existe.id !== saufId) {
      throw new BadRequestException(
        `« ${existe.libelle} » existe déjà, rattaché au type ${existe.type === 'PRIME' ? 'Prime' : 'Retenue'}` +
          `${existe.actif ? '' : ' (inactif : réactivez-le)'}.`,
      );
    }
    return libelle;
  }

  /**
   * Chaque ligne doit utiliser un libellé actif rattaché à son type. Une ligne déjà
   * enregistrée dans ce bulletin reste acceptée, même si le paramétrage a changé depuis.
   */
  private async verifierLibelles(lignes: LigneBulletinSaisie[], avant: { type: string; libelle: string }[]) {
    const cle = (l: { type: string; libelle: string }) => `${l.type}|${l.libelle}`;
    const actifs = await this.prisma.libellePaie.findMany({ where: { actif: true } });
    const permis = new Set([...actifs, ...avant].map(cle));
    const refusee = lignes.find((l) => !permis.has(cle(l)));
    if (!refusee) return;
    const type = refusee.type === 'PRIME' ? 'primes' : 'retenues';
    throw new BadRequestException(
      refusee.libelle
        ? `« ${refusee.libelle} » ne fait pas partie des ${type} paramétrées (Paie → Paramètres).`
        : 'Le libellé de chaque prime ou retenue est obligatoire.',
    );
  }

  private async trouver(id: number) {
    const b = await this.prisma.bulletinPaie.findUnique({ where: { id }, include: INCLURE });
    if (!b) throw new NotFoundException('Bulletin introuvable.');
    return formater(b);
  }

  /** Nouveau bulletin brouillon : PAIE-AAAA-MM-0001 (séquence par clinique et par mois). */
  private async creerBulletin(cliniqueId: number, personnelId: number, mois: string, salaireBase: number) {
    const prefixe = `PAIE-${mois}-`;
    const dernier = await this.prisma.bulletinPaie.findFirst({
      where: { cliniqueId, numero: { startsWith: prefixe } },
      orderBy: { numero: 'desc' },
      select: { numero: true },
    });
    const suivant = dernier ? Number(dernier.numero.slice(prefixe.length)) + 1 : 1;
    return this.prisma.bulletinPaie.create({
      data: {
        cliniqueId,
        numero: `${prefixe}${String(suivant).padStart(4, '0')}`,
        personnelId,
        mois,
        salaireBase,
        netAPayer: salaireBase,
      },
    });
  }
}
