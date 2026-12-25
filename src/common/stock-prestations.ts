import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Prestations de caisse liées à un produit de la pharmacie (ex. carnet
 * individuel, carnet mère-enfant) : le produit est stocké à la pharmacie mais
 * vendu à l'accueil / la caisse.
 *
 * Règles :
 *  - 1 ligne de prestation = 1 unité du produit ;
 *  - la sortie de stock a lieu quand la ligne est ENCAISSÉE, mise en CRÉDIT ou
 *    en CAS SOCIAL (même règle FEFO que la pharmacie : péremption la plus
 *    proche d'abord, puis stock sans lot) ;
 *  - l'annulation (paiement ou ticket) remet l'unité dans les lots d'où elle
 *    est sortie ;
 *  - chaque mouvement porte `passagePrestationId` : le solde des mouvements
 *    d'une ligne dit si elle est « sortie » (−1) ou non (0). Les appels sont
 *    donc sans effet en double (ex. un crédit réglé ne ressort pas le carnet).
 */

type LigneCaisse = { id: number; prestationId: number | null; libelle: string };

/** Lignes liées à un produit, avec le produit (une seule requête). */
async function lignesAvecProduit(prisma: PrismaService, lignes: LigneCaisse[]) {
  const ids = [...new Set(lignes.map((l) => l.prestationId).filter(Boolean))] as number[];
  if (!ids.length) return [];
  const prestations = await prisma.prestation.findMany({
    where: { id: { in: ids }, medicamentId: { not: null } },
    select: { id: true, medicamentId: true },
  });
  const produitDe = new Map(prestations.map((p) => [p.id, p.medicamentId as number]));
  return lignes
    .filter((l) => l.prestationId && produitDe.has(l.prestationId))
    .map((l) => ({ ...l, medicamentId: produitDe.get(l.prestationId as number) as number }));
}

/** Solde des mouvements de stock par ligne (−1 = déjà sortie, 0 = en stock). */
async function soldeParLigne(prisma: PrismaService, lignesIds: number[]) {
  if (!lignesIds.length) return new Map<number, number>();
  const g = await prisma.mouvementStock.groupBy({
    by: ['passagePrestationId'],
    where: { passagePrestationId: { in: lignesIds } },
    _sum: { quantite: true },
  });
  return new Map(g.map((x) => [x.passagePrestationId as number, x._sum.quantite ?? 0]));
}

/** Lignes liées à un produit et pas encore sorties du stock. */
async function lignesASortir(prisma: PrismaService, lignes: LigneCaisse[]) {
  const liees = await lignesAvecProduit(prisma, lignes);
  const solde = await soldeParLigne(prisma, liees.map((l) => l.id));
  return liees.filter((l) => (solde.get(l.id) ?? 0) >= 0);
}

/**
 * À appeler AVANT de créer le paiement / le ticket : refuse l'opération si la
 * pharmacie n'a pas assez de stock (rien n'est encore enregistré).
 */
export async function verifierStockPrestations(prisma: PrismaService, lignes: LigneCaisse[]) {
  const aSortir = await lignesASortir(prisma, lignes);
  if (!aSortir.length) return;
  const besoin = new Map<number, number>();
  for (const l of aSortir) besoin.set(l.medicamentId, (besoin.get(l.medicamentId) ?? 0) + 1);
  const produits = await prisma.medicament.findMany({
    where: { id: { in: [...besoin.keys()] } },
    select: { id: true, nom: true, stock: true },
  });
  for (const p of produits) {
    const q = besoin.get(p.id) ?? 0;
    if (p.stock < q) {
      throw new BadRequestException(
        `Stock pharmacie insuffisant pour « ${p.nom} » (disponible : ${Math.max(0, p.stock)}, demandé : ${q}). ` +
          'Prévenez la pharmacie avant d’encaisser.',
      );
    }
  }
}

/** Sortie de stock des lignes liées à un produit (encaissement, crédit, cas social). */
export async function sortirStockPrestations(
  prisma: PrismaService,
  lignes: LigneCaisse[],
  utilisateurId: number | null,
  reference: string,
) {
  const aSortir = await lignesASortir(prisma, lignes);
  for (const l of aSortir) {
    const commentaire = `Vente caisse : ${l.libelle}`;
    // FEFO : le lot qui périme en premier
    const lot = await prisma.lot.findFirst({
      where: { medicamentId: l.medicamentId, quantiteRestante: { gt: 0 } },
      orderBy: [{ datePeremption: 'asc' }, { id: 'asc' }],
    });
    if (lot) {
      await prisma.lot.update({
        where: { id: lot.id },
        data: { quantiteRestante: { decrement: 1 } },
      });
    }
    // Sans lot disponible : on sort du « stock sans lot » (stock du produit)
    await prisma.mouvementStock.create({
      data: {
        medicamentId: l.medicamentId,
        type: 'SORTIE',
        quantite: -1,
        lotId: lot?.id ?? null,
        reference,
        utilisateurId,
        commentaire,
        passagePrestationId: l.id,
      },
    });
    await prisma.medicament.update({
      where: { id: l.medicamentId },
      data: { stock: { decrement: 1 } },
    });
  }
  return aSortir.length;
}

/** Retour en stock des lignes annulées (paiement ou ticket annulé). */
export async function rendreStockPrestations(
  prisma: PrismaService,
  lignesIds: number[],
  utilisateurId: number | null,
  reference: string,
) {
  if (!lignesIds.length) return 0;
  const mouvements = await prisma.mouvementStock.findMany({
    where: { passagePrestationId: { in: lignesIds } },
    orderBy: { id: 'asc' },
  });
  // Dernière sortie non encore compensée, par ligne
  const parLigne = new Map<number, typeof mouvements>();
  for (const m of mouvements) {
    const id = m.passagePrestationId as number;
    if (!parLigne.has(id)) parLigne.set(id, []);
    parLigne.get(id)!.push(m);
  }
  let rendus = 0;
  for (const [ligneId, mvts] of parLigne) {
    const solde = mvts.reduce((s, m) => s + m.quantite, 0);
    if (solde >= 0) continue; // déjà en stock
    const sortie = [...mvts].reverse().find((m) => m.quantite < 0)!;
    if (sortie.lotId) {
      await prisma.lot.update({
        where: { id: sortie.lotId },
        data: { quantiteRestante: { increment: -solde } },
      });
    }
    // Mouvement SORTIE positif : les récapitulatifs (sommes signées) restent justes
    await prisma.mouvementStock.create({
      data: {
        medicamentId: sortie.medicamentId,
        type: 'SORTIE',
        quantite: -solde,
        lotId: sortie.lotId,
        reference,
        utilisateurId,
        commentaire: `Annulation caisse : retour en stock (${sortie.commentaire?.replace(/^Vente caisse : /, '') ?? ''})`,
        passagePrestationId: ligneId,
      },
    });
    await prisma.medicament.update({
      where: { id: sortie.medicamentId },
      data: { stock: { increment: -solde } },
    });
    rendus++;
  }
  return rendus;
}
